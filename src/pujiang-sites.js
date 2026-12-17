import {avenueEast,eastSidewalks,avenueStation} from './century-site-east.js';
import {willowStart,willowScene,willowWays,willowLocation} from './willow-site.js';
import {changzhiSite,lionStop} from './changzhi-site.js';
import {atLester,lesterStop} from './lester-site.js';
import {magnoliaSite,magnoliaStops,magnoliaLocation} from './magnolia-site.js';
import {renminSites,renminStops,portalLocation} from './renmin-site.js';
import {fuchengStops,fuchengLocation,fuchengPaths,fuchengSite} from './fucheng-site.js';
import {x3Site,x3Stops,x3Location,x3Paths} from './x3-site.js';
import {mallSite,mallStops,mallWays,mallLocation} from './ifc-precinct.js';
import {passageSite,passageStarts,gardenStart,passageWays,passageLocation} from './financial-passage.js';
import {podiumSite,podiumStops,towerLocation,pathWays,galleryWays} from './tower-sites.js';
import {dongchengSite,dongchengStops,dongchengLocation,accessWays} from './dongcheng-site.js';
import {yinchengSite,eastWays,eastStops,yinchengLocation} from './yincheng-site.js';
import {dongyuanSite,dongyuanStops,dongyuanLocation} from './dongyuan-site.js';
import {ringSite,ringStops,ringLocation} from './ring-north-site.js';
import {cultureSites,cultureStops,cultureLocation} from './river-culture-sites.js';
import {ferryStops,ferrySite,ferryLocation,ferryWays} from './taigong-site.js';
import {greenStart,matrixStart,parkScenes,parkSiteLocation,greenWays} from './park-sites.js';
import {centuryStart} from './century-site.js';
import {rainbowStart,rainbowLocation} from './north-bund-park-site.js';
import {dishuiStart,dishuiLocation} from './dishui-site.js';
import {ifcStart,ifcLocation,inCourt,pudongStore} from './ifc-site.js';
import {parkLocation,zhiyangStart} from './zhiyang-site.js';
import {pearlStart} from './pearl-site.js';
// East/south metres, same frame as the connected driving graph. The
// departure viewpoints are independent of the legal vehicle approaches.
export const riverStops=[
  {id:'pudong-art',district:'浦东 · 陆家嘴',name:'浦东美术馆 · 滨江大道（步行出发）',
    center:[-483.2,-1575.8],heading:Math.atan2(58,17),street:'明珠塔路',launch:'从浦东美术馆出发',
    via:'沿江看镜厅与东方明珠',arrival:{way:40778263,point:[-386.26,-1512.60]}},
  {id:'north-bund-beacon',district:'虹口 · 北外滩',name:'北外滩 · 国客中心海事塔（步行出发）',
    center:[-440.6,-2396.8],heading:Math.atan2(7.9,-20),street:'太平路',launch:'从北外滩海事塔出发',
    via:'在海事塔前看陆家嘴，向西过虹口港',arrival:{way:177705709,point:[-386.5,-2459.5]}},
  {id:'grand-halls',district:'虹口 · 北外滩',name:'世界会客厅 · 滨江平台（步行出发）',
    center:[-542,-2334.15],level:4.42,heading:Math.atan2(-49,-23),street:'黄浦路',launch:'从世界会客厅出发',
    via:'沿世界会客厅红砖立面看浦江',arrival:{way:47270944,point:[-539.1,-2404.8]}},
  pearlStart,zhiyangStart,ifcStart,dishuiStart,centuryStart,willowStart,avenueStation,rainbowStart,greenStart,matrixStart,...ferryStops,...cultureStops,...ringStops,...dongyuanStops,...eastStops,...dongchengStops,...podiumStops,...passageStarts,gardenStart,...mallStops,...x3Stops,...fuchengStops,...magnoliaStops,...renminStops,
  lionStop,lesterStop,
];
export const riverStop=id=>riverStops.find(e=>e.id===id);
export const tower=[-437.8,-2375.6];
export const portBridge=[[-518.1,-2418.1],[-501.3,-2429.2],[-478.2,-2436.1],[-465.4,-2436.2]];
export const portPath=[[-465.4,-2436.2],[-447,-2428],[-433,-2426],[-419,-2428],[-398,-2436],[-386.5,-2459.5]];
export const towerPath=[[-447,-2428],[-452,-2419],[-461,-2412],[-463,-2399],[-460,-2385],[-445,-2377],[-421,-2389]];
export const terraceStairs=[[-530,-2335.5],[-520.53,-2319.48]];
export const westBank=[[-484.3,-2329.3],[-478.1,-2337.3],[-474.3,-2347.2],[-474.5,-2363.1],[-479.8,-2375.5],[-492.9,-2407.1],[-499.8,-2442.4]];
export const mapBank=[[-490.9,-1660.6],[-495.2,-1661.5],[-500.3,-1641.3],[-504.1,-1617.2],[-499.7,-1616.1],[-503.5,-1558.5],[-501,-1516.4],[-491.4,-1468.6],[-493.6,-1464.6]];
export const runLine=[[-460,-1692],[-465,-1664],[-471,-1642],[-474,-1610],[-475.6,-1587],[-473,-1560],[-469,-1538],[-462,-1516],[-452,-1495],[-443,-1474],[-431,-1451]];
export const gallery=[[-424.9,-1556.7],[-416.8,-1556.8],[-417,-1554.1],[-409.2,-1554],[-408.2,-1550],[-420.3,-1544.2],[-413.5,-1531],[-398.1,-1539.2],[-395.7,-1535.4],[-368.4,-1551],[-367,-1548.6],[-329.1,-1571.1],[-363,-1628.8],[-372.6,-1623.8],[-379.5,-1635.7],[-425.1,-1611.2]];
// Start each outline at the western end of its river front.
export const halls=[
  [1561003242,26.7,[[-697.2,-2234.7],[-638.8,-2272],[-667.4,-2316.8],[-725.8,-2279.6]]],
  [446933519,26.2,[[-639.2,-2283.1],[-588.8,-2317.1],[-610.5,-2352.2],[-662.8,-2319.8]]],
  [446933527,22.4,[[-580.7,-2321.1],[-539.4,-2351.4],[-554.3,-2384.9],[-600.8,-2356.8]]],
];
const art={id:'map-river-gallery',name:'陆家嘴 · 浦东美术馆与滨江大道',bounds:[-504.1,-1692,-305,-1450],
  replaceIds:[803292747],radius:2600,shoreScene:'art'};
const north={id:'hongkou-port',name:'北外滩 · 虹口港两岸与海事塔',bounds:[-746,-2460,-366,-2170],
  replaceIds:halls.map(h=>h[0]),radius:2250,shoreScene:'north'};
const park={id:'zhiyang-east',name:'北外滩 · 置阳绿地与西港池',bounds:[332,-2880,1024,-2697],
  replaceIds:[],radius:1280,shoreScene:'park'};
const ifc={id:'ifc-glass-court',name:'上海国金中心 · Apple 浦东',bounds:[40,-1525,124,-1455],
  replaceIds:[pudongStore],radius:1740,shoreScene:'ifc'};
const dishui={id:'dishui-garden',name:'北外滩 · 滴水园与音乐广场',bounds:[0,-2818,263,-2616],
  replaceIds:[],radius:1200,shoreScene:'dishui'};
export const shores=[art,north,park,ifc,dishui,...parkScenes,willowScene,avenueEast,ferrySite,...cultureSites,ringSite,dongyuanSite,yinchengSite,dongchengSite,podiumSite,passageSite,mallSite,x3Site,fuchengSite,magnoliaSite,changzhiSite,...renminSites];
export const shoreWays=new Set([...fuchengPaths,...x3Paths,...mallWays,...passageWays,...galleryWays,...pathWays,...accessWays,...eastWays,166332798,965004770,965004771,965004772,965004769,165367179,166125930,164959119,...ferryWays,...willowWays,...eastSidewalks,...greenWays,656626155,1117743236,1117743239,1117743234,1117743238,1117743235,474081073,1122156604]);
export const shoreBuildings=new Set([...parkScenes,ferrySite,...cultureSites,ringSite,dongyuanSite,yinchengSite,dongchengSite,podiumSite,passageSite,mallSite,x3Site,fuchengSite,magnoliaSite,changzhiSite,...renminSites].flatMap(e=>e.replaceIds));
// The cached survey batches are keyed by ID. The race and free drive
// have different lists of replacements, so each needs its own suffix.
export function outsideSites(entries,sites,suffix){
  const ids=new Set(sites.flatMap(e=>e.replaceIds));
  return entries.map(e=>{
    if(!e.surveyIds?.some(id=>ids.has(id)))return e;
    return {...e,id:e.id+suffix,surveyIds:e.surveyIds.filter(id=>!ids.has(id)),
      replaceIds:e.replaceIds.filter(id=>!ids.has(id))};
  });
}
export function riverCatalog(entries){
  return [...outsideSites(entries,shores,'-outside-quays'),...shores];
}
export function riverLocation(x,z,compact=false,y){
  if((y??0)<5&&x>990&&x<1019&&Math.abs(z+1172.28-(x-1004.08)*.353)<2.05)
    return '世纪大道浦东南路 · 公交站';
  const lester=atLester(x,z,y);
  if(lester)return lester;
  const label=willowLocation(x,z,y)||magnoliaLocation(x,z,y)||portalLocation(x,z,y)||fuchengLocation(x,z,y)||x3Location(x,z,y)||mallLocation(x,z,y)||passageLocation(x,z,y,compact)||towerLocation(x,z,y)||dongchengLocation(x,z,y)||cultureLocation(x,z,y)||ringLocation(x,z)||dongyuanLocation(x,z)||yinchengLocation(x,z)||ferryLocation(x,z,y)||rainbowLocation(x,z,y)||parkSiteLocation(x,z,y);
  if(label)return label;
  y??=0;
  if(inCourt(x,z))return ifcLocation(x,z,y);
  if(x> -505 && x< -311 && z> -1649 && z< -1517)
    return x< -467?'陆家嘴 · 滨江大道':x< -425?'浦东美术馆 · 西广场':'浦东美术馆';
  if(x>=-465 && x< -391 && z>=-2410 && z<=-2370)return compact?'北外滩 · 海事塔':'北外滩 · 国客中心海事塔';
  if(x>=-521 && x< -462 && z>=-2440 && z<=-2415)return compact?'虹口港步行桥':'北外滩 · 虹口港步行桥';
  if(x>=-738 && x< -478 && z>=-2399 && z<-2190 && Math.abs(z+2308+.66*(x+584))<41)
    return '北外滩 · 世界会客厅';
  return dishuiLocation(x,z)||parkLocation(x,z);
}
