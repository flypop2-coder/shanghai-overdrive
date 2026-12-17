"""Bake longitudinal and lateral coordinates for the surveyed Huangpu water.

The atlas is a coordinate field, not imagery. A two-kilometre apron lets the
water renderer sample all four corners of a cell at both banks. Other water
bodies keep their own shader. World metres increase east and south.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = (-27648, -23552)
STEP = 64
WIDTH, HEIGHT = 576, 864


def build():
    axis = np.array(json.loads((ROOT/'src/huangpu-channel.json').read_bytes())['axis'])
    surveyed = axis.copy()
    # Round digitising corners before projecting the wavefronts. Otherwise a
    # whole wedge of water on the outside of each joint has the same station.
    for _ in range(3):
        a, b = axis[:-1], axis[1:]
        rounded = np.stack((.75*a+.25*b, .25*a+.75*b), axis=1)
        axis = np.vstack((axis[0], rounded.reshape(-1, 2), axis[-1]))
    best = np.full((HEIGHT, WIDTH), np.inf)
    station = np.zeros_like(best)
    offset = np.zeros_like(best)
    length = 0
    for a, b in zip(axis, axis[1:]):
        delta = b-a
        size = np.linalg.norm(delta)
        if size < .001:
            continue
        dx, dz = delta/size
        span = 2100
        x0, z0 = np.maximum(0, np.floor((np.minimum(a,b)-ORIGIN-span)/STEP).astype(int))
        x1, z1 = np.minimum((WIDTH,HEIGHT), np.ceil((np.maximum(a,b)-ORIGIN+span)/STEP).astype(int)+1)
        x = ORIGIN[0]+STEP*np.arange(x0,x1)[None,:]-a[0]
        z = ORIGIN[1]+STEP*np.arange(z0,z1)[:,None]-a[1]
        along = np.clip(x*dx+z*dz,0,size)
        distance = (x-along*dx)**2+(z-along*dz)**2
        window = np.s_[z0:z1,x0:x1]
        nearer = distance < best[window]
        best[window][nearer] = distance[nearer]
        station[window][nearer] = length+along[nearer]
        offset[window][nearer] = (-x*dz+z*dx)[nearer]
        length += size
    # Red/green encode station at 1.5 m intervals. Blue is the signed
    # cross-channel offset at 10 m intervals. Shader interpolation is in metres.
    s = np.rint(station/1.5).astype(np.uint16)
    assert length < 65535*1.5
    d = np.clip(np.rint(offset/10)+128,0,255)
    rgb = np.stack((s>>8,s&255,d),axis=-1).astype(np.uint8)
    rgb[best>2000**2] = 0
    # Check the encoded image (including the byte carry) against the original
    # downstream survey in three places on every reach, not just at the Bund.
    encoded = (rgb[:,:,0].astype(float)*256+rgb[:,:,1])*1.5
    for a,b in zip(surveyed,surveyed[1:]):
        reach = b-a
        for fraction in (.15,.50,.85):
            x,z = np.floor((a+fraction*reach-ORIGIN)/STEP).astype(int)
            gradient = np.array([encoded[z,x+1]-encoded[z,x],encoded[z+1,x]-encoded[z,x]])
            assert gradient@reach > .85*np.linalg.norm(gradient)*np.linalg.norm(reach)
    Image.fromarray(rgb).save(ROOT/'dist/assets/shanghai/huangpu-wave-chart.png', optimize=True)


if __name__=='__main__':
    build()
