// North Szechuen Road. Trace against the 1936 topographical map, using
// the 1932 Osaka sheet and the neighbouring 1937 street plan for missing
// links. Fit to the tram stops and railway, rather than moving either.
// https://gis.sinica.edu.tw/shanghai/  Shanghai_31580_1936 z17 109762–67 /
// 53535–44, Shanghai_20K_1937_1 and Shanghai_12K_1932. Widths estimated.
const extra=[
 ['窦乐安路',10.9,'DARROCH ROAD','多伦路',-1610,-4226,-1698,-4230,-1785,-4235,-1822,-4237,-1830,-4241,-1831,-4250,-1828,-4398,-1825,-4507,-1821,-4540,-1804,-4573],
 ['横浜路',8.2,'HENGPANG ROAD','横浜路',-1866,-4218,-1830,-4241],
 ['施高塔路',10.6,'SCOTT ROAD','山阴路',-1644,-4525,-1599,-4524,-1551,-4522,-1536,-4524,-1533,-4532,-1531,-4615,-1527,-4748,-1516,-4888,-1499,-5006,-1479,-5063],
 ['公园靶子场路',6.5,'RIFLE RANGE ROAD','甜爱路',-1670,-4528,-1661,-4642,-1650,-4788,-1613,-4887,-1558,-5024,-1518,-5218,-1493,-5286,-1462,-5434,-1424,-5458],
 ['江湾路',12.48,'KIANGWAN ROAD','东江湾路',-1804,-4573,-1801,-4614,-1774,-4711,-1775,-4820,-1779,-4913,-1791,-4942,-1829,-4965,-1883,-4988,-1979,-5055,-2018,-5096],
 ['天通庵路',9,'TIENTUNGAN ROAD','天通庵路',-2030,-4628,-1994,-4636,-1889,-4609,-1804,-4573],
 ['施高塔路底',8,'SCOTT ROAD EXTENSION','祥德路',-1479,-5063,-1422,-5029,-1381,-5015,-1310,-5044],
 ['欧阳路',9.4,'OUYANG ROAD','欧阳路',-1310,-5285,-1311,-5203,-1310,-5044,-1260,-4951,-1214,-4797,-1192,-4701,-1171,-4601,-1160,-4521,-1196,-4433,-1213,-4307],
 ['街巷',5.4,'','',-1527,-4748,-1442,-4742,-1330,-4721,-1192,-4701],
 ['街巷',5.8,'','',-1531,-4615,-1444,-4606,-1321,-4598,-1171,-4601],
 ['街巷',5.5,'','',-1774,-4711,-1832,-4720]
];
// The connected pond follows the pre-war curve around the oval and
// smaller basin. The modern enlarged lake and mausoleum are absent.
export const pool=[
 -1704,-5450,-1698,-5461,-1688,-5464,-1676,-5444,-1667,-5415,-1655,-5371,-1644,-5314,
 -1646,-5286,-1659,-5251,-1663,-5204,-1671,-5179,-1691,-5160,-1720,-5152,-1773,-5154,
 -1793,-5148,-1814,-5121,-1831,-5117,-1842,-5123,-1844,-5138,-1834,-5165,-1819,-5180,
 -1796,-5180,-1777,-5168,-1736,-5166,-1708,-5166,-1691,-5174,-1681,-5188,-1676,-5214,
 -1686,-5265,-1693,-5307,-1689,-5334,-1676,-5354,-1693,-5400
];
export function northRoads(roads,book){
 if(roads.some(r=>r[0]==='窦乐安路'))return;
 // Kiangwan Road continued around the park to the municipal baths.
 for(let i=0;i<roads.length;i++){
  const r=roads[i];
  if(r[0]==='新市路'&&r[4]>=-5146&&r[4]<=-5096)roads[i]=['江湾路',...r.slice(1)];
  if(r[0]==='街巷'&&r[3]===-1486&&r[4]===-5036)roads[i]=[...r.slice(0,3),-1479,-5063,...r.slice(5)];
 }
 for(const [name,w,latin,alias,...p] of extra){
  roads.push([name,w,0,...p]);
  if(latin)book[name]??=[latin,alias];
 }
}

import {pose} from './network.js';
import {world} from './nanking-plan.js';
const pi=Math.PI;
const darroch='窦乐安路',north='北四川路',scott='施高塔路';
// Municipal baths, west of the park on the Osaka sheet. The tank was
// 175 by 75 feet. The 1924 pavilions and 1931 additions are schematic.
// https://www.shhk.gov.cn/xwzx/002008/002008040/20230731/03b1821a-636d-423e-9bcb-6b81f3c9f7c5.html
const bathAngle=-.372;
const bath={x:-1955,z:-5535,angle:bathAngle,a:Math.cos(bathAngle),b:-Math.sin(bathAngle),w:63,d:85};
export const tank={u:4.2,w:22.86,d:53.34};
export const bathWater=[[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([a,b])=>{
 const {x,z}=world(bath,tank.u+a*tank.w/2,b*tank.d/2);
 return [x,z];
});
export function bathWalk(x,z){
 const dx=x-bath.x,dz=z-bath.z;
 if(Math.abs(dx)>51||Math.abs(dz)>53)return null;
 const u=dx*bath.a+dz*bath.b,v=dz*bath.a-dx*bath.b;
 if(Math.abs(u)>bath.w/2||Math.abs(v)>bath.d/2)return null;
 const reach=Math.max(Math.abs(u-tank.u)-tank.w/2,Math.abs(v)-tank.d/2);
 const border=Math.min(u<0&&Math.abs(v)<2.63?2.63-Math.abs(v):30.94-Math.abs(u),41.96-Math.abs(v));
 return Math.min(border,reach,Math.max(Math.abs(u+21.6)-5.72,Math.abs(Math.abs(v)-17.43)-13.69),
  Math.max(Math.abs(u-4.2)-2.12,Math.abs(v+28.99)-2.29),
  Math.max(Math.abs(u-18.86)-3.18,Math.abs(v-15.72)-1.11));
}
// No postwar plaques, exhibition signs or modern park monument.
const lots=[
 ['baths','工部局游泳池','江湾路',bath.x,bath.z,bath.angle,bath.w,bath.d,5.8,[-31.5,0],
  '虹口公园游泳池 虹口游泳池 露天泳池 Municipal Baths 游泳场',
  '江湾路东侧。进竹篱门，穿过两座更衣亭之间的通道，沿池看跳水台、跳板和滑梯。'],
 ['uchiyama','内山书店',scott,-1619,-4541.2,-.019,17,12.91,10.657,[0,6.455],
  '内山書店 施高塔路11号 鲁迅 茶座 Uchiyama 山阴路 旧书店',
  '施高塔路十一号。进店看书架和门口的两排书牌，在藤椅旁喝茶，挑一册书。','books','书','看书与茶座'],
 ['dalu','大陆新村',scott,-1565,-4743,-.05,51,129.6,11.589,[25.5,62.621],
  '大陆新邨 九号 大陸新村 鲁迅故居 施高塔路 旧居 山阴路132弄9号 亭子间 书房 海婴',
  '沿第一条弄堂走到九号。三层红砖住宅，一楼有会客室、餐厅与天井，二楼是书房兼卧室。','study','宅','一弄九号 · 三层寓所'],
 ['hongde','鸿德堂',darroch,-1699,-4205,pi-.049,25.74,31.494,23.816,[0,15.747],
  '鴻德堂 教堂 多伦路59号 钟楼',
  '正门朝北。钟楼在中轴上，两层飞檐，青砖墙和朱红圆柱。'],
 ['gongfei','公啡咖啡馆',north,-1628.02,-4249,pi/2-.047,18.44,16.23,12.89,[0,8.115],
  '公啡咖啡店 公啡咖啡館 北四川路998号 多伦路口 糖果店 左联 咖啡座',
  '北四川路与窦乐安路街角。一楼的洋货店卖糖果与罐头，二楼咖啡馆设有小间。','cafe','咖','糖果店与楼上咖啡座'],
 ['chingyun','景云里','横浜路',-1877,-4176,-.034,57.43,47.1,11.02,[6,-23.55],
  '景雲里 横浜路35弄 石库门 景云里23号 鲁迅旧居',
  '青砖墙、红砖带。三排共三十二个门牌，二十年代末的文学里弄。'],
 ['univ','中华艺术大学旧址',darroch,-1857.5,-4467,0,27.312,19,11.874,[13.65,6.04],
  '艺术大学 左联成立大会会址 左联会址 窦乐安路201弄 颐和里 多伦路201弄',
  '校方已迁离。绕到南面，弧形石阶通往双柱门厅，凸窗上有石栏阳台。'],
 ['cherry','千爱里','公园靶子场路',-1618,-4678,-.053,34.29,172.2,9.786,[-17.145,31.415],
  '千愛里 山阴路2弄 甜爱路 花园里弄 Cherry Terrace',
  '千爱里的花园住宅，红瓦坡顶与小阳台，西向通公园靶子场路。'],
 ['school','工部局小学',north,-1715,-4642,.166,60,106,12.846,[0,53],
  '工部局学校 北四川路 公立学校 Public School',
  '路口北面，校舍和操场依旧街图中的学校范围示意。'],
 ['hengfeng','恒丰里',scott,-1467,-4678,-.057,92.36,89.17,10.751,[-46.18,-3.92],
  '恆豐里 山阴路69弄 恒丰里石库门',
  '施高塔路东面的石库门住宅，弧形与三角门楣交错。']
];
export const rowTypes=[
 ['dalu',6,10,21.6,4.95,15.76],['chingyun',3,11,15.7,5.042,10.184],['hengfeng',5,17,17.83,5.307,11.689]
];
export function rowPlan(key){return rowTypes.find(a=>a[0]===key);}
function addLane(net,p,end,width){
 const dx=end.x-p.x,dz=end.z-p.z,len=Math.hypot(dx,dz);
 net.forecourts.push({x:p.x,z:p.z,u:dx/len,v:dz/len,len,width,hongkew:true});
}
function position(net,q,front,entry){
 const {road,name:label,alias,desc}=q;
 const {e,d,x,z,dist}=net.nearest(front.x,front.z,road);
 const sign=Math.sign((front.x-x)*e.v-(front.z-z)*e.u);
 const angle=Math.atan2(x-front.x,z-front.z);
 const spot={...pose(e,d,sign,e.w/2-2.014),front,facade:front,angle,sign,e,d,name:road,road,label,alias,desc,
  siteCenter:q,reach:dist-e.w/2,boulevard:true,hongkew:true,tilt:q.key==='hongde'?.292:q.key==='dalu'?.065:.174};
 if(!entry)return spot;
 addLane(net,{x,z},front,1.661);
 const door={...pose(e,d,sign,dist-1.329),heading:angle+pi};
 const exit={...pose(e,d,sign,dist-2.11),heading:angle-pi/2};
 return {...spot,...entry,door,exit};
}

export function hongkew(net,parcel,slots){
 const sites=[],blocks=[];
 for(const [key,name,road,x,z,angle,w,d,h,address,alias,desc,id,mark,event]of lots){
  const q=parcel(x,z,angle,w,d,{key,name,road,alias,desc,h,reserved:true,hongkew:true});
  slots.add(q,x,z,x,z,Math.hypot(w,d)*.5+18);
  blocks.push(q);
  const o=position(net,q,world(q,...address),id?{id,mark,event,title:name}:null);
  sites.push(o);
  if(o.reach>10){
   // Reserve the courtyards as well as the roof footprints.
   const a=o.front,dx=a.x-o.x,dz=a.z-o.z,X=(o.x+a.x)/2,Z=(o.z+a.z)/2;
   const L=Math.hypot(dx,dz);
   slots.add(parcel(X,Z,o.angle,11.4,L,{reserved:true}),X,Z,X,Z,L*.5+26);
  }
  if(key==='univ'){
   const yard=world(q,-2,16.813),east=world(q,15,16.813);
   addLane(net,net.nearest(east.x,east.z,road),yard,2.638);
   addLane(net,world(q,0,11.04),world(q,0,24.77),2.986);
   sites.push({...position(net,q,east),label:'中华艺术大学前院',alias:'左联会址南门 颐和里',
    desc:'由窦乐安路进前院，面向旧校门厅。',
    stroll:{...world(q,.1,23.591),y:0,heading:pi,pitch:-.466}});
  }
  if(key==='baths'){
   addLane(net,net.nearest(o.front.x,o.front.z,road),world(q,-20,0),2.21);
   o.stroll={...world(q,-13,23.5),y:0,heading:angle+2.558,pitch:.208};
  }
  if(key==='dalu'){
   const home=world(q,-17.325,62.621);
   o.lane=home;
   for(let j=0;j<6;j++){
    const v=62.621-j*21.6,p=world(q,25,v);
    const {x,z}=net.nearest(p.x,p.z,scott);
    addLane(net,{x,z},world(q,-24.89,v),1.605);
   }
   sites.push({...position(net,q,o.front),label:'大陆新村一弄',alias:'九号院门 里弄漫步 鲁迅寓所',
    desc:'从施高塔路沿弄向西走，右边的院门通往九号。',
    stroll:{...world(q,24.82,62.621),y:0,heading:q.angle-pi/2,pitch:.067}});
  }
 }
 for(const [label,road,x,z,sign,X,Z,tilt,desc]of [
  ['北四川路北望',north,-1607,-4294,1,-1644,-4525,.107,'沿电车轨向北，前方路口右边是施高塔路。'],
  ['窦乐安路南口',darroch,-1642,-4227,1,-1711,-4226,.113,'向西看鸿德堂，路的尽头折向北，通往电车终点。'],
  ['虹口运动场','江湾路',-2029,-5117,1,-1761,-5250,.082,'绕椭圆步道看草场和足球练习。'],
  ['虹口公园池桥','江湾路',-1814,-4953,1,-1747,-5161,.086,'从小桥南侧望向两片相连的水面。'],
  ['公园环路','江湾路',-1791,-4942,1,-1761,-5080,.072,'步行进入圆形环路，往北经过池面小桥。']
 ]){
  const a=net.place(net.nearest(x,z,road),sign);
  const o={...a,boulevard:true,label,name:road,alias:label+' 老虹口',desc,facade:{x:X,z:Z},tilt};
  if(label==='公园环路')o.stroll={x:-1761,z:-4991,y:0,heading:pi,pitch:.121};
  if(label==='虹口运动场')o.stroll={x:-1782,z:-5249,y:0,heading:2.472,pitch:.265};
  if(label==='虹口公园池桥')o.stroll={x:-1747,z:-5142,y:0,heading:pi,pitch:.178};
  sites.push(o);
 }
 return {blocks,sites};
}


export function northRoof(q,u,v,r){
 const row=rowPlan(q.key);
 if(row){
  const [,count,n,step,pitch,D]=row,dalu=q.key==='dalu';
  if(dalu&&v>64.29-r)return 1.574;
  for(let j=0;j<count;j++){
   const z=v-q.d/2+step*(j+.5)+(dalu?1.77:1.06);
   if(Math.abs(z)<D/2+r+.341)return q.h-(q.h-(dalu?9.84:9.325))*2*Math.abs(z)/(D+.71);
   if(dalu&&z>D/2&&z<D/2+1.363+r)return 1.858;
  }
  return 0;
 }
 if(q.key==='univ')return v<2.51+r&&Math.abs(u)<11.31+r?q.h:9.15;
 if(q.key==='baths'){
  if(Math.abs(u+21.6)<5.82+r&&Math.abs(Math.abs(v)-17.43)<13.79+r)return 5.76;
  if(Math.abs(u-4.2)<2.12+r&&Math.abs(v+28.99)<2.29+r)return 3.52;
  if(Math.abs(u-18.86)<3.18+r&&Math.abs(v-15.72)<1.11+r)return 2.36;
  if((Math.abs(v)>41.98-r||Math.abs(u)>30.94-r)&&(u>0||Math.abs(v)>2.63-r))return 1.81;
  return 0;
 }
 if(q.key==='school')return v< -26.9+r?12.846:u< -14+r&&Math.abs(v-4)<26+r?8.008:Math.abs(u)>28.9-r||v>51.9-r&&Math.abs(u)>2.45-r?2.386:0;
 if(q.key==='cherry')return Math.abs(u)<4.376-r||Math.abs(v-Math.round(v/15.246)*15.246)>6.65+r?0:q.h;
 if(q.key==='hongde')return Math.abs(u)<4.32+r&&v>6.2-r?(Math.abs(u)<.59+r&&Math.abs(v-11.33)<.53+r?26.067:23.819):v<10+r?14.4:12.01;
 return q.h;
}


// The period plan shows a round walk inside the entrance, an elongated
// loop beside the pond, two links over its neck and a larger western walk.
export const pitch=[-1759,-5296];
const tau=2*Math.PI;
function loop(x,z,w,d,straight=0){
 const a=[];
 for(let j=0;j<=64;j++){
  const t=j*tau/64;
  a.push(x+w*Math.cos(t),z+d*Math.sin(t)+(j>0&&j<32?straight:-straight));
 }
 return a;
}
export const northWalks=[
 loop(-1751,-5044,51,51),
 loop(...pitch,44,44,39),
 [-1800,-5032,-1865,-5058,-1926,-5081,-1954,-5106,-1969,-5142,-1976,-5199,-1971,-5237,
  -1950,-5277,-1946,-5318,-1954,-5366,-1948,-5397,-1939,-5410,-1924,-5413,-1896,-5401,-1853,-5380,
  -1832,-5361,-1825,-5335,-1827,-5253,-1836,-5213,-1852,-5177,-1871,-5073,-1865,-5058],
 [-1848,-5184,-1821,-5197,-1798,-5199,-1770,-5195,-1747,-5184,-1747,-5168],
 [-1747,-5153,-1747,-5127,-1759,-5094],
 [-1853,-5176,-1866,-5151,-1852,-5118,-1836,-5105,-1806,-5102,-1784,-5083],
 [-1747,-5184,-1759,-5213],
 [-1700,-5044,-1674,-5039,-1665,-5084,-1647,-5151,-1639,-5196],
 [-1800,-5055.5,-1751,-5044,-1702,-5032.5]
];
export const spanStart=-5176,spanEnd=-5144;
export function plank(x,z){
 if(z<spanStart||z>spanEnd||Math.abs(x+1747)>2.35)return null;
 const t=(z-spanStart)/(spanEnd-spanStart);
 return .024+.498*Math.sin(t*Math.PI)**2;
}
export function northClearing(x,z){
 if(x< -2035||x> -1610||z< -5458||z> -4966)return false;
 if(Math.hypot(x+1747,z+5160)<25||Math.abs(x-pitch[0])<49&&Math.abs(z-pitch[1])<88)return true;
 if(Math.hypot(x+1751,z+5044)<55)return true;
 for(const p of northWalks)for(let j=2;j<p.length;j+=2){
  const a=p[j-2],b=p[j-1],u=p[j]-a,v=p[j+1]-b;
  const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));
  if((x-a-u*t)**2+(z-b-v*t)**2<21.16)return true;
 }
 return false;
}
