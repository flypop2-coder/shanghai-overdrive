"""Bake a seamless directional slope field; all lengths in the material are metres."""
from pathlib import Path

import numpy as np
from PIL import Image


def build(size=256):
    rng = np.random.default_rng(812)
    bins = np.fft.fftfreq(size) * size
    kx, kz = np.meshgrid(bins, bins)
    radius = np.hypot(kx, kz)
    # A spread of wavelengths and headings breaks straight, parallel crest lines.
    band = np.exp(-0.5 * (np.log(np.maximum(radius, 0.01) / 8.5) / 0.43) ** 2)
    direction = kx / np.maximum(radius, 1)
    spectrum = np.fft.fft2(rng.normal(size=(size, size))) * band * (0.13 + direction ** 6)
    slopes = np.stack([np.fft.ifft2(1j * k * spectrum).real for k in (kx, kz)], axis=-1)
    slopes /= 2.9 * slopes[..., 0].std()

    # Independent, slowly changing wind patches in the third channel.
    gusts = np.fft.fft2(rng.normal(size=(size, size))) * np.exp(-(radius / 2.7) ** 2)
    gusts[0, 0] = 0
    envelope = np.fft.ifft2(gusts).real
    channels = np.dstack((slopes, envelope / (2.6 * envelope.std())))
    return Image.fromarray(np.uint8(np.rint(127.5 * (1 + np.clip(channels, -1, 1)))))


if __name__ == '__main__':
    dest = Path(__file__).resolve().parents[1] / 'dist/assets/shanghai/river-ripples.png'
    build().save(dest, optimize=True)
