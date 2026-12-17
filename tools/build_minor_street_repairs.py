"""Place sparse cosmetic repairs on positively identified public ground streets.

Reads the Shanghai Geofabrik PBF used by the game and its city-world road tiles.
Positions are a visual simulation, not an observed defect survey. A repair must
fit in a single intact piece of mapped minor carriageway, clear of intersections,
bridges, waterfront frontages and neighboring arterial pavement.
"""

import argparse
import json
import math
import random
import struct
from collections import Counter, defaultdict
from pathlib import Path

import osmium
from shapely import STRtree
from shapely.geometry import LineString, Point

LON, LAT = 121.496, 31.226
MZ = 111195.0
MX = MZ * math.cos(math.radians(LAT))
CELL = 32
WATERFRONT = {
    "中山东一路",
    "中山东二路",
    "中山南路",
    "东大名路",
    "大名路",
    "黄浦路",
    "北苏州路",
    "南苏州路",
    "外马路",
    "杨树浦路",
    "滨江大道",
}


def minor(tags):
    highway = tags.get("highway")
    if highway not in {"residential", "living_street", "service"}:
        return False
    if tags.get("name") in WATERFRONT or tags.get("surface", "asphalt") not in {
        "asphalt",
        "paved",
    }:
        return False
    if any(
        tags.get(key, "no") not in {"no", "0"}
        for key in ("layer", "bridge", "tunnel", "covered", "area")
    ):
        return False
    if (
        tags.get("location") in {"indoor", "underground", "overhead"}
        or tags.get("smoothness") == "excellent"
    ):
        return False
    if tags.get("access") in {"private", "no"} or tags.get("motor_vehicle") in {
        "private",
        "no",
    }:
        return False
    if highway == "service":
        return tags.get("service") == "alley" or (
            tags.get("name")
            and not tags.get("service")
            and tags.get("surface") == "asphalt"
        )
    return True


class GroundWays(osmium.SimpleHandler):
    def __init__(self, wanted):
        super().__init__()
        self.wanted = wanted
        self.roads = {}
        self.nodes = Counter()

    def way(self, way):
        if way.id not in self.wanted:
            return
        self.nodes.update({n.ref for n in way.nodes})
        if not minor(way.tags):
            return
        try:
            nodes = [
                (n.ref, ((n.lon - LON) * MX, (LAT - n.lat) * MZ)) for n in way.nodes
            ]
        except osmium.InvalidLocationError:
            return
        if len(nodes) > 1:
            self.roads[way.id] = nodes


def build(pbf, assets):
    fragments = defaultdict(list)
    for path in sorted((assets / "city-world/tiles").glob("*.json")):
        if path.name == "index.json":
            continue
        for rank, width, line, layer, style, way in json.loads(path.read_bytes())["r"]:
            if len(line) > 1 and style == 0:
                fragments[way].append((LineString(line), width, rank, layer))
    ground = GroundWays(fragments)
    ground.apply_file(str(pbf), locations=True)

    keep_clear = []
    eligible = {}
    for way, pieces in fragments.items():
        if way in ground.roads and all(
            level == rank == 0 and 3 <= w <= 9.2 for _, w, rank, level in pieces
        ):
            eligible[way] = pieces
        else:
            # Protect the full paved width, including merge/turn lanes. Allow a
            # further metre for differences between the OSM axis and game curb.
            for line, width, rank, _ in pieces:
                keep_clear.append(
                    line.buffer(max(width / 2 + 1.5, (2.3, 5.2, 10)[rank]))
                )
    protected = STRtree(keep_clear)
    cells = {}
    for way in sorted(eligible):
        pieces = eligible[way]
        nodes = ground.roads[way]
        axis = LineString([p for _, p in nodes])
        junctions = [axis.project(Point(p)) for i, p in nodes if ground.nodes[i] > 1]
        rng = random.Random(way)
        station = rng.uniform(14, 155)
        while station < axis.length - 9:
            s = station
            station += rng.uniform(105, 235)
            if any(abs(v - s) < 10 for v in junctions):
                continue
            mid = axis.interpolate(s)
            source, width, *_ = min(pieces, key=lambda p: p[0].distance(mid))
            if source.distance(mid) > 0.85:
                continue
            a, b = axis.interpolate(s - 2.8), axis.interpolate(s + 2.8)
            if a.distance(b) < 5.44:
                continue
            angle = math.atan2(b.y - a.y, b.x - a.x) % math.pi
            offset = rng.uniform(-1, 1) * min(1.28, width / 2 - 1.10)
            x, z = mid.x - math.sin(angle) * offset, mid.y + math.cos(angle) * offset
            ix, iz = math.floor(x / CELL), math.floor(z / CELL)
            fx, fz = x / CELL - ix, z / CELL - iz
            if (ix, iz) in cells or min(fx, 1 - fx, fz, 1 - fz) * CELL < 3.8:
                continue
            # Test the entire potential mark, including its antialiased fringe.
            support = LineString(
                [
                    (x - 2.85 * math.cos(angle), z - 2.85 * math.sin(angle)),
                    (x + 2.85 * math.cos(angle), z + 2.85 * math.sin(angle)),
                ]
            ).buffer(0.74)
            if not source.buffer(width / 2 - 0.15).covers(support):
                continue
            if len(protected.query(support, predicate="intersects")):
                continue
            cells[ix, iz] = (
                round(255 * fx),
                round(255 * fz),
                round(255 * angle / math.pi),
                rng.randrange(1, 256),
                way,
            )

    out = bytearray(struct.pack("<4sII", b"SHRS", 1, len(cells)))
    for (ix, iz), site in sorted(cells.items()):
        out += struct.pack("<hhBBBBI", ix, iz, *site)
    dest = assets / "streets/minor-street-repairs.bin"
    dest.write_bytes(out)
    ways = {v[-1] for v in cells.values()}
    for survey in (assets / "routes").glob("*/cross-sections.json"):
        track = (
            survey.with_name("track.json")
            if survey.parent.name != "bund-lujiazui"
            else assets / "track.json"
        )
        data = json.loads(track.read_bytes())
        stations = json.loads(survey.read_bytes()).get("osmWayStarts", [])
        runs = []
        for i, (s, way) in enumerate(stations):
            if way in ways:
                end = (
                    stations[i + 1][0]
                    if i + 1 < len(stations)
                    else data["distanceMeters"]
                )
                runs.append([s, end, way])
        if runs != data.get("minorStreetRuns", []):
            if runs:
                data["minorStreetRuns"] = runs
            else:
                data.pop("minorStreetRuns", None)
            track.write_text(
                json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n"
            )
    print(f"{len(cells)} sites on {len(ways)} mapped minor ways, {len(out)} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path)
    parser.add_argument("--assets", type=Path, default=Path("dist/assets"))
    args = parser.parse_args()
    build(args.pbf, args.assets)
