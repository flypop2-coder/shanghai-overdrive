"""Cut the two above-ground ramp openings out of the legacy city terrain.

Run with the assets directory and bund-lujiazui.json from sample_street_edges.mjs.
The covered tunnel keeps the city streets above it. Only the entering and exiting
ramps remove terrain, surface road triangles and park polygons.
"""
import argparse
import json
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import Polygon, box


def rings(geom):
    if geom.is_empty:
        return []
    if geom.geom_type == "Polygon":
        return [[[list(np.round(point, 3)) for point in ring.coords[:-1]]
                 for ring in [geom.exterior, *geom.interiors]]]
    return [ring for part in getattr(geom, "geoms", []) for ring in rings(part)]


def ribbon(rows, start, end):
    d = np.r_[start, rows[(rows[:, 0] > start) & (rows[:, 0] < end), 0], end]
    x, z, tx, tz, left, right = [np.interp(d, rows[:, 0], rows[:, i]) for i in [1,2,3,4,6,7]]
    def edge(lane):
        return np.column_stack((x-tz*lane, z+tx*lane))
    return Polygon(np.concatenate((edge(left-.38), edge(right+.38)[::-1]))).simplify(.025)


def road_quads(points, width):
    points = np.asarray(points)
    points = points[np.r_[True, np.linalg.norm(np.diff(points, axis=0), axis=1) > .001]]
    if len(points) < 2:
        return
    closed = np.linalg.norm(points[0]-points[-1]) < .003
    v = np.diff(points, axis=0)
    norms = np.column_stack((-v[:,1], v[:,0])) / np.linalg.norm(v, axis=1)[:, None]
    a = np.concatenate(([norms[-1] if closed else norms[0]], norms))
    b = np.concatenate((norms, [norms[0] if closed else norms[-1]]))
    offsets = (a+b) * (width / np.maximum(.55, 1+(a*b).sum(axis=1)))[:,None]
    left, right = points+offsets, points-offsets
    for i in range(1, len(points)):
        yield i, Polygon([left[i-1], left[i], right[i], right[i-1]])


def bake(assets, frames):
    track_file = assets / 'track.json'
    track = json.loads(track_file.read_text())
    city = json.loads((assets/'city.json').read_text())
    rows = np.array(json.loads(frames.read_text()))
    openings = []
    for v in track['underpasses']:
        start, end = v['covered']
        openings.extend([ribbon(rows, v['start']-2, start), ribbon(rows, end, v['end']+2)])
    holes = shapely.union_all(openings)
    streets, parks = {}, {}
    for i, (rank, line) in enumerate(city['roads']):
        points = np.asarray(line)
        if not holes.intersects(box(*(points.min(axis=0)-15), *(points.max(axis=0)+15))):
            continue
        for j, poly in road_quads(line, [2.9,4.1,5.8][rank]):
            if holes.intersects(poly): streets[f'{i}/{j}'] = rings(shapely.make_valid(poly).difference(holes))
    for i, ring in enumerate(city['parks']):
        if len(ring) < 3: continue
        poly = shapely.make_valid(Polygon(ring))
        if holes.intersects(poly): parks[str(i)] = rings(poly.difference(holes))
    track['portalSurface'] = {'holes': [r[0] for r in rings(holes)], 'streets': streets, 'parks': parks}
    track_file.write_text(json.dumps(track,ensure_ascii=False,separators=(',',':'))+'\n')
    print('Open ramps', len(openings), 'clipped road quads', len(streets), 'parks', len(parks))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('assets',type=Path)
    parser.add_argument('frames',type=Path)
    args = parser.parse_args()
    bake(args.assets,args.frames)
