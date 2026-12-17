import {frame,circle} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {atStreetGrade} from './street-elevation.js';
import {centuryJunctions,ringMouth} from './century-junctions.js';
import {walkPoles} from './century-lamp-sites.js';
import {ringPlan,pudongPlan,walkingCycle} from './traffic-signal-phases.js';
import {pedestrianHeads} from './pedestrian-heads.js';

export const pedestrianStages=centuryJunctions.flatMap(j=>j.crossings.map(([a,b,width])=>({
  a,b,width,phase:j===ringMouth?8:7,plan:j===ringMouth?ringPlan:pudongPlan,
}))).map((m,i)=>({...m,sites:walkPoles[i]}));

export function walkState({phase,plan},seconds){
  const cycle=walkingCycle(plan),t=((seconds+phase)%cycle+cycle)%cycle;
  if(t<68||t>=cycle-1)return 0;
  return t>=cycle-6&&Math.floor(t*2)%2?-1:1;
}

const silver=0x849096,black=0x131b20,iron=0x4d595e;
const legends=[
  ['世纪大道','Century Ave.','西','东'],['陆家嘴环路','Lujiazui Ring Rd.','北','南'],
  ['浦东南路','South Pudong Rd.','北','南'],
];
function streetName([han,en,start,end],reverse){
  return g=>{
    g.fillStyle='#125992';g.fillRect(0,0,1024,256);
    g.lineWidth=7;g.strokeStyle='#deeef0';g.strokeRect(6,6,1012,244);
    g.fillStyle='#f0f6f2';g.textAlign='center';g.textBaseline='middle';
    g.font='bold 118px "PingFang SC",system-ui,sans-serif';
    g.fillText(han,512,88,710);
    g.font='600 59px system-ui,sans-serif';
    g.fillText(en,512,195,730);
    g.font='600 62px "PingFang SC",system-ui,sans-serif';
    for(const [i,c]of (reverse?[end,start]:[start,end]).entries())g.fillText(c,i?948:76,126);
  };
}
export const avenueCaptions=['可变车道',...legends.flatMap(row=>[streetName(row,false),streetName(row,true)])];
function plate(k,base,axis,label,y){
  const along=frame(base,[base[0]+axis[0],base[1]+axis[1]]);
  k.tube(base,base,y+3.26,y+4.73,.047,silver,k.solid,8);
  for(const level of [3.83,4.34])k.tube(base,base,y+level,y+level+.04,.071,iron);
  k.beam(along(-1.02),along(1.02),y+3.85,.102,.512,silver);
  for(const f of [1,-1]){
    const a=along(-1.006*f,.057*f),b=along(1.006*f,.057*f);
    k.sign(a,b,y+3.861,.491,5+2*label+(f<0?1:0));
  }
}

// On the north arm the middle lane can be reassigned. The authority
// identifies the arm, not the live setting. Indicate the simulated
// assignment on the overhead panel, never a permanent floor arrow.
const G=frame([798.118,-1332.744],[799.9,-1325.7]);
function variableLane(k){
  const at=(u,s=0)=>G(s,u),p=at(6.23),y=atStreetGrade(...p);
  k.block(circle(p,.208,9),y,.19,iron);
  k.tube(p,p,y+.16,y+6.885,.102,silver,k.solid,10);
  for(const level of [6.52,6.814])k.beam(at(-.817),at(6.31),y+level,.124,.135,silver);
  for(let j=0;j<10;j++){
    const u=5.96-.67*j;
    k.tube(at(u),at(u-.67),y+(j%2?6.6:6.88),y+(j%2?6.88:6.6),.044,iron,k.solid,5);
  }
  k.tube(at(6.23),at(5.17),y+5.74,y+6.54,.063,silver);
  k.beam(at(-1.41,-.193),at(1.41,-.193),y+5.18,.222,1.88,iron);
  k.beam(at(-1.353,-.336),at(1.353,-.336),y+5.251,.087,1.742,black);
  k.beam(at(-1.406,-.42),at(1.406,-.42),y+7.016,.34,.045,black);
  k.sign(at(-1.056,-.385),at(1.056,-.385),y+6.472,.385,4,0xffb847);
  const strokes=[];
  for(const left of [false,true]){
    const begin=k.lights.p.length;
    const line=(a,h,b,j)=>k.tube(at(a,-.421),at(b,-.421),y+h,y+j,.064,0xf1ffea,k.lights,6);
    line(0,5.407,0,6.017);
    if(left){
      line(0,6.017,-.196,6.181);
      line(-.196,6.181,-.612,6.181);
      for(const sign of [-1,1])line(-.615,6.181,-.318,6.181+sign*.258);
    }else{
      line(0,6.017,0,6.327);
      for(const sign of [-1,1])line(0,6.327,sign*.30,6.007);
    }
    strokes.push([begin,k.lights.p.length]);
  }
  return model=>{
    const colors=model.group.getObjectByName('沿江照明').geometry.attributes.color;
    return night=>{
      // Keep the raised LED segment which is not selected dark.
      for(const [index,[start,end]]of strokes.entries()){
        const c=linear(+!!night===index?0xeaffee:0x1c2525);
        for(let i=start;i<end;i+=3)colors.array.set(c,i);
      }
      colors.needsUpdate=true;
    };
  };
}

const names=new Map([
  [0,[1,[.1516,.9884]]],[4,[0,[.931,.365]]],[7,[0,[.961,.276]]],[11,[1,[.118,.993]]],
  [12,[2,[.46,.888]]],[15,[0,[.937,.35]]],[16,[0,[.933,.36]]],[19,[2,[.495,.869]]],
]);
export function centuryIndicators(k){
  const overhead=variableLane(k);
  const place=(mark,p,q)=>{
    const end=p===mark.a?0:1;
    const base=mark.sites[end],y=atStreetGrade(...base);
    const key=2*pedestrianStages.indexOf(mark)+end;
    const sign=names.get(key);
    if(sign)plate(k,base,sign[1],sign[0],y);
    const at=frame(base,q);
    k.block(circle(base,.112,7),y,.98,iron,k.walls);
    return {at,y};
  };
  const setup=pedestrianHeads(k,pedestrianStages,place,walkState,'世纪大道 · 人行横道灯');
  return model=>{setup(model);return overhead(model);};
}
