// South of the three north-bank forecourts, using the same street datum.
// The office entrances face opposite directions. Positive v faces out.
import {axis} from './river-culture-sites.js';
import {boulevard as p} from './ring-north-site.js';
import elevations from './lujiazui-elevations.json' with {type:'json'};
export const azia=axis(378.519,-1915.267,-45.138,35.093);
export const bank=axis(400.997,-1726.402,43.882,-36.239);
export const gold=axis(479.709,-1797.656,34.688,-27.51);
export const annex=axis(282.453,-1848.639,25.968,-20.338);
export const aziaId=-12980924,annexId=965004773,bankId=-12980923,officeId=166602811,wingId=166602829,goldId=164903482;
export const aziaTop=elevations.r12980924.h,goldTop=elevations.w164903482.h;
export const bankRoof=230,bankTip=252;
export const dongyuanSite={id:'dongyuan',name:'陆家嘴 · 东园路与银城中路',
  bounds:[252,-2012,560,-1680],replaceIds:[aziaId,annexId,bankId,officeId,wingId,goldId],radius:4750,shoreScene:'dongyuan'};
export const dongyuanStops=[
  {id:'azia-center',district:'浦东 · 陆家嘴',name:'陆家嘴 · 汇亚大厦（步行出发）',
    center:azia(33,23.9),level:.17,heading:Math.atan2(17,-16),orbitDistance:3.26,orbitY:.23,
    street:'陆家嘴环路',arrival:{way:10210604,point:[330.087,-1925.187]},
    launch:'从汇亚大厦出发',via:'穿过玻璃雨篷走进大堂，出门向西沿东园路去上海银行大厦'},
  {id:'bank-of-shanghai',district:'浦东 · 陆家嘴',name:'陆家嘴 · 上海银行大厦（步行出发）',
    center:bank(31.9,17.1),level:.16,heading:Math.atan2(-12,8.2),orbitDistance:3.8,orbitY:.21,
    street:'银城中路',arrival:{way:958766049,point:[455.423,-1735.421]},
    launch:'从上海银行大厦出发',via:'登上银城中路一侧的台阶，沿弧形玻璃门厅看向陆家嘴中心绿地'},
];
export const innerLabels=[
  ['汇亚大厦',azia(28,-22)],['上海银行大厦',bank(28,-24)],['黄金置地大厦',gold(22,-22)]];
export function dongyuanLocation(x,z){
  if(x<252||x>560||z< -2012||z> -1680)return '';
  const [s,t]=p.local(x,z);
  if(s<5||s>227||t<16||t>233)return '';
  if(t<105&&s>63&&s<148)return t<24?'陆家嘴环路 · 汇亚大厦':'陆家嘴 · 汇亚大厦';
  if(t>143&&s>25&&s<112)return '陆家嘴 · 上海银行大厦';
  if(s>121&&s<216&&t>132&&t<220)return '银城中路 · 黄金置地大厦';
  return '';
}
// OSM 166332798 follows three sides. The north side follows the two
// crosswalk endpoints, both drive cuts and the bus platform at u=110 m.
// The road mesh simplifies the 90 degree bend into an arc. Shift the
// four innermost points between the same two end bearings to clear it.
export const innerFoot=[
  [479.243,-1934.804],[491.3,-1915.434],[531.465,-1854.877],[539.528,-1839.21],[541.42,-1834.25],
  [540.707,-1828.424],[538.016,-1821.963],[534.574,-1815.803],[529.61,-1811.444],p(139.6,224.55),[472.131,-1760.917],
  [440.714,-1733.397],[430.217,-1724.067],[410.639,-1706.854],p(28.2,231.88),p(23.55,228.32),
  p(19.12,219.76),p(16.65,211.74),p(13.94,202.82),[356.963,-1740.569],[344.544,-1755.591],
  [318.519,-1787.082],[307.689,-1800.18],[271.766,-1843.646],[269.246,-1848.973],[268.799,-1854.633],
  [270.368,-1862.383]];
// Offset the south kerb at the bus bay as the carriageway bows north.
export const innerWidths={0:1.05,1:1.48,2:1.12,15:1.47,16:1.53,17:1.58,18:1.48};
export const northWidths={11:1.36,15:1.19,16:1.02,17:1.05};
export const greenFoot=[[455.1,-1685.4],[494.799,-1724.957],[555.179,-1772.081],[557.975,-1774.261],
  [563.499,-1775.339],[569.014,-1773.916],[571.762,-1772.815],[575.366,-1769.702],[578.97,-1766.01]];
export const aziaLoop=[
  [312.481,-1781.444],[318.519,-1787.082],[410.173,-1863.617],[412.807,-1866.33],[414.309,-1869.733],
  [414.965,-1873.069],[413.805,-1876.405],[377.349,-1924.608],[374.943,-1926.553],[371.749,-1927.576],
  [368.63,-1927.632],[365.768,-1926.109],[319.917,-1890.204],[317.274,-1889.715],[315.106,-1890.771],
  [308.431,-1899.044],[303.733,-1904.859]];
export const sideLane=[
  [292.913,-1896.52],[297.353,-1890.359],[341.853,-1833.628],[342.709,-1830.681],[340.988,-1827.923],
  [307.689,-1800.18],[301.318,-1795.366]];
export const bankLoop=[
  [477.218,-1755.08],[472.131,-1760.917],[468.461,-1765.165],[419.12,-1822.375],[417.371,-1824.154],
  [415.384,-1825.032],[413.016,-1825.121],[410.867,-1824.299],[356.611,-1778.52],[354.234,-1775.206],
  [353.435,-1771.648],[354.063,-1768.345],[355.746,-1765.043],[344.544,-1755.591],[337.575,-1750.154]];
export const gardenFence=[
  [473.861,-1767.811],[522.764,-1809.176],[537.978,-1832.438],[529.011,-1854.077],[480.508,-1928.199],
  [443.681,-1984.82],[434.401,-1990.546],[429.133,-1990.546],[372.49,-1946.524],[430.179,-1872.379],
  [403.365,-1851.43]];
export const officeFoot=[
  [378.119,-1754.123],[381.733,-1749.731],[400.997,-1726.402],[444.879,-1762.641],[425.548,-1786.047],
  [421.878,-1790.317]];
export const wingFoot=[
  [430.826,-1790.395],[452.324,-1764.364],[430.084,-1746.006],[419.158,-1736.988],[397.222,-1718.886],
  [375.799,-1744.827],[381.733,-1749.731],[400.997,-1726.402],[444.879,-1762.641],[425.548,-1786.047]];
export const annexFoot=[
  [282.453,-1848.639],[311.616,-1811.411],[337.594,-1831.76],[308.421,-1868.977]];
export const goldFoot=[
  [451.773,-1832.861],[486.451,-1860.37],[514.397,-1825.166],[479.709,-1797.656]];
export const aziaFoot=azia.path([[0,-27.2],[0,0],[57.15,0],[57.15,-47.5],[12.26,-47.5],[12.26,-27.2]]);
export const northFoot=[innerFoot.at(-1),...p.path([[24,20.4],[40,18.8],[55.8,18.3],[69.9,18.4],
  [89,18.35],[96,18.24],[115,18.29],[146,18.27],[180,18.12],[217,18.1],[222.4,18.32],
  [226,18.9],[229,22],[231.1,27],[231.6,34],[230.1,58]]),innerFoot[0]];
export const innerPaths=[innerFoot,northFoot,azia.path([[28.57,30.1],[28.57,5],[28.57,-8]]),
  ...[20.8,34.9].map(u=>bank.path([[u,20.52],[u,8],[u,4],[28,4]]))];

// The existing crossings are split by wide medians. Keep the intervening
// refuges flush with the stripes and join the north gate of Central Green.
export const toCentral=[innerFoot[8],[536.2,-1802.86],[549.483,-1785.414],[557.975,-1774.261],[555.179,-1772.081]];
export const toOne=[innerFoot[3],[545.975,-1844.747],[561.759,-1857.134],[568.586,-1862.816],[571.619,-1865.329]];
export const toFox=[northFoot[0],[262.105,-1872.757],[256.152,-1880.23],p(17,-12.65)];
export const toHotel=[northFoot[11],[428.486,-1993.159],[425.168,-1998.519],[419.491,-2006.703],[414.052,-2015.543]];
export const eastDivider=p.path([[244.96,29.96],[247.79,28.82],[250.8,30.3],[238.8,191.93],[237.65,200.1],[235.63,201.95],
  [233,201.75],[232.05,199.68],[233.13,184.84],[244.15,36.5]]);
export const southDivider=p.path([[165.6,239.06],[186.74,239.12],[188.18,240.58],[188.1,247.66],[186.88,249.24],
  [168.74,250.05],[166.3,248.6],[164.9,241.45]]);
