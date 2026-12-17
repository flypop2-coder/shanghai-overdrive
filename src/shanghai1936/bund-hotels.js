import {signedMargin,world} from './nanking-plan.js';

// Street-facing lines on the 1939 Commercial Atlas projected back onto
// Nanking Road, Jinkee Road and The Bund. Keep the old river entrance as
// datum. Both buildings taper across the block, in opposite directions.
// X follows the quay north; +Z faces the river.
export const hotels={
 cathay:[[-14.12,37.63],[-8.46,43.5],[8.46,43.5],[11.82,38.39],[17.49,-43.5],[-35.801,-43.5]],
 palace:[[-11.85,43],[31.49,43],[34.1,38.51],[12.122,-43],[-11.85,-43]]
};
export const cap={x:-.691,z:29.6,r:11.52};
export const hallLight={x:-6.87,z:-13.33,w:16.7,d:26.7};
export function registerHotel(q){
 const polygon=hotels[q.id];
 if(!polygon)return;
 q.bundHotel=true;q.polygon=polygon;
 q.extent=Math.max(...polygon.map(p=>Math.abs(p[0])));
}
export function keepHotelCorners(slots,scenic){
 // Do this after assigning the adjacent Bund lots. A rectangle enclosing
 // the entire wedge would displace the bank immediately next door.
 for(const q of scenic)if(q.bundHotel){
  const span=q.extent;
  for(const dir of [-1,1]){
   const front=dir>0?Math.max(...q.polygon.map(p=>p[0])):-Math.min(...q.polygon.map(p=>p[0]));
   if(front<=q.w/2)continue;
   const w=front-q.w/2,m=world(q,(q.w+w)*dir/2,0);
   const reserve={...m,w,d:q.d,a:q.a,b:q.b,reserved:true};
   slots.add(reserve,m.x,m.z,m.x,m.z,Math.hypot(span,q.d*.5)+4);
  }
 }
}
export function hotelRoof(q,u,v,pad){
 if(signedMargin(q.polygon,u,v)>pad)return 0;
 if(q.id==='palace')return 29.98;
 const radial=Math.max(Math.abs(u-cap.x),Math.abs(v-cap.z));
 if(radial<=cap.r+.37+pad)return 58+18.84*(1-Math.min(1,Math.max(0,radial-Math.max(pad,0))/(cap.r+.22)));
 const g=hallLight;
 if(Math.abs(v-g.z)<g.d/2+pad&&Math.abs(u-g.x)<g.w/2+pad)
  return 49.94-1.36*Math.min(1,Math.max(0,Math.abs(u-g.x)-Math.max(pad,0))/(g.w/2));
 return 47.91;
}
