"""Build the local metre-based cartographic street tiles from a Shanghai OSM extract.

Requires pyosmium, Shapely 2 and NumPy. Example:
    python tools/build_street_atlas.py --pbf shanghai.osm.pbf --out dist/assets/street-map

Each road is [class, name, layer, points]. Each water polygon has an exterior ring
followed by any hole rings. Geometry is clipped into non-overlapping tiles; points
are absolute integer metres east / south in the same projection as the race maps.
"""

import argparse
import hashlib
import json
import math
import re
from collections import Counter, defaultdict
from itertools import pairwise
from pathlib import Path
from typing import NamedTuple

import numpy as np
import osmium
import shapely
from shapely.affinity import affine_transform
from shapely.geometry import box
from shapely.strtree import STRtree

ORIGIN = (121.496, 31.226)
MZ = 111195
MX = MZ * math.cos(math.radians(ORIGIN[1]))
PROJECTION = [MX, 0, 0, -MZ, -ORIGIN[0] * MX, ORIGIN[1] * MZ]
WAY_CLASSES = (
    ("motorway", "trunk"),
    ("primary",),
    ("secondary", "motorway_link", "trunk_link"),
    ("tertiary", "primary_link", "secondary_link"),
    (
        "residential",
        "living_street",
        "unclassified",
        "road",
        "tertiary_link",
        "raceway",
        "busway",
        "bus_guideway",
    ),
    ("service", "track"),
    ("pedestrian", "footway", "cycleway", "steps", "path", "bridleway"),
)
ROAD_RANK = {kind: i for i, kinds in enumerate(WAY_CLASSES) for kind in kinds}
# The Shanghai Public Security Bureau's 2026 circuit access map and the
# Transport Commission's road list identify the eastern carriageways between
# Bao'an Highway and Yining Road. These OSM fragments have no road name tag.
ANCHEN_ROAD = {
    339306303,
    339306292,
    339306314,
    339306298,
    339306184,
    339306307,
    339306327,
}


class Level(NamedTuple):
    id: str
    size: int
    max_rank: int
    tolerance: float
    min_water_area: float


LEVELS = (
    Level("detail", 2048, 6, 0.65, 35),
    Level("district", 8192, 4, 4.0, 900),
    Level("overview", 32768, 2, 18.0, 16000),
)


def local(wkb):
    return affine_transform(shapely.from_wkb(wkb), PROJECTION)


def street_name(tags, rank, way_id):
    name = (
        tags.get("name:zh-Hans") or tags.get("name:zh") or tags.get("name") or ""
    ).strip()
    if not name and way_id in ANCHEN_ROAD:
        name = "安辰路"
    ref = (tags.get("ref") or "").strip()
    if rank <= 1 and ref and name and ref not in name:
        return name + " " + ref.replace(";", "/")
    return name or ref


OBSERVED_LEVELS = {int(key): value for key,value in json.loads(
    (Path(__file__).parent/'surveys/road-level-observations.json').read_bytes()
)['ways'].items()}


def road_layer(tags, way=None):
    observed=OBSERVED_LEVELS.get(way)
    if observed and tags.get(observed['requires'][0])==observed['requires'][1]:
        return observed['level']
    explicit = re.match(r"[-+]?\d+", (tags.get("layer") or "").strip())
    if explicit:
        return int(explicit[0])
    if tags.get("tunnel") == "building_passage":
        return 0
    if tags.get("tunnel") not in (None, "no") or tags.get("location") == "underground":
        return -1
    if tags.get("bridge") not in (None, "no"):
        return 1
    return 0


class StreetSurvey(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.factory = osmium.geom.WKBFactory()
        self.roads = []
        self.water = []
        self.shorelines = []
        self.municipality = None
        self.incomplete = 0

    def way(self, way):
        tags = way.tags
        rank = ROAD_RANK.get(tags.get("highway"))
        coast = tags.get("natural") == "coastline"
        if not coast and (
            rank is None or tags.get("area") == "yes" or tags.get("indoor") == "yes"
        ):
            return
        try:
            geom = local(self.factory.create_linestring(way))
        except (ValueError, RuntimeError, osmium.InvalidLocationError):
            self.incomplete += 1
            return
        if coast:
            self.shorelines.append(geom)
        if rank is not None:
            self.roads.append(
                ((rank, street_name(tags, rank, way.id), road_layer(tags, way.id)), geom)
            )

    def area(self, area):
        tags = area.tags
        city = (
            tags.get("ISO3166-2") == "CN-SH"
            and tags.get("boundary") == "administrative"
        )
        water = (
            tags.get("natural") == "water"
            or tags.get("waterway") == "riverbank"
            or tags.get("landuse") in ("reservoir", "basin")
        )
        if not (city or water):
            return
        try:
            geom = local(self.factory.create_multipolygon(area))
        except (ValueError, RuntimeError, osmium.InvalidLocationError):
            self.incomplete += 1
            return
        if not geom.is_valid:
            geom = shapely.make_valid(geom)
        if city:
            self.municipality = geom
        elif water:
            self.water.extend(parts(geom, "Polygon"))


def parts(geom, kind):
    if geom.is_empty:
        return
    if geom.geom_type == kind:
        yield geom
    elif geom.geom_type.startswith("Multi") or geom.geom_type == "GeometryCollection":
        for child in geom.geoms:
            yield from parts(child, kind)


def coastal_water(survey, extent):
    """Close coastline arcs on the municipal boundary; classify each face by OSM direction."""
    if survey.municipality is None or not survey.shorelines:
        return []
    city = survey.municipality
    edges = shapely.union_all([city.boundary, *survey.shorelines], grid_size=0.01)
    faces = [
        g
        for g in shapely.polygonize(shapely.get_parts(edges)).geoms
        if g.area > 25 and city.covers(g.representative_point())
    ]
    if not faces:
        return []
    index = STRtree(faces)
    votes = np.zeros(len(faces))
    samples, weights = [], []
    for line in survey.shorelines:
        coords = list(line.coords)
        for (ax, az), (bx, bz) in pairwise(coords):
            dx, dz = bx - ax, bz - az
            length = math.hypot(dx, dz)
            if length < 1:
                continue
            cx, cz = (ax + bx) / 2, (az + bz) / 2
            # The WGS84 water side is right of the oriented coastline. The southward
            # world axis reverses its numerical winding. Vote with both sides so
            # islands, narrow inlets and parallel banks remain correctly nested.
            ox, oz = -dz / length, dx / length
            samples.extend(((cx + ox, cz + oz), (cx - ox, cz - oz)))
            weights.extend((length, -length))
    sample_ids, face_ids = index.query(shapely.points(samples), predicate="within")
    np.add.at(votes, face_ids, np.asarray(weights)[sample_ids])
    frame = box(*extent)
    return [
        p
        for face, score in zip(faces, votes)
        if score > 5
        for p in parts(shapely.intersection(face, frame), "Polygon")
    ]


def cells(geometry, size):
    left, top, right, bottom = geometry.bounds
    first_x, first_z = math.floor(left / size), math.floor(top / size)
    last_x = max(first_x, math.ceil(right / size) - 1)
    last_z = max(first_z, math.ceil(bottom / size) - 1)
    if first_x == last_x and first_z == last_z:
        yield (first_x, first_z), geometry
        return
    for x in range(first_x, last_x + 1):
        for z in range(first_z, last_z + 1):
            clipped = shapely.clip_by_rect(
                geometry, x * size, z * size, (x + 1) * size, (z + 1) * size
            )
            if not clipped.is_empty:
                yield (x, z), clipped


def integer_points(line, closed=False):
    result = []
    for x, z in line.coords:
        point = (round(x), round(z))
        if not result or result[-1] != point:
            result.append(point)
    if closed and len(result) > 1 and result[0] == result[-1]:
        result.pop()
    return result


def tile_roads(groups, level):
    strokes = {}
    for attributes, geometries in groups.items():
        if len(geometries) == 1:
            merged = geometries[0]
        else:
            # Preserve grade and road name at intersections, joining the OSM way
            # fragments on each street so labels can use its natural line length.
            merged = shapely.line_merge(shapely.union_all(geometries))
        for line in parts(merged, "LineString"):
            points = integer_points(
                line.simplify(level.tolerance, preserve_topology=False)
            )
            if len(points) < 2:
                continue
            rank, name, layer = attributes
            path = tuple(points)
            key = (layer, min(path, path[::-1]))
            prior = strokes.get(key)
            if prior is None:
                strokes[key] = [rank, name, layer, points]
            else:
                # Precisely coincident OSM fragments can have a missing name or
                # a lower road class. Show one stroke, retaining the better label.
                if name and (not prior[1] or rank < prior[0]):
                    prior[1] = name
                prior[0] = min(prior[0], rank)
    result = list(strokes.values())
    result.sort(key=lambda r: (r[2], -r[0], r[1], r[3]))
    return result


def tile_water(polygons):
    if not polygons:
        return []
    # clip_by_rect can return touching rings. Repair them before dissolving shared
    # river reaches and snap to whole metres without filling islands or courtyards.
    repaired = [p if p.is_valid else shapely.make_valid(p) for p in polygons]
    wet = shapely.set_precision(shapely.union_all(repaired, grid_size=1), 1)
    if not wet.is_valid:
        wet = shapely.make_valid(wet)
    result = []
    for polygon in parts(wet, "Polygon"):
        exterior = integer_points(polygon.exterior, closed=True)
        if len(exterior) < 3:
            continue
        rings = [exterior]
        for h in polygon.interiors:
            interior = integer_points(h, closed=True)
            if len(interior) >= 3:
                rings.append(interior)
        result.append(rings)
    return result


def pack(path, obj):
    payload = json.dumps(
        obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False
    )
    path.write_bytes(payload.encode() + b"\n")


def write_level(out, survey, level):
    root = out / level.id
    root.mkdir(exist_ok=True)
    roads, water = defaultdict(lambda: defaultdict(list)), defaultdict(list)
    for attributes, geometry in survey.roads:
        rank, name, _ = attributes
        if rank > level.max_rank or (level.id == "district" and rank == 4 and not name):
            continue
        for cell, line in cells(geometry, level.size):
            roads[cell][attributes].extend(parts(line, "LineString"))
    for polygon in survey.water:
        if polygon.area < level.min_water_area:
            continue
        simplified = polygon.simplify(level.tolerance, preserve_topology=True)
        for cell, part in cells(simplified, level.size):
            water[cell].extend(parts(part, "Polygon"))
    keys = []
    for x, z in sorted(roads.keys() | water.keys()):
        r = tile_roads(roads.pop((x, z), {}), level)
        w = tile_water(water.pop((x, z), []))
        if r or w:
            pack(root / f"{x}_{z}.json", {"r": r, "w": w})
            keys.append([x, z])
    return {"id": level.id, "size": level.size, "tiles": keys}


def build(pbf, out):
    out.mkdir(parents=True, exist_ok=True)
    survey = StreetSurvey()
    survey.apply_file(str(pbf), locations=True, idx="flex_mem")
    bounds = shapely.total_bounds([line for _, line in survey.roads] + survey.water)
    extent = [math.floor(x) - 256 for x in bounds[:2]] + [
        math.ceil(x) + 256 for x in bounds[2:]
    ]
    sea = coastal_water(survey, extent)
    survey.water.extend(sea)
    print(
        f"{len(survey.roads):,} road ways, {len(survey.water):,} water outlines including "
        f"{len(sea)} coastline faces",
        flush=True,
    )
    levels = []
    for level in LEVELS:
        levels.append(write_level(out, survey, level))
        print(f"{level.id}: {len(levels[-1]['tiles']):,} tiles", flush=True)
    names = {attributes[1] for attributes, _ in survey.roads if attributes[1]}
    ranks = Counter(attributes[0] for attributes, _ in survey.roads)
    with osmium.io.Reader(str(pbf)) as reader:
        snapshot = reader.header().get("osmosis_replication_timestamp")
    with pbf.open("rb") as file:
        digest = hashlib.file_digest(file, "sha256").hexdigest()
    manifest = {
        "version": 1,
        "origin": ORIGIN,
        "bounds": extent,
        "levels": levels,
        "coordinates": "WGS84 projected to absolute east/south metres; x east, z south",
        "source": {
            "name": "© OpenStreetMap 贡献者",
            "snapshot": snapshot,
            "url": "https://download.openstreetmap.fr/extracts/asia/china/shanghai.osm.pbf",
            "license": "ODbL-1.0",
            "licenseUrl": "https://www.openstreetmap.org/copyright",
            "sha256": digest,
        },
        "supplements": [
            {
                "name": "上海市公安局、交通委员会 · 安辰路官方路名",
                "ways": sorted(ANCHEN_ROAD),
                "sources": [
                    "https://api.eshimin.com/cms/f/view-f6de6bbaea154d3c8ecdb07623bb59eb-093f280f9b3148f28919135a136f1a04.html",
                    "https://jtw.sh.gov.cn/cmsres/12/1287c1b362804e6db18f420ab5e4373f/3e51826a2278a36b76ecb29ed2e71ae1.pdf#page=34",
                ],
            }
        ],
        "counts": {
            "roadWays": len(survey.roads),
            "namedWays": sum(bool(a[1]) for a, _ in survey.roads),
            "streetLabels": len(names),
            "roadsByRank": [ranks[i] for i in range(len(WAY_CLASSES))],
        },
    }
    pack(out / "index.json", manifest)
    from label_huangpu_crossings import label_crossings
    label_crossings(out)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pbf", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    build(args.pbf, args.out)
