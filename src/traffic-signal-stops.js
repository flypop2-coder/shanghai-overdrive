import {cruiseSignals} from './changzhi-junctions.js';
import {southSignals} from './lujiazui-south-junctions.js';
import {bankSignals} from './fucheng-junctions.js';
import {gardenSignals} from './jinmao-junction.js';
import {huayuanStop} from './huayuan-junction.js';
import {dongtaiStops} from './dongtai-junction.js';
import {localYinchengStop} from './yincheng-junction.js';
import survey from './traffic-stop-survey.json' with {type:'json'};
import {northBundRoad} from './north-bund-road.js';
import {signalAspect,bundMainPlan,ringPlan,pudongPlan} from './traffic-signal-phases.js';
import {centurySignals} from './century-junctions.js';
import {waterfrontProgram} from './traffic-signal-sites.js';

const cache=new WeakMap();
export function signalStops(road){
  if(!road?.id)return [];
  if(cache.has(road))return cache.get(road);
  const stops=dongtaiStops(road),bund=road.bundSurvey;
  if(bund)for(const mark of bund.stops){
    const junction=bund.junctions.find(j=>j.id===mark.junction && j.signals);
    if(!junction)continue;
    const [a,b]=mark.points;
    stops.push({s:(a[0]+b[0])/2,sign:mark.direction,points:mark.points,
      phase:Math.round(junction.s/10)%49,plan:bundMainPlan});
  }
  const eastStart=road.eastDamingStart;
  if(eastStart!=null)for(const [d,width,skew,id] of northBundRoad.crossings){
    for(const sign of [-1,1]){
      const center=northBundRoad.junctions[id][0];
      if(id!==1 && (d>center)!==(sign<0))continue;
      const s=d-sign*(width/2+1.1)-eastStart;
      if(s<0||s>road.length)continue;
      const [l,r]=road.roadEdges(s);
      stops.push({s,sign,phase:id*9,plan:bundMainPlan,points:[[s+skew*l,l],[s+skew*r,r]]});
    }
  }
  const rows=road.id.startsWith('local-')?survey.local[road.id.slice(6)]:survey.routes[road.id];
  for(const [s,sign,phase,scramble] of rows??[]){
    if(bund && s>=bund.range[0] && s<=bund.range[1] || eastStart!=null)continue;
    const p=road.at(s),o=waterfrontProgram(p.x,p.z,p.tx,p.tz);
    stops.push({s,sign,phase:o?.offset??phase,plan:o?.plan??scramble??0});
  }
  const east=huayuanStop(road) ?? localYinchengStop(road);
  if(east&&!stops.some(m=>Math.abs(m.s-east.s)<3))stops.push(east);
  gardenSignals(road,stops);
  southSignals(road,stops);
  bankSignals(road,stops);
  cruiseSignals(road,stops);
  centurySignals(road,stops,ringPlan,pudongPlan);
  stops.sort((a,b)=>a.s-b.s);cache.set(road,stops);return stops;
}
export function stopStation(mark,lane,margin=.8){
  if(!mark.points)return mark.s;
  const [a,b]=mark.points, width=b[1]-a[1];
  if(lane<Math.min(a[1],b[1])-margin || lane>Math.max(a[1],b[1])+margin)return null;
  const f=width?Math.max(0,Math.min(1,(lane-a[1])/width)):0;
  return a[0]+f*(b[0]-a[0]);
}
export function redLightDistance(road,s,sign,lane,time,length,bicycle=false,look=125){
  const stops=signalStops(road);
  let nearest=Infinity;
  for(const mark of stops){
    if(mark.s>s+look+20)break;
    if(mark.sign!==sign || Math.abs(mark.s-s)>look+20)continue;
    const line=stopStation(mark,lane,bicycle?4:.8);
    if(line==null)continue;
    const gap=(line-s)*sign-length*.5;
    // Once the front bumper has cleared the bar, finish crossing on amber.
    if(gap<-.01||gap>look||gap>=nearest)continue;
    if(signalAspect(time,mark.phase,mark.plan)!=='green')nearest=Math.max(0,gap);
  }
  return nearest;
}
