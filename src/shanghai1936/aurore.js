// A conjectural public gallery. Botanical and insect study collections
// are deliberately excluded. https://wenhui.whb.cn/third/yidian/201807/27/205888.html
import * as T from 'three';
import {illustration} from './hall.js';
import {sides,brass,black,ivory,walnut,casement,pot,desk,bulb,turned,stop} from './fittings.js';
const sage=0x758477, oak=0x6c3e23, porcelain=0xf4edcd;
function shade(h,x,z,rx,rz,y=.867){
 if(typeof document==='undefined')return;
 const mat=h.contact??=new T.MeshBasicMaterial({transparent:true,depthWrite:false,
  map:illustration(96,96,c=>{
   const g=c.createRadialGradient(48,48,4,48,48,47);
   g.addColorStop(0,'#29190593');g.addColorStop(.51,'#3a281436');g.addColorStop(1,'#3a281400');
   c.fillStyle=g;c.fillRect(0,0,96,96);
  })});
 const plane=new T.Mesh(new T.PlaneGeometry(rx*2,rz*2),mat);
 plane.rotation.x=-Math.PI/2;plane.position.set(x,y,z);plane.renderOrder=-1;
 h.root.add(plane);
}

// A continuous tapered tube around a spline. The radius at each knot
// follows the specimen, independently of the length of the segment.
function curve(h,points,colour){
 const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
 const n=points.length*5,g=new T.TubeGeometry(path,n,1,12,false);
 const pos=g.attributes.position,normal=g.attributes.normal,p=new T.Vector3(),v=new T.Vector3();
 for(let i=0;i<=n;i++){
  const t=path.getUtoTmapping(i/n),j=Math.min(points.length-2,Math.floor(t*(points.length-1)));
  const r=T.MathUtils.lerp(points[j][3],points[j+1][3],t*(points.length-1)-j);
  path.getPoint(t,p);
  for(let a=i*13;a<i*13+13;a++){
   v.fromBufferAttribute(normal,a).multiplyScalar(r).add(p);
   pos.setXYZ(a,v.x,v.y,v.z);
  }
 }
 g.computeVertexNormals();
 h.root.add(new T.Mesh(g,new T.MeshStandardMaterial({color:colour,roughness:.88,side:T.DoubleSide})));
}

function cabinet(h,x,z,w,d,top,label){
 const {box,sign}=h;
 h.solid(x,z,w,d);
 box(x,.389,z,w,.778,d,oak,'wood');
 for(const k of sides)for(const a of sides)box(x+k*(w/2-.044),(top+.78)/2,z+a*(d/2-.044),.087,top-.78,.087,oak,'wood');
 for(const [y,v,H,c] of [[.12,.091,.19,walnut],[.708,.034,.046,brass],[.788,.114,.093,oak],[.846,-.099,.03,0xc5ac7d],[top,.129,.116,oak],[top+.071,.032,.04,brass]]){
  box(x,y,z,w+v,H,d+v,c,'wood');
 }
 for(const a of sides){
  box(x+a*w/2,top/2+.4,z,.014,top-.82,d-.12,0xb5dbdb,'glass');
  box(x,.429,z+a*d/2,w-.21,.366,.044,walnut,'wood');
 }
 box(x,(top+.8)/2,z+d/2,.01+w,top-.83,.016,0xdce7dc,'glass');
 box(x,(top+.8)/2,z-d/2,w,top-.83,.039,sage);
 box(x,.512,z+d/2+.044,Math.min(w*.92,2.53),.361,.061,black);
 sign(x,.518,z+d/2+.084,Math.min(w*.88,2.42),.268,label,ivory);
}
function doe(h,x,y,z,stag){
 shade(h,x,z,.904,.494);
 const c=stag?0x894125:0xaf6741,cream=0xe6bf89;
 const b=(u,v,w,a,d,f,k=c)=>h.ball(x+u,y+v,z+w,a,d,f,k,'paint',16);
 const p=(u,v,w)=>[x+u,y+v,z+w];
 function bone(a,d,r,t,k=c){h.rod(p(...a),p(...d),r,k,'paint',9,t);}
 b(0,.791,0,.569,.273,.197);b(-.335,.758,0,.233,.32,.204);
 b(.028,.691,0,.379,.18,.186,cream);
 bone([-.47,.882,0],[-.641,.826,.008],.076,.038,cream);
 for(const k of sides){
  const u=k*.127;
  for(const j of sides){
   const a=j*.357,l=a+(j<0?-.089:.019)+k*.066;
   const foot=a+.105*k;
   shade(h,x+foot,z+u,.146,.091,.869);
   curve(h,[[a,.826,u,.091],[a,.676,u,.094],[l,.442,u,.046],[foot-.012,.181,u,.023],[foot,.083,u,.031]]
    .map(([a,b,d,r])=>[...p(a,b,d),r]),c);
   b(foot+.016,.042,u,.058,.042,.035,0x42281b);
  }
  for(let i=0;i<3;i++)for(let j=0;j<8;j++){
   const a=.104*j-.383+.027*(i%2),v=.82+i*.067+.019*Math.sin(j);
   b(a,v,k*Math.max(.112,.196*Math.sqrt(Math.max(.01,1-(a/.584)**2-((v-.791)/.273)**2))),.019,.013,.013,cream);
  }
 }
 curve(h,[[.24,.802,0,.192],[.406,.967,.009,.165],[.502,1.138,.03,.117],[.575,1.319,.045,.098]]
  .map(([a,b,d,r])=>[...p(a,b,d),r]),c);
 b(.639,1.338,.056,.18,.132,.111);bone([.705,1.325,.05],[.892,1.226,.071],.101,.069);
 b(.89,1.235,.077,.046,.04,.068,black);
 for(const k of sides){
  b(.706,1.362,.054+k*.089,.018,.021,.016,black);
  bone([.558,1.38,.048+k*.062],[.471,1.541,.048+k*.234],.064,.008);
  if(!stag)continue;
  const antler=[[.609,1.399,.052+k*.052],[.494,1.608,.052+k*.123],[.321,1.819,.048+k*.208],[.26,1.976,.042+k*.277],[.319,2.17,.041+k*.31]];
  curve(h,antler.map(([a,b,d],i)=>[...p(a,b,d),.044-i*.0105]),0xbc9764);
  for(let i=1;i<4;i++){
   const a=antler[i],r=.011*(5-i);
   bone(a,[a[0]+(i===3?-.131:.097),a[1]+.186,a[2]+k*.042],r*.69,.003,0xc8ac76);
  }
 }
}
function egret(h,x,y,z,raised){
 shade(h,x,z,.321,.239);
 const pos=(u,v,d)=>[x+u,y+v,z+d];
 for(const s of sides){
  const knee=pos(-.072,.266,s*.062);
  h.rod(pos(.011,.014,s*.06),knee,.013,black);
  h.rod(knee,pos(.017,.538,s*.057),.015,black);
  for(let j=-1;j<=1;j++)h.rod(pos(.011,.014,s*.06),pos(.117,.015,s*.06+j*.054),.008,black);
 }
 h.ball(x,y+.55,z,.29,.157,.131,porcelain,'paint',18);
 const a=[[.12,.541,.103],[.237,.708,.066],[.154,.826,.038],[.12,.904,.033],[.173,1.016,.036],[.242,1.062,.046]];
 curve(h,a.map(([u,v,r])=>[...pos(u,v,0),r]),porcelain);
 h.ball(...pos(.249,1.056,0),.09,.07,.064,porcelain);
 h.rod(pos(.291,1.054,0),pos(.539,1.023,0),.033,0xab6e20,'paint',7,.002);
 for(const s of sides){
  h.ball(...pos(.269,1.073,.062*s),.012,.012,.008,black);
  for(let i=0;i<14;i++){
   let u=i/13;
   const d=raised?.207:.095;
   const root=pos(.116-u*.27,.583,.08*s),elbow=pos(-.105-u*.184,raised?.959-u*.225:.636-u*.061,d*s);
   const tip=pos(-.275-u*.221,raised?1.142-u*.48:.643-u*.177,(raised?.36:.108)*s);
   h.rod(root,elbow,.053,porcelain,'paint',8,.045);
   h.rod(elbow,tip,.045,i%2?0xe1ddcc:porcelain,'paint',8,.009);
  }
 }
}

function blueAndWhite(c){
 c.fillStyle='#fffef8';c.fillRect(0,0,1024,512);
 c.strokeStyle='#1f4478';
 for(const y of [9,31,74,133,147,394,409,464,481,505]){
  c.lineWidth=y%2?5:2;
  c.beginPath();c.moveTo(0,y);c.lineTo(1024,y);c.stroke();
 }
 for(let i=0;i<16;i++){
  c.lineWidth=3;
  c.beginPath();c.moveTo(i*64,396);c.quadraticCurveTo(i*64+32,497,i*64+64,396);c.stroke();
  c.beginPath();c.arc(i*64+32,89,27,0,Math.PI);c.stroke();
 }
 for(let j=0;j<8;j++){
  c.save();c.translate(64+j*128,j%2?306:218);
  for(let i=0;i<8;i++){
   c.rotate(Math.PI*.25);
   c.beginPath();c.ellipse(0,28,9,23,0,0,Math.PI*2);c.stroke();
   c.fillStyle=i%2?'#305c8b':'#547cab';c.fill();
  }
  c.beginPath();c.arc(0,0,10,0,Math.PI*2);c.fillStyle='#233e67';c.fill();
  c.restore();
  c.beginPath();c.moveTo(j*128,262);c.bezierCurveTo(j*128+24,j%2?333:191,j*128+84,j%2?398:126,j*128+128,262);c.stroke();
 }
}
function vases(h,x,z,count){
 for(let j=0;j<count;j++){
  const u=x+(j-(count-1)/2)*.69,H=[.59,.452,.82,.51,.694][j%5];
  h.cyl(u,.922,z,.285,.113,walnut,'wood',24);
  const type=j%3;
  shade(h,u,z,.46,.417);
  const profile=type===0?[[.61,0],[.66,.09],[1,.4],[.82,.61],[.33,.72],[.32,.91],[.514,1]]:
   type===1?[[.69,0],[.97,.251],[1,.655],[.84,.859],[.6,.918],[.7,1]]:[[.511,0],[.815,.32],[1,.62],[.91,.737],[.402,.82],[.31,.94],[.411,1]];
  const m=turned(h,u,.981,z,.249,H,profile,[0x729a8e,0xb47747,porcelain][type]);
  if(type===2&&typeof document!=='undefined'){
   m.material.map=h.porcelain??=illustration(1024,512,blueAndWhite);
  }else for(const [a,b]of profile.slice(1,-1))h.cyl(u,.981+H*b,z,.249*a+.003,.012,0x6c583d);
 }
}
export function aurore(h){
 const {box,rod,sign}=h;
 box(0,-.121,0,20.2,.24,26.2,oak);
 for(let i=-12;i<=12;i++)for(let j=0;j<10;j++){
  const z=(j-4.5)*2.59;
  box(.79*i,.002,z,.784,.018,2.569,[0xbc8657,0xbb885a,0xae7750][(i+13+j*3+j%2)%3],'wood');
 }
 box(0,5.951,0,20.34,.164,26.23,ivory);
 for(const k of sides){
  box(k*10,2.98,0,.28,6,26.05,0xe4d6b1);
  box(0,2.98,k*13,20.24,6,.238,0xe4d6b1);
  box(k*9.796,1.019,0,.123,2.04,26,sage);
  for(const y of [.16,2.06,5.143]){
   box(k*9.68,y,0,.219,.139,26,walnut,'wood');
   box(0,y,k*12.79,20,.14,.22,walnut,'wood');
  }
  for(let j=-2;j<=2;j++){
   const z=j*4.96;
   casement(h,k*9.791,3.586,z,3.207,2.726,h.night,-k);
   box(k*9.664,2.919,z+2.48,.563,5.88,.508,ivory);
   box(0,5.587,z+2.48,20,.56,.49,0xd3c29f);
   bulb(h,k*2.391,4.27,z,1.61,1.16);
  }
  pot(h,7.771*k,0,10.944,.501);h.solid(7.771*k,10.944,1.17,1.17);
  for(const z of [-8.505,-2.235,4.658]){
   const x=k*7.665;
   cabinet(h,x,z,2.961,1.591,2.613,'陶 器　·　CÉRAMIQUE');
   vases(h,x,z,4);
  }
  for(const z of [-3.155,3.466])box(k*4.694,2.944,z,.438,5.926,.438,ivory),h.solid(k*4.694,z,.48,.48);
 }
 box(0,4.07,-12.63,11.353,1.481,.171,inkGreen);
 sign(0,4.318,-12.51,8.804,.739,'院 物 博 旦 震',ivory);
 sign(0,3.698,-12.511,8.974,.373,'M U S É E    H E U D E',brass);
 cabinet(h,-2.821,1.114,4.024,1.984,2.415,'鷺　·　ARDÉIDÉS');
 for(let i=-1;i<=1;i++)egret(h,-2.87+1.059*i,.867,1.013,i===0);
 for(let i=0;i<45;i++){
  const x=-4.47+i*.074,z=.319+.099*Math.cos(i);
  rod([x,.862,z],[x+.082,1.015+.535*(.5+.5*Math.sin(i*2.721)),z],.009,0x857740);
 }
 cabinet(h,2.821,1.114,4.026,1.984,3.399,'鹿　·　CERVIDÉS');
 doe(h,1.98,.869,1.149,true);doe(h,3.655,.869,.831,false);
 cabinet(h,0,-7.511,4.22,1.674,2.515,'瓷 器　·　PORCELAINE');vases(h,0,-7.461,5);
 desk(h,0,12.184,4.941,1.003);
 for(let i=-2;i<=2;i++)box(i*.753,.901,12.199,.43,.119,.29,inkGreen);
 h.actor(0,-4.124,3.169,Math.PI);h.actor(2,4.53,3.767,-2.691);h.actor(3,-3.91,-5.747,2.245);
 h.lamp(0,4.299,2.851,0xffebcd,28,10);h.lamp(0,3.648,-5.065,0xffddac,26,10);
 stop(h,'birds','水鸟',-2.654,3.904,'细看鹭羽','在展柜前观察鹭的颈部和飞羽。',[-2.83,1.5,1.14],{
  camera:[[-2.203,1.672,3.237],[-2.835,1.451,1.074],51],note:'水鸟　·　看长喙下方弯成 S 形的颈部与层叠的飞羽。'});
 stop(h,'antlers','鹿类',2.716,3.887,'观察鹿角','对照两具标本的斑纹与角枝。',[2.825,1.856,1.211],{
  camera:[[2.218,1.903,3.843],[2.797,1.917,1.054],55],note:'鹿类　·　沿着主枝向上看每一处细小的分杈。'});
 stop(h,'ceramics','陶瓷',0,-5.016,'近看器形','观察瓶口、肩线与釉色。',[0,1.256,-7.232],{
  camera:[[.343,1.704,-5.171],[0,1.344,-7.512],52],note:'陶瓷　·　从素色小罐到青花瓶，留意口沿与圈足的差别。'});
}
const inkGreen=0x234037;
