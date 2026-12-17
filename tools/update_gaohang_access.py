"""Register the mapped shopping/residential parcel paths at Jinjing Road and Wan'an Street.

Run with --pbf shanghai-261204.osm.pbf --atlas dist/assets/street-map.
Add --apply to save the verified tiles. The existing driveable entrance keeps
its registered geometry. New parcel roads and paths do not add public routes.
"""
import argparse
import hashlib
import json
import tempfile
from collections import defaultdict
from pathlib import Path

import osmium
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import substring

from build_city_network import project
from build_shared_city_tiles import cell, cells, empty_runs, parts, rectangle, xy
from build_street_atlas import LEVELS, ROAD_RANK, cells as atlas_cells, tile_roads

ROOT = Path(__file__).resolve().parents[1]
SURVEY = ROOT / "tools/surveys/gaohang-parcel-access.json"


def load(path):
    return json.loads(path.read_bytes())


def replace(path, value):
    with tempfile.NamedTemporaryFile("w", dir=path.parent, delete=False) as f:
        json.dump(value, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
        staged = Path(f.name)
    staged.chmod(0o644)
    staged.replace(path)


def footprint(line, width):
    return line.buffer(width / 2, cap_style="flat", join_style="mitre", mitre_limit=1.8)


class Parcel(osmium.SimpleHandler):
    def __init__(self, wanted, walls, parking_portals):
        super().__init__()
        self.wanted, self.walls = wanted, set(walls)
        self.ways, self.buildings = {}, []
        self.parking_portals = set(parking_portals)
        self.confirmed_portals = set()

    def node(self, node):
        if node.id in self.parking_portals and node.tags.get("parking") == "underground":
            self.confirmed_portals.add(node.id)

    def way(self, way):
        if way.id not in self.wanted and way.id not in self.walls:
            return
        coords = [project(n.lon, n.lat) for n in way.nodes]
        if way.id in self.walls:
            self.buildings.append(shapely.make_valid(Polygon(coords)))
        else:
            self.ways[way.id] = (dict(way.tags), [n.ref for n in way.nodes], LineString(coords))


def retained_alignment(published, source, old_end, facade_point, first_bend):
    """Keep the driveable prefix and ease onto the surveyed extension beyond its old end."""
    if published.project(Point(source.coords[0])) > published.length / 2:
        published = shapely.reverse(published)
    station = published.project(old_end)
    if published.distance(old_end) > .12 or station < 1:
        raise ValueError("The registered driveway changed; recheck its connection before extending it.")
    prefix = substring(published, 0, station)
    # The OSM centreline runs within two metres of the north mall wall.
    # Retain its full seven-metre road bed up to the surveyed corner.
    return LineString([*prefix.coords, facade_point, *list(source.coords)[first_bend:]])


def walk_sections(line, width, obstacles):
    """Return paved walks up to each kerb or facade, keeping the full ribbon outside it."""
    half = width / 2
    for core in parts(line.difference(obstacles.buffer(half + .055)), "LineString"):
        start, end = sorted(line.project(Point(p)) for p in (core.coords[0], core.coords[-1]))
        # A path perpendicular to a kerb can extend all the way to it, while
        # a shallow-angle approach needs room for the side of its end cap.
        for side in (0, 1):
            station = start if side == 0 else end
            for _ in range(36):
                test = max(0, station - .15) if side == 0 else min(line.length, station + .15)
                if test == station:
                    break
                near = substring(line, min(test, station), max(test, station))
                if footprint(near, width + .08).intersects(obstacles):
                    break
                station = test
            if side == 0:
                start = station
            else:
                end = station
        arc = substring(line, start, end)
        if arc.length >= .4:
            yield arc


def detail_atlas(atlas, paths, prefix, info, apply):
    """Change only these strokes on the close-range map. The atlas has no way IDs."""
    detail = next(level for level in LEVELS if level.id == "detail")
    groups = defaultdict(lambda: defaultdict(list))
    for kind, line in paths:
        for key, clipped in atlas_cells(line, detail.size):
            groups[key][ROAD_RANK[kind], "", 0].extend(parts(clipped, "LineString"))
    index = load(atlas / "index.json")
    identities = sorted(map(int, [*info["motorWidths"], *info["pathWidths"], info["retainedWay"]]))
    credited = any(s.get("ways") == identities and info["extract"] in s.get("sources", [])
                   for s in index["supplements"])
    dirty = {}
    found_prefix = False
    service_lines = []
    for (tx, tz), additions in sorted(groups.items()):
        file = atlas / "detail" / f"{tx}_{tz}.json"
        data = load(file)
        strokes = [[rank, name, layer, [list(p) for p in points]]
                   for rank, name, layer, points in tile_roads(additions, detail)]
        retained = []
        for row in data["r"]:
            if row[:3] == [ROAD_RANK["service"], "", 0]:
                service_lines.append(LineString(row[3]))
            if row[:3] == [ROAD_RANK["residential"], "", 0] and LineString(row[3]).hausdorff_distance(prefix) <= .85:
                found_prefix = True
            elif row not in strokes:
                retained.append(row)
        roads = sorted([*retained, *strokes], key=lambda r: (r[2], -r[0], r[1], r[3]))
        if roads != data["r"]:
            dirty[file] = {**data, "r": roads}
    if not credited and not found_prefix and prefix.difference(shapely.union_all(service_lines).buffer(1)).length > 2:
        raise ValueError("The mapped service drive cannot be reconciled with the previous detail atlas.")
    if apply:
        for path, data in dirty.items():
            replace(path, data)
        if not credited:
            index["supplements"].append({"name": "高行街坊通道与步道", "sources": [info["extract"], info["imagery"]],
                                         "ways": identities})
            motor_count, path_count = len(info["motorWidths"]), len(info["pathWidths"])
            counts = index["counts"]
            counts["roadWays"] += motor_count + path_count
            counts["roadsByRank"][ROAD_RANK["residential"]] -= 1
            counts["roadsByRank"][ROAD_RANK["service"]] += motor_count + 1
            counts["roadsByRank"][ROAD_RANK["footway"]] += path_count
            replace(atlas / "index.json", index)
    return len(dirty)


def update(pbf, folder, atlas, apply, *, map_geometry=None):
    info = load(SURVEY)
    if hashlib.sha256(pbf.read_bytes()).hexdigest() != info["sha256"]:
        raise ValueError("Use the dated Shanghai extract listed in gaohang-parcel-access.json.")
    motor = {int(k): v for k, v in info["motorWidths"].items()}
    paths = {int(k): v for k, v in info["pathWidths"].items()}
    anchors = {int(k): v for k, v in info["joinToPublishedAxis"].items()}
    retained = info["retainedWay"]
    owners = set(motor) | set(paths) | {retained}
    source = Parcel(owners | set(anchors.values()), info["footprints"], info["parkingPortals"])
    source.apply_file(str(pbf), locations=True, idx="flex_mem")
    if source.ways.keys() != source.wanted or len(source.buildings) != len(source.walls):
        raise ValueError("The source excerpt lacks a required way or building.")
    if source.confirmed_portals != source.parking_portals:
        raise ValueError("Recheck the ground endpoints at the underground parking portals.")
    for way in owners:
        tags = source.ways[way][0]
        if (tags.get("highway") != ("footway" if way in paths else "service") or tags.get("layer", "0") != "0"
                or tags.get("tunnel", "no") != "no" or tags.get("area") == "yes"):
            raise ValueError(f"OSM way {way} is no longer the mapped surface access.")
    shapes = {k: source.ways[k][2] for k in owners}
    index = load(folder / "index.json")
    existing = set(map(tuple, index["tiles"]))
    region = shapely.union_all(list(shapes.values())).buffer(160)
    tiles = {k: load(folder / f"{k[0]}_{k[1]}.json") for k in cells(region.bounds) if k in existing}
    street_rows = defaultdict(list)
    walls, public = list(source.buildings), []
    for data in tiles.values():
        for h, outer, base, _, holes, *_ in data["b"]:
            if h > .3 and base < 2.4:
                walls.append(shapely.make_valid(Polygon(outer, holes)))
        walls.extend(Polygon(shell, holes) for shell, holes in data["w"])
        for row in data["r"]:
            rank, width, pts, layer, style, way = row[:6]
            if layer or style or len(pts) < 2:
                continue
            street = LineString(pts)
            street_rows[way].append((street, width))
            if way not in owners:
                public.append(footprint(street, width))
    lines = {
        way: shapely.line_merge(shapely.union_all([g for g, _ in street_rows[way]]))
        for way in set(anchors.values())
    }
    if any(geom.is_empty for geom in lines.values()):
        raise ValueError("Missing a registered street at the parcel boundary.")
    old = Point(info["originalEnd"])
    first_bend = source.ways[retained][1].index(info["resumeAtNode"])
    shapes[retained] = retained_alignment(lines[retained], shapes[retained], old,
                                         info["facadeAlignment"], first_bend)
    road = lines[info['entryRoad']]
    source_start = Point(source.ways[retained][2].coords[0])
    mouth = road.interpolate(road.project(source_start))
    prefix = LineString([info['originalStart'],info['originalEnd']])
    turn_in = prefix.interpolate(14)
    interior = [p for p in shapes[retained].coords if prefix.project(Point(p))>14.1]
    shapes[retained] = LineString([mouth.coords[0],turn_in.coords[0],*interior])
    motor[retained] = street_rows[retained][0][1]
    lines[retained] = shapes[retained]
    junctions = {}
    for node, way in anchors.items():
        _, refs, surveyed = source.ways[way]
        position = Point(surveyed.coords[refs.index(node)])
        line = lines[way]
        if line.distance(position) > 5.5:
            raise ValueError(f"Unregistered junction at OSM node {node}")
        junctions[node] = shapely.shortest_line(position, line).coords[-1]
    for way in owners - {retained}:
        _, refs, line = source.ways[way]
        shapes[way] = LineString([junctions.get(n, coord) for n, coord in zip(refs, line.coords)])
    fixed = shapely.union_all(walls)
    if map_geometry is not None:
        map_geometry.update(shapes)
    for way, width in motor.items():
        # The retained segment already has a registered driving envelope.
        # Test its new part against the currently rendered and updated walls.
        line = shapes[way]
        tested = substring(line, line.project(old), line.length) if way == retained else line
        contact = footprint(tested, width).intersection(fixed).area
        if contact > .09:
            raise ValueError(f"OSM way {way}: solid or water occupies {contact:.2f} m² of road")
    # Tile vertices round to decimetres. Allow for the movement of both kerb and walk.
    masks = shapely.union_all([fixed, *public, *(footprint(shapes[k], w) for k, w in motor.items())]).buffer(.10)
    additions = defaultdict(list)
    def append(way, line, width, style):
        for key in cells(line.bounds):
            for arc in parts(line.intersection(rectangle(key)), "LineString"):
                if arc.length < .1 or cell(*arc.interpolate(.5, normalized=True).coords[0]) != key:
                    continue
                points = xy(arc.coords)
                if len(points) >= 2:
                    additions[key].append([0, width, points, 0, style, way])
    for way, width in motor.items():
        append(way, shapes[way], width, 0)
    for way, width in paths.items():
        for arc in walk_sections(shapes[way], width, masks):
            append(way, arc, width, 4)
    drawn = {row[5] for rows in additions.values() for row in rows}
    if drawn != owners:
        raise ValueError(f"Missing visible parcel ways: {owners - drawn}")
    dirty = {}
    for k in set(tiles) | additions.keys():
        data = tiles.get(k) or {field: [] for field in "brwgat"}
        roads = [r for r in data["r"] if r[5] not in owners] + additions[k]
        if roads != data["r"]:
            dirty[k] = {**data, "r": roads}
    new_service = sum(shapes[way].length for way in motor if way != retained)
    extra = shapes[retained].length - shapes[retained].project(old)
    if atlas:
        prefix = substring(shapes[retained], 0, shapes[retained].project(old))
        # The street map keeps the continuous access line over a driveway
        # mouth, where the 3-D paving changes to the driveway's material.
        map_ways = [("service", shapes[k]) for k in motor] + [("footway", shapes[k]) for k in paths]
        changes = detail_atlas(atlas, map_ways, prefix, info, apply)
        print(f"{changes} changed close-range map tiles.")
    print(f"{len(motor)-1} parcel roads ({new_service:.1f} m), {extra:.1f} m joined driveway, "
          f"{len(paths)} pedestrian ways, {len(dirty)} changed tiles; solid/water clearance checked.")
    if not apply:
        return
    for (x, z), data in sorted(dirty.items()):
        replace(folder / f"{x}_{z}.json", data)
    current = existing | additions.keys()
    index["tiles"] = [list(k) for k in sorted(current)]
    empty = {(x, z) for z, a, b in index.get("emptyDistrictRuns", []) for x in range(a, b + 1)}
    index["emptyDistrictRuns"] = empty_runs(empty - current)
    index["counts"]["r"] = sum(len(load(folder / f"{x}_{z}.json")["r"]) for x, z in current)
    if not any(s.get("url") == info["extract"] for s in index["sources"]):
        index["sources"].append({"name": "OpenStreetMap contributors, Gaohang parcel access, 2026-12-04",
                                 "url": info["extract"], "license": "ODbL 1.0", "licenseUrl": info["license"]})
    if index != load(folder / "index.json"):
        replace(folder / "index.json", index)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pbf", type=Path, required=True)
    parser.add_argument("--tiles", type=Path, default=ROOT / "dist/assets/city-world/tiles")
    parser.add_argument("--atlas", type=Path, help="Matching street-map directory, for its detail map and source counts")
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    update(args.pbf, args.tiles, args.atlas, args.apply)
