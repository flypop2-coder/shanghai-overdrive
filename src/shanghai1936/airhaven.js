import * as T from 'three';
import {illustration} from './hall.js';
import {pi,pair,plate,panes,luggage,trolley,green,wood,wall,light,stone,slate,iron,brass,cream} from './rail-buildings.js';
import {frame} from './market.js';
import {douglas,rows} from './lunghwa-aircraft.js';

// 申報 1936-11-04, the new schedule effective on the 5th. The display
// separates the route from the DC-2 on the apron: no aircraft assignment
// or flight number is stated in the newspaper.
// https://zh.wikisource.org/wiki/申報/1936/11/04
export const southbound=[
 ['上海','—','06:30'],['溫州','08:25','08:45'],['福州','10:05','10:25'],['廈門','11:35','11:55'],
 ['汕頭','12:55','13:15'],['香港','14:45','15:05'],['廣州','15:45','—']
];
const floor=1.474,cz=-10.62,doorZ=cz+4.34;
const navy=0x1c3949,dark=0x482c1f,leather=0x844b30,jade=0x296051,ochre=0xc18a41,linen=0xe3cfab;
const cards=['service','weigh','postbag','boarding','cabin','porthole'];
function visitor(h){
 const prompts=['到问事处看沪粤线班期','在行李秤旁办理托运','向候机室后方走，验票后可登机','可登上客舱或参观航空邮件台'];
 h.hint=b=>prompts[b.air||0];
 h.admit=(x,z,b)=>z>=9.81||b.air>=3;
 h.route=(key,b,message)=>{
  const n=b.air||0;
  if(key==='postbag'||key==='service')return key;
  const next=n<2?cards[n]:n===2?'boarding':key;
  if(n<3&&next!==key&&!(key==='weigh'&&n>=1)){message(prompts[n]);return next;}
  return key;
 };
 function point(id,short,x,z,label,note,look,camera){
  h.action(id,x,z,1.36,label,note);
  return Object.assign(h.actions.at(-1),{short,note,look,camera});
 }
 const schedule=point('service','班期',-5.92,15.97,'看沪粤线班期','据一九三六年十一月四日《申报》重排，周二、四、六南下',[-5.97,2.44,11.7],[[-5.95,2.63,15.58],[-5.95,2.54,11.61],61.5]);
 // Preserve the whole fare line above the phone's bottom button bar,
 // fitting the chart horizontally even in portrait orientation.
 schedule.boardHalfWidth=3.32;
 schedule.use=({book,inspect})=>{book.air=Math.max(1,book.air||0);inspect();};
 const scale=point('weigh','行李',5.64,15.94,'托运行李','放上皮箱，领取一张行李凭单',[5.77,1.29,14.33]);
 scale.caption=b=>b.air>=2?'查看行李凭单':'托运行李';
 scale.use=({book,walkTo,receipt})=>{
  if(!book.air)return walkTo('service');
  book.air=Math.max(2,book.air);
  receipt('龍 華 航 空 站　·　行 李 票','皮箱　壹件　拾貳公斤','行李已过秤　·　请到出口验票');
 };
 const mail=point('postbag','航邮',12.3,18.33,'寄航空信','沪港普通邮资五分，航空邮资二角五分',[14.26,1.33,18.51]);
 mail.use=({book,receipt})=>{
  book.airLetter=true;receipt('航 空 郵 件　·　滬 港','國幣　叁角','上海　經溫州、福州、廈門、汕頭　至香港');
 };
 const gate=point('boarding','验票',0,12.34,'交验客票','沪港单程二百元，往返三百六十元',[0,1.81,7.24]);
 gate.use=({book,walkTo,receipt})=>{
  if((book.air||0)<2)return walkTo('weigh');
  book.air=3;receipt('滬 粵 線　·　客 票','上海 ▸ 香港　貳佰圓','已验票　·　前往机坪参观 DC-2');
 };
 gate.caption=b=>b.air>=3?'查看客票':'交验客票';
 point('cabin','登机',0,cz+3.56,'参观十四座客舱','DC-2 客舱展示。座椅布料与内装为推绘',[0,2.82,cz-4.7],[[.014,2.87,cz+4.32],[0,2.47,cz-4.68],72]);
 point('porthole','舷窗',0,cz+.93,'从座位看机翼','机坪上的客机、机翼与发动机',[-1.61,2.68,cz+.94],[[-.761,2.649,cz+.958],[-7.58,2.21,cz+.69],74]);
}
// A continuous route from the counter to the rear port door, via the
// boarding stairs. Keep users away from the tapered tail and wing roots.
function passage(h){
 h.width=17.61;h.depth=23.65;h.entry=21.55;
 h.access=(x,z,r)=>{
  const a=Math.abs(x),v=z-cz;
  if(z>9.57)return z>10.84+r||a<1.78-r;
  if(z>cz+9.77+r)return true;
  if(x< -1.02&&x> -6.33&&Math.abs(z-doorZ)<.735-r)return true;
  if(a<1.14-r&&v> -4.29+r&&v<4.958-r)return (v>3.91&&x> -1.13)||a<.584-r;
  // The boarding threshold is on the left of the rear vestibule.
  if(x>=-1.47&&x<=0&&Math.abs(z-doorZ)<.65-r)return true;
  if(x< -5.42-r&&v>1.67+r)return true;
  if(v>4.92+r&&a>(1.24+r))return x>0||v>5.32+r||x< -5.38;
  return false;
 };
 h.elevation=(x,z)=>z>1.38||z<cz-5||x>1.23?0:
  x>=-1.3&&Math.abs(x)<=1.23&&z<cz+4.99?floor:
  Math.abs(z-doorZ)<.83?floor*T.MathUtils.clamp((x+5.86)/4.58,0,1):0;
 h.sky=h.night?0x1f2b3e:0xadcfe2;
}
function wallChart(h){
 if(typeof document==='undefined')return;
 const map=illustration(1680,988,(c,w,d)=>{
  const face='"Songti SC",STSong,"Noto Serif CJK SC",serif';
  c.fillStyle='#f3e2ba';c.fillRect(0,0,w,d);
  c.strokeStyle='#293d40';c.lineWidth=6;c.strokeRect(22,21,1636,946);
  c.lineWidth=2;c.strokeRect(34,34,1612,920);
  function text(t,x,y,k,col='#153b41',font=face){
   c.fillStyle=col;c.font='bold '+k+'px '+font;c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y);
  }
  text('中 國 航 空 公 司　　滬 粵 線',840,104,71);
  text('民國二十五年十一月五日起　　星期二、四、六由滬南飛',840,193,42,'#8b362a');
  const x0=83,y0=255;
  for(const [i,t]of [['站　名','到　達','開　行'],...southbound].entries()){
   for(const j of [0,1,2]){
    const x=x0+j*273,y=y0+i*76;
    c.strokeRect(x,y,273,76);
    text(t[j],x+136,y+39,44,i===0?'#883827':'#193537',i&&j?'Georgia,serif':face);
   }
  }
  const route=[[1454,289],[1414,389],[1331,500],[1278,598],[1130,656],[1056,769],[995,706]];
  c.beginPath();c.strokeStyle='#954031';c.lineWidth=6;
  for(const [x,y]of route)c.lineTo(x,y);c.stroke();
  for(const [i,[x,y]] of route.entries()){
   c.fillStyle='#934a33';c.beginPath();c.arc(x,y,11,0,2*pi);c.fill();
   text(southbound[i][0],x+70,y,41);
  }
  text('滬 港　單 程 貳 佰 圓　　來 回 叁 佰 陸 拾 圓',841,910,45,'#813821');
 });
 const chart=new T.Mesh(new T.PlaneGeometry(6.13,3.602),new T.MeshBasicMaterial({map,toneMapped:false}));
 chart.position.set(-5.95,2.54,11.608);h.root.add(chart);
}
function seat(h,x,z,y,orientation=1){
 h.box(x,y+.445,z,.643,.161,.552,leather,'velvet');
 h.box(x,y+.81,z-.32*orientation,.646,.867,.155,leather,'velvet');
 h.box(x,y+1.171,z-.294*orientation,.497,.211,.173,linen);
 for(const s of pair){
  h.box(x+.342*s,y+.672,z,.086,.077,.651,dark,'wood');
  for(const v of pair)h.cyl(x+.31*s,y+.335,z+.21*v,.034,.627,brass,'metal');
 }
}
function cabin(h){
 const p=frame(h,{x:0,z:cz,a:-1,b:0,angle:pi});
 douglas(p,true);
 const arc=a=>[1.223*Math.sin(a),2.46+1.345*Math.cos(a)];
 // Open the aft door and leave each glazed bay as a real opening.
 for(let i=-16;i<16;i++){
  if(i>=5&&i<=10||i<=-6&&i>=-11)continue;
  const [x,y]=arc(i*pi/16),[X,Y]=arc((i+1)*pi/16);
  p.quad([x,y,-4.912],[X,Y,-4.912],[X,Y,4.934],[x,y,4.934],i>=-5&&i<5?0xd7d8c9:slate);
 }
 p.box(0,floor-.072,0,2.34,.146,9.848,0x60462f,'wood');
 p.box(0,floor+.009,0,.789,.023,9.83,0x8c3132,'velvet');
 for(const k of pair){
  p.box(k*1.07,1.87,.56,.138,.982,8.829,linen);
  p.box(k*1.035,3.09,.56,.153,.559,8.84,linen);
  p.box(k*1.015,3.206,.56,.36,.142,8.82,oak);
  p.box(k*1.079,2.121,.56,.077,.216,8.79,dark,'wood');
  p.box(k*.381,1.482,.023,.026,.017,9.48,brass);
  for(const [i,v]of rows.entries()){
   // Rods, folded curtains and the window itself.
   p.box(k*1.114,2.524,v,.066,.75,.92,0x799698,'glass');
   p.box(k*1.098,2.54,v-.513,.15,.71,.284,linen);
   p.box(k*.994,2.946,v,.061,.059,.936,brass);
   for(const m of pair)p.box(k*1.017,2.593,v+.418*m,.171,.691,.11,0x376461,'velvet');
   if(i===0)p.box(k*1.093,2.668,-3.74,.13,.98,.217,linen);
   if(i===6)p.box(k*1.087,2.671,4.56,.144,1,.78,linen);
   seat(p,k*.787,v,floor,1);
   if((i===2&&k===-1)||(i===4&&k===1))h.actor(i+2,-k*.79,cz-v,pi,'audience',floor);
  }
 }
 p.box(-1.095,2.45,-4.35,.146,2.13,1.17,linen);
 p.box(0,2.53,4.93,2.39,2.261,.109,wood,'wood');
 p.box(0,2.48,4.86,.785,1.91,.082,0x483224,'wood');
 p.box(0,2.53,-4.94,2.356,2.146,.111,linen);
 p.sign(0,2.97,4.806,.685,.226,'駕駛室',cream,navy,pi);
 for(let i=-4;i<=4;i++){
  p.box(0,3.608,i,.262,.121,.517,cream,'glow');
  for(let j=-4;j<4;j++){
   const a=j*pi/14,b=(j+1)*pi/14;
   p.rod([1.21*Math.sin(a),2.439+1.32*Math.cos(a),i],[1.21*Math.sin(b),2.439+1.32*Math.cos(b),i],.033,stone);
  }
 }
 for(let j=0;j<10;j++)h.box(-5.613+j*.455,(j+.5)*floor/10,doorZ,.497,floor/10,1.42,wood,'wood');
 for(const k of pair){
  const z=doorZ+k*.681;
  for(let j=0;j<5;j++)h.cyl(-5.54+j*1.01,.65+j*.324,z,.033,1.04,iron);
  for(const d of [0,1.012])h.rod([-5.73,.076+d,z],[-1.22,floor+d,z],.045,iron);
 }
 h.lamp(0,3.25,cz,0xffe7b8,3.72,7);
}
const oak=0x765234;

function terminal(h){
 h.box(0,-.122,17.41,40.88,.239,14.34,0xc2aa81,'marble');
 for(let i=-13;i<13;i++)for(let j=0;j<10;j++)if((i+j)%2===0)
  h.box(1.4*i+.7,.001,11.06+j*1.4,1.398,.008,1.398,0xe2cea6,'marble');
 for(const k of pair){
  h.box(k*18.11,3.09,17.46,.53,6.28,14.73,wall);
  h.box(k*10.47,3.08,10.33,17.18,6.34,.64,wall);
  h.box(k*10.57,.677,10.69,17.37,1.32,.16,jade);
  for(let i=0;i<4;i++)panes(h,18*k,3.09,12.14+i*3.2,2.518,3.06,!h.night,-k*pi/2);
  for(const i of [11.72,15.38])panes(h,k*i,2.98,10.43,3.21,3.01,!h.night);
  for(const x of [2.02,9.84,17.61]){
   h.box(k*x,3.09,10.87,.48,6.34,.56,light,'marble');
   h.box(k*x,.47,10.89,.537,.99,.642,green);
  }
  for(const x of [5.81,9.44,13.07]){
   h.box(k*x,.526,14.27,3.42,1.04,.827,oak,'wood');
   h.box(k*x,1.09,14.27,3.61,.152,.966,dark,'wood');
   for(const i of pair)h.box(k*x+i*.827,.53,14.706,1.44,.758,.061,leather,'wood');
  }
  h.solid(k*9.44,14.27,10.94,1.04);
  for(const j of [0,1])for(let i=0;i<5;i++)seat(h,k*(6.14+i*.963),18.94+j*1.65,0,-1);
  h.solid(k*8.05,19.74,4.83,2.44);
 }
 h.box(0,3.08,24.22,38,6.36,.47,wall);
 h.box(0,3.33,10.34,3.84,.29,.66,green);h.box(0,5.044,10.34,4.05,3.23,.616,wall);
 plate(h,0,3.78,10.92,3.71,.827,'驗票出口',0,cream,jade);
 plate(h,0,3.71,23.91,5.33,.841,'龍華航空站',pi,cream,jade);
 h.box(0,1.6,23.93,3.96,3.34,.114,wood);
 h.box(0,6.18,17.26,39.12,.359,15.44,linen);
 for(const z of [11.14,17.26,23.54]){
  h.box(0,5.72,z,37.22,.71,.55,light);
  for(let i=-2;i<=2;i++){
   const x=i*7.11;
   h.cyl(x,5.11,z,.037,.71,brass,'metal');h.cyl(x,4.76,z,.31,.124,brass,'metal');
   h.ball(x,4.473,z,.329,.359,.329,cream,'glow');
  }
 }
 h.box(-5.95,2.545,11.39,6.48,3.94,.381,wood,'wood');
 h.solid(-5.95,11.39,6.49,.4);
 wallChart(h);
 h.box(5.81,2.53,11,6.48,3.94,.445,jade);
 plate(h,5.81,3.56,11.263,5.21,.994,'行李過秤',0,cream,jade);
 h.sign(5.81,2.72,11.28,4.91,.514,'BAGGAGE',cream,jade);
 h.cyl(5.74,1.247,14.27,.477,.15,iron);
 h.cyl(5.74,1.46,14.27,.226,.361,green);
 h.box(5.74,1.646,14.27,1.18,.115,.74,brass,'metal');
 const bag=new T.Group();
 for(let i=0;i<3;i++){
  const part=new T.Mesh(new T.BoxGeometry(i?.046:.853,.414,i?.613:.576),
    new T.MeshLambertMaterial({color:i?dark:leather}));
  part.position.x=i?i===1?-.28:.28:0;bag.add(part);
 }
 bag.position.set(5.74,1.922,14.27);h.root.add(bag);
 h.rod([6.6,1.11,14.271],[6.6,2.118,14.27],.072,brass);
 h.rod([6.6,2.12,14.17],[6.6,2.12,14.41],.347,iron,'metal',32);
 h.rod([6.6,2.12,14.415],[6.6,2.12,14.439],.297,light,'paint',32);
 for(let i=0;i<16;i++){
  const a=i*pi/8;
  h.rod([6.6+.212*Math.cos(a),2.12+.212*Math.sin(a),14.45],[6.6+.283*Math.cos(a),2.12+.283*Math.sin(a),14.45],.01,iron);
 }
 const pointer=new T.Group(),hand=new T.Mesh(new T.BoxGeometry(.025,.222,.021),new T.MeshBasicMaterial({color:0x922f22}));
 hand.position.y=.111;pointer.add(hand);pointer.position.set(6.6,2.12,14.478);h.root.add(pointer);
 h.animate((t,dt,{book})=>{
  bag.visible=book.air>=2;
  pointer.rotation.z+=((bag.visible?-2.51:0)-pointer.rotation.z)*-Math.expm1(-5.89*dt);
 });
 h.box(14.44,1.28,18.55,1.631,2.51,1.57,green);
 h.solid(14.44,18.55,1.65,1.61);
 h.box(13.581,1.411,18.55,.144,.143,.95,iron);
 plate(h,13.594,1.935,18.55,1.4,.436,'航空郵件',-pi/2,cream,green);
 h.actor(7,-9.07,13.18,0,'clerk');h.actor(10,4.64,13.46,.24,'clerk');
 h.actor(6,1.344,10.59,-.53,'clerk');
 h.actor(4,-7.12,19,pi,'audience');h.actor(3,9.11,20.59,pi,'audience');
 h.actor(1,11.26,16.53,.85);h.actor(11,11.28,17.84,pi-.27);
 h.lamp(-5.34,4.16,16.5,0xffddae,48,13);h.lamp(6.94,4.23,16.655,0xffd6a7,41,14);
}
function apron(h){
 h.box(0,-.134,-26,157,.256,73,0x928d7e);
 for(let i=-6;i<=6;i++)h.box(7.95*i,-.004,-21,.045,.006,61,stone);
 h.box(0,-.2,0,200,.26,222,0x636f46);
 for(const s of pair){
  trolley(h,11.21*s,.34);
  for(let i=0;i<4;i++)luggage(h,s*7.98,0,4.21+i*.74);
  const x=38*s;
  h.box(x,3.76,-25,29.1,7.62,33,slate);
  h.box(x,8.13,-25,30.42,1.24,34,iron);
  for(let j=0;j<5;j++)panes(h,22.98*s,4.36,-36+5.68*j,4.22,2.04,h.night,-s*pi/2);
 }
 h.actor(9,5.47,2.44,pi*.83);h.actor(10,-7.76,2.32,pi*1.3);
}
export function airhaven(h){
 passage(h);terminal(h);apron(h);cabin(h);visitor(h);
}
