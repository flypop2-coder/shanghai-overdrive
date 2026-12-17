import survey from '../tools/surveys/tower-sites.json' with {type:'json'};
import {axis} from './river-culture-sites.js';

// X is east, Z is south. Keep tower GLBs and their massing in the shared
// landmark catalogue. Only replace the six low-rise footprint owners.
export const plots=survey.ways;
export const outline=id=>plots[id].slice(0,-1);
export const podiumSite={id:'three-tower-plazas',name:'陆家嘴 · 金茂、环球金融中心与上海中心裙房',
  shoreScene:'plazas',bounds:[367,-1345,802,-977],radius:1850,
  replaceIds:[167061959,165591946,957451688,967281057,967281058,961634158]};
export const galleryY=6.48;
export const galleryWays=new Set([328910842,520629580,961638147,961638140,961638149]);
export const ramps=[961638147,961638140,961638149].map(id=>plots[id]);
export const linkDeck=plots[328910842];
export const pathWays=new Set([961638137,961638138,961638141,961638144,961638145,165986853,165986855,961638148,
  961638127,961638128,961638129,961638130,961638142,961638143,961634149,961634150,
  961634151,961634153,961634154,961634155,961634156,961634157,167061741,167061743,167061748,167061751]);
export const jin=axis(513.14,-1251.11,1,-.011);
export const swfc=axis(669.46,-1176.09,59.63,-6.53);
export const plazaWay=[jin(0,32),jin(0,46),[504,-1201],[503,-1180],[516.7,-1173],[516.7,-1167]];
export const ringGarden=[[764,-1221.6],[774,-1213.2],[776,-1189],[781,-1167],[776,-1140],
  [776,-1114],[769,-1086],[759,-1072],[752,-1052],[724,-1042],[691,-1031],[665,-1024]];
export const towerEast=[[488.9,-1118.26],[483,-1127],[463,-1128],[436,-1128],[420,-1124],[400,-1119],[381,-1110]];
// Clip entrances to the public side of a facade. An OSM entrance on the
// wall itself cannot be occupied by the centre of the walking capsule.
const stopShort=(line,d)=>{
  const [[x,z],[u,v]]=line.slice(-2),scale=d/Math.hypot(u-x,v-z);
  return [...line.slice(0,-1),[u+(x-u)*scale,v+(z-v)*scale]];
};
export const galleryWalk=stopShort(linkDeck.toReversed(),1.12).reverse();
export const skyEntry=stopShort(plots[520629580],.99);
export const swfcWalk=[[602.88,-1149.39],...plots[961638137].slice(1)];
export const walkingPaths=[...ramps,galleryWalk,skyEntry,plots[961638148],swfcWalk,
  stopShort(plots[165986855],1.01),stopShort(plots[165986853],1.08),
  ringGarden,towerEast,plazaWay,[[566,-1206],[563,-1181],[558,-1170],[551,-1163],[535,-1168],[516.7,-1167]],
  [[625,-1171],[613,-1171],[611,-1239],[612,-1263],[620,-1272],[653,-1237]],
  [[566.6,-1043],[545,-1019],[508,-1004],[460,-998],[423,-1001]]];
export const podiumPaths=[...walkingPaths,plots[961638138],plots[961638141],plots[961638144],plots[961638145],
  ...[961638127,961638128,961638129,961638130,961638142,961638143,961634149,961634150,961634155,961634156,961634157,
    167061741,167061743,167061748,167061751].map(i=>plots[i])];
// Move the platform boards off the simulated kerb, preserving the OSM
// station along the road. dx,dz run along the boarding edge.
export const platforms=[
  [1489404187,2.21,0,.031,1,'金融城 2 路  ·  金融城 3 路'],
  [11069276033,1.41,0,.228,1,'939 路  ·  金融城 2 路'],
  [4677450141,0,-1.86,1,.116,'583 路  ·  939 路  ·  金融城 2 路']
].map(([id,u,v,dx,dz,routes])=>{
  const [name,x,z]=survey.stops[id];
  return {name,id,routes,at:axis(x+u,z+v,dx,dz)};
});
export const plazaLabels=[['金茂大厦',jin(0,3)],['金茂时尚生活中心',[448,-1240]],['上海中心大厦',[503,-1052]],
  ['上海环球金融中心',swfc(0,0)],['世纪连廊',[538,-1324]],['磁',[610.4,-1262]],['上海柏悦酒店',[649,-1137]],
  ...platforms.map(({name,at})=>[name,at(0,0)])];

export const podiumStops=[
  {id:'jin-mao-plaza',name:'陆家嘴 · 金茂大厦（步行出发）',street:'花园石桥路',
    center:[529,-1187],level:.19,heading:Math.atan2(-6.31,33.22),orbitY:-.41,orbitDistance:4.29,
    arrival:{way:1192341091,point:[515.999,-1157.992]},launch:'从金茂大厦出发',
    via:'从花园石桥路一侧的广场看拱形雨篷，绕过东门，沿东泰路上世纪连廊'},
  {id:'swfc-plaza',name:'陆家嘴 · 上海环球金融中心（步行出发）',street:'东泰路',
    center:[622,-1172],level:.19,heading:Math.atan2(17,10.41),orbitY:-.53,orbitDistance:4.37,
    arrival:{way:8792644,point:[590.067,-1175.17]},launch:'从环球金融中心出发',
    via:'从东泰路的玻璃门厅出发，沿人行道向北去世纪大道，在红蓝雕塑旁上世纪连廊'},
  {id:'shanghai-tower-plaza',name:'陆家嘴 · 上海中心大厦（步行出发）',street:'银城中路',
    center:[376.45,-1094.5],level:.19,heading:Math.atan2(17,1.9),orbitY:-.55,orbitDistance:4.33,
    arrival:{way:964451983,point:[355.599,-1080.492]},launch:'从上海中心大厦出发',
    via:'从银城中路看金色裙房，沿北侧绕到花园石桥路和主塔入口'},
  {id:'century-gallery',name:'陆家嘴 · 世纪连廊（步行出发）',street:'世纪大道',
    center:[627.3,-1296.55],level:galleryY,heading:Math.atan2(-46,9.8),orbitY:.09,
    arrival:{way:964451993,point:[672.802,-1301.948]},launch:'从世纪连廊出发',
    via:'从环球金融中心一侧过东泰路，沿金茂大厦北侧到国金中心二层门外'},
].map(stop=>({district:'浦东 · 陆家嘴',orbitDistance:3.24,...stop}));

export function towerLocation(x,z,y){
  if(x<267||x>817||z< -1412||z> -966)return '';
  if((y==null||y>.38)&&z< -1222){
    for(const line of [linkDeck,plots[520629580],...ramps])for(let i=1;i<line.length;i++){
      const [a,b]=line[i-1],dx=line[i][0]-a,dz=line[i][1]-b;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
      if(Math.hypot(x-a-t*dx,z-b-t*dz)<(line.length>2?6.9:3.5))return '陆家嘴 · 世纪连廊';
    }
  }
  if(x>374&&x<590&&z> -1127&&z< -987)return x<453?'上海中心大厦 · 会议中心':'上海中心大厦';
  if(x>418&&x<571&&z<-1173&&z> -1333)return x<472?'金茂时尚生活中心':'金茂大厦';
  if(x>598&&x<805&&z< -1024&&z> -1294){
    if(Math.hypot(x-611,z+1263)<11)return '世纪大道 · 磁';
    if(x>751&&z> -1237)return '陆家嘴环路 · 绿地';
    if(x<615&&z> -1145)return '';
    if(z> -1140&&z< -1090&&x<659)return '上海环球金融中心 · 柏悦酒店';
    return '上海环球金融中心';
  }
  return '';
}

