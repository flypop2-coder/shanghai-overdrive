import {southMainStop} from './lujiazui-south-junctions.js';
import {onRingCourse} from './century-junctions.js';
import survey from './traffic-stop-survey.json' with {type:'json'};
import {bundFootprint} from './bund-road-survey.js';
import {northBundStreetOwnsLight} from './north-bund-road.js';
import {laneBoundary} from './motor-lanes.js';

const grid=72;
const cell=(x,z)=>x+','+z;
let active, entries=[], byCell=new Map();

export function prepareRouteStopPaint(network){
  if(!network?.roads)return [];
  if(active===network)return entries;
  active=network;entries=[];byCell=new Map();
  const footprint=bundFootprint(network);
  for(const road of network.roads.values()){
    for(const [s,sign] of survey.routes[road.id]??[]){
      if(southMainStop(road.id,s))continue;
      if(onRingCourse(road.data,s+sign*2)||onRingCourse(road.data,s))continue;
      const p=road.at(s),cross=road.carriageway(s);
      if(!cross || footprint?.hasCrossing(p.x,p.z) || northBundStreetOwnsLight(p.x,p.z))continue;
      const bank=sign<0 && !cross.opposing ? road.parallelSection(s) : null;
      const section=bank??cross,opposing=section.opposing;
      if(!(sign<0?opposing:section.forward))continue;
      const taper=bank?undefined:road.lanePattern(s,cross),median=bank?undefined:road.paintedMedian(s);
      const left=laneBoundary(section,sign<0?0:opposing,taper,median,sign>0)+.12;
      const right=laneBoundary(section,sign<0?opposing:opposing+section.forward,taper,median)-.12;
      if(right-left<1.5)continue;
      const mid=(left+right)*.5,a=road.at(s,left),b=road.at(s,right);
      const x=p.x-p.tz*mid,z=p.z+p.tx*mid,dx=p.tx*sign,dz=p.tz*sign;
      if(entries.some(h=>Math.hypot(x-h.x,z-h.z)<.65 && Math.abs(h.y-p.y)<.6 && h.dx*dx+h.dz*dz>.95))continue;
      const bar={x,z,y:p.y+.039,dx,dz,a,b,grade:p.grade*sign,width:right-left};
      entries.push(bar);
      const k=cell(Math.floor(x/grid),Math.floor(z/grid));
      if(!byCell.has(k))byCell.set(k,[]);
      byCell.get(k).push(bar);
    }
  }
  return entries;
}

// The source way and the smoother race pavement can occupy the same lane.
// Draw only the part of a native stripe outside the registered route stripe;
// an adjacent surface street keeps its painted bar through a split or portal.
export function drawNativeStop(paint,at,left,right,sign,rise,half,color){
  let runs=[[left,right]];
  const [x,y,z]=at(0,rise,0),u=at(1,rise,0),v=at(0,rise,sign);
  const ux=u[0]-x,uz=u[2]-z,vx=v[0]-x,vz=v[2]-z,middle=(left+right)*.5;
  const mx=x+ux*middle,mz=z+uz*middle,ix=Math.floor(mx/grid),iz=Math.floor(mz/grid);
  for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++){
    for(const bar of byCell.get(cell(i,j))??[]){
      if(Math.abs(y-bar.y)>.9 || vx*bar.dx+vz*bar.dz<.96 ||
        Math.abs((mx-bar.x)*bar.dx+(mz-bar.z)*bar.dz)>1.05)continue;
      const a=(bar.a.x-x)*ux+(bar.a.z-z)*uz,b=(bar.b.x-x)*ux+(bar.b.z-z)*uz;
      const lo=Math.min(a,b)-.05,hi=Math.max(a,b)+.05;
      runs=runs.flatMap(([l,r])=>hi<=l || lo>=r ? [[l,r]] : [[l,Math.min(lo,r)],[Math.max(hi,l),r]]);
    }
  }
  for(const [l,r] of runs)if(r-l>.12)
    paint.quad(at(l,rise,-half),at(r,rise,-half),at(r,rise,half),at(l,rise,half),color);
}

export function drawRouteStop(paint,bar,color){
  const {a,b,y,dx,dz,grade}=bar;
  const point=(p,d)=>[p.x+dx*d,y+grade*d,p.z+dz*d];
  paint.quad(point(a,-.21),point(b,-.21),point(b,.21),point(a,.21),color);
}
