import {pedestrianHeads} from './pedestrian-heads.js';
import {frame,circle} from './pujiang-detail.js';
import {signalAspect,bundMainPlan,bundCrossPlan} from './traffic-signal-phases.js';
import {laneBoundary} from './motor-lanes.js';
import {changzhiWay} from './changzhi-road.js';
import {cruiseJunctions} from './changzhi-junctions.js';

const plate=0x252a2e,silver=0x818c93,black=0x121618,steel=0x51595e;
const reversible=changzhiWay(71521593);
export const laneSigns=[13.74,133.16];
export function laneIndications(s,sign){
  const lanes=reversible.section(s);
  return Array.from({length:lanes.forward+lanes.opposing},(_,i)=>({
    open:sign===1?i>=lanes.opposing:i<lanes.opposing,
    centre:(laneBoundary(lanes,i)+laneBoundary(lanes,i+1))/2
  }));
}
function gantry({k,walls},s){
  const {left,right}=reversible.section(s),at=(x,d=0)=>reversible.at(s+d,x);
  const low=left-.937,high=right+.937;
  for(const x of [low,high]){
    const p=at(x);
    k.block(circle(p,.287,10),.15,.343,steel);
    k.tube(p,p,.421,6.742,.133,silver,k.solid,8);
    k.tube(p,at(x-Math.sign(x)*1.628),5.108,6.131,.083,silver);
    walls.push({ring:circle(p,.154,7),base:.133,height:6.45});
  }
  for(const y of [6.095,6.621])k.beam(at(low),at(high),y,.164,.152,silver);
  for(let x=low,j=0;x+.75<high;x+=.786,j++)
    k.tube(at(x),at(x+.786),j%2?6.153:6.703,j%2?6.703:6.153,.051,silver,k.solid,5);
  for(const sign of [-1,1]){
    for(const {open,centre:x}of laneIndications(s,sign)){
      const p=(d,z=.349)=>at(x+d,-sign*z);
      k.beam(p(-.547,.204),p(.547,.204),5.47,.256,1.139,steel);
      k.beam(p(-.507,.331),p(.507,.331),5.527,.047,1.031,black);
      k.beam(p(-.54,.444),p(.54,.444),6.548,.241,.061,plate);
      const led=(u,v,y,h)=>k.tube(p(u,.371),p(v,.371),6.039+y,6.039+h,.063,open?0x23f6a1:0xff352c,k.lights,5);
      if(open){
        led(0,0,.373,-.31);
        for(const d of [-1,1])led(d*.315,0,-.017,-.35);
      }else for(const d of [-1,1])led(d*.309,-d*.309,.31,-.31);
    }
    const t=(d,z)=>at((left+right)*.5+sign*d,-sign*z);
    k.beam(t(-2.663,.144),t(2.663,.144),6.824,.242,.923,plate);
    k.face(k.solid,t(-2.594,.267),t(2.594,.267),6.88,.822,black);
    k.sign(t(-2.318,.283),t(2.318,.283),6.979,.6,20,0xffb04d);
    for(const x of [-2.341,2.341])k.tube(t(x,0),t(x,0),6.71,7.449,.083,steel);
  }
}

// At East Changzhi / Lüshun the precinct reports a ten-second stagger,
// but no order or live schedule. The game starts the walk signal later
// than the parallel phase. Both lamps use the same game traffic clock.
// On the two split Xinjian crossings each refuge keeps the same phase
// as the pedestrian approach on the far side of the island.
export const walkTimings=cruiseJunctions.flatMap((j,index)=>j.crossings.map(([a,b,w],i)=>{
  const main=index===3?i===0:i>=2;
  const phase=index===3?0:[0,3,7][index]+(main?0:34);
  const plan=index===3?(main?bundMainPlan:bundCrossPlan):0;
  const start=index===0?10:2;
  return {a,b,w,phase,plan,start,corner:j,index,i};
}));
export function walkIndication(mark,seconds){
  const {phase,plan,start}=mark;
  if(signalAspect(seconds,phase,plan)!=='green'||signalAspect(seconds-start,phase,plan)!=='green')return 0;
  // Flash for the last four seconds before the parallel vehicle amber.
  if(signalAspect(seconds+4,phase,plan)!=='green'&&Math.floor(seconds*2)%2)return -1;
  return 1;
}

function head({walls},{w,corner},p,q){
  const f=frame(p,q);
  const [x,z]=corner.at(0,0),[a,b]=f(0,1);
  const side=(a-p[0])*(x-p[0])+(b-p[1])*(z-p[1])>0?-1:1;
  const at=(s,d=0)=>f(s-.995,side*(w*.5+.793)+d);
  const base=at(0);
  walls.push({ring:circle(base,.107,6),base:.15,height:3.714});
  return {at,y:.17};
}

export function changzhiLights(ctx){
  for(const s of laneSigns)gantry(ctx,s);
  return pedestrianHeads(ctx.k,walkTimings,(...args)=>head(ctx,...args),walkIndication,'东长治路 · 人行横道灯');
}
