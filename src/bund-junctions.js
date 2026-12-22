import {atStreetGrade} from './street-elevation.js';
import {finishWork} from './map-work.js';
import {bridgeheadHeight} from './suzhou-bridgehead.js';

// A single road bed for each surveyed side-street crossing. The full polygon
// is removed from coarser junction and sidewalk tiles before they are streamed.
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const length = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

function gradeAt(road, s, u, p) {
  const [l, r] = road.roadEdges(s),
    paired = road.parallelSection(s);
  const outside = Math.max(
    0,
    Math.min(l, paired?.left ?? l) - u,
    u - Math.max(r, paired?.right ?? r),
  );
  const t = Math.min(1, outside / 16);
  return road.height(s) + (atStreetGrade(p.x,p.z) - road.height(s)) * t * t * (3 - 2 * t);
}

export function crossingBed(network, road, crossing) {
  const corners = crossing.corners.map(([s, u]) => {
    const p = road.at(s, u);
    const y=crossing.id==='south-suzhou-west-south' ? bridgeheadHeight(p.x,p.z) : gradeAt(road,s,u,p);
    return [p.x, crossing.axis === 'across' ? p.y : y, p.z];
  });
  const [a, b, c, d] = corners;
  const inner = lerp(a, b, 0.5),
    outer = lerp(d, c, 0.5);
  const station = crossing.corners.reduce((sum, p) => sum + p[0] / 4, 0);
  // Where a driveable branch reaches the crossing, its surveyed grade governs
  // the mouth. Both tyres and the paint then meet the connecting carriageway.
  for (const node of network.stops?.get(road.id) ?? []) {
    if (Math.abs(node.s - station) > 25) continue;
    for (const exit of node.exits) {
      const branch = network.roads.get(exit.road);
      if (!branch || branch === road) continue;
      for (const edge of [inner, outer]) {
        const hit = branch.project(edge[0], edge[2], exit.s);
        const [l, r] = branch.roadEdges(hit.d);
        const along = (edge[0] - hit.x) * hit.tx + (edge[2] - hit.z) * hit.tz;
        if (
          hit.lane >= l - 1 &&
          hit.lane <= r + 1 &&
          Math.abs(along) < 1.5 &&
          Math.abs(hit.y - road.height(station)) < 0.5
        )
          edge[1] = Math.max(edge[1], hit.y);
      }
    }
  }
  const dx = outer[0] - inner[0],
    dz = outer[2] - inner[2],
    run = dx * dx + dz * dz;
  function height(x, z) {
    return (
      inner[1] +
      ((outer[1] - inner[1]) * ((x - inner[0]) * dx + (z - inner[2]) * dz)) /
        run
    );
  }
  // Narrow shoulders on the travel axis keep the paint away from the cut seam.
  const margin = 0.3 / Math.max(1, (length(a, b) + length(c, d)) / 2);
  const apron = 0.6 / Math.max(1, Math.sqrt(run));
  const ring = [
    [-margin, -apron],
    [1 + margin, -apron],
    [1 + margin, 1 + apron],
    [-margin, 1 + apron],
  ].map(([u, v]) => {
    const p = lerp(lerp(a, b, u), lerp(d, c, u), v);
    p[1] = height(p[0], p[2]);
    return p;
  });
  const bed = {
    ...pavementFootprint(ring),
    id: crossing.id,
    road: road.id,
    height,
    links: [],
  };
  if (crossing.axis === 'side-street') {
    const side = Math.sign(crossing.corners[0][1]);
    const sample = (s, u, y) => {
      const p = road.at(s, u);
      return [p.x, y, p.z];
    };
    const makeLink = (from, to, round = false) => {
      let previous = from;
      for (let k = 1; k <= 4; k++) {
        const f = k / 4;
        const next = from.map((p, i) => {
          const q = to[i],
            a = road.project(p[0], p[2], station),
            b = road.project(q[0], q[2], station);
          // Curve the kerb into the intersection and meet the old straight at its
          // measured station, without a square bite on either side of the bars.
          const t = round ? f * f : f * f * (3 - 2 * f);
          return k === 4
            ? q
            : sample(
                a.d + (b.d - a.d) * t,
                a.lane + (b.lane - a.lane) * f,
                p[1] + (q[1] - p[1]) * f,
              );
        });
        bed.links.push(pavementFootprint([previous[0], previous[1], next[1], next[0]]));
        previous = next;
      }
    };
    const innerJoin = [ring[0], ring[1]].map((p, i) => {
      const hit = road.project(p[0], p[2], station);
      const s = hit.d + (i ? 1 : -1) * 1.8;
      const u = road.roadEdges(s)[side < 0 ? 0 : 1] - 0.15 * side;
      return sample(s, u, road.height(s));
    });
    makeLink([ring[0], ring[1]], innerJoin, true);
    const seam = yananSeams[crossing.id];
    const outlet = outlets[crossing.id];
    if (seam) makeLink([ring[3], ring[2]], seam.map(([x,z])=>[x,atStreetGrade(x,z)-.004,z]));
    else if (outlet) {
      const [u, s0, s1] = outlet;
      makeLink(
        [ring[3], ring[2]],
        [s0, s1].map((s) => {
          const p=road.at(s,u);
          const y=crossing.id==='south-suzhou-west-south' ? bridgeheadHeight(p.x,p.z) : gradeAt(road,s,u,p);
          return sample(s,u,y);
        }),
      );
    }
  }
  return bed;
}

// Existing side-street edges, sampled across their asphalt some nine metres
// beyond the outermost stripe. The park pedestrian entrance ends at the path.
const outlets = {
  'south-suzhou-west-south': [22.9, 203.3, 209.9],
  'beijing-west': [25.5, 380.9, 388.9],
  'dianchi-west': [26.1, -1.3, 5.3],
  'jiujiang-west': [24.4, 163.8, 169.6],
  'hankou-west': [24.3, 265.5, 271.4],
  'fuzhou-west': [25.1, 412.1, 418],
  'yuanfang-west': [24, 486.1, 491.7],
  'guangdong-west': [24.7, 560.4, 563.8],
};

// The divided Yan’an approaches have different grades. These two seams
// were sampled on the existing triangle surfaces ten metres west of each bar.
const yananSeams = {
  'yanan-west-north': [
    [-848.69, -1021.51],
    [-844.99, -1011.42],
  ],
  'yanan-west-south': [
    [-839.92, -1002.31],
    [-836.99, -991.05],
  ],
};

export function pavementFootprint(ring) {
  const mx = ring.reduce((sum, p) => sum + p[0] / ring.length, 0),
    mz = ring.reduce((sum, p) => sum + p[2] / ring.length, 0);
  const planes = ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length],
      nx = p[2] - q[2],
      nz = q[0] - p[0];
    const sign = Math.sign(nx * (mx - p[0]) + nz * (mz - p[2]));
    return [sign * nx, sign * nz, -sign * (nx * p[0] + nz * p[2])];
  });
  return {
    ring,
    planes,
    x0: Math.min(...ring.map((p) => p[0])),
    x1: Math.max(...ring.map((p) => p[0])),
    z0: Math.min(...ring.map((p) => p[2])),
    z1: Math.max(...ring.map((p) => p[2])),
    y0: Math.min(...ring.map((p) => p[1])) - 0.6,
    y1: Math.max(...ring.map((p) => p[1])) + 0.65,
  };
}

// Subtract a convex opening without deleting triangles that extend past its
// boundary. New cut vertices interpolate both colours and original paving UVs.
function subtract(vertices, planes) {
  const outside = [];
  let inside = vertices;
  for (const [nx, nz, c] of planes) {
    if (inside.length < 3) break;
    const keep = [],
      rest = [];
    for (let i = 0; i < inside.length; i++) {
      const a = inside[i],
        b = inside[(i + 1) % inside.length];
      const da = nx * a[0] + nz * a[2] + c,
        db = nx * b[0] + nz * b[2] + c;
      // A vertex on the cut must belong to both half-polygons. Adjacent
      // kerb sections share the same plane; dropping that vertex would
      // remove triangles from the pavement outside the next section.
      const eps = 1e-8;
      if (da >= -eps) keep.push(a);
      if (da <= eps) rest.push(a);
      if ((da < -eps && db > eps) || (db < -eps && da > eps)) {
        const p = lerp(a, b, da / (da - db));
        keep.push(p);
        rest.push(p);
      }
    }
    if (rest.length >= 3) outside.push(rest);
    inside = keep;
  }
  return outside;
}

// Subtract the same convex beds from the directed kerb contacts. Keep the
// station and lane coordinates when a bed cuts through the middle of a stone.
export function exposedKerb(a,b,plan,beds) {
  if (!beds?.length) return [[a,b]];
  const spans=[];
  const xmin=Math.min(a[0],b[0]), xmax=Math.max(a[0],b[0]);
  const zmin=Math.min(a[1],b[1]), zmax=Math.max(a[1],b[1]);
  let ya,yb;
  for (const bed of beds) {
    if (xmin>bed.x1 || xmax<bed.x0 || zmin>bed.z1 || zmax<bed.z0) continue;
    ya ??= plan.ground(a); yb ??= plan.ground(b);
    if (Math.min(ya,yb)>bed.y1 || Math.max(ya,yb)<bed.y0) continue;
    let lo=0, hi=1;
    for (const [nx,nz,c] of bed.planes) {
      const p=nx*a[0]+nz*a[1]+c, q=nx*b[0]+nz*b[1]+c;
      if (p<0 && q<0) {hi=0;break;}
      if (p<0) lo=Math.max(lo,p/(p-q));
      if (q<0) hi=Math.min(hi,p/(p-q));
    }
    if (hi>lo) spans.push([lo,hi]);
  }
  if (!spans.length) return [[a,b]];
  let end=0;
  const parts=[];
  for (const [lo,hi] of spans.sort((u,v)=>u[0]-v[0])) {
    if (lo>end) parts.push([lerp(a,b,end),lerp(a,b,lo)]);
    end=Math.max(end,hi);
  }
  if (end<1) parts.push([lerp(a,b,end),b]);
  return parts;
}

export function trimCrossingBeds(batch,beds) {
  return finishWork(trimBedSteps(batch,beds));
}

export function* trimBedSteps(batch, beds) {
  if (!beds?.length || !batch.p.length) return batch;
  const { p, c, uv } = batch;
  let xmin = Infinity,
    xmax = -Infinity,
    zmin = Infinity,
    zmax = -Infinity;
  for (let i = 0; i < p.length; i += 3) {
    xmin = Math.min(xmin, p[i]);
    xmax = Math.max(xmax, p[i]);
    zmin = Math.min(zmin, p[i + 2]);
    zmax = Math.max(zmax, p[i + 2]);
  }
  beds = beds.filter(
    (b) => b.x0 <= xmax && b.x1 >= xmin && b.z0 <= zmax && b.z1 >= zmin,
  );
  if (!beds.length) return batch;
  const newP = [],
    newC = [],
    newUV = [];
  let last = 0;
  // Copy unaffected runs without rebuilding their triangles or normals.
  function copy(end) {
    for (let j = last; j < end; j++) {
      newP.push(p[j]);
      newC.push(c[j]);
    }
    for (let j = (last / 3) * 2; j < (end / 3) * 2; j++) newUV.push(uv[j]);
  }
  for (let i = 0; i < p.length; i += 9) {
    if (i%(9*192)===0) yield;
    const x0 = Math.min(p[i], p[i + 3], p[i + 6]),
      x1 = Math.max(p[i], p[i + 3], p[i + 6]);
    const z0 = Math.min(p[i + 2], p[i + 5], p[i + 8]),
      z1 = Math.max(p[i + 2], p[i + 5], p[i + 8]);
    let pieces;
    for (const bed of beds) {
      if (
        x0 > bed.x1 ||
        x1 < bed.x0 ||
        z0 > bed.z1 ||
        z1 < bed.z0 ||
        Math.min(p[i + 1], p[i + 4], p[i + 7]) > bed.y1 ||
        Math.max(p[i + 1], p[i + 4], p[i + 7]) < bed.y0
      )
        continue;
      pieces ??= [
        [0, 3, 6].map((off) => {
          const j = i + off,
            k = (j / 3) * 2;
          return [
            p[j],
            p[j + 1],
            p[j + 2],
            c[j],
            c[j + 1],
            c[j + 2],
            uv[k],
            uv[k + 1],
          ];
        }),
      ];
      pieces = pieces.flatMap((poly) => subtract(poly, bed.planes));
    }
    if (!pieces) continue;
    copy(i);
    last = i + 9;
    for (const poly of pieces)
      for (let k = 1; k + 1 < poly.length; k++)
        for (const v of [poly[0], poly[k], poly[k + 1]]) {
          newP.push(v[0], v[1], v[2]);
          newC.push(v[3], v[4], v[5]);
          newUV.push(v[6], v[7]);
        }
  }
  if (last) {
    copy(p.length);
    batch.p = newP;
    batch.c = newC;
    batch.uv = newUV;
  }
  return batch;
}
