import {cruiseJunctions} from './changzhi-junctions.js';
import {centuryJunctions} from './century-junctions.js';
import {bankJunctions} from './fucheng-junctions.js';
import {puchengJunction} from './renmin-junction.js';
import {southJunctions} from './lujiazui-south-junctions.js';

// Resolve the actual stripes against each crossing arm. A crossing can
// extend over two opposing OSM ways or be skewed relative to a lane.
const streets=[...bankJunctions,...southJunctions,...cruiseJunctions,puchengJunction];
const stripes=[...streets,...centuryJunctions].flatMap(j=>j.crossings).map(([a,b,width])=>{
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  return {x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,dx:(b[0]-a[0])/length,dz:(b[1]-a[1])/length,
    half:length/2,depth:width/2};
});
const avenue=stripes.slice(-centuryJunctions.reduce((n,j)=>n+j.crossings.length,0));
// The race course follows three sides of these intersections, bending
// sharply between the two zebra crossings. Project against the local
// part of the curve, with separate roots for entry and exit.
function courseZones(road,zones){
  if(!road.at||!road.roadEdges)return;
  for(const stripe of avenue){
    const {x,z,dx,dz,half,depth}=stripe;
    const cross=p=>(p.x-x)*dz-(p.z-z)*dx;
    const low=x<1000?11034:10581;
    let a=road.at(low);
    for(let s=low;s<low+174;s+=3){
      const b=road.at(s+3),u=cross(a),v=cross(b);
      a=b;
      if(u*v>0||v===0)continue;
      const d=s+3*u/(u-v),p=road.at(d),dot=Math.abs(p.tz*dx-p.tx*dz);
      if(dot<.42||Math.abs((p.x-x)*dx+(p.z-z)*dz)>half+.31)continue;
      const [l,h]=road.roadEdges(d);
      const reach=(depth+Math.max(-l,h)*Math.abs(p.tx*dx+p.tz*dz))/dot;
      zones.push({stripe,from:d-reach,to:d+reach});
    }
  }
  return zones;
}
const cache=new WeakMap(),none=[];
export function crossingZones(road){
  const course=road.id==='bund-lujiazui';
  if(!course&&(!road.local||!road.xy))return none;
  if(cache.has(road))return cache.get(road);
  const zones=[];
  cache.set(road,zones);
  if(course){courseZones(road,zones);return zones;}
  const X=road.xy[0],Z=road.xy[1],r=road.length+32;
  if((X< -285-r||X>1272+r||Z< -1442-r||Z> -660+r)&&
    (X< -492-r||X> -22+r||Z< -3014-r||Z> -2578+r))return zones;
  for(const stripe of stripes){
    const {x,z,dx,dz,depth,half}=stripe;
    if(Math.abs(x-X)>r||Math.abs(z-Z)>r)continue;
    const p=road.project(x,z);
    const dot=p.tz*dx-p.tx*dz;
    if(Math.abs(dot)<(avenue.includes(stripe) ? .42 : .65)||Math.abs(p.y)>1.37)continue;
    const shift=((z-p.z)*dx-(x-p.x)*dz)/dot;
    const d=p.d+shift;
    if(d<-.01||d>road.length+.01)continue;
    const side=(p.x+p.tx*shift-x)*dx+(p.z+p.tz*shift-z)*dz;
    if(Math.abs(side)>half+.31)continue;
    const [l,h]=road.roadEdges(d);
    const skew=Math.abs(p.tx*dx+p.tz*dz);
    const reach=(depth+Math.max(-l,h)*skew)/Math.abs(dot);
    zones.push({stripe,from:d-reach,to:d+reach});
  }
  return zones;
}

// Some traffic models have no legal straight continuation. Their front
// bumper must wait before the zebra even when the crossing street itself
// begins several metres beyond the outermost painted stripe.
export function crossingSetback(road,sign,length,original){
  let result=original;
  for(const {from,to} of crossingZones(road)){
    const edge=sign>0?road.length-from:to;
    if(edge>0&&edge<38)result=Math.max(result,edge+length*.5+.76);
  }
  return result;
}

function onWalk(stripe,walker){
  if(!walker||Math.abs(walker.y)>1.62)return false;
  const {x,z,dx,dz,half,depth}=stripe;
  const u=walker.x-x,v=walker.z-z;
  return Math.abs(u*dx+v*dz)<half+1.41&&Math.abs(v*dx-u*dz)<depth+.74;
}

// A vehicle with its front bumper already in the crossing must not be
// pinned there by a second virtual stop bar. Real body clearance and the
// physical signal ahead still take precedence when it continues.
export function crossingRoom(road,s,sign,length,room,walker){
  const half=length*.5;
  for(const {from,to,stripe} of crossingZones(road)){
    const front=(sign>0?from-s:s-to)-half;
    if(front<0||front>52)continue;
    const tail=front+(to-from)+length;
    if(room<tail+.63||onWalk(stripe,walker))
      room=Math.min(room,Math.max(0,front-.71));
  }
  return room;
}
