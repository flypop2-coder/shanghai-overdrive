import {bundRoadSurveys} from './bund-road-survey.js';
import {northBundRoad,eastDamingPoint} from './north-bund-road.js';
import {bundMainPlan,bundCrossPlan} from './traffic-signal-phases.js';
import {prepareRouteStopPaint} from './route-stop-paint.js';

let lastNetwork;
let sites=[];
export function prepareSignalSites(network){
  if(!network?.roads || network===lastNetwork)return;
  lastNetwork=network;
  prepareRouteStopPaint(network);
  sites=[];
  for(const [id,survey] of bundRoadSurveys){
    const road=network.roads.get(id);
    if(!road)continue;
    for(const j of survey.junctions)if(j.signals){
      const p=road.at(j.s);
      sites.push({...p,radius:j.name.includes('延安')?54:34,offset:Math.round(j.s/10)%49});
    }
  }
  northBundRoad.junctions.forEach(([s],i)=>{
    sites.push({...eastDamingPoint(s),radius:36,offset:i*9});
  });
}
export function waterfrontProgram(x,z,dx,dz){
  if(x<-1350 || x>1600 || z>900 || z< -3300)return null;
  let nearest=null,best=Infinity;
  for(const p of sites){
    const d=(p.x-x)**2+(p.z-z)**2;
    if(d<p.radius*p.radius && d<best){nearest=p;best=d;}
  }
  return nearest && {offset:nearest.offset,
    plan:Math.abs(dx*nearest.tx+dz*nearest.tz)>.70 ? bundMainPlan : bundCrossPlan};
}
