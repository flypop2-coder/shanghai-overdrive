import * as T from 'three';
import {northPlatforms,southPlatforms,shelter} from './rail-plan.js';
import {eraVehicle} from './era-vehicles.js';
import {hall,illustration} from './hall.js';
import {resident,gait} from './citizens.js';

export const pair=[-1,1],pi=Math.PI;
export const wall=0xd2c5a6,light=0xefe5c8,red=0x953c26,brass=0xc2924a,stone=0x958c79,
 slate=0x415158,iron=0x2c3536,black=0x1e2224,wood=0x724330,green=0x224b3f,cream=0xffdc9e;
export function plate(h,x,y,z,width,height,title,angle=0,fg=light,bg=green){
 h.sign(x,y,z,width,height,[...title].reverse().join(''),fg,bg,angle);
}
export function panes(h,x,y,z,w,d,lit=false,angle=0){
 const s=Math.sin(angle),c=Math.cos(angle);
 function part(a,b,k,u,v,f,color,kind){
  h.box(x+c*a+s*k,y+b,z-s*a+c*k,u,v,f,color,kind,angle);
 }
 part(0,0,0,w+.18,d+.21,.1,stone);
 part(0,0,.08,w,d,.14,lit?cream:slate,lit?'glow':'paint');
 for(const a of [-.5,-.167,.167,.5])part(a*w,0,.157,.059,d,.05,iron);
 part(0,d*.191,.16,w,.07,.05,iron);
 part(0,-d*.5,.106,w+.39,.124,.34,light);
}
function arch(h,x,z,r,spring,top,open,n){
 const p=(i,y=0)=>[x+r*Math.cos(pi*i/14),spring+r*Math.sin(pi*i/14)+y,z];
 for(let i=0;i<14;i++){
  const a=p(i),b=p(i+1);
  h.quad(a,b,[b[0],top,z],[a[0],top,z],wall);
  h.quad(a,b,[b[0],b[1],z-.55],[a[0],a[1],z-.55],stone);
  h.rod(p(i,.047),p(i+1,.047),.088,light);
  h.quad([a[0],a[1],z-.24],[b[0],b[1],z-.24],[x,spring,z-.24],[x,spring,z-.24],slate);
  if(i%2===0)h.rod([x,spring,z-.19],[a[0],a[1],z-.19],.035,iron);
 }
 h.box(x,spring,z-.11,2*r,.16,.25,iron);
 if(!open)panes(h,x,spring/2+.24,z-.24,2*r-.1,spring-.55,n);
 for(const k of pair)h.box(x+k*(r+.18),spring*.5,z-.21,.39,spring,.57,wall);
}
function canopy(h,x,z,w,d,y){
 h.box(x,y,z,w,.22,d,slate);
 h.box(x,y-.18,z+d*.5,w,.36,.13,iron);
 const n=Math.ceil(w/2.1);
 for(let i=0;i<=n;i++)h.box(x+w*(i/n-.5),y+.118,z,.074,.065,d,stone);
 for(const s of pair)h.rod([x+s*w*.383,y-.2,z+d*.47],[x+s*w*.383,y-1.36,z-d*.463],.058,iron);
}
// The north building is in its own frame: X goes from the north end of
// the long facade to the south, +Z looks out towards the buffer stops.
export function northHouse(h,night,inside=false){
 const z=12.35;
 if(!inside)h.box(0,3.75,-.38,60.5,7.86,23.86,wall);
 for(const s of pair){
  const waiting=inside&&s===-1;
  if(waiting){
   h.box(-18,3.73,12.13,16.03,7.62,.43,0xafa28b);
   h.box(-28.13,5.55,12.13,4.31,4.07,.43,wall);
   h.box(-29.82,1.76,12.15,.92,3.6,.56,wall);
  }else h.box(s*20.12,3.73,12.13,20.26,7.62,.43,0xafa28b);
  h.box(s*(waiting?18:20.18),.48,12.41,waiting?16:20.05,1.14,.32,stone);
  for(let j=0;j<5;j++){
   const x=s*(12.13+j*3.89);
   arch(h,x,13.03,1.29,2.97,4.94,waiting&&j===4,night&&j%2===1);
   panes(h,x,6.2,z,1.81,1.49,night&&!j);
   for(const y of [1.23,1.79,2.35,2.91,4.95,5.31,7.21])if(!waiting||j!==4||y>3)h.box(x,y,z+.12,3.88,.059,.093,wall);
  }
  for(let i=-2;i<=2;i++){
   panes(h,s*30.26,2.72,i*4.43,2.52,3.01,night&&i===1,s*pi/2);
   panes(h,s*30.26,6.06,i*4.43,2.5,1.39,false,s*pi/2);
  }
  h.box(s*20.19,7.53,0,20.16,.34,25.1,stone);
  h.box(s*20.2,7.98,0,20.11,.72,24.65,wall);
  for(const a of [10.28,29.75])h.box(s*a,4.21,12.55,.66,8.54,.57,wall);
 }
 h.box(0,9.22,0,20.28,5.82,24.71,light);
 h.box(0,12.14,0,20.71,.268,25.02,wall);
 for(let j=-3;j<=3;j++)for(const k of pair)panes(h,j*2.45,9.28,z*k,1.36,2.29,night&&j%3===1,k>0?0:pi);
 for(const j of [-1,0,1]){
  const x=6.41*j;
  arch(h,x,12.79,2.04,3.55,6.66,inside,night);
  for(const s of pair)h.box(x+s*2.73,3.21,12.48,1.35,6.48,.56,light);
 }
 plate(h,0,11.43,12.415,8.5,1.18,'上海北站',0,black,null);
 canopy(h,0,15.13,12.97,5.96,3.81);
 for(const s of pair)h.cyl(5.68*s,1.91,17.36,.106,3.88,iron);
}
// The wheels, cylinders, handrails and coupling bars occupy different
// planes either side of a standard-gauge track. Train axis along +Z.
export function locomotive(h,x,z){
 const box=(u,y,v,w,H,D,c)=>h.box(x+u,y,z+v,w,H,D,c);
 const axle=(v,r)=>{
  for(const s of pair){
   const face=(a,R,c)=>h.rod([x+s*a,r,z+v],[x+s*(a+.085),r,z+v],R,c,'paint',16);
   face(.696,r,0x827a6b);face(.785,r*.89,0x562a22);face(.872,r*.69,0x23292b);
   for(let j=0;j<5;j++){
    const a=j*pi/5,k=r*.79*Math.cos(a),b=r*.79*Math.sin(a);
    h.rod([x+.962*s,r+k,z+v+b],[x+.962*s,r-k,z+v-b],.049,red);
   }
   face(.961,r*.22,stone);
  }
 };
 box(0,1.37,0,2.5,.27,12.5,black);
 h.rod([x,2.51,z-2.55],[x,2.51,z+5.31],1,iron,'paint',24);
 for(const d of [-1.42,.34,1.87,3.5,4.95])h.rod([x,2.51,z+d],[x,2.51,z+d+.084],1.032,black,'paint',24);
 h.rod([x,2.51,z+5.31],[x,2.51,z+5.44],.863,black,'paint',24);
 h.rod([x,2.51,z+5.4],[x,2.51,z+5.49],.206,brass,'paint',12);
 h.ball(x,3.36,z+5.51,.207,.201,.116,cream,'glow');
 h.cyl(x,3.84,z+4.24,.274,1,black,'paint',12,.392);
 h.cyl(x,4.31,z+4.24,.405,.141,iron);
 for(const d of [-1,.75,2.8]){
  h.cyl(x,3.54,z+d,.348,.46,iron);
  h.ball(x,3.79,z+d,.355,.245,.355,iron);
 }
 box(0,2.61,-4,2.76,2.62,3.16,iron);
 box(0,4,-4,3,.184,3.55,black);
 box(0,1.04,6,2.89,.445,.31,red);
 for(const s of pair){
  box(s*1.39,3.12,-4,.06,.93,1.68,black);
  for(const d of [-4.44,-3.61])box(s*1.43,3.11,d,.03,.79,.69,0x778589);
  h.rod([x+s*1.22,2.56,z-2.51],[x+s*1.22,2.56,z+4.96],.036,brass);
  for(let j=0;j<6;j++)box(s*1.07,2.55,-2.1+j*1.33,.37,.068,.069,black);
  h.rod([x+s*1.097,.57,z-1.41],[x+s*1.097,.57,z+2.45],.07,stone);
  h.rod([x+s*1.198,.57,z+.55],[x+s*1.198,1.09,z+3.85],.084,stone);
  h.rod([x+s*.953,1.04,z+5.86],[x+s*.953,1.04,z+6.36],.198,black);
 }
 for(const d of [-1.41,.52,2.45])axle(d,.858);
 for(const d of [-4.47,4.29,5.39,-7.22,-8.62,-11.04,-12.52])axle(d,.454);
 box(0,1.84,-9.98,2.89,1.84,6.21,iron);
 for(let j=0;j<8;j++)h.ball(x+Math.sin(j)*.43,2.75,z-7.78-j*.58,.87,.34,.62,black);
 for(const s of pair)box(1.39*s,2.93,-10,.12,.65,6.11,iron);
}
export function coach(h,x,z,n,inside=false){
 const b=(u,y,v,w,H,D,c,k)=>h.box(x+u,y,z+v,w,H,D,c,k);
 b(0,1.02,0,2.98,.31,18.36,black);
 b(0,1.174,0,2.89,.054,18.19,wood);
 b(0,3.91,0,3.12,.284,18.95,slate);
 b(0,4.093,0,2.69,.195,18.71,iron);
 for(const s of pair){
  const door=inside&&s===-1;
  b(1.432*s,1.66,door?.68:0,.12,1.02,door?17.11:18.47,green);
  b(1.432*s,3.51,0,.12,.56,18.49,green);
  for(const y of [1.39,2.083,3.29])b(1.498*s,y,door?.68:0,.03,.049,door?17:18.36,brass);
  b(0,2.41,s*9.13,2.87,2.66,.156,green);
  b(0,2.37,s*9.22,1.19,2.33,.13,black);
  for(const d of [-6.93,-5.27,5.27,6.93])h.rod([x+s*.682,.427,z+d],[x+s*.8,.427,z+d],.418,black,'paint',12);
  for(let j=-6;j<=6;j++){
   const u=1.439*s,v=j*1.21;
   b(u,2.64,v-.594,.11,1.25,.132,green);
   if(!inside)b(u,2.69,v,.061,1.07,1.1,n?0xd6a864:slate,n?'glow':'paint');
   b(u,3.039,v,.116,.042,1.11,wood);
   if(inside){
    b(.954*s,1.65,v,.866,.14,.51,wood);
    b(.954*s,2.009,v+.231,.866,.705,.081,wood);
    b(1.178*s,3.367,v,.488,.051,1.202,brass);
    if(s===1&&j%3===0)h.ball(x,3.617,z+v,.16,.132,.16,cream,'glow');
   }
  }
  for(const k of pair){
   if(door&&k===-1)continue;
   b(1.436*s,2.57,k*8.46,.135,2.38,1.33,wood);
   b(1.516*s,2.78,k*8.46,.05,.87,.794,slate);
   b(1.552*s,1.019,k*8.46,.31,.101,1.1,black);
  }
 }
}
export function platform(h,x,z,len,width,height=4.6,cover){
 h.box(x,.302,z,width,.718,len,stone);
 for(const k of pair)h.box(x+k*(width/2-.14),.68,z,.23,.064,len,light);
 if(cover){
  const {length:l,width:w}=cover;
  h.box(x,height,z,w,.28,l,slate);
  h.box(x,height+.15,z,w*.6,.152,l-.09,iron);
  for(const s of pair){
   const u=x+s*(w/2-.21);
   h.box(u,height-.17,z,.21,.26,l,wood);
   for(let j=-7;j<=7;j+=.25)h.box(u+s*.1,height-.33,z+j,.107,.24,.118,light);
   for(const t of [-6.8,-2.3,2.3,6.8]){
    h.box(u,2.49,z+t,.135,3.86,.135,light);
    for(const k of pair)h.rod([u,3.18,z+t],[u,4.32,z+t+k*1.09],.067,light);
   }
  }
  plate(h,x,3.96,z+l*.5,2.47,.594,'天通庵',0,black,light);
  return;
 }
 h.box(x,height,z,width+.67,.281,len-2.9,slate);
 h.box(x,height+.15,z,width*.52,.152,len-2.99,iron);
 for(let j=5;j<len-2;j+=10){
  const v=z-len*.5+j;
  h.cyl(x,height/2,v,.114,height,iron);
  for(const s of pair){
   h.rod([x,height-1.6,v],[x+s*width*.406,height-.142,v],.078,iron);
   h.ball(x+1.67*s,height-.26,v,.133,.138,.133,cream,'glow');
  }
 }
}
export function signal(h,x,z){
 h.cyl(x,3.45,z,.081,6.9,iron);h.cyl(x,.5,z,.22,1,iron);
 h.box(x,5.63,z,2.1,.19,.953,iron);
 for(const k of pair){
  h.cyl(x+k*.93,6.3,z,.068,3.5,iron);
  h.box(x+k*1.56,7.11,z,1.23,.244,.095,red);
  h.box(x+k*1.77,7.11,z+.05,.156,.254,.038,light);
  h.ball(x+k*.93,7.11,z+.097,.146,.146,.091,0xff9a48,'glow');
 }
}
export function luggage(h,x,y,z){
 for(let j=0;j<3;j++){
  h.box(x,y+.161+j*.323,z,.807,.31,.49,j===1?wood:0x5f3623);
  for(const s of pair)h.box(x+s*.28,y+.161+j*.323,z,.048,.318,.5,brass);
 }
}
export function trolley(h,x,z,y=0){
 h.box(x,y+.53,z,1.3,.18,2.81,wood);
 for(const s of pair)for(const j of pair){
  h.rod([x+s*.5,y+.26,z+j],[x+s*.69,y+.26,z+j],.25,iron);
  h.cyl(x+s*.54,y+.838,z+j,.046,.78,iron);
 }
 for(const k of pair)luggage(h,x,y+.624,z+.53*k);
}
export function track(h,x,z,len){
 h.box(x,-.109,z,3.58,.113,len,stone);
 for(let i=.34;i<len;i+=.782)h.box(x,-.041,z+i-len/2,2.61,.109,.206,wood);
 for(const k of pair)h.box(x+k*.7175,.031,z,.11,.082,len,iron);
}

// Track-facing station frontage shared by the outside world and the
// walkable hall. When seen from inside, the west concourse is continuous
// with the first platform. One vehicle has a fitted passenger compartment.
function vapour(h,x,y,z,night){
 if(typeof document==='undefined')return;
 const map=illustration(96,96,c=>{
  const g=c.createRadialGradient(48,48,3,48,48,48);
  g.addColorStop(0,'rgba(255,255,255,.86)');g.addColorStop(.41,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=g;c.fillRect(0,0,96,96);
 });
 for(let i=0;i<13;i++){
  const puff=new T.Sprite(new T.SpriteMaterial({map,transparent:true,color:night?0xadb2b4:0xe5dfd1,depthWrite:false}));
  h.root.add(puff);
  h.animate(t=>{
   const v=(t*.313+i/13)%1,s=1.03+v*4.29;
   puff.position.set(x+2.5*v*v+v*.56*Math.sin(i*11),y+v*6.86,z+v*.78*Math.sin(i));
   puff.scale.set(s,s,1);puff.material.opacity=(1-v)**1.33*Math.min(1,v*19)*.62;
  });
 }
}
export function northYard(h,night,inside=false){
 vapour(h,-22.5,4.45,52.76,night);
 h.box(1,-.157,81,146,.156,258,0x968877);
 h.box(0,-.098,28,105,.137,34.5,0xb4a486);
 h.box(-20,-.118,45,87,.178,7,stone);
 for(const x of northPlatforms)platform(h,x,128,165,7.7);
 for(const x of [-61,-44,-39.5,-22.5,-18,-4]){
  track(h,x,130,166);
  h.box(x,.57,47.2,3.11,.33,.32,red);
  for(const k of pair)h.rod([x+k*.76,.1,49],[x+k*.76,.89,47.1],.088,black);
 }
 for(const x of [-48,-27,-6])signal(h,x,58);
 for(const x of [-32,-11]){
  h.box(x,3.6,48,4.43,.97,.138,wall);
  plate(h,x,3.61,47.914,4.17,.805,'上海北站',pi,black,light);
 }
 for(let i=0;i<5;i++){
  coach(h,-4,58.24+i*18.95,night,inside&&i===0);
  coach(h,-39.5,59+i*18.95,night);
 }
 locomotive(h,-4,157);locomotive(h,-39.5,157.6);
 // Turn the arriving locomotive to face the station.
 const inbound=railwayKit();
 locomotive(inbound,0,0);
 for(let i=0;i<4;i++)coach(inbound,0,-23.4-i*18.95,night);
 const lead=finish(inbound);lead.rotation.y=pi;lead.position.set(-22.5,0,57);h.root.add(lead);
 // East loading bays, shunting office, porters' carts and bag room.
 for(const x of [-56,-47,-38]){
  track(h,x,-41,111);
  for(let i=0;i<5;i++){
   h.box(x,1.91,-1-12*i,2.7,2.46,10.9,0x64452f);
   h.box(x,3.15,-1-12*i,2.92,.2,11.19,black);
   for(const k of pair)h.rod([x-1,.45,-1-12*i+3.61*k],[x+1,.45,-1-12*i+3.61*k],.456,black);
  }
 }
 h.box(-38,2.02,19,10,4.13,11,wall);canopy(h,-38,24.41,11,.97,3.87);
 plate(h,-38,3,24.59,6,.91,'三等候車室');
 for(const x of [-40,-36])panes(h,x,1.51,24.49,2.52,1.93,night);
 h.box(22,2.04,26,15.5,4.17,23.91,wall);
 h.box(22,4.21,26,16.49,.39,24.33,slate);
 for(const s of pair)panes(h,22+4.92*s,2,38,2.56,2.36,night);
 h.box(22,1.44,38.02,3.74,3,.18,wood);
 plate(h,22,3.35,38.18,5.13,.73,'行李房');
 // Planting strips with circulation space on both sides of the building.
 for(const [x,z,w,d] of [[-30,29,18,4],[3,-46,39,9],[18,78,14,21]]){
  h.box(x,.07,z,w,.23,d,wall);
  h.box(x,.19,z,w-.51,.09,d-.42,0x495932);
  for(const k of pair)h.ball(x+k*w*.31,.59,z,.83,.84,1.3,0x354d26);
 }
 for(const [x,z]of [[11,37],[-19,24],[3,52]])trolley(h,x,z);
 for(const x of [-19,9,24])for(const z of [18,41]){
  h.cyl(x,3,z,.077,6,iron);
  h.cyl(x,.49,z,.181,1.11,iron);
  h.ball(x,6.1,z,.289,.308,.289,night?cream:light,'glow');
 }
}
function localHouse(h,n,span,sign,small=false){
 const depth=small?10:17;
 h.box(0,2.63,0,span,5.44,depth,wall);
 h.box(0,.425,0,span+.17,.97,depth+.14,brickTint);
 h.box(0,.93,0,span+.28,.13,depth+.26,stone);
 h.box(0,7.63,0,span+.22,.17,.34,red);
 for(const s of pair){
  const x=s*(span*.5-3.42);
  h.box(x,7.38,-1,.68,2.15,.68,brickTint);h.box(x,8.46,-1,.81,.2,.81,stone);
  for(let i=-1;i<=1;i++)panes(h,span*.5*s,2.26,i*depth*.29,1.92,2.49,n&&!i,s*pi/2);
  for(const v of pair){
   h.rod([span*.5*s,7.62,0],[span*.5*s,5.26,depth*.5*v],.128,wood);
   h.box(s*(span*.5-.16),2.54,v*depth*.5,.35,5.19,.29,brickTint);
  }
  for(let j=1;j<=10;j++)h.box(0,7.63-.229*j,s*depth*j*.05,span,.069,.081,wood);
 }
 for(const s of pair){
  h.quad([-span/2,5.34,s*depth/2],[span/2,5.34,s*depth/2],[span/2,7.63,0],[-span/2,7.63,0],red);
  const x=span*s/2;
  h.quad([x,5.32,-depth/2],[x,5.32,depth/2],[x,7.63,0],[x,7.63,0],wall);
  h.box(0,5.37,s*depth/2,span+.9,.2,1.07,wood);
  for(let j=1;j<span/8;j++)panes(h,s*j*3.74,2.39,depth/2,2.09,2.75,n&&j%3===0);
 }
 h.box(0,1.68,depth/2,3.18,3.5,.21,wood);
 for(const s of pair){
  panes(h,.74*s,2.41,depth/2+.17,1.15,1.38,n);
  h.box(.168*s,1.44,depth/2+.234,.055,.49,.065,brass);
  h.box(2.13*s,2.18,depth/2+.14,.857,1.29,.091,wood);
  h.box(2.13*s,2.18,depth/2+.2,.77,1.19,.041,light);
  for(let j=-3;j<=3;j++)h.box(2.13*s,2.19+j*.128,depth/2+.23,.57,.027,.021,j===3?red:slate);
 }
 const posts=small?4:8,z=depth/2+2.1;
 for(let j=0;j<posts;j++){
  const x=span*.81*(j/(posts-1)-.5);
  h.box(x,1.97,z,.157,3.93,.157,wood);
  h.box(x,.36,z,.33,.76,.33,stone);
  for(const s of pair)h.rod([x,2.98,z],[x+s*.814,3.86,z],.077,wood);
  if(j%2===0)h.ball(x,3.51,z-.54,.164,.211,.164,n?cream:light,n?'glow':'paint');
 }
 canopy(h,0,depth/2+.95,span*.86,2.89,3.93);
 plate(h,0,4.64,depth/2+.14,7.25,1.13,sign,0,iron,light);
}
function south(h,n){
 for(const x of [-26,0,26]){
  const w=x?16:29;
  h.box(x,x?2.55:4,0,w,x?5.29:8.19,18,x?brickTint:wall);
  h.box(x,x?5.34:8.06,0,w+.77,.39,18.58,slate);
  for(const j of [-1,0,1]){
   if(x||j)panes(h,x+4.52*j,2.51,9,2.1,2.92,n);
   if(!x)panes(h,x+7*j,6.22,9,2.29,2.58,n&&j!==0);
  }
  if(x)h.box(x*.636,3.76,0,4.7,.26,12.33,slate);
 }
 for(const x of [-10.73,10.73,0])arch(h,x,9.58,1.57,2.26,4.08,false,n);
 canopy(h,0,10.33,26.76,3.51,4.33);
 for(let i=-3;i<=3;i++)h.cyl(4.22*i,2.21,11.49,.107,4.47,iron);
 plate(h,0,7.03,9.39,9,1.53,'上海南站',0,light,red);
 h.box(0,-.083,29,96,.08,39,stone);
 h.box(-77,-.153,-35,254,.154,91,greyYard);
 // Pedestrian overpass between the three platform canopies.
 h.box(7,7.38,-35,4.2,.53,61,slate);
 for(const s of pair){
  h.box(7+s*2,8.7,-35,.14,.19,61,iron);
  for(let j=0;j<40;j++)h.cyl(7+s*2,8.03,-5-1.49*j,.043,1.24,iron);
 }
 for(const z of southPlatforms){
  for(const s of pair)h.cyl(7+s*1.76,3.8,z,.23,7.12,iron);
  for(let i=0;i<36;i++)h.box(9.1+.31*i,7.58-i*.193,z,.34,.204,3.36,stone);
  for(const s of pair)h.rod([9,8.66,z+s*1.64],[20.25,1.75,z+s*1.64],.071,iron);
 }
 h.cyl(37,5.31,-17,2.38,10.91,brickTint);
 h.cyl(37,12.23,-17,3.58,3.44,slate);
 h.cyl(37,14.83,-17,3.85,1.94,iron,'paint',16,0);
 trolley(h,-22,21);trolley(h,17,26);
}
const brickTint=0x98523c,greyYard=0x837967;
function railwayKit(){
 return hall(new Map([['paint',new T.MeshLambertMaterial()],['glow',new T.MeshBasicMaterial({toneMapped:false})]]));
}
function finish(h){
 h.finish();
 for(const o of h.root.children)if(o.isMesh&&!o.material.isMeshBasicMaterial)o.castShadow=o.receiveShadow=true;
 return h.root;
}
// The smaller stations handled parcels in the open. Keep the main
// passage down the middle of the forecourt free.
function wayside(h,n){
 trolley(h,-7.78,13.42);luggage(h,-7.78,.65,13.1);
 for(const s of pair){
  const x=11.27*s;
  for(let i=0;i<8;i++){
   const z=8+2.5*i;
   h.box(x,.67,z,.16,1.33,.16,wood);
   if(i<7)for(const y of [.52,1.04])h.box(x,y,z+1.25,.077,.109,2.5,wood);
  }
  h.cyl(s*8.36,2.64,22,.085,5.38,iron);
  h.cyl(s*8.36,.6,22,.174,1.32,iron);
  h.rod([s*8.36,5.26,22],[s*7.62,5.08,22],.059,iron);
  h.cyl(s*7.62,5.03,22,.318,.19,green,'paint',12,.11);
  h.ball(s*7.62,4.86,22,.17,.19,.17,n?cream:light,n?'glow':'paint');
 }
 // Telegraph crossarms, porcelain insulators and spans with a small sag.
 for(let i=0;i<=4;i++){
  const z=28-22*i;
  h.cyl(23,3.79,z,.14,7.67,wood,'paint',8,.091);
  for(const y of [6.51,7.34]){
   h.box(23,y,z,2.23,.115,.122,wood);
   for(const s of pair){
    const x=23+s*.92;
    h.cyl(x,y+.15,z,.089,.23,light);
    if(i<4){
     const pt=k=>[x,y+.26-1.12*k*(1-k),z-22*k];
     for(let k=0;k<4;k++)h.rod(pt(k/4),pt((k+1)/4),.014,black);
    }
   }
  }
 }
 signal(h,23,-14);
 for(const [x,z] of [[-18,16],[-21,2],[-18,-14],[-28,-20],[-31,9],[29,-19],[31,13]]){
  h.cyl(x,2.75,z,.232,5.62,wood,'paint',8,.157);
  for(const s of pair)h.rod([x,3.15,z],[x+1.47*s,5.75,z+s],.123,wood);
  h.ball(x,7.1,z,3.11,3.12,2.64,0x52603a);
  for(const s of pair)h.ball(x+s*1.98,6.27,z+s*.86,2.43,2.47,2.67,s>0?0x455637:0x697243);
 }
}
function depot(stop,n){
 const q=stop.siteCenter,h=railwayKit();
 if(stop.railway==='north'){
  northHouse(h,n);northYard(h,n);
 }else if(stop.railway==='south'){
  south(h,n);
  const k=railwayKit();
  for(const x of southPlatforms){
   platform(k,x,101,195,7.21);
   platform(k,x,-29,15,7.21);
  }
  for(const x of [-42,-26,-18]){
   track(k,x,81,239);
   for(let j=0;j<4;j++)coach(k,x,37+19*j,n);
  }
  locomotive(k,-42,118);
  finish(k).rotation.y=-pi/2;h.root.add(k.root);
 }else if(stop.railway==='west'){
  localHouse(h,n,q.w,'上海西站');
  h.box(0,-.086,12.7,61,.09,9,stone);
  for(let j=0;j<2;j++)luggage(h,-10+j,0,12);
  const k=railwayKit();
  platform(k,-15.15,0,116,6.83);
  finish(k).rotation.y=-pi/2;h.root.add(k.root);
 }else{
  localHouse(h,n,q.w,'天通庵站',true);
  h.box(0,-.083,22,24,.082,34,stone);platform(h,shelter.x,shelter.z,42,4.1,4.6,shelter);
  luggage(h,-7,0,8);wayside(h,n);
 }
 const root=finish(h);root.name=stop.label;root.userData.effects=h.animations;
 root.position.set(q.x,0,q.z);root.rotation.y=q.angle;
 return root;
}

function bridge(o,net){
 const h=railwayKit(),d=o.len+.8,wide=d>32,height=wide?4.94:1.46;
 h.box(0,-.38,0,d,.48,4.62,iron);
 const spans=Math.ceil(d/43),l=d/spans;
 for(let i=0;i<=spans;i++){
  const x=-d/2+l*i;
  h.box(x,-1.49,0,1.68,2.02,5.09,stone);
  h.box(x,-.68,0,2,.38,5.26,wall);
 }
 for(const s of pair){
  const z=s*2.01;
  for(let j=0;j<spans;j++){
   const pieces=Math.ceil(l/5.8),pitch=l/pieces;
   const top=k=>[j*l-d/2+pitch*k,.035+height*(k===0||k===pieces?.1:1),z];
   for(let k=0;k<pieces;k++){
    const a=top(k),b=top(k+1),x=(a[0]+b[0])*.5;
    // Never place a truss across a neighbouring road deck.
    if(net.support(o.x+Math.cos(o.angle)*x+Math.sin(o.angle)*z,o.z-Math.sin(o.angle)*x+Math.cos(o.angle)*z)>-pitch*.6)continue;
    h.rod(a,b,.132,iron);
    h.rod(a,[a[0],-.18,z],.092,iron);
    h.rod(k%2?a:b,[k%2?b[0]:a[0],-.18,z],.081,slate);
    if(wide&&k>0)h.rod(a,[a[0],a[1],-z],.101,iron);
   }
  }
 }
 const group=finish(h);
 group.position.set(o.x,0,o.z);group.rotation.y=o.angle;
 return group;
}
function stationLife(o,root){
 const party=new T.Group(),people=[];
 const list={
  north:[[9,22],[10,22],[4,15],[-3,16],[-18,31],[21,40],[-10,63],[-11,65]],
  south:[[-11,16],[2,16],[10,18],[16,23],[-19,20]],
  west:[[6,11],[-4,12],[12,13]],
  tiantong:[[-3,9],[1,9],[0,16],[14,-1,.665],[15,-3,.665],[14,1,.665],[-7,11]]
 }[o.railway];
 for(const [i,[x,z,y=0]]of list.entries()){
  const body=resident([3,6,4,8,7,13,9,15][i]);gait(body,0,0);
  body.position.set(x,z>53?.67:y,z);body.rotation.y=i%2?pi*.68:-pi*.72;
  party.add(body);people.push(body);
 }
 if(o.railway==='tiantong'){
  for(const x of [-7.3,6.8]){
   const cart=eraVehicle('rickshaw',2);
   cart.position.set(x,0,18.6);cart.rotation.y=x*.047;party.add(cart);
  }
 }
 if(o.railway==='north'||o.railway==='south'){
  const north=o.railway==='north';
  for(let i=0;i<6;i++){
   const car=eraVehicle(i<3?'rickshaw':'sedan',i+3);
   car.rotation.y=north?-1.32:-.27;
   car.position.set(north?(i<3?1.5:4):-27+i*4.55,0,north?65+i*3.4:34);
   party.add(car);
  }
 }
 root.add(party);
 return (near,t)=>{
  party.visible=near;
  if(!near)return;
  const last=people[2]??people[1],s=Math.sin(t*.23);
  const [x,z]=list[Math.min(2,list.length-1)];
  last.position.set(x+4.6*s,.01,z+1.5*Math.cos(t*.23));
  last.rotation.y=Math.atan2(4.6*Math.cos(t*.23),-1.5*s);
  gait(last,t*4.71,Math.hypot(1.05*Math.cos(t*.23),.345*s));
 };
}
// Only expand sleepers for nearby sections. A continuous phase keeps the
// pitch even where a long surveyed segment was split into render cells.
export function railWorks(scene,net,plots,night){
 const {sections,bridges,stops}=plots.tracks,live=new Map(),built=new Map(),spans=new Map();
 const shape=new T.BoxGeometry(2.63,.073,.214),timber=new T.MeshLambertMaterial({color:0x564236});
 const temp=new T.Object3D(),spacing=.83;
 function ties(o){
  const n0=Math.ceil(o.wake/spacing),n=Math.ceil((o.wake+o.len)/spacing)-n0;
  const g=new T.InstancedMesh(shape,timber,n);
  temp.rotation.y=o.angle;
  for(let j=0;j<n;j++){
   const d=(n0+j)*spacing-o.wake;
   temp.position.set(o.x+d*o.u,-.075,o.z+d*o.v);temp.updateMatrix();g.setMatrixAt(j,temp.matrix);
  }
  return g;
 }
 return (x,z,alt,t,traffic)=>{
  for(const o of sections){
   const close=alt<159&&(o.x-x+o.u*o.len*.5)**2+(o.z-z+o.v*o.len*.5)**2<(208+o.len*.5)**2;
   if(close&&!live.has(o)){
    const obj=ties(o);scene.add(obj);live.set(o,obj);
   }else if(!close&&live.has(o)){
    const obj=live.get(o);obj.removeFromParent();obj.dispose();live.delete(o);
   }
  }
  for(const o of bridges){
   const near=(o.x-x)**2+(o.z-z)**2<(583+alt)**2;
   if(near&&!spans.has(o)){
    const truss=bridge(o,net);spans.set(o,truss);scene.add(truss);
   }
   if(spans.has(o))spans.get(o).visible=near;
  }
  for(const o of stops){
   const d2=(o.base.x-x)**2+(o.base.z-z)**2;
   const view=d2<Math.min(1760,775+alt)**2,near=traffic&&d2<155**2&&alt<78;
   if(view&&!built.has(o)){
    const root=depot(o,night);scene.add(root);built.set(o,{root});
   }
   const group=built.get(o);
   if(!group)continue;
   group.root.visible=view;
   if(view&&d2<260**2)for(const fn of group.root.userData.effects)fn(t);
   if(near&&!group.life)group.life=stationLife(o,group.root);
   group.life?.(near,t);
  }
 };
}
