"""Master short HF outliers in an unprocessed, loop-padded riverbank FLAC.

Usage: python3 tools/master_riverbank.py dry.flac output.flac
The track layout is shared with the game. The printed digest is the asset revision.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy import ndimage


def lowpass_weight(hz, start, end):
    position = np.clip((hz-start)/(end-start), 0, 1)
    return .5 + .5*np.cos(np.pi*position)


def tame_short_peaks(band, ratio, rate):
    hop = round(.0005*rate)
    frames = np.arange(0, len(band), hop)
    energy = ndimage.uniform_filter1d(band*band, round(.001*rate), mode='wrap')
    energy = np.maximum(1e-15, energy[frames])
    surrounding = ndimage.median_filter(energy, 191, mode='wrap')
    gain = np.minimum(1., np.sqrt((ratio*surrounding+1e-14)/(energy+1e-14)))
    # Taper the gain on both sides of a click, including across the loop seam.
    gain = ndimage.minimum_filter1d(gain, 9, mode='wrap')
    gain = ndimage.gaussian_filter1d(gain, 2., mode='wrap')
    return band*np.interp(np.arange(len(band)), frames, gain, period=len(band))


def master_track(samples, rate):
    spectrum = np.fft.rfft(samples)
    hz = np.fft.rfftfreq(len(samples), 1/rate)
    lower = lowpass_weight(hz, 1400, 2200)
    result = np.fft.irfft(spectrum*lower, n=len(samples))
    bands = [(lowpass_weight(hz, 3100, 4200), 2.0),
             (lowpass_weight(hz, 5700, 7400), 1.9), (np.ones(len(hz)), 1.9)]
    for upper, ratio in bands:
        band = np.fft.irfft(spectrum*(upper-lower), n=len(samples))
        result += tame_short_peaks(band, ratio, rate)
        lower = upper
    return np.clip(np.rint(result*32768), -32768, 32767).astype('<i2')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    layout = Path(__file__).resolve().parents[1]/'dist/assets/audio/riverbank.json'
    bank = json.loads(layout.read_text())
    rate = bank['sampleRate']
    raw = subprocess.check_output(['ffmpeg', '-loglevel', 'error', '-i', str(args.source),
                                   '-f', 's16le', '-ac', '1', '-ar', str(rate), '-'])
    data = np.frombuffer(raw, dtype='<i2').astype(float)/32768.
    blocks = []
    for track in bank['tracks']:
        start = track['startFrame']
        pcm = master_track(data[start:start+track['frames']], rate)
        blocks.append(np.pad(pcm, bank['guardFrames'], mode='wrap'))
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ac', '1',
                    '-ar', str(rate), '-i', '-', '-compression_level', '8', '-c:a', 'flac',
                    str(args.output)], input=np.concatenate(blocks).tobytes(), check=True)
    print(hashlib.sha256(args.output.read_bytes()).hexdigest()[:12])


if __name__ == '__main__':
    main()
