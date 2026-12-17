import {flat,linear} from './city-geometry.js';
import {groundRise,streetGradeEdges,drapeGroundTriangle} from './street-elevation.js';
import {joinedEdges} from './street-plan.js';
import {frame,edges,mix,pt,extendPath} from './pujiang-detail.js';
import {metroFront} from './ifc-station.js';
import {x3Perimeter,internalApproaches,ninthExits,ninthWalk,throughWalk} from './x3-site.js';
import {steel,slate} from './plaza-details.js';
import {ringAlley,pocketPaths} from './x3-walks.js';

// Follow the legacy raised race surface at three edges. A projected level
// pad at each entrance prevents a kerb across the stainless-steel rails.
export function x3Ground(x,z){
  if(x>=369&&z< -964&&x<606&&z> -1030){
    // Across the south forecourt the adjoining race course is 37 cm
    // higher. Drain gently from the kerb towards the existing stone floor.
    const distance=-966.29-.0995*(x-381)-z;
    const a=Math.min(1,Math.max(0,(distance-3.37)/9.3));
    return .504-.358*a*a*(3-2*a);
  }
  let y=.126+groundRise(x,z);
  if(x>139&&x<233&&z< -1130)for(const {f,width,depth} of ninthExits){
    const [s,d]=f.local(x,z);
    const gap=Math.max(0,Math.abs(s)-width/2-.71,-depth-d-.35,d-1.94);
    const t=Math.min(1,gap/6.4);
    y=Math.max(y,.487*(1-t)+y*t);
  }
  return y;
}
export function paving(k,ring,hex,level=x3Ground,batch=k.deck,repeat=5.6){
  // Slice the polygon into the same four-metre grid cells as the roads.
  // This also handles concave lots with many long triangular ears.
  const start=batch.p.length;
  flat({tri:(a,b,c,color)=>drapeGroundTriangle(batch,a,b,c,color)},ring,0,linear(hex));
  for(let i=start;i<batch.p.length;i+=3){
    const x=batch.p[i],z=batch.p[i+2],j=i/3*2;
    batch.p[i+1]=level(x,z);
    batch.uv[j]=x/repeat;batch.uv[j+1]=z/repeat;
  }
}
export function gradeRibbon(k,line,w,h,color,level=x3Ground){
  const rows=streetGradeEdges(joinedEdges(line,w));
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];
    const floor=[a.left,b.left,b.right,a.right];
    k.deck.quad(...floor.map(p=>pt(p,level(...p)+h)),linear(color),floor.map(p=>p.map(x=>x/4)));
  }
}
function approach(ctx){
  const {k}=ctx;
  const shade=[0x767975,0x737772,0x868682,0x858985,0x747975,0x747873,0x81827e,0x707472,0x7e817f,0xb7b7b1];
  for(const [n,{path,width:w,walk}] of internalApproaches.entries()){
    const profile=streetGradeEdges(joinedEdges(extendPath(path,.067),w));
    const y=.019+n*.0021;
    for(let i=1;i<profile.length;i++){
      const a=profile[i-1],b=profile[i];
      function edge(q,t,delta){
        const p=mix(q.left,q.right,t);
        return pt(p,x3Ground(...p)+y+delta);
      }
      function strip(l,h,color,delta=0){
        const v=(q,t)=>edge(q,t,delta);
        const corners=[v(a,l),v(b,l),v(b,h),v(a,h)];
        k.deck.quad(...corners,linear(color),corners.map(([x,y,z])=>[x/3.54,z/3.54]));
      }
      strip(0,1,shade[n]);
      strip(-.201/w,0,0xb5b2a9,.007);
      strip(1,1+.201/w,0xb5b2a9,.007);
      if(walk)continue;
      strip(.018,.03,0xc7c8bd,.003);
      strip(.97,.982,0xc7c8bd,.003);
    }
  }
}

function kerbs(k){
  const dropped=[[227.1,-1176.23,3.55],[330.9,-1071.46,3.38],[293.63,-959.81,3.38],
    [247.18,-960.18,3.35],[170.02,-1059.47,3.8],[127.2,-1133.64,5.47],
    [310.6,-1160,5.1],[318.5,-1146.2,5.3],[340,-967.91,4.82],[240.08,-965.6,5.67]];
  const clamp=t=>Math.min(1,Math.max(0,t));
  function gap(p){
    let drop=1;
    for(const [x,z,r] of dropped)drop=Math.min(drop,clamp((Math.hypot(p[0]-x,p[1]-z)-r)/1.5));
    return drop;
  }
  edges(x3Perimeter,(a,b)=>{
    const f=frame(a,b),N=Math.ceil(f.lengthM/1.16);
    for(let i=0;i<N;i++){
      const l=f.lengthM*i/N,h=f.lengthM*(i+1)/N;
      if(!gap(f((l+h)/2)))continue;
      const curb=(s,d)=>{
        const p=f(s,d);
        return pt(p,x3Ground(...p)+gap(f(s,0))*(.076*(1-clamp((d-.29)/1.34))+.009));
      };
      const low=s=>{const p=f(s,0);return pt(p,groundRise(...p)-.085);};
      k.solid.quad(low(l),low(h),curb(h,0),curb(l,0),linear(0x8e8d85));
      function strip(a,b,color){
        const all=[curb(l,a),curb(h,a),curb(h,b),curb(l,b)];
        k.deck.quad(...all,linear(color),all.map(([x,y,z])=>[x/4.57,z/4.57]));
      }
      strip(0,.292,0xdedbd2);strip(.292,1.73,0xbfbdb4);
    }
  });
}
export function x3Paving(ctx){
  const {k}=ctx;
  paving(k,x3Perimeter,0xc6c4bb);
  kerbs(k);
  approach(ctx);
  for(const [i,line] of [...pocketPaths,throughWalk].entries()){
    const wide=line===ringAlley?3.31:i<3?2.96:2.17;
    const y=.058+i*.0027;
    gradeRibbon(k,line,wide+.18,y,0x898b86);
    gradeRibbon(k,line,wide,y+.005,0xc4c0b7);
    gradeRibbon(k,line,.103,y+.009,0x99988e);
  }
  gradeRibbon(k,ninthWalk,.317,.104,0xcaa666);
  for(let z of [-.101,0,.101]){
    const trace=joinedEdges(ninthWalk,Math.max(.01,Math.abs(z)*2)).map(q=>z===0?q.p:z<0?q.left:q.right);
    gradeRibbon(k,trace,.03,.109,0xe3c48c);
  }
  for(const [i,e] of ninthExits.entries()){
    metroFront(ctx,e.f,8+i,e.width,e.depth,.522);
    const {f,depth,width}=e;
    for(let d=-1.31;d> -depth+.5;d-=1.83){
      k.beam(f(-width/2-.345,d),f(width/2+.345,d),4.934,.058,.087,steel);
    }
    const end=f(0,-depth-1.46);
    k.tube(end,end,.127,2.92,.092,slate);
    const l=f(-.73,-depth-1.46),u=f(.73,-depth-1.46);
    k.beam(l,u,2.72,.24,.65,inkColor);
    k.sign(f(.68,-depth-1.61),f(-.68,-depth-1.61),2.819,.431,8+i,0xffffff);
  }
}
const inkColor=0x242931;
