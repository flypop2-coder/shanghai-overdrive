import {exposedKerb} from './bund-junctions.js';

export const roadStep = 6;
export const roadHalfWidth = 8.25;
export const railOffset = 0.3;
const defaultEdges = [-roadHalfWidth - railOffset, roadHalfWidth + railOffset];
const epsilon = 1e-6;

function edgePoint(p, offset) {
  return [p.x - p.tz * offset, p.z + p.tx * offset];
}
function wall(a, b, side) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    length = Math.hypot(dx, dz);
  return {
    ax: a[0],
    az: a[1],
    bx: b[0],
    bz: b[1],
    nx: (-side * dz) / length,
    nz: (side * dx) / length,
  };
}

// A finite wall overlaps an oriented car rectangle only if their projections
// overlap on the car's two axes and on the wall normal (separating axis test).
function penetration(w, r, sin, cos, halfWidth, halfLength) {
  const ax = w.ax - r.x,
    az = w.az - r.z,
    bx = w.bx - r.x,
    bz = w.bz - r.z;
  const u = ax * cos + az * sin,
    v = bx * cos + bz * sin;
  if (Math.min(u, v) >= halfWidth - epsilon || Math.max(u, v) <= -halfWidth + epsilon)
    return 0;
  const f = ax * sin - az * cos,
    g = bx * sin - bz * cos;
  if (Math.min(f, g) >= halfLength - epsilon || Math.max(f, g) <= -halfLength + epsilon)
    return 0;
  const extent =
    halfWidth * Math.abs(w.nx * cos + w.nz * sin) +
    halfLength * Math.abs(w.nx * sin - w.nz * cos);
  const distance = ax * w.nx + az * w.nz;
  return distance > -extent + epsilon ? extent - distance : 0;
}

export class RoadBoundaries {
  constructor(course, edges = [], streetPlan = null) {
    this.course = course;
    this.sections = [];
    if (streetPlan) {
      this.addSurveyedSections(streetPlan);
      return;
    }
    let previous = null;
    for (let s = course.pavementStart; s < course.length + 130; s += roadStep) {
      const a = course.at(s),
        b = course.at(s + roadStep);
      const section = course.data?.sections && course.section(s);
      const bounds = edges[this.sections.length] ?? course.raceLimits?.(s) ?? (section ? course.roadEdges(s) : defaultEdges);
      const next = section && !edges.length ? (course.raceLimits?.(s + roadStep) ?? course.roadEdges(s + roadStep)) : bounds;
      const walls = [];
      for (const [i, side] of [
        [0, -1],
        [1, 1],
      ]) {
        const start = edgePoint(a, bounds[i]);
        if (previous && !section && Math.abs(previous[i] - bounds[i]) > epsilon) {
          // Only the legacy square-edged input has an end wall at a narrowing.
          walls.push(wall(edgePoint(a, previous[i]), start, side));
        }
        walls.push(wall(start, edgePoint(b, next[i]), side));
      }
      this.sections.push(walls);
      previous = bounds;
    }
  }

  addSurveyedSections(plan) {
    const course = this.course;
    const margin = course.id === 'bund-lujiazui' ? railOffset : 0;
    // Grade transitions in the extracted road plan sit on its three-metre grid.
    const halfStep = roadStep / 2;
    const stations=plan.junctionStations ?? [];
    let cursor=0;
    for (let s = course.pavementStart; s < course.length + 130; s += roadStep) {
      const walls = [];
      const cuts=[s,s+halfStep,s+roadStep];
      while(cursor<stations.length && stations[cursor]<s+roadStep){
        const at=stations[cursor++];
        if(at>s+.001 && Math.abs(at-s-halfStep)>.001)cuts.push(at);
      }
      cuts.sort((a,b)=>a-b);
      for(let j=1;j<cuts.length;j++){
        const start=cuts[j-1],end=cuts[j],mid=(start+end)/2;
        const a=course.at(start),b=course.at(end);
        const from = course.raceLimits?.(start) ?? plan.width(start),
          to = course.raceLimits?.(end) ?? plan.width(end);
        for (const [i, side] of [
          [0, -1],
          [1, 1],
        ]) {
          if(plan.street(mid,side))continue;
          walls.push(
            wall(
              edgePoint(a, from[i] + side * margin),
              edgePoint(b, to[i] + side * margin),
              side,
            ),
          );
        }
      }
      this.sections.push(walls);
    }
    // The visible kerb's ordered bottom edge is also the contact surface.
    const cuts=plan.walkCuts ?? plan.roadsideBeds ?? plan.crossingBeds;
    for (const tile of plan.data.tiles) {
      for (const line of tile[4]) for (let i=1; i<line.length; i++) {
        for (const [a,b] of exposedKerb(line[i-1],line[i],plan,cuts)) {
          if (Math.hypot(b[0]-a[0],b[1]-a[1])<.001) continue;
          const segment=wall(a,b,-1);
          const low=Math.max(0,Math.floor((Math.min(a[2],b[2])-course.pavementStart)/roadStep));
          const high=Math.min(this.sections.length-1,Math.floor((Math.max(a[2],b[2])-course.pavementStart)/roadStep));
          for (let k=low;k<=high;k++) this.sections[k].push(segment);
        }
      }
    }
  }

  resolve(r, previous, onContact) {
    const halfWidth = r.car.width / 2,
      halfLength = r.car.length / 2;
    const sin = Math.sin(r.heading),
      cos = Math.cos(r.heading);
    const index = Math.floor((r.d - this.course.pavementStart) / roadStep);
    const lo = Math.max(0, index - 2),
      hi = Math.min(this.sections.length - 1, index + 2);
    let contact = false,
      approach = 0;
    // At a joint, resolve the shallowest crossing first, then check its neighbour.
    for (let pass = 0; pass < 3; pass++) {
      let hit = null,
        depth = Infinity;
      for (let i = lo; i <= hi; i++)
        for (const w of this.sections[i]) {
          const over = penetration(w, r, sin, cos, halfWidth, halfLength);
          if (over > epsilon && over < depth) {
            hit = w;
            depth = over;
          }
        }
      if (!hit) break;
      onContact?.(hit.nx,hit.nz,hit);
      r.x -= hit.nx * depth;
      r.z -= hit.nz * depth;
      const travel = r.heading + r.rearSlip;
      approach = Math.max(
        approach,
        Math.sign(r.speed) * (hit.nx * Math.sin(travel) - hit.nz * Math.cos(travel)),
      );
      contact = true;
    }
    if (contact) {
      r.road = this.course.project(r.x, r.z, r.d);
      r.d = r.road.d;
      r.lane = r.road.lane;
    }
    return Math.min(1, approach);
  }
}
