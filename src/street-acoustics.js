import { Vector3 } from 'three';
import { insideRing, traceReflections } from './acoustic-reflections.js';

// Spatial index shared by racing, pedestrians and the finite acoustic surfaces.
const cellSize = 96;
const reach = 85;
// A race and its surrounding city can be resident together. Echo and edge
// delay heads outlive a change of map, so their facet IDs must do so too.
let nextSurfaceId = 0;
const cell = (v) => Math.floor(v / cellSize);

function heightAboveTunnelFloor(tunnel, x, y, z) {
  const {dx,dz} = tunnel;
  const fraction = ((x-tunnel.x)*dx+(z-tunnel.z)*dz)/(dx*dx+dz*dz||1);
  return y-tunnel.y-Math.min(1,Math.max(0,fraction))*tunnel.dy;
}

export class StreetAcoustics {
  constructor() {
    this.cells = new Map();
    this.visit = 0;
  }

  add(ring, base, top, tunnel = null, material = tunnel ? 'slab' : 'masonry') {
    if (ring.length < 2 || top <= base) return null;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of ring) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
    const surface = { ring, base, top, tunnel, material, id:++nextSurfaceId, active:true,
      x0:minX,z0:minZ,x1:maxX,z1:maxZ, minX: cell(minX), maxX: cell(maxX),
      minZ: cell(minZ), maxZ: cell(maxZ), visit: 0 };
    for (let ix = surface.minX; ix <= surface.maxX; ix++) {
      for (let iz = surface.minZ; iz <= surface.maxZ; iz++) {
        const key = ix + '/' + iz;
        if (!this.cells.has(key)) this.cells.set(key, new Set());
        this.cells.get(key).add(surface);
      }
    }
    return surface;
  }

  // Some site landmarks, including the pit garages, exist only as meshes.
  // Extract substantial upright walls once on mount; no scene raycasts on audio ticks.
  addModel(group) {
    const walls = [], seen = new Set(), vertices = [new Vector3(), new Vector3(), new Vector3()];
    group.updateWorldMatrix(true, true);
    group.traverse(mesh => {
      if (!mesh.isMesh || !mesh.visible) return;
      const name = mesh.material?.name ?? '';
      const material = /玻璃|glass|glaz/i.test(name) ? 'glass' :
        /混凝土|花岗岩|大理石|concrete|granite|marble/i.test(name) ? 'slab' : 'masonry';
      const pos = mesh.geometry.attributes.position, indices = mesh.geometry.index;
      const count = indices ? indices.count : pos.count;
      for (let i = 0; i < count; i += 3) {
        for (let j = 0; j < 3; j++)
          vertices[j].fromBufferAttribute(pos, indices ? indices.getX(i+j) : i+j).applyMatrix4(mesh.matrixWorld);
        for (let j = 0; j < 3; j++) {
          const a = vertices[j], b = vertices[(j+1)%3], c = vertices[(j+2)%3];
          if (Math.abs(a.y-b.y) < 2 || Math.abs(a.x-b.x) > .05 || Math.abs(a.z-b.z) > .05) continue;
          if ((a.x-c.x)**2 + (a.z-c.z)**2 < 9) continue;
          const base = Math.min(a.y, b.y, c.y), top = Math.max(a.y, b.y, c.y);
          const ends = [[a.x, a.z], [c.x, c.z]];
          const names = ends.map(([x,z]) => Math.round(x*10)+','+Math.round(z*10)).sort();
          const key = names.join('/')+'/'+Math.round(base*10)+'/'+Math.round(top*10);
          if (!seen.has(key)) {
            seen.add(key);
            walls.push(this.add(ends, base, top, null, material));
          }
          break;
        }
      }
    });
    return walls;
  }

  remove(surface) {
    if (!surface?.active) return;
    surface.active = false;
    for (let ix = surface.minX; ix <= surface.maxX; ix++) {
      for (let iz = surface.minZ; iz <= surface.maxZ; iz++) {
        const key = ix + '/' + iz, bucket = this.cells.get(key);
        bucket.delete(surface);
        if (!bucket.size) this.cells.delete(key);
      }
    }
  }

  nearby(x, z, radius) {
    return this.inBounds(x-radius,z-radius,x+radius,z+radius);
  }

  *inBounds(x0,z0,x1,z1) {
    const seen = new Set();
    for (let i = cell(x0); i <= cell(x1); i++)
      for (let j = cell(z0); j <= cell(z1); j++)
        for (const wall of this.cells.get(i+'/'+j) ?? []) {
          if (seen.has(wall)) continue;
          seen.add(wall);
          yield wall;
        }
  }

  trace(source, listener) {
    return traceReflections(this,source,listener);
  }

  addTunnels(course, width, surveyedClearance = false) {
    const spans = (course.data.underpasses ?? []).map(u =>
      [u.covered[0], u.covered[1], u.clearance ?? 5.52]);
    course.sections.forEach(([s, kind], i) => {
      if (kind === 'tunnel' && !spans.some(([from,to])=>from<=s && s<to)) spans.push([s, course.sections[i + 1]?.[0] ?? course.length, 5.52]);
    });
    for (const [start, end, clearance] of spans) {
      let a = course.at(start), edges = width(start);
      for (let s = start; s < end; s += 8) {
        const next = Math.min(end, s + 8), b = course.at(next), nextEdges = width(next);
        const offset = (p, lane) => [p.x - p.tz * lane, p.z + p.tx * lane];
        const margin = surveyedClearance ? .31 : 0;
        const ring = [offset(a, edges[0] - margin), offset(b, nextEdges[0] - margin),
          offset(b, nextEdges[1] + margin), offset(a, edges[1] + margin)];
        this.add(ring, Math.min(a.y, b.y), Math.max(a.y, b.y) + clearance,
          { x: a.x, z: a.z, y: a.y, dx: b.x-a.x, dz: b.z-a.z, dy: b.y-a.y, clearance });
        a = b; edges = nextEdges;
      }
    }
  }

  insideTunnel(x,y,z) {
    const nearby = this.cells.get(cell(x)+'/'+cell(z));
    if (!nearby) return false;
    for (const wall of nearby) {
      if (!wall.active || !wall.tunnel || x<wall.x0 || x>wall.x1 || z<wall.z0 || z>wall.z1 || y<wall.base || y>wall.top) continue;
      const height = heightAboveTunnelFloor(wall.tunnel,x,y,z);
      if (height>=0 && height<=wall.tunnel.clearance && insideRing(wall.ring,x,z)) return true;
    }
    return false;
  }

  sample(x, y, z, heading) {
    const rx = Math.cos(heading), rz = Math.sin(heading);
    const xSpan = reach * Math.abs(rx), zSpan = reach * Math.abs(rz);
    const result = { left: null, right: null, ceiling: null };
    const visit = ++this.visit;
    for (let ix = cell(x - xSpan); ix <= cell(x + xSpan); ix++) {
      for (let iz = cell(z - zSpan); iz <= cell(z + zSpan); iz++) {
        const bucket = this.cells.get(ix + '/' + iz);
        if (!bucket) continue;
        for (const wall of bucket) {
          if (wall.visit === visit || y < wall.base || y > wall.top) continue;
          wall.visit = visit;
          const { ring, tunnel } = wall;
          let aboveFloor = 0;
          if (tunnel) {
            aboveFloor = heightAboveTunnelFloor(tunnel,x,y,z);
            if (aboveFloor < 0 || aboveFloor > tunnel.clearance) continue;
          }
          let inside = false;
          for (let i = 0, edges = ring.length === 2 ? 1 : ring.length; i < edges; i++) {
            const a = ring[i], b = ring[(i + 1) % ring.length];
            const dx = b[0]-a[0], dz = b[1]-a[1];
            const ax = a[0]-x, az = a[1]-z;
            if (tunnel) {
              if ((a[1] > z) !== (b[1] > z) && ax - az * dx / dz > 0) inside = !inside;
              if (i % 2 === 1) continue; // Segment end planes and tunnel portals are open.
            }
            const det = rx * dz - rz * dx;
            if (Math.abs(det) < 1e-7) continue;
            const u = (ax * rz - az * rx) / det;
            if (u < 0 || u > 1) continue;
            const distance = (ax * dz - az * dx) / det;
            const metres = Math.abs(distance), side = distance < 0 ? 'left' : 'right';
            if (metres <= reach && metres < (result[side] ?? Infinity)) result[side] = metres;
          }
          if (inside) result.ceiling = Math.min(result.ceiling ?? Infinity, tunnel.clearance - aboveFloor);
        }
      }
    }
    return result;
  }
}
