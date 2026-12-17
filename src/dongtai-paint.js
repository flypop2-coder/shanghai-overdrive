import {Batch,WHITE,linear,flat,meshInto} from './city-geometry.js';
import {signalPole} from './district-junctions.js';
import {paintLaneArrow} from './bund-road-markings.js';
import {dongtaiApron,dongtaiCrossings} from './dongtai-junction.js';
import {crosswalkBars,crossingWhite,laneWhite} from './road-paint.js';
import {walkSurface} from './walk-surfaces.js';

const chalk=linear(laneWhite),zebra=linear(crossingWhite);
// Left and right ends of each bar, facing the junction. East and west
// span opposite carriageways of the same course, not two OSM side streets.
const incoming=[
 [615.414,-1015.411,605.518,-1012.941,38,3],
 [662.193,-990.625,658.784,-1002.112,4,3],
 [638.332,-937.737,646.445,-940.273,38,2],
 [598.782,-973.962,599.858,-964.07,4,3]];
export function dongtaiJunction(root,solid,paint,mats){
  const paving=new Batch(),lenses=new Batch();
  flat(paving,dongtaiApron,.497,WHITE);
  const surface=meshInto(root,paving,mats.road);
  surface.name='陆家嘴环路 × 东泰路 · 转弯区';
  walkSurface(surface,'asphalt');
  for(const [a,b,w] of dongtaiCrossings)
    crosswalkBars(paint,...a,...b,w,.518,zebra,undefined,[1.04]);
  for(const [x,z,a,b,phase,n]of incoming){
    const length=Math.hypot(a-x,b-z),dx=(a-x)/length,dz=(b-z)/length;
    const at=(u,h,s)=>[x+dx*(u+length/2)+dz*s,.45+h,z+dz*(u+length/2)-dx*s];
    const l=-length/2+.13,r=length/2-.13;
    paint.quad(at(l,.073,-.25),at(r,.073,-.25),at(r,.073,.25),at(l,.073,.25),chalk);
    signalPole(solid,lenses,at,length/2+.83,1,phase,0,true);
    for(let j=0;j<n;j++){
      const u=l+(r-l)*(j+.5)/n;
      paintLaneArrow(paint,(v,d)=>at(u+v*.89,.072,d*.83-5.5),'straight');
    }
  }
  if(mats.districtSignals){
    const mesh=meshInto(root,lenses,mats.districtSignals);
    mesh.name='东泰路四向信号灯';
  }
}
