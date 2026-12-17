import {pearlMarkings} from './pearl-markings.js';
import {linear} from './city-geometry.js';
import {detailKit,frame,len,pt} from './pujiang-detail.js';
import {planting} from './river-planting.js';
import {pearlIsland} from './pearl-island.js';
import {surveyPierFrames} from './survey-bridge-piers.js';
import {exposedRail} from './survey-stair-joints.js';
import {circlePoint,pearlCenter,pearlRadius,pearlWidth,pearlY as y,pearlWay} from './pearl-site.js';

const half=pearlWidth/2,ash=0xa0a09a,steel=0x747d7d;
const tau=Math.PI*2,steps=216;
const stone=linear(0xddd4bd);
const edge=linear(0x999584);
const seam=linear(0x796f5e);
const column=0xa49e95;

function reduceRailing(a,b,side,k,floral,offset){
  const f=frame(a,b),L=f.lengthM;
  if(L<.006)return;
  const n=Math.ceil(L/1.61);
  const end=(s,d)=>f(s,-side*d);
  // Flat-bottomed channel under the handrail, steel uprights and cable infill.
  k.face(k.walls,a,b,y-.15,1.47,steel);
  k.beam(a,b,y+.02,.125,.135,steel);
  k.beam(a,b,y+1.142,.151,.065,0xb5aca0);
  for(const h of [.39,.69,.988])k.beam(a,b,y+h,.033,.037,0x90938d);
  for(let j=0;j<n;j++){
    const s=j*L/n;
    k.beam(end(s-.032,-.01),end(s+.032,-.01),y,.124,1.155,steel);
  }
  k.beam(end(0,.216),end(L,.216),y+.476,.36,.258,0x5c5d4f);
  k.beam(end(0,.249),end(L,.249),y+.74,.44,.047,0x77796e);
  k.face(k.lights,end(0,.41),end(L,.41),y+.492,.032,0xffc884);
  const count=Math.max(1,Math.round(L/.303));
  const palette=[0xf7989d,0xe5547e,0xd9285e,0xffceca,0xf19aa3];
  const flower=Math.floor(offset/7)%6!==0;
  for(let j=0;j<count;j++){
    const s=(j+.5)*L/count;
    const p=end(s,.247+floral.rand()*.097);
    const h=.8+.145*floral.rand();
    floral.leaf(p,y+h-.1,.327,.22+floral.rand()*.15,j%2?0x39733c:0x57813e,.263);
    if(j%3===0)floral.leaf(end(s,.425),y+.696,.19,.359,0x436629);
    if(!flower)continue;
    for(let i=0;i<3;i++){
      const q=end(s+(i-1)*.112,.055+i*.14);
      const col=palette[(Math.floor(offset/4)+j%2+i)%palette.length];
      floral.bloom(q,y+h+.082+floral.rand()*.104,.09+.043*floral.rand(),col);
    }
  }
}

function openingsForRing(streets,openings){
  const result=[...openings];
  // Use the actual skew of the branching walkway. A top landing can be
  // shorter than the radial distance to the new smoothed outside rim.
  for(const [,line,width,,id] of streets.lines){
    if(![63127625,104439072,104439075,104441053,104441056,166125933,166125934,166125936].includes(id))continue;
    const f=frame(line[0],line[1]),w=id===104439072?4.36:width*.5+.25;
    const ring=[f(-.05,-w),f(9,-w),f(9,w),f(-.05,w)];
    result.push({ring,y,x0:Math.min(...ring.map(p=>p[0])),x1:Math.max(...ring.map(p=>p[0])),
      z0:Math.min(...ring.map(p=>p[1])),z1:Math.max(...ring.map(p=>p[1]))});
  }
  return result;
}

function ring(k,floral,streets,openings){
  const perimeter=tau*pearlRadius;
  const cuts=openingsForRing(streets,openings);
  const row=(i,u,h=y)=>pt(circlePoint(tau*i/steps,u),h);
  for(let i=0;i<steps;i++){
    const s=i*perimeter/steps,t=(i+1)*perimeter/steps;
    for(const [l,r,col] of [[-half,-half+.52,edge],[-half+.52,-half+.6,seam],[-half+.6,half-.6,stone],[half-.6,half-.52,seam],[half-.52,half,edge]]){
      k.deck.quad(row(i,l),row(i,r),row(i+1,r),row(i+1,l),col,
        [[s/4.8,l/4.8],[s/4.8,r/4.8],[t/4.8,r/4.8],[t/4.8,l/4.8]]);
    }
    for(const side of [-1,1]){
      const at=(j,r)=>circlePoint(tau*j/steps,side*r);
      const a=at(i,half),b=at(i+1,half);
      k.face(k.solid,a,b,y-.72,.73,0xb4b1a6);
      k.face(k.lights,at(i,half+.012),at(i+1,half+.012),y-.34,.083,0xffe0a6);
      k.solid.quad(pt(a,y-.71),pt(b,y-.71),pt(at(i+1,2.9),y-1.31),pt(at(i,2.9),y-1.31),linear(ash));
      for(const [p,q] of exposedRail(a,b,y,cuts))reduceRailing(p,q,side,k,floral,s);
    }
    k.solid.quad(row(i,-2.9,y-1.31),row(i,2.9,y-1.31),row(i+1,2.9,y-1.31),row(i+1,-2.9,y-1.31),linear(0x787a74));
    for(const r of [-2.35,-1.1,1.1,2.35])k.beam(circlePoint(tau*i/steps,r),circlePoint(tau*(i+1)/steps,r),y-1.41,.16,.11,0x5e635f);
    if(i%9===0)k.beam(circlePoint(tau*i/steps,-2.87),circlePoint(tau*i/steps,2.87),y-1.44,.085,.16,0x686d6a);
  }
  // Keep the lane-clearance offsets from the pier survey. The wider caps
  // and bearings only begin above the design clearance envelope.
  const line=streets.lines.find(l=>l[4]===pearlWay)[1],stations=[0];
  for(let j=1;j<line.length;j++)stations.push(stations.at(-1)+len(line[j-1],line[j]));
  for(const pier of surveyPierFrames(pearlWay,line,stations,()=>y)){
    const p=[pier.x,pier.z];
    const axis=frame(pearlCenter,p),d=axis.lengthM;
    k.tube(p,p,-.44,6.23,.394,column,k.solid,14);
    k.tube(p,p,5.95,6.42,.455,0x9d9d94,k.solid,14);
    k.tube(p,p,6.42,7.5,.553,column,k.solid,14);
    const a=axis(d-1.42),b=axis(d+1.42);
    k.beam(a,b,7.36,1.06,.29,0x8a8b85);
    for(const q of [a,b]){
      k.tube(p,q,6.24,7.42,.19,0x90928b);
      k.box(q,7.63,.49,.56,.14,0x4d5151);
    }
  }
}

export function createPearlRing(streets,openings,night){
  if(!streets.lines.some(r=>r[4]===pearlWay))return;
  const k=detailKit(),floral=planting();
  ring(k,floral,streets,openings);
  pearlMarkings(k);
  pearlIsland(k,floral);
  const model=k.finish(night,false);
  const flowers=floral.install(model),set=model.setNight;
  model.group.name='陆家嘴 · 明珠环';
  model.setNight=value=>{
    set(value);flowers(value);
    for(const obj of model.group.children){
      if(obj.name==='沿江花境')obj.material.emissive.setHex(value?0x512f24:0);
      if(obj.name==='花岗岩广场与步道')obj.material.emissive.setHex(value?0x544938:0);
    }
  };
  model.setNight(night);
  return model;
}
