// The block fronts are registered to surveyed street junctions, not a
// north/south grid. Compare 1936 roads and the later 1939 trade sheets.
// https://gis.sinica.edu.tw/showwmts/index.php?l=Shanghai_31580_1936&s=shanghai
// https://gis.sinica.edu.tw/showwmts/index.php?l=shanghai_1939&s=shanghai
// Later subdivisions (e.g. Weihai Villas, 1938) do not establish occupancy.
import {pose} from './network.js';
import {point} from './foochow-plan.js';
import {signedMargin} from './nanking-plan.js';

export const avenue='静安寺路',lane='纳物巷',garden='张家花园总弄',terrace='静安别墅总弄',yates='同孚路',weihai='威海卫路',moulmein='慕尔鸣路',medhurst='麦特赫司脱路',sea='青海路';
const pi=Math.PI;
export const yaw=Math.atan2(96,237);
function grid(x,z,theta){
 const a=Math.cos(theta),b=-Math.sin(theta);
 return {x,z,a,b,angle:theta,at:(u,v)=>({x:x+u*a-v*b,z:z+u*b+v*a}),read:(X,Z)=>[(X-x)*a+(Z-z)*b,(Z-z)*a-(X-x)*b]};
}
export const zhang=grid(-3990,-528,yaw);
export const villas=grid(-4113,-532,Math.atan2(121,266));
export const yatesGrid=grid(-3733,-692,Math.atan2(138,373));
export const clubGrid=grid(-3385,-748,.021);

// Preserve road ids for tram schedules. An entrance must be an actual
// node in the graph, so a route can enter from either end of the lane.
export function gardenRoads(roads,book){
 // Keep both older Chinese names and the municipal English name
 // searchable, but use the mid-thirties name on street and tram maps.
 for(let i=0;i<roads.length;i++)if(roads[i][0]==='斜桥弄'){
  roads[i]=[lane,...roads[i].slice(1)];
  book[lane]??=['LOVE LANE','吴江路','斜桥弄','斜桥路','納物巷'];
 }
 function join(name,width,x,z,X,Z,a,b,aliases){
  if(roads.some(r=>r[0]===name))return;
  const i=roads.findIndex(r=>r[0]===weihai&&r.some((v,j)=>j>=3&&j%2===1&&v===X&&r[j+1]===Z));
  if(i<0)throw Error('缺少威海卫路口 '+name);
  const r=roads[i].slice();
  for(let j=3;j<r.length-2;j+=2){
   if(r[j]===X&&r[j+1]===Z&&r[j+2]===-3894||r[j]===-3894&&r[j+2]===X&&r[j+3]===Z){
    r.splice(j+2,0,a,b);roads[i]=r;roads.push([name,width,0,x,z,a,b]);book[name]=aliases;return;
   }
  }
  throw Error('总弄接入点已移动 '+name);
 }
 join(garden,9,-3917,-583,-3691,-329,-3798,-309,['张园总弄','威海路590弄','张家花园','张园','Chang Garden']);
 join(terrace,6.42,-4113,-532,-4023,-258,-3992,-266,['南京西路1025弄','静安别墅','静安别墅弄','Ching An Villas']);
}
export function reserved(x,z){
 if(x< -4478||x> -3130||z< -987||z> -123)return false;
 const [u,v]=zhang.read(x,z);
 // Reserve the entire forecourt to the street, including the space in
 // front of a setback (otherwise generic shops conceal both entrances).
 return x> -4041&&x< -3970&&z> -713&&z< -627
  ||x> -3778&&x< -3713&&z> -813&&z< -767
  ||u> -187&&u<298&&v> -114&&v<256+Math.max(0,u*.289)
  ||x> -3750&&x< -3251&&z> -790&&z< -328
  ||x> -4426&&x< -4313&&z> -376&&z< -270;
}
export function height(q,x,z,r=0){
 const {w,d,h}=q;
 if(Math.abs(x)>w/2+r||Math.abs(z)>d/2+r||q.polygon&&signedMargin(q.polygon,x,z)>r)return 0;
 if(q.row&&z>d/2-q.yard+r){
  const dx=x+w/2,i=Math.min(q.n-1,Math.max(0,Math.floor(dx/q.pitch)));
  const dx0=dx-(i+.5)*q.pitch;
  if(Math.abs(dx0)>q.pitch/2-.084-r)return 1.493;
  if(z>d/2-.177-r){
   if(i===q.visit&&Math.abs(dx0)<1.029-r)return 0;
   return q.villa?1.45:2.493;
  }
  return 0;
 }
 if(q.key==='wang77'&&Math.hypot(x,z)<3.576+r)return h+1.137+Math.sqrt(Math.max(0,3.576**2-x*x-z*z));
 if(q.key==='medhurst'&&Math.abs(x)<6.43+r)return 42.655;
 return h+(q.rise||0)*(1-Math.min(1,Math.abs(z+(q.yard||0)/2)/((d-(q.yard||0))/2)));
}

export function quarter(net,parcel,slots,clear,dry){
 const lots=[],places=[],views=[],byKey=new Map();
 function put(key,base,u,v,turn,w,d,f,h,props={}){
  const {x,z}=base.at(u,v);
  const q=parcel(x,z,base.angle+turn,w,d,{key,f,h,weihai:true,reserved:true,...props});
  if(!clear(q)||!dry(q)){
   if(q.fill)return;
   throw Error('静安寺路地块冲突 '+key);
  }
  lots.push(q);byKey.set(key,q);
  slots.add(q,x,z,x,z,Math.hypot(w,d)*.5+18);
  return q;
 }
 function pin(q,road,label,alias,desc,dx=0,room,options={}){
  const edge=options.front||point(q,dx,q.d/2);
  const turn=options.angle??q.angle;
  const near=options.near||{x:edge.x+Math.sin(turn)*1.913,z:edge.z+Math.cos(turn)*1.913};
  const approach=options.path||[];
  const start=approach[0]||near;
  const {e,d,x,z}=net.nearest(start.x,start.z,road);
  const sign=Math.sign((start.x-x)*e.v-(start.z-z)*e.u)||1;
  const bay=Math.max(3.712,Math.min(d,e.len-3.712));
  const stroll={...near,heading:turn+pi,lookUp:.192,pitch:-.285};
  const a={...pose(e,bay,sign,Math.max(.849,e.w/2-1.832)),e,d:bay,sign,label,alias,desc,road,name:road,
   siteCenter:q,facade:edge,front:edge,weihai:true,boulevard:true,angle:turn,stroll,approach,reach:Math.hypot(x-edge.x,z-edge.z)-e.w/2};
  if(room)Object.assign(a,{id:options.id||q.key,title:label,mark:room[0],event:room[1],door:stroll,exit:{...near,heading:turn}});
  q.road=road;q.name=label;places.push(a);return a;
 }
 function view(q,road,label,alias,eye,target,desc,tilt=.103,fov=65){
  const {e,d,x,z}=net.nearest(eye.x,eye.z,road);
  const side=Math.sign((eye.x-x)*e.v-(eye.z-z)*e.u)||1;
  const heading=Math.atan2(target.x-eye.x,target.z-eye.z);
  let bay,sign,parking,score=Infinity;
  // Never spawn the camera in the parked car or between it and the
  // landmark. Prefer a bay behind the eye and off the cross street.
  for(const delta of [0,-11,11,-19,19,-31,31])for(const k of [side,-side]){
   const dist=Math.max(4.75,Math.min(d+delta,e.len-4.75));
   const candidate=pose(e,dist,k,Math.max(.89,e.w*.5-1.803));
   const dx=candidate.x-eye.x,dz=candidate.z-eye.z;
   const depth=dx*Math.sin(heading)+dz*Math.cos(heading),r=Math.hypot(dx,dz);
   const cost=(r<8?1000-r*20:0)+(depth>0?depth*2.65:0)+Math.abs(delta)+r*.047+(k===side?0:.76);
   if(cost<score){bay=dist;sign=k;parking=candidate;score=cost;}
  }
  views.push({...parking,e,d:bay,sign,label,alias,desc,name:road,road,siteCenter:q,facade:target,
   weihai:true,boulevard:true,stroll:{...eye,heading,streetView:{heading,tilt,fov}}});
 }
 function row(key,base,u,U,v,n,kind='grey',first=0,depth=15.31){
  const villa=kind==='villa',f=villa||kind==='new'?3:2,yard=villa?3.194:2.775;
  return put(key,base,(u+U)*.5,v,0,U-u,depth,f,f*3.486+.221,
   {row:true,n,kind,villa,first,pitch:(U-u)/n,yard,rise:villa?1.921:1.661});
 }

 // The west-front developers sold narrow strips along Moulmein Road.
 // At the centre, two compounds share a lane between the halls.
 const A=zhang,at=A.at;
 const wing=put('wang77',A,57.976,45.2,0,38.719,26.42,3,12.114,{rise:1.485});
 pin(wing,garden,'张家花园七十七号','威海路590弄77号 王俊臣旧居 王公馆 张园77号 王氏花园住宅','一九二一年设计。两座三开间并置，中间以圆顶贯通，底楼面向前院开外廊。',0,null,{path:[at(89.983,62.12)]});
 const court=put('wang41',A,64.08,158.382,0,25.277,32.112,3,11.912,{rise:1.51});
 pin(court,garden,'张家花园四十一号','威海路590弄41号 王宪臣旧居 王氏宅 大耀建筑公司','王宪臣建于一九三二年的多进式公馆。西侧三十五支弄另有三排三开间住宅。',0,null,{path:[at(92.827,177.56)]});
 const study=put('zhangHall',A,121.927,109.172,0,30.02,34.184,3,11.238,{rise:1.538});
 put('eastHouse',A,157.348,109.172,0,26.642,34.184,3,11.238,{rise:1.538});
 pin(study,garden,'张园大客堂','威海路590弄72支弄1号 张家花园大客堂 光明小学 里弄公馆 張園','一九二八年建，两宅并列，中间有辅弄。西宅曾租作私立学校，客堂、天井、课堂按三十年代中后期的记载推绘。',0,['学','石库门、天井与课室'],{path:[at(92,129.38)]});
 const wu=put('gardenWu',A,196.017,2.888,0,65.31,33.268,3,13.092,{rise:2.336});
 pin(wu,garden,'斜桥弄巨厦','吴培初住宅 吴宅 吴氏大宅 邬达克 公惠医院 吴江路 张园东区 Love Lane','一九三二年建成的吴氏双宅，三开间并置。西宅用中式陈设，东宅偏西式。外廊和尖券参照旧立面图。',0,['宅','门厅、中式西宅和西式东宅'],{path:[at(90.027,23.468)]});
 put('wuReturn',A,219,46.468,0,19.087,45.121,2,8.472,{rise:1.346});
 const gate=put('zhangGate',A,58.878,241.815,0,36.211,21.253,2,8.187,{rise:1.497});
 pin(gate,weihai,'张家花园南口','威海路590弄入口 泰兴路南端 张家花园里弄','威海卫路沿街的石库门。由总弄向北可到纳物巷（斜桥弄），旧日经营性的张园已在一九一九年停业。');
 const dk=row('deqing0',A,11.114,46.151,12.111,6,'red');
 pin(dk,moulmein,'德庆里','茂名北路 德慶里 张园西区','沿慕尔鸣路的六道短弄。门楣、红砖与青砖墙面逐排变化。',0,null,{front:at(11.114,12),angle:yaw-pi/2});
 for(let i=1;i<6;i++)row('deqing'+i,A,11.114,30.612,12.111+i*19.818,4,i%2?'grey':'red',0,15.888);
 const rng=row('rong0',A,11.114,44.684,131.057,6,'new');
 pin(rng,moulmein,'荣康里','榮康里 张园荣康里 茂名北路','临街石库门后面分出三条短弄。',0,null,{front:at(11.114,131.057),angle:yaw-pi/2});
 for(let i=1;i<3;i++)row('rong'+i,A,11.114,45.732,131.057+i*18.451,6,'new');
 const zx=row('zen0',A,11.114,40.041,186.449,5,'red');
 pin(zx,moulmein,'震兴里','震興里 茂名北路 张园西区','三条并排的里弄，青砖山墙向街，独门天井朝南。',0,null,{front:at(11.114,186.449),angle:yaw-pi/2});
 for(let i=1;i<3;i++)row('zen'+i,A,11.114,40.041,186.449+i*18.327,5,'red');
 for(let i=0;i<3;i++)row('children'+i,A,51.432,77.048,186.261+i*17.88,3,'new',0,14.513);
 for(const [i,j]of [[0,76.923],[1,95.261],[2,115.098]])row('west'+i,A,37.089,78.222,j,7,'grey');
 for(let i=0;i<2;i++)row('lotNorth'+i,A,103.563,159.941,41.146+i*20.683,9,'new');
 for(let i=0;i<3;i++)row('school'+i,A,166.65,201.398,37.985+i*19.93,6,'grey');
 for(let i=0;i<6;i++)row('shared'+i,A,176.12,214.523,98.74+i*20.028,6,'red');
 for(let i=0;i<7;i++)row('south'+i,A,107.468,169.019,143.962+i*17.66,10,i%2?'red':'grey',0,14.682);
 for(let i=0;i<4;i++)row('sEast'+i,A,176.811,234.977,220.314+i*18.891,9,'new');
 for(let i=0;i<10;i++)row('yates'+i,A,234.257,264.293,16.471+i*18.846,6,'grey',0,14.86);
 put('eastYard',A,244.212,-19.628,0,15.325,20.942,2,7.521,{rise:1.234});
 for(let i=0;i<11;i++)put('eastShop'+i,A,277.641-i*.521,-32.675+i*30.546,pi/2-.032,27.157,12.921,3,11.462,{shop:true});
 const Z=j=>j*20.186+36.325;
 // Ching An Villas. Facing runs in the central portion with
 // enclosed courts to the south and a service door on the reverse.
 const V=villas;
 for(let j=0;j<11;j++){
  const left=j<4?8:9,right=j<4?10:9;
  row('jingW'+j,V,-6.433-left*5.387,-6.433,Z(j),left,'villa',0,16.14);
  row('jingE'+j,V,6.433,6.433+right*5.387,Z(j),right,'villa',0,16.14);
 }
 const villa=byKey.get('jingE4');
 villa.visit=1;const vx=(villa.visit+.5)*villa.pitch-villa.w/2;
 pin(villa,terrace,'静安别墅住宅','静安别墅室内 1025弄里弄住宅 靜安別墅','三层新式里弄的起居空间。支弄、小院与木楼梯是这组住宅的主要特征，室内陈设据同期同类房屋推绘。',vx,['居','铁门、起居室和阁楼'],{id:'chingVilla',front:point(villa,vx,villa.d/2-villa.yard),path:[V.at(0,Z(4)+10.103),point(villa,vx,10.103)]});
 for(const k of [-1,1])put('jingStreet'+k,V,k*21.473,19.173,pi+.143,29.763,10.848,3,10.828,{shop:true});
 for(let j=0;j<4;j++)put('jingSide'+j,V,72.433,57.393+j*41.823,pi/2,38.002,11.4,2,8.147,{shop:true});

 const Y=yatesGrid;
 // The apartment on the west nose of the island was a bank on the
 // street storey. Curved west end, party wall to the east, nine floors.
 const outline=[[-7.05,11.77],...Array.from({length:11},(_,i)=>[-6.84-11.614*Math.sin(pi*i/10),11.614*Math.cos(pi*i/10)]),[17.525,-11.627],[17.525,11.79]].reverse();
 const bank=put('yatesBank',Y,32.466,-40.41,-.361,37.11,23.678,9,34.45,{polygon:outline,outsideShell:'同孚大楼 · 外立面'});
 pin(bank,yates,'同孚大楼','吴江大楼 南京西路 同孚路 中国银行西区分行 同孚大樓 Yates Apartments','一九三六年建成的九层半月形公寓。深褐面砖与横向窗带沿街角转弯。底层有中国银行。',0,['银','银行营业厅和楼上公寓'],{angle:bank.angle-pi/2,front:point(bank,-18.456,0)});
 const M=grid(-3966,-677,.5);
 const med=put('medhurst',M,-32.197,-28.139,0,39.584,17.776,9,32.784);
 pin(med,avenue,'麦特赫斯脱大楼','泰兴大楼 南京西路930号 麦特赫司脱大楼 Medhurst Apartments 泰兴路','静安寺路北侧的公寓，中部十二层，两翼各九层，首层布置沿街商铺。');
 // Dense parallel runs behind the shops, with staggered cuts rather
 // than a single solid obstacle across the court. No. 214 opens west.
 for(let i=0;i<12;i++)put('yshop'+i,Y,15.44,29.841+i*20.038,-pi/2,17.011,13.166,2,8.462,{shop:true});
 for(let i=0;i<8;i++)for(let j=0;j<3;j++){
  const u=27.717+j*53.568;
  row('bai'+i+'-'+j,Y,u,u+48.211,45.44+i*18.39,8,i%3===1?'new':'grey',0,14.659);
 }
 const dz=put('dazhong',Y,18.894,286.618,-pi/2,17.735,17.933,2,8.311,{shop:true});
 pin(dz,yates,'大中里','石门一路214弄 同孚路214弄 大中里总弄 興業太古滙 兴业太古汇','一九二五年始建。进同孚路二一四弄，宽一些的总弄向东，两侧有成排的二层砖木住宅。弄内一百一十一幢的分配按图推算。',0,null,{front:Y.at(10.038,270.006)});
 for(let i=0;i<5;i++){
  const n=i===1?10:11;
  row('daWest'+i,Y,28.774,95.331,201.062+i*20.383,n,'grey');
  row('daEast'+i,Y,103.746,177.221,201.062+i*20.383,i<2?12:11,'grey');
 }
 // Gap at v=270 is the lane from Yates Road.
 for(let i=0;i<3;i++)for(let j=0;j<2;j++){
  const x=115.678+j*42;
  row('back'+i+'-'+j,Y,x,x+37.613,313.832+i*19.481,6,'red',0,15.361);
 }
 const Q=grid(-3495,-346,.321);
 const east=put('qiuHouse',Q,-28.863,-52.884,0,25.434,26.262,3,13.972,{rise:2.097});
 put('qiuWest',Q,-68.122,-52.884,0,25.434,26.262,3,13.972,{rise:2.097});
 pin(east,weihai,'邱氏住宅','查公馆 威海路412号 邱家花园 邱信山 邱渭卿 民立中学','沿威海卫路的两栋住宅，东西楼花园相通。以东楼移建前的地块为准，西楼形体按对称关系推绘。',0,['邱','清水红砖花园洋房']);
 const C=clubGrid;
 const club=put('country',C,22.434,58.161,.227,54.459,31.389,2,9.954,{rise:2.372});
 const clubGate=point(club,0,-club.d/2);
 pin(club,avenue,'斜桥总会','乡村俱乐部 斜橋總會 南京西路651号 Country Club 斜桥俱乐部 广电大厦','总会北门临静安寺路，南面是大草坪。会客厅、弹子房、舞会和球场参考旧照，游泳池一九二八年建成。',0,['会','会客厅、舞厅与弹子房'],{angle:club.angle+pi,front:clubGate});
 put('clubWing',C,-28.818,61.935,.227,34.68,19.16,1,6.37,{rise:2.038});
 put('poolHouse',C,-55.817,94.157,0,14.325,36.752,1,5.135,{rise:1.523});
 for(let i=0;i<4;i++)put('chin'+i,C,-92.07+5.741*i,23.639+17.854*i,-pi/2+.239,15.414,14.632,2,8.148,{shop:true});
 view(club,sea,'斜桥总会花园','总会草地网球场',C.at(8.848,113.528),C.at(22,58),'从草坪看会所南侧连续外廊和坡屋顶。',.075,58);
 view(wu,garden,'吴宅南望','斜桥弄巨厦正面',at(168.473,28.946),at(191.417,14.174),'西翼、中部塔楼和东侧拱券，以邬达克的设计图推绘。',.214,68);
 view(wing,garden,'张园','张家花园里弄 威海路总弄 张园街景',at(94.341,269.321),at(91.12,45.111),'从威海卫路向北看张家花园，沿约九米宽的总弄可开往纳物巷（斜桥弄）。',.168,69);
 view(wing,garden,'王宅前院','王俊臣宅正面',at(76.461,67.169),at(58.719,53.671),'由东南向西北看七十七号双宅间的圆顶。',.202);
 view(study,garden,'七十二支弄','张园大客堂门口',at(97.41,133.16),at(127.024,124.42),'从总弄向东看多进式的石库门门头。');
 view(villa,terrace,'静安别墅','靜安別墅 新式里弄',V.at(.043,4.496),V.at(0,129.49),'静安寺路和威海卫路之间的红砖住宅，有前院、阳台和狭长的支弄。',.14);
 view(villa,terrace,'静安别墅支弄','静安别墅横弄',V.at(5.682,Z(4)+10.117),V.at(46.216,Z(4)+10.117),'东西向支弄连接两列住宅，左侧的门旁可入户。');
 view(dz,yates,'大中里总弄','大中里入口',Y.at(1.183,271.791),Y.at(145,271.985),'从同孚路沿总弄向东望，过街门内可步行。',.154);
 view(east,weihai,'邱宅花园','邱家双宅',Q.at(-48.435,-11.664),Q.at(-48.432,-53.41),'两栋花园住宅在威海卫路北侧并置。',.179,79);
 view(bank,yates,'同孚路口','同孚大楼街景',Y.at(-22.248,-20.99),Y.at(27.914,-37.31),'纳物巷东端的半月形高楼和银行底层。',.345,63);
 view(med,avenue,'静安寺路公寓','泰兴大楼正面',M.at(-27.674,4.921),M.at(-31,-28),'从张园一侧看麦特赫斯脱路口。',.492,78);

 // The ground floor was a shopping arcade. The cinema did not open
 // until 19 February 1939. The corner block has six floors over shops.
 const P=grid(-4353,-362,.083);
 const ping=put('pingAn',P,-15.507,31.151,pi,29.282,30.482,7,25.039,
  {polygon:[[-14.641,4.86],[-3.912,15.241],[14.641,15.241],[14.641,-15.241],[-14.641,-15.241]]});
 const nose=point(ping,-9.276,10.051);
 pin(ping,avenue,'平安大楼','安凯第商场 安凯地商场 南京西路 平安大戏院原址 平安电影院 Arcadia Apartments','西摩路转角的深红砖公寓。此时底层仍是安凯第商场，一九三九年二月才改作平安大戏院。',0,['商','商场的店铺和柜台'],{angle:ping.angle-pi/4,front:nose});
 put('pingWest',P,-48.029,29.116,pi,33.866,25.14,2,8.177,{shop:true});
 const D=grid(-3683,-783,.011);
 const denis=put('denis',D,-58.771,-34.774,0,41.756,26.192,9,33.589,{polygon:[[-20.878,13.096],[11.716,13.096],[20.878,3.617],[20.878,-13.096],[-20.878,-13.096]]});
 pin(denis,avenue,'德义大楼','德義大樓 南京西路770号 石门二路 卡德路 Denis Apartments','褐色面砖、二楼饰带和逐层内收的顶部。九层楼身正对静安寺路，与同孚大楼相望。');
 put('denisWing',D,-56.349,-69.244,-pi/2+.355,31.339,17.151,7,25.46);
 put('medWest',M,-67.843,-22.329,.324,24.873,13.346,9,32.784);
 put('medNorth',M,-25.634,-61.118,pi/2-.041,43.373,15.231,9,32.784);
 view(ping,avenue,'西摩路口','平安大楼正面 安凯第',P.at(26.994,-16.226),nose,'在静安寺路北侧看平安大楼的斜切转角与连续拱窗。',.283,68);
 view(denis,avenue,'德义大楼正面','卡德路南望',D.at(-46.559,6.188),D.at(-58.78,-29.647),'越过有轨电车线，看卡德路旁的装饰艺术公寓。',.424,79);

 // Outside the surveyed compounds, fit individual frontages against
 // the same road and building index. Do not fill alleys behind a portal.
 function infill(){
  const lookout=places.concat(views);
  const streetNames=new Set([avenue,weihai,yates,sea,moulmein,medhurst,lane,'卡德路','戈登路','爱文义路','西摩路','大华路','成都路','白克路','麦边路']);
  let serial=0;
  for(const e of net.edges){
   if(!streetNames.has(e.name)||e.x< -4471||e.x> -3020||e.z< -1098||e.z> -93)continue;
   const pad=n=>n.arms.length>2?Math.max(...n.arms.map(a=>a.e.w))*.569+3.316:1.102;
   const begin=pad(e.a),len=e.len-pad(e.b)-begin;
   if(len<7.474)continue;
   const n=Math.max(1,Math.round(len/21.21)),pitch=len/n;
   const business=[avenue,yates,lane,'西摩路','戈登路','卡德路'].includes(e.name);
   for(let i=0;i<n;i++)for(const side of [-1,1]){
    const d=begin+(i+.5)*pitch,angle=Math.atan2(side*e.v,-e.u*side);
    const seed=Math.abs(e.x*13+e.z+side*51+i*83)%471;
    const f=(business?2+seed%3:2+seed%2);
    fit:for(const D of [16.714,10.391])for(const ratio of [1,.672]){
     const w=pitch*ratio-.642;
     if(w<6.642)continue;
     const loc=pose(e,d,-side,e.w/2+D/2+3.461);
     if(reserved(loc.x,loc.z))break fit;
     if(lookout.some(a=>Math.hypot(a.stroll.x-loc.x,a.stroll.z-loc.z)<Math.hypot(w,D)*.5+2))continue;
     const q=put('bay'+serial,grid(loc.x,loc.z,angle),0,0,0,w,D,f,f*3.543+.755,
      {fill:true,seed,shop:business,lane:!business,rise:business?0:1.66,n:Math.max(2,Math.round(w/(business?5.362:4.71))),road:e.name});
     if(q){serial++;break fit;}
    }
   }
  }
 }
 function ground(x,z,best){
  if(x< -4550||x> -3000||z< -1230||z>100)return best;
  if(reserved(x,z)||x> -3766&&x< -3698&&z> -765&&z< -690)best=Math.max(best,1.72);
  for(const q of slots.at(x,z))if(q.weihai){
   const u=(x-q.x)*q.a+(z-q.z)*q.b,v=(z-q.z)*q.a-(x-q.x)*q.b;
   if(Math.abs(u)>q.w/2+6.312||Math.abs(v)>q.d/2+6.312)continue;
   if(height(q,u,v,.239))return -1;
   if(!q.fill)best=Math.max(best,1.262);
  }
  return best;
 }
 return net.weihai={lots,places,views,byKey,ground,reserved,infill};
}
