"""Bake a seamless river wave packet: slopes, surface height, and wind exposure."""
from pathlib import Path

import numpy as np
from PIL import Image

SIZE = 256
# Slopes in the atlas are derivatives divided by this radial wavenumber.
REFERENCE_CYCLES = 10
k = np.fft.fftfreq(SIZE) * SIZE
kx, ky = np.meshgrid(k, k)
radius = np.hypot(kx, ky)
direction = np.arctan2(ky, kx)


def field(rng, amplitudes):
    spectrum = np.fft.fft2(rng.normal(size=radius.shape)) * amplitudes
    spectrum[0, 0] = 0
    surface = np.fft.ifft2(spectrum).real
    return surface / surface.std()


def band(peak, width):
    return np.exp(-.5 * (np.log(np.maximum(radius, .01) / peak) / width) ** 2)


def build():
    # Two broad directional bands shorten and split crests but leave a
    # preferred axis. The slow envelope clusters rough patches between lulls.
    rng = np.random.default_rng(310101)
    long = field(rng, band(7.8, .36) * (.16 + np.cos(direction - .14) ** 4))
    short = field(rng, band(13.5, .41) * (.24 + np.cos(direction + .58) ** 2))
    exposure = field(rng, np.exp(-.5 * (radius / 2.1) ** 2))
    blend = .5 + .36 * np.tanh(exposure)
    height = (.5 + .55 * blend) * long + (.92 - .50 * blend) * short
    height /= height.std()
    height += .12 * (height ** 2 - 1)
    height -= height.mean()
    spectrum = np.fft.fft2(height)
    dx = np.fft.ifft2(1j * kx * spectrum).real / REFERENCE_CYCLES
    dy = np.fft.ifft2(1j * ky * spectrum).real / REFERENCE_CYCLES
    # Keep alpha in [0.5,1] so image decoders retain slope precision in lulls.
    channels = np.stack([dx / 4, dy / 4, height / 4, .5 + .5 * np.tanh(.8 * exposure)], axis=-1)
    return Image.fromarray(np.rint(127.5 * (1 + np.clip(channels, -1, 1))).astype(np.uint8))


if __name__ == '__main__':
    dest = Path(__file__).resolve().parents[1] / 'dist/assets/shanghai/huangpu-wave-field.png'
    build().save(dest, optimize=True)
