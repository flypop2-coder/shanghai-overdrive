// Metric points from OSM r12981053, r12981309, w965047400 and their
// component ways. Local +v points out towards each public entrance.
import {axis} from './river-culture-sites.js';
export const one=axis(583.85,-1869.41,1,.118);
export const jade=axis(652.642,-1923.295,35.962,-19.649);
export const hang=axis(634.005,-1794.776,11.268,17.302);
export const oneId=-12981053,jadeId=164971467,hangId=1573398680;
export const oneTip=269.1,jadeTip=220,hangTip=203.35,hangSkirt=11.36;
export const northWing=164901934,southWing=1573398679;
export const yinchengSite={id:'yincheng-east',name:'陆家嘴 · 银城中路与陆家嘴环路',
  bounds:[496,-2010,720,-1720],radius:4750,shoreScene:'yincheng',
  replaceIds:[oneId,-12981309,jadeId,1573396768,965047400,hangId,northWing,southWing]};
export const eastStops=[
  {id:'one-lujiazui',name:'陆家嘴 · 时代金融中心（步行出发）',district:'浦东 · 陆家嘴',
   center:one(2,11.72),level:.18,heading:Math.atan2(-.1,-19),orbitDistance:3.04,orbitY:.27,
   street:'银城中路',arrival:{way:964451991,point:[590.479,-1846.428]},
   launch:'从时代金融中心出发',via:'从银城中路68号进入玻璃大堂，沿银城中路向东走到中融碧玉蓝天大厦'},
  {id:'hang-seng-tower',name:'陆家嘴 · 恒生银行大厦（步行出发）',district:'浦东 · 陆家嘴',
   center:hang(11.8,12.9),level:.19,heading:Math.atan2(12,-9.6),orbitDistance:3.23,orbitY:.27,
   street:'陆家嘴环路',arrival:{way:166332793,point:[622.088,-1768.403]},
   launch:'从恒生银行大厦出发',via:'从星形铺地穿过门廊，向北沿弧形步道去银城中路路口'},
  {id:'zhongrong-jasper',name:'陆家嘴 · 中融碧玉蓝天大厦（步行出发）',district:'浦东 · 陆家嘴',
   center:jade(18.34,15.08),level:.18,heading:Math.atan2(-4.3,-12),orbitDistance:2.95,orbitY:.23,
   street:'银城中路',arrival:{way:964451991,point:[678.662,-1907.437]},
   launch:'从中融碧玉蓝天大厦出发',via:'从银城中路8号向西经过金洲街，沿街走到时代金融中心'}];
export const eastLabels=[['时代金融中心',one(0,-34)],['中融碧玉蓝天大厦',jade(20,-19)],['恒生银行大厦',hang(12,-33)]];
export function yinchengLocation(x,z){
  if(x<496||x>720||z< -2010||z> -1720)return '';
  const [a,b]=one.local(x,z),[u,v]=jade.local(x,z),[s,t]=hang.local(x,z);
  if(s> -30&&s<66&&t> -62&&t<17)return '陆家嘴环路 · 恒生银行大厦';
  if(u> -5&&u<57&&v> -61&&v<18)return '银城中路 · 中融碧玉蓝天大厦';
  if(a> -54&&a<49&&b> -96&&b<17&&b<22-Math.abs(a)*.8)return '银城中路 · 时代金融中心';
  return '';
}
// Two crossings complete the north and east sides of the large junction.
export const overYin=[[592.643,-1855.166],[596.218,-1850.518],[605.394,-1838.687],[614.009,-1828.702]];
export const overRing=[[612.754,-1800.436],[605.156,-1795.177],[583.648,-1780.844],[571.762,-1772.815]];
export const oneCorner=[[568.586,-1862.816],[571.619,-1865.329],[576.754,-1859.625],[582.611,-1857.568],[589.933,-1858.447],overYin[0]];
export const alongYin=[oneCorner[4],[594.887,-1859.859],[608.732,-1869.055],[653.061,-1900.623],[664.395,-1908.607],[713.031,-1942.432]];
export const alongRing=[oneCorner[1],[554.285,-1887.813],[516.489,-1943.188],[508.33,-1955.131],[478.55,-1998.11]];
export const bankBend=[overYin[3],[609.854,-1822.43],[608.399,-1815.181],[609.416,-1807.319],overRing[0]];
export const bankNorth=[overYin[3],[630.649,-1843.413],[633.663,-1846.082],[651.368,-1860.693],[670.851,-1875.515]];
export const bankWest=[overRing[0],[621.521,-1786.014],[659.73,-1723.2]];
export const bankArc=[[628.624,-1809.599],[630.459,-1815.014],[632.731,-1820.573],[635.584,-1826.144],
  [639.616,-1831.126],[645.112,-1836.107],[679.846,-1861.693]];
export const roundCourt=[628.12,-1802.956];
export const bankLink=[bankWest[1],[624.5,-1787.8],[626.4,-1790.9],[627.368,-1796.333]];
export const backDrive=[[509.148,-1937.406],alongRing[2],[525.655,-1949.815],[555.483,-1971.398],[567.635,-1980.194],
  [578.932,-1988.367],[585.521,-1991.091],[591.435,-1991.469],[597.521,-1988.322],[601.581,-1983.474],
  [605.09,-1977.825],[648.05,-1908.684],alongYin[3],[657.206,-1893.94]];
export const parkingArc=[backDrive[4],[570.83,-1977.08],[575.033,-1975.324],[582.165,-1974.845],
  [582.43,-1973.344],[584.256,-1970.92],[587.147,-1970.031],[590.275,-1971.232],[591.901,-1974.156],
  [591.892,-1974.934],[599.033,-1975.023],[602.209,-1976.091],backDrive[10]];
export const driveLoop=[backDrive[2],[512.172,-1968.574],[511.192,-1972.588],[513.332,-1977.269],
  [532.073,-1990.413],[537.113,-1991.38],[541.934,-1989.245],backDrive[3]];
export const eastPaths=[oneCorner,alongYin,alongRing,bankBend,bankNorth,bankWest,bankArc,bankLink,[bankArc[4],bankNorth[1]],
  overYin,overRing,one.path([[0,13],[0,-11.35]]),hang.path([[10.32,15],[10.32,-3.19]]),jade.path([[20.45,16],[20.45,7.72]])];
// Only replace full short paths. Leave the long routes reaching neighbouring
// blocks and the two zebra crossings to the district's road paint renderer.
export const eastWays=[965030367,965030369,965030372,965030373,965047407,965047408,965047409,965047410,
  965030376,965030378,965030379,965030380,965030383];
export const hangBody=hang.rect(-9.43,-55.45,34.3,-10.71);
export const hangNorth=hang.path([[-9.43,-26.65],[-9.34,-55.45],[1.37,-55.45],[1.38,-59.97],[-20.8,-59.98],[-20.81,-26.65]]);
export const hangSouth=hang.path([[34.28,-50],[34.25,-10.7],[-5.58,-10.7],[-5.58,-5.97],[0,-5.98],[0,0],[20.65,0],
 [20.65,-5.4],[25.3,-5.39],[25.29,.45],[55.57,.46],[55.57,-10.81],[62.43,-10.81],[62.44,-44.21],[42.41,-44.22],[42.42,-50]]);
export const jadeBase=jade.path([[24.03,-50.36],[35.28,-32.16],[40.42,-19.21],[40.98,-.02],[50.57,-6.41],
  [56.64,-16.46],[60.21,-27.27],[61.27,-40.93],[57.26,-52.72],[48.09,-64.68],[41.25,-55.35],[41.64,-50.19]]);
export const oneRear=one.path([[-48.67,-53.17],[-36.95,-63.59],[-47.12,-75.18],[-21.13,-98.03],
 [-10.94,-86.45],[.68,-96.74],[45.81,-42.52],[16.58,-16.66],[-16.58,-13.45]]);

