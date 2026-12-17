"""Fit the curved beds, turf, benches and branching paths of Lester Garden.

Local surveyed axes are shared with lester-site.js. The outline follows the
municipal orthophoto and the overhead photograph of the restoration. Preserve
the opening to the forecourt, the narrow west kerb and the mouth at the fork.
This is a visual reconstruction, not a surveyed property boundary.
"""
import json
import math
from pathlib import Path
from shapely import Polygon, LineString, Point, union_all, get_parts

OUT = Path(__file__).resolve().parent / 'surveys/lester-garden.json'
outline = [(-32.77, 33.59), (-16.01, 25.32), (-10.19, 21.875), (-6, 21.337),
           (4, 20.939), (10.899, 20.668), (14.01, 21.348), (32.915, 31.98),
           (34.95, 33.92), (34.00, 35.92), (10.36, 55.463),
           (5.291, 58.699), (-5.566, 58.699), (-11.671, 54.512)]
site = Polygon(outline)
assert abs(site.area-1603) < 8


def ellipse(w=0):
    angles = [math.pi * i/48 for i in range(96)]
    return Polygon([(.12+(12.68+w)*math.cos(t), 36.12+(11.67+w)*math.sin(t)) for t in angles])


def curve(anchors):
    path = anchors
    for _ in range(3):
        path = [path[0]] + [
            ((1-u)*x+u*a, (1-u)*y+u*b)
            for (x, y), (a, b) in zip(path, path[1:]) for u in (.25, .75)
        ] + [path[-1]]
    return LineString(path).simplify(.032)


def coords(ring):
    return [[round(x, 3), round(z, 3)] for x, z in ring.coords]


def shape(polygon):
    return [coords(r)[:-1] for r in [polygon.exterior, *polygon.interiors]]


def pieces(g):
    return [p for p in get_parts(g) if p.area > .091]


def main():
    # The primary path widens on its southern approach. Two much smaller
    # Y-shaped trails open out at both adjacent streets.
    open_south = Polygon([(-11.49, 45), (-6.8, 51.88), (-4.59, 54.96),
                          (-4.09, 57.32), (-4.69, 60), (5.49, 60),
                          (4.394, 57.01), (5.14, 54.84), (7.99, 50.82), (11.78, 45)])
    side_paths = [
        curve([(-18.85, 23.12), (-18.23, 28.73), (-20.69, 32.43),
               (-19.128, 37.19), (-19.12, 39.46), (-21.42, 45.93)]),
        curve([(-19.1, 37.82), (-23.326, 37.803), (-22.801, 34.21),
               (-25.869, 33.73), (-29.346, 39.258)]),
        curve([(17.682, 21.74), (18.29, 28.36), (19.78, 32.83), (22.741, 36.992),
               (21.716, 41.136), (21.454, 46.925)]),
        curve([(19.89, 32.98), (23.634, 33.837), (26.977, 31.129),
               (28.411, 35.819), (32.94, 40.147)]),
    ]
    lawn = ellipse()
    bed = site.difference(union_all([
        ellipse(3.217), open_south,
        Polygon([(-12.6, 25.6), (-11.1, 18.78), (11.15, 18.78), (12.95, 25.8),
                 (9.09, 27.59), (-9.436, 27.59)]),
        *(l.buffer(.897) for l in side_paths)
    ]))
    # Slightly rounded planters with a flush kerb. Discard the thin
    # triangular spikes that would appear at the mouths of the trails.
    bed = bed.buffer(-.331).buffer(.331, quad_segs=4).simplify(.054)
    beds = pieces(bed)
    turf_edges = [
        Point(-9.99, 39.2).buffer(2.592),
        Point(-5.41, 26.51).buffer(2.371),
        Point(10.63, 33.25).buffer(2.142),
        Polygon([(-10, 23.2), (10, 23.2), (9.421, 29.63), (5.295, 28.19),
                 (-1.313, 27.86), (-5.653, 28.217), (-10, 29.93)])
    ]
    inner = pieces(lawn.buffer(-.104).intersection(union_all(turf_edges)).simplify(.081))
    # Keep the edges identical where two surfaces meet. This avoids
    # flickering at a distance and no part of the lawn becomes a hole.
    walk = site.difference(union_all([lawn, *beds]))
    for obj in [site, *beds, *pieces(walk), *inner]:
        assert obj.is_valid
    paths = [coords(p) for p in side_paths]
    plan = {'area': round(site.area, 2), 'outline': outline,
            'paths': paths, 'walk': [shape(p) for p in pieces(walk)],
            'beds': [shape(g)[0] for g in beds], 'turf': shape(lawn)[0],
            'shrubs': [shape(p)[0] for p in inner]}
    OUT.write_text(json.dumps(plan, separators=(',', ':'))+'\n')
    print('Garden', site.area, 'turf', round(lawn.area, 1), 'walk', round(walk.area, 1),
          'beds', len(beds), 'paths', len(paths))


if __name__ == '__main__':
    main()
