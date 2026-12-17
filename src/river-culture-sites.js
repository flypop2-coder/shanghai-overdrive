// Plan coordinates are in metres, +x east, +z south. Both buildings have
// local axes along their own frontages, independent of the city grid.
export function axis(x,z,u,v){
  const c=u/Math.hypot(u,v),s=v/Math.hypot(u,v);
  const at=(a,b)=>[x+c*a-s*b,z+s*a+c*b];
  at.local=(X,Z)=>[(X-x)*c+(Z-z)*s,(Z-z)*c-(X-x)*s];
  at.path=points=>points.map(([a,b])=>at(a,b));
  at.rect=(a,b,A,B)=>[at(a,b),at(A,b),at(A,B),at(a,B)];
  return at;
}
export const theatre=axis(438.946,-3031.732,77.8,-33.325);
export const station=axis(348.833,-2181.946,15.052,-5.171);
export const towerId=1352843193,stageId=1352843192,stationId=1467947085;
export const towerHeight=180;
export const aiaFoot=[[443.624,-3168.579],[441.19,-3162.953],[436.778,-3164.865],
  [420.661,-3127.548],[425.624,-3125.402],[423.418,-3120.287],[467.652,-3101.162],
  [470.21,-3107.089],[475.516,-3104.798],[491.471,-3141.681],[485.053,-3144.45],[487.326,-3149.698]];
export const theatreFoot=theatre.path([[0,0],[68,0],[85,-17],[86,-26.9],[82.4,-44.4],[-15.6,-47.5]]);
export const galleryWings=[
  [[-19,-55.3],[1,-55.3],[1,-112],[11,-129],[-6,-144],[-18,-139],[-22,-107]],
  [[-6,-144],[3,-148],[51,-148],[51,-127],[13,-123],[5,-119]],
  [[51,-148],[94,-148],[106,-140],[108,-130],[104,-123],[76,-123],[68,-128],[51,-127]],
  [[90,-59],[106,-67],[110,-94],[109,-117],[104,-123],[91,-116],[94,-93],[94,-80],[78,-62]],
].map(theatre.path);
export const riverTrees=[[-8,7],[-1,9],[8,9],[19,9],[30,9],[41,9],[52,9],[64,9],[75,9],[94,6],[104,2],[111,-8],
  [111,-22],[112,-34],[112,-48],[98,-46],[87,-50],[86,-84],[66,-126],[53,-113],[25,-106],[11,-78],[10,-90]]
  .map(([u,v],j)=>[...theatre(u,v),6.4+j*7%8*.39,4.3+j%4*.42]);
export const foyerLevel=.19;
export const theatreWalk=theatre.path([[91,10],[88,3],[82,-3],[77.28,-7.72],[73,-12],[66,-9],[60,-3],[53,-3],[46,-4.2],[13,-4.2],[13,-2.25]]);
export const readingLevel=2.52,cycleLevel=1.96;
export const stationWalk=station.path([[9.9,37.7],[9.9,21.9],[9.9,11],[9.9,3.8],[9.9,-2],[9.9,-24.6],[9.9,-34]]);
export const jogPath=station.path([[-148,-13],[-85,-14],[-65,-14.2],[-43,-16],[-21,-16.7],[-13,-16.2],
  [6,-14.1],[14,-12],[26,-8.2],[38,-5.9],[43,-4.4],[53,-5.8],[70.8,-8.5],[78,-8.52]]);
export const ridePath=station.path([[-119,18.8],[-90,17.2],[-70,17.5],[-38,16],[-17,15.7],[-6,16],[8,16.3],[16,16.8],[24,19.6],[29.1,20.5]]);
export const bankPath=station.path([[-126,-31.7],[-80,-32.6],[-45,-33.5],[5,-33.8],[29,-33.8],[50,-33.8],[68,-33.9]]);
export const cultureSites=[
  {id:'aia-theatre',name:'北外滩 · 友邦金融中心与大剧院',bounds:[345,-3219,562,-3002],replaceIds:[towerId,stageId],radius:3440,shoreScene:'aia'},
  {id:'wangjiang-5',name:'陆家嘴 · 望江驿5号与北滨江',bounds:[196,-2241,449,-2091],replaceIds:[stationId,164959115,164959123],radius:1150,shoreScene:'wang'},
];
export const cultureStops=[
  {id:'aia-theatre',district:'虹口 · 北外滩',name:'北外滩 · 友邦大剧院（步行出发）',
    center:theatre(91,10),level:.145,heading:Math.atan2(-19.6,10.89),orbitDistance:3.62,orbitY:.135,
    street:'东大名路',arrival:{way:1298040489,point:[482.942,-3017.643]},
    launch:'从友邦大剧院出发',via:'从东大名路走进玻璃前厅，沿大阶梯上楼看北外滩'},
  {id:'wangjiang-5',district:'浦东 · 陆家嘴',name:'陆家嘴 · 望江驿5号（步行出发）',
    center:station(9.9,-1.9),level:readingLevel,heading:Math.atan2(-.325,.946),orbitY:.16,orbitDistance:2.48,
    street:'滨江大道',arrival:{way:165985307,point:[355.308,-2138.413]},
    launch:'从望江驿5号出发',via:'探访江边的木构驿站，穿过林荫步道去泰同栈渡口'},
];
export function cultureLocation(x,z,y=0){
  if(x>340&&x<562&&z< -3000&&z> -3219){
    const [a,b]=theatre.local(x,z);
    if(a>=-16&&a<=93&&b>=-47&&b<=16)
      return b<0&&y>4?'北外滩 · 友邦大剧院楼廊':'北外滩 · 友邦大剧院';
    if(a> -21&&a<113&&b> -149&&b< -47)return '北外滩 · 友邦金融中心';
  }
  if(x>194&&x<416&&z> -2245&&z< -2090){
    const [a,b]=station.local(x,z);
    if(a> -3&&a<20&&b> -6&&b<14)return '陆家嘴 · 望江驿5号';
    if(a> -137&&a<38&&b> -39&&b<26)return '陆家嘴 · 北滨江';
  }
  return '';
}

// The two small park buildings west of the station share the bank's grade.
// Their envelopes follow OSM 164959115 and 164959123. Roof trim is inferred.
export const gardenRooms=[
 [[-93,-4],[-110,1],[-107,12],[-90,6],[-81,5],[-81,-4]],
 [[-47,6],[-30,5],[-24,11],[-17,3],[-26,-6],[-47,-6]]
].map(station.path);
export function embankment(u,v){
  const ramp=(x,start,end)=>Math.max(0,Math.min(1,(x-start)/(end-start)));
  const side=ramp(u,-118,-78)*ramp(u,29,17);
  const depth=ramp(v,-29,-8)*ramp(v,28.9,21.7);
  return .046+1.854*side*depth;
}
export const bankHeight=(x,z)=>embankment(...station.local(x,z));

// Gongping Road (OSM 39689392). Follow the simplified driving axis for
// both kerbs, including the break for Haiping and the two east driveways.
export const gongpingRoad=axis(575.7,-3042.5,96.4,225.9);
export const gongpingFoot=theatre.path([[91,10],[99,13],[106.6,16],[106.6,51]])
  .concat(gongpingRoad.path([[12,8],[18,6.12],[115,6.12],[131,6.12],[145,6.12],[227,6.12],[235,6.12],[241,5.9]]),
    [[672.1,-2816.6]]);
export const gongpingTrees=[
  [19,-5.42],[29,-5.42],[40,-5.42],[51,-5.42],[65,-5.42],[82,-5.42],[96,-5.42],
  [26,5.02],[44,5.02],[86,5.02],[96,5.02],[122,5.02],[146,5.02],[155,5.02],[167,5.02],
  [139,-5.42],[153,-5.42],[168,-5.42],[183,-5.42],[194,-5.42],[218,-5.42],[226,-5.42],
  [31,-13],[45,-13],[76,-16],[87,-16],[136,-13],[152,-13],[165,-14],[181,-14],[195,-14],
  [32,17],[49,13],[63,16],[75,16],[96,14],[114,16],[150,15],[170,18],[182,15],[204,17],[216,15],
  [179,5.02],[193,5.02],[209,5.02],[219,5.02],[229,5.02],
].map(([s,d],i)=>[...gongpingRoad(s,d),4.8+i*5%9*.33,3.8+i*3%7*.28]);
