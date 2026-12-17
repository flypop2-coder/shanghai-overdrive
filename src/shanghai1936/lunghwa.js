import * as T from 'three';
import {hall} from './hall.js';
import {frame,tileMat,paving,eaves,gridWindow,plaque} from './market.js';
import {pi,pair,plate,panes,trolley,luggage,green,wood,slate,iron,light,red,wall,stone,cream} from './rail-buildings.js';
import {temple,airstrip,runwayLength,bank,halts,ground,schoolGarden,yard} from './lunghwa-plan.js';
import {pagoda,fair,monastery} from './longhua-temple.js';
import {douglas,amphibian,blades} from './lunghwa-aircraft.js';
import {resident,gait} from './citizens.js';

const ink=0x252c2d,navy=0x1c3846,grass=0x777749,bronze=0xaf7642,brick=0x934931;
const offset=(h,x,z,angle=0)=>frame(h,{x,z,angle,a:Math.cos(angle),b:-Math.sin(angle)});
function path(h,x,z,X,Z,w,y=-.053){
 const k=w*.5/Math.hypot(X-x,Z-z),a=(Z-z)*k,b=(x-X)*k;
 h.quad([x+a,y,z+b],[X+a,y,Z+b],[X-a,y,Z-b],[x-a,y,z-b],0xb4a790,'paving');
}
function gable(h,x,y,z,w,d,k,tint){
 for(const s of pair){
  h.quad([x-w/2,y,z+s*d/2],[x+w/2,y,z+s*d/2],[x+w/2,y+k,z],[x-w/2,y+k,z],tint);
  const u=x+w*s*.5;
  h.quad([u,y,z-d/2],[u,y,z+d/2],[u,y+k,z],[u,y+k,z],wall);
  for(const t of pair)h.rod([u,y,z+t*d/2],[u,y+k,z],.113,iron);
 }
 h.rod([x-w/2,y+k,z],[x+w/2,y+k,z],.147,iron);
}
function doorway(h,x,y,z,w){
 h.box(x,y+1.56,z,w,3.12,.154,wood);
 for(const s of pair){
  const a=x+w*s*.244;
  h.box(a,y+1.71,z+.082,w*.403,2.53,.114,navy);
  h.box(a,y+1.28,z+.149,w*.41,.16,.09,wood);
  h.box(a-s*.42,y+1.34,z+.204,.058,.401,.066,bronze);
 }
}
function ticketOffice(h,night){
 h.box(0,3.12,0,41,6.41,16,wall);
 for(const y of [.53,3.95,6.26])h.box(0,y,0,41.32,.37,16.32,stone);
 gable(h,0,6.43,0,42.19,16.73,2.36,slate);
 for(const j of pair){
  for(let i=0;i<5;i++){
   const x=j*(4.62+i*3.46);
   panes(h,x,2.14,8.06,2.44,2.46,night&&i!==1);
   panes(h,x,5.17,8.07,2.4,1.26,night);
   panes(h,x,2.14,-8.07,2.41,2.32,night,pi);
  }
  for(const z of [-5,0,5])panes(h,j*20.56,2.19,z,2.85,2.44,night,j*pi/2);
  for(const m of [4.23,11.6])h.cyl(j*m,1.94,12.14,.135,3.99,green);
  trolley(h,j*8.46,10.29);
 }
 h.box(0,4.021,10.48,25.4,.245,5.34,slate);
 h.box(0,3.962,13.07,25.56,.456,.176,light);
 h.box(0,5.61,12.52,15.2,2.76,.286,light);
 plate(h,0,6.02,12.707,11.58,1.43,'龍華水陸航空站',0,navy,light);
 h.sign(0,4.91,12.707,13.61,.715,'LUNG HWA   ·   SHANGHAI',navy,light);
 doorway(h,0,0,8.16,3.74);
 for(const s of pair){
  const name=s===1?'中國航空公司':'歐亞航空公司';
  plate(h,s*7.91,3.47,8.29,6.73,.77,name,0,cream,navy);
 }
 // Simple lattice radio mast, outside the ticket room.
 for(const s of pair)for(const a of pair){
  const p=(i,q=s)=>[18+q*(1-i*.067),6.3+i*1.74,a*(1-i*.067)];
  h.rod(p(0),p(13),.07,iron);
  for(let i=0;i<13;i++)h.rod(p(i),p(i+1,-s),.034,iron);
 }
 h.ball(18,29,0,.106,.117,.106,red,'glow');
}
function sheds(h,night){
 // The hangars and apron face the flying ground. Open ends reveal each
 // transverse truss, the work platforms and the sliding door tracks.
 h.box(0,-.089,46,148,.19,138,0x898681);
 h.box(0,5.54,-21,90,11.15,.84,0x897c68);
 for(let i=-3;i<=3;i++)panes(h,i*12.1,7.71,-20.42,9.87,2.42,night&&i%2===0);
 for(const k of pair){
  const x=k*22.55;
  for(const j of pair)h.box(x+j*22.22,5.31,0,.63,10.6,42.33,0x867863);
  gable(h,x,10.51,0,45.42,43.72,3.46,slate);
  for(let i=0;i<=7;i++){
   const a=x-21.62+i*6.19;
   h.rod([a,9.41,-20.9],[a,9.41,20.9],.153,iron);
   h.rod([a,10.39,-20.9],[a,13.78,0],.141,iron);h.rod([a,13.78,0],[a,10.39,20.9],.141,iron);
   for(let j=-4;j<4;j++){
    const z=5.18*j;
    h.rod([a,9.41,z],[a,13.71-Math.abs(z+5.18)*.155,z+5.18],.071,iron);
   }
  }
  for(const z of [-12,0,12]){
   h.cyl(x,9.34,z,.21,.44,iron);
   h.ball(x,8.99,z,.27,.19,.27,night?cream:light,night?'glow':'paint');
  }
  h.box(x,9.94,21.42,44.81,1.18,.32,wall);
  plate(h,x,9.92,21.64,17.49,1.09,k>0?'中國航空公司':'歐亞航空公司',0,ink,wall);
  for(const s of pair){
   const u=x+s*20.55;
   h.box(u,4.6,21.51,3.83,9.3,.31,slate);
   for(let j=-3;j<=3;j++)h.box(u+j*.46,4.6,21.71,.081,9.17,.09,iron);
   h.box(x+s*16.11,1.5,-11,4.05,.23,6.81,wood);
   for(let j=-2;j<=2;j++)h.cyl(x+s*16.11+j*.48,2.15,-11,.184,1.15,bronze);
  }
 }
 douglas(offset(h,-22,-2,.07),false);
 for(const s of pair){
  for(let j=0;j<4;j++){
   const p=-6+j*2.2;
   h.rod([18+3*s,1.88,p],[18+3*s,4.96,p],.099,iron);
   for(const y of [1.8,3.53,4.97])h.box(18+3*s,y,p,1.9,.146,2.29,wood);
  }
 }
 // One civil transport under overhaul is resting on trestles.
 h.rod([18,3.15,-14],[18,3.15,4],1.218,0xb9babc,'paint',22);
 for(let i=0;i<8;i++)for(const s of pair)h.box(18+1.214*s,3.24,-10+1.24*i,.058,.58,.56,slate);
 for(let j=0;j<4;j++){
  const z=29+j*18.2;
  h.box(0,.016,z,147,.009,.095,stone);
 }
 for(const x of [-67,-50,-33,-16,1,18,35,52,69])h.box(x,.019,48,.063,.01,130,stone);
 for(const x of [-34,24]){
  douglas(offset(h,x,43,-.61),false);trolley(h,x+9,43);trolley(h,x-9,51);
  h.cyl(x+10,.51,41,.33,1.04,bronze);h.cyl(x+10,.51,40,.33,1.04,slate);
 }
}
// An illustrative departure / arrival, independent of the timetable.
export function fieldMotion(time){
 const t=time%138;
 const inbound=t>69;
 const run=Math.max(0,(inbound?138-t:t)-7);
 const distance=run<=24?.94*run*run:541.44+45.12*(run-24);
 const lift=Math.max(0,distance-536);
 const turn=T.MathUtils.smoothstep(t,131,137);
 return {v:-535+distance,y:.018+lift*.104*(1-Math.exp(-lift/72)),
  pitch:(inbound?1:-1)*.105*T.MathUtils.smoothstep(distance,495,651),
  yaw:inbound?pi*(1+turn):0};
}
function flights(h,materials){
 const aircraft=hall(materials);douglas(aircraft,false,false);aircraft.finish();
 h.root.add(aircraft.root);
 const props=pair.map(s=>{
  const prop=hall(materials);blades(prop,0,0,0);prop.finish();
  prop.root.position.set(s*3.76,2.414,4.659);
  aircraft.root.add(prop.root);
  return prop.root;
 });
 let start;
 h.animate((t,traffic)=>{
  aircraft.root.visible=traffic;
  if(!traffic)return;
  start??=t;
  const {v,y,pitch,yaw}=fieldMotion(t-start);
  aircraft.root.position.set(0,y,v);
  aircraft.root.rotation.set(pitch,yaw,0,'YXZ');
  for(const prop of props)prop.rotation.z=t*37.25;
 });
}
function runway(h,night){
 const len=runwayLength;
 h.box(0,-.11,0,179,.164,len+51,grass);
 // Grass/rolled earth rather than the post-war concrete strip.
 for(let i=0;i<9;i++)h.box(8*i-32,-.044,0,8,.089,len,[0x978459,0x978758,0x98875a][i%3]);
 for(const k of pair){
  for(const dx of [12,13.6,15])h.box(k*dx,.004,0,.53,.009,len-44,0x907e55);
  for(let z=-600;z<=600;z+=60){
   h.box(k*38,.21,z,1.13,.42,.81,wall);
   if(night)h.ball(k*38,.45,z,.093,.12,.098,0xf8b968,'glow');
  }
  h.box(0,.011,k*567,25,.023,2.13,light);
  h.box(0,.011,k*555,1.93,.023,22.7,light);
 }
 const x=54,z=-495;
 h.cyl(x,4.3,z,.11,8.6,iron);
 h.cyl(x,.28,z,.44,.573,stone);
 const cloth=new T.Group();cloth.position.set(x,8.39,z);
 for(let i=0;i<6;i++){
  const k=1-i*.11;
  const ring=new T.Mesh(new T.CylinderGeometry(.412*(k-.11),.412*k,.829,14,1,true),
   new T.MeshLambertMaterial({color:i%2?wall:0xae522e,side:T.DoubleSide}));
  ring.rotation.z=-pi/2-.08-i*.049;ring.position.set(.78*i+.45,-.033*(i+1)**2,0);cloth.add(ring);
 }
 h.root.add(cloth);h.animate(t=>{cloth.rotation.y=.68+.216*Math.sin(.58*t);cloth.rotation.z=.035*Math.sin(3.65*t)+.046*Math.sin(t);});
}
function riverLanding(h,night){
 h.box(0,-.117,-4,6,.452,9.52,stone);
 for(let i=0;i<61;i++)h.box(0,.077,.26*i-.97,3.94,.131,.245,i%3?wood:0x805133);
 for(const s of pair){
  for(let z=-1;z<15;z+=2)h.cyl(s*1.87,.543,z,.062,1.06,iron);
  h.box(s*1.87,1.06,6.4,.084,.093,15,iron);
  h.box(s*12,-.173,17,11.74,.53,7.71,ink);
  for(let j=0;j<3;j++){
   const x=s*(6+j*5);
   h.cyl(x,.432,20,.184,.678,iron);h.cyl(x,.803,20,.256,.134,iron);
  }
  h.cyl(s*6,2.15,13.98,.083,4.19,iron);
  h.ball(s*6,4.37,13.98,.268,.337,.261,night?cream:wall,night?'glow':'paint');
 }
 for(let i=0;i<31;i++)h.box(0,.083,13.01+i*.259,36,.118,.247,i%5===0?0x775035:wood);
 h.box(0,-.193,17,35.74,.477,7.82,iron);
 plate(h,6,2.8,13.77,5.13,1.11,'水上飛機碼頭',pi,ink,wall);
 for(let i=0;i<6;i++)luggage(h,8+i*1.26,.146,17.59);
 for(const k of pair)h.rod([k*6,.64,20],[k*3-.9,.69,28],.029,wood);
}

function depot(h,night,west){
 const w=west?44:36,d=west?13:10,t=d/2,dist=west?28:30.63;
 const v=-dist+5.22;
 h.box(0,.264,v,130,.748,5.36,stone);
 h.box(0,.613,v-2.53,130,.071,.281,light);
 const start=v+2.68;
 h.box(0,.255,(start+t)*.5,42,.77,t-start,stone);
 for(let i=0;i<5;i++)h.box(0,.54-i*.15,t+(i+.5)*.916,42,.2,.916,stone);
 h.box(0,3.11,0,w,5.1,d,west?brick:wall);
 gable(h,0,5.61,0,w+1,d+1.46,west?3.11:2.12,slate);
 for(const s of pair){
  h.box(0,4.61,s*(t+1.87),w+.06,.276,4.72,slate);
  for(let j=-3;j<=3;j++){
   const x=j*w/7;
   if(j!==0)panes(h,x,2.46,s*(t+.04),2.57,2.348,night&&j!==2,s<0?pi:0);
   h.box(x+1.71,2.48,s*(t+3.87),.153,4.17,.153,wood);
  }
  trolley(h,s*11,v+.18,.65);
  for(let i=-4;i<5;i++)h.box(i*10,2.58,v+2.11,.163,4.32,.168,iron);
  plate(h,s*42,3.08,v+.42,4.7,.956,west?'新龍華':'龍華',pi,ink,light);
  for(const k of pair)h.cyl(s*42+k*1.97,1.78,v+.41,.089,2.49,iron);
 }
 doorway(h,0,.647,t+.105,2.62);
 h.box(0,4.792,v,85,.215,5.9,slate);
 plate(h,0,5.22,t+4.34,5.91,1.53,west?'新龍華站':'龍華站',0,ink,light);
 if(west)for(const sign of pair){
  for(let i=0;i<6;i++)h.box(sign*(28+i*4.29),.88,v+.11,3.68,.48,1.28,wood);
 }
}
function garden(h,night){
 h.box(0,-.126,.6,72,.276,36.1,0x64703d);
 for(const s of pair){
  h.box(36*s,1.14,.6,.31,2.28,36.19,wall);
  h.box(36*s,2.32,.6,.513,.19,36.61,slate);
  h.box(19.34*s,1.06,18.6,33.4,2.13,.265,wall);
  h.box(19.34*s,2.19,18.6,33.58,.173,.448,slate);
  for(let j=0;j<7;j++){
   const x=s*(2.62+j*5.56);
   h.box(x,1.26,18.6,.36,2.59,.39,stone);
   h.box(x,2.59,18.6,.531,.19,.539,slate);
   if(j===6)continue;
   h.box(x+s*2.78,1.4,18.76,3.17,.83,.1,green);
   for(let k=-5;k<=5;k++)h.box(x+s*2.78+k*.268,1.4,18.83,.057,.83,.047,wall);
  }
 }
 h.box(0,.019,15,5.22,.014,7.33,stone);
 const kiosk=offset(h,22.35,-21);
 kiosk.box(0,-.16,0,7.68,.36,8.45,stone);
 for(const s of pair)for(const k of pair)kiosk.cyl(3.47*s,1.84,3.71*k,.18,3.72,wood);
 eaves(kiosk,0,3.65,0,9.63,9.66,2.61,'hip',1);
 for(const y of [.33,.846]){
  kiosk.box(0,y,-3.72,6.83,.091,.13,wood);
  for(const s of pair)kiosk.box(3.46*s,y,0,.138,.091,7.36,wood);
 }
 for(let j=-6;j<=6;j++)kiosk.box(.52*j,.59,-3.72,.081,.612,.093,wood);
 h.box(0,3.631,0,48,7.41,23,wall);
 eaves(h,0,7.41,0,49.27,24.92,2.35,'hip',1);
 h.box(0,3.81,12,48.25,.36,1.83,slate);
 for(let i=-5;i<=5;i++){
  for(const y of [1.91,5.71])gridWindow(h,i*4.28,y,11.52,2.38,2.52,night&&i%3,2);
  h.cyl(i*4.26+1.75,1.96,12.77,.136,3.89,wood);
 }
 doorway(h,0,.11,11.86,2.93);plaque(h,0,3.19,12.91,'惠家花園',3.17,.79);
 for(const k of pair)for(let j=0;j<11;j++){
  const x=k*(3.45+j*1.82);
  h.ball(x,.32,15,.93,.61,.88,0x50642a);
  for(let i=-1;i<=1;i++)h.ball(x+.42*i,.86,15.56,.17,.15,.18,i?0xb06b59:light);
 }
}

const groups=[
 ['塔与牌坊',temple,pagoda,870],['山门与中轴',temple,monastery,525],
 ['三月庙市',temple,fair,386],['龙华站',halts.longStation,(h,n)=>depot(h,n,false),468],
 ['新龙华站',halts.newStation,(h,n)=>depot(h,n,true),468],
 ['龙华飞行场',airstrip,runway,1010],['龙华机场',yard,ticketOffice,510],
 ['龙华机库',ground,sheds,635],['水上航空站',bank,riverLanding,498],
 ['惠家花园',schoolGarden,garden,404]
];
const visitors={
 '三月庙市':boothVisitors(),
 '山门与中轴':[[-4.11,-23],[3.82,-63],[5.57,-64],[-6.95,-108],[7.51,-96],[11.72,-91],[-6.94,-133]],
 '龙华站':[[-5,12],[1,16],[6,-25,.65]],'新龙华站':[[4,14],[-3,-21,.65],[9,-24,.65]],
 '龙华机场':[[4,15],[-8,18],[7,24],[-5,23]],'龙华机库':[[34,48],[-33,39],[16,6]],
 '水上航空站':[[1,10,.16],[6,19,.16],[-9,15,.16]]
};
function boothVisitors(){
 return Array.from({length:21},(_,i)=>[-77+i*6.69,i%4===0?11.16:17.59+(i%4)*.783,.035]);
}
function actors(root,tag){
 const set=new T.Group();root.add(set);
 for(const [i,[x,z,y]]of visitors[tag].entries()){
  const a=resident([7,6,1,9,4,11,8,0,2,12][i%10]);
  a.position.set(x,y??(tag==='山门与中轴'?.62:0),z);
  a.rotation.y=(tag==='三月庙市'&&z<14?0:pi)+(i%7-3)*.22;
  gait(a,0,0);set.add(a);
 }
 return set;
}
export function lunghwa(scene,plots,night){
 const cache=new Map(),materials=new Map([['paint',new T.MeshLambertMaterial()],['glow',new T.MeshBasicMaterial({toneMapped:false})]]);
 function make(tag,q,build){
  if(!materials.has('tiles')){
   materials.set('tiles',tileMat());materials.set('paving',paving());
  }
  const h=hall(materials);
  const walk=plots.lung.sites.find(o=>o.label===tag)?.walk;
  if(walk&&tag!=='龙华机库'&&tag!=='龙华飞行场'){
   const x=walk.x-q.x,z=walk.z-q.z;
   path(h,x*q.a+z*q.b,z*q.a-x*q.b,(x+walk.u*walk.len)*q.a+(z+walk.v*walk.len)*q.b,
    (z+walk.v*walk.len)*q.a-(x+walk.u*walk.len)*q.b,walk.width*1.89);
  }
  build(h,night);h.finish();
  h.root.name=tag;h.root.position.set(q.x,0,q.z);h.root.rotation.y=q.angle;
  if(tag==='龙华飞行场')flights(h,materials);
  if(tag==='水上航空站'){
   const seaplane=hall(materials);amphibian(seaplane);seaplane.finish();h.root.add(seaplane.root);
   h.animate(t=>{
    seaplane.root.position.set(0,.012+.042*Math.sin(t*1.23),27.5+.09*Math.sin(.78*t));
    seaplane.root.rotation.set(.018*Math.sin(.913*t),-pi/2+.019*Math.sin(.61*t),.013*Math.sin(t*1.34));
   });
  }
  h.root.traverse(m=>{
   if(m.isMesh&&!m.material.isMeshBasicMaterial)m.castShadow=m.receiveShadow=true;
   if(m.isMesh&&!m.isInstancedMesh&&m.material.map===materials.get('paving').map){
    const {position,uv}=m.geometry.attributes;
    for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/4.67,position.getZ(i)/4.67);
   }
  });
  cache.set(tag,h);scene.add(h.root);return h;
 }
 return (x,z,alt,t,traffic)=>{
  for(const [tag,q,build,range]of groups){
   const d=(q.x-x)**2+(q.z-z)**2,visible=d<Math.min(1700,range+alt)**2;
   const h=cache.get(tag)||(visible&&make(tag,q,build));
   if(!h)continue;
   h.root.visible=visible;
   if(!visible)continue;
   for(const fn of h.animations)fn(t,traffic);
   const local=traffic&&d<222**2&&alt<78;
   if(local&&visitors[tag]&&!h.people)h.people=actors(h.root,tag);
   if(h.people)h.people.visible=local;
  }
 };
}

