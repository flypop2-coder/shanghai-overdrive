"""python tools/build_modern_blocks.py shanghai.osm.pbf CNBH10m_X121Y31.tif
Requires osmium, shapely 2, rasterio, numpy and pyproj.

Keep the 3D street survey intact. For tiles without a survey, import additional
above-ground OSM footprints from the Shanghai extract. Use the street atlas
extent for the plan view, with the existing satellite extent as the 3D limit.
"""
from collections import Counter, defaultdict
from hashlib import sha256
import gzip
import json
import math
from pathlib import Path
import re
import sys

import osmium
import rasterio
import numpy as np
from rasterio.windows import Window
from pyproj import Transformer
from enrich_street_buildings import height as raster_height
from shapely import STRtree
from shapely.geometry import box, Polygon

root = Path(__file__).resolve().parents[1] / 'dist/assets'
city = root / 'city-world'
base = city / 'tiles'
out = city / 'blocks'
index = json.loads((base / 'index.json').read_text())
atlas = json.loads((root / 'street-map/index.json').read_text())['bounds']
extent = json.loads((city / 'ground.json').read_text())['extent']
grid = set(map(tuple, index['tiles']))
size, block = index['size'], 8
lon, lat = index['origin']
mx = 111195 * math.cos(math.radians(lat))
types = ['gabled', 'hipped', 'pyramidal', 'mansard', 'dome', 'skillion', 'gambrel']
uses = ['house', 'apartments', 'residential', 'terrace', 'office', 'retail', 'commercial',
        'industrial', 'school', 'university', 'hospital', 'warehouse', 'hotel', 'dormitory']
sources = ['estimated', 'height', 'levels', 'cnbh', 'sparse']
candidates = []
names, cells, seen, bounds = {}, defaultdict(list), set(), {}
count = Counter()


def number(tag):
    value = re.fullmatch(r'([0-9]+(?:[.][0-9]+)?)\s*m?', (tag or '').strip())
    return float(value[1]) if value else 0


def mark(x, z, ring):
    box = bounds.setdefault((x, z), [x * size, z * size, (x + 1) * size, (z + 1) * size])
    for a, b in ring:
        box[0], box[1] = min(box[0], a), min(box[1], b)
        box[2], box[3] = max(box[2], a), max(box[3], b)


def existing():
    for x, z in sorted(grid):
        tile = json.loads((base / f'{x}_{z}.json').read_text())
        for _, ring, _, _, _, oid, *_ in tile['b']:
            seen.add(oid)
            mark(x, z, ring)
    catalog = json.loads((city / 'landmarks/catalog.json').read_text())
    for entry in catalog['entries']:
        for ref in entry.get('replaceIds', []):
            if isinstance(ref, str) and ref.startswith(('r', 'w')):
                ref = int(ref[1:]) * (-1 if ref[0] == 'r' else 1)
            seen.add(int(ref))


def points(nodes):
    result = []
    for n in nodes:
        p = (round((n.lon - lon) * mx * 10), round((lat - n.lat) * 1111950))
        if not result or p != result[-1]:
            result.append(p)
    if result and result[-1] == result[0]:
        result.pop()
    return result


def in_box(x, z, box):
    return box[0] <= x < box[2] and box[1] <= z < box[3]


def sparse_height(ds, proj, p):
    # A 10 m model pixel can describe a small roof if the roof actually owns
    # almost all of that pixel. Discard edge mixtures with streets or gardens.
    if not 82 <= p.area <= 720:
        return None
    xs, zs = np.array(p.exterior.coords).T
    east, north = proj.transform(lon + xs / mx, lat - zs / 111195)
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


class Buildings(osmium.SimpleHandler):
    def __init__(self, raster):
        super().__init__()
        self.raster = raster
        self.proj = Transformer.from_crs(4326, raster.crs, always_xy=True)

    def sample(self, ring, holes):
        def metres(loop):
            return [(u / 10, v / 10) for u, v in loop]
        points = metres(ring)
        high = raster_height(self.raster, self.proj, points, [metres(h) for h in holes])
        if high:
            return high, 'cnbh'
        if not holes:
            high = sparse_height(self.raster, self.proj, Polygon(points))
            if high:
                return high, 'sparse'
        return None, 'estimated'

    def area(self, a):
        t = a.tags
        kind = t.get('building')
        if not kind and not t.get('building:part'):
            return
        oid = a.orig_id() * (1 if a.from_way() else -1)
        label = t.get('name:zh-Hans') or t.get('name:zh') or t.get('name')
        if oid in seen:
            if label:
                names[oid] = label
            return
        if (kind in (None, 'no', 'construction', 'ruins', 'roof', 'demolished')
                or t.get('location') == 'underground' or t.get('layer', '').startswith('-')
                or t.get('building:part') or t.get('tunnel') or t.get('demolished')):
            return
        for outer in a.outer_rings():
            ring = points(outer)
            if len(ring) < 3:
                continue
            holes = [points(loop) for loop in a.inner_rings(outer)]
            shape = Polygon(ring, [h for h in holes if len(h) >= 3])
            if not shape.is_valid or shape.area < 360 or any(len(h) < 3 for h in holes):
                continue
            cx, cz = shape.centroid.x / 10, shape.centroid.y / 10
            x, z = math.floor(cx / size), math.floor(cz / size)
            if (x, z) in grid or not in_box(cx, cz, atlas):
                continue
            # No newly added shape crosses a drivable or hand-authored tile.
            l, top, r, bottom = [math.floor(v / (size * 10)) for v in shape.bounds]
            if any((u, v) in grid for u in range(l, r + 1) for v in range(top, bottom + 1)):
                count['boundaryExcluded'] += 1
                continue
            high = number(t.get('height')) or number(t.get('building:height'))
            floors = number(t.get('building:levels'))
            low = number(t.get('min_height')) or number(t.get('building:min_level')) * 3.05
            basis = 'height' if high else 'levels' if floors else 'estimated'
            in_world = in_box(cx, cz, extent)
            small = kind in ('shed', 'garage', 'hut', 'kiosk', 'garages', 'greenhouse')
            if not high and not floors and not small and not low and in_world and shape.area >= 8200:
                high, basis = self.sample(ring, holes)
            if not high:
                fallback = 1 if small else 2
                high = (floors or fallback) * 3.05
            if high <= low + .4 or high > 650:
                continue
            roof = t.get('roof:shape')
            style = {'glass': 1, 'brick': 2, 'stone': 2, 'metal': 3}.get(t.get('building:material'), 0)
            code = (types.index(roof) + 1 if roof in types else 0) * 4 + style
            code += 32 * sources.index(basis)
            if kind in uses:
                code += 256 * (1 + uses.index(kind))
            row = (oid, round(high * 10), round(low * 10), code, [ring, *holes])
            candidates.append((shape, x, z, row, label, basis, in_world))


def resolve_overlaps():
    # A multipolygon relation and its tagged outer way can describe the
    # same house. Keep the courtyard-bearing shell. Retain vertically
    # separated floors and independent outer rings of the same relation.
    tree = STRtree([c[0] for c in candidates])
    accepted = set()

    def priority(i):
        shape, _, _, row, label, basis, _ = candidates[i]
        return (bool(shape.interiors), basis in ('height', 'levels'),
                bool(label), shape.area, -row[0])

    for i in sorted(range(len(candidates)), key=priority, reverse=True):
        shape, x, z, row, label, basis, in_world = candidates[i]
        for j in tree.query(shape):
            if j not in accepted:
                continue
            other, _, _, prior, *_ = candidates[j]
            if min(prior[1], row[1]) <= max(prior[2], row[2]):
                continue
            if shape.intersection(other).area > min(shape.area, other.area) * .50:
                count['overlappingShells'] += 1
                break
        else:
            accepted.add(i)
            cells[x, z].append(row)
            if label:
                names[row[0]] = label
            mark(x, z, [(u / 10, v / 10) for u, v in row[4][0]])
            count[basis] += 1
            count['newRings'] += len(row[4])
            count['newFootprints'] += 1
            if in_world:
                count['inWorld'] += 1
                count['world_' + basis] += 1


# Delta coded integer decimetres. Rings have implicit closure.
def encode(key):
    buf = bytearray()

    def varint(value):
        while value >= 128:
            buf.append(128 | (value & 127))
            value >>= 7
        buf.append(value)

    def signed(n):
        varint(2 * n if n >= 0 else -2 * n - 1)

    last = 0
    u, v = [i * size * 10 for i in key]
    for oid, high, low, code, rings in sorted(cells[key]):
        signed(oid - last)
        last = oid
        varint(high)
        varint(low)
        varint(code)
        varint(len(rings))
        for ring in rings:
            varint(len(ring))
            for x, z in ring:
                signed(x - u)
                signed(z - v)
                u, v = x, z
    return buf


def pack(path, data):
    if not isinstance(data, bytearray):
        data = json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()
    path.write_bytes(gzip.compress(data, compresslevel=9, mtime=0))


def build(pbf, raster):
    out.mkdir(exist_ok=True)
    existing()
    reader = osmium.io.Reader(str(pbf))
    timestamp = reader.header().get('osmosis_replication_timestamp')
    reader.close()
    with rasterio.open(raster) as dataset:
        Buildings(dataset).apply_file(str(pbf), locations=True)
    resolve_overlaps()
    files = defaultdict(bytearray)
    offsets = []
    for x, z in sorted(cells):
        data = files[x // block, z // block]
        tile = encode((x, z))
        offsets.append([x, z, len(data), len(tile)])
        data.extend(tile)
    for (x, z), data in files.items():
        pack(out / f'{x}_{z}.bin.gz', data)
    pack(out / 'names.json.gz', names)
    count['labels'] = len(names)
    count['newTiles'] = len(cells)
    print(count)
    pack(out / 'index.json.gz', dict(
        attribution='© OpenStreetMap contributors, ODbL 1.0',
        heightRaster='Wanben Wu, CNBH-10 m (2020), CC BY 4.0, https://doi.org/10.5281/zenodo.7923866',
        url='https://download.openstreetmap.fr/extracts/asia/china/shanghai-latest.osm.pbf',
        sha256=sha256(pbf.read_bytes()).hexdigest(), snapshot=timestamp, counts=dict(count),
        size=size, group=block, extent=extent, roofs=types, uses=uses, sources=sources, tiles=offsets,
        bounds=[[x, z, math.floor(l), math.floor(t), math.ceil(r), math.ceil(b)]
                for (x, z), (l, t, r, b) in sorted(bounds.items())]))


if __name__ == '__main__':
    build(Path(sys.argv[1]), Path(sys.argv[2]))
