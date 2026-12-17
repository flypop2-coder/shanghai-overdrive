// Reapply the measured Zhongshan East 2nd Road sections to the game and its
// survey archive. All input distances use the actual, smoothed Course axis.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MeshBasicMaterial } from 'three';
import { bundKerbCrossings } from '../src/bund-road-survey.js';
import { Course } from '../src/course.js';
import { makeStreetTile, StreetPlan } from '../src/street-plan.js';

const asset = new URL('../dist/assets/', import.meta.url);
const route = new URL('routes/bund-lujiazui/', asset);
const input = new URL('./surveys/south-bund-carriageways.json', import.meta.url);
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const trackFile = new URL('track.json', asset);
const sectionsFile = new URL('cross-sections.json', route);
const oppositeFile = new URL('parallel-carriageways.json', route);
const junctionFile = new URL('junctions.json', route);
const walksFile = new URL('people/walks.json', route), groundFile = new URL('people/walk-ground.json', route);
const source = read(input), track = read(trackFile), sections = read(sectionsFile);
const opposite = read(oppositeFile), junctions = read(junctionFile);
let walks = read(walksFile), ground = read(groundFile);
const road = new Course(track);
const oldSouth = track.carriageway.rows, oldNorth = track.parallelRuns[0];
const decimal = n => Math.round(n * 1000) / 1000;
const sort = (a, b) => a[0] - b[0];
const inside = (rows, s) => s >= rows[0][0] && s <= rows.at(-1)[0];

function geoprocess(action, data) {
  const script = fileURLToPath(new URL('./south_bund_pavement.py', import.meta.url));
  const options = { encoding: 'utf8', input: JSON.stringify(data), maxBuffer: 16 * 1024 * 1024 };
  let result = spawnSync(process.env.BUND_SURVEY_PYTHON || 'python3', [script, action], options);
  if (result.status && result.stderr?.includes('ModuleNotFoundError') && !process.env.BUND_SURVEY_PYTHON)
    result = spawnSync('uv', ['run', '--offline', '--no-project', '--python', '3.12', '--with', 'shapely',
      script, action], options);
  if (result.status !== 0) throw new Error(result.error?.message ?? result.stderr);
  return JSON.parse(result.stdout);
}

function at(rows, s) {
  let lo = 0, hi = rows.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (rows[mid][0] <= s) lo = mid;
    else hi = mid;
  }
  return lo;
}

function field(rows, s, key) {
  const i = at(rows, s), a = rows[i], b = rows[i + 1];
  if (s <= a[0] || !b) return a[key];
  return a[key] + (b[key] - a[key]) * (s - a[0]) / (b[0] - a[0]);
}

// Retain unrelated parts of a file, even when another route survey has been
// revised since the last bake. Knots are included at every change of layout.
function overlay(old, controls, stations, sample) {
  const updated = new Map(old.map(r => [r[0], r]));
  for (const s of new Set([...updated.keys(), ...stations, ...controls.map(r => r[0])]))
    if (inside(controls, s)) updated.set(s, sample(s));
  return [...updated.values()].sort(sort);
}

let sourceIndex = sections.sources.findIndex(record => record.id === source.id);
if (sourceIndex < 0) sourceIndex = sections.sources.length;
sections.sources[sourceIndex] = {
  id: source.id, road: source.road, basis: source.method, links: source.sources,
  confidence: '可见车道分隔与停止线较高，遮挡部分缘石按相邻断面估读。',
  wayIds: source.sources.filter(s => s.includes('openstreetmap.org/way/')).map(s => Number(s.split('/').pop())),
};

function southSection(s) {
  const old = oldSouth[at(oldSouth, s)];
  const left = field(source.south, s, 1), right = field(source.south, s, 3);
  const movement = source.intersectionDrivelines.find(rows => inside(rows, s));
  const paint = movement ? field(movement, s, 2) : field(source.south, s, 2);
  const leftMargin = movement ? field(movement, s, 1) - left : field(source.south, s, 4);
  const lanes = source.southLaneRuns[at(source.southLaneRuns, s)][1];
  return [s, decimal(left), decimal(right), lanes, 0, decimal(leftMargin),
    decimal(right - paint), old[7], sourceIndex];
}

function northSection(s) {
  const old = oldNorth[at(oldNorth, s)];
  const way = opposite.osmWayStarts[at(opposite.osmWayStarts, s)][1];
  return [s, decimal(field(source.north, s, 1)), decimal(field(source.north, s, 2)),
    old[3], old[4], way, decimal(field(source.north, s, 3)), decimal(field(source.north, s, 4))];
}

const stations = [
  ...source.southLaneRuns.map(r => r[0]),
  ...source.tapers.flatMap(r => r.slice(0, 2)),
  ...source.solidApproaches.flatMap(r => r.slice(0, 2)),
  ...source.intersectionDrivelines.flatMap(rows => [decimal(rows[0][0] - .01), ...rows.map(r => r[0])]),
];
const south = overlay(oldSouth, source.south, stations, southSection);
const north = overlay(oldNorth, source.north, [], northSection);
const changed = (before, after, controls) => after.some(row =>
  inside(controls, row[0]) && [1, 2].some(k => Math.abs(field(before, row[0], k) - row[k]) > .002));

const changedGeometry = changed(oldSouth, south, source.south) || changed(oldNorth, north, source.north);
if (changedGeometry) {
  // Move shared road/pavement borders together. The signed-offset mapping is
  // piecewise linear and monotonic across both carriageways and the island.
  // Shop fronts and the promenade well outside the kerbs stay at their surveyed coordinates.
  function move(p) {
    const [x, z, s, u] = p;
    if (!inside(source.south, s)) return p;
    const anchors = [];
    if (inside(source.north, s)) {
      anchors.push([field(oldNorth, s, 1), field(north, s, 1)],
        [field(oldNorth, s, 2), field(north, s, 2)]);
    }
    anchors.push([field(oldSouth, s, 1), field(south, s, 1)],
      [field(oldSouth, s, 2), field(south, s, 2)]);
    if (anchors.length === 2 && inside(oldNorth, s)) {
      // Land-side widening must leave the neighbouring carriageway fixed.
      const median = field(oldNorth, s, 2);
      if (median < anchors[0][0] - .1) anchors.unshift([median, median]);
    }
    const lo = anchors[0][0] - 12, hi = anchors.at(-1)[0] + 15;
    if (u <= lo || u >= hi) return p;
    anchors.unshift([lo, lo]);
    anchors.push([hi, hi]);
    const shift = field(anchors, u, 1) - u;
    if (Math.abs(shift) < .001) return p;
    const { tx, tz } = road.at(s);
    return [decimal(x - tz * shift), decimal(z + tx * shift), s, decimal(u + shift)];
  }

  function moveLine(line, closed) {
    if (line.length < 2) return line;
    const out = [];
    for (let i = 0; i < line.length; i++) {
      const a = line[i], b = line[(i + 1) % line.length];
      out.push(move(a));
      if ((!closed && i === line.length - 1) ||
          Math.max(a[2], b[2]) < source.south[0][0] || Math.min(a[2], b[2]) > source.south.at(-1)[0] ||
          Math.max(a[3], b[3]) < -50 || Math.min(a[3], b[3]) > 30) continue;
      // Long straight source boundaries need vertices at a change of road width.
      const pieces = Math.ceil(Math.abs(b[2] - a[2]) / 3);
      for (let k = 1; k < pieces; k++) {
        const p = a.map((v, j) => decimal(v + (b[j] - v) * k / pieces));
        out.push(move(p));
      }
    }
    return out;
  }

  for (const tile of junctions.tiles) {
    for (const index of [2, 3])
      tile[index] = tile[index].map(polygon => polygon.map(line => moveLine(line, true)));
    tile[4] = tile[4].map(line => moveLine(line, false));
  }
}
if (changedGeometry || junctions.southBundRegistration !== source.id) {
  junctions.tiles = geoprocess('repair', junctions.tiles);
  junctions.southBundRegistration = source.id;
}

track.carriageway.rows = south;
track.parallelRuns[0] = north;
const oldGaps = track.carriageway.paintGaps ?? [];
track.carriageway.paintGaps = [
  ...oldGaps.filter(([a]) => !inside(source.south, a)),
  ...source.junctions.map(([, a, b]) => [a, b]),
].sort(sort);
const markings = {
  stops: source.southStops.map(([street, a, u, b, v]) =>
    ({ street, points: [[a, u], [b, v]], width: .4 })),
  crosswalks: source.crossings.map(([street, corners]) => ({
    street, stripe: .46, gap: .54,
    direction: street.endsWith('南行') ? 1 : -1,
    // At tree-covered kerbs the two orthophotos can disagree by half a metre.
    // End the paint at the asphalt face of the corresponding carriageway.
    corners: corners.map(([s, u]) => {
      const median = (field(north, s, 2) + field(south, s, 1)) / 2;
      const rows = u < median ? north : south;
      return [s, decimal(Math.max(field(rows, s, 1) + .08, Math.min(field(rows, s, 2) - .08, u)))];
    }),
  })),
};
track.carriageway.southBundMarkings = markings;
// Keep the separate ramp opening at Dongmen Road. It connects directly to
// the intersection opening, without an island between the two.
const gaps = [...track.dividerOpenings.filter(([a, b]) =>
  !source.junctions.some(([, from, to]) => a >= from - 4 && b <= to + 4)),
  ...source.junctions.map(([, , , a, b]) => [a, b])].sort(sort);
track.dividerOpenings = [];
for (const [a, b] of gaps) {
  const prior = track.dividerOpenings.at(-1);
  if (prior && a <= prior[1]) prior[1] = Math.max(b, prior[1]);
  else track.dividerOpenings.push([a, b]);
}
sections.rows = overlay(sections.rows, source.south, south.map(r => r[0]), southSection);
opposite.runs[0] = north;
opposite.dividerOpenings = track.dividerOpenings;
opposite.columns = ['s', 'opposingLeft', 'opposingRight', 'opposingLanes', 'medianType',
  'osmWayId', 'leftMargin', 'rightMargin'];
opposite.southBundSurvey = { id: source.id, links: source.sources, method: source.method };
sections.provenance.southBund = {
  id: source.id, profile: 'tools/surveys/south-bund-carriageways.json',
  method: source.method, approaches: source.approaches, junctions: source.junctions.map(r => r[0]),
};
const solids = source.solidApproaches.flatMap(([a, b, lanes]) =>
  Array.from({ length: lanes - 1 }, (_, i) => [a, b, lanes, i + 1]));
for (const target of [track.carriageway, sections])
  for (const [key, rows] of [['laneTapers', source.tapers], ['solidDividers', solids]])
    target[key] = [...(target[key] ?? []).filter(r => !inside(source.south, r[0])), ...rows].sort(sort);

sections.sectionRuns = overlay(sections.sectionRuns, source.south, stations,
  s => [s, ...southSection(s).slice(3)]);
sections.observations = overlay(sections.observations, source.south, [], s => {
  const row = southSection(s);
  const visible = source.approaches.some(r => Math.abs(r.station - s) <= 4);
  return [s, row[1], row[2], visible ? 'v' : 'p'];
});
junctions.widths = overlay(junctions.widths, source.south, [], s => southSection(s).slice(0, 3));
for (const span of sections.statistics) {
  if (span.toMetre < source.south[0][0] || span.fromMetre > source.south.at(-1)[0]) continue;
  const widths = [];
  for (let s = Math.ceil(span.fromMetre); s <= span.toMetre; s++)
    widths.push(field(south, s, 2) - field(south, s, 1));
  widths.sort((a, b) => a - b);
  const mid = (widths[(widths.length - 1) >> 1] + widths[widths.length >> 1]) / 2;
  span.selectedMinMedianMax = [widths[0], mid, widths.at(-1)].map(v => Math.round(v * 100) / 100);
}

if (changedGeometry || walks.southBundRegistration !== source.id) {
  // Give the feet the same triangulation, including ramps, as the street renderer.
  const objects = read(new URL('roadside.json', route)).objects;
  const plan = new StreetPlan(road, junctions, bundKerbCrossings(road, objects));
  const materials = { road: new MeshBasicMaterial(), paving: new MeshBasicMaterial(), kerb: new MeshBasicMaterial() };
  const pavement = [];
  for (const tile of junctions.tiles) {
    if (!tile[3].some(p => p.some(r => r.some(v => v[2] >= 742 && v[2] <= 1920)))) continue;
    const mesh = makeStreetTile(tile, plan, materials).children.find(m => m.material === materials.paving);
    if (!mesh) continue;
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 3)
      pavement.push([i, i + 1, i + 2].map(j => [p.getX(j), p.getY(j), p.getZ(j)]));
  }
  [walks, ground] = geoprocess('walks', { pavement, walks, ground });
  walks.southBundRegistration = source.id;
}

for (const [path, data] of [[trackFile, track], [sectionsFile, sections],
  [oppositeFile, opposite], [junctionFile, junctions], [walksFile, walks], [groundFile, ground]])
  writeFileSync(path, JSON.stringify(data) + '\n');
