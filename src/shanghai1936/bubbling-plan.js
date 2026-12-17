import {world} from './nanking-plan.js';
import {westBuildings,onWestPath} from './west-gardens.js';
import {pose} from './network.js';

// Old Shanghai point inventory and 1936/37 street plans in the game's
// metre grid. Fit secondary building depths to lanes, never onto a tramway.
// https://gis.sinica.edu.tw/shanghai/   Shanghai_20K_1937_1 z17 109750/53559
const pi=Math.PI;
const survey=[
 ['ching','静安寺','静安寺路',-5276.01,82.71,.519,75,83,16.8,
  '靜安寺 静安古寺 天下第六泉 涌泉 沸井 大雄宝殿 三圣殿 静安寺庙会 Bubbling Well Ching An Ssu',
  '在寺前看涌泉井栏，穿过旧山门进院。大殿东侧是三圣殿。寺前的四狮梵幢还未建造。','寺','从旧山门进院'],
 ['guandi','关帝庙','静安寺路',-5235.69,147.8,pi+.519,17.3,17.21,9.91,
  '關帝廟 关圣庙 静安寺路公墓','隔着电车轨道望向静安寺。门前有香烛摊。'],
 ['brigade','静安寺救火会','愚园路',-5321.54,-65.33,.688,32,31.1,32.1,
  '静安消防站 胶州路 愚园路350号 消防队 瞭望塔 消防站 Bubbling Well Fire Station',
  '愚园路弯道北面的三层救火会。向上看车库上方的长窗和方形瞭望塔。'],
 ['office','静安寺邮局','愚园路',-5388.62,101.53,pi+.287,23.42,12.14,8.6,
  '静安寺邮政局 愚园路185号 大同百货 Bubbling Well Post Office',
  '愚园路一百八十五号。沿街的英文局名和小门楣按旧照推绘。'],
 ['depot','上海电车公司车库','赫德路',-4848.09,133.65,-1.219,134,125,12.84,
  '上海電車公司 电车仓 英商电车公司 安南路 福煦路 铜仁路 赫德路电车厂 英电 静安寺电车场 Tramway Car Sheds',
  '安南路、福煦路之间，沿赫德路望向并排的有轨电车库。车棚与调车线依地块推绘。'],
 ['burlington','沧洲饭店','静安寺路',-4527.43,-381.76,.446,79,37,16.6,
  '滄洲飯店 沧州饭店 静安寺路1225号 Burlington Hotel 锦沧文华',
  '静安寺路北侧的花园饭店，弧形客房楼围着草坪。可在门厅登记，再去宴会厅赴婚宴。','宴','大堂与婚宴厅'],
 ['plaza','大都会花园舞厅','戈登路',-4280.57,-524.99,1.973,44,39,13.36,
  '大都會花園舞廳 大都会游泳池 梅龙镇广场 江宁路 静园书场',
  '原大华饭店地块上的八角形舞厅，向戈登路开门。'],
 ['salvation','万国殡仪馆','胶州路',-5477.93,-356.74,pi-1.046,43,39,12.08,
  '萬國殯儀館 万国殡仪馆 胶州路 赵家桥','胶州路旁的殡仪馆礼堂，临街陈列鲜花。']
];
const names=['綢 緞','書 局','鐘 錶','茶 莊','鞋 帽','銀 樓','花 行','照 相','西 服','藥 房'];
function address(net,q,dx=0){
 const front=world(q,dx,q.d/2);
 const {e,d,dist,x,z}=net.nearest(front.x,front.z,q.road);
 const sign=Math.sign(e.v*(front.x-x)-e.u*(front.z-z));
 const side=pose(e,d,sign,e.w/2-1.932);
 const angle=Math.atan2(x-front.x,z-front.z),reach=dist-e.w/2;
 const a={...side,name:q.road,road:q.road,label:q.name,desc:q.desc,alias:q.alias,
  siteCenter:q,boulevard:true,westEnd:true,front,facade:front,angle,sign,reach,e,d};
 if(!q.mark)return a;
 const depth=q.key==='ching'?2.244:1.902;
 const door={...pose(e,d,sign,dist-depth),heading:angle+pi};
 const exit={...pose(e,d,sign,dist-Math.min(2.91,reach-.841)),heading:angle};
 net.forecourts.push({x,z,u:(front.x-x)/dist,v:(front.z-z)/dist,len:dist,width:q.key==='ching'?4.4:2.278,westEnd:true});
 return {...a,door,exit,id:q.key,mark:q.mark,title:q.name,event:q.event};
}
export function westSurvey(net,parcel,slots,barriers,clear,dry,monuments){
 const lots=[],places=[];
 function add(q){
  lots.push(q);slots.add(q,q.x,q.z,q.x,q.z,Math.hypot(q.w,q.d)*.5+19);
 }
 for(const [key,name,road,x,z,angle,W,D,h,alias,desc,mark,event]of survey){
  const best=parcel(x,z,angle,W,D,{name,key,road,h,desc,alias,mark,event,westEnd:true,reserved:true});
  if(!clear(best)||!dry(best))throw Error('沪西地块与街道重叠 '+name);
  add(best);
  const o=address(net,best);
  places.push(o);
  if(o.reach>7){
   const {x:X,z:Z}=o.front;
   barriers.add(parcel((X+o.x)*.5,(Z+o.z)*.5,o.angle,Math.min(132,best.w+2.63),Math.hypot(X-o.x,Z-o.z),{}),o.x,o.z,X,Z,17);
  }
 }
 const hotel=monuments.find(q=>q.id==='paramount');
 if(hotel)places.push(address(net,{...hotel,key:'paramount',mark:'舞',event:'舞场与回马廊',
  alias:'百樂門大飯店 百乐门大饭店 Paramount Ballroom 极司非而路 愚园路218号',
  desc:'穿过弧形挑檐下的入口，沿主楼梯上二楼的大舞场。三楼回马廊可以俯看舞池。'},12.46));

 // Shop bays, villas and lane gates along the principal approaches.
 for(const e of net.edges){
  const yuyuan=e.name==='愚园路'&&e.x> -6180&&e.x< -4950;
  const main=e.name==='静安寺路'&&e.x> -5530&&e.x< -3890;
  const cross=['极司非而路','胶州路','赫德路','哈同路','戈登路'].includes(e.name)&&e.x> -6160&&e.z<310&&e.z> -595;
  if(!main&&!yuyuan&&!cross||e.len<23)continue;
  const n=Math.ceil(e.len/36),start=e.a.arms.length>2?10.63:.422;
  const step=(e.len-start-(e.b.arms.length>2?10.63:.422))/n;
  if(step<12)continue;
  for(const s of [-1,1])for(let j=0;j<n;j++){
   const seed=e.id*97+7*j+3*s;
   const villa=!main&&seed%3!==0,wall=villa?8:4.47;
   for(const r of [1,.832,.63]){
    const w=(step-.417)*r,d=(villa?14.619:12.14)*r;
    const o=pose(e,start+(j+.5)*step,s,e.w/2+d*.5+wall);
    const key=villa?'villa':'row',angle=Math.atan2(-s*e.v,s*e.u);
    const q=parcel(o.x,o.z,angle,w,d,{key,road:e.name,seed,h:villa?10.567:seed%2?11.54:8.05,
     sign:names[seed%names.length],westEnd:true,reserved:true});
    if(net.weihai?.reserved?.(q.x,q.z))break;
    if(clear(q)&&dry(q)){add(q);break;}
   }
  }
 }
 for(const [key,name,x,z,angle,w,d,h] of westBuildings){
  if(net.garden(x,z))add(parcel(x,z,angle,w,d,{key,name,h,westEnd:true,park:true,reserved:true}));
 }
 // Stone markers are not houses. Keep them in a separate draw batch
 // but register the same positions in the pedestrian collision index.
 const markers=[],cemetery=net.garden(-5135,172);
 if(cemetery)for(let j=-5;j<9;j++)for(let i=-18;i<19;i++){
  const x=-5115+7.674*i+2.314*j,z=201-1.537*i+11.393*j,seed=(j+8)*41+i+20;
  if(net.garden(x,z)!==cemetery||net.support(x,z)>-8||onWestPath(x,z,6.1)||
   Math.hypot(x+5135,z-172)<21||z>253&&Math.abs(x+5194-(z-257)*.176)<13||seed%7===0)continue;
  const h=seed%11===0?2.636:seed%3===0?1.818:1.077+.172*(seed%4);
  const q=parcel(x,z,.199,1.37,.741,{seed,key:'marker',westEnd:true,reserved:true,h});
  markers.push(q);slots.add(q,x,z,x,z,3);
 }
 return {lots,places,markers};
}

export function westHeight(q,x,z,r=0,y=0){
 const side=Math.abs(x);
 switch(q.key){
  case 'ching':
   if(side<20+r&&Math.abs(z+20)<13+r)return 16.8;
   if(x>16-r&&z< -9+r)return 12.4;
   if(side<17+r&&Math.abs(z-28.16)<9+r)return 11.34;
   if(side>22-r)return 8.82;
   return z>34&&side>17||z< -38?3.2:0;
  case 'pavilion':return y>=3.46?q.h:Math.abs(side-2.182)<.22+r&&Math.abs(Math.abs(z)-2.182)<.22+r?3.52:
   side<.849+r&&Math.abs(z)<.746+r?.733:0;
  case 'chapel':return side<2.78+r&&z>7.44-r?20.5:11.35;
  case 'guandi':return 9.91;
  case 'brigade':return Math.abs(x-2.32)<3.173+r&&Math.abs(z+6.37)<3.375+r?32.1:13.2;
  case 'plaza':return Math.hypot(x,z)<18.44+r?13.36:0;
  case 'depot':return z<36+r?12.84:0;
  case 'villa':return side<q.w*.456+r?10.57:0;
  default:return q.h;
 }
}

// Derive enclosure runs only after the approach solver has selected
// the gate. Registrations use the same trimmed length as the meshes.
export function enclosures(net,parcel,slots){
 const runs=[];
 for(const [label,outline] of net.plan.parks){
  if(label!=='爱俪园'&&label!=='静安寺路公墓')continue;
  const gate=net.gates.find(g=>g.label===label);
  if(!gate)continue;
  const privateWall=label==='爱俪园';
  for(let i=0;i<outline.length;i+=2){
   const j=(i+2)%outline.length,a=outline[i],b=outline[i+1];
   const dx=outline[j]-a,dz=outline[j+1]-b,n=Math.ceil(Math.hypot(dx,dz)/4.776),w=Math.hypot(dx,dz)/n;
   for(let k=0;k<n;k++){
    const x=a+dx*(k+.5)/n,z=b+dz*(k+.5)/n;
    if(Math.hypot(x-gate.x,z-gate.z)<w*.5+8.716||net.support(x,z)>-w*.5-1.426||onWestPath(x,z,3.742))continue;
    const q=parcel(x,z,Math.atan2(-dz,dx),w,.42,{h:privateWall?2.521:1.825,privateWall,westEnd:true,reserved:true,key:'boundary'});
    slots.add(q,x,z,x,z,w);runs.push(q);
   }
  }
 }
 return runs;
}
