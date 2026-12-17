import {pavementFootprint} from './bund-junctions.js';

// Intersect the two kerb polylines with the triangles of each connected road.
// All coordinates and height differences are in world metres, including on ramps.
const maxStep = 4;
export const junctionGradeTolerance = 1.55;

function frame(road, s, survey) {
  const p = road.at(s);
  let {tx, tz} = p;
  if (!Number.isFinite(tx + tz)) {
    const a = road.at(Math.max(0, s - 1)), b = road.at(Math.min(road.length, s + 1));
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    tx = (b.x - a.x) / length;
    tz = (b.z - a.z) / length;
  }
  const edges = survey?.width(s) ?? road.roadEdges?.(s) ?? [-road.halfWidth(s), road.halfWidth(s)];
  const scale = p.lateralScale ?? 1;
  const rim = edges.map(u => [p.x - tz * u * scale, p.z + tx * u * scale, p.y ?? 0]);
  return {s, p, tx, tz, rim, radius: Math.max(-edges[0], edges[1]) * scale};
}

function sections(road, center, reach, survey) {
  const rows = [];
  const append = (a, b) => {
    const count = Math.ceil((b - a) / maxStep);
    for (let i = 0; i < count; i++) rows.push(frame(road, a + (b - a) * i / count, survey));
  };
  append(Math.max(0, center - reach), center);
  const end = Math.min(road.length, center + reach);
  append(center, end);
  rows.push(frame(road, end, survey));
  return rows;
}

const orient = (a,b,p) => (b[0]-a[0])*(p[1]-a[1]) - (b[1]-a[1])*(p[0]-a[0]);

// Barycentric coordinates and the separation between the kerb and the sloping
// pavement plane are linear along a segment. Clip both at the same fraction.
function clip(a,b,c,p,q,outerA,outerB) {
  const area = orient(a,b,c);
  if (Math.abs(area) < 1e-7) return null;
  const far = pt => [orient(b,c,pt)/area, orient(c,a,pt)/area];
  const [ap,bp] = far(p), [aq,bq] = far(q);
  const cp = 1-ap-bp, cq = 1-aq-bq;
  const hp = p[2] - (ap*a[2]+bp*b[2]+cp*c[2]);
  const hq = q[2] - (aq*a[2]+bq*b[2]+cq*c[2]);
  // Coincident outside edges still enclose the pavement on the same side.
  if (Math.abs(orient(outerA,outerB,p)) < 1e-7 && Math.abs(orient(outerA,outerB,q)) < 1e-7) return null;
  let from = 0, to = 1;
  for (const [v,w] of [[ap,aq],[bp,bq],[cp,cq],
    [junctionGradeTolerance-hp,junctionGradeTolerance-hq],[junctionGradeTolerance+hp,junctionGradeTolerance+hq]]) {
    if (v < 0 && w < 0) return null;
    if (v < 0) from = Math.max(from, v/(v-w));
    if (w < 0) to = Math.min(to, v/(v-w));
    if (to <= from) return null;
  }
  return [from,to];
}

function intersect(road, node, survey, target, entry, mouths, beds) {
  const a = frame(road,node.s,survey), b = frame(target,entry.s);
  if (Math.abs(a.rim[0][2]-b.rim[0][2]) > junctionGradeTolerance) return null;
  // An almost parallel merge can share a pavement edge for much longer than
  // a perpendicular crossing. Include the offset between the registered axes.
  const sine = Math.abs(a.tx*b.tz-a.tz*b.tx);
  const reach = 12 + (a.radius+b.radius+Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z))/Math.max(.055,sine);
  const host = sections(road,node.s,reach,survey), branch = sections(target,entry.s,reach);
  let first = Infinity, last = -Infinity, targetFrom = Infinity, targetTo = -Infinity;
  const strips = new Set();
  for (let j=1; j<branch.length; j++) {
    const [al,ar] = branch[j-1].rim, [bl,br] = branch[j].rim;
    const xmin=Math.min(al[0],ar[0],bl[0],br[0]), xmax=Math.max(al[0],ar[0],bl[0],br[0]);
    const zmin=Math.min(al[1],ar[1],bl[1],br[1]), zmax=Math.max(al[1],ar[1],bl[1],br[1]);
    for (let i=1; i<host.length; i++) for (let side=0; side<2; side++) {
      const h=host[i-1], k=host[i], p=h.rim[side], q=k.rim[side];
      if (Math.max(p[0],q[0])<xmin || Math.min(p[0],q[0])>xmax ||
          Math.max(p[1],q[1])<zmin || Math.min(p[1],q[1])>zmax) continue;
      for (const cut of [clip(al,ar,br,p,q,ar,br),clip(al,br,bl,p,q,al,bl)]) {
        if (!cut) continue;
        const start=h.s+(k.s-h.s)*cut[0], end=h.s+(k.s-h.s)*cut[1];
        if (end-start<.00001) continue;
        mouths[side].push([start,end]);
        if (survey?.data?.tiles?.length) {
          // Include the sidewalk immediately behind the kerb at this mouth.
          for (let k=Math.max(1,j-2); k<=Math.min(branch.length-1,j+2); k++) strips.add(k);
        }
        first=Math.min(first,start); last=Math.max(last,end);
        targetFrom=Math.min(targetFrom,branch[j-1].s); targetTo=Math.max(targetTo,branch[j].s);
      }
    }
  }
  for (const i of strips) {
    const ring=[];
    for (const [row,side] of [[branch[i-1],0],[branch[i-1],1],[branch[i],1],[branch[i],0]]) {
      const [x,z,y]=row.rim[side], dx=row.p.x-x, dz=row.p.z-z;
      // Keep the face of an existing kerb that coincides with the branch edge.
      const inset=.02/(Math.hypot(dx,dz)||1);
      ring.push([x+dx*inset,y,z+dz*inset]);
    }
    beds.push(pavementFootprint(ring));
  }
  if (last-first>=0 && (node.s-first>25 || last-node.s>25 || entry.s-targetFrom>25 || targetTo-entry.s>25))
    return {first,last,s:node.s,exits:[{...entry,from:targetFrom,to:targetTo}]};
}

const cache = new WeakMap();
export function junctionMouths(network,road,survey) {
  const saved = cache.get(road);
  if (!survey && saved?.network===network && saved.local===network.local) return saved.result;
  const mid = road.length/2, extended = [], mouths = [[],[]], beds = [];
  const nodes = network.exitsAt?.(road.id,mid,mid+1) ?? network.stops?.get(road.id) ?? [];
  for (const node of nodes) for (const entry of node.exits) {
    if (entry.road===road.id) continue;
    const target=network.road?.(entry.road) ?? network.roads?.get(entry.road);
    if (!target) continue;
    const overlap=intersect(road,node,survey,target,entry,mouths,beds);
    if (overlap) extended.push(overlap);
  }
  const intervals=mouths.map(rows=>{
    const merged=[];
    for (const [start,end] of rows.sort((a,b)=>a[0]-b[0])) {
      const prior=merged.at(-1);
      if (prior && start<=prior[1]+.001) prior[1]=Math.max(prior[1],end);
      else merged.push([start,end]);
    }
    return merged;
  });
  const result={intervals,extended,beds};
  if (!survey) cache.set(road,{network,local:network.local,result});
  return result;
}
