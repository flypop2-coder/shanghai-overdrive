"""Survey whole buildings intersecting a two-kilometre circle around Wukang Mansion.

Inputs are the 2026-11-29 Shanghai OSM PBF, an Overture 2026-11-18 buildings
GeoParquet clip covering 121.410–121.458° E, 31.186–31.227° N, Che et al.
3D-GloBFP shapefile 2435 and Wu et al. CNBH10m_X121Y31.tif for 2020.
Supply the final ground carriageway WKB from build_wukang_pavements.py.
Municipal orthophotos are cached locally. Only derived measurements are shipped.
"""

import argparse
import gzip
import hashlib
import json
import math
import subprocess
from collections import Counter, defaultdict
from dataclasses import dataclass
from itertools import pairwise
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq
import rasterio
import shapefile
import shapely
from build_course_scenery import LAT, LON, MX, MZ, PALETTE, local, number
from build_hengfu_blocks import Aerial, Inventory
from build_night_building_uses import NAMES, building_use
from build_night_building_uses import Survey as UseSurvey
from build_shared_city_tiles import shell
from build_yanan_corridor import NON_ROOMS, compact_tags, raster_height
from pyproj import Geod, Transformer
from rasterio.windows import Window
from shapely.geometry import LineString, Point, Polygon, box, shape

ASSETS = Path('dist/assets')
DISTRICT = ASSETS / 'streets/hengfu'
OUT = DISTRICT / 'buildings'
SOURCES = Path('tools/surveys/wukang-district-buildings.json')
CENTER = Point(-5923.796, 2195.318)
RADIUS = 2000
LON0, LAT0 = LON + CENTER.x / MX, LAT - CENTER.y / MZ
WGS84 = Geod(ellps='WGS84')
REAL_CIRCLE = local(Polygon([WGS84.fwd(LON0, LAT0, a, RADIUS)[:2] for a in np.arange(0, 360, 0.25)]))
# The game uses a spherical equirectangular grid. Include the physical WGS84
# radius as well as the renderer's radius so neither set of boundary houses drops out.
ZONE = shapely.union_all([CENTER.buffer(RADIUS, quad_segs=360), REAL_CIRCLE])
shapely.prepare(ZONE)
EXTENT = box(121.410, 31.186, 121.458, 31.227)
TILE = 1024


def load(path):
    raw = path.read_bytes()
    return json.loads(gzip.decompress(raw) if path.suffix == '.gz' else raw)


def encode(value):
    return json.dumps(value, separators=(',', ':'), ensure_ascii=False).encode()


def parts(poly, minimum=1):
    return [
        g
        for g in shapely.get_parts(shapely.make_valid(poly))
        if g.geom_type == 'Polygon' and g.area >= minimum
    ]


def owner(ring):
    return tuple(math.floor(v / TILE) for v in ring[0])


def osm_inventory(args, pbf_hash):
    cache = args.cache / f'wukang-2km-inventory-{pbf_hash[:12]}.json.gz'
    if not cache.exists():
        found = Inventory(EXTENT)
        found.apply_file(str(args.pbf), locations=True, idx='flex_mem')
        cache.write_bytes(
            gzip.compress(
                encode(
                    {k: getattr(found, k) for k in ('axes', 'streets', 'blocks', 'open', 'shops', 'trees')}
                ),
                mtime=0,
            )
        )
    return load(cache)


def parcel_uses(args, pbf_hash):
    cache = args.cache / f'wukang-2km-parcels-{pbf_hash[:12]}.json.gz'
    if not cache.exists():
        survey = UseSurvey(set())
        survey.apply_file(str(args.pbf), locations=True, idx='flex_mem')
        nearby = [(p.wkb_hex, NAMES[use]) for p, use in survey.land if ZONE.intersects(p)]
        cache.write_bytes(gzip.compress(encode(nearby), mtime=0))
    parcels = load(cache)
    return shapely.STRtree([shapely.from_wkb(bytes.fromhex(p)) for p, _ in parcels]), [
        use for _, use in parcels
    ]


class FootprintHeights:
    def __init__(self, file):
        self.polygons, self.height, self.ids = [], [], []
        with shapefile.Reader(str(file)) as records:
            for record in records.iterShapeRecords(bbox=EXTENT.bounds):
                h = record.record['Height']
                if not h or not 2 <= h <= 500:
                    continue
                for p in parts(local(shape(record.shape.__geo_interface__)), 10):
                    if ZONE.intersects(p):
                        self.polygons.append(p)
                        self.height.append(round(float(h), 1))
                        self.ids.append(record.record.oid)
        self.index = shapely.STRtree(self.polygons)

    def match(self, p):
        best, selected = 0.67, None
        for i in self.index.query(p, predicate='intersects'):
            q = self.polygons[i]
            intersection = q.intersection(p).area
            score = intersection / (p.area + q.area - intersection)
            if score > best:
                best, selected = score, self.height[i]
        return selected


def sparse_raster_height(ds, proj, p):
    # A 10 m model pixel can describe a small roof if the roof actually owns
    # almost all of that pixel. Discard edge mixtures with streets or gardens.
    if not 82 <= p.area <= 720:
        return None
    xs, zs = np.array(p.exterior.coords).T
    east, north = proj.transform(LON + xs / MX, LAT - zs / MZ)
    col = (east - ds.transform.c) / ds.transform.a
    row = (north - ds.transform.f) / ds.transform.e
    grid = Polygon(zip(col, row))
    if not grid.is_valid or p.interiors:
        return None
    l, t, r, b = grid.bounds
    x0, y0, x1, y1 = math.floor(l), math.floor(t), math.ceil(r), math.ceil(b)
    if x0 < 0 or y0 < 0 or x1 > ds.width or y1 > ds.height:
        return None
    pixels = ds.read(1, window=Window(x0, y0, x1 - x0, y1 - y0))
    values = []
    for y in range(y0, y1):
        for x in range(x0, x1):
            v = pixels[y - y0, x - x0]
            if 2.5 <= v <= 85 and grid.intersection(box(x, y, x + 1, y + 1)).area >= 0.80:
                values.append(v)
    if not 1 <= len(values) <= 3:
        return None
    height = float(np.median(values))
    return round(height, 1) if np.ptp(values) <= max(3, height * 0.22) else None


class RouteDecks:
    def __init__(self, path):
        strips = (
            load(path) if path else json.loads(subprocess.check_output(['node', 'tools/drivable-strips.mjs']))
        )
        quads = []
        self.levels = []
        for _, main, bank in strips:
            for strip in (main, bank):
                for a, b in pairwise(strip):
                    if not a or not b or None in a or None in b:
                        continue
                    if math.hypot(a[0] - CENTER.x, a[1] - CENTER.y) > RADIUS + 180:
                        continue
                    poly = Polygon([a[:2], a[2:4], b[2:4], b[:2]])
                    if poly.area < 0.01:
                        continue
                    quads.append(shapely.make_valid(poly))
                    self.levels.append((min(a[4], b[4]), max(a[4], b[4])))
        self.index = shapely.STRtree(quads)

    def hits(self, poly, base, top):
        return [
            i
            for i in self.index.query(poly, predicate='intersects')
            if base < self.levels[i][1] + 2.5 and top > self.levels[i][0] + 0.09
        ]


def earlier_rows():
    # A footprint may be owned by its centre in the original world, and by its
    # first vertex in the corridor overlays. Track both tile owners explicitly.
    originals, previous, enriched = defaultdict(set), {}, {}

    def register(row, tile, richer=False):
        p = Polygon(row[1], row[4])
        if not ZONE.intersects(p):
            return
        ident = row[5]
        originals[tile].add(ident)
        if ident not in previous or richer:
            previous[ident] = row
        if richer:
            enriched[ident] = row

    for f in sorted((ASSETS / 'city-world/tiles').glob('*_*.json')):
        x, z = [int(v) for v in f.stem.split('_')]
        extent = box(x * TILE, z * TILE, (x + 1) * TILE, (z + 1) * TILE)
        if extent.distance(CENTER) < RADIUS + 400:
            for row in load(f)['b']:
                register(row, (x, z))
    for f in (ASSETS / 'shanghai/yanan/corridor.json.gz', DISTRICT / 'blocks.json.gz'):
        for row in load(f)['rows']:
            register(row, owner(row[1]), True)
    return originals, previous, enriched


def number_of_floors(t):
    text = t.get('building:levels', '')
    if str(text).isdigit() and 0 < int(text) < 140:
        return max(1, int(text) - int(number(t.get('building:min_level'), 0)))
    return None


def roof_axis(aerial, p, h):
    # A consistent signed luminance step across the central strip of a simple
    # rectangular roof is evidence for a ridge. Reject edges, planted roofs,
    # complicated plans, colour bands and buildings too tall for the ortho fit.
    if h > 21 or p.interiors or not 42 < p.area < 1350:
        return None
    rect = p.minimum_rotated_rectangle
    if p.area < 0.90 * rect.area:
        return None
    points = np.array(rect.exterior.coords[:4])
    a, b = points[1] - points[0], points[2] - points[1]
    if np.linalg.norm(b) > np.linalg.norm(a):
        a, b = b, a
    length, width = np.linalg.norm(a), np.linalg.norm(b)
    if width < 5.4 or width > 21 or length / width < 1.35:
        return None
    center = points.mean(axis=0)
    u, v = np.meshgrid(
        np.linspace(-0.36, 0.36, 9), np.array([-0.31, -0.23, -0.14, 0.14, 0.23, 0.31]), indexing='ij'
    )
    coordinates = center + u[..., None] * a + v[..., None] * b
    rgb = aerial.sample(coordinates[:, :, 0], coordinates[:, :, 1]).astype(float)
    # Warm tile roofs with two parallel, equally coloured roof planes. No
    # claim about tile type or pitch is made for buildings hidden by canopy.
    if np.any(rgb.min(axis=2) < 26) or np.median(rgb[:, :, 0] - rgb[:, :, 2]) < 12:
        return None
    if np.mean(rgb[:, :, 1] > rgb[:, :, 0] * 1.03 + 2) > 0.06:
        return None
    light = rgb @ np.array([0.299, 0.587, 0.114])
    left, right = np.median(light[:, :3], axis=1), np.median(light[:, 3:], axis=1)
    diff = right - left
    if abs(np.median(diff)) < 17 or np.mean(np.sign(diff) * np.sign(np.median(diff)) > 0) < 0.88:
        return None
    if any(np.median(np.ptp(half, axis=1)) > 13 for half in [light[:, :3], light[:, 3:]]):
        return None
    chroma = rgb / np.maximum(1, rgb.sum(axis=2, keepdims=True))
    if (
        np.max(abs(np.median(chroma[:, :3, :], axis=(0, 1)) - np.median(chroma[:, 3:, :], axis=(0, 1))))
        > 0.038
    ):
        return None
    return round(math.degrees(math.atan2(-b[0], b[1]))) % 180, round(min(3.4, width * 0.20), 1)


@dataclass
class Feature:
    id: int
    poly: Polygon
    tags: dict
    source: str
    height: float = 0
    base: float = 0
    style: int = 0
    gers: str = ''


def same_osm_outline(old, current):
    if old.id != current.id and (
        bool(old.tags.get('building:part')) != bool(current.tags.get('building:part'))
        or abs(old.base - current.base) > 0.3
    ):
        return False
    if current.tags.get('building:part') and old.tags.get('height') != current.tags.get('height'):
        return False
    return old.poly.intersection(current.poly).area > 0.92 * max(current.poly.area, old.poly.area)


def source_features(inv, overture, height_data, previous, enriched, donors, named_walls, road, aerial, stats):
    data = []
    for ident, raw, t in inv['blocks']:
        p = shapely.from_wkb(bytes.fromhex(raw))
        if not ZONE.intersects(p) or t.get('location') == 'underground' or number(t.get('layer'), 0) < 0:
            continue
        base = max(0, number(t.get('min_height'), number(t.get('building:min_level'), 0) * 3.05))
        data.append(Feature(ident, p, t, 'OSM', base=base))
    # Keep richer signed relations, real storeys and separately elevated parts.
    data.sort(key=lambda f: (f.id not in donors, not f.tags.get('building:part'), -len(f.tags), f.id))
    footprints = shapely.STRtree([r.poly for r in data])
    selected, seen = [], set()
    ground_parts = shapely.STRtree([r.poly for r in data if r.tags.get('building:part') and r.base < 1])
    for i, f in enumerate(data):
        p = f.poly
        if f.id not in donors and named_walls.intersection(p).area > p.area * 0.76:
            stats['underRegisteredModel'] += 1
            continue
        if not f.tags.get('building:part') and f.id not in donors:
            hits = ground_parts.query(p, predicate='intersects')
            matched = [
                q for q in ground_parts.geometries.take(hits) if q.intersection(p).area > 0.95 * q.area
            ]
            if matched and shapely.union_all(matched).intersection(p).area > 0.93 * p.area:
                stats['outlinesCoveredByParts'] += 1
                continue

        if any(j in seen and same_osm_outline(data[j], f) for j in footprints.query(p)):
            stats['coincidentOSM'] += 1
            continue
        selected.append(f)
        seen.add(i)
    mapped = shapely.STRtree([f.poly for f in selected])
    courtyards = shapely.STRtree([Polygon(h) for f in selected for h in f.poly.interiors])
    opened = shapely.STRtree([shapely.from_wkb(bytes.fromhex(v)) for v in inv['open']])
    new = []

    def overlaps(index, p, threshold):
        return any(
            p.intersection(q).area > threshold * min(q.area, p.area)
            for q in index.geometries.take(index.query(p, predicate='intersects'))
        )

    def plausible(p):
        if p.area < 22 or not ZONE.intersects(p) or named_walls.intersection(p).area > min(8, 0.1 * p.area):
            return False
        if (
            (road.intersects(p) and road.intersection(p).area > 0.23 * p.area)
            or overlaps(opened, p, 0.45)
            or overlaps(mapped, p, 0.12)
        ):
            return False
        return not any(
            p.intersection(q).area > 0.55 * q.area
            for q in courtyards.geometries.take(courtyards.query(p, predicate='intersects'))
        )

    # Previously corrected corridor roofprints have priority over fresh ML
    # candidates. Their stable GERS-derived ids are identical in both layers.
    table = pq.read_table(overture, columns=['id', 'geometry', 'sources', 'bbox'])
    existing_ids = {f.id for f in selected}
    for row in table.to_pylist():
        bounds = row['bbox']
        if not (
            bounds['xmax'] >= EXTENT.bounds[0]
            and bounds['xmin'] <= EXTENT.bounds[2]
            and bounds['ymax'] >= EXTENT.bounds[1]
            and bounds['ymin'] <= EXTENT.bounds[3]
        ):
            continue
        if row['sources'][0]['dataset'] == 'OpenStreetMap':
            continue
        gid = row['id']
        ident = (1 << 48) + int.from_bytes(hashlib.blake2s(gid.encode(), digest_size=6).digest(), 'big')
        for p in parts(local(shapely.from_wkb(row['geometry'])), 22):
            if plausible(p):
                new.append(Feature(ident, p, {}, 'Overture', gers=gid))
    new.sort(key=lambda f: (f.id not in enriched, -f.poly.area, f.id))
    overtree = shapely.STRtree([f.poly for f in new])
    kept = set()
    for i, f in enumerate(new):
        p = f.poly
        near = overtree.query(p, predicate='intersects')
        if any(
            j in kept and p.intersection(new[j].poly).area > 0.12 * min(p.area, new[j].poly.area)
            for j in near
        ):
            continue
        if f.id not in enriched and not aerial.roof(p) and height_data.match(p) is None:
            continue
        kept.add(i)
        selected.append(f)
    existing_ids.update(new[i].id for i in kept)
    occupied = shapely.STRtree([f.poly for f in selected])
    for i, p in enumerate(height_data.polygons):
        if not plausible(p) or overlaps(occupied, p, 0.13) or not aerial.roof(p):
            continue
        # Index of the published 2435 shape record, unique in this input tile.
        ident = (1 << 50) + height_data.ids[i]
        if ident in existing_ids:
            continue
        existing_ids.add(ident)
        selected.append(Feature(ident, p, {}, '3D-GloBFP', height=height_data.height[i]))
    # Retain existing distinct models, including registered fallback footprints.
    # Orphan boxes wholly duplicating a mapped building are the only legacy
    # rows removed without replacement (apart from proven road encroachment).
    occupied = shapely.STRtree([f.poly for f in selected])
    raw_osm = {f.id for f in data}
    for ident, r in sorted(previous.items()):
        if ident in existing_ids or ident in raw_osm:
            continue
        h, ring, base, style, holes, *_ = r
        for p in parts(Polygon(ring, holes), 6):
            overlaps_new = occupied.geometries.take(occupied.query(p, predicate='intersects'))
            if ident not in donors and (
                named_walls.intersection(p).area > 0.75 * p.area
                or (
                    len(overlaps_new) and shapely.union_all(overlaps_new).intersection(p).area > 0.77 * p.area
                )
            ):
                stats['supersededLegacy'] += 1
                continue
            selected.append(Feature(ident, p, {}, 'Existing', height=h, base=base, style=style))
    return selected


def materialize(f, earlier, ref, heights, raster, projection, aerial):
    t = f.tags
    info = {
        k: v
        for k, v in (earlier[6] if earlier and len(earlier) > 6 else {}).items()
        if k not in ('shopWalls', 'heightSource', 'corridor', 'hengfu', 'frontage')
    }
    info.update(compact_tags(t))
    info.update(ref.get('tags', {}))
    kind = t.get('building') or t.get('building:part') or info.get('use', 'yes')
    info['use'] = kind
    if use := building_use(t):
        info['occupancy'] = NAMES[use]
    if kind in NON_ROOMS:
        info['unoccupied'] = True
    floors = number_of_floors(t) or info.get('levels')
    if floors:
        info['levels'] = floors
    if 'height' in ref:
        f.height, source = ref['height'], 'published'
    elif (h := number(t.get('height') or t.get('building:height'), 0)) > f.base:
        f.height, source = h, 'OSM height'
    elif floors:
        # Use the documented storey count, including old civic halls whose
        # interiors are considerably taller than a modern residential storey.
        storey = ref.get('storey', 3.1 if info.get('occupancy') in ('home', None) else 3.65)
        f.height = f.base + floors * storey + info.get('rise', 0)
        source = 'published floors' if ref.get('tags', {}).get('levels') else 'OSM floors'
    elif f.source == '3D-GloBFP':
        source = 'GloBFP'
    elif f.base < 0.1 and kind not in NON_ROOMS and (h := heights.match(f.poly)) is not None:
        f.height, source = h, 'GloBFP'
    elif (
        f.base < 0.1
        and kind not in NON_ROOMS
        and (h := raster_height(raster, projection, *shell(f.poly))) is not None
    ):
        f.height, source = h, 'CNBH'
    elif (
        f.base < 0.1
        and kind not in NON_ROOMS
        and (h := sparse_raster_height(raster, projection, f.poly)) is not None
    ):
        f.height, source = h, 'CNBH roof pixel'
    elif earlier:
        f.height, source = max(f.base + 1.2, earlier[0]), 'existing'
    else:
        f.height, source = f.base + (3.2 if kind in NON_ROOMS else 9.2), 'estimate'
    info['heightSource'] = source
    if not info.get('roofTint') and (colour := aerial.roof(f.poly)):
        info['roofTint'] = colour
    if not info.get('roof') and 'roofTint' in info and (ridge := roof_axis(aerial, f.poly, f.height)):
        info.update(roof='gabled', bearing=ridge[0], rise=ridge[1], roofSurvey='ortho')
    if t.get('roof:direction', '').isdecimal():
        info['bearing'] = int(t['roof:direction']) % 360
    f.style = PALETTE.get(kind, f.style if not earlier else earlier[3])
    info['footprintSource'] = f.source
    f.tags = info


def contextual_heights(features, road):
    measured = [
        f
        for f in features
        if f.base == 0
        and 3 <= f.height <= 30
        and f.tags['heightSource']
        in ('OSM height', 'OSM floors', 'GloBFP', 'CNBH', 'published', 'published floors')
    ]
    idx = shapely.STRtree([f.poly.representative_point() for f in measured])
    for f in features:
        if (
            f.tags['heightSource'] not in ('existing', 'estimate')
            or f.height > 23
            or f.base
            or f.poly.area > 530
            or f.tags.get('unoccupied')
        ):
            continue
        p = f.poly.representative_point()
        values = []
        for i in idx.query(p, predicate='dwithin', distance=62):
            other = measured[i]
            if not 0.67 < other.poly.area / f.poly.area < 1.5 or (
                f.tags.get('occupancy')
                and other.tags.get('occupancy')
                and f.tags['occupancy'] != other.tags['occupancy']
            ):
                continue
            if road.intersects(LineString([p, idx.geometries[i]])):
                continue
            values.append(other.height)
        if len(values) >= 3:
            low, h, high = np.percentile(values, [20, 50, 80])
            if high - low < max(2.4, h * 0.22):
                f.height = round(float(h), 1)
                f.tags['heightSource'] = 'adjacent estimate'


def distinct_footprints(features, donors, stats):
    # Some older height-vector records and legacy generic rows describe the
    # same precise structure. Compare horizontal and vertical extents before
    # dropping a row. A podium, raised passage and adjoining wings stay intact.
    priority = {'OSM': 0, 'Overture': 1, '3D-GloBFP': 2, 'Existing': 3}
    ordered = sorted(features, key=lambda f: (f.id not in donors, priority[f.source], f.id))
    index = shapely.STRtree([f.poly for f in ordered])
    kept = set()
    for i, f in enumerate(ordered):
        duplicate = False
        for j in index.query(f.poly, predicate='intersects'):
            if j not in kept:
                continue
            other = ordered[j]
            if abs(f.base - other.base) > 0.3 or (
                f.source == other.source == 'OSM' and abs(f.height - other.height) > 0.3
            ):
                continue
            if f.poly.intersection(other.poly).area > 0.93 * max(f.poly.area, other.poly.area):
                duplicate = True
                break
        if duplicate:
            stats['coincidentSurveyOrLegacy'] += 1
        else:
            kept.add(i)
    return [ordered[i] for i in sorted(kept)]


def pack_ring(coords, tile):
    x, z = (int(v * TILE * 10) for v in tile)
    out = []
    for a, b in coords:
        nx, nz = round(a * 10), round(b * 10)
        out.extend([nx - x, nz - z])
        x, z = nx, nz
    return out


def build(args):
    args.cache.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    refs = load(SOURCES)
    with args.pbf.open('rb') as osm:
        pbf_hash = hashlib.file_digest(osm, 'sha256').hexdigest()
    inv = osm_inventory(args, pbf_hash)
    road_bytes = args.roads.read_bytes()
    roads = shapely.from_wkb(road_bytes)
    shapely.prepare(roads)
    decks = RouteDecks(args.deck_strips)
    terminals = [s['endApproach'] for s in refs.values() if 'endApproach' in s]
    line_ends = {way: (points[0], points[-1]) for way, _, points in inv['streets']}
    for terminal in terminals:
        if min(Point(p).distance(Point(terminal['point'])) for p in line_ends[terminal['way']]) > 0.2:
            raise ValueError(('Recheck OSM vehicle-way endpoint', terminal))
    buffer = shapely.union_all(
        [
            roads.buffer(0.27, join_style='mitre', mitre_limit=2),
            *[Point(t['point']).buffer(t['radius']) for t in terminals],
        ]
    )
    shapely.prepare(buffer)
    originals, previous, enriched = earlier_rows()
    entries = load(ASSETS / 'city-world/landmarks/catalog.json')['entries']
    entries = [
        e
        for e in entries
        if e.get('url') and e.get('bounds') and box(*e['bounds']).distance(CENTER) < RADIUS + 100
    ]
    donors = {v for e in entries for v in e.get('replaceIds', [])}
    walls_by_entry = {
        e['id']: [(w[0], Polygon(w[2], w[3] if len(w) > 3 else [])) for w in e.get('walls', []) if w[0] < 2.5]
        for e in entries
    }
    walls = shapely.union_all([p for group in walls_by_entry.values() for base, p in group if base < 1])
    shapely.prepare(walls)
    heights = FootprintHeights(args.heights)
    aerial = Aerial(args.cache, ZONE.buffer(90).bounds)
    aerial.load(ZONE.buffer(90))
    stats = Counter()
    features = source_features(
        inv, args.overture, heights, previous, enriched, donors, walls, roads, aerial, stats
    )
    print('Survey candidates', len(features), flush=True)
    parcels, uses = parcel_uses(args, pbf_hash)
    with rasterio.open(args.raster) as ds:
        proj = Transformer.from_crs(4326, ds.crs, always_xy=True)
        for f in features:
            materialize(f, previous.get(f.id), refs.get(str(f.id), {}), heights, ds, proj, aerial)
            if not f.tags.get('occupancy'):
                matches = parcels.query(f.poly.representative_point(), predicate='within')
                if len(matches):
                    i = min(matches, key=lambda i: parcels.geometries[i].area)
                    if parcels.geometries[i].intersection(f.poly).area > 0.75 * f.poly.area:
                        f.tags['occupancy'] = uses[i]
                        f.tags['occupancySource'] = 'mapped parcel'
    features = distinct_footprints(features, donors, stats)
    contextual_heights(features, roads)
    # Preserve individually documented roof components above the parent footprint,
    # each with its own height, owner and floor. No second ground shell is added.
    for f in list(features):
        ref = refs.get(str(f.id), {})
        if f.id in donors:
            continue
        for j, entry in enumerate(ref.get('parts', [])):
            p = Polygon(entry['ring']).intersection(f.poly)
            if p.geom_type != 'Polygon' or p.area < 4:
                raise ValueError(('Invalid surveyed roof', f.id, j))
            tags = {
                **f.tags,
                **entry['tags'],
                'heightSource': 'published' if entry.get('documentedTop') else 'architectural estimate',
                'footprintSource': 'roof survey',
                'parent': f.id,
            }
            tags.pop('roofSurvey', None)
            ident = (1 << 51) + abs(f.id) * 32 + j
            features.append(
                Feature(ident, p, tags, 'roof survey', entry['top'], entry.get('base', f.height), f.style)
            )
    shops = shapely.STRtree([Point(p) for p in inv['shops']])
    axes = shapely.union_all([LineString(points) for _, _, points in inv['axes']])
    shapely.prepare(axes)
    rows = defaultdict(list)
    removed = defaultdict(set)
    emitted = set()
    gids = []
    footprint_counts, height_counts, octants, bands = Counter(), Counter(), Counter(), Counter()
    contacts = []
    deck_contacts = []
    roof_colours = Counter()
    owned = set()
    shapes = []
    for f in sorted(features, key=lambda r: (r.id, r.base, r.poly.bounds)):
        p = f.poly
        if f.base < 4.5 and buffer.intersects(p):
            p = p.difference(buffer)
            stats['trimmedGroundCandidates'] += 1
        if decks.hits(p, f.base, f.height):
            cut = decks.index.geometries.take(decks.hits(p.buffer(0.4), f.base, f.height))
            p = p.difference(shapely.union_all(cut).buffer(0.27, join_style='mitre'))
            stats['trimmedAtRoadDeckLevel'] += 1
        # Decimal encoding after the clearance margin preserves the actual kerb.
        fragments = parts(shapely.set_precision(p, 0.1), 2)
        for g in sorted(fragments, key=lambda q: (-q.area, q.bounds)):
            ring, holes = shell(g)
            if len(ring) < 3:
                continue
            final = Polygon(ring, holes)
            if f.base < 4.5 and roads.intersects(final) and final.intersection(roads).area > 0.01:
                contacts.append(f.id)
            if any(
                final.intersection(decks.index.geometries[i]).area > 0.01
                for i in decks.hits(final, f.base, f.height)
            ):
                deck_contacts.append(f.id)
            tile = owner(ring)
            info = {**f.tags}
            # Keep the established detailed street-wall rendering on mapped shop
            # facades and the three previously surveyed heritage street frontages.
            frontages = []
            if f.base < 1:
                nearby = shops.geometries.take(shops.query(g, predicate='dwithin', distance=5))
                if len(nearby):
                    for j, a in enumerate(ring):
                        line = LineString([a, ring[(j + 1) % len(ring)]])
                        if line.length > 2 and any(line.distance(q) < 4 for q in nearby):
                            frontages.append(j)
            if frontages:
                info['shopWalls'] = frontages
                stats['mappedShopWalls'] += len(frontages)
            if frontages or g.distance(axes) < 25:
                info['frontage'] = True
            rows[tile].append(
                [
                    f.id,
                    round(f.height, 2),
                    round(f.base, 2),
                    f.style,
                    [pack_ring(ring, tile), *[pack_ring(h, tile) for h in holes]],
                    info,
                ]
            )
            owned.add((tile, f.id))
            shapes.append((f.id, f.base, f.height, final))
            if f.id not in emitted:
                emitted.add(f.id)
                if f.gers:
                    gids.append(f.gers)
                footprint_counts[f.source] += 1
                height_counts[info['heightSource']] += 1
                if info.get('roofTint'):
                    roof_colours['roofsWithColour'] += 1
                if info.get('roofSurvey'):
                    roof_colours['interpretedRidges'] += 1
                if info.get('levels'):
                    roof_colours['knownStoreys'] += 1
                if info.get('material'):
                    roof_colours['mappedOrDocumentedWallMaterials'] += 1
                c = f.poly.representative_point()
                angle = math.atan2(c.x - CENTER.x, CENTER.y - c.y) % (2 * math.pi)
                octants[int(angle / (math.pi / 4))] += 1
                bands[min(3, math.floor(c.distance(CENTER) / 500))] += 1
    if contacts or deck_contacts:
        raise ValueError(('building footprints on road or upper deck', contacts[:25], deck_contacts[:25]))
    for tile, ids in originals.items():
        removed[tile].update(i for i in ids if (tile, i) not in owned)
    # Disappearing original rows in other native-route formats have unsigned ids.
    # Any original feature fully inside this scope must have one surviving owner.
    names = {}
    for tile in sorted(rows.keys() | removed.keys()):
        if not rows[tile] and not removed[tile]:
            continue
        packed = gzip.compress(
            encode({'rows': rows[tile], 'remove': sorted(removed[tile])}), compresslevel=9, mtime=0
        )
        h = hashlib.sha256(packed).hexdigest()[:12]
        key = f'{tile[0]}_{tile[1]}'
        names[key] = h
        (OUT / (key + '.' + h + '.json.gz')).write_bytes(packed)
    for f in OUT.glob('*.*.json.gz'):
        if f.name not in {k + '.' + h + '.json.gz' for k, h in names.items()}:
            f.unlink()
    gers = gzip.compress(encode(sorted(gids)), mtime=0)
    (OUT / 'overture-ids.json.gz').write_bytes(gers)
    Path('src/wukang-building-tiles.json').write_bytes(encode(names) + b'\n')
    identifiers = [
        e['id']
        for e in entries
        if any(i in emitted for i in e.get('replaceIds', []))
        or any(ZONE.intersects(p) for base, p in walls_by_entry[e['id']] if base < 1)
    ]
    registered_intersections = {}
    for ident in sorted(identifiers):
        polygons = [p for _, p in walls_by_entry[ident] if ZONE.intersects(p)]
        if polygons:
            registered_intersections[ident] = round(shapely.union_all(polygons).intersection(roads).area, 3)
    report = {
        'centerMetres': [CENTER.x, CENTER.y],
        'centerWgs84': [round(LON + CENTER.x / MX, 8), round(LAT - CENTER.y / MZ, 8)],
        'radiusMetres': RADIUS,
        'areaSquareKm': round(math.pi * RADIUS**2 / 1e6, 5),
        'selection': 'Entire footprints touching the WGS84 geodesic 2,000 m circle or its equivalent game-grid circle. The two boundaries differ by less than 6 m, and edge buildings retain their full outline.',
        'features': len(emitted),
        'renderedPolygons': sum(map(len, rows.values())),
        'courtyards': sum(len(p.interiors) for _, _, _, p in shapes),
        'footprintsBySource': footprint_counts,
        'heightsBySource': height_counts,
        'detail': roof_colours,
        'reconciliation': stats,
        'previousWorldFootprintIds': len(previous),
        'newToSharedWorld': len(emitted - set(previous)),
        'octantsClockwiseFromNorth': [octants[i] for i in range(8)],
        'radialBands500m': [bands[i] for i in range(4)],
        'groundPolygonsOnCarriageways': len(contacts),
        'polygonsOnRenderedRoadDecksAtVehicleHeight': len(deck_contacts),
        'roadGeometrySha256': hashlib.sha256(road_bytes).hexdigest(),
        'osmPbfSha256': pbf_hash,
        'registeredEntries': sorted(identifiers),
        'registeredGroundWallOverlapSquareMetres': registered_intersections,
        'tiles': names,
        'sources': [
            [
                'OpenStreetMap contributors',
                'Shanghai extract 2026-11-29, signed ways and relations; building use, storeys, heights and courtyard rings where tagged. ODbL 1.0.',
                'https://download.openstreetmap.fr/extracts/asia/china/',
                'https://www.openstreetmap.org/copyright',
            ],
            [
                'Overture Maps Foundation',
                'Buildings release 2026-11-18.0, GERS roofprints intersecting the AOI; ODbL. Original East Asian building vectors by Qian Shi et al., CC BY 4.0. IDs can be matched via the reproducible 48-bit hash.',
                'https://docs.overturemaps.org/guides/buildings/',
                'https://zenodo.org/records/8174931',
                'overture-ids.json.gz',
            ],
            [
                'Che et al.',
                '3D-GloBFP v3 for 2020, tile 2435. Building outlines and model-estimated heights. Height transfer requires polygon IoU > 0.67. CC BY 4.0.',
                'https://zenodo.org/records/15459025',
            ],
            [
                'Wu et al.',
                'CNBH-10m 2020, CNBH10m_X121Y31.tif. Robust median of at least four interior pixels, or a separately marked estimate from 1–3 pixels each at least 80% covered by the same roof.',
                'https://zenodo.org/records/7923866',
            ],
            [
                '上海市测绘院 · 天地图上海',
                '2026 municipal orthophotography, level 18, for independent roof colour, ridge contrast, selected roof outlines and candidate corroboration. No image tiles distributed.',
                'https://map4.shanghai-map.net/arcgis/rest/services/shyx2026/MapServer',
            ],
        ],
        'documentedProperties': refs,
        'limits': 'Source completeness varies. GloBFP and CNBH estimate heights from remote sensing. Floor totals, adjacent-house heights, roof pitch and missing facade details are approximations. Roofprint offsets can remain under dense tree canopy. Registered authored landmark models retain priority above ground footprints.',
    }
    (OUT / 'survey.json').write_bytes(encode(report) + b'\n')
    print(
        json.dumps(
            {
                k: v
                for k, v in report.items()
                if k
                in (
                    'features',
                    'renderedPolygons',
                    'courtyards',
                    'footprintsBySource',
                    'heightsBySource',
                    'detail',
                    'reconciliation',
                    'radialBands500m',
                    'groundPolygonsOnCarriageways',
                )
            },
            ensure_ascii=False,
            indent=2,
        ),
        flush=True,
    )
    print(
        'tile bytes',
        sum(f.stat().st_size for f in OUT.glob('*.*.json.gz')),
        'source bytes',
        len(gers),
        flush=True,
    )


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ('pbf', 'overture', 'heights', 'raster', 'roads', 'cache'):
        parser.add_argument('--' + key, type=Path, required=True)
    parser.add_argument(
        '--deck-strips', type=Path, help='Optional cached output of node tools/drivable-strips.mjs'
    )
    build(parser.parse_args())
