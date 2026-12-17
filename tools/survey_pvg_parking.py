"""Select a repeatable parked fleet against the Gateway stands and OSM terminal outlines.

Run with the airfield JSON and an OSM airport extract whose ways carry
[id, tags, lon/lat geometry]. Writes a static allocation; it is not a timetable.
"""

import argparse
import hashlib
import json
import math
from collections import Counter
from pathlib import Path

from shapely import affinity
from shapely.geometry import Polygon
from shapely.ops import unary_union


# Forward of the nosewheel is negative local Z. Each polygon encloses the
# fuselage, wing sweep and tailplane, including their extremities in metres.
def envelope(span, length, overhang):
    half = span / 2
    tail = length - overhang
    side = [
        (0, -overhang),
        (3, -overhang + 2),
        (3, tail * 0.32),
        (half, tail * 0.56),
        (half, tail * 0.64),
        (tail * 0.22, tail * 0.88),
        (tail * 0.22, tail * 0.94),
        (0, tail),
    ]
    return Polygon(side + [(-x, z) for x, z in reversed(side[1:-1])])


SHAPES = {
    k: envelope(*d)
    for k, d in {
        "a320": (34.1, 37.57, 4.5),
        "b738": (35.79, 39.47, 4.2),
        "a359": (64.75, 66.80, 4.8),
        "b77w": (64.8, 73.86, 6),
    }.items()
}


def allocate(airfield, osm):
    xscale = 111195 * math.cos(math.radians(31.226))
    terminals = unary_union(
        [
            Polygon(
                [
                    ((lon - 121.496) * xscale, (31.226 - lat) * 111195)
                    for lon, lat in coords
                ]
            )
            for _, tags, coords in osm["ways"]
            if tags.get("aeroway") == "terminal"
        ]
    )
    stands = [
        s
        for s in airfield["stands"]
        if s["operation"] == "airline" and s["size"] in "CDEF"
    ]

    def noise(s):
        return int.from_bytes(hashlib.sha256(s["ref"].encode()).digest()[:4], "big")

    stands.sort(key=lambda s: (s["ref"] not in ("23", "87", "88"), noise(s)))
    chosen = []
    placements = {}
    for s in stands:
        n = noise(s)
        ref = s["ref"]
        gate = s["type"] == "gate"
        if ref not in ("23", "87", "88") and n % 100 >= (50 if gate else 27):
            continue
        t1 = int(ref) <= 37 or 101 <= int(ref) <= 145 if ref.isnumeric() else False
        if t1 and n % 8 < 6:
            key = "a320"
        elif s["size"] in "EF" and n % 7 < 4:
            key = "a359" if n % 2 else "b77w"
        else:
            key = "b738" if n % 3 else "a320"
        for kind in dict.fromkeys((key, "a320" if t1 else "b738")):
            shape = affinity.translate(
                affinity.rotate(SHAPES[kind], s["heading"], origin=(0, 0)), *s["point"]
            )
            if terminals.distance(shape) < 2.5 or any(
                other.distance(shape) < 7.5 for other in chosen
            ):
                continue
            placements[ref] = kind
            chosen.append(shape)
            break
    return dict(sorted(placements.items(), key=lambda pair: pair[0]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ("airfield", "osm", "output"):
        parser.add_argument(arg, type=Path)
    args = parser.parse_args()
    assigned = allocate(
        json.loads(args.airfield.read_text()), json.loads(args.osm.read_text())
    )
    args.output.write_text(json.dumps(assigned, separators=(",", ":")) + "\n")
    print(Counter(assigned.values()))
