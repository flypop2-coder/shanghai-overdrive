// Build from the vehicle simulator's own legal lane centres and widths.
// The pattern is statistical. It is not a survey of individual tyre marks.
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {pavementExtent} from '../src/avenue-wear.js';
import {loadNetwork} from './audit_local_street_network.mjs';

const assets=fileURLToPath(new URL('../dist/assets/',import.meta.url));
const {main,graph}=loadNetwork(assets);
main.local=graph;
const [x0,z0,span]=pavementExtent;
const n=4096,scale=n/span;
const pixels=Buffer.alloc(n*n).fill(128),quality=new Uint8Array(n*n);
const inside=(x,z,margin=34)=>x>x0-margin&&z>z0-margin&&x<x0+span+margin&&z<z0+span+margin;
function sample(road,s){
  const p=road.at(s);
  if(!inside(p.x,p.z)||p.y< -1.6||p.y>2.28)return;
  const [l,r]=road.roadEdges(s);
  const c=road.carriageway?.(s)??road.cross;
  if(!c||r-l<2.6||r-l>44)return;
  const lanes=[];
  for(const reverse of [false,true]){
    const count=(reverse?c.opposing:c.forward)??0;
    for(let j=0;j<count;j++){
      const offset=road.trafficLane?.(s,reverse,j);
      if(Number.isFinite(offset)&&offset>l+.7&&offset<r-.7)lanes.push(offset);
    }
  }
  return lanes.length?{x:p.x,z:p.z,l,r,lanes,s}:null;
}
const clamp=x=>Math.max(0,Math.min(1,x));
const lerp=(a,b,t)=>a+(b-a)*t;
function envelope(x){
  if(Math.abs(x)>1)return 0;
  const u=1-x*x;
  return u*u;
}
function raster(a,b,length,seed,priority){
  const dx=b.x-a.x,dz=b.z-a.z;
  const w=Math.max(-a.l,-b.l,a.r,b.r)+.4;
  const len=Math.hypot(dx,dz),tx=dx/len,tz=dz/len;
  if(!(len>.001))return;
  const left=Math.max(0,Math.floor((Math.min(a.x,b.x)-x0-w)*scale));
  const top=Math.max(0,Math.floor((Math.min(a.z,b.z)-z0-w)*scale));
  const right=Math.min(n-1,Math.ceil((Math.max(a.x,b.x)-x0+w)*scale));
  const bottom=Math.min(n-1,Math.ceil((Math.max(a.z,b.z)-z0+w)*scale));
  const count=Math.min(a.lanes.length,b.lanes.length);
  for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
    const where=i+j*n;
    if(quality[where]>priority+49)continue;
    const x=x0+(i+.5)/scale-a.x,z=z0+(j+.5)/scale-a.z;
    const u=x*tx+z*tz;
    if(u< -2.5||u>len+2.5)continue;
    const t=clamp(u/len),d=z*tx-x*tz;
    const edge=Math.min(d-lerp(a.l,b.l,t),lerp(a.r,b.r,t)-d);
    if(edge<0)continue;
    const score=priority+Math.round(31*clamp(Math.min(u+2.5,len+2.5-u)/2.5)+18*clamp(edge*.52));
    if(score<quality[where])continue;
    quality[where]=score;
    const s=lerp(a.s,b.s,t);
    const blend=clamp(Math.min(s,length-s)/9);
    const shoulder=.81+.12*Math.sin(.71*s)+.07*Math.sin(2.45*s+seed);
    let wear=shoulder*(-.228*envelope(edge*.88)+.081*envelope((edge-.63)*2.23));
    let valley=0,polish=0;
    for(let k=0;k<count;k++){
      const phase=seed+1.68*k;
      const shift=.061*Math.sin(s*.132+phase)+.077*Math.sin(.039*s+phase);
      const half=.798+.027*Math.sin(.187*s+phase);
      const dist=Math.abs(d-lerp(a.lanes[k],b.lanes[k],t)-shift);
      const frequency=.71+.18*Math.cos(s*.119+phase)+.11*Math.cos(.395*s+phase);
      polish=Math.max(polish,envelope((dist-half)/.638)*frequency);
      valley=Math.max(valley,envelope(dist/.714)*.71+.29*envelope((dist-1.43)/.44));
    }
    wear+=.051*valley-.208*polish;
    const sheet=.017*Math.sin(seed*.73+.012*s)+.012*Math.sin(.19*s+seed);
    pixels[where]=Math.round(128+255*blend*(wear+sheet));
  }
}
let total=0,streets=0;
function run(road,from,to,priority,seed){
  let a;
  const start=Math.max(0,from),end=Math.min(to,road.length);
  const steps=Math.ceil((end-start)/2.45);
  for(let j=0;j<=steps;j++){
    const b=sample(road,lerp(start,end,j/steps));
    if(a&&b){raster(a,b,road.length,seed,priority);total++;}
    a=b;
  }
  streets++;
}
for(let i=0;i<graph.data.edges.length;i++){
  const xy=graph.coordinates(i);
  let inFrame=false;
  for(let j=0;j<xy.length;j+=2)if(inside(xy[j],xy[j+1])){inFrame=true;break;}
  if(!inFrame)continue;
  const road=graph.road('local-'+i);
  run(road,0,road.length,road.width>8?88:35,i*.73);
}
for(const {road,start,end}of main.nearby(x0+span*.5,z0+span*.5,span*.84))
  run(road,start,end,155,road.length*.273);
for(const size of [4096,2048]){
  let body=pixels;
  if(size<n){
    body=Buffer.alloc(size*size);
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const k=2*i+2*j*n;
      body[i+j*size]=Math.round((pixels[k]+pixels[k+1]+pixels[k+n]+pixels[k+n+1])*.25);
    }
  }
  const compressed=gzipSync(body,{level:9});
  writeFileSync(assets+'shanghai/avenue-wear-'+size+'.bin.gz',compressed);
  console.log(streets,total,size,compressed.length);
}
