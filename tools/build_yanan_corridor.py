"""Reconstruct the front two street blocks on the Yan'an elevated corridor.
Inputs: Shanghai OSM PBF, Overture 2026-11-18 buildings GeoParquet (bbox
121.313,31.169,121.495,31.240 or larger), Wu et al.'s CNBH-10m Shanghai TIFF, and Che et al.'s 3D-GloBFP tile 2435.
All footprints, voids and heights use the same east/south metre frame as the race.
"""

import argparse
import gzip
import hashlib
import json
from collections import Counter
from contextlib import ExitStack
from pathlib import Path

import numpy as np
import osmium
import pyarrow.parquet as pq
import rasterio
import shapefile
import shapely
from build_course_scenery import PALETTE, local, number
from build_night_building_uses import NAMES, TYPES, building_use
from build_shared_city_tiles import compact, shell
from enrich_street_buildings import SHAPES, tint
from enrich_street_buildings import height as raster_height
from pyproj import Transformer
from rasterio.windows import Window, from_bounds
from shapely.geometry import Polygon, box, shape
from shapely.ops import unary_union

WIDTH = 180
# East of Henan Rd the viaduct comes down to Yan'an East Road at the Bund.
TERMINAL = local(box(121.4831, 31.227, 121.49, 31.24))
SCOPE = box(121.348, 31.177, 121.493, 31.241)
LANE_WIDTH = {
    "motorway": 12,
    "trunk": 11,
    "primary": 12,
    "secondary": 8,
    "tertiary": 7,
    "residential": 5.2,
    "service": 3.5,
}
NON_ROOMS = {
    "garages",
    "garage",
    "carport",
    "shed",
    "hut",
    "roof",
    "storage_tank",
    "greenhouse",
    "construction",
    "ruins",
    "kiosk",
}
MATERIALS = {"glass", "brick", "stone", "metal", "concrete", "plaster", "timber"}
FACADE_COLORS = {
    "grey": "#888682",
    "gray": "#888682",
    "beige": "#c8bca4",
    "white": "#cccac1",
}


class Survey(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.factory = osmium.geom.WKBFactory()
        self.axis, self.streets, self.blocks, self.land, self.closed = (
            [],
            [],
            [],
            [],
            [],
        )
        self.ways = {}

    def way(self, w):
        t = w.tags
        hw = t.get("highway", "")
        if hw.removesuffix("_link") not in LANE_WIDTH:
            return
        try:
            line = shapely.from_wkb(self.factory.create_linestring(w))
        except (RuntimeError, ValueError, osmium.InvalidLocationError):
            return
        if not line.intersects(SCOPE):
            return
        line = local(line)
        if t.get("name") == "延安高架路" and hw in ("trunk", "motorway"):
            self.axis.append(line)
            self.ways[w.id] = [[round(x, 2), round(z, 2)] for x, z in line.coords]
        if t.get("name") == "延安东路" and hw == "primary":
            terminal = line.intersection(TERMINAL)
            if not terminal.is_empty:
                self.axis.append(terminal)
        if t.get("tunnel") != "yes" and t.get("service") != "driveway":
            width = number(t.get("width"), LANE_WIDTH[hw.removesuffix("_link")])
            self.streets.append(
                line.buffer(max(0.8, min(24, width * 0.40)), cap_style="flat")
            )

    def area(self, a):
        t = dict(a.tags)
        is_building = t.get("building") not in (None, "no") or t.get(
            "building:part"
        ) not in (None, "no")
        land = TYPES.get(t.get("landuse")) or TYPES.get(t.get("amenity"))
        cleared = t.get("landuse") == "construction" or t.get("natural") == "water"
        if not (land or is_building or cleared):
            return
        try:
            area = shapely.from_wkb(self.factory.create_multipolygon(a))
            if not SCOPE.intersects(area):
                return
            polygons = shapely.get_parts(shapely.make_valid(local(area)))
        except (ValueError, RuntimeError, osmium.InvalidLocationError):
            return
        ident = a.orig_id() if a.from_way() else -a.orig_id()
        for poly in polygons:
            if poly.geom_type != "Polygon" or poly.area < 5:
                continue
            if is_building:
                self.blocks.append((ident, poly, t))
            elif cleared:
                self.closed.append(poly)
            elif land:
                self.land.append((poly, land))


def compact_tags(tags):
    result = {}
    roof = tags.get("roof:shape")
    if roof in SHAPES:
        result["roof"] = roof
        rise = number(tags.get("roof:height"), number(tags.get("roof:levels"), 0) * 3)
        if rise > 0:
            result["rise"] = compact(rise)
    mat = tags.get("building:material") or tags.get("facade:material")
    if mat in MATERIALS:
        result["material"] = mat
    for key, target in [
        ("building:colour", "wall"),
        ("colour", "wall"),
        ("roof:colour", "roofTint"),
    ]:
        val = tags.get(key)
        if target not in result and (color := FACADE_COLORS.get(val) or tint(val)):
            result[target] = color
    return result


def roof_colour(images, poly):
    # Erode the polygon to avoid mixing the street with the roof. These 10 m
    # Sentinel pixels describe roof finish only and carry no building height.
    zone = poly.buffer(-2.5)
    if zone.area < 340:
        return None
    left, top, right, bottom = zone.bounds
    samples = []
    for ds, project, unproject in images:
        from build_course_scenery import LAT, LON, MX, MZ

        lon, lat = (
            LON + np.array([left, right]) / MX,
            LAT - np.array([top, bottom]) / MZ,
        )
        x, y = project.transform(lon, lat)
        bounds = from_bounds(
            min(x) - 10, min(y) - 10, max(x) + 10, max(y) + 10, ds.transform
        )
        window = Window(
            int(bounds.col_off),
            int(bounds.row_off),
            int(bounds.width) + 2,
            int(bounds.height) + 2,
        )
        pixels = ds.read([1, 2, 3], window=window)
        yy, xx = np.indices(pixels.shape[1:])
        u, v = ds.window_transform(window) * (xx + 0.5, yy + 0.5)
        lon, lat = unproject.transform(u, v)
        inside = shapely.contains_xy(zone, (lon - LON) * MX, (LAT - lat) * MZ)
        rgb = pixels[:, inside].T.astype(float)
        if len(rgb) < 3:
            continue
        valid = rgb[
            (rgb.min(axis=1) > 28)
            & (rgb.max(axis=1) < 242)
            & (rgb[:, 1] < rgb[:, 0] + 12)
        ]
        if len(valid) < max(3, len(rgb) * 0.66):
            continue
        q1, mid, q3 = np.percentile(valid, [25, 50, 75], axis=0)
        if max(q3 - q1) < 46:
            samples.append(mid)
    if not samples:
        return None
    rgb = np.median(samples, axis=0)
    # Reduce the visible-band TCI colour cast; large roofs keep their measured hue.
    mean = np.mean(rgb)
    result = np.clip(0.65 * (rgb - mean) + mean, 52, 195).astype(int)
    return "#{:02x}{:02x}{:02x}".format(*tuple(result))


def building_heights(path, corridor):
    geometries, heights = [], []
    # The provincial grid is much larger than the city; read only shape records
    # within Shanghai's viaduct envelope before checking individual polygons.
    with shapefile.Reader(str(path)) as reader:
        for record in reader.iterShapeRecords(bbox=SCOPE.bounds):
            value = record.record["Height"]
            if not value or not 2 <= value <= 632:
                continue
            geom = local(shape(record.shape.__geo_interface__))
            if not corridor.intersects(geom):
                continue
            for poly in shapely.get_parts(shapely.make_valid(geom)):
                if poly.geom_type == "Polygon" and poly.area >= 8:
                    geometries.append(poly)
                    heights.append(value)
    index = shapely.STRtree(geometries)

    def lookup(poly):
        best = 0.67
        value = None
        for i in index.query(poly, predicate="intersects"):
            other = geometries[i]
            overlap = other.intersection(poly).area
            score = overlap / max(1, poly.area + other.area - overlap)
            if score > best:
                best, value = score, heights[i]
        return round(value, 1) if value is not None else None

    return lookup


def build(args):
    survey = Survey()
    survey.apply_file(str(args.pbf), locations=True, idx="flex_mem")
    corridor = unary_union(survey.axis).buffer(WIDTH)
    shapely.prepare(corridor)
    include = corridor.intersects
    height_at = building_heights(args.footprint_heights, corridor)
    blocks = [(i, p, t) for i, p, t in survey.blocks if include(p)]
    mapped = shapely.STRtree([p for _, p, _ in blocks])
    land = [(p, k) for p, k in survey.land if include(p)]
    zoning = shapely.STRtree([p for p, _ in land])
    road = shapely.STRtree(
        [p for p in survey.streets if include(p)]
        + [p for p in survey.closed if include(p)]
    )
    out = []
    stats = Counter()
    dataset = []
    # New custom reconstructions may occupy an otherwise unmapped parcel.
    # A photointerpreted replacement must never project a roof through them.
    custom = []
    for record in (args.assets / "shanghai/yanan").glob("*.json"):
        if record.with_suffix(".glb").exists():
            spec = json.loads(record.read_bytes())
            custom.extend(Polygon(w[2], w[3]).buffer(0.4) for w in spec["walls"])
            custom.extend(Polygon(ring) for ring in spec.get("openCourts", []))
    detail_footprints = shapely.STRtree(custom)
    existing = {}
    for file in sorted((args.assets / "routes").glob("*/city.json")):
        for h, base, ring, style, holes, i, *_ in json.loads(file.read_bytes())[
            "buildings"
        ]:
            existing.setdefault(abs(i), (h, base, style))

    # Rows in the published extract may contain ambiguous or wing-specific
    # lists of levels. Never convert such a list to a single exact count.
    def use_at(poly, tags):
        use = building_use(tags)
        if use:
            return NAMES[use]
        candidates = zoning.query(poly.representative_point(), predicate="within")
        return (
            NAMES[land[min(candidates, key=lambda j: land[j][0].area)][1]]
            if len(candidates)
            else None
        )

    def append(ident, poly, tags, sensor=False):
        if tags.get("location") == "underground" or number(tags.get("layer"), 0) < 0:
            return False
        ring, holes = shell(poly.simplify(0.18, preserve_topology=True))
        if len(ring) < 3:
            return False
        props = compact_tags(tags)
        use = use_at(poly, tags)
        if use:
            props["occupancy"] = use
        # In OSM levels includes building:min_level, excludes roof:levels.
        raw = tags.get("building:levels", "")
        levels = int(raw) if raw.isdecimal() and int(raw) <= 180 else 0
        start = int(number(tags.get("building:min_level"), 0))
        base = number(tags.get("min_height"), start * 3.05)
        top = number(tags.get("height") or tags.get("building:height"), 0)
        kind = tags.get("building") or tags.get("building:part")
        ground = kind in NON_ROOMS
        matched = (
            None
            if ground or base > 0.1 or tags.get("building:part") or top > base
            else height_at(poly)
        )
        if top > base:
            basis = "height"
        elif matched and (not levels or 2.6 < matched / levels < 5.3):
            top, basis = matched, "GloBFP"
        elif levels > start and levels <= 180:
            # Same floor index as the mapped elevations. Roof-only parts keep
            # their own elevation and never project more apartment windows.
            storey = {"hotel": 3.25, "office": 3.7, "civic": 3.55, "retail": 3.9}.get(
                use, 3.05
            )
            top = max(base + 0.6, (levels - start) * storey + base) + props.get(
                "rise", 0
            )
            basis = "levels"
        elif (
            not ground
            and base <= 0.1
            and not tags.get("building:part")
            and (sample := raster_height(ds, proj, ring, holes))
        ):
            top, basis = sample, "CNBH"
        elif sensor:
            return False
        else:
            previous = existing.get(abs(ident))
            top = (
                previous[0]
                if previous and previous[0] > base
                else base + (3.2 if ground else 5 if poly.area < 160 else 9)
            )
            basis = "estimate"
        if not 0 <= base < top <= 675:
            return False
        props["heightSource"] = basis
        if 0 <= start < levels <= 180:
            props["levels"] = levels - start
            stats["floorRecords"] += 1
        if "roofTint" not in props and (colour := roof_colour(images, poly)):
            props["roofTint"] = colour
            stats["roofColours"] += 1
        if ground:
            props["unoccupied"] = True
        style = PALETTE.get(kind, 0)
        if use in ("industrial",):
            style = 3
        if props.get("material") == "glass":
            style = 1
        out.append([compact(top), ring, compact(base), style, holes, ident, props])
        stats[basis] += 1
        stats["buildingParts" if tags.get("building:part") else "buildingOutlines"] += 1
        return True

    pbf_ids = {i for i, _, _ in blocks}
    # Each OSM building and part is registered once. Suppress the only outline
    # of a complete part-covered tower, otherwise its low-detail roof closes the
    # open space between stepped volumes.
    parts = [p for _, p, t in blocks if t.get("building:part") not in (None, "no")]
    index = shapely.STRtree(parts)
    suppressed = set()
    with ExitStack() as stack:
        ds = stack.enter_context(rasterio.open(args.height_tif))
        images = []
        for path in args.sentinel:
            rgb = stack.enter_context(rasterio.open(path))
            images.append(
                (
                    rgb,
                    Transformer.from_crs(4326, rgb.crs, always_xy=True),
                    Transformer.from_crs(rgb.crs, 4326, always_xy=True),
                )
            )
        proj = Transformer.from_crs(4326, ds.crs, always_xy=True)
        for ident, poly, tags in blocks:
            if not tags.get("building:part") and len(
                hits := index.query(poly, predicate="intersects")
            ):
                children = [
                    parts[h]
                    for h in hits
                    if poly.buffer(0.6).covers(parts[h].representative_point())
                ]
                if (
                    children
                    and unary_union(children).intersection(poly).area > 0.83 * poly.area
                ):
                    suppressed.add(ident)
                    continue
            append(ident, poly, tags)
        # Include imagery-derived shapes only in verified gaps, away from
        # present-day road surfaces and construction/water polygons. The height
        # estimate must have four in-footprint pixels passing the spread test.
        candidates = pq.read_table(args.overture, columns=["id", "geometry", "sources"])
        accepted = []
        seen = set()
        for rec in candidates.to_pylist():
            if rec["sources"][0]["dataset"] == "OpenStreetMap":
                continue
            geom = local(shapely.from_wkb(rec["geometry"]))
            if not include(geom):
                continue
            for poly in shapely.get_parts(shapely.make_valid(geom)):
                if poly.geom_type != "Polygon" or poly.area < 35 or not include(poly):
                    continue
                # More reliable mapped and source-matched buildings take priority.
                if any(
                    poly.intersection(other).area > 0.10 * min(poly.area, other.area)
                    or poly.distance(other) < 0.75
                    for other in mapped.geometries.take(mapped.query(poly.buffer(1)))
                ):
                    continue
                if any(
                    poly.intersection(other).area > 0.1 * min(poly.area, other.area)
                    for other in detail_footprints.geometries.take(
                        detail_footprints.query(poly)
                    )
                ):
                    continue
                if any(
                    poly.intersection(other).area > 0.08 * poly.area
                    for other in road.geometries.take(road.query(poly))
                ):
                    continue
                accepted.append((rec["id"], poly))
        # Multiple imagery footprints can describe the same structure.
        aerial = shapely.STRtree([p for _, p in accepted])
        for j, (gid, poly) in enumerate(accepted):
            hits = aerial.query(poly, predicate="intersects")
            if any(
                k in seen
                and poly.intersection(accepted[k][1]).area
                > 0.13 * min(poly.area, accepted[k][1].area)
                for k in hits
            ):
                continue
            # Reserved safe-JS-integer namespace distinct from all OSM IDs.
            ident = (1 << 48) + int.from_bytes(
                hashlib.blake2s(gid.encode(), digest_size=6).digest(), "big"
            )
            if append(ident, poly, {}, True):
                seen.add(j)
                dataset.append([ident, gid])
    rows_by_id = {r[5] for r in out}
    native = json.loads((args.assets / "routes/yanan-central/city.json").read_bytes())[
        "buildings"
    ]
    stats.update(
        {
            "osmFeatures": len(pbf_ids),
            "imageryFootprints": len(dataset),
            "outlinesReplacedByParts": len(suppressed),
            "representedFeatures": len(rows_by_id),
            "nativeRaceFeatures": len(
                {r[5] for r in native if r[5] in rows_by_id or -r[5] in rows_by_id}
            ),
        }
    )
    payload = {
        "version": 1,
        "radius": WIDTH,
        "stats": stats,
        "roadWays": survey.ways,
        "suppressed": sorted(suppressed),
        "rows": sorted(out, key=lambda r: (r[5], r[1][0])),
        "imageryIds": sorted(dataset),
        "sources": [
            "https://www.openstreetmap.org/relation/15691569",
            "https://www.openstreetmap.org/copyright",
            "https://docs.overturemaps.org/guides/buildings/",
            "https://doi.org/10.5281/zenodo.8174931",
            "https://doi.org/10.5281/zenodo.7923866",
            "https://doi.org/10.6084/m9.figshare.28906499",
            *[
                "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/"
                + p.stem
                for p in args.sentinel
            ],
        ],
    }
    outdir = args.assets / "shanghai/yanan"
    outdir.mkdir(exist_ok=True)
    (outdir / "corridor.json.gz").write_bytes(
        gzip.compress(
            json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode(),
            compresslevel=9,
            mtime=0,
        )
    )
    print(json.dumps(stats, ensure_ascii=False))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("pbf", "overture", "height_tif", "footprint_heights"):
        parser.add_argument(name, type=Path)
    parser.add_argument("--sentinel", type=Path, nargs="*", default=[])
    parser.add_argument("--assets", type=Path, default=Path("dist/assets"))
    build(parser.parse_args())
