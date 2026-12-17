import { mapTileJSON } from './map-tile-json.js';
// The map and the tyre model share the same east/south metre coordinates.
// Geometry tiles are cartography. The active road and its station determine the road name.
const root = 'assets/street-map/';
export const limit = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
const tileKey = (x, z) => x + '_' + z;

export function streetAt(tables, id, station) {
  const rows = tables?.[id];
  if (!rows?.length) return '';
  let low = 0,
    end = rows.length;
  while (low + 1 < end) {
    const mid = (low + end) >> 1;
    if (rows[mid][0] <= station) low = mid;
    else end = mid;
  }
  return rows[low][1];
}

export function viewBounds(view, width, height) {
  const rx = width / (2 * view.scale),
    rz = height / (2 * view.scale);
  return [view.x - rx, view.z - rz, view.x + rx, view.z + rz];
}

export function worldAt(view, width, height, px, py) {
  return [
    view.x + (px - width / 2) / view.scale,
    view.z + (py - height / 2) / view.scale,
  ];
}

export function zoomAt(view, width, height, oldPoint, newPoint, factor, maxScale=6) {
  // Tracking both midpoints also pans a two-finger gesture without shifting its anchor.
  const [x, z] = worldAt(view, width, height, ...oldPoint);
  view.scale = limit(view.scale * factor, 0.003, maxScale);
  view.x = x - (newPoint[0] - width / 2) / view.scale;
  view.z = z - (newPoint[1] - height / 2) / view.scale;
}

export function visibleKeys(index, view, width, height) {
  const level = index.levels.find(
    (l) =>
      l.id ===
      (view.scale >= 0.2
        ? 'detail'
        : view.scale >= 0.05
          ? 'district'
          : 'overview'),
  );
  const [left, top, right, bottom] = viewBounds(view, width, height);
  const [minX, minZ, maxX, maxZ] = index.bounds,
    size = level.size,
    keys = [];
  for (
    let x = Math.floor(Math.max(left, minX) / size);
    x <= Math.floor(Math.min(right, maxX) / size);
    x++
  ) {
    for (
      let z = Math.floor(Math.max(top, minZ) / size);
      z <= Math.floor(Math.min(bottom, maxZ) / size);
      z++
    ) {
      const id = tileKey(x, z);
      if (level.keys.has(id))
        keys.push({
          key: level.id + '/' + id,
          distance:
            ((x + 0.5) * size - view.x) ** 2 + ((z + 0.5) * size - view.z) ** 2,
        });
    }
  }
  return keys.sort((a, b) => a.distance - b.distance).map((tile) => tile.key);
}

export function extendBounds(bounds, x, z) {
  bounds[0] = Math.min(x, bounds[0]);
  bounds[1] = Math.min(z, bounds[1]);
  bounds[2] = Math.max(x, bounds[2]);
  bounds[3] = Math.max(z, bounds[3]);
}
export const emptyBounds = () => [Infinity, Infinity, -Infinity, -Infinity];
export const intersects = (a, b) =>
  a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];

export function trace(path, points) {
  path.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++)
    path.lineTo(points[i][0], points[i][1]);
}

function prepareTile(data) {
  const roads = [],
    groups = new Map(),
    water = new Path2D();
  for (const polygon of data.w)
    for (const ring of polygon)
      if (ring.length > 2) {
        trace(water, ring);
        water.closePath();
      }
  for (const [rank, name, layer, line] of data.r) {
    if (line.length < 2) continue;
    const key = layer + ',' + rank;
    if (!groups.has(key))
      groups.set(key, { rank, deck: layer, path: new Path2D() });
    trace(groups.get(key).path, line);
    const bounds = emptyBounds();
    let length = 0;
    for (let i = 0; i < line.length; i++) {
      const [x, z] = line[i];
      extendBounds(bounds, x, z);
      if (i) length += Math.hypot(x - line[i - 1][0], z - line[i - 1][1]);
    }
    roads.push({ rank, name, layer, line, bounds, length });
  }
  return { roads, groups: [...groups.values()], water };
}

async function read(path, signal) {
  const metadata = path === 'index.json' || path === 'street-names.json';
  const result = await fetch(root + path, { signal, cache: metadata ? 'no-cache' : 'default' });
  if (!result.ok) throw Error('无法读取街道图 ' + path);
  return mapTileJSON(result,path.endsWith('.gz'));
}

export const readStreetIndex = signal => read('index.json',signal);

// Map and scenery share the same packaging, with separate cache lifetimes.
export function readStreetTile(index, blocks, key, signal) {
  const size = index.tileGroupSize;
  if (!size) return read(key + (index.tileEncoding === 'gzip' ? '.json.gz' : '.json'), signal);
  const [level, cell] = key.split('/'), [x,z] = cell.split('_').map(Number);
  const path = level+'/group-'+tileKey(Math.floor(x/size),Math.floor(z/size))+'.json.gz';
  let block = blocks.get(path);
  if (!block) {
    block = read(path,signal).catch(error => {
      if (blocks.get(path) === block) blocks.delete(path);
      throw error;
    });
  }
  blocks.delete(path);
  blocks.set(path,block);
  if (blocks.size>6) blocks.delete(blocks.keys().next().value);
  return block.then(data=>data[cell]);
}

// Race HUD and the expanded view take turns using this bounded tile cache.
export class StreetAtlas {
  constructor(changed) {
    this.changed = changed;
    this.cache = new Map();
    this.blocks = new Map();
    this.lastTiles = [];
    this.wanted = [];
    this.loading = new Set();
    this.failed = new Map();
    this.stop = new AbortController();
    this.ready = false;
    this.loadMetadata();
  }
  async loadMetadata() {
    const { signal } = this.stop;
    const index = this.index
      ? null
      : readStreetIndex(signal).then((data) => {
          for (const level of data.levels)
            level.keys = new Set(level.tiles.map(([x, z]) => tileKey(x, z)));
          this.index = data;
        });
    const names = this.names
      ? null
      : read('street-names.json', signal).then((data) => {
          this.names = data.roads;
        });
    await Promise.allSettled([index, names]);
    if (!signal.aborted) {
      this.ready = true;
      this.changed();
    }
  }
  visible(view, width, height) {
    if (!this.index) return [];
    this.wanted = visibleKeys(this.index, view, width, height);
    const found = [];
    for (const key of this.wanted) {
      const tile = this.cache.get(key);
      if (tile) {
        this.cache.delete(key);
        this.cache.set(key, tile);
        found.push(tile);
      }
    }
    this.pump();
    // Until the new level arrives, its predecessor still has accurate world
    // coordinates and can be drawn at the new scale.
    if (found.length) this.lastTiles = found;
    return this.wanted.length ? this.lastTiles : [];
  }
  readTile(key) {
    return readStreetTile(this.index, this.blocks, key, this.stop.signal);
  }
  pump() {
    if (this.stop.signal.aborted) return;
    for (const key of this.wanted) {
      if (this.loading.size >= 4) break;
      if (
        this.loading.has(key) ||
        this.cache.has(key) ||
        (this.failed.get(key) ?? 0) > Date.now()
      )
        continue;
      this.loading.add(key);
      this.readTile(key)
        .then((data) => {
          if (this.stop.signal.aborted || !this.wanted.includes(key)) return;
          this.cache.set(key, prepareTile(data));
          this.failed.delete(key);
          while (this.cache.size > 60)
            this.cache.delete(this.cache.keys().next().value);
        })
        .catch(() => {
          if (!this.stop.signal.aborted)
            this.failed.set(key, Date.now() + 12000);
        })
        .finally(() => {
          this.loading.delete(key);
          if (!this.stop.signal.aborted) {
            this.pump();
            this.changed();
          }
        });
    }
  }
  retry() {
    this.failed.clear();
    if (!this.index || !this.names) {
      this.ready = false;
      this.loadMetadata();
    } else this.pump();
  }
  dispose() {
    this.stop.abort();
    this.cache.clear();
    this.blocks.clear();
    this.lastTiles = [];
    this.wanted = [];
  }
}
