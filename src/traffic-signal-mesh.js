import {nearCruiseJunction} from './changzhi-junctions.js';
import {nearRingSignal} from './century-junctions.js';
import {nearBankJunction} from './fucheng-junctions.js';
import {nearSouthJunction,southRepeater} from './lujiazui-south-junctions.js';
import {Group,MeshLambertMaterial,DoubleSide} from 'three';
import survey from './traffic-stop-survey.json' with {type:'json'};
import {Batch,linear,meshInto} from './city-geometry.js';
import {laneWhite,roadPaintMaterial} from './road-paint.js';
import {createSignalMaterial} from './district-junctions.js';
import {waterfrontProgram} from './traffic-signal-sites.js';
import {bundFootprint} from './bund-road-survey.js';
import {northBundStreetOwnsLight} from './north-bund-road.js';
import {signalStops} from './traffic-signal-stops.js';
import {prepareRouteStopPaint,drawNativeStop,drawRouteStop} from './route-stop-paint.js';

const cellSize=220,key=(x,z)=>x+','+z;
const cells=new Map();
for(const head of survey.heads){
  const cell=key(Math.floor(head[0]/cellSize),Math.floor(head[1]/cellSize));
  if(!cells.has(cell))cells.set(cell,[]);
  cells.get(cell).push(head);
}
const steel=linear(0x787974),shell=linear(0x282c2c),stopPaint=linear(laneWhite);
const limitedAccess=new Set(['highway','elevated','tunnel','circuit','runway']);
function surfaceStreet(road,s){
  const span=road.data.bridgeSurvey?.mainBridge??road.data.trussDeck?.span;
  return s>=0 && s<=road.length && !limitedAccess.has(road.section(s)[1]) && !road.elevatedRun(s) &&
    !(span && span[0]<=s && s<=span[1]) && !road.data.underpasses?.some(p=>p.start<=s && s<=p.end);
}

// Near-side masts belong to the individual OSM street meshes. A route can
// use a smoothed or divided carriageway a few lanes away from that source
// way. Place its far-side indication over the actual incoming lane, where a
// driver waiting at the bar can still see it over the windscreen.
export function farSideSignal(road,mark,marks){
  const {s,sign}=mark;
  if(mark.nearSide || mark.points || !surfaceStreet(road,s))return null;
  if(mark.way && road.id==='bund-lujiazui')return southRepeater(mark);
  const cross=road.carriageway(s);
  const edges=road.roadEdges(s),width=edges[1]-edges[0];
  let crossing=Infinity;
  for(const m of marks){
    const d=(m.s-s)*sign;
    if(m.sign===-sign && m.phase===mark.phase && m.plan===mark.plan && d>8 && d<51)
      crossing=Math.min(crossing,d);
  }
  const ahead=Number.isFinite(crossing)?crossing:Math.max(14,Math.min(26,width+4));
  const far=s+sign*ahead;
  if(!surfaceStreet(road,far))return null;
  const near=road.at(s-sign*19),line=road.at(s-sign*2);
  const len=Math.hypot(line.x-near.x,line.z-near.z);
  if(len<1)return null;
  const dx=(line.x-near.x)/len,dz=(line.z-near.z)/len;
  const reverse=sign<0,divided=reverse && !cross?.opposing;
  const count=(divided?road.parallelSection(s)?.opposing:reverse?cross?.opposing:cross?.forward)??1;
  const lane=road.trafficLane(s,reverse,Math.floor(Math.max(0,count-1)/2))??(edges[0]+edges[1])*.5;
  const start=road.at(s,lane);
  const farCross=road.carriageway(far),bank=reverse && !farCross?.opposing && road.parallelSection(far);
  const curb=bank?[bank.left,bank.right]:road.roadEdges(far);
  let mast=road.at(far,sign>0?curb[1]+.85:curb[0]-.85);
  let x=start.x+dx*ahead,z=start.z+dz*ahead;
  // At a turning approach the opposite kerb of the crossing may be closer
  // to the facing head. Keep the column on a kerb, including on curved arms.
  let reach=Math.hypot(mast.x-x,mast.z-z);
  if(reach>13){
    const other=road.at(far,sign>0?curb[0]-.85:curb[1]+.85);
    const distance=Math.hypot(other.x-x,other.z-z);
    if(distance<reach){mast=other;reach=distance;}
  }
  if(reach>14){
    x=mast.x+(x-mast.x)*14/reach;
    z=mast.z+(z-mast.z)*14/reach;
  }
  return {x,z,dx,dz,mast,count,phase:mark.phase,plan:mark.plan};
}

function routeSignalCells(network,footprint){
  const grouped=new Map(),heads=[];
  for(const road of network?.roads?.values()??[]){
    const marks=signalStops(road);
    for(const mark of marks){
      const p=road.at(mark.s);
      if(footprint?.hasCrossing(p.x,p.z) || northBundStreetOwnsLight(p.x,p.z))continue;
      const h=farSideSignal(road,mark,marks);
      if(!h || heads.some(v=>Math.hypot(v.x-h.x,v.z-h.z)<4 &&
        Math.abs(v.mast.y-h.mast.y)<2 && v.dx*h.dx+v.dz*h.dz>.91))continue;
      heads.push(h);
      const id=key(Math.floor(h.x/cellSize),Math.floor(h.z/cellSize));
      if(!grouped.has(id))grouped.set(id,[]);
      grouped.get(id).push(h);
    }
  }
  return grouped;
}

function addFarSideSignal(solid,led,h){
  const {x,z,dx,dz,mast,phase,plan}=h;
  const frame=(ox,oz,vx,vz)=>(u,y,d)=>[ox-vz*u+vx*d,mast.y+y,oz+vx*u+vz*d];
  block(solid,frame(mast.x,mast.z,dx,dz),0,0,0,.18,6.08,.18,steel);
  const length=Math.hypot(x-mast.x,z-mast.z);
  if(length>.035){
    const arm=frame((mast.x+x)*.5,(mast.z+z)*.5,(x-mast.x)/length,(z-mast.z)/length);
    block(solid,arm,0,5.87,0,.14,.16,length+.12,steel);
  }
  // A 400 mm lens and dark backing retain colour in the distant raster;
  // the opaque back hides the indications from vehicles approaching behind.
  // A second indication on long multi-lane arms remains visible around a
  // queue of buses; the same mast and phase serve neighbouring motor lanes.
  const centres=h.count>=3 && length>=4.7 ? [0,Math.min(.72,3.5/length)] : [0];
  for(const t of centres){
    const head=frame(x+(mast.x-x)*t,z+(mast.z-z)*t,dx,dz);
    block(solid,head,0,4.58,0,.55,1.37,.30,shell);
    for(let lamp=0;lamp<3;lamp++){
      const level=5.69-lamp*.43,state=[lamp,phase,plan];
      for(let i=0;i<14;i++){
        const a=i*Math.PI/7,b=(i+1)*Math.PI/7;
        led.tri(head(0,level,-.157),head(.20*Math.cos(a),level+.20*Math.sin(a),-.157),
          head(.20*Math.cos(b),level+.20*Math.sin(b),-.157),state);
      }
    }
  }
}

function block(batch,at,x,y,z,w,h,d,color){
  const a=at(x-w/2,y,z-d/2),b=at(x+w/2,y,z-d/2),c=at(x+w/2,y,z+d/2),e=at(x-w/2,y,z+d/2);
  const A=at(x-w/2,y+h,z-d/2),B=at(x+w/2,y+h,z-d/2),C=at(x+w/2,y+h,z+d/2),E=at(x-w/2,y+h,z+d/2);
  batch.quad(a,b,B,A,color);batch.quad(b,c,C,B,color);batch.quad(c,e,E,C,color);batch.quad(e,a,A,E,color);batch.quad(A,B,C,E,color);
}
export function createSignalStream(parent,network){
  const root=new Group();root.name='街道信号 · 地图补测进口';parent.add(root);
  const material=new MeshLambertMaterial({vertexColors:true,side:DoubleSide}),lenses=createSignalMaterial(),paintMaterial=roadPaintMaterial();
  const footprint=bundFootprint(network),loaded=new Map();
  const repeaters=routeSignalCells(network,footprint);
  const bars=new Map();
  for(const bar of prepareRouteStopPaint(network)){
    const k=key(Math.floor(bar.x/cellSize),Math.floor(bar.z/cellSize));
    if(!bars.has(k))bars.set(k,[]);
    bars.get(k).push(bar);
  }
  let last='';
  function make(rows,farHeads,stopBars){
    const group=new Group(),solid=new Batch(),led=new Batch(),paint=new Batch();
    for(const [x,z,dx,dz,width,phase,scramble] of rows){
      if(nearRingSignal(x,z))continue;
      if(footprint?.hasCrossing(x,z) || northBundStreetOwnsLight(x,z) || nearSouthJunction(x,z) || nearBankJunction(x,z,0) || nearCruiseJunction(x,z))continue;
      const hit=network.local?.nearest(x,z,{radius:4});
      let height=.06,right=width/2,paintFrom=.14,paintTo=right-.25;
      if(hit){
        const p=hit.road.at(hit.s);
        if(Math.abs(p.tx*dx+p.tz*dz)>.91 && Math.abs(p.y)<2.6){
          height=p.y+.035;
          const sign=Math.sign(p.tx*dx+p.tz*dz),edges=hit.road.roadEdges(hit.s);
          const offset=(x-p.x)*-dz+(z-p.z)*dx;
          const cross=hit.road.carriageway(hit.s);
          const left=(sign>0?edges[0]:-edges[1])-offset;
          right=(sign>0?edges[1]:-edges[0])-offset;
          const inner=left+(sign>0?cross.leftMargin:cross.rightMargin);
          paintTo=right-(sign>0?cross.rightMargin:cross.leftMargin)-.16;
          const lanes=sign>0?cross.forward:cross.opposing, opposing=sign>0?cross.opposing:cross.forward;
          paintFrom=inner+(paintTo-inner)*opposing/Math.max(1,lanes+opposing)+.12;
        }
      }
      const at=(u,y,s)=>[x-dz*u+dx*s,height+y,z+dx*u+dz*s];
      if(paintTo-paintFrom>.6){
        drawNativeStop(paint,at,paintFrom,paintTo,1,.018,.17,stopPaint);
      }
      const mast=Math.max(.65,right)+.70,reach=width>10?Math.min(4.5,width*.25):.35;
      const top=width>10?5.7:4.3,face=mast-reach;
      block(solid,at,mast,0,.45,.13,top+.36,.13,steel);
      block(solid,at,mast-reach/2,top+.22,.45,reach+.12,.13,.13,steel);
      block(solid,at,face,top-.87,.45,.43,1.14,.26,shell);
      const program=waterfrontProgram(x,z,dx,dz);
      for(let i=0;i<3;i++){
        const y=top+.065-i*.342, lens=[i,program?.offset??phase,program?.plan??scramble??0];
        for(let k=0;k<10;k++){
          const a=k*Math.PI/5,b=(k+1)*Math.PI/5;
          led.tri(at(face,y,.307),at(face+.133*Math.cos(a),y+.133*Math.sin(a),.307),
            at(face+.133*Math.cos(b),y+.133*Math.sin(b),.307),lens);
        }
      }
    }
    for(const head of farHeads)addFarSideSignal(solid,led,head);
    for(const bar of stopBars)drawRouteStop(paint,bar,stopPaint);
    meshInto(group,solid,material);meshInto(group,led,lenses);meshInto(group,paint,paintMaterial);return group;
  }
  function remove(cell,g){g.removeFromParent();g.traverse(n=>n.geometry?.dispose());loaded.delete(cell);}
  return {update(p){
    const cx=Math.floor(p.x/cellSize),cz=Math.floor(p.z/cellSize),k=key(cx,cz);if(k===last)return;last=k;
    const wanted=new Set();
    for(let x=cx-2;x<=cx+2;x++)for(let z=cz-2;z<=cz+2;z++){
      const c=key(x,z);if(!cells.has(c) && !repeaters.has(c) && !bars.has(c))continue;wanted.add(c);
      if(!loaded.has(c)){const group=make(cells.get(c)??[],repeaters.get(c)??[],bars.get(c)??[]);loaded.set(c,group);root.add(group);}
    }
    for(const [c,g] of loaded)if(!wanted.has(c))remove(c,g);
  },dispose(){for(const [c,g] of loaded)remove(c,g);root.removeFromParent();material.dispose();lenses.dispose();paintMaterial.dispose();}};
}
