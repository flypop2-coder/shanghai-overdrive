import aprons from '../tools/surveys/street-aprons.json' with {type:'json'};
import corners from '../tools/surveys/street-corners.json' with {type:'json'};
import grades from '../tools/surveys/street-ramps.json' with {type:'json'};
import {atStreetGrade,drapeGroundQuad,drapeGroundTriangle,streetDatum} from './street-elevation.js';
import {WHITE} from './city-geometry.js';

const {ramps,upper}=grades;

// The two owners can load in either order. A single way owns the outside
// wedge, and only its fragment that still reaches the original end cap.
export function joinStreetCorners(batch,way,edges,color=WHITE){
  // A through street may be narrower than the branch meeting it. Retain
  // the short paved approach even if the adjacent tile has not loaded yet.
  for(const [x,z,quad] of aprons[way]??[]){
    if(edges.some(e=>Math.abs(e.p[0]-x)<.005 && Math.abs(e.p[1]-z)<.005))
      drapeGroundQuad(batch,...quad.map(([u,v])=>[u,streetDatum,v]),color);
  }
  const tips=corners[way];
  if(!tips || edges.length<2)return;
  for(const edge of [edges[0],edges.at(-1)]){
    const [x,z]=edge.p;
    for(const [px,pz,ax,az,bx,bz] of tips){
      if(Math.abs(x-px/10)>.005 || Math.abs(z-pz/10)>.005)continue;
      const y=edge.y??streetDatum;
      const a=[x,y,z],b=[x+bx/1000,y,z+bz/1000],c=[x+ax/1000,y,z+az/1000];
      const tri=(u,v)=>edge.y==null ? drapeGroundTriangle(batch,a,u,v,color) : batch.tri(a,u,v,color);
      const r=Math.hypot(ax,az),s=Math.hypot(bx,bz);
      if(Math.max(r,s)<Math.min(r,s)*1.25 || ax*bx+az*bz<0)tri(b,c);
      else {
        // A narrow branch meeting a broad shoulder needs a short flare.
        // A straight chord here cuts through the last outside wheel path.
        const dx=ax/r+bx/s,dz=az/r+bz/s;
        const scale=Math.max(r,s)/1000/Math.hypot(dx,dz);
        const tip=[x+dx*scale,y,z+dz*scale];
        tri(b,tip);tri(tip,c);
      }
    }
  }
}

// Clipping and reversal must not restart the approach. The anchors contain
// distance along the original road to the nearest grounded end in dm.
export function approachHeight(way,x,z){
  const rows=ramps[way]??[];
  if(!rows.length && !upper[way])return null;
  let d=140;
  for(let i=0;i<rows.length;i+=3){
    const dx=x-rows[i]/10,dz=z-rows[i+1]/10;
    d=Math.min(d,rows[i+2]/10+Math.hypot(dx,dz));
  }
  const t=d/140;
  let height=streetDatum+(5.5-streetDatum)*t*t*(3-2*t);
  for(const [a,b,y,slope] of upper[way]??[])
    height=Math.max(height,y-slope*Math.hypot(x-a,z-b));
  return atStreetGrade(x,z,height);
}

export function approachEdges(way,edges){
  if((!ramps[way]&&!upper[way]) || edges.length<2)return edges;
  const result=[];
  for(let i=0;i<edges.length;i++){
    const b=edges[i],a=edges[i-1];
    if(a){
      const count=Math.ceil(Math.hypot(b.p[0]-a.p[0],b.p[1]-a.p[1])/4);
      for(let j=1;j<count;j++){
        const at=k=>a[k].map((v,n)=>v+(b[k][n]-v)*j/count);
        const p=at('p');
        result.push({p,left:at('left'),right:at('right'),y:approachHeight(way,...p)});
      }
    }
    result.push({...b,y:approachHeight(way,...b.p)});
  }
  return result;
}
