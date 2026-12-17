import * as T from 'three';
import {hall,illustration} from './hall.js';
import {black,brass,ivory,walnut,milk,pot} from './fittings.js';
import {pillarBox} from './postal.js';
import {print,playbill} from './stationery.js';

function bicycle(h,x,z){
 const p=(u,y)=>[x+u,y,z],line=(a,b,r=.022,c=black)=>h.rod(p(...a),p(...b),r,c,'metal',6);
 for(const k of [-1,1]){
  const pt=j=>[k*.548+.357*Math.cos(j*Math.PI/12),.369+.357*Math.sin(j*Math.PI/12)];
  for(let j=0;j<24;j++){
   line(pt(j),pt(j+1),.022);
   if(j%2===0)line([k*.548,.369],pt(j),.006,0xbab4a1);
  }
 }
 for(const [a,b]of [[[-.548,.369],[-.119,.299]],[[-.548,.369],[-.244,.877]],[[-.119,.299],[-.244,.925]],[[-.119,.299],[.389,.756]],[[.389,.756],[.548,.369]],[[-.244,.85],[.328,.85]],[[.389,.756],[.297,1.066]],[[.297,1.066],[.174,1.099]]])line(a,b);
 h.box(x-.267,.927,z,.254,.08,.165,walnut);
 h.box(x+.18,1.098,z,.06,.041,.449,black);
 h.box(x-.632,.938,z,.589,.311,.474,0x355246);
 h.box(x-.632,1.094,z,.61,.049,.488,0x152d24);
 h.sign(x-.632,.937,z+.244,.347,.142,'政 郵',ivory);
}
function entrance(h,v,night){
 const {box,sign,ball,cyl}=h;
 const depth=v.reach-.54;
 const cable=v.id==='cable',post=v.id==='postal',home=v.id==='bourgogne',show=v.id==='greatworld';
 const tint=show?0x9a281f:0x24493e,light=night?milk:ivory;
 if(home){
  for(const k of [-1,1]){
   const x=k*3.761;
   box(x,1.712,1.015,.779,1.55,.096,walnut);
   sign(x,1.71,1.076,.568,1.426,k<0?'亞爾培路':'步高里',ivory);
   box(-4.588,2.686,-8.29+k*.738,.813,.061,.073,walnut);
   ball(-4.11,2.41,-8.29+k*.738,.206,.274,.205,0xff5031,'glow');
   cyl(-4.11,2.097,-8.29+k*.738,.039,.226,brass);
  }
  return;
 }
 box(0,-.087,depth/2,9.26,.12,depth,0x938671);
 if(show){
  box(-4.278,1.531,1.798,1.667,2.98,.188,walnut,'wood');
  print(h,-4.278,1.554,1.902,1.583,2.681,playbill);
 }
 for(let j=-4;j<=4;j++)for(let i=0;i<4;i++)box(j*1.02,-.034,(i+.5)*depth/4,1.01,.065,depth/4-.019,(i+j)%2?0xac9f8b:0xa99a85);
 if(post){
  pillarBox(h,-3.54,1.994);bicycle(h,3.997,2.144);
  sign(0,4.785,.238,3.051,.572,'局 總 政 郵',light,tint);
  sign(0,4.24,.238,2.985,.35,'POST  OFFICE',light,tint);
 }else if(!show){
  pot(h,-3.65,0,1.86,.382);pot(h,3.65,0,1.86,.382);
  if(cable)sign(0,3.912,.787,3.367,.376,'CABLE  OFFICE',light,tint);
  else sign(0,4.845,.411,2.761,.431,'室 列 陳',light,tint);
 }
 for(const k of [-1,1]){
  // Keep the two sign bases behind the through sidewalk and outside
  // the opening on both sides, including the curved entertainment hall.
  const x=k*2.267,z=show?1.326:1.851;
  box(x,.128,z,.885,.25,.692,walnut);
  box(x,1.23,z,.852,2.177,.169,walnut);
  box(x,1.32,z+.107,.788,1.913,.055,brass,'metal');
  box(x,1.32,z+.146,.731,1.84,.05,tint);
  const words=cable?(k<0?'收發電報':'中外電報'):post?(k<0?'本埠信函':'郵票發售'):show?(k<0?'飛球雜技':'奇妙鏡影'):(k<0?'飛禽走獸':'陶器瓷器');
  for(let i=0;i<4;i++)sign(x,1.933-i*.416,z+.183,.451,.428,words[i],light);
  ball(x,2.389,z,.123,.128,.123,light,'glow');
  if(show){
   ball(x,3.591,1.55,.387,.451,.387,0xe84c2b,'glow');
   cyl(x,3.007,1.55,.072,.316,brass);
   cyl(x,4.151,1.55,.022,.306,black);
  }
 }
}

export function streetside(scene,venues,night){
 for(const v of venues){
  if(v.exhibition||v.futan||v.weihai||v.joffre||v.baxian||v.museum||v.jess||v.huxi||v.wayside||v.pootung||v.foochow||v.kiangse||v.works||v.mercier||v.wen||v.koukaza||v.ferguson||v.westEnd||v.nantao||v.hongkew||v.creek||v.id==='palace'||v.retail||v.passage||v.onBridge||v.civic||v.railway||v.sicca||v.lung)continue;
  const h=hall(),{box,ball,sign,cyl}=h;
  if(v.site)entrance(h,v,night);
  else{
   const hotel=v.id==='cathay',store=v.id==='daxin';
   const gold=0xd1a05f,wood=0x452622,light=night?0xffda87:0xffe9b3;
   const height=hotel?4.52:store?2.97:3.74;
   const depth=v.reach-(hotel?1.3:.66);
   box(0,-.094,depth/2,10,.145,depth,0x897867);
   box(0,-.024,depth/2,2.91,.013,depth,hotel?0x7a2020:0x644836);
   for(const k of [-1,1]){
    box(k*1.38,-.015,depth/2,.047,.008,depth,gold);
    const f=k*(hotel?3.66:4.47);
    box(f,1.55,.61,1.29,2.67,.31,wood);
    box(f,1.55,.78,1.19,2.48,.06,gold);
    box(f,1.55,.83,1.10,2.42,.06,hotel?0x23433d:0x7f2721);
    const text=store?(k>0?'自動扶梯':'國貨精品'):hotel?(k>0?'八樓舞廳':'週末舞會'):(k>0?'申城一日':'今日放映');
    for(let i=0;i<4;i++)sign(f,2.33-.505*i,.88,.69,.58,text[i],light,null);
    const pot=k*2.36;
    cyl(pot,.32,depth-.48,.235,.68,0x6b4232,'paint',16,.36);
    cyl(pot,.63,depth-.48,.395,.115,0x915f45,'paint',16);
    for(let j=0;j<17;j++){
     const leaf=j*2.39,base=[pot,.62,depth-.48],tip=[pot+Math.sin(leaf)*.36,1.46-j*.032,depth-.48+Math.cos(leaf)*.35];
     h.rod(base,tip,.052,j%2?0x344732:0x475436,'paint',6,.098);
     h.rod(tip,[tip[0]+Math.sin(leaf)*.14,tip[1]-.04,tip[2]+Math.cos(leaf)*.15],.09,0x5b673a,'paint',6,.004);
    }
   }
   box(0,height-.095,1.56,6.1,.18,.48,wood);
   for(let j=-12;j<=12;j++)ball(.244*j,height-.13,1.81,.053,.053,.053,light,'glow',6);
   // The cinema doors sit behind the marquee. Brass kick plates,
   // fanlights and lit patterned glazing mask the generic shop display.
   if(!store&&!hotel){
    box(0,1.85,.32,6.29,3.75,.38,0x211921);
    for(let j=-2;j<=2;j++){
     const x=1.19*j;
     box(x,1.76,.546,1.13,3.28,.084,gold,'metal');
     box(x,1.83,.599,1.04,3.06,.035,night?0xc79b60:0x393935,night?'glow':'mirror');
     for(const s of [-1,1])box(x+s*.29,1.79,.653,.036,3.01,.06,0x513626);
     for(const y of [.36,1.09,2.74])box(x,y,.656,1.12,.075,.08,0x39211a);
     box(x+.4,1.34,.721,.045,.49,.064,0xf7c582,'metal');
    }
   }
   sign(0,height-.57,.77,3.25,.43,store?'大 新 百 貨':hotel?'CATHAY  •  BALLROOM':'GRAND  THEATRE',light,0x211f1d);
  }
  if(night){
   const depth=v.reach-.66;
   const map=illustration(96,96,c=>{
    const g=c.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,'#ffd38478');g.addColorStop(1,'#edbb7200');
    c.fillStyle=g;c.fillRect(0,0,96,96);
   });
   const pool=new T.Mesh(new T.PlaneGeometry(10,depth*2),new T.MeshBasicMaterial({map,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
   pool.rotation.x=-Math.PI/2;pool.position.set(0,-.008,.18);h.root.add(pool);
  }
  h.finish();h.root.position.set(v.front.x,0,v.front.z);h.root.rotation.y=v.angle;
  h.root.name=v.label+' · 沿街门面';scene.add(h.root);
 }
}
