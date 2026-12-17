import {centuryDeck,centuryY} from './century-site.js';
import {deckEdges} from './survey-bridge-piers.js';
import {insideRing} from './acoustic-reflections.js';
import {registeredDeckWay} from './connected-junctions.js';

const widthOf=(width,id)=>id===48876367?9.7:width;
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

function panel(a,b,y) {
  const ring=[a[0],b[0],b[1],a[1]];
  return {ring,y,x0:Math.min(...ring.map(p=>p[0])),x1:Math.max(...ring.map(p=>p[0])),
    z0:Math.min(...ring.map(p=>p[1])),z1:Math.max(...ring.map(p=>p[1]))};
}
function occupied(tiles,p) {
  return tiles.some(r=>p[0]>=r.x0 && p[0]<=r.x1 && p[1]>=r.z0 && p[1]<=r.z1 && insideRing(r.ring,...p));
}

// Width matters at a deck joint: OSM connects a stair centreline to the
// middle of the bridge, sometimes obliquely or part way around a bend.
export function surveyStairJoints(streets) {
  const levels=new Map(),decks=[],openings=[],plans=new Map();
  for(const [kind,line,width,bridge,id] of streets.lines){
    if(kind!=='walk'||!bridge||registeredDeckWay(id,line,bridge))continue;
    const y=streets.heights[id]??6.48;
    for(const p of line)levels.set(p.join(),Math.max(levels.get(p.join())??0,y));
    const edges=deckEdges(line,widthOf(width,id));
    for(let i=1;i<edges.length;i++)decks.push(panel(edges[i-1],edges[i],y));
  }
  // The wide bridge has a shared paved fork, including the skew landing
  // beside the station. Keep stairs horizontal until both edges clear it.
  if(streets.lines.some(r=>r[4]===104439072))
    decks.push({ring:centuryDeck,y:centuryY,x0:82,x1:393,z0:-1630,z1:-1420});
  function landing(down,edges,top,back) {
    if(top===undefined)return 0;
    const nearby=decks.filter(r=>Math.abs(top-r.y)<.12 && r.x1>down[0][0]-28 && r.x0<down[0][0]+28 &&
      r.z1>down[0][1]-28 && r.z0<down[0][1]+28);
    let covered=0, station=0;
    for(let i=1;i<edges.length;i++){
      const a=edges[i-1],b=edges[i],len=Math.hypot(down[i][0]-down[i-1][0],down[i][1]-down[i-1][1]);
      if(len<.001)continue;
      const n=Math.ceil(len/.10);
      for(let j=0;j<=n;j++){
        const distance=station+len*j/n;
        if(distance>covered+.45)break;
        const left=lerp(a[0],b[0],j/n),right=lerp(a[1],b[1],j/n);
        if([.015,.25,.5,.75,.985].some(f=>occupied(nearby,lerp(left,right,f))))covered=distance;
      }
      const cap=Math.min(1,(covered+.34-station)/len);
      if(cap<=0)break;
      // Two mapped stair heads are exactly on an oblique rim. Extend
      // the clipping strip behind the centre node to include both jambs.
      const start=i===1&&back?a.map((p,j)=>lerp(p,b[j],-.68/len)):a;
      openings.push(panel(start,[lerp(a[0],b[0],cap),lerp(a[1],b[1],cap)],top));
      station+=len;
    }
    return covered+.34;
  }
  for(const [kind,line,width,,id] of streets.lines){
    if(kind!=='steps'||!line.some(p=>levels.has(p.join())))continue;
    const edges=deckEdges(line,widthOf(width,id)),flights=[];
    let first=0;
    for(let i=1;i<line.length;i++){
      if(i<line.length-1 && !levels.has(line[i].join()))continue;
      const a=levels.get(line[first].join()),b=levels.get(line[i].join());
      const points=line.slice(first,i+1),strip=edges.slice(first,i+1);
      // The bottom node of this flight connects to the *centre* of
      // Fucheng Road. Leave the crossing and kerb ramp at grade and
      // refit the same number of treads to the pavement-side run.
      if(id===448072321&&first===0){
        const t=7.93/Math.hypot(points[1][0]-points[0][0],points[1][1]-points[0][1]);
        points[0]=lerp(points[0],points[1],t);
        strip[0]=strip[0].map((p,j)=>lerp(p,strip[1][j],t));
      }
      const back=id===188703989||id===553692633;
      const flatStart=landing(points,strip,a,back),flatEnd=landing([...points].reverse(),[...strip].reverse(),b,back);
      flights.push({points,strip,start:a??.11,end:b??.11,flatStart,flatEnd});
      first=i;
    }
    plans.set(id,flights);
  }
  return {levels,plans,openings};
}

// Preserve both pieces of a guardrail around a stair mouth. Clip the posts
// with the rail itself, including openings falling mid-segment.
export function exposedRail(a,b,y,openings) {
  const dx=b[0]-a[0],dz=b[1]-a[1],cuts=[0,1];
  const overlaps=openings.filter(r=>Math.abs(y-r.y)<.12 && r.x0<=Math.max(a[0],b[0]) && r.x1>=Math.min(a[0],b[0]) &&
    r.z0<=Math.max(a[1],b[1]) && r.z1>=Math.min(a[1],b[1]));
  if(!overlaps.length)return [[a,b]];
  for(const {ring} of overlaps)for(let i=0;i<4;i++){
    const p=ring[i],q=ring[(i+1)%4],ex=q[0]-p[0],ez=q[1]-p[1],det=dx*ez-dz*ex;
    if(Math.abs(det)<1e-9)continue;
    const ox=p[0]-a[0],oz=p[1]-a[1],t=(ox*ez-oz*ex)/det,u=(ox*dz-oz*dx)/det;
    if(t>0&&t<1&&u>=-1e-7&&u<=1+1e-7)cuts.push(t);
  }
  cuts.sort((x,z)=>x-z);
  const spans=[];
  for(let i=1;i<cuts.length;i++){
    const lo=cuts[i-1],hi=cuts[i];
    if(hi-lo>1e-6&&!occupied(overlaps,lerp(a,b,(lo+hi)/2)))spans.push([lerp(a,b,lo),lerp(a,b,hi)]);
  }
  return spans;
}

// A graded connector meeting a level landing must be level across the whole
// overlap. Use the actual stair footprint to locate where the incline starts.
export function deckJunctionFraction(start,end,length,y,openings){
  const nearby=openings.filter(r=>Math.abs(r.y-y)<.12 && r.x0<Math.max(start[0][0],start[1][0])+3 &&
    r.x1>Math.min(start[0][0],start[1][0])-3 && r.z0<Math.max(start[0][1],start[1][1])+3 &&
    r.z1>Math.min(start[0][1],start[1][1])-3);
  if(!nearby.length)return 0;
  let covered=-.1;
  for(let d=.02;d<=covered+.35 && d<length;d+=.10){
    const t=d/length,left=lerp(start[0],end[0],t),right=lerp(start[1],end[1],t);
    if([.015,.25,.5,.75,.985].some(f=>occupied(nearby,lerp(left,right,f))))covered=d;
  }
  return covered<0?0:Math.min(.49,(covered+.24)/length);
}
