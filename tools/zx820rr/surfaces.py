"""Procedurally draw the texture maps, TFT, UV projection and tangent frames."""

import io
import math
import numpy as np
from PIL import Image, ImageDraw
from .geometry import TAU, artwork_font


def surface_maps():
    n = 128
    y, x = np.mgrid[:n, :n] / n

    # Authored, exactly periodic over one small tile. Signed-height gradients encode
    # woven twill and the finer grain of seat/tank inserts with no third-party texture.
    def normals(z, strength):
        dx = (np.roll(z, -1, axis=1) - np.roll(z, 1, axis=1)) * strength
        dy = (np.roll(z, -1, axis=0) - np.roll(z, 1, axis=0)) * strength
        v = np.stack((-dx, -dy, np.ones_like(z)), axis=-1)
        v /= np.linalg.norm(v, axis=-1, keepdims=True)
        im = Image.fromarray(np.uint8(np.clip((v * 0.5 + 0.5) * 255, 0, 255)), "RGB")
        ioo = io.BytesIO()
        im.save(ioo, format="PNG", optimize=True)
        return ioo.getvalue()

    phase1 = (x + y) * 8
    phase2 = (x - y) * 8
    crossing = ((np.floor(phase1) + np.floor(phase2)) % 4) < 2
    xy = (
        np.where(crossing, np.cos(phase1 * TAU), np.cos(phase2 * TAU)) * 0.37
        + np.cos(phase1 * TAU * 3) * 0.04
        + np.cos(phase2 * TAU * 3) * 0.04
    )
    rng = np.random.default_rng(820)
    z = np.zeros_like(x)
    for f, am in [(3, 0.2), (7, 0.30), (11, 0.22), (17, 0.14), (25, 0.08), (34, 0.04)]:
        for j in range(3):
            fx = rng.integers(-f, f + 1)
            fy = rng.integers(-f, f + 1)
            z += am * math.sin(0.7 + j) * np.cos(TAU * (fx * x + fy * y) + rng.random() * TAU)
    z = np.tanh(z * 2.7) * 0.40
    return [("Woven diagonal twill", normals(xy, 0.58)), ("Fine seat grain", normals(z, 0.50))]


def uv(pos, mat):
    x, y, z = pos.T
    if mat in ("Carbon aero", "Silencer end cap"):
        return np.stack((z * 30 + y * 8 + x * 7, x * 27 + y * 10 - z * 3), axis=-1)
    if mat in ("Seat suede", "Graphite seat side"):
        return np.stack((z * 37 + y * 8, x * 39 + y * 15), axis=-1)
    return np.stack((z * 33 + y * 6, y * 35 + x * 8), axis=-1)


mat_ids = {
    "Carbon aero": (1, 0.28),
    "Silencer end cap": (1, 0.19),
    "Seat suede": (2, 0.23),
    "Graphite seat side": (2, 0.28),
    "Textured inner panel": (1, 0.22),
    "Tank knee grip": (2, 0.47),
}


def instrument_art():
    # Original compact riding display with a tach strip, gear and speed numerals.
    w, h = 320, 128
    im = Image.new("RGB", (w, h), (12, 19, 22))
    p = ImageDraw.Draw(im)
    font = artwork_font
    p.text((10, 2), "ZXMOTO", fill=(201, 211, 210), font=font(12, 1))
    p.text((235, 3), "ROAD   12:00", fill=(178, 192, 194), font=font(10))
    for j in range(39):
        xx = 12 + j * 7.5
        yy = 38 - max(0, j - 6) * 0.49
        p.polygon(
            [(xx, 38), (xx + 4.4, 38), (xx + 7, yy - 4), (xx + 2.2, yy - 4)],
            fill=(132, 145, 146) if j < 29 else (173, 70, 44),
        )
    p.text((17, 46), "GEAR", fill=(139, 162, 168), font=font(10))
    p.text((15, 54), "N", fill=(107, 200, 147), font=font(39, 1))
    p.text((146, 39), "0", fill=(233, 238, 231), font=font(56, 1))
    p.text((192, 79), "km/h", fill=(165, 184, 180), font=font(12))
    p.line((12, 105, 307, 105), fill=(59, 80, 83), width=1)
    p.text((13, 109), "ABS   ON", fill=(163, 183, 176), font=font(10))
    p.text((124, 109), "TCS  2", fill=(147, 172, 172), font=font(10))
    p.text((255, 109), "20°C", fill=(159, 176, 177), font=font(10))
    b = io.BytesIO()
    im.resize((256, 128), Image.Resampling.LANCZOS).save(b, format="PNG", optimize=True)
    return b.getvalue()


def tangent_frame(pos, normal, uv, indices):
    tri = indices.reshape(-1, 3)
    fst, sec, thd = tri.T
    a = pos[sec] - pos[fst]
    b = pos[thd] - pos[fst]
    uv1 = uv[sec] - uv[fst]
    uv2 = uv[thd] - uv[fst]
    area = np.linalg.norm(np.cross(a, b), axis=1)
    det = uv1[:, 0] * uv2[:, 1] - uv1[:, 1] * uv2[:, 0]
    weight = np.divide(area, det, out=np.zeros(len(tri), dtype="f4"), where=np.abs(det) > 1e-9)
    ta = (a * uv2[:, 1, None] - b * uv1[:, 1, None]) * weight[:, None]
    bit = (b * uv1[:, 0, None] - a * uv2[:, 0, None]) * weight[:, None]
    tangent = np.zeros_like(pos)
    bi = np.zeros_like(pos)
    for cols in tri.T:
        np.add.at(tangent, cols, ta)
        np.add.at(bi, cols, bit)
    norm = normal / np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-8)
    tangent -= norm * (norm * tangent).sum(axis=1, keepdims=True)
    missing = np.linalg.norm(tangent, axis=1) < 1e-8
    axes = np.eye(3)[np.argmin(np.abs(norm[missing]), axis=1)]
    tangent[missing] = np.cross(norm[missing], axes)
    tangent /= np.maximum(np.linalg.norm(tangent, axis=1, keepdims=True), 1e-8)
    sign = np.where((np.cross(norm, tangent) * bi).sum(axis=1) > 0, 1.0, -1.0)
    return np.column_stack((tangent, sign)).astype("<f4")
