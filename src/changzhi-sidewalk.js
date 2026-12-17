import survey from '../tools/surveys/changzhi-walks.json' with {type:'json'};
import {cruiseJunctions} from './changzhi-junctions.js';
import {frame,len} from './pujiang-detail.js';

const stone=0xc5c1b9,level=.152,tactile=0xd0aa56;
const grade=(s,d,w)=>.086+(level-.086)*Math.min(1,Math.max(0,(s-.11)/2.13,(Math.abs(d)-w*.5)/1.06));

export function cruisePaving(k){
  for(const [outline,...holes]of survey.walk)k.floor(outline,level,stone,k.deck,holes);
  // Drop the footway at the end of every zebra. Give the two flanks
  // their own slope rather than lowering a whole pavement triangle.
  for(const [[ring,...holes],[x,z],dx,dz,w] of survey.ramps){
    const p=k.deck.p,start=p.length;
    k.floor(ring,level,0xcec9bf,k.deck,holes);
    for(let i=start;i<p.length;i+=3){
      const u=p[i]-x,v=p[i+2]-z;
      p[i+1]=grade(u*dx+v*dz,v*dx-u*dz,w);
    }
  }
  for(const line of survey.kerbs){
    for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i];
      k.beam(a,b,.062,.218,.114,0xbab6af);
    }
  }
  for(const j of cruiseJunctions)for(const [a,b,w]of j.crossings){
    for(const [p,q]of [[a,b],[b,a]]){
      const f=frame(q,p),end=len(q,p),width=Math.min(3.84,w-.54);
      const slope=(l,r,v,d,e,c)=>{
        const start=k.solid.p.length;
        k.floor([f(end+l,v),f(end+r,v),f(end+r,d),f(end+l,d)],.14,c,k.solid);
        const pts=k.solid.p;
        for(let i=start;i<pts.length;i+=3)pts[i+1]=grade((pts[i]-p[0])*(p[0]-q[0])/end+
          (pts[i+2]-p[1])*(p[1]-q[1])/end,0,w)+e;
      };
      slope(1.57,2.08,-width/2,width/2,.005,tactile);
      for(let i=-10;i<=10;i++)slope(1.595,2.058,i*.18-.043,i*.18+.043,.013,0xe4c26d);
    }
  }
}
