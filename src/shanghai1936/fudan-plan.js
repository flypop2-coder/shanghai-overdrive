// Jiangwan, late 1936. Old gate and surviving footprints aligned in the
// same metre projection as the atlas, not the modern Handan campus centre.
// https://www.fudan.edu.cn/2019/0424/c426a95982/page.htm
// https://alumni.fudan.edu.cn/52/90/c29410a414352/page.htm
// https://www.thepaper.cn/newsDetail_forward_33816094
// https://m.thepaper.cn/newsDetail_forward_30854189
import {point} from './foochow-plan.js';
const pi=Math.PI,angle=.54042;
export const lawn={x:-47,z:-8100,a:Math.cos(angle),b:-Math.sin(angle),angle};
export const site=(u,v)=>point(lawn,u,v);
export function local(x,z){
 const dx=x-lawn.x,dz=z-lawn.z;
 return [lawn.a*dx+lawn.b*dz,lawn.a*dz-lawn.b*dx];
}
const gateU=29.35,gateV=93.8;
export const arch=site(gateU,gateV);
export const oldGate=['fudan','复旦大学江湾校址','翔殷西路',arch.x,arch.z,angle,24,3.36,7.74,
 '復旦大學 私立复旦大学 复旦大学 复旦老校门 零号门 江湾校门 邯郸路 Fuh Tan University',
 '走马塘桥旁的私立复旦大学。正门铁栅饰铜徽，平日从两侧小门出入。穿过校门，左手是仙舟图书馆，向北抵西草坪。'];
export function through(x,r=0){return Math.abs(Math.abs(x)-3.75)+r<.956;}
export function gateHeight(x,z,y,r){
 if(Math.abs(x)>12+r||Math.abs(z)>1.68+r)return 0;
 const u=Math.abs(x);
 if(u>5.42+r)return Math.abs(z)<.328+r?2.56:0;
 if(y<3.08&&(through(x,r)||Math.abs(z)>.552+r))return 0;
 return u>2.83?5.12:7.74;
}
// The small branch below the northern creek and the inlet east of the
// compound are inferred from the 1936 sheet. Only the mouth is tied to
// the existing bank. Use its exact edge to avoid overlapping water meshes.
const bank=t=>[-282+405*t,-8302-162*t];
function strip(path){
 const l=[],r=[];
 for(let i=0;i<path.length;i++){
  const [u,v,w]=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
  const d=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=w*(b[1]-a[1])/d,dz=w*(a[0]-b[0])/d;
  l.push(site(u+dx,v+dz));r.push(site(u-dx,v-dz));
 }
 const xy=p=>[p.x,p.z];
 return [...l.flatMap(xy),...r.reverse().flatMap(xy)];
}
export const inlet=strip([[165,-247,4.6],[163,-215,4.26],[180,-177,5.1],[183,-141,3.93],[213,-115,4.9],
 [225,-77,4.65],[212,-41,4.33],[218,-3,4.27],[216,26,4.61],[204,54,4.07],[204,67,4.07],
 [204,80,4.07],[194,109,4.29],[167,134,5.1],[143,133,4.09],[121,140,5.3],[106,136,8.8],[97,127,9.35],[84,126,5.47],[72,132,3.34]]);
// Intersect the first pair of banks with the river's south edge.
for(const [i,j] of [[0,2],[inlet.length-2,inlet.length-4]]){
 const [x,z]=bank(0),dx=inlet[j]-inlet[i],dz=inlet[j+1]-inlet[i+1];
 const t=((inlet[i]-x)*dz-(inlet[i+1]-z)*dx)/(405*dz+162*dx);
 [inlet[i],inlet[i+1]]=bank(t);
}
// Splice rather than overlap: triangulation, the mirror, bank-wave normals,
// wet queries and the chart all see the same open mouth.
export function connectInlet(water){
 return water.map(path=>{
  if(path[0]!==-282||path[1]!==-8302||path[2]!==123||path[3]!==-8464)return path;
  const joined=path.slice(0,2);
  for(let i=inlet.length-2;i>=0;i-=2)joined.push(inlet[i],inlet[i+1]);
  return joined.concat(path.slice(2));
 });
}
export const lawns=[
 [1,0,50,105],[63.8,18.75,55,52],[116,29,23.5,55],
 [-73,-17,14.5,121],[43,-77,13.6,21],[78,-136,104,52],[51,113,24,36],[84,105.87,39,21.28]
];
export const paths=[
 [29.35,15,5.7,157],[-30,-8,5.56,162],[0,57,65,4.94],[0,-57.6,66,5.328],
 [-2.63,0,69.7,3.2],[-3.84,1.1,2.62,126],[64,48,69.8,3.962],[64,19.26,3.035,56],
 [98.2,-27.4,4.85,182],[114,60.7,35.45,3.75],[39,85.12,22,3.12],[49,95.52,3.12,23.8],[80.4,111,2.757,8.91],
 [99,115,44.1,2.63],[122,124.66,2.636,13.48],[-37,60.5,16.83,3.08],[-43.9,62.29,3.39,5.23],
 [133,67,69.93,4.618],[165.8,-14,4.637,164],[101.5,-106,140,4.73],[29.35,-84,5.7,45],
 [53.4,-63.26,44,4.075],[-33.56,41.2,7.41,3],[-33.8,-46,7.587,3.3],[-3.9,-59.5,3.72,11],
 [193,67,49,3.23],[236.3,67,38,2.744]
];
export const plank={u:204,v:67,half:7.4,r:1.52};
export const gardenSpan={u:122,v:139.7,r:1.37,half:9.64};
export function archedWalk(x,z){
 if(x<103||x>157||z< -8079||z> -8013)return null;
 const [u,v]=local(x,z),b=gardenSpan,t=(v-b.v)/b.half;
 const room=b.r-Math.abs(u-b.u);
 return Math.abs(t)>1||room<-.19?null:{room,y:.755*(1-t*t)};
}
export function collegeCeiling(x,z,r){
 if(Math.abs(x-arch.x)+Math.abs(z-arch.z)>20+r)return Infinity;
 const [u,v]=local(x,z);
 return Math.abs(v-gateV)<1.68+r&&Math.abs(u-gateU)<5.42+r?3.08:Infinity;
}
export function bridge(x,z){
 if(x<138||x>190||z< -8178||z> -8112)return null;
 const [u,v]=local(x,z);
 if(Math.abs(u-plank.u)>plank.half||Math.abs(v-plank.v)>plank.r+.18)return null;
 return plank.r-Math.abs(v-plank.v);
}
// Bounds for overhead views, pedestrians and roofs all use the built
// wings. Empty recesses at the library and the Ionic porch stay open.
export function roofParts(key,w,d,y,rise){
 if(key==='sienchow')return [[0,0,17.46,12.04,y,3.58],[-13.41,0,9.36,d,y+.31,3.44],[13.41,0,9.36,d,y+.31,3.44]];
 if(key==='chien')return [[0,0,25.42,d,y,4.49],[-19.355,0,13.29,d-1.86,y-.59,3.32],[19.355,0,13.29,d-1.86,y-.59,3.32]];
 if(key==='tsebin')return [[0,-1.852,28,14.496,y,.468],[-20.4,-.521,12.8,17.158,y+.38,.47],[20.4,-.521,12.8,17.158,y+.38,.47]];
 return [[0,0,w,d,y,rise]];
}
export function roofAt(q,u,v,pad=0,y=0){
 let top=0;
 for(const [x,z,w,d,h,rise]of q.parts){
  const i=Math.abs(u-x),j=Math.abs(v-z);
  if(i>w/2+pad||j>d/2+pad)continue;
  top=Math.max(top,h+rise*Math.min(1,Math.max(0,(d/2-j)/(d*.5)),Math.max(0,(w/2-i)/Math.min(d*.35,w*.27))));
 }
 if(q.key==='tsebin'&&v>5.393-pad&&Math.abs(u)<7.53+pad){
  if(y>10.15)return Math.max(top,12.55);
  if([2.03,6.108].some(x=>Math.hypot(Math.abs(u)-x,v-8.125)<.49+pad))return Math.max(top,12.25);
 }
 return top;
}
export function onCampus(x,z){
 if(x< -312||x>341||z< -8430||z> -7920)return false;
 const [u,v]=local(x,z);
 return u>=-116&&u<=226&&v>=-177&&v<=103||u>-12&&u<176&&v>102&&v<152;
}
export function college(net,parcel,slots,clear,dry,entry){
 const lots=[],places=[],views=[],byKey=new Map();
 const road=entry.road;
 function build(key,u,v,turn,w,d,f,h,rise,style){
  const {x,z}=site(u,v);
  const q=parcel(x,z,angle+turn,w,d,{futan:true,reserved:true,key,u,v,f,h,style,parts:roofParts(key,w,d,h,rise)});
  if(!dry(q)||!clear(q))throw Error('复旦大学地块冲突 '+key);
  slots.add(q,x,z,x,z,Math.hypot(w,d)/2+10);
  byKey.set(key,q);lots.push(q);return q;
 }
 const common={road,name:road,futan:true,boulevard:true,e:entry.e,x:entry.x,z:entry.z,d:entry.d,heading:entry.heading,sign:entry.sign};
 const via=[[25.6,99.73],[25.6,89.72],[gateU,85.12]];
 function stop(q,label,alias,desc,event,way,dist=q.d/2){
  const front=point(q,0,dist),door={...point(q,0,dist+1.774),heading:q.angle+pi,lookUp:.186,pitch:-.258};
  const a={...common,label,alias,desc,stroll:door,front,facade:front,siteCenter:q,angle:q.angle,
   approach:via.concat(way).map(p=>site(...p))};
  if(event)Object.assign(a,{id:q.key,mark:label.slice(0,1),title:label,door,event,exit:{...door,heading:q.angle}});
  q.name=label;places.push(a);
 }
 const library=build('sienchow',-4,72.8,pi,36.18,17.66,2,8.27,3.6,'hall');
 library.outsideShell='复旦大学 · 仙舟图书馆外墙';
 stop(library,'仙舟图书馆','仙舟馆 奕住堂 仙舟圖書館 700号楼 校史馆 薛仙舟 复旦大学图书馆',
  '1929年奕住堂扩建两翼，楼上楼下改作图书馆。过中门是阅览席，钢书架和开本各异的书刊参照老照片推绘。','查目录、入座阅览、上楼看书库',[[29.35,57],[-4,57]],6.02);
 const hall=build('chien',-48,-8.1,pi/2,52,17.84,2,9.195,4.49,'hall');
 hall.outsideShell='复旦大学 · 简公堂外墙';
 stop(hall,'简公堂','簡公堂 简公堂教室 照南堂 复旦剧社 200号楼','西草坪西侧的两层教学楼，中部屋顶高出两翼。楼上曾作讲演和戏剧演出之用。','看教室、黑板和楼上排演',[[29.35,57],[-30,57],[-30,-8.1]]);
 const first=build('firstHall',-3.82,-75.4,0,45.6,19.77,3,10.476,4.74,'dormer');
 stop(first,'复旦第一学生宿舍','第一宿舍 学生第一宿舍 相辉堂旧址 相辉堂 复旦男生宿舍','三层砖楼，顶层开玻璃气窗。校方记载共57间，可住246人。战后才在此建礼堂。','看书桌、床架与顶层气窗',[[29.35,-57.6],[-3.82,-57.6]]);
 const med=build('practiceSchool',-48.69,-57.63,pi/2,37.54,19.56,3,11.56,3.58,'school');
 stop(med,'复旦实验中学宿舍','心理学院附属实验中学 实验中学 300号楼 寒冰馆','1926年在简公堂北侧建成，底楼原有办公室和浴室，二楼设两间教室。',null,[[29.35,-57.6],[-30,-57.6]]);
 const fifth=build('fifthHall',-47.87,41.19,pi/2,30,17.79,3,11.71,3.89,'school');
 stop(fifth,'复旦第五宿舍','第五学生宿舍 相伯堂 100号楼 复旦第五学生宿舍','1935年兴建的三层宿舍。战后整修为两层，才定名相伯堂。',null,[[29.35,57],[-30,57],[-30,41.19]]);
 const science=build('tsebin',64,-21.46,0,53.6,18.2,4,15.875,.468,'ionic');
 stop(science,'子彬院','复旦心理学院 生物学系 郭任远 子彬楼 数学楼 小白宫 复旦大学101教室',
  '1925年兴建，四根爱奥尼亚式柱子朝向草坪。一楼设办公处和一〇一教室，楼上曾有标本陈列室。','看布告、一〇一教室与楼上陈列',[[29.35,48],[64,48],[64,.331]],5.396);
 const east=build('eastHall',126.47,41.53,pi,42.32,12.836,2,8.031,3.059,'ladies');
 stop(east,'东宫女生宿舍','复旦东宫 東宮 东宫 女生宿舍 陈性初','1928年落成，绿窗红壁，门前有一圈绿篱。校刊记载的院落位置和陈设只保留大致关系。','入门厅、看自习桌和寝室',[[29.35,48],[98.2,48],[98.2,22],[126.47,22]]);
 const gym=build('collegeGym',58.6,-89.74,0,40.38,21.202,1,8.73,4.52,'court');
 stop(gym,'复旦体育馆','复旦大学体育馆 校内体育馆 复旦篮球场','战前体育馆在第一宿舍附近。屋架、场线与器材参考同时期学校体育馆推绘。','进场看木地板、篮架和罚球练习',[[29.35,-63.26],[58.6,-63.26]]);
 const four=build('fourthHall',64,-48.76,0,53.08,13.71,3,10.412,3.32,'school');
 stop(four,'复旦第四宿舍','第四学生宿舍 第四宿舍','战前校园照片中可见体育馆与子彬院之间的宿舍。其进深、开间和层数按相邻宿舍估计。',null,[[29.35,-36.17],[64,-36.17]]);
 const canteen=build('collegeMess',125.87,-54.117,0,37.31,19.167,1,5.017,3.064,'refectory');
 stop(canteen,'复旦学生饭厅','学生膳堂 学生食堂 复旦食堂','按当时大学合桌用饭的情景搭建。膳堂位置、饭票和当日菜色均为示意。','看饭票、打饭口和长桌',[[29.35,48],[98.2,48],[98.2,-34],[125.87,-34]]);
 // https://www.fudan.edu.cn/2019/0424/c426a95996/page.htm
 // https://www.fudan.edu.cn/2019/0424/c426a95991/page.htm
 const villa=build('yenHouse',80.4,102.8,0,16.74,11.72,2,7.465,2.74,'garden');
 villa.outsideShell='复旦大学 · 燕园小楼外墙';
 stop(villa,'登辉园','燕园别墅 登輝園 南轩 王谢园林 复旦燕园','1935年购入的私园。1936年冬，园中小楼得名登辉园，战后才称南轩。原楼已拆除，内外陈设参考同时期江湾住宅推绘。','访客厅、上楼凭窗看校河',[[49,85.12],[49,105],[59,115],[80.4,115]]);
 const clinic=build('peilin',-43.9,71.9,pi,24.86,14.16,3,11.29,4.016,'clinic');
 stop(clinic,'佩琳院','复旦大学校医院 校医院 湯佩琳 汤佩琳 复旦校医院','1931年落成的三层校医院在仙舟馆西侧。一层为诊室，二层病房，顶层是医护宿舍。具体开间、床位与分区为推绘。','访候诊处、病房和医护宿舍',[[29.35,57],[-29.6,57],[-31,60.5],[-43.9,60.5]]);
 build('annex',149.66,-96.4,0,32.4,11.2,2,7.91,2.805,'annex');
 build('service',187.75,-51.215,pi,26.4,10.1,1,4.264,2.391,'annex');
 build('store',156.25,-11.046,pi/2,28.63,10,1,4.124,2.36,'annex');
 build('shed',-84.1,-97.72,pi/2,26.67,10.5,1,4.224,2.337,'annex');
 const approach=entry.walk;
 const nearGate={x:entry.facade.x-approach.u*26,z:entry.facade.z-approach.v*26};
 const angleTo=(from,to)=>Math.atan2(to.x-from.x,to.z-from.z);
 entry.stroll={...nearGate,heading:angleTo(nearGate,arch),streetView:{heading:angleTo(nearGate,arch),tilt:.093,fov:59}};
 function look(q,label,alias,eye,target,desc,tilt=.17,fov=66){
  const stroll=site(...eye),facade=site(...target);
  views.push({...common,label,alias,stroll:{...stroll,heading:angleTo(stroll,facade),streetView:{heading:angleTo(stroll,facade),tilt,fov}},siteCenter:q,facade,desc});
 }
 look(hall,'复旦西草坪','复旦大学西草坪 老复旦 复旦大学草坪', [22.479,17.317],[-46,-8],'向西望简公堂的三段屋脊，南为图书馆，北为宿舍。',.124,68);
 look(library,'仙舟馆前','奕住堂正面',[-4,19.7],[-4,73],'面向两翼扩建后的仙舟图书馆。',.126);
 look(science,'子彬院前','子彬院正面',[60,41.88],[64,-19],'从草坪看四根柱子和两侧突出的翼楼。',.138);
 look(first,'复旦北望','第一宿舍正面',[-16,-9],[-4,-75],'宿舍顶层的气窗朝着草坪。',.115);
 look(east,'东宫花园','绿篱与红墙',[133,-6],[126,41],'从绿篱间看东宫。',.114);
 look(gym,'复旦操场','复旦运动场',[39.152,-159],[67,-87],'草地、跑道和球门据同期学校设施推绘。',.064);
 look(science,'校河板桥','复旦板桥 复旦八景 板桥春水',[216.317,70.112],[192,63],'东侧水系和桥位参考校史记载及江湾旧图，岸线与木桥细节推绘。',-.081);
 look(villa,'燕园','复旦燕园 燕園小楼',[89.3,116.94],[79.4,104],'小楼、假山与溪水。绕至东侧可沿石桥过水。小桥位置据园林旧貌推绘。',.113,70);
 look(villa,'燕园小桥','燕园拱桥',[119.7,127.7],[124,141.1],'桥边回看燕园曲径。',-.078);
 look(villa,'复旦柳径','柳径莺声',[98.3,113.26],[122,136.71],'校河岸边的柳树与步道。',-.098);
 function ground(x,z,best){
  if(x< -329||x>380||z< -8430||z> -7900)return best;
  const span=archedWalk(x,z);
  if(span)return span.room;
  const room=bridge(x,z);
  if(room!==null)return room;
  const [u,v]=local(x,z);
  if(!onCampus(x,z)&&!(u>214&&u<270&&v>37&&v<95))return best;
  if(net.wet(x,z))return best;
  if(gateHeight(u-gateU,v-gateV,0,.23)>0)return -1;
  for(const q of slots.at(x,z))if(q.futan){
   const i=(x-q.x)*q.a+(z-q.z)*q.b,j=(z-q.z)*q.a-(x-q.x)*q.b;
   if(Math.abs(i)<q.w/2+.25&&Math.abs(j)<q.d/2+.25&&roofAt(q,i,j,.244)>0)return -1;
  }
  return Math.max(best,1.86);
 }
 return net.futan={places,views,byKey,lots,entry,ground};
}
