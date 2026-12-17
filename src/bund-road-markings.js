import { centerYellow, crossingWhite, laneWhite, roadPaintMaterial } from './road-paint.js';
// Survey station follows the southbound Course axis, with the Huangpu on its left.
import * as T from 'three';
import { Batch, linear, meshInto } from './city-geometry.js';

import { walkSurface } from './walk-surfaces.js';
import { bundFootprint, bundRoadSurveys } from './bund-road-survey.js';
const white = linear(laneWhite),
  crossing = linear(crossingWhite), yellow = linear(centerYellow);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function triangle(batch, a, b, c, color) {
  if ((b[2] - a[2]) * (c[0] - a[0]) < (b[0] - a[0]) * (c[2] - a[2]))
    [b, c] = [c, b];
  const uv = (p) => [p[0] * 1.4, p[2] * 1.4];
  batch.tri(a, b, c, color, uv(a), uv(b), uv(c));
}
function quad(batch, a, b, c, d, color) {
  triangle(batch, a, b, c, color);
  triangle(batch, a, c, d, color);
}

function worldPoint(road, [s, u]) {
  const p = road.at(s, u);
  const [left, right] = road.roadEdges(s);
  const opposite = road.parallelSection(s);
  const outside = Math.max(
    0,
    Math.min(left, opposite?.left ?? left) - u,
    u - Math.max(right, opposite?.right ?? right),
  );
  // The existing junction surface eases from road height to .072 m over 16 m.
  const t = Math.min(1, outside / 16),
    blend = t * t * (3 - 2 * t);
  return [p.x, p.y + (0.072 - p.y) * blend + 0.035, p.z];
}

function stripeLine(batch, road, line) {
  const color = line.color === 'yellow' ? yellow : white;
  const dashed = line.style === 'dash',
    dash = line.dash ?? 6,
    period = dash + (line.gap ?? 9);
  let walked = line.phase ?? 0;
  for (let i = 1; i < line.points.length; i++) {
    const a = line.points[i - 1],
      b = line.points[i];
    const slices = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) / 2));
    let p = worldPoint(road, a);
    for (let j = 1; j <= slices; j++) {
      const q = worldPoint(road, mix(a, b, j / slices));
      const dx = q[0] - p[0],
        dz = q[2] - p[2],
        length = Math.hypot(dx, dz);
      if (length < 0.0001) continue;
      const nx = ((-dz / length) * line.width) / 2,
        nz = ((dx / length) * line.width) / 2;
      const at = (d, side) => [
        p[0] + (dx * d) / length + nx * side,
        p[1] + ((q[1] - p[1]) * d) / length,
        p[2] + (dz * d) / length + nz * side,
      ];
      let pos = 0;
      while (pos < length - 0.00001) {
        const phase = (((walked + pos) % period) + period) % period;
        const on = !dashed || phase < dash;
        const until = dashed ? (on ? dash : period) - phase : length;
        const end = Math.min(length, pos + Math.max(0.00001, until));
        // Sub-millimetre remnants at a dash boundary can collapse to a
        // degenerate triangle once the kilometre-scale coordinates use Float32.
        if (on && end - pos > 0.001)
          quad(batch, at(pos, -1), at(end, -1), at(end, 1), at(pos, 1), color);
        pos = end;
      }
      walked += length;
      p = q;
    }
  }
}

function zebra(batch, road, crosswalk, bed) {
  const [a, b, c, d] = crosswalk.corners.map((coords) => {
    const p = worldPoint(road, coords);
    if (bed) p[1] = bed.height(p[0], p[2]) + 0.014;
    return p;
  });
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]);
  const length = (dist(a, b) + dist(d, c)) / 2,
    stripe = crosswalk.stripe,
    gap = crosswalk.gap;
  const edge = crosswalk.phase ?? 0;
  const count =
    crosswalk.count ??
    Math.max(1, Math.floor((length - edge + gap) / (stripe + gap)));
  const pitch =
    count > 1 && crosswalk.count
      ? (length - 2 * edge - stripe) / (count - 1)
      : stripe + gap;
  const inset =
    crosswalk.phase ?? Math.max(0, (length - (count - 1) * pitch - stripe) / 2);
  for (let i = 0; i < count; i++) {
    const t = (inset + i * pitch) / length,
      u = Math.min(1, t + stripe / length);
    quad(batch, mix(a, b, t), mix(a, b, u), mix(d, c, u), mix(d, c, t), crossing);
  }
}

function arrow(batch, road, mark) {
  const { s, o, direction, turn } = mark;
  const scale = (mark.length ?? 6) / 6;
  // Local x is the driver's right, local z is forward. Both flip on the northbound lanes.
  const pt = (x, z) =>
    worldPoint(road, [s + direction * z * scale, o + direction * x * scale]);
  paintLaneArrow(batch,pt,turn);
}

export function paintLaneArrow(batch,pt,turn) {
  const stem = (a, b, c, d) =>
    quad(batch, pt(...a), pt(...b), pt(...c), pt(...d), white);
  const head = (a, b, c) =>
    triangle(batch, pt(...a), pt(...b), pt(...c), white);
  stem([-0.12, -3], [0.12, -3], [0.12, 1], [-0.12, 1]);
  if (turn.includes('through') || turn === 'straight') {
    stem([-0.12, 0.9], [0.12, 0.9], [0.12, 1.55], [-0.12, 1.55]);
    head([-0.47, 1.35], [0.47, 1.35], [0, 3]);
  }
  for (const [name, sign] of [
    ['left', -1],
    ['right', 1],
  ])
    if (turn.includes(name)) {
      stem(
        [-0.12, 0.65],
        [0.12, 0.65],
        [sign * 0.69, 1.41],
        [sign * 0.69, 1.76],
      );
      head([sign * 0.57, 1.07], [sign * 0.57, 2.02], [sign * 1.35, 1.7]);
    }
}

// Every host scene mounts these same world-space vertices independently of the
// active route, streaming sector, camera height or vehicle projection.
export function makeBundPaint(road, profile, material, beds) {
  const group = new T.Group();
  group.name = '外滩交通标线 · ' + road.id;
  const lines = new Batch(),
    crossings = new Batch(),
    stops = new Batch(),
    arrows = new Batch();
  for (const line of profile.lines) stripeLine(lines, road, line);
  for (const crosswalk of profile.crosswalks)
    zebra(crossings, road, crosswalk, beds.get(crosswalk.id));
  for (const stop of profile.stops) stripeLine(stops, road, stop);
  for (const mark of profile.arrows) arrow(arrows, road, mark);
  const southern = road.data.carriageway?.southBundMarkings;
  if (southern) {
    for (const crosswalk of southern.crosswalks) zebra(crossings, road, crosswalk);
    for (const stop of southern.stops) stripeLine(stops, road, stop);
  }
  for (const [name, batch] of [
    ['车道线', lines],
    ['斑马线', crossings],
    ['停止线', stops],
    ['导向箭头', arrows],
  ]) {
    const mesh = meshInto(group, batch, material);
    if (mesh) {
      mesh.name = name;
      mesh.receiveShadow = true;
    }
  }
  return group;
}

export function addBundPaint(root, network, asphalt, lighting) {
  const beds = new Map(bundFootprint(network).beds.map((b) => [b.id, b]));
  const approaches = new Batch();
  for (const bed of beds.values()) {
    for (const patch of [bed, ...bed.links]) {
      let vertices = patch.ring;
      const [a, b, c] = vertices;
      if ((b[2] - a[2]) * (c[0] - a[0]) < (b[0] - a[0]) * (c[2] - a[2]))
        vertices = [...vertices].reverse();
      approaches.quad(...vertices, [1, 1, 1]);
    }
  }
  const surface = meshInto(root, approaches, asphalt);
  if (surface) {
    surface.name = '路口过街铺面';
    surface.receiveShadow = true;
    walkSurface(surface, 'asphalt');
  }
  const material = roadPaintMaterial();
  lighting?.bindSurface(material);
  const group = new T.Group();
  group.name = '中山东一路 · 实测交通标线';
  for (const spec of bundRoadSurveys.values()) {
    const road = network.roads.get(spec.id);
    if (road) group.add(makeBundPaint(road, spec, material, beds));
  }
  root.add(group);
  return group;
}
