import {axis} from './river-culture-sites.js';

// Centre line of the raised tower and back hall. Only the lower wings
// splay outwards. Positive d faces the entrance on East Changzhi Road.
export const lester=axis(-259.03,-2969.71,.953,.303);
export const lesterIds=[1317964106,1317964105];
export const centralHall=lester.rect(-13.74,-13.27,13.74,8.94);
export const lesterWings=[-1,1].map(t=>lester.path([[13.69*t,-13.27],[16.49*t,-13.27],
  [49.08*t,3.03],[40.21*t,21.48],[13.69*t,8.94]]));
export const auditorium=lester.rect(-9.32,-37.73,9.35,-13.28);
export const lesterAnnex=lester.path([[-65.22,-26.71],[-57.64,-10.74],[-10.17,-33.89],[-12.38,-38.51],
  [-8.36,-40.47],[-13.48,-51.22]]);
export const gardenAt=(t,w=0)=>lester(.12+(12.68+w)*Math.cos(t),36.12+(11.67+w)*Math.sin(t));
export const lesterStop={
  id:'lester-garden',name:'雷士德花园 · 工学院旧址（步行出发）',district:'虹口 · 北外滩',
  center:lester(-.62,56.52),level:.181,street:'商丘路',heading:Math.atan2(.303,.953),
  orbitDistance:3.72,orbitY:-.406,via:'沿椭圆草坪绕到穹顶下，穿过七孔尖拱门廊',
  arrival:{way:39688890,point:[-320.518,-2966.032]},launch:'从雷士德花园出发',
};
export function atLester(x,z,y=0){
  if(x< -344||x> -202||z> -2898||z< -3032||y< -1.14||y>33)return '';
  const [s,v]=lester.local(x,z);
  if(v>-38&&v<15&&Math.abs(s)<16||Math.abs(s)<43&&v> -9&&v<22)
    return '雷士德工学院旧址 · 上海创新创意设计研究院';
  if(v>13&&Math.abs(s)<42&&v<62-.91*Math.abs(s))return '北外滩 · 雷士德花园';
  return '';
}
