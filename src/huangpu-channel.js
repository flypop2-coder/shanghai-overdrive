import survey from './huangpu-channel.json' with {type:'json'};
import { waterTest } from './flight.js';

const {size,axis} = survey;
const tileKey = (x,z) => Math.floor(x/size)+'_'+Math.floor(z/size);

function unpack(values,x=0,z=0) {
  const points=[];
  x*=10;
  z*=10;
  for(let i=0;i<values.length;i+=2){
    x+=values[i];
    z+=values[i+1];
    points.push([x/10,z/10]);
  }
  return points;
}

// Flow follows the digitised centreline downstream. Interpolate tangents across
// a bend instead of changing orientation at the nearest segment's endpoint.
const segments=[];
let station=0;
for(let i=1;i<axis.length;i++){
  const [x,z]=axis[i-1], [ex,ez]=axis[i];
  const length=Math.hypot(ex-x,ez-z);
  if(length<.01) continue;
  segments.push({x,z,ex,ez,tx:(ex-x)/length,tz:(ez-z)/length,length,station});
  station+=length;
}
const tangents=axis.map((_,i)=>{
  const a=segments[Math.max(0,i-1)], b=segments[Math.min(i,segments.length-1)];
  const len=Math.hypot(a.tx+b.tx,a.tz+b.tz);
  return [(a.tx+b.tx)/len,(a.tz+b.tz)/len];
});
const tiles=new Map();
for(const [key,shapes] of Object.entries(survey.tiles)){
  const [x,z]=key.split('_').map(v=>Number(v)*size);
  const areas=shapes.map(rings=>{
    const [outer,...holes]=rings.map(values=>unpack(values,x,z));
    return [outer,holes];
  });
  const nearby=[];
  // 1.6 km spans both banks of the widest surveyed reach at Wusongkou.
  for(let i=0;i<segments.length;i++){
    const s=segments[i];
    if(Math.max(s.x,s.ex)>=x-1600 && Math.min(s.x,s.ex)<=x+size+1600 &&
       Math.max(s.z,s.ez)>=z-1600 && Math.min(s.z,s.ez)<=z+size+1600) nearby.push(i);
  }
  tiles.set(key,{contains:waterTest(areas),rings:areas.flatMap(([o,h])=>[o,...h]),nearby});
}

export function huangpuChannel(x,z) {
  const tile=tiles.get(tileKey(x,z));
  if(!tile?.contains(x,z)) return null;
  let best=Infinity, index=0, along=0;
  for(const i of tile.nearby){
    const s=segments[i], dx=x-s.x, dz=z-s.z;
    const d=Math.max(0,Math.min(s.length,dx*s.tx+dz*s.tz));
    const distance=(dx-d*s.tx)**2+(dz-d*s.tz)**2;
    if(distance<best){best=distance;index=i;along=d;}
  }
  if(!Number.isFinite(best)) return null;
  const s=segments[index], a=tangents[index], b=tangents[index+1];
  const t=along/s.length, vx=a[0]+t*(b[0]-a[0]), vz=a[1]+t*(b[1]-a[1]);
  const length=Math.hypot(vx,vz);
  return {downstreamX:vx/length,downstreamZ:vz/length,station:s.station+along};
}

// For vertices ALREADY known to belong to a water mesh. Its simplification can
// move a bank vertex just outside the registered outline. The weight reaches
// zero at 2 m. Use huangpuChannel for strict wet/dry queries on land.
export function huangpuWaterWeight(x,z) {
  const tile=tiles.get(tileKey(x,z));
  if(!tile) return 0;
  if(tile.contains(x,z)) return 1;
  let closest=4;
  for(const ring of tile.rings){
    let [ax,az]=ring.at(-1);
    for(const [bx,bz] of ring){
      if(x>=Math.min(ax,bx)-2 && x<=Math.max(ax,bx)+2 && z>=Math.min(az,bz)-2 && z<=Math.max(az,bz)+2){
        const vx=bx-ax,vz=bz-az,dx=x-ax,dz=z-az;
        const t=Math.max(0,Math.min(1,(vx*dx+vz*dz)/(vx*vx+vz*vz||1)));
        closest=Math.min(closest,(dx-vx*t)**2+(dz-vz*t)**2);
      }
      ax=bx;
      az=bz;
    }
  }
  const fraction=Math.max(0,Math.min(1,(Math.sqrt(closest)-.65)/1.35));
  return 1-fraction*fraction*(3-2*fraction);
}

// Three interior scan sections avoid sampling a bank vertex, island or the
// centroid of a concave bend. Treat a fused confluence per triangle for shading.
export function huangpuWaterPolygon(outer,holes=[]) {
  if(outer.length<3) return false;
  let top=Infinity,bottom=-Infinity;
  for(const [,z] of outer){top=Math.min(top,z);bottom=Math.max(bottom,z);}
  let tidal=0,total=0;
  for(const t of [.23,.5,.77]){
    const z=top+(bottom-top)*t, crossings=[];
    for(const ring of [outer,...holes]){
      let a=ring.at(-1);
      for(const b of ring){
        if((a[1]>z)!==(b[1]>z)) crossings.push(a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]));
        a=b;
      }
    }
    crossings.sort((a,b)=>a-b);
    for(let i=1;i<crossings.length;i+=2){
      const left=crossings[i-1],width=crossings[i]-left;
      for(const q of [.17,.50,.83]){
        tidal+=width*huangpuWaterWeight(left+q*width,z);
        total+=width;
      }
    }
  }
  return total>0 && tidal>total/2;
}

// Physical coastline only, in world metres. No edges between render tiles.
export const huangpuBanks=survey.banksXZ.map(line=>unpack(line));

const confluenceTiles=new Map();
for(const [rawLine,...rawBanks] of survey.confluences){
  const line=unpack(rawLine), [outer,...holes]=rawBanks.map(raw=>unpack(raw));
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const [x,z] of outer){
    left=Math.min(left,x);right=Math.max(right,x);
    top=Math.min(top,z);bottom=Math.max(bottom,z);
  }
  const mouth={line,contains:waterTest([[outer,holes]])};
  for(let i=Math.floor(left/size);i<=Math.floor(right/size);i++){
    for(let j=Math.floor(top/size);j<=Math.floor(bottom/size);j++){
      const key=i+'_'+j;
      if(!confluenceTiles.has(key)) confluenceTiles.set(key,[]);
      confluenceTiles.get(key).push(mouth);
    }
  }
}

// For known, already-triangulated water. A continuous tidal apron extends
// through real water-to-water joins, including the Suzhou Creek mouth.
// The 320 m transition is a local rendering model, not a tidal gauge reading.
export function huangpuTideWeight(x,z) {
  let weight=huangpuWaterWeight(x,z);
  if(weight===1) return 1;
  const mouths=confluenceTiles.get(tileKey(x,z));
  if(!mouths) return weight;
  for(const {line,contains} of mouths){
    if(!contains(x,z)) continue;
    let distance2=320**2;
    for(let i=1;i<line.length;i++){
      const [ax,az]=line[i-1], [bx,bz]=line[i];
      const dx=bx-ax,dz=bz-az;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
      distance2=Math.min(distance2,(x-ax-dx*t)**2+(z-az-dz*t)**2);
    }
    const d=Math.max(0,(Math.sqrt(distance2)-2)/318);
    weight=Math.max(weight,1-d*d*(3-2*d));
  }
  return weight;
}
