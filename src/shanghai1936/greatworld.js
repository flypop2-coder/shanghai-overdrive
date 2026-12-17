// Central courtyard inspired by the gallery theatres, open-air stage
// and food stalls. The juggling number and its accompaniment are original.
import {sides,brass,black,ivory,walnut,milk,desk,bulb,moving,stop} from './fittings.js';
import {print,playbill} from './stationery.js';
const red=0x9d261e,teal=0x215554,cream=0xe7c38e;
function lantern(h,x,y,z,r){
 h.ball(x,y,z,r,r*1.12,r,0xe23c18,'glow',18);
 for(const k of sides)h.cyl(x,y+k*r*1.008,z,r*.62,.084,brass,'metal');
 for(let j=0;j<10;j++){
  const a=j*Math.PI/5,tip=[x+Math.sin(a)*r*1.015,y,z+Math.cos(a)*r*1.015];
  for(const s of sides)h.rod(tip,[x+Math.sin(a)*r*.604,y+s*r,z+Math.cos(a)*r*.604],.012,0xf09130);
 }
 h.cyl(x,y-r*1.425,z,r*.153,r*.78,brass);
}
// Three differently proportioned virtual images behind shallow tinted
// glass. Reuse the dressed driver's geometry, then detach before disposal.
function mirrors(h){
 const {box,sign}=h,images=[];
 box(-5.39,1.82,6.107,6.611,3.64,.236,teal);h.solid(-5.39,6.803,6.75,1.657);
 box(-5.39,3.456,6.974,6.722,.639,1.485,red);
 sign(-5.39,3.437,7.732,3.998,.468,'鏡　哈　哈',ivory);
 for(let i=-1;i<=1;i++){
  const x=-5.39+i*2.181;
  box(x,1.562,6.275,2.071,3.105,.158,0x5c7b77,'mirror');
  box(x,.044,6.984,2.139,.088,1.325,walnut);
  for(let j=-3;j<=3;j++)box(x+j*.292,1.51,6.365,.023,2.946,.053,brass,'metal');
  for(const k of sides){
   box(x+k*1.02,1.604,6.963,.143,3.21,1.425,teal);
   box(x+k*1.02,1.604,7.697,.052,3.209,.043,brass,'metal');
   for(let j=0;j<9;j++)h.ball(x+k*1.013,.217+j*.339,7.748,.043,.043,.043,milk,'glow',8);
  }
  box(x,1.594,7.581,1.873,3.141,.011,0xadc0c0,'glass');
 }
 h.animate((t,dt,{driver,p,activity,elapsed})=>{
  if(!driver)return;
  if(!images.length){
   for(let i=0;i<3;i++){
    const o=driver.root.clone(true);
    o.visible=true;h.root.add(o);images.push(o);
   }
  }
  const show=activity==='mirror';
  for(const [i,o]of images.entries()){
   o.visible=show||p.z>7.6;
   if(!o.visible)continue;
   const bend=show?Math.sin(elapsed*2):0;
   const aspect=[1.55,.724,1.08][i]+bend*.154;
   o.scale.set(-aspect,[.72,1.344,1][i]-bend*.143,1);
   o.position.set(-5.39+2.179*(i-1)+Math.sin(t*1.6)*.086,.101,6.992);
   o.rotation.set(0,show?.413*Math.sin(1.4*elapsed+i*.374):Math.atan2(p.x+5.39,p.z-7)+.13*(1-i),0);
  }
 });
 h.release=()=>{for(const o of images)o.removeFromParent();};
}
function snack(h){
 desk(h,5.56,6.763,5.39,1.14,1,red);
 h.box(5.56,.478,7.234,5.27,.923,.108,teal,'wood');
 for(let i=-2;i<=2;i++){
  const x=5.56+i*1.01;
  h.box(x,.477,7.317,.893,.727,.052,walnut,'wood');
  h.box(x,3.056,7.313,.969,.632,.063,red,'velvet');
  h.sign(x,3.061,7.358,.55,.46,'包肉鮮籠小'[i+2],ivory);
  for(let j=0;j<(i===-1?3:1);j++){
   h.cyl(x,1.091+j*.18,6.914,.383,.182,0xc08a44,'wood',32);
   for(let s of sides)h.cyl(x,1.091+s*.069+j*.18,6.914,.39,.017,0x7d451e,'wood',32);
  }
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4,u=x+.263*Math.sin(a),v=6.914+.263*Math.cos(a),y=i===-1?1.576:1.216;
   h.ball(u,y,v,.092,.076,.094,ivory);
   h.cyl(u,y+.071,v,.066,.076,ivory,'paint',8,.024);
  }
 }
 for(const k of sides){
  h.box(5.56+k*2.601,1.681,6.717,.115,3.362,.115,walnut);
  lantern(h,5.56+k*2.778,2.615,7.258,.293);
 }
 h.box(5.56,3.409,6.631,5.93,.196,2.131,teal);
 h.actor(8,5.56,5.774,0,'clerk');
 h.actor(6,7.432,7.901,Math.PI);
}
// A three-ball cascade. Throws are separated by one beat, airborne for
// 2.5 beats. A half beat carries the ball from the catch to the next toss.
export const beat=.393;
export function cascade(t,i){
 const beats=t/beat+i*2,n=Math.floor(beats/3),a=beats-3*n,s=n%2?-1:1;
 if(a<2.5){
  const sec=a*beat;
  return [s*(.218-.638*a/2.5),1.096+4.905*sec*(2.5*beat-sec),.384];
 }
 const f=(a-2.5)*2;
 return [-s*(.42-.202*f),1.096-.102*Math.sin(Math.PI*f),.384];
}
function stage(h){
 const {box,ball,cyl,sign}=h;
 box(0,.531,-9.405,15.173,1.062,7.08,walnut,'wood');h.solid(0,-9.405,15.173,7.08);
 box(0,1.044,-9.405,15.36,.107,7.193,0xbb7743,'wood');
 box(0,.536,-5.824,15.302,.851,.163,teal);
 for(let j=-10;j<=10;j++){
  const x=.707*j;
  box(x,.562,-5.711,.605,.568,.107,red);
  ball(x,.563,-5.621,.175,.173,.041,brass,'metal');
  ball(x,1.148,-5.892,.092,.096,.086,milk,'glow');
 }
 for(const k of sides){
  box(k*6.666,4.01,-6.38,1.22,8.02,1.258,red);
  for(let i=0;i<5;i++)cyl(k*(4.408+i*.314),3.99,-6.947,.251,5.87,i%2?red:0x75161c,'velvet',12);
  for(let j=0;j<13;j++)ball(k*6.676,1.228+j*.441,-5.71,.123,.121,.091,milk,'glow');
  for(let i=0;i<5;i++)sign(k*6.69,6.033-i*.981,-5.723,.801,.726,(k<0?'奇藝迎嘉客':'歡聲滿滬濱')[i],ivory,red);
  lantern(h,4.023*k,5.058,-6.383,.489);
  h.lamp(k*2.631,4.98,-6.13,0xffd27c,34,8);
 }
 for(let i=-20;i<=20;i++)cyl(i*.322,3.971,-11.696,.221,6.347,i%2?0x9c2725:0x711e21,'velvet',10);
 box(0,6.578,-6.376,14.801,1.342,1.941,teal);
 sign(0,6.609,-5.39,5.563,.817,'場　央　中',ivory);
 for(const k of sides)box(0,6.578+k*.582,-5.386,14.685,.047,.053,brass,'metal');
 for(let i=-7;i<=7;i++)ball(i*.764,5.932,-6.401,.562,.537,.459,red,'velvet');
 for(let j=0;j<2;j++)moving(h,0,0,0,k=>{
  for(let i=-12+j;i<=12;i+=2)k.ball(i*.572,7.433,-5.447,.096,.096,.096,j?0xff6843:milk,'glow');
 },(o,t)=>{o.visible=Math.floor(t/beat)%2===j;});
 h.actor(10,0,-7.442,0,'juggler',1.099);
 for(let i=0;i<3;i++)moving(h,0,0,0,k=>k.ball(0,0,0,.094,.094,.094,[0xf9cc61,0x8ce3c9,0xf6fff4][i],'glow',16),
  (o,t,dt,state)=>{const [x,y,z]=cascade(t,i);o.visible=state.enabled;o.position.set(x,y+1.099,z-7.442);});
}

export function greatworld(h){
 const {box,rod,sign}=h;
 h.sky=h.night?0x12182e:0xa8cde4;
 box(0,-.085,0,20.4,.172,26.2,0x716458);
 for(let j=-8;j<=8;j++)for(let i=-6;i<=6;i++)box(i*1.534,.009,j*1.529,1.517,.011,1.508,(i+j)%2?0xaa9172:0xb29d83);
 box(0,6.551,-13,20.5,13.3,.33,cream);
 box(0,6.551,13,20.5,13.3,.33,cream);
 box(0,2.139,12.786,5.918,4.278,.246,teal);
 for(let i=-2;i<=2;i++)box(i*1.133,2.019,12.639,.95,3.778,.126,walnut,'wood');
 for(const k of sides){
  box(k*10,6.612,0,.33,13.34,26,cream);
  for(const z of [-3.498,3.498])print(h,9.492*k,2.05,z,1.556,2.637,playbill,-k*Math.PI/2);
  for(let j=0;j<3;j++){
   const y=4.32+j*4.348;
   box(k*8.721,y,0,3.179,.34,26,cream);
   box(k*7.195,y,0,.186,.169,26,red);
   if(j!==2){
    box(0,y,10.994,17,.296,3.994,cream);
    box(0,y+.772,9.123,15.833,.192,.142,walnut);
   }
   for(let i=-3;i<=3;i++){
    const z=i*3.502;
    if(j||i!==2)box(k*7.914,y-2.131,z,.334,4.26,.331,red);
    box(k*7.914,y-.526,z,.601,.417,.602,brass);
    box(k*9.79,y-2.003,z,.25,2.749,2.62,walnut);
    box(k*9.629,y-1.814,z,.082,2.112,2.318,h.night?0xdf9252:0x46514e,h.night?'glow':'mirror');
    for(let l=-3;l<=3;l++)box(k*9.57,y-1.778,z+l*.327,.066,2.239,.05,walnut);
    if(!j&&i!==2)h.solid(k*7.914,z,.43,.431);
    if(j===2)continue;
    for(let l=-5;l<=5;l++)box(k*7.355,y+.584,z+l*.317,.073,.823,.081,teal);
    box(k*7.341,y+.957,z,.175,.134,3.512,red);
    lantern(h,k*7.29,y-.787,z,.274);
   }
  }
  for(let j=0;j<3;j++){
   const z=3.262-j*2.33;
   desk(h,3.884*k,z,3.538,.531,.476);
   for(let i=0;i<4;i++)if(i!==j||k<0)h.actor((i+j*4+(k>0?3:0))%16,3.884*k+(i-1.5)*.817,z,Math.PI+.343*k,'audience');
  }
 }
 for(const z of [-3.48,1.511,5.21]){
  const p=i=>[i*.788,6.44+i*i*.022,z];
  for(let i=-9;i<9;i++){
   rod(p(i),p(i+1),.019,black);
   bulb(h,.788*i,6.232+i*i*.022,z,.222,.44);
  }
 }
 stage(h);mirrors(h);snack(h);
 stop(h,'mirror','哈哈镜',-5.39,9.996,'照哈哈镜','三面镜子里的身形各不相同。',[-5.39,1.574,6.94],{
  camera:[[-5.39,1.511,11.815],[-5.39,1.743,7.1],57],note:'左边矮胖，中间高瘦，右边的你也在变。'});
 stop(h,'juggle','中央场',0,-1.338,'看抛球杂技','沿中间的过道走到台前。',[0,3.212,-7.28],{
  camera:[[.26,1.873,-2.285],[0,2.708,-7.47],44],note:'中央场　·　三球飞舞'});
 stop(h,'snack','小吃摊',5.57,8.952,'尝笼点心','摊上摆着刚揭盖的竹蒸笼。',[5.629,1.322,6.957],{
  use({receipt}){receipt('大 世 界　·　點 心 攤','鲜肉小笼　壹客','趁热吃，小心里头的汤汁。');}});
}
