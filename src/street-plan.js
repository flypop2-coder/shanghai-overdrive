import {finishWork} from './map-work.js';
import {centuryApron} from './century-kerbs.js';
import {atStreetGrade,streetDatum,drapeGroundQuad,drapeGroundTriangle} from './street-elevation.js';
import {roadAsphalt} from './asphalt-coverage.js';
import { trimBedSteps } from './bund-junctions.js';
import * as T from 'three';
import { Batch, linear, meshInto, WHITE } from './city-geometry.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const crossingOffset = (mark, s, lane) => s - mark[8] - (mark[9]?.skew ?? 0) * lane;
const faceStone = linear('#abb0ae');
const topStone = linear('#c8c8ba');

function lowerBound(rows, value) {
  let lo = 0,
    hi = rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (rows[mid][0] < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

// These three sets all come from the same union of the measured road ways:
// its asphalt, its surrounding pavement, and its directed boundary rings.
export class StreetPlan {
  constructor(course, data, objects = []) {
    this.course = course;
    this.data = data;
    this.objects = objects;
    this.marked = objects
      .filter((o) => o[0] === 'crossing' && o[6] & 2)
      .sort((a, b) => a[8] - b[8]);
    this.rampReach = this.marked.some((mark) => mark[9]?.skew) ? 7.5 : 3.7;
    this.breaks = [-1, 1].map((side) => data.openings.filter((row) => row[2] === side));
  }
  width(s) {
    if (this.course.data.carriageway || this.course.elevatedRun?.(s)) return this.course.roadEdges(s);
    const rows = this.data.widths;
    if (!rows.length) return this.course.roadEdges(s);
    const i = lowerBound(rows, s);
    if (i === 0) return [rows[0][1], rows[0][2]];
    const a = rows[i - 1],
      b = rows[i];
    if (!b) return [a[1], a[2]];
    const t = clamp01((s - a[0]) / (b[0] - a[0]));
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  street(s) {
    return this.data.runs.some(([a, b]) => a <= s && s < b);
  }
  openAt(s, side) {
    const list = this.breaks[side < 0 ? 0 : 1],
      i = lowerBound(list, s);
    return (i < list.length && list[i][0] === s) || (i > 0 && s <= list[i - 1][1]);
  }
  // Fade out on the branch itself to its surveyed at-grade road mesh. The
  // asphalt patch, the kerb face and the sidewalk use the identical bed height.
  ground([x, z, s, lane]) {
    const [left, right] = this.width(s);
    const outside = Math.max(0, left - lane, lane - right);
    const y = this.course.height(s);
    if(!outside)return y;
    const ground=atStreetGrade(x,z);
    // A rising side street already has its own approach slope. Blending
    // that slope a second time leaves a lip across the bridge entrance.
    if(ground>y && y>=streetDatum && ground<1.08 && this.street(s))return ground;
    const t=clamp01(outside/16);
    return y+(ground-y)*t*t*(3-2*t);
  }
  kerbRise(v) {
    const s = v[2],
      lane = v[3];
    const nearby = this.crossingsBetween(s, s);
    if (!nearby.length) return 0.145;
    const distance = Math.min(...nearby.map((mark) => Math.abs(crossingOffset(mark, s, lane))));
    const [l, r] = this.width(s);
    const away = Math.max(0, l - lane, lane - r);
    return 0.025 + 0.12 * clamp01(Math.max(away / 1.6, (distance - 1.25) / 2.45));
  }
  crossingsBetween(start, end) {
    let lo = 0,
      hi = this.marked.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.marked[mid][8] < start - this.rampReach) lo = mid + 1;
      else hi = mid;
    }
    const hits = [];
    for (let i = lo; i < this.marked.length && this.marked[i][8] <= end + this.rampReach; i++)
      hits.push(this.marked[i]);
    return hits;
  }
  addCrossings(rows) {
    this.marked.push(...rows);
    this.marked.sort((a, b) => a[8] - b[8]);
  }
}
export function joinedEdges(points, width) {
  const clean = [];
  for (const p of points)
    if (!clean.length || Math.hypot(p[0] - clean.at(-1)[0], p[1] - clean.at(-1)[1]) > 0.001)
      clean.push(p);
  if (clean.length < 2) return [];
  const closed =
    clean.length > 2 &&
    Math.hypot(clean[0][0] - clean.at(-1)[0], clean[0][1] - clean.at(-1)[1]) < 0.003;
  const normal = (a, b) => {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      len = Math.hypot(dx, dz);
    return [-dz / len, dx / len];
  };
  const dirs = clean.slice(1).map((b, i) => normal(clean[i], b));
  return clean.map((p, i) => {
    const a = dirs[i - 1] ?? (closed ? dirs.at(-1) : dirs[0]),
      b = dirs[i] ?? (closed ? dirs[0] : dirs.at(-1));
    const dot = a[0] * b[0] + a[1] * b[1];
    // A mapped way may double back. A bounded join avoids projecting a spike.
    const k = (typeof width === 'function' ? width(p) : width) * .5 / Math.max(0.55, 1 + dot),
      nx = (a[0] + b[0]) * k,
      nz = (a[1] + b[1]) * k;
    return { p, left: [p[0] + nx, p[1] + nz], right: [p[0] - nx, p[1] - nz] };
  });
}
const rampBreaks = [-3.7, -1.25, 1.25, 3.7];
function atFraction(a, b, t) {
  return a.map((value, i) => value + (b[i] - value) * t);
}

// Clip a convex polygon along a ramp transition. The intersections are shared
// in XYZ and in road station, even at tile or triangulation boundaries.
function cut(pieces, distance) {
  return pieces.flatMap((ring) => {
    const values = ring.map(distance);
    if (Math.min(...values) > -0.0001 || Math.max(...values) < 0.0001) return [ring];
    const low = [],
      high = [];
    ring.forEach((v, i) => {
      const j = (i + 1) % ring.length,
        a = values[i],
        b = values[j];
      if (a <= 0) low.push(v);
      if (a >= 0) high.push(v);
      if (a * b < 0) {
        const shared = atFraction(v, ring[j], a / (a - b));
        low.push(shared);
        high.push(shared);
      }
    });
    return [low, high].filter((f) => f.length >= 3);
  });
}
function rampTriangles(triangle, plan) {
  const stations = triangle.map((v) => v[2]);
  const hits = plan.crossingsBetween(Math.min(...stations), Math.max(...stations));
  if (!hits.length) return [triangle];
  let pieces = [triangle];
  for (const mark of hits)
    for (const offset of rampBreaks) pieces = cut(pieces, (v) => crossingOffset(mark, v[2], v[3]) - offset);
  return pieces.flatMap((ring) => {
    const centre = ring.reduce((sum, v) => sum + v[2], 0) / ring.length;
    const lane = ring.reduce((sum, v) => sum + v[3], 0) / ring.length;
    if (!hits.some((mark) => Math.abs(crossingOffset(mark, centre, lane)) < 3.7)) return [ring];
    let strips = [ring];
    for (const [i, side] of [
      [0, -1],
      [1, 1],
    ])
      for (const depth of [0, 1.6]) {
        strips = cut(strips, (v) => side * (v[3] - plan.width(v[2])[i]) - depth);
      }
    return strips;
  });
}
function kerbRampPoints(line, plan) {
  const result = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i],
      ds = b[2] - a[2];
    if (Math.abs(ds) > 0.001) {
      const marks = plan.crossingsBetween(Math.min(a[2], b[2]), Math.max(a[2], b[2]));
      const fractions = marks
        .flatMap((mark) => {
          const from = crossingOffset(mark, a[2], a[3]), to = crossingOffset(mark, b[2], b[3]);
          return rampBreaks.map((offset) => (offset - from) / (to - from));
        })
        .filter((t) => t > 0.00001 && t < 0.99999)
        .sort((u, v) => u - v);
      for (const t of fractions) result.push(atFraction(a, b, t));
    }
    result.push(b);
  }
  return result;
}
function* polygon(batch, rings, point, uv, ramps) {
  const vectors = (ring) => ring.map(([x, z]) => new T.Vector2(x, z));
  const vertices = rings.flat();
  const triangles = T.ShapeUtils.triangulateShape(
    vectors(rings[0]),
    rings.slice(1).map(vectors),
  );
  for (const indices of triangles) {
    yield;
    const tri = indices.map((i) => vertices[i]);
    for (const poly of ramps ? rampTriangles(tri, ramps) : [tri]) {
      const points = poly.map(point),
        tex = uv ? poly.map(uv) : [];
      for (let i = 1; i + 1 < poly.length; i++)
        batch.tri(points[i + 1], points[i], points[0], WHITE, tex[i + 1], tex[i], tex[0]);
    }
  }
}
// Remaining slivers between independently clipped survey polygons. Stations
// follow the course axis, never the straight chord through a tight turn.
// This is the lowest-priority asphalt so the original surfaces win overlaps.
const returns={
  'xintiandi-jingan':[[1492.5,1513.5,1,1.5],[2872,2882,-1,3.6]],
  'bund-lujiazui':[[9379.5,9388.5,-1,3.6],[10676,10685,1,3.6]],
};
function cornerReturns(tile,plan){
  const batch=new Batch();
  for(const [start,end,side,reach] of returns[plan.course?.id]??[]){
    const middle=plan.course.at((start+end)/2);
    if(Math.floor(middle.x/160)!==tile[0] || Math.floor(middle.z/160)!==tile[1])continue;
    const edge=(s,offset)=>{
      const lane=plan.width(s)[side<0?0:1];
      const p=plan.course.at(s,lane+side*offset);
      return [p.x,streetDatum-.008,p.z];
    };
    for(let s=start;s<end;s+=.75){
      const next=Math.min(s+.75,end);
      const a=edge(s,-.35),b=edge(s,reach),c=edge(next,reach),d=edge(next,-.35);
      if(side>0)drapeGroundQuad(batch,a,b,c,d,WHITE);
      else drapeGroundQuad(batch,b,a,d,c,WHITE);
    }
  }
  return batch;
}
export function makeStreetTile(tile, plan, mats) {
  return finishWork(streetTileSteps(tile,plan,mats));
}
export function* streetTileSteps(tile, plan, mats) {
  const [, , asphalt, pavement, kerbs, bands] = tile;
  const road = new Batch(),
    walk = new Batch(),
    stone = new Batch();
  const repeat = mats.pavingRepeat ?? [2.4, 2.4];
  // A long corner triangle can bridge an entire grade transition. Split it
  // against the same terrain as the side street when all three vertices
  // belong to that surface. Independent bridge and tunnel decks stay intact.
  const surface={tri(a,b,c,color){
    const onGround=([x,y,z])=>Math.abs(y+.004-atStreetGrade(x,z))<.015;
    const base=([x,,z])=>[x,streetDatum-.004,z];
    if(onGround(a)&&onGround(b)&&onGround(c))
      drapeGroundTriangle(road,base(a),base(b),base(c),color);
    else road.tri(a,b,c,color);
  }};
  for (const rings of asphalt)
    yield* polygon(
      surface,
      rings,
      (v) => [v[0], plan.ground(v) - 0.004, v[1]],
    );
  for (const rings of pavement)
    yield* polygon(
      walk,
      rings,
      (v) => [v[0], plan.ground(v) + plan.kerbRise(v) - 0.004, v[1]],
      (v) => [v[0] / repeat[0], -v[1] / repeat[1]],
      plan,
    );
  for (const line of kerbs) {
    yield;
    const edges = joinedEdges(kerbRampPoints(line, plan), 0.39);
    let distance = 0;
    for (let i = 1; i < edges.length; i++) {
      const a = edges[i - 1],
        b = edges[i],
        v = a.p,
        w = b.p;
      const next = distance + Math.hypot(w[0] - v[0], w[1] - v[1]);
      const ay = plan.ground(v),
        by = plan.ground(w),
        ah = plan.kerbRise(v),
        bh = plan.kerbRise(w);
      const base = (p, y) => [p[0], y, p[1]];
      // Ring interior is to the left in X/Z, with the paving on its right.
      // Keep the kerb nose exactly on the collision segment. Its bevel and
      // granite cap extend onto the walk, not into the driving lane.
      const bevel = (e, y) => [
        e.p[0] + (e.right[0] - e.p[0]) * 0.2,
        y,
        e.p[1] + (e.right[1] - e.p[1]) * 0.2,
      ];
      const tex = (low, high) => [
        [distance / 1.15, low],
        [next / 1.15, low],
        [next / 1.15, high],
        [distance / 1.15, high],
      ];
      stone.quad(
        base(v, ay - 0.04),
        base(w, by - 0.04),
        base(w, by + bh - 0.026),
        base(v, ay + ah - 0.026),
        faceStone,
        tex(0, 0.48),
      );
      stone.quad(
        base(v, ay + ah - 0.026),
        base(w, by + bh - 0.026),
        bevel(b, by + bh + 0.006),
        bevel(a, ay + ah + 0.006),
        topStone,
        tex(0.48, 0.57),
      );
      stone.quad(
        bevel(a, ay + ah + 0.006),
        bevel(b, by + bh + 0.006),
        base(b.right, by + bh + 0.006),
        base(a.right, ay + ah + 0.006),
        topStone,
        tex(0.57, 1),
      );
      distance = next;
    }
  }
  const group = new T.Group();
  const beds=plan.roadsideBeds??plan.crossingBeds;
  roadAsphalt(meshInto(group, yield* trimBedSteps(road,beds), mats.road),'surveyed-junction');
  if(returns[plan.course?.id]){
    const seams=cornerReturns(tile,plan);
    if(seams.p.length)roadAsphalt(meshInto(group,yield* trimBedSteps(seams,beds),mats.road),'street-return');
  }
  const walkCuts=plan.course?.id==='bund-lujiazui'
    ?[...(plan.walkCuts??beds??[]),...centuryApron] : plan.walkCuts??beds;
  meshInto(group, yield* trimBedSteps(walk,walkCuts), mats.paving);
  meshInto(group, yield* trimBedSteps(stone,walkCuts), mats.kerb);
  for (const [kind, surfaces] of Object.entries(bands ?? {})) {
    const batch = new Batch();
    const rise = kind === 'planting' ? .16 : 0;
    const size = { setts: 1, planting: 2, cycle: 6 }[kind];
    const top = (v) => [v[0], plan.ground(v) + plan.kerbRise(v) + rise - .004, v[1]];
    for (const rings of surfaces) {
      yield* polygon(batch, rings, top, (v) => [v[3] / size, -v[2] / size], plan);
      if (kind === 'planting') {
        for (const ring of rings)
          for (let i = 0; i < ring.length; i++) {
            const a = top(ring[i]), b = top(ring[(i + 1) % ring.length]);
            const length = Math.hypot(a[0] - b[0], a[2] - b[2]) / size;
            batch.quad(
              [a[0], a[1] - rise, a[2]], [b[0], b[1] - rise, b[2]], b, a, WHITE,
              [[0, 0], [length, 0], [length, rise / size], [0, rise / size]],
            );
          }
      }
    }
    meshInto(group, yield* trimBedSteps(batch,walkCuts), kind === 'cycle' ? mats.road : mats[kind]);
  }
  group.children.forEach((n) => {
    n.receiveShadow = true;
    n.userData.walkSurface = 'paving';
  });
  return group;
}
