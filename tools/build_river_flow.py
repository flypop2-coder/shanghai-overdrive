"""Bake mapped flow direction, distance to quay and channel type for the two rivers.

Input: the Shanghai OSM PBF used by build_city_network.py and the shipped flight
water polygons. X points east and Z south. Direction follows the digitised
centreline; this depicts surface texture, not the instantaneous tidal current.
"""
import argparse
import json
import math
from pathlib import Path

import cv2
import numpy as np
import osmium
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
LEFT, TOP, SPACING = -6656, -4096, 8
WIDTH, HEIGHT = 1152, 864
SX = 111195 * math.cos(math.radians(31.226))


def pixel(x, z):
    return (int(round((x - LEFT) / SPACING - .5)), int(round((z - TOP) / SPACING - .5)))


def bake(source, target):
    mask = np.zeros((HEIGHT, WIDTH), np.uint8)
    survey = json.loads((ROOT / 'dist/assets/city-world/flight-water.json').read_bytes())
    for key, polygons in survey['tiles'].items():
        tx, tz = map(int, key.split('_'))
        size = survey['size']
        if ((tx + 1) * size < LEFT or (tz + 1) * size < TOP or
            tx * size > LEFT + WIDTH * SPACING or tz * size > TOP + HEIGHT * SPACING):
            continue
        for outer, holes in polygons:
            cv2.fillPoly(mask, [np.array([pixel(*p) for p in ring], np.int32) for ring in [outer, *holes]], 1)
    distance = cv2.distanceTransform(mask, cv2.DIST_L2, cv2.DIST_MASK_PRECISE) * SPACING
    seeds = np.zeros((HEIGHT, WIDTH, 3), np.uint8)

    class Rivers(osmium.SimpleHandler):
        def way(self, way):
            name = way.tags.get('name', '')
            if way.tags.get('waterway') != 'river' or name not in {'吴淞江', '苏州河', '黄浦江'}:
                return
            previous = None
            for node in way.nodes:
                if not node.location.valid():
                    previous = None
                    continue
                point = ((node.lon - 121.496) * SX, (31.226 - node.lat) * 111195)
                if previous:
                    dx, dz = point[0]-previous[0], point[1]-previous[1]
                    length = math.hypot(dx, dz)
                    if length > .1:
                        color = (round(127.5+127.5*dx/length), round(127.5+127.5*dz/length), 250 if name != '黄浦江' else 128)
                        cv2.line(seeds, pixel(*previous), pixel(*point), color, 1)
                previous = point

    Rivers().apply_file(str(source), locations=True)
    ys, xs = np.nonzero(seeds[:, :, 2])
    if len(xs) < 700 or len(np.unique(seeds[ys, xs, 2])) != 2:
        raise ValueError('Both mapped centrelines must cross the study area')
    _, labels = cv2.distanceTransformWithLabels((seeds[:,:,2] == 0).astype('uint8'), cv2.DIST_L2, 5,
                                                labelType=cv2.DIST_LABEL_PIXEL)
    field = seeds[ys[labels-1], xs[labels-1]]
    result = np.empty((HEIGHT, WIDTH, 4), np.uint8)
    result[:,:,0:2] = cv2.GaussianBlur(field[:,:,0:2], (0,0), 2.5)
    result[:,:,2] = np.minimum(255, distance * 2)
    result[:,:,3] = cv2.GaussianBlur(field[:,:,2], (0,0), 6)
    Image.fromarray(result).save(target, optimize=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf', type=Path)
    parser.add_argument('--out', type=Path, default=ROOT/'dist/assets/shanghai/river-flow.png')
    args = parser.parse_args()
    bake(args.pbf, args.out)
