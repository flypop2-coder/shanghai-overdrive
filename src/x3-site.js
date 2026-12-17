import survey from '../tools/surveys/x3-frontages.json' with {type:'json'};
import {mix,len} from './pujiang-detail.js';
import {axis} from './river-culture-sites.js';

export const x3Ways=survey.ways;
const outline=id=>x3Ways[id].slice(0,-1);
export const taiping=outline(135635393),brics=outline(375966620);
export const bankOutline=outline(446935274),bankEast=outline(525374010),bankWest=outline(525374011);
export const bankPodium=outline(964446750),annex=outline(964446742);
export const taipingTop=208,bricsTop=199,bankTop=198,bankEastTop=145.9,
  bankRetailTop=24.61,annexTop=14.87;
export const x3Site={id:'lujiazui-x3',name:'陆家嘴 · 东亚银行、太平金融与金砖大厦',
  bounds:[54,-1190,605,-917],radius:3100,shoreScene:'x3',
  replaceIds:[135635393,375966620,446935274,525374010,525374011,964446742,964446750]};
export const internalRoutes=[964446743,964446744,964446745,964446746,964446747,
  964446748,964446751,965004708,965004709,965004710];
export const x3Paths=new Set(internalRoutes);
// Preserve the raw centre-line tags for navigation. Move only the visible
// aprons back to the edge of the public street, including the six-metre
// shared driveway between Taiping and the BRICS building.
export const internalApproaches=internalRoutes.map((id,i)=>{
  const path=x3Ways[id].slice(),walk=id===965004710;
  const width=[6,5.4,4.81,5.29,5.53,5.56,4.27,5.5,5.82,2.63][i];
  const shorten=(a,b,d)=>mix(a,b,d/len(a,b));
  if(id===964446743){
    path[0]=shorten(path[0],path[1],5.07);
    path[path.length-1]=shorten(path.at(-1),path.at(-2),4.65);
  }
  if(id===964446744)path.splice(-2,2,[249.23,-960.52]);
  if(id===964446747)path[path.length-1]=shorten(path.at(-1),path.at(-2),6.11);
  if(id===965004709)path[0]=shorten(path[0],path[1],5.89);
  return {id,path,width,walk};
});
export const edgeTrees=[965081062,965081063,965081064,965081065,965081066,965081067];
// Only the two surface thresholds are modelled. Each is a separate slim
// pavilion parallel to the tangent at its own end of the Huayuan bend.
// Locations interpolated from the north-east view in Farrells' BEA project
// portfolio and the street photographs, not the imprecise camera GPS fixes.
export const ninthExits=[
  {id:'9A',center:[219.25,-1168.41],ux:-.244,uz:-.97,width:6.03,depth:16.3},
  {id:'9B',center:[151.64,-1144.28],ux:.53,uz:.848,width:6.08,depth:16.45},
].map(e=>{
  const f=axis(...e.center,e.ux,e.uz);
  return {...e,f,outline:f.rect(-e.width/2,-e.depth,e.width/2,.89)};
});
// Surface stops. Preserve the side and the station along each carriageway,
// moving the board back from its surveyed boarding edge. Route names
// differ by platform (OSM relations 15081066, 15081067 and 15081071).
export const southPlatforms=[
  [1489404202,203.06,-1019.81,.593,.805,'961 路 · 961 路区间'],
  [10302173137,301.35,-935.37,-1,.072,'961 路 · 961 区间 · 金融城 3 路'],
  [1489404194,518.42,-981.86,1,-.108,'870 路 · 961 路 · 985 路'],
  [10302136231,518.82,-955.15,-1,.093,'870 路 · 961 路 · 985 路 · 金融城 3 路'],
  [1489404198,71.17,-1155.12,-.621,-.784,'985 路 · 金融城 1 路']
].map(([id,x,z,u,v,routes])=>({id,name:survey.stops[id][0],at:axis(x,z,u,v),routes}));
export const ringStopIds=new Set(southPlatforms.map(p=>'n'+p.id));

// Each kerb is sampled on the outside shoulder of its carriageway, not
// on an offset of the small commercial land-use polygon inside the block.
export const blockNorth=[[124.15,-1127.13],[125.82,-1132.14],[129.44,-1136.66],
  [134.79,-1140.79],[142.26,-1146.22],[149.94,-1151.36],[157.61,-1156.04],[165.52,-1159.87],
  [173.92,-1162.92],[182.73,-1165.62],[191.64,-1168.14],[200.6,-1170.46],[209.65,-1172.63],
  [218.76,-1174.76],[227.88,-1176.88],[236.8,-1178.71],[248.57,-1178.41],
  [293.14,-1172.32],[301.27,-1171.22],[305.6,-1168.77],[308.94,-1164.34],[310.13,-1159.75]];
export const blockEast=[[318.49,-1146.02],[320.49,-1140.12],[323.84,-1121.17],
  [327.24,-1098.71],[330.61,-1076.3],[332.17,-1068.25],[336.05,-1031],
  [338.47,-1008.45],[341.22,-981.84],[341.57,-974.19],[339.91,-969.24],[336.24,-965.2]];
export const blockSouth=[[335.48,-962.92],[326.08,-962.2],[316.68,-961.48],[307.28,-960.77],
  [297.88,-960.05],[288.47,-959.34],[279.07,-958.62],[269.67,-957.9],[253.7,-957.66],
  [247.94,-959.22],[243.86,-962.39],[239.35,-967.04],[235.34,-972.78]];
export const blockWest=[[235.34,-972.78],[229.57,-980.35],[223.82,-987.94],[218.1,-995.56],
  [212.38,-1003.18],[206.7,-1010.8],[201.08,-1018.42],[195.52,-1026.1],[190,-1033.83],
  [184.48,-1041.6],[178.96,-1049.36],[173.44,-1057.12],[167.86,-1064.85],[162.29,-1072.57],
  [156.71,-1080.29],[151.13,-1088.02],[145.55,-1095.74],[139.98,-1103.46],
  [134.37,-1111.16],[128.71,-1118.59],[125.87,-1122.89],[124.15,-1127.13]];
export const x3Perimeter=[...blockNorth,[314.4,-1153.32],...blockEast,...blockSouth,...blockWest.slice(1,-1)];
export const ninthWalk=[[127.8,-1128.14],[134.97,-1138.61],[148.42,-1148.57],[162.03,-1156.57],
  [172.99,-1160.95],[182.1,-1163.73],[193.51,-1166.57],[204.61,-1169.42],[217.78,-1172.73],
  [228.92,-1174.42],[244,-1175.93],[280,-1171.08],[302,-1167.21],[309.6,-1156.98]];
export const throughWalk=[[149.89,-1134.93],[145.98,-1140.18],[145.96,-1144.41],[148.42,-1148.57],
  [162.03,-1156.57],[172.99,-1160.95],[182.1,-1163.73],[193.51,-1166.57],[197.29,-1166.73],
  [199.81,-1164.38],[201.21,-1161.88],[204.36,-1159.98],[207.93,-1160.91],[212.35,-1160.47],
  [220.45,-1154.5],[223.55,-1130.88],
  [225.7,-1116.06],[229.45,-1095.11],[231.65,-1074.57],[234.7,-1059.25],[239.75,-1019.85],[244.76,-982.13],[245.81,-967.72]];
export const x3Labels=[
  ['东亚银行金融大厦',166.76,-1114.22],['中国太平金融大厦',277.56,-1122.6],['金砖大厦',291.3,-1016.3],
  ['中国电信',207.77,-1051.15],
  ...ninthExits.map(e=>['陆家嘴站 '+e.id+'号口',...e.center]),
  ...southPlatforms.map(p=>[p.name,...p.at(0,0)])];
export const x3Stops=[
  {id:'east-asia',name:'东亚银行金融大厦 · 花园石桥路',street:'花园石桥路',
    center:[148.67,-1135.46],level:.142,heading:Math.atan2(13.93,-5.76),orbitY:-.31,
    arrival:{way:803292726,point:[151.87,-1158.339]},launch:'从东亚银行金融大厦门前出发',
    via:'走到玻璃吊杆雨棚前，沿花园石桥路经过陆家嘴站 9B 和 9A 号口'},
  {id:'taiping-plaza',name:'中国太平金融大厦 · 银城中路',street:'银城中路',
    center:[319.61,-1117.44],level:.137,heading:Math.atan2(-17,7.85),orbitY:-.29,
    arrival:{way:1192341082,point:[332.086,-1130.788]},launch:'从太平金融大厦东侧出发',
    via:'看交错倾斜的玻璃幕墙，沿人行道向南，绕过大楼前往街区内侧花园'},
  {id:'brics-plaza',name:'金砖大厦 · 陆家嘴环路',street:'陆家嘴环路',
    center:[282.02,-963.2],level:.52,heading:Math.atan2(10.48,27.54),orbitY:-.28,
    arrival:{way:1192341095,point:[305.647,-954.346]},launch:'从金砖大厦南侧出发',
    via:'沿环形落客道旁的步道向东，到银城中路口，过街去上海中心南广场'}
].map(p=>({...p,name:p.name+'（步行出发）',district:'浦东 · 陆家嘴',orbitDistance:3.75}));

export function x3Location(x,z,y){
  if(x<54||x>605||z< -1184||z> -917||y>3||y< -1.5)return '';
  for(const {id,center:[a,b]} of ninthExits)if(Math.hypot(x-a,z-b)<6.5)return '陆家嘴站 · '+id+'号口';
  for(const {at,name} of southPlatforms){
    const [u,v]=at.local(x,z);
    if(Math.abs(u)<6.3&&Math.abs(v)<3.41)return name+' · 公交站';
  }
  if(x>128&&x<222&&z< -1072&&z> -1169&&z<1.39*x-1293)return '东亚银行金融大厦';
  if(x>244&&x<328&&z< -1073&&z> -1161)return '中国太平金融大厦';
  if(x>252&&x<336&&z> -1064&&z< -959)return '金砖大厦';
  return '';
}
