import {boxRoute} from './box-route.js';
import { ShapeUtils, Vector2 } from 'three';
import { Batch, WHITE } from './city-geometry.js';
import { pavementFootprint, trimCrossingBeds } from './bund-junctions.js';

const cache = new WeakMap();
const datum = -.43;

export function portalStations(road) {
  const stations=(road.sections ?? []).filter((row,i,rows) =>
    row[1] === 'tunnel' || rows[i-1]?.[1] === 'tunnel').map(row => row[0]);
  for (const pass of road.data.underpasses ?? []) stations.push(...pass.covered);
  return stations;
}

function footprint(points) {
  return pavementFootprint(points.map(([x,z]) => [x,0,z]));
}

// Geometry is registered once per complete road. Neighbouring tiles receive
// the same cut at their shared boundary even when loaded in a different order.
export function portalOpenings(road) {
  if (cache.has(road)) return cache.get(road);
  const cuts = [];
  const surveyed = road.data.portalSurface?.holes;
  if(road.data.xinjian || boxRoute(road) && road.data.underpasses?.length){
    // Every ground layer must stop at the same rim, including the land-use
    // overlay above the regional terrain and markings on former flat stubs.
    const pass=road.data.underpasses[0],[a,b]=pass.covered;
    const edge=s=>road.roadEdges(s).map(u=>{
      const p=road.at(s,boxRoute(road)?u+Math.sign(u)*.235:u);
      return [p.x,p.z];
    });
    for(const [start,end] of [[pass.start,a],[b,pass.end]]){
      let old=edge(start);
      for(let s=start;s<end;s+=3){
        const next=edge(Math.min(end,s+3));
        cuts.push(footprint([old[0],next[0],next[1],old[1]]));
        old=next;
      }
    }
  }else if (surveyed) {
    for (const ring of surveyed) {
      const triangles = ShapeUtils.triangulateShape(ring.map(([x,z])=>new Vector2(x,z)), []);
      for (const indices of triangles) cuts.push(footprint(indices.map(i => ring[i])));
    }
  } else {
    const ends = portalStations(road);
    const edge = (s) => {
      const p = road.at(s);
      return road.roadEdges(s).map(off => [p.x-p.tz*off,p.z+p.tx*off]);
    };
    const step = road.step;
    const first = Math.floor(90/step);
    for (let i=first; i+1<road.samples.length; i++) {
      const start=i*step-90, end=Math.min(start+step,road.length);
      if (start>=end) break;
      const y=road.samples[i].y, next=road.samples[i+1].y;
      if (Math.min(y,next)>=datum) continue;
      const stations = [start,end,...ends.filter(s => start<s && s<end)];
      if ((y<datum)!==(next<datum)) {
        const at=start+step*(datum-y)/(next-y);
        if (at>start && at<end) stations.push(at);
      }
      stations.sort((a,b)=>a-b);
      for (let k=1; k<stations.length; k++) {
        const a=stations[k-1], b=stations[k], mid=(a+b)/2;
        if (a===b || road.point(mid).y>=datum) continue;
        const pass=road.inUnderpass(mid);
        const covered=pass ? pass.covered[0]<=mid && mid<pass.covered[1] : road.section(mid,null)[1]==='tunnel';
        if (covered) continue;
        const [l,r]=edge(a), [ll,rr]=edge(b);
        cuts.push(footprint([l,r,rr,ll]));
      }
    }
  }
  cache.set(road,cuts);
  return cuts;
}

export function openCutContains(cuts,x,z){
  return cuts.some(b=>x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1&&
    b.planes.every(([a,c,d])=>a*x+c*z+d>=-1e-6));
}

const rampCache=new WeakMap();
export function rampClearances(road){
  if(road.data?.xinjian || boxRoute(road))return portalOpenings(road);
  if(rampCache.has(road))return rampCache.get(road);
  const cuts=[];
  for(const pass of road.data?.underpasses??[]){
    for(const [start,end] of [[pass.start-12,pass.covered[0]],[pass.covered[1],pass.end+12]]){
      const edge=s=>road.roadEdges(s).map((offset,i)=>{
        const p=road.at(s,offset+(i===1 ? .10 : -.10));
        return [p.x,p.y,p.z];
      });
      let old=edge(start);
      for(let s=start;s<end;s+=6){
        const next=edge(Math.min(end,s+6));
        const cut=pavementFootprint([old[0],next[0],next[1],old[1]]);
        // Preserve grade-separated decks. The surveyed ramp owns its road
        // surface and the clearance immediately above the through lanes.
        cut.y1+=2.6;
        cuts.push(cut);old=next;
      }
    }
  }
  rampCache.set(road,cuts);
  return cuts;
}

export function clearRampOverlays(batches,cuts){
  for(const batch of batches)trimCrossingBeds(batch,cuts);
}

// Split only around an opening. This preserves the satellite UV at every new
// vertex without rasterizing a whole race map into a low-resolution alpha mask.
export function portalTerrain(bounds, extent, cuts, material) {
  const [west,north,east,south]=extent;
  const batch=new Batch();
  const uv=(x,z)=>[(x-west)/(east-west),1-(z-north)/(south-north)];
  function add([l,t,r,b], candidates) {
    const near=candidates.filter(c=>c.x0<r && l<c.x1 && c.z0<b && t<c.z1);
    if (near.length>2 && Math.max(r-l,b-t)>36) {
      if (r-l>b-t) {
        const mid=(l+r)/2;
        add([l,t,mid,b],near);
        add([mid,t,r,b],near);
      } else {
        const mid=(t+b)/2;
        add([l,t,r,mid],near);
        add([l,mid,r,b],near);
      }
      return;
    }
    const cell=near.length ? new Batch() : batch;
    cell.quad([l,0,t],[l,0,b],[r,0,b],[r,0,t],WHITE,[uv(l,t),uv(l,b),uv(r,b),uv(r,t)]);
    if (near.length) {
      trimCrossingBeds(cell,near);
      for (const key of ['p','c','uv']) for (const v of cell[key]) batch[key].push(v);
    }
  }
  add(bounds,cuts);
  return batch.mesh(material);
}
