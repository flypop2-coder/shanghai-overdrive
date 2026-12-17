// Avenue Joffre and Rue Paul Henry, late 1936. Fit against the junctions
// on the game survey. The three lanes have a second, oblique survey grid.
// https://gis.sinica.edu.tw/showwmts/index.php?l=Shanghai_31580_1936&s=shanghai
// https://gis.sinica.edu.tw/showwmts/index.php?l=shanghai_1939&s=shanghai
// The later sheet supplies the geometry of standing groups and number runs,
// not evidence for a business or a tenant in 1936.
import {point} from './foochow-plan.js';
import {pose} from './network.js';
import {signedMargin} from './nanking-plan.js';
export const angle=Math.atan2(93,204),skew=.216;
const c=Math.cos(angle),s=Math.sin(angle),a=Math.cos(skew),b=Math.sin(skew),pi=Math.PI;
export const world=(u,v)=>({x:-3975+u*c+v*s,z:797-u*s+v*c});
export const local=(x,z)=>[(x+3975)*c-(z-797)*s,(x+3975)*s+(z-797)*c];
export const terrace=(u,v)=>world(76+a*u-b*v,12.5+b*u+a*v);
export const main='霞飞路',albert='亚尔培路',henry='亨利路',vallon='环龙路',mercier='迈尔西爱路',
 robert='金神父路',lorton='劳尔登路',latour='拉都路',doumer='杜美路',pichon='毕勋路';
const corner=(w,d,k)=>[[-w,d-k],[-w+k,d],[w,d],[w,-d],[-w,-d]];
export const onion=[[0,.73],[.05,.91],[.17,1],[.34,.977],[.49,.844],[.646,.605],[.801,.264],[.915,.08],[1,.038]];
export const cupolas=[[0,0,5.54,22.416,8.749,3.498],...[-1,1].flatMap(i=>[-1,1].map(j=>[i*9.45,j*9.45,3.35,15.18,5.65,2.283]))];
function domeTop(r,R,base,loft,pole){
 if(r>R)return 0;
 if(r<.135)return base+loft+pole;
 for(let i=onion.length-1;i>=1;i--){
  const [v,b]=onion[i],[u,a]=onion[i-1];
  if(r<=R*a&&b<a)return base+loft*(u+(v-u)*Math.min(1,(a-r/R)/(a-b)));
 }
 return base;
}
export function top(q,u,v,pad=0){
 const w=q.w*.5,d=q.d*.5;
 if(Math.abs(u)>w+pad||Math.abs(v)>d+pad||q.polygon&&signedMargin(q.polygon,u,v)>pad)return 0;
 switch(q.key){
 case 'mother':{
  let y=0;
  for(const [x,z,r,b,h,t]of cupolas)y=Math.max(y,domeTop(Math.max(0,Math.hypot(u-x,v-z)-pad),r,b,h,t));
  if(y)return y;
  const dx=Math.abs(u),dz=Math.abs(v);
  if(dx>13.21+pad&&dz>5.18+pad||dz>13.21+pad&&dx>5.18+pad)return 0;
  if(Math.max(dx,dz)>13.21+pad)return 6.47+Math.sqrt(Math.max(0,5.18**2-Math.min(dx,dz)**2))*.629;
  return Math.min(dx,dz)<5.932+pad?10.48+Math.sqrt(Math.max(0,5.932**2-Math.min(dx,dz)**2))*.69:9.962;
 }
 case 'astrid':
  return Math.abs(u)<2.533+pad&&v>d-4.595-pad?30.514:q.h;
 case 'auditorium':
  return q.h+1.735*(1-Math.min(1,Math.abs(v)/d));
 }
 if(q.key==='coal'){
  const wall=Math.abs(u)>w-.217-pad||v<-d+.219+pad||v>d-.251-pad&&Math.abs(u)>4.41-pad;
  if(u<-w+18+pad&&v>-d+4-pad&&v<d-5+pad)return 5.032;
  for(const x of [0,22.54])if(Math.abs(u-x)<8.621+pad&&Math.abs(v+3.981)<17.759+pad)return 2.975;
  return wall?2.61:0;
 }
 if(q.house){
  if(v>d-3.31+pad){
   const j=Math.round((u+w)/q.pitch);
   if(Math.abs(j*q.pitch-u-w)<.071+pad)return 1.48;
   if(v>d-.144-pad){
    const dx=u+w-q.pitch*(Math.min(q.n-1,Math.max(0,Math.floor((u+w)/q.pitch)))+.5);
    if(q.entry&&q.entry.index===Math.floor((u+w)/q.pitch)&&Math.abs(dx)<.968-pad)return 0;
    return 1.648;
   }
   return 0;
  }
  return q.h+q.rise*(1-Math.min(1,Math.abs(v+1.655)/(d-1.655)));
 }
 if(q.rise)return q.h+q.rise*(1-Math.min(1,Math.abs(v)/d));
 return q.h;
}

// The Cathay entrance faces the clipped corner at the SW end of the
// theatre. Keep a single model and map footprint rather than adding an annex.
export function theatreLot(parcel,props){
 const {x,z}=world(257.27,-38.14);
 const q=parcel(x,z,angle+.022,32.43,49.08,props);
 const w=q.w/2,d=q.d/2;
 q.polygon=[[-w,d-11*q.d/46],[-w+11*q.w/42,d],[w,d],[w,-d],[-w,-d]];
 return q;
}
export function theatreTop(q,u,v,pad){
 if(signedMargin(q.polygon,u,v)>pad)return 0;
 const x=u*42/q.w,z=v*46/q.d;
 if(Math.abs((x+14.95)+(z-16.95))<1.73+pad&&x< -10&&z>12)return 23.67;
 if(x< -9&&z>10)return 16.95;
 return 11.4;
}

const active=(u,v)=>v>7&&v<202&&u>-v*.072+3.91&&u<220.358-v*.157&&v<245-u*.294;
const sites={
 guotai:['国泰大戏院','国泰电影院 淮海中路870号 國泰大戲院 Cathay Theatre','迈尔西爱路转角的红砖影院。保留开业时的单厅格局，在门厅选场、检票和入座。','映','门厅、检票与观影'],
 tchaka:['老大昌','法商老大昌 淮海中路877号 老大昌西点店 法兰西面包房 却格良兄弟 Tchakalian Brothers French Bakery Tchakalian et Cie','国泰对面，改组后的却格良兄弟法兰西面包公司仍被称作老大昌。柜台上有面包、奶油糕点和饼干。','饼','西点柜与面包房'],
 joffre64:['霞飞坊六十四号','霞飞坊64号 淮海坊64号 许广平寓所 周海婴寓所 淮海中路927弄64号','一九三六年十一月迁居后的家庭生活。房间参考居住者的回忆推绘，物件和陈设仅作示意。','宅','天井、客堂与楼上书桌'],
 auditorium:['回力球场','中央运动场 盧灣體育館 卢湾体育馆 陕西南路 陕西南路体育馆 上海市体育馆 Auditorium Fronton Hai Alai Jai Alai','亚尔培路东侧的长厅，沿铁丝网看一回合巴斯克回力球。','球','场边看球和楼座'],
 renaiss:['文艺复兴咖啡馆','文艺复兴西菜社 霞飞路795号 淮海中路795号 Café La Renaissance Cafe Renaissance','整修后于一九三六年秋迁回霞飞路七九五号。街面是大橱窗，楼上有露台，内设西餐桌、舞池与乐队。','咖','咖啡、餐桌和乐队'],
 mother:['圣母大堂','新乐路55号 圣母大教堂 圣母主教座堂 圣母教堂 圣母大堂东正教堂 東正教堂 Orthodox Cathedral Rue Paul Henry','从亨利路看一大四小的孔雀蓝穹顶。邻近的主教公署与这座教堂分开建模。','堂','十字厅与穹顶']
};
export function district(net,slots,parcel,clear,dry,theatre){
 const lots=[],places=[],views=[],byKey=new Map(),paths=[];
 function put(key,where,rot,w,d,f,H,extra={}){
  const q=parcel(where.x,where.z,rot,w,d,{reserved:true,joffre:true,key,f,h:H,...extra});
  if(q.cut)q.polygon=corner(w/2,d/2,q.cut);
  if(!clear(q)||!dry(q)){
   if(q.fill)return;
   throw Error('霞飞路地块冲突 '+key+' '+[q.x,q.z].map(Math.round).join(' '));
  }
  lots.push(q);byKey.set(key,q);slots.add(q,q.x,q.z,q.x,q.z,Math.hypot(w,d)*.5+18);
  return q;
 }
 function pin(q,road,front,near,meta,id,turn=q.angle,approach=[]){
  const [label,alias,desc,mark,event]=meta;
  const {e,d,x,z}=net.nearest((approach[0]||near).x,(approach[0]||near).z,road),sign=Math.sign(((approach[0]||near).x-x)*e.v-((approach[0]||near).z-z)*e.u)||1;
  const bay=Math.max(4.76,Math.min(d,e.len-4.76));
  const stroll={...near,heading:turn+pi,lookUp:.168,pitch:-.324};
  const address={...pose(e,bay,sign,e.w/2-1.873),e,d:bay,sign,label,alias,desc,name:road,road,siteCenter:q,front,facade:front,
    joffre:true,boulevard:true,angle:turn,stroll,approach,reach:Math.hypot(x-front.x,z-front.z)-e.w/2};
  if(id)Object.assign(address,{id,title:label,mark,event,door:stroll,exit:{...near,heading:turn}});
  places.push(address);return address;
 }
 function door(q,road,meta=sites[q.key],room=true,dx=0){
  q.name=meta[0];q.road=road;
  return pin(q,road,point(q,dx,q.d/2),point(q,dx,q.d/2+1.982),meta,room?q.key:null);
 }
 function add(key,u,v,rot,w,d,f,h,opts){
  return put(key,world(u,v),angle+rot,w,d,f,h,opts);
 }
 // No. 870, opposite the corner bakery at 877. The stepped sign on
 // the existing building stays in place; its clipped corner now has a door.
 const tf=point(theatre,-14.95*theatre.w/42,16.95*theatre.d/46);
 const tt=theatre.angle-pi/4;
 pin(theatre,main,tf,{x:tf.x+Math.sin(tt)*2.83,z:tf.z+Math.cos(tt)*2.83},sites.guotai,'guotai',tt);
 const bakery=add('tchaka',197.66,23.334,pi,27.5,21.29,3,12.564,{cut:6.981});
 const bf=point(bakery,-bakery.w/2+3.49,bakery.d/2-3.49),bt=bakery.angle-pi/4;
 bakery.name=sites.tchaka[0];bakery.road=main;
 pin(bakery,main,bf,{x:bf.x+Math.sin(bt)*2.39,z:bf.z+Math.cos(bt)*2.39},sites.tchaka,'tchaka',bt);
 // The two apartment ranges are separated by the old garden court.
 const flat=add('cathayCourt',333.55,-22.179,.022,89.624,15.769,4,15.862,{rise:2.086});
 door(flat,main,['国泰公寓','淮海中路816弄 國泰公寓 霞飞路816弄 百灵洋行 L BARANOVSKY 葛利高里夫 柏脱罗夫',
  '霞飞路北侧的两列四层公寓。临街底层有呢绒、成衣和百货橱窗，两排楼之间是小庭院。'],false);
 add('cathayRear',336.55,-54.248,.022,84.512,13.763,4,15.862,{rise:2.086});
 const cafe=add('renaiss',444.96,23.93,pi+.022,22.646,29.13,2,8.815);
 door(cafe,main);
 const printing=add('zaria',463.43,-27.383,.022,20.142,18.786,2,9.775);
 door(printing,main,['上海柴拉报编辑部','霞飞路774号 柴拉报 俄文报纸 信济银行 Заря Shanghai Zaria',
  '信济银行之上是俄文报社。文艺复兴咖啡馆已迁回斜对面的七九五号。'],false);
 const grocer=add('branch',469.283,19.114,pi+.022,16.981,19.417,2,8.828);
 door(grocer,main,['老大昌七八一号分店','霞飞路781号 老大昌分店 Tchakalian','金神父路口往西的食品店。街角总店在国泰斜对面。'],false);
 const ad=add('auditorium',20.188,90.546,-pi/2-.181,76.166,25.262,3,14.331);
 door(ad,albert,sites.auditorium,true,4.301);
 // The numbered terraces have steel windows, low court fences, iron gates,
 // chimney stacks and a separate service entrance. Numbers follow the runs
 // on the trade sheet. Never copy a total for the whole estate into one row.
 const row=(key,x,X,z,n,f=3,first=0,depth=15.884)=>{
  const q=put(key,terrace((x+X)/2,z),angle-skew,X-x,depth,f,3.147*f+.356,
   {house:true,n,pitch:(X-x)/n,rise:f>3?1.316:1.938,first});
  if(first>0&&first<=64&&first+n>64){
   const index=64-first,u=(index+.5)*q.pitch-q.w/2;
   q.entry={index,u};q.name=sites.joffre64[0];q.road=main;
   const front=point(q,u,q.d/2-3.31),near=point(q,u,q.d/2-1.581);
   const path=[world(76,10),terrace(0,9),terrace(0,z+q.d/2+2.11),point(q,u,q.d/2+2.11)];
   pin(q,main,front,near,sites.joffre64,'joffre64',q.angle,path);
  }
  return q;
 };
 // No. 927. The front lane, middle lane, narrower rear lane and side
 // cross-passage meet at different angles from the main avenue.
 // https://www.ccphistory.org.cn/shds/shhm/content/0d55a8cc-5aa9-486c-b656-1b363807c541.html
 for(const [j,n] of [[0,12],[1,47],[2,87]]){
  const z=64.566+j*20.741;
  row('joffreEast'+j,3.015,119.038,z,30,3,n);
  row('joffreWest'+j,-22.772,-3.014,z,5,3,j===0?42:j===1?77:82);
  paths.push([0,z+10.159,120.01,z+10.159]);
 }
 row('joffreFirst',-22.72,-3.08,43.552,5,3,7,14.374);
 row('joffreGate',-22.72,-3.08,23.675,4,3,3,13.851);
 for(let j=0;j<3;j++)row('fen'+j,3.015,31.732,16.154+j*13.436,5,5,0,10.676);
 for(let j=0;j<4;j++){
  const z=7.385+j*13.672;
  for(const side of [-1,1]){
   const left=side>0?65.431:33.269;
   row('lai'+side+j,left,left+25.474,z,5,4,0,10.24);
  }
 }
 const sh=add('studio',41.81,17.979,pi,30.624,10.264,2,8.733);
 door(sh,main,['霞飞路照相馆','霞飞路937号 霞飞路939号 摄影室 Photo Studio','从街铺的玻璃橱窗望向对面，在照相馆西面是亚尔培路。店面陈列依同类推绘。'],false,-7.782);
 add('westCorner',17.275,24.3,pi,17.624,22.193,3,12.416,{cut:4.261});
 const frontage=add('terraceStores',113.383,15.934,pi,57.338,6.428,2,8.412);
 add('eastStores',167.298,20.168,pi,29.125,14.93,3,11.091);
 // Short range off Route Vallon. The corner plot was a private garden.
 row('south1',22.41,48.54,124.17,6,3,0,12.872);
 row('south2',22.41,48.54,141.587,6,3,0,12.873);
 row('south3',53.03,77.182,124.17,5,3,0,12.872);
 add('villa318',23.691,159.038,-.119,19.407,16.452,2,8.665,{rise:2.238});
 add('gate318',43.46,182.91,0,13.088,10.566,2,7.632,{rise:1.778});
 add('terraceCoach',110.821,181.091,.038,26.311,14.223,3,10.091);
 for(let j=0;j<3;j++)add('mercierSouth'+j,199.91-j*4.73,49.97+j*24.76,pi/2+.156,20.68,11.631,3,10.658,{rise:1.315});
 // At the fork of Vallon and Mercier, an eight-storey wedge looks down
 // the street. Keep the narrow nose and wider wings inside their two kerbs.
 const apex={x:-3721,z:883},axis=-.129;
 const astrid=put('astrid',{x:apex.x-56.23*Math.sin(axis),z:apex.z-56.23*Math.cos(axis)},axis,32.882,44.7,8,27.13,
  {wedge:true,polygon:[[-4.836,22.35],[4.836,22.35],[16.441,-22.35],[-16.441,-22.35]]});
 door(astrid,mercier,['环龙公寓','南昌大楼 阿斯屈来特公寓 阿斯特屈来特公寓 茂名南路307号 Astrid Apartments',
  '一九三三年建成。两翼沿岔路展开，八层楔形主楼在尖端收束，底层为大玻璃橱窗。'],false);
 const ida=add('ida',164.31,217.106,1.646,22.34,23.742,4,14.598,{cut:6.69});
 door(ida,vallon,['爱达公寓','钟和公寓 鍾和公寓 南昌路茂名南路','环龙公寓对面，商铺上有三层住宅，黄色釉面砖和转角凸窗依同街建筑旧影推绘。'],false);
 const hen=(u,v)=>({x:-4311+.928477*u+.371391*v,z:703-.371391*u+.928477*v});
 const cathedral=put('mother',hen(-26.48,26.291),.380506+pi,34.829,34.96,1,31.165);
 door(cathedral,henry);
 const parish=put('parish',hen(-25.98,56.68),.380506,24.501,15.624,3,11.99,{rise:2.098});
 const house=put('hospital',hen(215.917,-28.347),.365,37.185,31.068,3,13.83,{cut:4.58});
 door(house,henry,['怡和医院','Edan Hospital 新乐路 陕西南路 亨利路医院','在亨利路东口，庭院、窗廊与医院建筑的位置依行号图推绘。'],false);
 const coal=put('coal',hen(62.92,51.341),.380506+pi,81.372,64.721,1,2.61);
 door(coal,henry,['亨利路煤栈','亨利路45号 煤场 Coal Yard','劳尔登路一侧的堆场，场内可见遮雨棚、手推车和分类堆放的煤。厂棚据同期同类设施推绘。'],false);
 const henryHouse=put('henry',hen(147.521,37.846),.365+pi,34.023,29.842,4,14.111);
 door(henryHouse,henry,['亨利公寓','新乐路 亨利公寓 Henry','亨利路南侧的街坊。依据相邻图期的街墙、院落位置和同类住宅推绘。'],false);
 const school=put('jeanne',hen(-84.9,118.239),.381,79.721,42.258,3,13.364,{rise:2.63});
 door(school,doumer,['圣贞德女校','圣女贞德学校 杜美路 贞德女中 Collège Sainte Jeanne','靠近杜美路的女校，院内校舍与操场的大小为推绘。'],false);

 function pathPin(label,alias,focus,eye,target,desc,tilt=.063,fov=64,road=main){
  const {e,d,x,z}=net.nearest(eye.x,eye.z,road);
  const sign=Math.sign((eye.x-x)*e.v-(eye.z-z)*e.u)||1;
  const bay=Math.max(10.837,Math.min(d,e.len-10.837));
  const heading=Math.atan2(target.x-eye.x,target.z-eye.z);
  views.push({...pose(e,bay,sign,e.w*.5-1.782),e,d:bay,sign,joffre:true,boulevard:true,name:road,road,label,alias,desc,
    siteCenter:focus,facade:target,stroll:{...eye,heading,streetView:{heading,tilt,fov}}});
 }
 pathPin('霞飞坊','淮海坊 淮海中路927弄 霞飛坊 Joffre Terrace',frontage,terrace(0,-3.012),terrace(0,53.32),'从霞飞路九二七弄向南，穿过铁栅门、天井、红砖排屋与主弄。',.148,72);
 pathPin('霞飞坊中弄','淮海坊中弄 淮海坊里弄',byKey.get('joffreEast1'),terrace(4.65,95.602),terrace(75,95.602),'中弄沿三层红砖排屋伸展，可从这里步行到六十四号。');
 pathPin('来德坊','淮海中路899弄 來德坊',byKey.get('lai10'),terrace(61.942,-1.907),terrace(61.942,35.34),'从八九九弄进去，东西两侧是短排的四层住宅。',.179,69);
 pathPin('汾晋坊','淮海中路925弄 汾晉坊',byKey.get('fen0'),terrace(1.65,23.037),terrace(12.213,16.13),'成排小楼后留有较窄的支弄。门窗与排数依行号图和同类房屋推绘。',.389,74);
 pathPin('国泰路口','霞飞路国泰大戏院正面 淮海中路茂名南路 路口 迈尔西爱路南口',theatre,world(206.03,10.146),tf,'从老大昌一侧看国泰大戏院的转角竖牌。',.251,58);
 pathPin('霞飞路西点店','老大昌正面 Tchakalian',bakery,world(242.041,-10.8),bf,'从国泰大戏院一侧看斜对面的老大昌。',.146,59);
 pathPin('霞飞路橱窗','霞飞路中段 小莫斯科 百灵洋行门前',flat,world(326.291,8.205),point(flat,-21,flat.d/2),'南侧人行道上望国泰公寓底层橱窗。',.222,62);
 pathPin('文艺复兴门前','霞飞路795号正面 咖啡馆街景',cafe,world(435.18,-14.168),point(cafe,0,cafe.d/2),'金神父路口往西看改建以后的咖啡馆。',.124,63);
 pathPin('环龙路北望','南昌大楼街景 迈尔西爱路南段',astrid,world(186.984,199.714),point(astrid,0,20),'从环龙路口，仰看两条街之间的楔形公寓。',.231,58,mercier);
 pathPin('亨利路礼拜堂','圣母大堂街景 新乐路口 拜占庭式圆顶',cathedral,hen(8.507,-5.941),hen(-24.635,23.018),'从亨利路北面回望五个蓝色穹顶和劳尔登路。',.321,68,henry);
 pathPin('回力球场正面','亚尔培路东望 中央运动场正面',ad,world(-10.615,67.65),point(ad,7,ad.d/2),'从亚尔培路西侧看中央运动场的售票窗。',.185,67,albert);

 // Continuity to the adjoining blocks. Keep the long views up the side
 // streets and all four exits from the terraces free of generic shops.
 const blocked=(x,z)=>{
  if(x< -4780||x> -3150||z<130||z>1430)return false;
  const [u,v]=local(x,z);
  if(active(u,v)||u>278&&u<387&&v< -9&&v> -65)return true;
  if(u>390&&u<480&&v< -10&&v> -73)return true;
  if(u> -389&&u< -248&&v> -165&&v<18)return true;
  return false;
 };
 const strip=new Set([main,albert,henry,mercier,vallon,lorton,doumer,latour,pichon,robert,'蒲石路','圣母院路','白尔部路','马斯南路','古拔路']);
 const edges=net.edges.filter(e=>strip.has(e.name)&&e.x> -4850&&e.x< -2890&&e.z>160&&e.z<1435)
  .sort((l,r)=>(r.name===main)-(l.name===main)||r.w-l.w||l.x-r.x);
 const reserve=node=>node.arms.length>2?Math.max(...node.arms.map(a=>a.e.w))*.57+3.191:1.397;
 let serial=0;
 for(const e of edges){
  const start=reserve(e.a),span=e.len-reserve(e.b)-start;
  if(span<9)continue;
  const count=Math.max(1,Math.round(span/21.24)),step=span/count;
  for(const side of [-1,1])for(let i=0;i<count;i++){
   const dist=start+(i+.5)*step;
   const seed=Math.abs(e.x*13-e.z*11+side*31+i*7)%461;
   const business=e.name===main||e.name===albert||e.name===mercier;
   const floors=business?2+seed%3:2+seed%2;
   const rot=Math.atan2(e.v*side,-e.u*side);
   fit:for(const D of [18.145,12.31])for(const fraction of [1,.711,.49]){
    const W=step*fraction-.548;
    if(W<6.781)continue;
    const pos=pose(e,dist,-side,e.w/2+3.935+D/2);
    if(blocked(pos.x,pos.z))break fit;
    const q=put('rue'+serial,pos,rot,W,D,floors,3.548*floors+.729,
     {fill:true,seed,lane:!business,shop:business,n:Math.max(2,Math.round(W/(business?5.508:4.711))),rise:business?0:1.66,road:e.name});
    if(q){serial++;break fit;}
   }
  }
 }
 function ground(x,z,best){
  if(x< -5040||x> -2710||z<40||z>1570)return best;
  const [u,v]=local(x,z);
  if(active(u,v))best=Math.max(best,2.7);
  for(const q of slots.at(x,z))if(q.joffre||q.id==='guotai'){
   const i=(x-q.x)*q.a+(z-q.z)*q.b,j=(z-q.z)*q.a-(x-q.x)*q.b;
   if(Math.abs(i)>q.w/2+5||Math.abs(j)>q.d/2+5)continue;
   if(q.joffre?top(q,i,j,.232):theatreTop(q,i,j,.232))return -1;
   if(q.name||q.id==='guotai'||q.key==='coal')best=Math.max(best,1.047);
  }
  return best;
 }
 return net.joffreStreet={lots,places,views,byKey,ground,paths,blocked};
}
