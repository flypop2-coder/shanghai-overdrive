import verges from './huaihai-west-verges.json' with {type:'json'};
import {Batch, flat, linear, meshInto} from './city-geometry.js';

export const westRoadTrees=verges.trees;
const soil=linear(0x393729), leaf=linear(0x526535), side=linear(0x3d512e);
export function addHuaihaiPlanting(group,cells,size,mats){
  const occupied=new Set(cells.map(([x,z])=>x+','+z)), batch=new Batch();
  function owns(x,z){return occupied.has(Math.floor(x/size)+','+Math.floor(z/size));}
  for(const ring of verges.beds){
    if(!owns(...ring[0]))continue;
    flat(batch,ring,.44,leaf);
    for(let i=0;i<ring.length;i++){
      const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];
      batch.quad([x,.44,z],[u,.44,v],[u,.13,v],[x,.13,z],side);
    }
  }
  for(const [x,z] of westRoadTrees){
    if(owns(x,z))flat(batch,[[x-.65,z-.65],[x+.65,z-.65],[x+.65,z+.65],[x-.65,z+.65]],.162,soil);
  }
  const mesh=meshInto(group,batch,mats.roadDetail);
  if(mesh){mesh.name='淮海西路 · 路侧树池与绿篱';mesh.receiveShadow=true;}
}
