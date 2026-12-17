import {arcade,arcadeLevels as levels,arcadeEdge as face,streetBridges,arcadeStairs,stairSide,balcony} from './magnolia-arcade-site.js';
import {len,mix} from './pujiang-detail.js';
import {arcadeEscalators} from './magnolia-steps.js';
const metal=0xa59f93,steel=0x525550,shade=0x827054;

function guardRail(ctx,p,q,y){
  const {k,lamp,wall,guard}=ctx;
  wall(p,q,y-.117,1.287);
  k.face(guard,p,q,y+.147,1.038,0xa8c9cd);
  k.beam(p,q,y-.027,.143,.218,steel);
  k.tube(p,q,y+1.168,y+1.168,.035,metal,k.solid,5);
  k.tube(p,q,y+.157,y+.157,.017,0xffdd91,lamp,5);
  const n=Math.ceil(len(p,q)/1.938);
  for(let j=0;j<n;j++){
    const v=mix(p,q,j/n);k.tube(v,v,y+.081,y+1.189,.027,steel,k.solid,4);
  }
}

function boardwalk(ctx,side,tier){
  const {k,retail,lamp,wall}=ctx,h=levels[tier];
  const f=face(side);
  const {inside:u,edge:v,start,end}=balcony;
  const doors=streetBridges.map(([a,b])=>[a+.09,b-.09]);
  if(side===-1){
    for(const stair of arcadeStairs){
      if(stair.from===tier)doors.push([stair.start-stairSide.landing,stair.start]);
      if(stair.to===tier)doors.push([stair.end,stair.end+stairSide.landing]);
    }
  }
  doors.sort(([a],[b])=>a-b);
  const stops=[start,...doors.flat(),end];
  for(let i=1;i<stops.length;i++){
    arcade.span(stops[i-1],stops[i],(a,b)=>{
      const A=f(a,v),B=f(b,v),rear=f(a,u-.187),R=f(b,u-.187);
      const strip=[A,B,R,rear];
      k.floor(strip,h,0xc2baaf,k.deck);
      k.floor(strip,h-.964,shade,k.solid);
      retail.panel(retail.metal,A,B,h-.974,h,a/1.59,b/1.59,0xbeb9af);
      k.tube(A,B,h-.969,h-.969,.039,steel,k.solid,5);
      k.tube(A,B,h-.387,h-.387,.015,steel,k.solid,5);
      k.tube(f(a,v-.183),f(b,v-.183),h-.991,h-.991,.019,0xffd783,lamp,5);
      wall(f(a,u+.046),f(b,u+.046),h-.096,4.582);
      if(i%2===1)guardRail(ctx,A,B,h);
    },2.069);
  }
  for(const s of [start,end]){
    const A=f(s,v),B=f(s,u-.163);
    guardRail(ctx,A,B,h);k.face(k.solid,A,B,h-.971,.974,metal);
  }
  for(let s=start+1.973;s<end-.62;s+=2.256){
    const p=f(s,1.524);
    k.tube(p,p,h-1.079,h-.955,.124,steel,k.solid,7);
    k.tube(p,p,h-1.103,h-1.061,.093,0xffe5b5,lamp,6);
  }
}
function footbridge(ctx,a,b,h,covered=false){
  const {k,lamp}=ctx;
  const L=face(-1),R=face(1),v=covered?-.074:balcony.edge-.057;
  arcade.span(a,b,(s,t)=>{
    const q=[L(s,v),R(s,v),R(t,v),L(t,v)];
    k.floor(q,h,0xc9c6be,covered?k.solid:k.deck);
    k.floor(q,h-.901,0x76695d,k.solid);
  },1.241);
  for(const x of [a,b]){
    const p=L(x,v),q=R(x,v);
    if(!covered)guardRail(ctx,p,q,h);
    k.face(k.solid,p,q,h-.91,.912,metal);
    k.tube(p,q,h-.737,h-.737,.024,steel);
    k.tube(p,q,h-.881,h-.881,.021,0xffdda4,lamp);
  }
  for(let t=.063;t<1;t+=.085){
    k.beam(mix(L(a,v),R(a,v),t),mix(L(b,v),R(b,v),t),h-.926,.069,.071,steel);
    const p=mix(L(a+.813,v),R(a+.813,v),t);
    k.tube(p,p,h-1.017,h-.921,.097,0xffe1a1,lamp);
  }
}
export function arcadeBalconies(ctx){
  for(const side of [-1,1])for(const tier of [1,2])boardwalk(ctx,side,tier);
  for(const [a,b]of streetBridges)for(const h of [levels[1],levels[2]])footbridge(ctx,a,b,h);
  footbridge(ctx,57.163,61.795,levels[3],true);
  arcadeEscalators(ctx);
}
