// Long axes, centre heights and lower sections are estimated from the
// orthophoto, river-facing elevation and people in the 2021 and 2026 photos.
// These are the three sculptures on the Music Gate lawn.
export const seeds=[
  [67.55,-2672.56,4.16,2.9,4.44,-.503],
  [77.62,-2682.94,5.03,3.44,5.17,-.503],
  [93.04,-2680.47,1.78,1.37,1.92,-.503],
];
export const gateAccess=[[2.27,-2815.71],[4.2,-2794.8],[22.1,-2758.6],[28.22,-2747.18],[37.11,-2730.52],[45.91,-2714.02],[53.4,-2699.4]];
export const stoneTrail=[[53.4,-2699.4],[58.5,-2693.6],[62.1,-2689.5],[67.4,-2685.3],[72,-2679.3],[77.9,-2674.6],[81.3,-2670.8],[82.3,-2665.8],[82,-2659.6],[83,-2651.9],[85.8,-2636.3]];
export const stroll=[[20.6,-2631.4],[42,-2640.5],[59.7,-2647.1],[76,-2651.7],[86.2,-2657.4],[97,-2660.4],[111,-2667.8],[128,-2673.4],[147,-2678.3],[166.6,-2687.4],[180.5,-2689.5]];
export const riverTrail=[[9.2,-2616.1],[18.3,-2620.4],[36.1,-2624.6],[86,-2650.8],[114.9,-2666.2],[134.8,-2674.9],[160.2,-2683.6],[230.7,-2704],[229.1,-2713.8],[233.3,-2726.5],[262,-2728.4]];
export const dishuiStart={
  id:'dishui-lawn',district:'虹口 · 北外滩',name:'北外滩 · 滴水园与音乐之门（步行出发）',
  center:stoneTrail[0],heading:Math.atan2(16,-23),level:.12,orbitY:.63,
  street:'东大名路',launch:'从滴水园出发',via:'沿草坪石径看镜面水滴，回望音乐之门的悬空舱体',
  arrival:{way:1533388565,point:gateAccess[0]},
};
export function dishuiLocation(x,z){
  const u=x-46,v=z+2734;
  if(Math.abs(.882*u-.471*v)<20&&Math.abs(.471*u+.882*v)<18)return '北外滩 · 音乐之门';
  if(x>=37&&x<116&&z>=-2691-.54*(x-35)&&z<=-2622-.53*(x-35))return '北外滩 · 滴水园';
  return '';
}
