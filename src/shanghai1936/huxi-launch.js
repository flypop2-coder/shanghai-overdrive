// A municipal Huangpu steamer would be longer than this stretch of creek.
// A small open ferry follows the two mapped banks. Hull, time and boarding
// points are estimates. https://www.thepaper.cn/newsDetail_forward_6063649
// One owner per bank segment. The generic city railing would close off
// the slipways and run through the five spans of the wooden bridge.
export function millBank(x,z,X,Z){
 return x>=-6870&&x<=-4780&&z>=-3280&&z<=-2170&&
  X>=-6870&&X<=-4720&&Z>=-3300&&Z<=-2160;
}

// Cargo lighters stay out of the rowing channel. Measure the berth from
// the river edge so boats follow the quays, including at bends.
export function wharfBoats(net){
 const boats=[];
 for(const path of net.plan.water)for(let i=2;i<path.length;i+=2){
  const x=path[i-2],z=path[i-1],X=path[i],Z=path[i+1],L=Math.hypot(X-x,Z-z);
  if(!millBank(x,z,X,Z)||L<28||Math.min(x,X)>-6210)continue;
  const u=(X-x)/L,v=(Z-z)/L;
  for(let k=12;k<L-11;k+=28.739){
   const A=x+u*k,B=z+v*k;
   if(Math.hypot(A+6385,B+2377)>363)continue;
   const {s,d}=localCreek(A,B);
   if(Math.abs(s)<28&&d> -6&&d<135)continue;
   const sign=net.wet(A+v,B-u)?1:-1;
   const r=5.632+Math.cos(A)*.872,dist=(4.621+Math.sin(B)*.73)*sign;
   const a=A+v*dist,b=B-u*dist;
   const clear=[-r,0,r].every(t=>[-1.75,0,1.75].every(w=>{
    const x=a+u*t-v*w,z=b+v*t+u*w;
    return net.wet(x,z)&&!net.deckAt(x,z);
   }));
   if(!clear||boats.some(q=>Math.hypot(a-q.x,b-q.z)<r+q.r+3.7))continue;
   boats.push({x:a,z:b,yaw:Math.atan2(v,u),r,kind:boats.length%4,mast:boats.length%5===0,tie:[A-v*sign*.647,.41,B+u*sign*.647]});
  }
 }
 return boats;
}
export const bearing=Math.atan2(-.8,-.6);
export const creekPoint=(d,s=0)=>({x:-6338-.8*d-.6*s,z:-2342-.6*d+.8*s});
export function localCreek(x,z){
 return {d:-(x+6338)*.8-(z+2342)*.6,s:-(x+6338)*.6+(z+2342)*.8};
}
const end=[30,88],mooring=[40.6,76.6];
export const bankName=['小沙渡南岸','小沙渡北岸'];
export function ferryStop(p){
 if(!p.foot||Math.abs(p.x+6385)>44||Math.abs(p.z+2377)>35)return -1;
 const {d,s}=localCreek(p.x,p.z);
 return Math.abs(s)>3.15?-1:end.findIndex(x=>Math.abs(x-d)<4.76);
}
const ease=t=>t*t*(3-2*t);
const blend=(a,b,t)=>a+(b-a)*ease(Math.min(1,Math.max(0,t)));
export function sampan(){
 let side=0,from=0,elapsed=0,fast=false,boarded=false,wait=false;
 const boat={d:mooring[0],bob:0,
  get active(){return boarded||wait;},
  get fast(){return fast;},
  get target(){return bankName[1-from];},
  get progress(){return Math.round(100*elapsed/20);},
  get calling(){return wait;},
  reset(){
   if(boarded||wait)side=boat.d<58.6?0:1;
   boat.d=mooring[side];elapsed=0;boarded=fast=wait=false;
  },
  use(p){
   if(boat.active){fast=true;return true;}
   from=ferryStop(p);
   if(from<0)return false;
   elapsed=0;fast=false;wait=side!==from;boarded=!wait;
   const {s,d}=localCreek(p.x,p.z);boat.start=d;boat.lateral=s;
   p.vx=p.vz=p.speed=0;p.heading=bearing+from*Math.PI;
   return true;
  },
  step(p,dt,t){
   boat.bob=Math.sin(t*2.1)*.024+Math.sin(t*3.58)*.013;
   if(!boat.active)return;
   elapsed+=dt*(fast?6:1);
   if(wait){
    boat.d=blend(mooring[side],mooring[from],elapsed/9);
    if(elapsed<9)return;
    elapsed-=9;side=from;wait=false;boarded=true;
   }
   const to=1-from,on=elapsed<3,off=elapsed>=17;
   boat.d=blend(mooring[from],mooring[to],(elapsed-3)/14);
   const a=on?elapsed/3:off?(20-elapsed)/3:1;
   const d=on?blend(boat.start,boat.d,a):off?blend(end[to],boat.d,a):boat.d;
   const y=blend(-.058,.388+boat.bob,a);
   Object.assign(p,creekPoint(d,on?blend(boat.lateral,0,a):0),{y,speed:on||off?2.19:0,vx:0,vz:0});
   if(elapsed>=20){
    side=to;Object.assign(p,creekPoint(end[side]),{y:-.058,speed:0});
    boarded=fast=false;elapsed=0;return bankName[side];
   }
  }
 };
 return boat;
}
