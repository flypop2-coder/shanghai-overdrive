"""Render each car's seamless engine-order loops into one mono PCM bank.

Usage: python3 tools/render_engine_banks.py [--takes /path/to/game-edited-wavs]
Requires NumPy for sound authoring only. Recorded regions can also be recovered
from the already-shipped bank. The web game has no Python dependency.
"""
import argparse
import hashlib
import json
import math
import wave
from pathlib import Path

import numpy as np
from measure_steady_engine import main as measure_steady_orders, running_band_min_rpm

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist/assets/audio"
RATE = 32000
LOOP_GUARD_FRAMES = 128


def rms(signal):
    return max(1e-9, float(np.sqrt(np.mean(np.square(signal)))))


def band_noise(random, length, low, high):
    frequencies = np.fft.rfftfreq(length, 1 / RATE)
    noise = np.fft.rfft(random.normal(0, 1, length))
    weights = (1 - np.exp(-(frequencies / low) ** 2)) / (1 + (frequencies / high) ** 4)
    filtered = np.fft.irfft(noise * weights, n=length)
    return filtered / rms(filtered)


def order_levels(spec, rpm, coasting):
    """Interpolate aggregate crank-order levels, independent of source phase or timing."""
    if coasting and spec.get("overrun"):
        return spec["overrun"]["db"]
    frames = sorted(spec["spectra"], key=lambda item: item["rpm"])
    orders = sorted({k for item in frames for k in item["db"]}, key=float)
    anchors = [math.log(item["rpm"]) for item in frames]
    levels = {
        order: np.interp(math.log(rpm), anchors, [item["db"].get(order, -48) for item in frames])
        for order in orders
    }
    if coasting:
        # With no measured lift take, model the reduced exhaust energy and
        # retain stronger low engine orders while the wheels drive the engine.
        for order in levels:
            levels[order] -= min(12, float(order) * .65)
    return levels


def synthesize(spec, band, index):
    rpm = band["rpm"]
    cylinder_count = spec["cylinders"]
    coasting = band.get("role") == "coast"
    idle = band["name"] == "idle"
    rng = np.random.default_rng(spec["seed"] + index)
    # Use an integral number of four-stroke cycles so the periodic components close at the seam.
    cycles = max(12, 2 * round(1.48 * rpm / 240))
    length = round(cycles * 120 * RATE / rpm)
    unit = np.arange(length) / length
    revs = unit * cycles * 2
    wavering = np.sin(2 * np.pi * unit * 3 + .34) + .43 * np.sin(2 * np.pi * unit * 7)
    revs += wavering * (.050 if idle else .019) * spec["scatter"]
    # Slight cylinder-to-cylinder variations color the exhaust at low rpm.
    fire_order = cylinder_count / 2
    coast_measurement = spec.get("coastMeasurements", {}).get(band["name"], {})
    levels = dict(coast_measurement.get("db") or order_levels(spec, rpm, coasting))
    # Only estimate the idle harmonics when the recipe has no measurement
    # at this speed. The Vitesse's measured fourth order is 22.7 dB below
    # its eighth; imposing the generic idle floor masks that relationship.
    if idle and not any(frame.get("condition") == "idle" and frame["rpm"] == rpm
                        for frame in spec["spectra"]):
        for order, db in [(0.5,-12), (1,-7), (fire_order/2,-4.5), (fire_order*2,-9)]:
            key = str(int(order)) if order == int(order) else str(order)
            levels[key] = max(db, levels.get(key,-50))
    tone = np.zeros(length)
    # Correlated phase around the firing order gives a transient leading edge;
    # off-order harmonics and cylinder differences break up the pulse train.
    firing_phase = rng.uniform(-np.pi, np.pi)
    for order_string, db in sorted(levels.items(), key=lambda item: float(item[0])):
        order = float(order_string)
        if order * rpm / 60 > RATE * .43:
            continue
        harmonic = order / fire_order
        phase = (harmonic * firing_phase + rng.uniform(-.48, .48)
                 if harmonic.is_integer() else rng.uniform(-np.pi, np.pi))
        tone += 10 ** (db / 20) * np.sin(2 * np.pi * order * revs + phase)
    tone /= rms(tone)
    pulses = np.maximum(0, np.cos(2 * np.pi * fire_order * revs)) ** 3
    bank_beats = .77 + spec.get("imbalance", 1) * (.13*np.cos(2*np.pi*revs/2) + .10*np.cos(2*np.pi*revs))
    tone *= (1 + (.12 if idle else .035)*wavering) * bank_beats
    # Independently generated combustion turbulence, manifold resonance, and a second exhaust path.
    low = band_noise(rng, length, 48, 440 if idle else 650)
    breath = band_noise(rng, length, spec["raspLow"], spec["raspHigh"])
    # The quiet, rolling lift has much lower exhaust flow than a high-rpm
    # overrun. Keep its measured firing orders separate from the air texture.
    flow = coast_measurement.get("flow", 1)
    low *= flow
    amount = spec["breath"] * (.72 if coasting else 1) * flow
    envelope = .24 + 1.22*pulses
    turbulence = breath*envelope
    if rpm < running_band_min_rpm(spec["bands"]):
        # These low-speed regions play directly as PCM. Gating the whole
        # noise spectrum on every firing makes the air hiss spit sharp ticks.
        # Preserve low pressure pulses and match the high band's RMS envelope.
        hz = np.fft.rfftfreq(length, 1/RATE)
        body = np.fft.irfft(np.fft.rfft(breath)/(1+(hz/750)**4), n=length)
        turbulence = body*envelope + (breath-body)*rms(envelope)
    signal = tone + (.19 if idle else .11)*low + turbulence*amount
    delayed = np.roll(signal, round(spec["pipeDelayMs"] * RATE / 1000))
    signal = np.tanh(.64*signal + .09*delayed)
    return signal - signal.mean()


def read_pcm(path):
    with wave.open(str(path), "rb") as reader:
        if reader.getnchannels() != 1 or reader.getsampwidth() != 2:
            raise ValueError(f"Expected mono 16-bit PCM for {path}")
        data = np.frombuffer(reader.readframes(reader.getnframes()), dtype="<i2").astype(float) / 32768
        return data, reader.getframerate()


def mastered_pcm(signal):
    signal = signal - signal.mean()
    gain = min(.225 / rms(signal), .88 / max(.0001, float(np.max(np.abs(signal)))))
    return np.round(signal * gain * 32767).astype("<i2")


def circular_windows(samples, width):
    padded = np.pad(samples, (width//2, (width-1)//2), mode="wrap")
    return np.lib.stride_tricks.sliding_window_view(padded, width)


def soften_recorded_transients(pcm):
    """Restore the local texture around short noise spikes in a periodic field take."""
    length = len(pcm)
    hz = np.fft.rfftfreq(length, 1/RATE)
    spectrum = np.fft.rfft(pcm.astype(float)/32768)
    lower = 1/(1+(hz/1350)**6)
    restored = np.fft.irfft(spectrum*lower, n=length)
    hop = round(RATE*.0005)
    sigma = RATE*.0015
    offsets = np.arange(-round(4*sigma), round(4*sigma)+1)
    taper = np.exp(-.5*(offsets/sigma)**2)
    taper /= taper.sum()
    for edge in [2700,5200,9500,np.inf]:
        upper = 1/(1+(hz/edge)**6)
        band = np.fft.irfft(spectrum*(upper-lower), n=length)
        power = np.maximum(1e-15,circular_windows(band**2,round(RATE*.0007)).mean(axis=1))
        centres = power[::hop]
        median = np.median(circular_windows(centres,2*round(.073*RATE/(2*hop))+1),axis=1)
        local = np.interp(np.arange(length),np.arange(len(centres))*hop,median,period=length)
        gain = np.clip(np.sqrt((3.55*local+1e-12)/(power+1e-12)),.28,1)
        gain = circular_windows(gain,round(RATE*.004)).min(axis=1)
        gain = np.convolve(np.pad(gain,len(taper)//2,mode="wrap"),taper,mode="valid")
        repaired = band*gain
        energy = np.mean(band**2)
        if energy > 1e-13:
            repaired *= np.sqrt(energy/max(1e-14,np.mean(repaired**2)))
        restored += repaired
        lower = upper
    return np.clip(np.rint(restored*32768),-32768,32767).astype("<i2")


def recorded_region(car_id, band, takes, previous):
    source = takes / (car_id + "-" + band["name"] + ".wav") if takes else None
    if source and source.is_file():
        signal, rate = read_pcm(source)
        if rate != RATE:
            # Interpolation wraps around the region as it will during loop playback.
            count = round(len(signal) * RATE / rate)
            grid = np.arange(count) * len(signal) / count
            signal = np.interp(grid, np.arange(len(signal)), signal, period=len(signal))
        pcm = mastered_pcm(signal)
        return soften_recorded_transients(pcm) if band.get("repairTransients") else pcm
    old = previous.get(car_id, {})
    old_band = next((item for item in old.get("bands", [])
                     if item["name"] == band["name"] and item["kind"] == "recorded"), None)
    if not old_band:
        raise ValueError(f"Supply the edited recording {car_id}-{band['name']}.wav using --takes")
    # Preserve already-mastered PCM exactly when rebuilding without the original field takes.
    with wave.open(str(OUT / old["file"]), "rb") as existing:
        existing.setpos(old_band["firstFrame"])
        pcm = np.frombuffer(existing.readframes(old_band["frames"]), dtype="<i2")
    if band.get("repairTransients") and not old_band.get("repairTransients"):
        return soften_recorded_transients(pcm)
    return pcm



def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--takes", type=Path)
    args = parser.parse_args()
    spec_file = Path(__file__).with_name("engine_banks.json")
    recipes = json.loads(spec_file.read_text())
    manifest = OUT / "library.json"
    previous = json.loads(manifest.read_text()) if manifest.exists() else {}
    public = {}
    for car_id, spec in recipes.items():
        meta = dict(spec["creditInfo"])
        if "bands" not in spec:  # Direct-drive motors are generated continuously in Web Audio.
            public[car_id] = meta
            continue
        meta.update(file=car_id + "-bank.wav", sampleRate=RATE, loopGuardFrames=LOOP_GUARD_FRAMES, bands=[])
        regions = []
        offset = 0
        for i, band in enumerate(spec["bands"]):
            if band["kind"] == "recorded":
                pcm = recorded_region(car_id, band, args.takes, previous)
            else:
                pcm = mastered_pcm(synthesize(spec, band, i))
            # decodeAudioData resamples the whole file to the device rate.
            # Surround each loop with its own periodic signal so interpolation
            # at a loop boundary never draws from another recording.
            padded = np.pad(pcm, LOOP_GUARD_FRAMES, mode="wrap")
            regions.append(padded)
            meta["bands"].append({**band, "firstFrame":offset + LOOP_GUARD_FRAMES, "frames":len(pcm)})
            offset += len(padded)
        with wave.open(str(OUT / meta["file"]), "wb") as output:
            output.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
            output.writeframes(np.concatenate(regions).tobytes())
        meta["revision"] = hashlib.sha256((OUT / meta["file"]).read_bytes()).hexdigest()[:12]
        public[car_id] = meta
    manifest.write_text(json.dumps(public, ensure_ascii=False, indent=2)+"\n")
    measure_steady_orders()


if __name__ == "__main__":
    main()
