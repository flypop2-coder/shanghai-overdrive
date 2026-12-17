import survey from '../tools/surveys/fucheng-frontages.json' with {type:'json'};
import {axis} from './river-culture-sites.js';
import {bankAxis,huayuanStation as h} from './fucheng-axis.js';

export const bankWays=survey.ways;
export const bankRing=id=>bankWays[id].slice(0,-1);
const side=axis(180.3,-838,127.8,124.4);
export const quay=axis(...side(-Math.hypot(13.3,19.2),0),127.8,124.4);
const dist=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1]);
const connect=(...ids)=>ids.flatMap((id,i)=>bankWays[id].slice(i?1:0));
const clamp=t=>Math.min(1,Math.max(0,t));
export const easing=t=>clamp(t)**2*(3-2*clamp(t));
const rise=(s,a,b)=>easing((s-a)/(b-a));

// Interpolate in metres of source chainage. Short handles keep sharp
// bends near their measured points even next to a long straight stretch.
export function walkAxis(line,start=0){
  const s=[start];
  for(let i=1;i<line.length;i++)s.push(s.at(-1)+dist(line[i-1],line[i]));
  const dir=line.map((p,i)=>{
    const a=line[i-1]??p,b=line[i+1]??p;
    const v=p.map((x,j)=>(x-a[j])/(dist(a,p)||1)+(b[j]-x)/(dist(p,b)||1));
    return v.map(k=>k/Math.hypot(...v));
  });
  const get=(d,u=0)=>{
    let i=1;
    while(i+1<s.length&&d>s[i])i++;
    const a=line[i-1],b=line[i];
    const len=s[i]-s[i-1],t=clamp((d-s[i-1])/len);
    const da=dir[i-1],db=dir[i],v=t*t,m=3*v-2*v*t;
    const point=j=>a[j]+m*(b[j]-a[j])+len*(da[j]*t*(1-t)**2+db[j]*v*(t-1));
    if(!u)return [point(0),point(1)];
    const derivative=j=>6*t*(1-t)*(b[j]-a[j])+len*(da[j]*(1-4*t+3*v)+db[j]*(3*v-2*t));
    const dx=derivative(0),dz=derivative(1),k=u/(Math.hypot(dx,dz)||1);
    return [point(0)-dz*k,point(1)+dx*k];
  };
  return Object.assign(get,{start,end:s.at(-1),knots:s});
}
const north=connect(1168223631,964420075,964420076);
const northLength=north.slice(1).reduce((d,p,i)=>d+dist(north[i],p),0);
export const track=walkAxis([...north,...bankWays[1167918418].slice(1)],-northLength);
export const riverLoop=walkAxis(connect(964420084,964420085,964420086,964420082));
// The exterior stair follows the outside of the spiral, sharing a tangent
// but not a tread or rail. Fade its lateral correction before the park.
export const walkLoop=(s,u=0)=>riverLoop(s,u+1.67*rise(s,0,9)*(1-rise(s,39,48)));
export const ferryFlight=walkAxis(bankWays[1168223632]);
export const marketFlight=walkAxis(bankWays[964420087]);
export const lowerWalk=walkAxis(bankWays[914661626]);
export const landingY=.184, gardenY=landingY+5.06, aboveFerry=landingY+5.66;

// The relative levels derive from the published 4.54 / 9.60 / 10.20 m
// elevations. Ground in the game has a local reference, not the survey's
// absolute datum. Return both approaches to their respective walk surfaces.
function ramp(t){
  t=clamp(t);
  if(t<.1)return t*t/.18;
  if(t>.9)return 1-(1-t)**2/.18;
  return (t-.05)/.9;
}
export function trackY(s){
  return landingY+5.06*ramp((s+143.97)/99.4)+.6*rise(s,33,133)
    -5.66*ramp((s-(track.end-71))/71);
}
// Station zero lies at the start of w1167918418. The OSM survey through
// the front square follows the landward cycle lane. The two paths spread
// around the planted openings and reunite before the southern approach.
export function trackSection(s){
  const wide=rise(s,44,78);
  const centre=-1.22+.91*wide;
  const split=4.11*rise(s,61,94)*(1-rise(s,96,122))
    +6.69*rise(s,147,176)*(1-rise(s,183,208));
  const inner=centre-1.55,divider=centre+1.55;
  return {inner,centre,divider,runner:divider+split,
    outer:divider+split+2.66+1.45*wide,gap:split};
}
export const southernRun=walkAxis([
  track(265,3.4),track(272,3.47),quay(301.3,40.7),quay(310.8,44.3),
  quay(322.05,49.69),quay(336.7,54.73),quay(343.6,55.16),quay(348.61,53.36),
  quay(351.32,50.05),track(track.end,1.64),
]);
export const southRunY=s=>landingY+(aboveFerry-landingY)*(1-ramp(s/southernRun.end));
export const trackEntry=bankWays[1168223631][0];
// Follow the outside of the bend. One long chord of the old OSM line
// clips the wider car lanes at the Huayuan Shiqiao approach.
const fc=bankAxis(1211164737);
export const bankApproach=[...bankWays[495006336].slice(2).reverse(),
  ...[-33,-10,9,24,33,52,88,128,163,194].map(s=>fc.at(h+s,fc.half(h+s)+7.87)),
  trackEntry,track(track.start+.26)];
export const fuduAccess=[quay(16.81,6.57),...bankWays[964420077].slice(1)];
export const cycleExit=track(track.end);
export const topJoin=riverLoop(riverLoop.end);
export const fuduDeck=quay.path([[21.02,13.17],[68.8,13.17],[69.4,42.63],
  [62.54,47.99],[21.02,47.99]]);
export const spiralLawn=quay.path([[-13.6,16.2],[3.1,16.36],[8.65,21.14],[5.72,36.29],
  [2.1,41.55],[-3.9,44.22],[-10.21,42.18],[-13.82,36.32]]);
export const terracePath=quay.path([[22.1,23.61],[26.32,26.78],[33.1,36.55],
  [37.58,42.17],[43,44.06],[47.9,43.39],[52,39.01],[55.22,28.01],
  [57.45,20.81],[60.08,15.34]]);
export const ferryDoors=[bankWays[10639412][1],bankWays[10639412][2]];
export const ferryPiers=[165246081,165246085,165246084];
// The original walk continued to the road centre. Terminate on the
// dropped kerb outside the turning lane of the eastbound bus apron.
export const southLanding=[...bankWays[964420109].slice(0,-2),[323.16,-680.81]];
