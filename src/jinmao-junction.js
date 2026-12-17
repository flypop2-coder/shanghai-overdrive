// Middle Yincheng × Huayuan Shiqiao below Jin Mao. Fit the four
// crossing paths (OSM 1307696469/70/71 and 1300193604) to the visible
// ends of the bars in the Shanghai 2021, 2024 and 2025 orthophotos.
// X east and Z south. Stop offsets and the 68 s programme are estimates.
export const gardenCrossings=[
  [[309.14,-1203.68],[357.05,-1201.84],6.61],
  [[305.58,-1199.57],[310.08,-1160.61],5.76],
  [[366.8,-1189.77],[364.92,-1158.71],5.96],
  [[322.47,-1147.31],[358.41,-1152.37],5.39],
];
// One connected pavement covers the four internal routing nodes and
// extends just beyond the crossings. The northern roads diverge above it.
export const gardenApron=[
  [302.02,-1199.15],[305.81,-1202.23],[309.02,-1207.52],[310.43,-1213.05],
  [355.44,-1211.17],[357.5,-1204.63],[360.61,-1198.06],[364.72,-1193.33],
  [369.77,-1190.81],[372.02,-1189.93],[370.14,-1158.6],[365.16,-1157.11],
  [360.21,-1151.14],[357.26,-1147.06],[354.33,-1142.44],[321.47,-1139.66],
  [318.22,-1147.4],[314.17,-1153.46],[308.48,-1157.69],[306.37,-1159.64]];
// back is the distance from the incoming way's last routing node. The
// two northern carriageways have separate bars and a shared green phase.
export const gardenArms={
  964451984:{end:[322.9,-1203.7],back:12.2,phase:38,mast:7.59,left:-3.41},
  71316407:{end:[322.9,-1203.7],back:11.27,phase:38,mast:-7.86,right:4.46,left:-4.53},
  964451983:{end:[346.2,-1169.3],back:23.9,phase:38,mast:8.89},
  803292726:{end:[325.7,-1172.3],back:23.74,phase:4,mast:6.68},
  1192341091:{end:[345.3,-1181.4],back:26.64,phase:4,mast:7.05},
};
// The westbound arm is split at Dongtai. Trim the end at this junction
// without changing any paint, signal or stop at the opposite end.
const exits={8793482:15.4,71316424:11.9,40784707:44.1,1192341082:66,803292728:24.1};
const interior=new Set([1192341092,1192417732,1192417733]);
export function gardenPaint(way,length,gaps,stops,crossings){
  const arm=gardenArms[way],exit=exits[way];
  if(!arm&&!exit&&!interior.has(way))return {gaps,stops,crossings};
  const station=arm?Math.round((length-arm.back)*10):undefined;
  const keep=arm?s=>s<length-58:s=>s>=(exit??length);
  const keepRecord=([dm])=>keep(dm/10);
  const cuts=[];
  for(let i=0;i<gaps.length;i+=2){
    if(keep(gaps[i])&&keep(gaps[i+1]))cuts.push(gaps[i],gaps[i+1]);
  }
  const remaining=stops.filter(keepRecord);
  if(arm){
    cuts.push(station/10,length);
    remaining.push([station,1,arm.phase,0]);
  }else cuts.unshift(0,exit??length);
  // The three exit lanes fan out on the graded road, not the former
  // flat four-lane surface. Keep only its separate near-side signal.
  if(way===71316407)cuts.splice(0,cuts.length,0,length);
  return {gaps:cuts,stops:remaining,crossings:crossings.filter(keepRecord),station};
}

// The ends of the four short links all lie within one intersection.
// Spawn at least half a vehicle clear of its crossings, including the
// diagonal fork into the northbound frontage lane.
export function onGardenCrossing({x,z,y},length){
  const reach=length/2;
  return y>-1&&y<1&&x>301-reach&&x<372+reach&&z>-1214-reach&&z<-1141+reach;
}

export function gardenSignals(road,marks){
  if(road.id==='yincheng-south'){
    const {back,phase}=gardenArms[71316407];
    marks.push({s:road.length-back,sign:1,phase,plan:0});
    return;
  }
  if(!road.local)return;
  const way=road.data?.osmWays?.[0],arm=gardenArms[way];
  if(!arm&&!exits[way]&&!interior.has(way))return;
  // Remove both the legacy entry and false heads facing traffic that
  // already passed through the junction. A split way can have other stops.
  for(let i=marks.length-1;i>=0;i--){
    const {x,z}=road.at(marks[i].s);
    if(Math.hypot(x-335,z+1176)<51)marks.splice(i,1);
  }
  if(!arm||road.length<arm.back)return;
  const {x,z}=road.horizontalPoint(road.length);
  if(Math.hypot(x-arm.end[0],z-arm.end[1])<.31)
    marks.push({s:road.length-arm.back,sign:1,phase:arm.phase,plan:0});
}
// Keep the lamp base and its light cone on the same side of each kerb.
const posts=[
  [311,-1215.75,309.76,-1219.88,1,-.16],[334,-1214.25,333.24,-1219.67,1,-.15],
  [350,-1192.5,358.05,-1211.06,-1,.17],[304,-1191.5,301.75,-1200.03,.41,.91],
  [318,-1189.75,306.88,-1206.48,.91,.41],[332,-1188.25,334.43,-1214.62,0,1],
  [359.5,-1184,373.5,-1189.37,-.13,.99],[351.5,-1175.75,363.72,-1197.31,-.89,.45],
  [311,-1169.25,304.21,-1159.85,.11,-.99],[335.25,-1166.5,338.72,-1140.18,0,-1],
  [360.25,-1163.75,365.58,-1155.13,.19,-.98],[321.5,-1161.75,317.16,-1145.69,.83,-.56],
  [353.5,-1154.75,356.21,-1141.29,-.97,.24]];
export function gardenLamp(p){
  if(p.x<300||p.x>370||p.z< -1220||p.z> -1143||p.y>1||p.underDeck)return p;
  const row=posts.find(([x,z])=>x===p.x&&z===p.z);
  if(!row)return p;
  const [,,x,z,ux,uz]=row;
  const length=Math.hypot(ux,uz);
  return {...p,x,z,ux:ux/length,uz:uz/length,y:.08};
}

// Faint broken guides through the box. End them before the pedestrian
// stripes, including the slant of the southern one.
export function gardenGuides(paint,y,tone){
  for(const [a,b,c]of [
    [[340.43,-1153.37],[339.31,-1177.62],[338.03,-1197.34]],
    [[344.24,-1154.02],[342.37,-1177.74],[341.79,-1197.3]],
    [[340.4,-1153.48],[338.2,-1176.27],[313.06,-1178.89]]]){
    const at=(t,u)=>{
      const s=1-t,dx=s*(b[0]-a[0])+t*(c[0]-b[0]),dz=s*(b[1]-a[1])+t*(c[1]-b[1]);
      const v=u/Math.hypot(dx,dz);
      return [s*s*a[0]+2*s*t*b[0]+t*t*c[0]-v*dz,y,s*s*a[1]+2*s*t*b[1]+t*t*c[1]+v*dx];
    };
    for(let i=0;i<15;i++){
      const t=i/15,e=(i+.42)/15;
      paint.quad(at(t,-.067),at(t,.067),at(e,.067),at(e,-.067),tone);
    }
  }
}
