import plan from '../tools/surveys/magnolia-arcade.json' with {type:'json'};
import {mix} from './pujiang-detail.js';

// Metres along the centre of the outdoor street. Positive lateral
// points towards the hotel, negative towards the office tower.
const {rows}=plan;
const last=rows.at(-1)[0];
function station(s){
  let i=1;
  while(i<rows.length-1&&s>rows[i][0])i++;
  const a=rows[i-1],b=rows[i],t=(s-a[0])/(b[0]-a[0]);
  return [a,b,t];
}
export function arcade(s,d=0){
  const [a,b,t]=station(s);
  return mix(mix(a[2],a[3],.5+d/a[4]),mix(b[2],b[3],.5+d/b[4]),t);
}
arcade.half=s=>{const [a,b,t]=station(s);return (a[4]*(1-t)+b[4]*t)*.5;};
arcade.span=(a,b,fn,step=Infinity)=>{
  const cuts=[a,...rows.map(p=>p[0]).filter(s=>s>a+.002&&s<b-.002),b];
  for(let j=1;j<cuts.length;j++){
    const l=cuts[j-1],r=cuts[j],n=Math.max(1,Math.ceil((r-l)/step));
    for(let i=0;i<n;i++)fn(l+(r-l)*i/n,l+(r-l)*(i+1)/n);
  }
};
arcade.local=(x,z)=>{
  let dist=Infinity,best=0;
  for(let i=1;i<rows.length;i++){
    const [s,a]=rows[i-1],[S,b]=rows[i];
    const u=b[0]-a[0],v=b[1]-a[1];
    const d=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v)));
    const gap=(a[0]+u*d-x)**2+(a[1]+v*d-z)**2;
    if(gap>=dist)continue;
    best=s+(S-s)*d;dist=gap;
  }
  const p=arcade(best),side=arcade(best,1);
  return [best,Math.sqrt(dist)*Math.sign((x-p[0])*(side[0]-p[0])+(z-p[1])*(side[1]-p[1]))];
};
export const arcadeEdge=side=>{
  const fn=(s,d=0)=>arcade(s,side*(arcade.half(s)-d));
  fn.span=arcade.span;
  return fn;
};
export const arcadeLevels=[.159,5.46,10.711,15.977];
export const arcadeWalk=rows.filter(p=>p[0]<131.956).map(p=>p[1]);
export const arcadeStairs=[
  {start:24.58,end:34.112,from:0,to:1},
  {start:38.754,end:48.365,from:1,to:2},
];
export const arcadeLevel=(n)=>arcadeLevels[n];
export function arcadeLocation(x,z,y=0){
  if(x< -309||x> -211||z< -2887||z> -2732||y< -5.34||y>14.62)return '';
  const [s,d]=arcade.local(x,z);
  if(s<=0||s>last-6.143||Math.abs(d)>arcade.half(s)+.45)return '';
  if(y<-.086)return s>38?'白玉兰广场 · 外街 LG1':'';
  if(y>8.19)return '白玉兰广场 · 外街三层';
  if(y>2.81)return '白玉兰广场 · 外街二层';
  return s<20.1?'白玉兰广场 · 北广场':s<72.66?'白玉兰广场 · 室外中庭':'白玉兰广场 · 商业外街';
}
export const balcony={start:22.374,end:116.357,inside:.386,edge:3.4};
export const stairSide={inside:3.4,edge:5.968,landing:1.661};
export const streetBridges=[[56.217,60.347],[91.254,95.111]];
export const stairWay=arcadeEdge(-1);
export function onArcadeStair(x,z,y){
  if(x< -279||x> -226||z< -2864||z> -2813||y<-.07||y>arcadeLevels[2]+.15)return false;
  const [s,d]=arcade.local(x,z),r=d+arcade.half(s);
  if(r<stairSide.inside-.12||r>stairSide.edge+.12)return false;
  for(const {start,end,from,to}of arcadeStairs){
    if(s<start-.724||s>end+.784)continue;
    const t=Math.min(1,Math.max(0,(s-start)/(end-start)));
    if(Math.abs(y-arcadeLevels[from]*(1-t)-arcadeLevels[to]*t)<.65)return true;
  }
  return false;
}
export function arcadePath(a,b,fn=arcade,step=.971){
  const n=Math.ceil(Math.abs(a-b)/step);
  return Array.from({length:n+1},(_,i)=>fn(a+(b-a)*i/n));
}
export const arcadeStairPath=(i,d=4.05)=>{
  const {start,end}=arcadeStairs[i];
  return arcadePath(start-1.103,end+1.206,s=>stairWay(s,d),.236);
};
