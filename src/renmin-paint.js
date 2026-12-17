import {dongchang as axis} from './renmin-alignments.js';
import {linear} from './city-geometry.js';
import {laneWhite} from './road-paint.js';
import {paintLaneArrow} from './bund-road-markings.js';

const white=linear(laneWhite);
export function puchengPaint(paint,y){
  const p=(s,d)=>{const [x,z]=axis.xy(s,d);return [x,y+.037,z];};
  function line(s,d,t,e,w=.073){
    const n=Math.hypot(t-s,e-d);
    const u=(d-e)*w/n,v=(t-s)*w/n;
    paint.quad(p(s+u,d+v),p(s-u,d-v),p(t-u,e-v),p(t+u,e+v),white);
  }
  // The exit and the frontage lanes open into one broad approach.
  // The last 20 m use solid lane lines before the two staggered zebras.
  for(let i=0;i<=4;i++){
    const d=3.27*(i-2);
    line(193,2.31+d,212.24+d*.12,.19+d);
    if(i===0||i===4)line(173,4.14+d,193,2.31+d);
    else for(let j=0;j<3;j++)line(175+6*j,3.99-.56*j+d,178+6*j,3.67-.56*j+d);
  }
  for(const [i,turn]of ['left','straight','straight','through;right'].entries()){
    const d=(i-1.5)*3.27;
    paintLaneArrow(paint,(u,v)=>p(205.43+v*.96+(d+u)*.117,1.04+d+u-v*.114),turn);
  }
  for(const [s,d] of [[197.75,-13.4],[197.75,-16.4],[197.75,-19.4]])
    paintLaneArrow(paint,(u,v)=>p(s-v,d-u+.072*v),'straight');
  line(172.41,-13.62,200.2,-14.74);
  line(178.36,-16.73,200.24,-17.97);
  for(const [i,turn]of ['left','straight','straight','through;right'].entries())
    paintLaneArrow(paint,(u,v)=>p(226.89-(i-1.5)*3.15-u+.152*v,-54.68+.178*u+v),turn);
  for(const [i,turn]of ['left','through;right'].entries())
    paintLaneArrow(paint,(u,v)=>p(274.08-v,-17.07-3.38*i-u+.058*v),turn);
  paintLaneArrow(paint,(u,v)=>p(255.14+u-.228*v,27.01-v-.228*u),'through;left;right');
}
