// Reconstruct the concrete approaches from the same registered driving surfaces
// as the game. The original Shanghai PBF way IDs below bound the two interchanges.
import { readFileSync, writeFileSync } from 'node:fs';
import {loadNetwork} from './audit_local_street_network.mjs';
import { Course } from '../src/course.js';
import { elevatedDeck } from '../src/elevated-road-paint.js';
import { nativeRoadRemainders } from '../src/route-scene.js';
import { districtStreetSection } from '../src/district-road-sections.js';

const json = path => JSON.parse(readFileSync(path, 'utf8'));
const course = new Course(json('dist/assets/track.json'));
const city = json('dist/assets/city.json');
const cuts = nativeRoadRemainders(course);
const [start,end] = course.data.bridgeSurvey.mainBridge;
const approaches = new Set([11946962,39752385,39752628,48686765,48686923,48687098,48687099,48687100,48687101,48687102,48687162,48687163,48687164,49233693,49233706,148734977,148734979,148734989,148734996,148734997,289657150,370127312,439447764,439447766,439447768,439447771,439447777,439447781,439447795,604428829,604428831,742396768,742396769,742396770,742396771,968332505,968332506,968332517,968332518,1195202694,1234244931]);
const runs = [], beds = [], obstacles = new Map();
const centimetres = a => a.map(x => Math.round(x*100));
function register(a,b,index=obstacles) {
  const [x,z,y,half]=a, [xx,zz,yy,halfB]=b;
  const rad=Math.max(half,halfB)+5;
  for(let i=Math.floor((Math.min(x,xx)-rad)/30);i<=Math.floor((Math.max(x,xx)+rad)/30);i++)
    for(let j=Math.floor((Math.min(z,zz)-rad)/30);j<=Math.floor((Math.max(z,zz)+rad)/30);j++){
      const key=i+','+j; if(!index.has(key))index.set(key,[]);
      index.get(key).push([x,z,xx,zz,Math.min(y,yy),Math.max(y,yy),Math.max(half,halfB)]);
    }
}
function add(rows) {
  if(rows.length<2)return;
  const mid=rows.map(([x,z,xx,zz,y])=>[(x+xx)/2,(z+zz)/2,y,Math.hypot(xx-x,zz-z)/2]);
  beds.push(mid);runs.push(rows.map(centimetres));
  for(let i=1;i<mid.length;i++)register(mid[i-1],mid[i]);
}
for(const [lo,hi] of [[3540,start],[end,7520]])for(const bank of [false,true]){
  let rows=[];const stations=new Set([lo,hi]);
  for(let s=lo;s<hi;s+=5)stations.add(s);
  for(const run of course.data.parallelRuns)for(const s of [run[0][0],run.at(-1)[0]])if(s>lo&&s<hi)stations.add(s);
  for(const s of [...stations].sort((a,b)=>a-b)){
    const p=course.at(s);const pair=bank&&course.parallelSection(s);
    if(bank&&!pair){add(rows);rows=[];continue;}
    const [left,right]=pair?[pair.left,pair.right]:course.roadEdges(s);
    const a=course.at(s,left),b=course.at(s,right);rows.push([a.x,a.z,b.x,b.z,p.y]);
  }add(rows);
}
for(const [rank,line,width,layer,style,id] of city.roads){
  if(style!==0||line.length<2)continue;
  if(!approaches.has(id)){
    if(layer===0){const half=(districtStreetSection(id)?.width??width??(5.8+rank*2))/2;
      for(let i=1;i<line.length;i++)register([...line[i-1],.05,half],[...line[i],.05,half]);}
    continue;
  }
  for(const piece of cuts(line,id)){
    const frames=elevatedDeck(id,piece)??[];let rows=[];
    for(const p of frames){const [x,z]=p.p;
      if(p.y<2.8||x< -360||x>1770||z<1180||z>2630){add(rows);rows=[];continue;}
      rows.push([...p.left,...p.right,p.y]);
    }add(rows);
  }
}
function clear(x,z,y,radius,headroom,index=obstacles){
  for(const [ax,az,bx,bz,lo,hi,w] of index.get(Math.floor(x/30)+','+Math.floor(z/30))??[]){
    if(lo>y-headroom || hi<-.2)continue;
    const dx=bx-ax,dz=bz-az,k=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
    if(Math.hypot(ax+k*dx-x,az+k*dz-z)<w+radius)return false;
  }return true;
}
// The race scenery ends at the interchange. The city has additional
// driveable connectors under the same piers, including Longyang Road.
const {graph}=loadNetwork('dist/assets'),streets=new Map();
for(const [i,[start,end]] of graph.data.edges.entries()){
  const [x,z]=graph.data.nodes[start],[xx,zz]=graph.data.nodes[end];
  if(Math.min(x,xx)>18500 || Math.max(x,xx)<-4500 ||
     Math.min(z,zz)>27200 || Math.max(z,zz)<11000)continue;
  const road=graph.road('local-'+i);
  let last;
  for(let s=0;s<road.length+5;s+=5){
    const at=Math.min(s,road.length),[l,r]=road.roadEdges(at);
    const p=road.at(at,(l+r)/2);
    const section=[p.x,p.z,p.y,(r-l)/2];
    if(last && p.y>=0 && p.y<2)register(last,section,streets);
    last=section;
  }
}
const piers=[];
for(const rows of beds){
  let length=0,last=-50;
  for(let i=1;i<rows.length;i++){
    const [x,z,y,half]=rows[i-1], [xx,zz]=rows[i];const len=Math.hypot(xx-x,zz-z);if(len<.25)continue;
    const tx=(xx-x)/len,tz=(zz-z)/len;
    for(let j=0;j<len;j+=3){const s=length+j;if(s-last<32||s<9||y<5.6)continue;
      const height=y+(rows[i][2]-y)*j/len, cx=x+j*tx, cz=z+j*tz;
      for(const offset of [0,-half*.36,half*.36]){
        const bx=cx-tz*offset,bz=cz+tx*offset;
        if(!clear(bx,bz,height,1.95,2.0,streets) || !clear(bx,bz,height,1.95,2.0) || !clear(cx,cz,height,half*.77+1,1.35) || piers.some(p=>Math.hypot(p[0]-bx,p[1]-bz)<4))continue;
        piers.push([bx,bz,height,tx,tz,half,offset]);last=s;break;
      }
    }length+=len;
  }
}
writeFileSync('src/nanpu-approaches.json',JSON.stringify({runs,piers:piers.map(a=>a.map(v=>+v.toFixed(3)))})+'\n');
console.log(runs.length+' deck fragments, '+piers.length+' collision-checked pier locations');
