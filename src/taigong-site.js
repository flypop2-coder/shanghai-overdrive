// East/south metres. OpenStreetMap 165792112 and 965030452–455, 965030485.
// The two ends follow the landing stages. The ferry is double ended and
// keeps its south end facing the same way on the return journey.
export const northPier=[671.59,-2785.19],southPier=[490.644,-2261.395];
export function pierFrame(north){
  const [x,z]=north?northPier:southPier;
  const yaw=north?.194:.259,c=Math.cos(yaw),s=Math.sin(yaw);
  const p=(u,d)=>[x+u*c+d*s,z-u*s+d*c];
  p.yaw=yaw;
  p.outer=north?8:-3.59;
  p.gate=p(0,north?5.6:0);
  p.sign=north?1:-1;
  p.berth=p(0,p.outer+14.5*p.sign);
  return p;
}
export const gongping=pierFrame(true),taitong=pierFrame(false);
export const ferryStops=[
  {id:'gongping-ferry',name:'北外滩 · 公平路渡口（步行出发）',district:'虹口 · 北外滩',
    center:gongping.gate,heading:Math.atan2(-414,-1120),level:.36,orbitY:.28,orbitDistance:3.55,
    street:'公平路',arrival:{way:39689392,point:[660.112,-2845.047]},
    launch:'从公平路渡口出发',via:'在浮码头点「泰公线」登上双层渡船，过江去陆家嘴泰同栈'},
  {id:'taitong-ferry',name:'陆家嘴 · 泰同栈渡口（步行出发）',district:'浦东 · 陆家嘴',
    center:taitong.gate,heading:Math.atan2(-235,552),level:.36,orbitY:.27,orbitDistance:3.45,
    street:'浦东南路',arrival:{way:10632130,point:[521.265,-2187.352]},
    launch:'从泰同栈渡口出发',via:'沿汇之桥看滨江，在浮码头点「泰公线」去北外滩公平路'},
];
export const ferrySite={id:'taigong-landings',name:'泰公线 · 两岸渡口与汇之桥',
  bounds:[335,-3039,711,-2170],replaceIds:[164959125,164959129,165168090],radius:1350,shoreScene:'ferry'};
export const ferryWays=[870436417,870436418,1501952105,965030461,164959117,842551512];
export const sailPath=[gongping.berth,[678.43,-2750.1],[672.97,-2730.85],[663.34,-2717.67],
  [648.83,-2708.09],[434.65,-2603.2],[417.19,-2593.72],[406.08,-2584.33],[401.29,-2574.89],
  [399.98,-2560.83],[402.38,-2547.6],[478.8,-2303.5],taitong.berth];
export const approaches=[
  [[672.1,-2816.6],gongping(0,-23),gongping(0,-7),northPier,gongping.gate],
  [[520.12,-2189.93],[513.21,-2212.83],[498.66,-2230.48],[496.88,-2237.24],[494.6,-2245.36],[491.08,-2257.71],taitong.gate],
];
export const quayWalk=[[386.2,-2220.5],[420.1,-2239],[443,-2234],[454,-2230.5],
  [466,-2232],[476.5,-2228.6],[484.1,-2201.8],[491.3,-2192.4],[489.4,-2186.4]];
export const cycleAccess=[[382.9,-2172.3],[391.8,-2193.3],[402.6,-2198.5],[413,-2201.5],[437.4,-2215.6],[449.8,-2221.6],[463.23,-2224.48]];
// Heights are reconstructed. The separate four-metre paths share a six-metre
// crossing over the terminal. Each fork has its own level meeting the next.
export const westFork=[463.23,-2224.48,.16],join=[490.27,-2228.25,4.91],eastFork=[567.91,-2244.72,2.65];
export const bridgeRuns=[
  [westFork,[467.71,-2221.24,.43],[472.86,-2209.98,1.31],[479.06,-2198.09,2.21],
    [484.14,-2197.58,2.61],[489.06,-2199.35,3],[490.76,-2203.96,3.42],[490.01,-2215.38,4.16],join],
  [westFork,[470.66,-2224.58,1.32],[475.74,-2224.48,2.32],[482.86,-2225.56,3.62],join],
  [join,[497.7,-2232.5,5.07],[515.6,-2236.5,5.03],[542.36,-2239.16,4.06],[552.89,-2241.11,3.52],eastFork],
  [eastFork,[585.24,-2241.15,1.78],[595.52,-2239.52,1.2],[606.66,-2237.78,.65],[626.55,-2241.74,.15]],
  [eastFork,[583.38,-2245.13,1.81],[591.4,-2245.94,1.32],[599.23,-2247.25,.88],[603.57,-2248.46,.62],[608.12,-2251.12,.36],[611.88,-2254.45,.15]],
];
export function ferryLocation(x,z,y=0){
  if(x>647&&x<699&&z>=-2814&&z< -2775)return '北外滩 · 公平路渡口';
  if(x>458&&x<630&&z> -2269&&z< -2193){
    if(y>.54)return '陆家嘴 · 汇之桥';
    if(x>475&&x<527&&z< -2209)return '陆家嘴 · 泰同栈渡口';
    if(x<493&&x>464&&z> -2226)return '汇之桥 · 桥下庭院';
  }
  return '';
}
