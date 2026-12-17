"""Rebuild the common Shanghai scenery tiles from the game survey and the regional OSM extract.

Install pyosmium, Shapely 2, numpy, Pillow, pyproj and rasterio. Run alongside the other project
tools, for example: python tools/build_shared_city_tiles.py --assets dist/assets --pbf
shanghai-20261129.osm.pbf --database mapped.sqlite --network network.json --out tiles
The optional --heights CNBH TIFF refines otherwise unknown heights on new connecting roads.
All coordinates are the game's projected east/south metres. Buildings are whole polygons
owned by one tile. Roads and land are clipped on the same tile boundaries on both sides.
"""

import argparse
import json
import math
import sqlite3
import tempfile
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import osmium
import shapely
from shapely.geometry import LineString, Polygon, box
from shapely.strtree import STRtree
from build_district_road_sections import way_sections
from build_street_atlas import OBSERVED_LEVELS, road_layer
from lianhua_campus_access import lianhua_approach
from fengxian_school_approach import SURVEY as SCHOOL, school_approach, visible_campus_water

SIDE = 1024
MARGIN = 690
# East Daming Road, Gaoyang Road and the international cruise terminal waterfront.
NORTH_BUND_TILES = {(-2, -4), (-1, -4), (0, -4), (0, -3), (1, -3)}
ORIGIN = [121.496, 31.226]
MZ = 111195
MX = MZ * math.cos(math.radians(ORIGIN[1]))
SHAPES = {
    "flat",
    "gabled",
    "hipped",
    "pyramidal",
    "dome",
    "skillion",
    "gambrel",
    "mansard",
}
PALETTE = {"glass": 1, "stone": 2, "brick": 2, "metal": 3}
MOTOR = {
    "motorway": 13,
    "trunk": 12,
    "primary": 12,
    "secondary": 10,
    "tertiary": 8,
    "residential": 5.8,
    "unclassified": 6,
    "living_street": 4,
    "service": 3.7,
    "pedestrian": 5,
    "footway": 2,
    "cycleway": 2.4,
    "raceway": 12,
}


def load(path):
    return json.loads(path.read_text())


def write(path, data):
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n"
    if path.name != "index.json":
        path.write_text(text)
        return
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as staged:
        staged.write(text)
    Path(staged.name).replace(path)


def compact(v):
    value = round(float(v), 1)
    return int(value) if value.is_integer() else value


def xy(rows, closed=False):
    result = []
    for x, z in rows:
        p = [compact(x), compact(z)]
        if not result or result[-1] != p:
            result.append(p)
    if closed and len(result) > 1 and result[0] == result[-1]:
        result.pop()
    return result


def parts(geom, kind):
    if geom.is_empty:
        return
    if geom.geom_type == kind:
        yield geom
    elif geom.geom_type.startswith("Multi") or geom.geom_type == "GeometryCollection":
        for part in geom.geoms:
            yield from parts(part, kind)


def polygon(ring, holes=()):
    geom = Polygon(ring, [h for h in holes if len(h) >= 3])
    return geom if geom.is_valid else shapely.make_valid(geom)


def shell(geom):
    return [
        xy(geom.exterior.coords, True),
        [xy(h.coords, True) for h in geom.interiors],
    ]


def cell(x, z):
    return math.floor(x / SIDE), math.floor(z / SIDE)


def cells(bounds):
    x0, z0 = cell(*bounds[:2])
    x1, z1 = cell(*bounds[2:])
    for x in range(x0, x1 + 1):
        for z in range(z0, z1 + 1):
            yield x, z


def rectangle(key):
    x, z = key
    return box(x * SIDE, z * SIDE, (x + 1) * SIDE, (z + 1) * SIDE)


def empty_runs(cells):
    # Consecutive featureless cells in one row share the same base terrain.
    rows = []
    for x, z in sorted(cells, key=lambda cell: (cell[1], cell[0])):
        if rows and rows[-1][0] == z and rows[-1][2] == x - 1:
            rows[-1][2] = x
        else:
            rows.append([z, x, x])
    return rows


def campus_approach_cells(area=None):
    if area is None:
        area = school_approach()
    return {key for key in cells(area.bounds) if area.intersects(rectangle(key))}


def central_district_cells():
    survey = load(Path(__file__).parent / "surveys/central-shanghai-boundaries.json")
    keys = set()
    for row in survey["districts"].values():
        for outer, *holes in row["polygons"]:
            geom = polygon(outer, holes)
            keys.update(key for key in cells(geom.bounds) if geom.intersects(rectangle(key)))
    return keys


def signed_id(s):
    return (-1 if s[0] == "r" else 1) * int(s[1:])


def typed_meta(tags):
    material = tags.get("building:material") or tags.get("facade:material")
    info = {}
    if material in (
        "glass",
        "stone",
        "metal",
        "brick",
        "plaster",
        "concrete",
        "timber",
    ):
        info["material"] = material
    if tags.get("roof:shape") in SHAPES and tags.get("roof:shape") != "flat":
        info["roof"] = tags.get("roof:shape")
    return info


class OsmInfo(osmium.SimpleHandler):
    """The reusable scene index stores numeric ids; recover way/relation identity from OSM."""

    def __init__(self):
        super().__init__()
        self.ways = set()
        self.relations = set()
        self.known_height = set()
        self.materials = {}
        self.road_levels = {}
        self.station_layers = {}
        self.tunnels = {}
        self.explicit_width = set()

    def building(self, o, relation=False):
        t = o.tags
        if not (t.get("building") or t.get("building:part")):
            return
        (self.relations if relation else self.ways).add(o.id)
        bid = -o.id if relation else o.id
        if t.get("railway") == "station" and t.get("layer"):
            try:
                self.station_layers[bid] = int(t.get("layer"))
            except ValueError:
                pass
        if any(
            t.get(k) for k in ("height", "building:height", "building:levels")
        ) or t.get("building") in (
            "bridge",
            "roof",
            "garage",
            "garages",
            "hut",
            "shed",
            "kiosk",
            "carport",
        ):
            self.known_height.add(bid)
        meta = typed_meta(t)
        if meta:
            self.materials[bid] = meta

    def relation(self, o):
        self.building(o, True)

    def way(self, o):
        self.building(o)
        tags = o.tags
        kind = tags.get("highway", "").removesuffix("_link")
        if kind not in MOTOR or tags.get("area") == "yes":
            return
        if tags.get("width"):
            self.explicit_width.add(o.id)
        tunnel = tags.get("tunnel") == "yes" or tags.get("location") == "underground"
        passage = tags.get("tunnel") == "building_passage"
        if tags.get("layer") is not None or tunnel or passage or o.id in OBSERVED_LEVELS:
            self.road_levels[o.id] = min(5, max(-5, road_layer(tags, o.id)))
        if not (tunnel or passage):
            return
        pts = [
            ((n.lon - ORIGIN[0]) * MX, (ORIGIN[1] - n.lat) * MZ)
            for n in o.nodes
            if n.location.valid()
        ]
        if len(pts) < 2:
            return
        try:
            width = float(
                tags.get("width", "")
                or float(tags.get("lanes", "0")) * 3.3
                or MOTOR[kind]
            )
        except ValueError:
            width = MOTOR[kind]
        rank = (
            2
            if kind in ("motorway", "trunk", "primary")
            else int(kind in ("secondary", "tertiary", "raceway"))
        )
        style = 4 if kind in ("footway", "cycleway", "pedestrian") else 0
        self.tunnels[o.id] = (
            LineString(pts),
            [rank, min(75, max(1, width)), self.road_levels[o.id], style, o.id],
        )

    def resolve_collisions(self, path):
        self.collisions = {}
        clashes = self.ways & self.relations
        if not clashes:
            return

        from build_course_scenery import local

        class Outlines(osmium.SimpleHandler):
            def area(inner, area):
                oid = area.orig_id()
                if oid in clashes and (
                    area.tags.get("building") or area.tags.get("building:part")
                ):
                    geom = local(
                        shapely.from_wkb(
                            osmium.geom.WKBFactory().create_multipolygon(area)
                        )
                    )
                    key = oid if area.from_way() else -oid
                    self.collisions[key] = list(parts(geom, "Polygon"))

        Outlines().apply_file(str(path), locations=True, idx="flex_mem")

    def signed(self, oid, geom):
        if oid in self.collisions and -oid in self.collisions:

            def similarity(row):
                union = geom.union(row)
                return geom.intersection(row).area / max(1, union.area)

            return max(
                (oid, -oid),
                key=lambda key: max(map(similarity, self.collisions[key]), default=0),
            )
        return -oid if oid in self.relations and oid not in self.ways else oid


class City:
    def __init__(self, paths, coverage=None):
        self.district_sections = way_sections()
        keys = (central_district_cells() | campus_approach_cells() | campus_approach_cells(lianhua_approach()) | NORTH_BUND_TILES) if coverage is None else set(coverage)
        for path in paths:
            corridor = LineString(path).simplify(2).buffer(MARGIN, quad_segs=3)
            shapely.prepare(corridor)
            keys.update(
                k for k in cells(corridor.bounds) if corridor.intersects(rectangle(k))
            )
        self.rects = {k: rectangle(k) for k in sorted(keys)}
        self.tiles = {k: {tag: [] for tag in "brwgat"} for k in self.rects}
        self.land = defaultdict(lambda: defaultdict(list))
        self.roads = defaultdict(list)
        self.buildings = []
        self.trees = []
        self.stats = Counter()

    def feature_tiles(self, geom):
        for key in cells(geom.bounds):
            rect = self.rects.get(key)
            if rect is not None and geom.intersects(rect):
                yield key, rect

    def road(self, geom, meta):
        rank, width, layer, style, oid = meta
        if style == 0 and oid in self.district_sections:
            width = self.district_sections[oid][0] / 10
        if style == 0 and oid in SCHOOL["frontage"]:
            width = SCHOOL["carriagewayWidth"]
        line = geom.simplify(0.65)
        for key, rect in self.feature_tiles(line):
            for arc in parts(line.intersection(rect), "LineString"):
                linepts = xy(arc.coords)
                if len(linepts) < 2 or (style != 0 and arc.length < 0.35):
                    continue
                # Lines on a boundary belong to exactly one tile.
                mid = arc.interpolate(0.5, normalized=True)
                owner = cell(mid.x, mid.y)
                if owner != key and owner in self.rects and rect.boundary.covers(arc):
                    continue
                self.roads[key].append(
                    [rank, compact(width), linepts, layer, style, oid]
                )

    def area(self, geom, kind):
        if not geom.is_valid:
            geom = shapely.make_valid(geom)
        for poly in parts(geom.simplify(1.0, preserve_topology=True), "Polygon"):
            for key, rect in self.feature_tiles(poly):
                cut = poly.intersection(rect)
                self.land[key][kind].extend(
                    p for p in parts(cut, "Polygon") if p.area > 0.3
                )

    def river(self, geom, width):
        for key, rect in self.feature_tiles(geom.buffer(width / 2 + 2, quad_segs=1)):
            line = geom.intersection(rect.buffer(width + 3))
            if not line.is_empty:
                self.land[key]["line"].append((line, width))

    def final_areas(self):
        for key, kinds in self.land.items():
            rect = self.rects[key]
            for name in ("w", "g", "a"):
                geom = shapely.union_all(kinds[name], grid_size=0.1)
                if name == "w":
                    # Actual shorelines take precedence over estimated channel widths.
                    expanded = (
                        geom.buffer(12, quad_segs=2) if not geom.is_empty else geom
                    )
                    supplements = []
                    for line, width in kinds["line"]:
                        rest = line.difference(expanded)
                        if not rest.is_empty:
                            buffered = rest.buffer(width / 2, quad_segs=2).intersection(
                                rect
                            )
                            supplements.append(buffered)
                    if supplements:
                        geom = shapely.union_all([geom, *supplements], grid_size=0.1)
                    geom = visible_campus_water(geom, self.roads[key])
                for poly in parts(geom, "Polygon"):
                    if poly.area > 0.55:
                        rim, holes = shell(poly)
                        if len(rim) >= 3:
                            self.tiles[key][name].append(
                                [rim, [h for h in holes if len(h) >= 3]]
                            )

    def final_roads(self):
        for key, rows in self.roads.items():
            # Only coincident segments on the same grade/style are duplicates. Parallel
            # carriageways and bridges over another road remain separate.
            seen = {}
            for r in rows:
                pts = tuple(tuple(p) for p in r[2])
                k = (r[3], r[4], min(pts, pts[::-1]))
                if k not in seen or (r[0], r[1]) > (seen[k][0], seen[k][1]):
                    seen[k] = r
            self.stats["duplicateRoadPieces"] += len(rows) - len(seen)
            self.tiles[key]["r"] = list(seen.values())

    def final_trees(self):
        occupied = defaultdict(list)
        for t in sorted(
            self.trees, key=lambda t: (not (len(t) > 2 and t[-1] == 1), len(t) <= 2)
        ):
            p, q = math.floor(t[0] / 4), math.floor(t[1] / 4)
            near = (
                s
                for a in (p - 1, p, p + 1)
                for b in (q - 1, q, q + 1)
                for s in occupied.get((a, b), ())
            )
            same = any(
                math.hypot(s[0] - t[0], s[1] - t[1])
                < (0.65 if len(t) <= 2 or (len(t) > 2 and t[-1] == 1) else 2.4)
                for s in near
            )
            if same:
                self.stats["duplicateTreePoints"] += 1
                continue
            key = cell(t[0], t[1])
            if key in self.tiles:
                self.tiles[key]["t"].append([compact(v) for v in t])
                occupied[(p, q)].append(t)

    def save(self, out, *, skip_empty=False, publish_index=True):
        out.mkdir(parents=True, exist_ok=True)
        self.final_areas()
        self.final_roads()
        self.final_trees()
        total = Counter()
        keys = []
        for (i, j), data in self.tiles.items():
            # The scene already supplies base terrain when a cell has no mapped features.
            if skip_empty and not any(data.values()):
                continue
            key = [i, j]
            keys.append(key)
            total.update({k: len(v) for k, v in data.items()})
            write(out / f"{i}_{j}.json", data)
        rev = {
            "size": SIDE,
            "origin": ORIGIN,
            "tiles": keys,
            "coordinates": "absolute local metres, x east and z south",
            "counts": dict(total),
            "merge": dict(self.stats),
            "sources": [
                {
                    "name": "OpenStreetMap contributors, Shanghai extract, 2026-11-29; local Bund survey 2026-11-30",
                    "url": "https://download.openstreetmap.fr/extracts/asia/china/shanghai.osm.pbf",
                    "license": "ODbL 1.0",
                    "licenseUrl": "https://www.openstreetmap.org/copyright",
                },
                {
                    "name": "Wanben Wu, CNBH-10 m 2020 building height estimates",
                    "url": "https://doi.org/10.5281/zenodo.7923866",
                    "license": "CC BY 4.0",
                    "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
                },
                {
                    "name": "WRI / Meta High Resolution Canopy Height Maps v2, CC BY 4.0",
                    "url": "https://registry.opendata.aws/dataforgood-fb-forests/",
                },
                {
                    "name": "OpenMapTiles / OpenFreeMap (OpenStreetMap), legacy Bund footprint fallback",
                    "url": "https://openfreemap.org/",
                },
            ],
        }
        if publish_index:
            write(out / "index.json", rev)
        return rev


def db_features(db, rects):
    ids = set()
    for r in rects.values():
        x, z, xx, zz = r.bounds
        ids.update(
            i
            for (i,) in db.execute(
                "select id from boxes where hi>=? and lo<=? and bottom>=? and top<=?",
                (x - 4, xx + 4, z - 4, zz + 4),
            )
        )
    ids = sorted(ids)
    for i in range(0, len(ids), 600):
        sub = ids[i : i + 600]
        for kind, wkb, raw in db.execute(
            "select kind,geom,data from features where id in ("
            + ",".join("?" * len(sub))
            + ") order by id",
            sub,
        ):
            if kind in (
                "building",
                "road",
                "park",
                "water",
                "apron",
                "waterline",
                "tree",
            ):
                yield kind, shapely.from_wkb(wkb), json.loads(raw)


def collect_routes(assets, network):
    catalog = load(assets / "routes/catalog.json")
    paths = []
    attr = {}
    crowns = []
    rows = 0
    feature_count = set()
    for info in catalog:
        city_root = assets / "routes" / info["id"]
        bund = info["id"] == "bund-lujiazui"
        track = load(assets / "track.json" if bund else city_root / "track.json")
        paths.append(track["points"])
        crown = city_root / "canopy.json"
        if crown.exists():
            crowns.extend(load(crown)["crowns"])
        if bund:
            continue
        city = load(city_root / "city.json")
        for h, base, ring, palette, holes, oid, is_part in city["buildings"]:
            rows += 1
            feature_count.add((oid, tuple(ring[0])))
            tags = city.get("buildingTags", {}).get(str(oid), {})
            key = (oid, is_part)
            # A multi-polygon relation can have separate outer shells. Retain all shells,
            # and assign each one its own sampled height at its observed position.
            samples = attr.setdefault(key, {})
            centre = Polygon(ring).representative_point()
            pos = (round(centre.x), round(centre.y))
            old = samples.get(pos)
            if old is None or len(tags) > len(old[2]):
                samples[pos] = (h, palette, tags)
    if network:
        paths.extend(
            link["points"] for link in load(network)["links"] if len(link["points"]) > 1
        )
    return paths, attr, crowns, rows - len(feature_count)


def apply_buildings(city, features, legacy):
    # Drop true geometric duplicates only, retaining separate towers and stacked parts.
    unique = {}
    for row in features:
        poly, h, base, style, oid, is_part, priority, tags = row
        centre = poly.representative_point()
        if cell(centre.x, centre.y) not in city.tiles:
            continue
        quant = shapely.set_precision(Polygon(poly.exterior), 0.2)
        if quant.is_empty:
            continue
        sig = (
            shapely.to_wkb(shapely.normalize(quant)),
            is_part,
            round(base, 1),
            round(h, 1) if is_part else 0,
        )
        old = unique.get(sig)
        if old is not None:
            city.stats["coincidentBuildingShells"] += 1
        if old is None or (priority, len(poly.interiors), len(tags)) > (
            old[6],
            len(old[0].interiors),
            len(old[7]),
        ):
            unique[sig] = row
    rows = list(unique.values())
    geoms = [r[0] for r in rows]
    tree = STRtree(geoms)
    occupied = set()
    for i, row in enumerate(rows):
        geom, _, base, _, _, is_part, priority, _ = row
        if priority < 2:
            continue
        for j in tree.query(geom, predicate="intersects"):
            other = rows[j]
            if (
                other[6] >= priority
                or is_part != other[5]
                or abs(base - other[2]) > 0.3
                or j in occupied
            ):
                continue
            common = geom.intersection(other[0]).area
            if common > 0.88 * max(geom.area, other[0].area):
                occupied.add(j)
    # A generic whole-building outline can share a roof with detailed OSM parts.
    # Suppress its box only when the collection of parts actually covers its plan.
    for i, row in enumerate(rows):
        geom, _, base, _, _, is_part, priority, _ = row
        if i in occupied or is_part or priority >= 2:
            continue
        portions = []
        for j in tree.query(geom, predicate="intersects"):
            part = rows[j]
            if (
                not part[5]
                or j in occupied
                or part[2] > base + 2
                or part[0].area > geom.area * 1.06
            ):
                continue
            if part[0].intersection(geom).area >= part[0].area * 0.95:
                portions.append(part[0])
        if (
            portions
            and shapely.union_all(portions).intersection(geom).area > 0.96 * geom.area
        ):
            occupied.add(i)
    city.stats["supersededBuildingShells"] = len(occupied)
    # Old vector-tile polygons are a last resort; clipped or overlapping copies
    # have no OSM identity and must never overwrite a surveyed complete footprint.
    shadows = []
    for h, base, ring in legacy["buildings"]:
        candidate = polygon(ring)
        for geom in parts(candidate, "Polygon"):
            centre = geom.representative_point()
            if cell(centre.x, centre.y) not in city.tiles:
                continue
            if geom.area < 24:
                continue
            query = geom.buffer(1)
            if any(
                geom.intersection(geoms[j]).area > min(geom.area, geoms[j].area) * 0.20
                or geoms[j].covers(centre)
                for j in tree.query(query)
            ):
                city.stats["discardedLegacyFootprints"] += 1
                continue
            shadows.append((geom, h, base, 0, 0, 0, 0, {}))
    city.stats["retainedUnmatchedLegacyFootprints"] = len(shadows)
    for geom, h, base, style, oid, is_part, priority, tags in [
        r for n, r in enumerate(rows) if n not in occupied
    ] + shadows:
        # Snap the polygon topology before writing decimals; rounding a very
        # narrow wall/courtyard independently could create a self-intersection.
        for part in parts(shapely.set_precision(geom, 0.1), "Polygon"):
            ring, holes = shell(part)
            if len(ring) < 3:
                continue
            entry = [
                compact(h),
                ring,
                compact(base),
                style,
                [hole for hole in holes if len(hole) >= 3],
                oid,
            ]
            if tags:
                entry.append(tags)
            centre = part.representative_point()
            owner = cell(centre.x, centre.y)
            if owner in city.tiles:
                city.tiles[owner]["b"].append(entry)


def yanchao_bridge_houses(rows, survey):
    # All registered roofs are well inside tile 26_14. Upstream independently
    # mapped building walls take precedence over supplementary traced outlines.
    base = (1 << 49) + survey["way"] * 64
    retained = [row for row in rows if not base <= row[5] < base + 64]
    walls = [polygon(row[1], row[4]) for row in retained if row[2] < 2.9]
    for feature in survey["features"]:
        row = feature["row"]
        roof = polygon(row[1], row[4])
        if not any(roof.intersection(other).area > .45 * min(roof.area, other.area) for other in walls):
            retained.append(row)
    return retained


def structure_envelopes(assets, selected_cells):
    """Use the same registered models for the low-detail bodies of the PVG canopy and
    the circuit's overhead bridges. A coarse solid OSM box would block the roads below.
    The source nodes in both site.glb files use translational transforms in local metres.
    """
    from build_lujiazui_finishes import accessor, read_glb

    specifications = {
        "shanghai-circuit": (
            107371135,
            [
                ("A · Double-tier grandstand", {"concrete", "stadiumSeats"}, 0),
                ("A · Perforated lantern canopy", {"metal", "silver"}, None),
                ("Elliptical east bridge", {"metal", "silver"}, None),
                ("Elliptical west bridge", {"metal", "silver"}, None),
            ],
        ),
        "pudong-airport": (
            41128791,
            [
                (
                    "Terminal 1 · curtain-wall hall and concourse",
                    {"metal", "silver"},
                    0,
                ),
                (
                    "Terminal 1 · steel wing and public departure portico",
                    {"metal", "silver"},
                    None,
                ),
            ],
        ),
    }
    groups = []
    for course, (osm_id, nodes) in specifications.items():
        folder = assets / "routes" / course
        origin = np.asarray(load(folder / "track.json")["siteOrigin"])
        # Both precinct models lie within a few cells of their local origin.
        if not any(key in selected_cells for key in cells([*(origin - 2400), *(origin + 2400)])):
            continue
        doc, raw = read_glb((folder / "site.glb").read_bytes())
        by_name = {node.get("name"): node for node in doc["nodes"]}
        for name, materials, base in nodes:
            node = by_name[name]
            triangles = []
            for prim in doc["meshes"][node["mesh"]]["primitives"]:
                if doc["materials"][prim["material"]]["name"] not in materials:
                    continue
                pos = accessor(doc, raw, prim["attributes"]["POSITION"]) + node.get(
                    "translation", [0, 0, 0]
                )
                indices = (
                    accessor(doc, raw, prim["indices"]).ravel()
                    if "indices" in prim
                    else np.arange(len(pos))
                )
                triangles.append(pos[indices].reshape(-1, 3, 3))
            tris = np.concatenate(triangles)
            projected = shapely.polygons(tris[:, :, [0, 2]] + origin)
            usable = shapely.is_valid(projected) & (shapely.area(projected) > 0.02)
            silhouette = shapely.union_all(projected[usable], grid_size=0.08)
            # Close centimetre-wide cladding joints in the low-detail outline.
            silhouette = (
                silhouette.buffer(0.15, quad_segs=2)
                .buffer(-0.15, quad_segs=2)
                .simplify(0.45)
            )
            underside = float(tris[:, :, 1].min()) if base is None else base
            top = float(tris[:, :, 1].max())
            for polygon_ in parts(silhouette, "Polygon"):
                if polygon_.area >= 3:
                    groups.append(
                        (polygon_, top, underside, 1, osm_id, int(base is None), 3, {})
                    )
    return groups


def refresh_campus_crossings(out, index):
    # Update only the visible water rings in previously built approach cells.
    selected = set()
    for crossing in SCHOOL["coveredWater"]:
        x, z = crossing["center"]
        radius = crossing["radius"]
        selected.update(cells((x-radius, z-radius, x+radius, z+radius)))
    known = set(map(tuple, index["tiles"]))
    for x, z in sorted(selected & known):
        path = out / f"{x}_{z}.json"
        tile = load(path)
        rings = []
        changed = False
        for row in tile["w"]:
            water = polygon(*row)
            visible = visible_campus_water(water, tile["r"])
            if water.area - visible.area < .5:
                rings.append(row)
                continue
            changed = True
            rings.extend(shell(part) for part in parts(visible, "Polygon") if part.area > .55)
        if changed:
            index["counts"]["w"] += len(rings) - len(tile["w"])
            tile["w"] = rings
            write(path, tile)


def run(args):
    assets = args.assets
    campus = getattr(args, "extend_fengxian_campus", False)
    lianhua = getattr(args, "extend_lianhua_campus", False)
    previous = load(args.out / "index.json") if args.only_north_bund or args.extend_central or args.extend_river_bridges or campus or lianhua else None
    coverage = NORTH_BUND_TILES if args.only_north_bund else None
    bridge_roads = load(Path(__file__).resolve().parents[1]/"src/huangpu-bridge-roads.json")
    bridge_paths = [LineString(road["points"]) for b in bridge_roads.values() for road in b["carriageways"]]
    if campus:
        refresh_campus_crossings(args.out, previous)
        coverage = campus_approach_cells()
        coverage -= set(map(tuple, previous["tiles"]))
        if not coverage:
            write(args.out / "index.json", previous)
            print("Fengxian campus and highway approach are covered.")
            return
    if lianhua:
        coverage = campus_approach_cells(lianhua_approach()) - set(map(tuple, previous["tiles"]))
        if not coverage:
            print("Lianhua campus approaches are already covered.")
            return
    if args.extend_river_bridges:
        bridge_links = load(assets / "city-world/network.json")["links"]
        feeders = [LineString(link["points"]) for link in bridge_links if link.get("modelDeck")]
        buffered = [path.buffer(MARGIN) for path in [*bridge_paths, *feeders]]
        coverage = {key for area in buffered for key in cells(area.bounds) if area.intersects(rectangle(key))}
        coverage -= set(map(tuple, previous["tiles"]))
        if not coverage:
            print("Both bridge corridors are covered.")
            return
    if args.extend_central:
        empty = {(x, z) for z, lo, hi in previous.get("emptyDistrictRuns", []) for x in range(lo, hi + 1)}
        coverage = central_district_cells() - set(map(tuple, previous["tiles"])) - empty
        if not coverage:
            print("All requested district cells already have scenery tiles.")
            return
    paths, attrs, crowns, repeats = collect_routes(assets, args.network)
    city = City([*paths, *bridge_paths] if coverage is None else [], coverage)
    city.stats["repeatedRouteBuildingObservations"] = repeats
    city.trees += crowns
    city.trees += load(Path(__file__).resolve().parent / "surveys/north-bund-canopy.json")["crowns"]
    survey = load(assets / "shanghai/districts.json")
    info_kiosk = load(assets / "shanghai/bund-info.json")
    districts = {signed_id(row["id"]): row for row in survey["buildings"]}
    street_width = {
        row[4]: row[2] for row in survey["streets"]["lines"] if row[0] == "road"
    }
    streets = {
        row[4]: row
        for row in survey["streets"]["lines"]
        if row[0] in ("road", "walk", "steps", "pier")
    }
    info = OsmInfo()
    info.apply_file(str(args.pbf), locations=True, idx="flex_mem")
    info.resolve_collisions(args.pbf)
    print(
        f"{len(city.tiles)} cells; {len(info.relations)} building relations; {len(info.tunnels)} tunnel and passage ways",
        flush=True,
    )
    features = structure_envelopes(assets, city.rects)
    model_envelopes = {row[4] for row in features}
    city.stats["envelopesFromRegisteredStructures"] = len(features)
    sampler = None
    if args.heights:
        import rasterio
        from enrich_street_buildings import height
        from pyproj import Transformer

        sampler = rasterio.open(args.heights)
        transformer = Transformer.from_crs(4326, sampler.crs, always_xy=True)
    with sqlite3.connect(args.database) as db:
        from build_course_scenery import generate_index

        generate_index(db, args.pbf)
        for kind, geom, attr in db_features(db, city.rects):
            if kind == "building":
                h, base, style, raw, is_part = attr
                oid = info.signed(raw, geom)
                if oid in districts or oid in model_envelopes:
                    continue
                geom = geom.simplify(0.5, preserve_topology=True)
                if geom.area < 6:
                    continue
                centre = geom.representative_point()
                if cell(centre.x, centre.y) not in city.tiles:
                    continue
                tags = dict(info.materials.get(oid, {}))
                route = attrs.get((raw, is_part))
                if route:
                    pos = (centre.x, centre.y)
                    pick = min(
                        route, key=lambda p: math.hypot(p[0] - pos[0], p[1] - pos[1])
                    )
                    if math.dist(pos, pick) < 12 or len(route) == 1:
                        h, style, detail = route[pick]
                        tags.update(detail)
                elif (
                    sampler
                    and not is_part
                    and base <= 0.1
                    and oid not in info.known_height
                ):
                    ring, holes = shell(geom)
                    sampled = height(sampler, transformer, ring, holes)
                    if sampled is not None:
                        h = max(base + 1, sampled)
                        city.stats["additionalHeightSamples"] += 1
                # A level-3 metro platform passes above the S20 at Gongfu Xincun.
                # Keep its OSM roof and allow the mapped lower transport deck to pass.
                # Absolute floor elevations are estimated from the game's deck spacing.
                if (
                    oid == 460289574
                    and base <= 0.1
                    and info.station_layers.get(oid, 0) > 1
                ):
                    base = min(h - 2.5, (info.station_layers[oid] - 1) * 5.45)
                    city.stats["elevatedStationEnvelopes"] += 1
                features.append(
                    (
                        geom,
                        h,
                        base,
                        PALETTE.get(tags.get("material"), style),
                        oid,
                        is_part,
                        1,
                        tags,
                    )
                )
            elif kind == "road":
                rank, width, layer, style, oid = attr
                if oid in street_width and oid not in info.explicit_width:
                    width = street_width[oid]
                layer = info.road_levels.get(oid, layer)
                city.road(geom, [rank, width, layer, style, oid])
                streets.pop(oid, None)
            elif kind in ("water", "park", "apron"):
                city.area(geom, {"water": "w", "park": "g", "apron": "a"}[kind])
            elif kind == "waterline":
                city.river(geom, attr[0])
            else:
                city.trees.append([geom.x, geom.y])
    if sampler:
        sampler.close()
    for geom, meta in info.tunnels.values():
        city.road(geom, meta)
        streets.pop(meta[4], None)
    for oid, (kind, points, width, bridge, _) in streets.items():
        city.road(
            LineString(points),
            [0, width, int(bridge != 0), 0 if kind == "road" else 4, oid],
        )
        city.stats["supplementalBundStreetWays"] += 1
    for oid, row in districts.items():
        if row.get("covered") and not row.get("front"):
            continue
        h, base = row["h"], row.get("base", 0)
        style = {"glass": 1, "stone": 2}.get(row["skin"], 0)
        tags = dict(info.materials.get(oid, {}))
        if row.get("roof") in SHAPES and row["roof"] != "flat":
            tags["roof"] = row["roof"]
        for src, dst in [
            ("tint", "wall"),
            ("roofTint", "roofTint"),
            ("roofRise", "rise"),
        ]:
            if src in row:
                tags[dst] = row[src]
        # The eastern tip of this promenade footprint now holds the separate
        # low visitor centre. The remainder is still the original building.
        shells = (
            info_kiosk["retainedPoly"]
            if row["id"] == info_kiosk["sourceBuildingId"]
            else row["poly"]
        )
        for shell_ in shells:
            for part in parts(polygon(shell_[0], shell_[1:]), "Polygon"):
                if part.area > 3:
                    features.append(
                        (part, h, base, style, oid, int(bool(row.get("part"))), 2, tags)
                    )
    apply_buildings(city, features, load(assets / "city.json"))
    from pudong_road_revisions import SURVEY as pudong_roads, city_fragments, revise_tile
    revision = load(pudong_roads)
    updated_fragments = city_fragments(revision)
    # City.save finalises city.roads after building import. Replace that staging
    # list so previous pieces and their newly split road/bridge IDs cannot coexist.
    for key in city.tiles:
        if key in updated_fragments or any(str(row[5]) in revision['roads'] for row in city.roads.get(key, [])):
            city.roads[key] = revise_tile(key, city.roads.get(key, []), revision, updated_fragments)
    houses = load(Path(__file__).parent / "surveys/yanchao-bridge-buildings.json")
    bridge_tile = city.tiles.get(tuple(houses["tile"]))
    if bridge_tile is not None:
        bridge_tile["b"] = yanchao_bridge_houses(bridge_tile["b"], houses)
    index = city.save(args.out, skip_empty=args.extend_central, publish_index=previous is None)
    if previous:
        keys = sorted(set(map(tuple, previous["tiles"])) | set(map(tuple, index["tiles"])))
        counts = Counter()
        for x, z in keys:
            counts.update({k: len(v) for k, v in load(args.out / f"{x}_{z}.json").items()})
        if args.extend_central:
            previous["emptyDistrictRuns"] = empty_runs((empty | coverage) - set(keys))
        previous.update(tiles=keys, counts=dict(counts))
        write(args.out / "index.json", previous)
        index = previous
    print(
        "Saved",
        len(index["tiles"]),
        "tiles",
        index["counts"],
        index["merge"],
        flush=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    area = parser.add_mutually_exclusive_group()
    area.add_argument("--only-north-bund", action="store_true", help="Refresh only the North Bund extension in a built tile index")
    area.add_argument("--extend-river-bridges", action="store_true", help="Build missing banks and approach cells around the Yangpu and Lupu crossings")
    area.add_argument("--extend-lianhua-campus", action="store_true", help="Add missing streets and scenery around Lianhua Road campus")
    area.add_argument("--extend-fengxian-campus", action="store_true", help="Add missing cells along the Fengxian campus public road approach")
    area.add_argument("--extend-central", action="store_true", help="Extend the existing tile index to all registered Shanghai district boundaries")
    parser.add_argument("--assets", type=Path, required=True)
    parser.add_argument("--pbf", type=Path, required=True)
    parser.add_argument("--database", type=Path, required=True)
    parser.add_argument("--network", type=Path)
    parser.add_argument("--heights", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    run(parser.parse_args())
