"""Measure the two usable sides of an OSM street independently against scene geometry.

The width on the edge record remains the guaranteed clear corridor for old
clients. Additional rows use metres along the edge and decimetres left/right.
Rows are needed only where the previous whole-edge minimum discarded pavement.
"""

import math
import numpy as np
import shapely
from shapely.geometry import LineString, Polygon
from shapely.strtree import STRtree


def edge_points(graph, row):
    x, z = graph["nodes"][row[0]][:2]
    coords = [(x / 10, z / 10)]
    for dx, dz in zip(row[4::2], row[5::2]):
        x += dx
        z += dz
        coords.append((x / 10, z / 10))
    x, z = graph["nodes"][row[1]][:2]
    coords.append((x / 10, z / 10))
    return np.array(coords)


def measure_clearances(graph, specs, solids):
    obstacles = STRtree(solids)
    widths = {way: min(r[1] for r in rows) for way, rows in specs.items()}
    profiles = {}
    for index, row in enumerate(graph["edges"]):
        way = graph["ways"][row[2]][0]
        limit = widths[way] / 2
        if limit - row[3] / 20 < 0.14:
            continue
        coords = edge_points(graph, row)
        runs = np.r_[0, np.cumsum(np.linalg.norm(np.diff(coords, axis=0), axis=1))]
        line = LineString(coords)
        nearby = obstacles.query(line, predicate="dwithin", distance=limit + 0.65)
        local = STRtree(obstacles.geometries.take(nearby))

        def point(s):
            return np.array([np.interp(s, runs, coords[:, axis]) for axis in range(2)])

        # Match LocalRoad.at tangents at bends. No chord spans a survey vertex.
        stations = sorted(set([*runs, *np.arange(0, runs[-1], 3)]))
        centers = [point(s) for s in stations]
        perp = []
        for s in stations:
            dx, dz = point(s + 1.5) - point(s - 1.5)
            perp.append(np.array([-dz, dx]) / max(0.001, math.hypot(dx, dz)))
        limits = []
        for j in range(len(stations) - 1):
            a, b = centers[j : j + 2]
            segment = LineString((a, b))
            pair = []
            for side in (-1, 1):
                # Clip the obstacle to this half of the paved strip. An object
                # at the end or on the opposite bank must not narrow this side.
                strip = Polygon(
                    (
                        a,
                        b,
                        b + side * (limit + 0.45) * perp[j + 1],
                        a + side * (limit + 0.45) * perp[j],
                    )
                ).convex_hull
                hit = local.query(strip.buffer(0.32), predicate="intersects")
                clearance = limit
                for k in hit:
                    obstacle = local.geometries[k].intersection(strip.buffer(0.32))
                    clearance = min(clearance, segment.distance(obstacle) - 0.32)
                pair.append(max(0, math.floor(min(limit, clearance) * 10 + 1.0e-7)))
            limits.append(pair)
        # Shared endpoints take the tighter of their two incident intervals.
        # A small obstruction can then taper locally while the open side continues.
        knots = []
        for j, s in enumerate(stations):
            prev = limits[max(0, j - 1)]
            nxt = limits[min(j, len(limits) - 1)]
            station = round(float(s), 2)
            pair = [-min(prev[0], nxt[0]), min(prev[1], nxt[1])]
            if knots and station == knots[-1][0]:
                knots[-1][1] = max(knots[-1][1], pair[0])
                knots[-1][2] = min(knots[-1][2], pair[1])
                continue
            if len(knots) > 1 and pair == knots[-1][1:] == knots[-2][1:]:
                knots.pop()
            knots.append([station, *pair])
        if max(r - l for _, l, r in knots) > row[3] + 2:
            profiles[str(index)] = knots
    return profiles


def swept_ribbons(coords, profile):
    """Sweep station-dependent left/right limits using the game's 1.5 m tangent window."""
    chain = np.r_[0, np.cumsum(np.linalg.norm(np.diff(coords, axis=0), axis=1))]
    knots = np.asarray(profile)
    stations = np.unique(
        np.r_[np.arange(0, chain[-1], 1), chain, np.clip(knots[:, 0], 0, chain[-1])]
    )

    def points(s):
        return np.column_stack(
            [np.interp(s, chain, coords[:, k]) for k in range(2)]
        )

    vectors = points(stations + 1.5) - points(stations - 1.5)
    norms = (
        np.column_stack((-vectors[:, 1], vectors[:, 0]))
        / np.linalg.norm(vectors, axis=1)[:, None]
    )
    centers = points(stations)
    edges = [
        centers
        + norms * np.interp(stations, knots[:, 0], knots[:, k] / 10)[:, None]
        for k in (1, 2)
    ]
    left, right = edges
    ribbons = shapely.polygons(
        np.stack((left[:-1], left[1:], right[1:], right[:-1]), axis=1)
    )
    return stations, ribbons
