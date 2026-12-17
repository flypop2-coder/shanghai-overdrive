import {axis} from './river-culture-sites.js';
import {bankAxis,huayuanStation as h} from './fucheng-axis.js';
import {bankWays,track,trackY,quay,landingY} from './dongchang-layout.js';

// The terminal photographs show a two-storey passenger hall,
// the four-level marina and a cylindrical plant enclosure above the
// southern glass block. Heights here are photographic estimates.
export const dockHeights={10639412:9.62,964420073:5.25,964420074:10.31,
  964420088:18.72,964420103:17.16,964420104:6.88};
export const fuchengSite={id:'fucheng-dongchang',name:'陆家嘴 · 富城路、东昌栈桥与轮渡站',
  bounds:[-292,-1436,718,-558],replaceIds:Object.keys(dockHeights).map(Number),
  radius:1660,shoreScene:'fucheng'};
// Keep the long southern continuation of the original cycleway, the
// underground passage and the street network under their existing owners.
const keep=new Set([495006337,964420097,964420098,964420106,964420107,964446763,306811429,964446753]);
export const fuchengPaths=new Set(Object.keys(bankWays).map(Number)
  .filter(id=>!keep.has(id)&&!dockHeights[id]));
const start=(id,name,street,center,level,look,way,s,via,orbitY=-.24)=>({
  id,name:name+'（步行出发）',district:'浦东 · 陆家嘴',street,center,level,
  heading:Math.atan2(look[0]-center[0],center[1]-look[1]),orbitDistance:3.3,orbitY,
  launch:'从'+name.split(' · ')[0]+'出发',arrival:{way,point:bankAxis(way).at(s)},via,
});
export const fuchengStops=[
  start('fucheng','富城路 · 汤臣一品滨江段','富城路',bankAxis(1211164737).at(h+99,7.07),
    .215,[119,-957],1211164737,h+124,'沿花园石桥路与拾步街之间的滨江人行道往东南走，过街可到汤臣一品南侧',-.32),
  start('shibu-street','拾步街 · 陆家嘴环路南口','拾步街',bankAxis(10211620).at(42,-8.63),
    .21,[166,-856],10211620,32,'从环路南侧沿拾步街向江边走，在富城路口过街去富都绿地'),
  start('fudu-park','富都绿地 · 北引桥与滨江平台','富城路',track(15,1.34),trackY(15),
    [141,-845],1126658976,37,'在螺旋引桥上方看陆家嘴，沿红色跑道进入挑向江面的环道'),
  start('dongchang-bridge','东昌栈桥 · 游艇会段','富城路',track(104,6.33),trackY(104),
    [277,-711],1126658976,153,'沿江穿过游艇会，在轮渡站前走下临路侧大台阶'),
  start('dongchang-ferry','东昌路渡口 · 轮渡站前广场','东昌路',quay(208,26.24),landingY,
    quay(204,38.4),961322853,36,'从站前广场看东金线和东复线入口，再沿桥下步道往富城路公交站走',-.18),
];

// The three surveyed platforms serve different directions and routes.
export const waterfrontPlatforms=[
  [12025294838,1126658976,195.67,9.18,'陆家嘴旅游环线 · 旅游 2 线'],
  [10302136238,961322851,53.46,6.83,'陆家嘴金融城 1 路'],
  [12027874170,961322853,32.64,10.27,'旅游 8 线'],
].map(([id,way,s,d,services])=>{
  const a=bankAxis(way),{dx,dz}=a.frame(s),point=a.at(s,d);
  return {id,name:'东昌路渡口',services,at:axis(...point,-dx,-dz)};
});
export const dockStopIds=new Set(waterfrontPlatforms.map(p=>'n'+p.id));
export const dockLabels=[
  ['富都绿地',...quay(40,30)],['东昌栈桥',...track(121,2.7)],
  ['东昌路渡口',...quay(210,42)],['东金线',247.72,-657.24],['东复线',270.34,-635.68],
  ['东昌路游艇码头',...quay(129,46)],
  ['浦之星',...quay(31,98)],
];
export function fuchengLocation(x,z,y){
  if(x< -280||x>423||z< -1440||z> -550||y< -1.6||y>8.5)return '';
  const [s,d]=quay.local(x,z);
  if(s> -19&&s<79&&d>72&&d<116)return '陆家嘴 · 浦之星';
  const deck=y==null?s>76&&s<165&&d>8&&d<25:y>1.28;
  if(deck&&s> -26&&s<353&&d>7&&d<61){
    return s<19?'东昌栈桥 · 北引桥':s<72?'东昌栈桥 · 富都绿地':
      s<163?'东昌栈桥 · 游艇会段':s<235?'东昌栈桥 · 轮渡站前广场':'东昌栈桥 · 南引桥';
  }
  for(const {at} of waterfrontPlatforms){
    const [a,b]=at.local(x,z);
    if(Math.abs(a)<7&&Math.abs(b)<2.8)return '东昌路渡口 · 公交站';
  }
  if(s>185&&s<237&&d>20&&d<83)return d<51?'东昌路渡口 · 轮渡站':'东昌路渡口 · '+(s<211?'东金线':'东复线');
  if(s>78&&s<179&&d>29&&d<60)return '陆家嘴 · 东昌路游艇码头';
  if(s> -25&&s<74&&d>9&&d<54)return '陆家嘴 · 富都绿地';
  if(x>=163&&x<240&&z< -856&&bankAxis(10211620).closest(x,z).dist<11)return '陆家嘴 · 拾步街';
  if(x<173&&Math.abs(x-z-1040)<140){
    const p=bankAxis(1211164737).closest(x,z);
    if(p.dist<9.46)return p.s>h+12?'富城路 · 汤臣一品滨江段':'陆家嘴 · 富城路';
  }
  return '';
}
