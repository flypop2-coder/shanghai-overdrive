// The car stays on Tianping Rd. The pedestrian starts in the pedestrian
// apron looking across Huaihai Rd towards the corner of the Normandie.
export const wukangPlaza={
  id:'wukang-plaza', name:'武康大楼 · 源点广场（步行出发）', district:'徐汇区 · 天平路',
  center:[-5979.6,2271.6], arrival:{way:657297357,point:[-5965.2,2286]},
};
export const plazaHeading=Math.atan2(30.8,46.8);
export function plazaDistance(x,z) {
  return Math.hypot(x-wukangPlaza.center[0],z-wukangPlaza.center[1]);
}

