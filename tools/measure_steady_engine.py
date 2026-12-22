"""Measure stationary four-stroke orders and exhaust texture from the game's original banks."""
import json
import math
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
AUDIO = ROOT / "dist/assets/audio"
CENTRES = np.array([80, 185, 400, 880, 1990, 4500, 9500])
RATE = 32000
GRID = 512
TURNS = 8  # complete 720-degree cycles in an analysis window


def running_band_min_rpm(bands):
    return max(b['rpm'] for b in bands)*.34


def measure(samples, rpm, period_search=.075, full_bandwidth_noise=False):
    period = RATE * 120 / rpm
    # Locate the local engine-cycle duration in each short interval. An accelerating
    # donor recording can cross several pitches within a single labeled region.
    win = np.hanning(GRID*TURNS)
    spectra = []
    for centre in np.linspace(period*4.5, len(samples)-1-period*4.5, 18):
        index = round(centre) + np.arange(-round(2*period), round(2*period))
        width = max(3, round(period_search*period))
        lags = np.arange(round(period)-width, round(period)+width+1)
        # Compare at three cycles to reduce fractional-sample pitch error.
        direction = 1 if index[-1]+3*lags[-1] < len(samples) else -1
        if direction < 0:
            index = index[index >= 3*lags[-1]]
        anchor = samples[index]
        near = samples[index[:, None]+direction*3*lags]
        corr = (anchor @ near) / np.sqrt(np.maximum(1e-15, (near*near).sum(axis=0)))
        best = int(corr.argmax())
        lag = float(lags[best])
        if 0 < best < len(lags)-1:
            left, mid, right = corr[best-1:best+2]
            lag += np.clip(.5*(left-right)/min(-1e-12,left+right-2*mid), -.5, .5)
        positions = centre + (np.arange(len(win))/GRID - TURNS/2)*lag
        frame = np.interp(positions, np.arange(len(samples)), samples)
        spectra.append(np.fft.rfft(frame*win))
    spectra = np.array(spectra)
    # Resolve adjacent half crank-orders. Subtract the inter-order noise floor
    # before estimating harmonic amplitudes, retaining broadband energy separately.
    count = min(200, int(13500*120/rpm))
    indices = np.arange(1, count+1)*TURNS
    power = np.mean(abs(spectra)**2, axis=0)/(win @ win * len(win))
    floor = np.mean(power[indices[:,None]+np.array([-4,-3,3,4])], axis=1)
    peaks = np.maximum(0, power[indices[:,None]+np.arange(-2,3)].sum(axis=1)-5*floor)
    amps = np.sqrt(4*peaks)
    phases = np.angle(spectra[len(spectra)//2,indices])
    hz = indices/TURNS*rpm/120
    # Fit the residual's power by octave. The running voice uses seven independent
    # bandpass noise streams, calibrated to unit uniform white noise at 48 kHz.
    edges = np.r_[20, np.sqrt(CENTRES[1:]*CENTRES[:-1]), 15000]
    freqs = np.arange(1.,15001.,10.)
    noise_psd = np.interp(freqs,hz,floor,left=floor[0],right=floor[-1])*2*TURNS/(rpm/120)
    # The last resolved order at 1,450 rpm is only 2.4 kHz. Above it use
    # the original take's measured energy, so the last inter-order bin does
    # not turn into an invented flat hiss all the way up to 15 kHz.
    if full_bandwidth_noise and hz[-1] < freqs[-1]:
        width = min(len(samples), 8192)
        taper = np.hanning(width)
        starts = np.linspace(0, len(samples)-width, 12).astype(int)
        frames = np.array([samples[start:start+width] * taper for start in starts])
        spectrum = 2*np.mean(abs(np.fft.rfft(frames, axis=1))**2, axis=0)/(RATE * (taper @ taper))
        upper = freqs > hz[-1]
        noise_psd[upper] = np.interp(freqs[upper], np.fft.rfftfreq(width, 1/RATE), spectrum)
    z = np.exp(-2j*np.pi*freqs[:,None]/48000)
    omega = 2*np.pi*CENTRES/48000
    alpha = np.sin(omega)/(2*1.15)
    response = abs(alpha*(1-z*z)/(1+alpha-2*np.cos(omega)*z+(1-alpha)*z*z))**2 / 72000
    bands = [((freqs>=a)&(freqs<b)) for a,b in zip(edges,edges[1:])]
    target = np.array([noise_psd[b].sum() for b in bands])
    matrix = np.array([response[b].sum(axis=0) for b in bands])
    # Nonnegative power fit; unlike signed EQ, these independent bands add in power.
    weights = 1/np.maximum(target, max(target.max()*.014, 1e-12))
    a, y = matrix*weights[:,None], target*weights
    x = np.zeros(len(CENTRES))
    for _ in range(45):
        for j, col in enumerate(a.T):
            x[j] = max(0, x[j]+col@(y-a@x)/max(1e-15,col@col))
    noise = np.sqrt(x)
    harmonic_power = (amps @ amps)/2
    residual_power = (response @ x).sum()*10
    # Match this particular source's measured RMS, including real recorded banks.
    scale = np.sqrt(np.mean(samples**2)/max(1e-12,harmonic_power+residual_power))
    def db(values):
        return np.maximum(-90,np.rint(20*np.log10(np.maximum(values*scale,1e-8)))).astype(int).tolist()
    return {"orders":db(amps), "noise":db(noise)}, np.rint(phases*127/math.pi).astype(int).tolist()


def balance_orders(original, relative_db):
    # Keys are crank orders, i.e. cycles per revolution. The Web Audio
    # wave spans two revolutions. Preserve the total energy of just the
    # selected partials, leaving the other orders and air texture intact.
    result = original.copy()
    for order in map(float, relative_db):
        if not (0 < 2*order <= len(original) and (2*order).is_integer()):
            raise ValueError(f'Invalid crank order {order}')
    indices = [round(float(order)*2)-1 for order in relative_db]
    old_db = np.array([original[i] for i in indices], dtype=float)
    new_db = np.array(list(relative_db.values()), dtype=float)
    offset = 10*np.log10(np.sum(10**(old_db/10))/np.sum(10**(new_db/10)))
    for i, value in zip(indices, new_db+offset):
        result[i] = max(-90, round(float(value)))
    return result


def main():
    library = json.loads((AUDIO/"library.json").read_text())
    # Model-specific mix targets are kept separate from the raw microphone
    # readings. Bake them once instead of stacking moving EQs on the phone.
    balance = json.loads((ROOT/"tools/engine_order_balance.json").read_text())
    result = {}
    for car, info in library.items():
        if 'bands' not in info:
            continue
        with wave.open(str(AUDIO/info['file']), 'rb') as wav:
            assert wav.getframerate() == RATE
            data = np.frombuffer(wav.readframes(wav.getnframes()), '<i2')/32768.
        minimum = running_band_min_rpm(info['bands'])
        bands, reference = {}, None
        targets = balance.pop(car, {})
        mixes = {view: targets.pop(view+'Mix', {}) for view in ('exterior', 'cabin')}
        for band in info['bands']:
            # Some low-speed lift takes contain roadside ambience or a fall in
            # pitch. Play their stationary orders on the same crank as the
            # higher bands so a short take cannot repeat its roadside texture.
            mix = targets.pop(band['name'], None)
            if band['rpm'] < minimum and not band.get('steadyOrders') and not mix:
                continue
            start = band['firstFrame']
            values, phases = measure(data[start:start+band['frames']], band['rpm'],
                                     band.get('periodSearch',.075), band.get('steadyOrders',False) or band['rpm'] < minimum)
            if mix:
                values['orders'] = balance_orders(values['orders'], mix)
            if 'exteriorOrdersDb' in band:
                values['exteriorOrders'] = balance_orders(values['orders'], band['exteriorOrdersDb'])
            if 'cabinOrdersDb' in band:
                values['orders'] = balance_orders(values['orders'], band['cabinOrdersDb'])
            # Preserve the raw microphone readings for both paths. Bake sparse
            # corrections in two-turn harmonic indices. The original energy
            # and phase are retained when mixing either view.
            for view, preset in mixes.items():
                if band['name'] not in preset:
                    continue
                raw = values['exteriorOrders' if view == 'exterior' else 'orders']
                mixed = balance_orders(raw, preset.pop(band['name']))
                values[view+'TrimDb'] = {i+1: b-a for i, (a, b) in
                                        enumerate(zip(raw, mixed)) if a != b}
            bands[band['name']] = values
            if band.get('role') != 'coast' and (reference is None or band['rpm'] > reference[0]):
                reference = (band['rpm'],phases)
        for view, preset in mixes.items():
            if preset:
                raise ValueError(f'Unknown {car} {view} bands: {list(preset)}')
        if targets:
            raise ValueError(f'Unknown {car} bands: {list(targets)}')
        result[car] = {'phases':reference[1], 'bands':bands}
    if balance:
        raise ValueError(f'Unknown engines: {list(balance)}')
    (AUDIO/'steady-orders.json').write_text(json.dumps(result,separators=(',',':'))+'\n')


if __name__ == '__main__':
    main()
