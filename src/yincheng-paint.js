import {junctionFrame} from './yincheng-junction.js';
import {paintLaneArrow} from './bund-road-markings.js';

// Local metres in the skewed junction frame. Each centreline runs from
// just beyond the zebra crossing to the short bar in the junction.
// The west arm has two adjoining left-turn tracks. Buildings, shadows
// and queues obscure some arrows in the 2022–26 vertical imagery.
// Fit the visible tracks to the game's three-lane approaches. These are
// markings only, not turn restrictions or a second traffic signal.
const turnBays=new Map([
  [1108464060, [[-4.91,-30.34],[-5.53,-18.26],[2.14,-6.06]]],
  [166332793,  [[6.52,36.72],[6.91,21.72],[1.66,11.98]]],
  [964451991,  [[31.66,-5.64],[22.86,-6.11],[14.62,-1.61]]],
  [1108464058, [[-37.69,12.66],[-24.7,12.74],[-16.05,8.83]]],
]);

// Terminate longitudinal paint at the stop bar. Restart outbound paint
// only on the far side of that arm's crossing. Preserve the other end
// of the same way, e.g. the secondary stop on the Jinzhou Street side.
const exits=new Set([1108472461,1298335697,1192341088,958766049]);
export function junctionMarkingCuts(way,cuts,crossings,end,arm){
  if(arm){
    let keep=cuts.length;
    while(keep>0&&cuts[keep-1]>=arm.s)keep-=2;
    return [...cuts.slice(0,keep),arm.s,end];
  }
  if(exits.has(way)&&crossings.length){
    const zebra=crossings[0][0]/10;
    for(let i=0;i<cuts.length;i+=2)
      if(cuts[i]<=zebra&&cuts[i+1]>=zebra)return [0,...cuts.slice(i+1)];
  }
  return cuts;
}

function bay(paint,white,height,points,tracks){
  const [a,b,c]=points;
  function at(t,u,d=0){
    const s=1-t;
    const x=s*s*a[0]+2*s*t*b[0]+t*t*c[0],z=s*s*a[1]+2*s*t*b[1]+t*t*c[1];
    const dx=s*(b[0]-a[0])+t*(c[0]-b[0]),dz=s*(b[1]-a[1])+t*(c[1]-b[1]);
    const length=Math.hypot(dx,dz);
    const [X,Z]=junctionFrame(x+(dx*d-dz*u)/length,z+(dz*d+dx*u)/length);
    return [X,height,Z];
  }
  const count=Math.round(Math.hypot(c[0]-a[0],c[1]-a[1])/2.25);
  const edge=1.59*tracks;
  for(let line=0;line<=tracks;line++){
    const u=line*3.18-edge;
    for(let i=0;i<count;i++){
      const t=i/count,end=(i+.51)/count;
      paint.quad(at(t,u-.083),at(t,u+.083),at(end,u+.083),at(end,u-.083),white);
    }
    if(line<tracks)paintLaneArrow(paint,(x,d)=>at(.72,u+1.59+x*.89,d*.86),'left');
  }
  paint.quad(at(1,-edge,-.17),at(1,edge,-.17),at(1,edge,.17),at(1,-edge,.17),white);
}

export function paintYinchengApproach(paint,white,height,way,stop,section,owns,frameAt,protectedPoint){
  const points=turnBays.get(way);
  if(!points)return;
  const west=way===1108464058;
  const open=f=>!protectedPoint?.(f.x,f.z);
  if(owns(stop)&&open(frameAt(stop)))bay(paint,white,height,points,west?2:1);
  const width=(section.width-section.leftMargin-section.rightMargin)/section.forward;
  const moves=['left',west?'left;through':'through','through;right'];
  for(const distance of [8.3,36.4]){
    const s=stop-distance;
    if(!owns(s))continue;
    const f=frameAt(s);
    if(!open(f))continue;
    for(const [i,turn]of moves.entries()){
      const centre=section.leftMargin-section.width/2+(i+.5)*width;
      paintLaneArrow(paint,(u,d)=>[f.x+f.dx*d-f.dz*(centre+u),height,
        f.z+f.dz*d+f.dx*(centre+u)],turn);
    }
  }
}
