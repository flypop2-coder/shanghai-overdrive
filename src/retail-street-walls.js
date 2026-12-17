import { ShapeUtils, Vector2 } from 'three';
import { Batch } from './city-geometry.js';
import { pavementFootprint,trimCrossingBeds } from './bund-junctions.js';
import records from '../tools/surveys/retail-street-walls.json' with {type:'json'};

// The architect's registered level-one plan puts equipment rooms in the
// north retail wing. Six service ways continue into them on the street map.
// Preserve the traced walls and their roof; render the outdoor approaches.
// Level-one drawing: https://www.archiposition.com/items/20211021032302
// Three Nanjing Road department-store plinths similarly bound the kerb.
const byWay = new Map();
for (const {ways,footprint} of records) {
  const vectors = footprint.map(loop=>loop.map(([x,z])=>new Vector2(x,z)));
  const flat = footprint.flat();
  const masks=ShapeUtils.triangulateShape(vectors[0],vectors.slice(1)).map(face=>
    pavementFootprint(face.map(i=>[flat[i][0],0,flat[i][1]])));
  for (const way of ways) byWay.set(way,[...(byWay.get(way)??[]),...masks]);
}

export function outdoorAsphalt(surface,way) {
  const walls=byWay.get(way);
  if (!walls) return surface;
  function emit(batch) {
    trimCrossingBeds(batch,walls);
    for(let i=0;i<batch.p.length;i+=9) {
      const [a,b,c]=[i,i+3,i+6].map(j=>batch.p.slice(j,j+3));
      if (Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))<1e-7) continue;
      const j=i/3*2;
      surface.tri(a,b,c,batch.c.slice(i,i+3),batch.uv.slice(j,j+2),batch.uv.slice(j+2,j+4),batch.uv.slice(j+4,j+6));
    }
  }
  return {
    quad(...points) { const b=new Batch(); b.quad(...points); emit(b); },
    tri(...points) { const b=new Batch(); b.tri(...points); emit(b); },
  };
}
