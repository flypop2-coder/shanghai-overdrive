import {Group} from 'three';
import {crosswalkBars,crossingWhite} from './road-paint.js';
import {Batch, WHITE, flat, linear, meshInto} from './city-geometry.js';
import {trimCrossingBeds} from './bund-junctions.js';
import {districtPaintBatches,districtStreetDetails} from './district-junctions.js';
import {districtStreetSection} from './district-road-sections.js';
import {bridgeheadHeight,bridgeheadLayout} from './suzhou-bridgehead.js';
import {walkSurface} from './walk-surfaces.js';

export function addSuzhouJunctions(parent,mats,footprint){
  const g=new Group(), asphalt=new Batch(),island=new Batch(),lawn=new Batch(),solid=new Batch(),details=districtPaintBatches();
  g.name='外白渡桥两端与南苏州路路口';
  const {axes,vertices,triangles}=bridgeheadLayout;
  const bankPoint=p=>[p[0],bridgeheadHeight(...p),p[1]];
  const points=vertices.map(bankPoint);
  for(let i=0;i<triangles.length;i+=3){
    // GEOS triangles use counter-clockwise winding on the (east,south) map.
    const a=points[triangles[i]],b=points[triangles[i+1]],c=points[triangles[i+2]];
    if ((b[0]-a[0])*(c[2]-a[2])>(b[2]-a[2])*(c[0]-a[0])) asphalt.tri(a,c,b,WHITE);
    else asphalt.tri(a,b,c,WHITE);
  }
  for(const [way,path] of Object.entries(axes)){
    const width=districtStreetSection(+way)?.width;
    if(width)districtStreetDetails(solid,asphalt,details,+way,path,width,0,(x,z)=>footprint?.hasCrossing(x,z));
  }
  const [[x,z],[xx,zz]]=bridgeheadLayout.westCross;
  crosswalkBars(details.paint,x,z,xx,zz,4.4,.023,linear(crossingWhite));
  const granite=new Batch();
  flat(granite,bridgeheadLayout.plaza,.08,linear(0xb2ada2));
  for(let i=0;i<granite.p.length;i+=3)
    granite.p[i+1]+=bridgeheadHeight(granite.p[i],granite.p[i+2]);
  walkSurface(meshInto(g,granite,mats.solid),'paving');
  // Make paint, signal masts and kerbs share the local grade, too.
  for (const batch of [details.paint,details.lenses,solid])
    for(let i=0;i<batch.p.length;i+=3)batch.p[i+1]+=bridgeheadHeight(batch.p[i],batch.p[i+2]);
  const kerb=linear(0xaaa59c),soil=linear(0x556048),ring=bridgeheadLayout.island;
  const cx=ring.reduce((s,p)=>s+p[0]/ring.length,0),cz=ring.reduce((s,p)=>s+p[1]/ring.length,0);
  const edge=(p,f,h)=>{const x=cx+(p[0]-cx)*f,z=cz+(p[1]-cz)*f;return [x,bridgeheadHeight(x,z)+h,z];};
  for(let i=0;i<ring.length;i++) {
    const a=ring[i],b=ring[(i+1)%ring.length];
    island.quad(edge(a,1,0),edge(b,1,0),edge(b,1,.13),edge(a,1,.13),kerb);
    island.quad(edge(a,1,.13),edge(b,1,.13),edge(b,.94,.13),edge(a,.94,.13),kerb);
    lawn.tri(edge([cx,cz],1,.16),edge(a,.94,.13),edge(b,.94,.13),soil);
  }
  const bed=meshInto(g,trimCrossingBeds(asphalt,footprint?.pavement),mats.road);
  if(bed){bed.name='桥头车行道';walkSurface(bed,'asphalt');}
  meshInto(g,trimCrossingBeds(details.paint,footprint?.pavement),mats.districtPaint??mats.solid);
  meshInto(g,details.lenses,mats.districtSignals??mats.solid);
  meshInto(g,solid,mats.solid);
  walkSurface(meshInto(g,island,mats.solid),'paving');
  walkSurface(meshInto(g,lawn,mats.medianGrass??mats.solid),'grass');
  g.children.forEach(m=>{m.receiveShadow=true;});
  parent.add(g);
}
