import * as T from 'three';
import {pastryShop as shop} from './shop-plan.js';
import {world} from './nanking-plan.js';
import {bulb,moving,stop,teapot} from './fittings.js';

// 民国上海吃喝指南 · 五芳斋和中式糕团点心铺 (33708753).
// Left-hand boiling range, cold counter on the right, seating beyond.
// This is an interpretation of the period layout, not a measured interior.
const red=0x88291d,iron=0x272421,blackIron=0x382b20,wood=0x623a26,oak=0x9b5e38,wall=0xe6d3b1,green=0x1b423a,
 brass=0xbe9456,white=0xfff3d8,blue=0x355170,tea=0xb48746;
const both=[-1,1],pi=Math.PI;

// Two pots, one batch of camera-facing translucent wisps.
function steam(h,x,z){
 const count=28,rise=new T.Object3D();
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
  vertexShader:`varying vec2 v;
   void main(){
    v=uv*2.-1.;
    vec4 centre=modelViewMatrix*instanceMatrix[3];
    centre.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
    gl_Position=projectionMatrix*centre;
   }`,
  fragmentShader:`varying vec2 v;
   void main(){
    float k=max(0.,1.-dot(v,v));
    gl_FragColor=vec4(.98,.945,.88,k*k*.118);
   }`
 });
 const cloud=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,count);
 cloud.frustumCulled=false;cloud.renderOrder=3;h.root.add(cloud);
 h.animate(t=>{
  for(let j=0;j<count;j++){
   const a=j*2.399,u=(t*(.37+.035*(j%4))+j*.618)%1,r=.252+.474*u;
   rise.position.set(x+.281*Math.cos(a)+u*.325*Math.sin(1.7*t+a),1.11+u*1.58,
    z+(j%2?.823:-.823)+.221*Math.sin(a)+.212*u*Math.sin(2*t+a));
   const s=r*(1-u**4);
   rise.scale.set(1.68*s,2.31*s,1);rise.updateMatrix();cloud.setMatrixAt(j,rise.matrix);
  }
  cloud.instanceMatrix.needsUpdate=true;
 });
}
function range(h){
 const b=h.box,x=-2.619,z=4.62;
 b(x,.444,z,1.744,.888,3.795,0x6a5643);
 b(x,.877,z,1.817,.085,3.93,iron);
 h.solid(x,z,1.817,3.93);
 for(let k=0;k<4;k++)b(x+.874,.207+k*.154,z,.026,.015,3.78,0xc1997a);
 for(const k of both){
  const a=z+k*.823;
  h.cyl(x,.932,a,.636,.144,iron,'metal',32,.739);
  h.cyl(x,1.01,a,.641,.02,0xb9a572,'paint',32);
  for(const d of both)b(x+d*.704,1.009,a,.183,.109,.241,blackIron,'metal');
  for(let i=0;i<18;i++){
   const t=i*2.399,r=.118*Math.sqrt(i);
   h.ball(x+Math.cos(t)*r,1.022,a+Math.sin(t)*r,.071,.041,.064,k===1?white:0xe4c490);
  }
  h.rod([x-.27,1.031,a],[x-.861,1.611,a-.32],.023,oak);
  b(x+.88,.32,a,.074,.323,.493,iron);
  b(x+.921,.29,a,.024,.147,.31,0xc85723,'glow');
  for(let j=-1;j<=1;j++)b(x+.939,.294,a+j*.101,.035,.189,.023,iron);
 }
 steam(h,x,z);
 h.actor(3,-3.997,4.242,pi/2,'clerk');
 for(let i=0;i<3;i++){
  const u=-4.872+i*.624;
  h.cyl(u,.391,2.791,.252,.78,oak,'wood',12,.293);
  for(const y of [.15,.6,.802])h.cyl(u,y,2.791,.29,.03,iron,'metal');
 }
}
function counter(h){
 const b=h.box,x=2.646,z=4.516;
 b(x,.432,z,1.362,.864,4.818,wood,'wood');
 h.solid(x,z,1.432,4.838);
 for(let i=-2;i<=2;i++)b(1.967,.448,z+i*.934,.048,.581,.799,oak,'wood');
 for(let j=0;j<2;j++){
  const y=.894+j*.415;
  b(x,y,z,1.466,.068,4.879,oak,'wood');
  for(let k=-2;k<=2;k++){
   const a=z+k*.918,c=[0xc3924f,0x95a360,0xffecc8,0xd9a690,white][k+2];
   h.cyl(x,y+.104,a,.418,.142,0xd5a569,'wood',24);
   h.cyl(x,y+.174,a,.395,.018,oak,'wood',24);
   for(let p=0;p<7;p++){
    const t=p*pi/3,X=x+(p?.245:0)*Math.cos(t),Z=a+(p?.245:0)*Math.sin(t);
    if((k+j)%2)h.ball(X,y+.24,Z,.103,.084,.101,c);
    else h.box(X,y+.247,Z,.166,.139,.156,c);
    h.ball(X,y+.317,Z,.027,.012,.024,red);
   }
  }
 }
 for(let i=-1;i<=1;i++)for(const s of both)b(x+s*.69,1.262,z+i*2.354,.069,.844,.07,wood);
 b(1.965,1.284,z,.031,.744,4.756,0xa0c1bb,'glass');
 b(x,1.676,z,1.479,.088,4.895,wood,'wood');
 for(let j=-2;j<=2;j++){
  h.sign(1.895,1.285,z+j*.918,.627,.163,['熟 藕','糕 團','條 頭 糕','鬆 糕','雙 釀 團'][j+2],iron,white,-pi/2);
 }
 h.actor(8,3.934,4.393,-pi/2,'clerk');
 for(let i=0;i<5;i++){
  b(5.12,.256+i*.366,4.032,.671,.057,4.04,wood);
  for(let j=0;j<7;j++)h.cyl(5.081,.404+i*.366,2.432+j*.482,.183,.234,j%2?tea:oak);
 }
}
function bowl(h,x,z,wonton){
 h.cyl(x,.835,z,.092,.135,white,'paint',24,.199);
 h.cyl(x,.904,z,.203,.014,blue,'paint',24);
 h.cyl(x,.913,z,.185,.008,wonton?tea:0xddcfae,'paint',24);
 for(let j=0;j<5;j++){
  const t=j*2.399,X=x+.049*Math.sqrt(j)*Math.cos(t),Z=z+.049*Math.sqrt(j)*Math.sin(t);
  if(wonton){
   h.box(X,.927,Z,.062,.034,.048,0xf6dbac,'paint',t);
   h.box(X+.024,.95,Z,.031,.009,.017,green);
  }else h.ball(X,.931,Z,.036,.034,.036,white);
 }
}
function tables(h){
 const b=h.box;
 for(const side of both)for(let i=0;i<3;i++){
  const x=side*2.952,z=-.759-i*2.872;
  h.solid(x,z,2.36,2.211);
  b(x,.724,z,2.261,.094,1.304,wood,'wood');
  for(const s of both){
   for(const k of both){
    b(x+s*.974,.344,z+k*.493,.098,.69,.091,wood,'wood');
    b(x+s*.846,.211,z+k*.921,.092,.422,.109,wood,'wood');
   }
   b(x,.424,z+s*.921,2.121,.089,.41,oak,'wood');
   for(const d of [.223,.254])b(x+.394,.786,z+s*d,.351,.017,.014,brass);
   if(side!==1||i!==0)h.actor((i*4+8+side*3+s)%16,x+s*.281,z+s*.914,s===1?pi:0,'audience');
  }
  teapot(h,x+.544,.777,z);
  if(side!==1||i!==0)bowl(h,x-.251,z+.21,i%2);
 }
 for(const choice of [1,2]){
  const dish=moving(h,2.548,0,-.691,k=>bowl(k,0,0,choice===2),(root,t,dt,{book})=>{
   root.visible=book.dish===choice;
  });
  dish.visible=false;
 }
}

export function pastryRoom(h){
 const b=h.box,X=shop.w/2,Z=8.25,H=4.112;
 h.title='沈大成 · 日升楼下';h.width=X-.174;h.depth=Z-.136;h.entry=6.148;h.pitch=-.076;
 h.outside=true;h.outlook={...world(shop,0,shop.d/2-Z),y:.085,angle:shop.angle,omit:['沈大成 · 临街']};
 b(0,-.072,0,2*X,.144,2*Z,0xb29979,'marble');
 b(0,H,0,2*X,.243,2*Z,wall);
 b(0,H/2,-Z,X*2,H,.185,wall);
 for(let i=-7;i<=7;i++)b(i*.65,.003,0,.009,.006,2*Z,0x87735d);
 for(let j=-12;j<=12;j++)b(0,.004,j*.65,2*X,.006,.014,0x87735d);
 for(const s of both){
  b(s*X,H/2,0,.208,H,2*Z,wall);
  b(s*(X-.109),.62,0,.082,1.24,2*Z,wood,'wood');
  b(s*(X-.149),1.24,0,.112,.085,2*Z,oak);
  b(s*3.216,.445,Z,4.376,.889,.191,wood,'wood');
  b(s*3.216,1.98,Z,4.354,2.227,.026,0xb9cbcb,'glass');
  for(let i=0;i<=6;i++)b(s*(1.012+i*.713),1.99,Z,.081,2.295,.106,wood);
  b(s*3.216,2.521,Z,4.434,.067,.141,wood);
  for(let k=0;k<4;k++){
   const z=-6.663+k*2.424;
   b(s*(X-.131),2.47,z,.097,1.796,.91,wood);
   b(s*(X-.191),2.47,z,.054,1.596,.75,white);
   for(let i=0;i<4;i++){
    h.sign(s*(X-.224),2.949-.318*i,z,.393,.301,['四季如春','風調雨順','高朋滿座','和氣致祥'][k][i],iron,null,-s*pi/2);
   }
  }
 }
 b(0,3.597,Z,X*2,1.035,.27,wood);
 b(0,2.727,-Z+.116,4.198,1.202,.093,brass);
 h.sign(0,2.727,-Z+.171,4.064,1.068,'成　大　沈',white,green);
 for(let j=-2;j<=2;j++){
  b(0,3.89,j*3.321,2*X,.279,.29,wood,'wood');
  for(const s of both){
   b(s*1.593,3.616,j*3.321,.212,.401,.233,oak);
   bulb(h,s*2.247,3.021,j*3.321,.778,.855);
  }
 }
 for(const [x,z]of [[-2.5,4.78],[2.38,4.52],[2.608,-.88],[-2.35,-5.9]])
  h.lamp(x,2.734,z,0xffcc8b,h.night?13:8,6.2);
 for(const [i,t]of ['湯團','餛飩','糕團','熟藕'].entries()){
  const x=(i-1.5)*1.084;
  b(x,3.164,1.629,.679,1.082,.091,wood);
  for(let k=0;k<2;k++)h.sign(x,3.398-k*.478,1.629+.048,.601,.457,t[k],white,red);
  for(const s of both)b(x+s*.201,3.841,1.629,.027,.28,.024,brass);
 }
 range(h);counter(h);tables(h);
 h.hint=book=>book.dish?'里间右侧第一张桌上，点心已经上桌':'左手点热食　·　右手看糕团　·　往里是客座';
 stop(h,'coldCase','糕团柜',1.033,5.113,'看糕团与熟藕','木柜里的冷食',[2.64,1.212,4.64],{
  camera:[[1.072,1.572,5.858],[2.568,1.196,4.584],59],note:'糕团、熟藕　·　品种与名签按同类点心铺推绘'
 });
 stop(h,'boiling','灶头',-.81,4.725,'叫一碗汤团','按一下点汤团，再按换馄饨',[-2.628,1.014,4.623],{
  caption:book=>book.dish===1?'换一碗馄饨':'叫一碗汤团',
  use:({book,receipt})=>{
   book.dish=book.dish===1?2:1;
   receipt('沈 大 成　·　堂 食',book.dish===1?'湯團　壹碗':'餛飩　壹碗','裏間首桌　　遊戲擬單');
  }
 });
 stop(h,'supper','客座',1.104,-.694,'入座看点心','里间右侧　·　第一桌',[2.613,.915,-.699],{
  camera:[[2.395,1.347,.238],[2.629,.938,-.719],49],note:'堂食　·　回灶头可以换一碗',
  use:({book,inspect,message})=>book.dish?inspect():message('请先到门口左侧的灶头点一碗热食')
 });
 stop(h,'bakeryView','店门',0,7.649,'向街上望','从店门看路口',[0,1.6,Z+2],{
  camera:[[.125,1.58,Z-.96],[-18.341,4.877,Z+31.341],68],note:'南京路浙江路口　·　往永安方向'
 });
}

