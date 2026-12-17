"""Compile municipal block measurements without extending them to an entire OSM way.

The selected streets are monotone in at least one projected coordinate. That coordinate
locates a transverse section unambiguously from either tile or direction of travel.
Coordinates and widths in the packed record are in decimetres.
"""

from bisect import bisect_right
from itertools import pairwise

def compile_ranges(ways, observations, profiles):
    result = {}
    for key, item in observations.items():
        if not item.get("ranges"):
            continue
        way = int(key)
        _, refs, line = ways[way]
        coords = list(line.coords)
        axes = sorted((0, 1), key=lambda k: abs(coords[-1][k] - coords[0][k]), reverse=True)
        for axis in axes:
            sign = 1 if coords[-1][axis] >= coords[0][axis] else -1
            if all((b[axis] - a[axis]) * sign >= -.055 for a, b in pairwise(coords)):
                break
        else:
            raise ValueError(f"Ambiguous survey cut plane on {way}")
        positions = {ref: round(p[axis] * 10) for ref, p in zip(refs, coords)}
        sections = []
        for span in item["ranges"]:
            start,end = span["between"]
            a,b = positions[start],positions[end]
            if span.get("startInset"):
                # At a partially obscured approach, the first identifiable
                # kerb section may begin beyond the mapped via node.
                from math import dist
                at=refs.index(start)
                station=sum(dist(v,w) for v,w in pairwise(coords[:at+1]))
                sign=1 if refs.index(end)>at else -1
                p=line.interpolate(station+span["startInset"]*sign).coords[0]
                a=round(p[axis]*10)
            a,b=sorted((a,b))
            if b > a:
                sections.append((a, b, round(10 * span["width"])))
        limits = sorted({positions[refs[0]], positions[refs[-1]], *(v for a, b, _ in sections for v in (a, b))})
        widths = []
        for a, b in pairwise(limits):
            observed = {w for lo, hi, w in sections if lo <= (a + b) / 2 <= hi}
            if len(observed) > 1:
                raise ValueError(f"Conflicting municipal widths on {way} at {a}–{b}")
            widths.append(next(iter(observed), profiles[way][0]))
        if len(set(widths)) < 2:
            continue
        # The municipal record is a standard block section. At the intersecting
        # side street, blend the adjoining standards across one short road mouth.
        knots = [[limits[0], widths[0]]]
        for i, (before, after) in enumerate(pairwise(widths), 1):
            if before == after:
                continue
            x = limits[i]
            reach = min(55, (x - limits[i - 1]) // 3, (limits[i + 1] - x) // 3)
            knots.extend(([x - reach, before], [x + reach, after]))
        knots.append([limits[-1], widths[-1]])
        result[key] = [axis, knots]
    return result


def width_at(spec, coord):
    axis, knots = spec
    x = coord[axis] * 10
    i = max(0, bisect_right(knots, x, key=lambda row: row[0]) - 1)
    a, w = knots[i]
    if i + 1 == len(knots) or x <= a:
        return w / 10
    b, v = knots[i + 1]
    return (w + (v - w) * (x - a) / (b - a)) / 10


def street_intervals(line, spec):
    """Split on the same cut planes as the rendered pavement, including a reversed line."""
    from shapely.ops import substring

    axis, knots = spec
    bounds = [x / 10 for x, _ in knots[1:-1]]
    stations = [0.]
    length = 0.
    for a, b in pairwise(line.coords):
        dx = b[axis] - a[axis]
        span = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** .5
        if abs(dx) > .001:
            stations.extend(length + t * span for t in sorted((p - a[axis]) / dx for p in bounds)
                            if .001 < t <= 1)
        length += span
    stations.append(line.length)
    for a, b in pairwise(sorted(set(stations))):
        if b > a + .005:
            part = substring(line, a, b)
            yield part, width_at(spec, part.interpolate(.5, normalized=True).coords[0])
