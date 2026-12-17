import * as T from 'three';
import {trimCrossingBeds} from './bund-junctions.js';
import { Batch, meshInto, linear } from './city-geometry.js';
import { walkSurface } from './walk-surfaces.js';
import {drapeGroundTriangle,drapeKerbEdge} from './street-elevation.js';
import {approachWalkWay,addApproachWalk} from './bridge-approach-footways.js';

const granite = linear(0xb6b4ad);
function decode(raw,x,z) {
  const pts=[];
  for(let i=0;i<raw.length;i+=3) {
    const px=x*1024+raw[i]/20,pz=z*1024+raw[i+1]/20;
    pts.push([px,raw[i+2]/1000,pz]);
  }
  return pts;
}

function addGradedPolygons(batch,faces,polygons,x,z,tile,color) {
  for (const polygon of polygons) {
    const rings=polygon.map(r=>decode(r,x,z));
    const way=polygon.length===1 ? approachWalkWay(tile,polygon[0]) : null;
    if(way!=null){
      addApproachWalk(batch,faces,rings[0],way,granite);
      continue;
    }
    const verts=rings.flat();
    const contours=rings.map(r=>r.map(([x,,z])=>new T.Vector2(x,z)));
    for (const [i,j,k] of T.ShapeUtils.triangulateShape(contours[0],contours.slice(1)))
      drapeGroundTriangle(batch,verts[k],verts[j],verts[i],color);
  }
}

export function districtFootwayTile(group, cell, x, z, stone, kerb, cuts) {
  if (!cell) return;
  const [polygons, exposedEdges, flushPolygons = []] = cell, paving = new Batch(), faces = new Batch();
  const key=x+'_'+z, coating=new Batch();
  for (const [color, polygon] of flushPolygons)
    addGradedPolygons(coating,faces,[polygon],x,z,key,linear(color));
  addGradedPolygons(paving,faces,polygons,x,z,key);
  // Only true exposed boundaries have faces. The offline clip divides the
  // top for ramps and streaming without extruding walls across either seam.
  for (const edge of exposedEdges) {
    if(approachWalkWay(key,edge)!=null)continue;
    const points=decode(edge,x,z);
    for(let i=1;i<points.length;i++){
      const edge=drapeKerbEdge(points[i-1],points[i]);
      for(let j=1;j<edge.length;j++) {
        const a=edge[j-1],b=edge[j];
        faces.quad([a[0],-.44,a[2]],[b[0],-.44,b[2]],b,a,granite);
      }
    }
  }
  for (const [b,m,n] of [[paving,stone,'上海街区 · 连续人行道与过街坡道'],[faces,kerb,'上海街区 · 沿街路缘'],[coating,kerb,'上海街区 · 齐平彩色步行带']]) {
    const mesh=meshInto(group,trimCrossingBeds(b,cuts),m);
    if(mesh){ mesh.name=n; mesh.receiveShadow=true; walkSurface(mesh,'paving'); }
  }
}
