import {clamp,pose,project,grid} from './network.js';

export function streetSigns(net){
 const marks=[],placed=grid(32);
 const latin=name=>{
  const raw=net.plan.book[name]?.[0]||'';
  return raw.split(' / ')[0].replace(/ ROAD$/,' RD.').replace(/^AVENUE /,'AVE. ');
 };
 function attempt(e,d,side,lines,station){
  if(e.bridge||e.len<7)return false;
  const a=pose(e,d,side,e.w/2+1.43);
  if(net.wet(a.x,a.z)||net.atEntrance(a.x,a.z)||net.support(a.x,a.z)>-1.35||
    placed.at(a.x,a.z).some(b=>Math.hypot(a.x-b.x,a.z-b.z)<8))return false;
  // Use the opposite corner when an enamel pole would stand at
  // the exact public entrance or viewpoint, including angled façades.
  if(!lines&&net.foochow&&[...net.foochow.places,...net.foochow.views].some(({stroll})=>
   Math.hypot(a.x-stroll.x,a.z-stroll.z)<2.92))return false;
  const french=net.district(a.x,a.z)===1;
  const plate={...a,name:e.name,french,latin:latin(e.name),lines,station};
  marks.push(plate);placed.add(plate,a.x,a.z,a.x,a.z,10);
  return true;
 }
 // The station record denotes a junction, the platform sign stands on
 // the approach pavement, never in the middle of the junction.
 for(const o of net.tram.stations){
  const {x,z}=o.platform;
  const near=[...net.streets.near(x,z,42)].filter(e=>e.lines.some(l=>o.lines.includes(l)))
   .map(e=>project(e,x,z)).filter(a=>a.dist<=38).sort((a,b)=>a.dist-b.dist||b.e.len-a.e.len);
  site:for(const {e,d} of near)for(const side of [1,-1])for(const back of [9,15,21,28,34]){
   const t=clamp(d-side*back,3,e.len-3);
   if(attempt(e,t,side,o.lines,o))break site;
  }
 }
 const last=new Map();
 for(const n of net.nodes.values()){
  if(n.arms.length<3||net.district(n.x,n.z)<0)continue;
  for(const {e,sign} of n.arms){
   if(e.w<9||e.len<25||!latin(e.name)||!n.arms.some(a=>a.e!==e&&a.e.w>=9&&a.e.name!==e.name))continue;
   const earlier=last.get(e.name)||[];
   if(earlier.some(a=>Math.hypot(a.x-n.x,a.z-n.z)<340))continue;
   const d=sign>0?13:e.len-13;
   if(!attempt(e,d,sign)&&!attempt(e,d,-sign))continue;
   earlier.push(n);last.set(e.name,earlier);
  }
 }
 return marks;
}
