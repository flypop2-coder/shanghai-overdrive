import { mapAsset } from './course.js';
import { mapTileJSON } from './map-tile-json.js';

const size = 1024;
const key = (x,z) => x+'_'+z;

// Both directions of the elevated road, the approach from the Bund, and the
// adjoining races share the exact same buildings and their courtyards.
export function corridorIndex({rows, suppressed}) {
  const ids = new Set(suppressed), tiles = new Map();
  for (const row of rows) {
    const [,ring,,,,id] = row;
    ids.add(id);
    const [x,z] = ring[0];
    const k = key(Math.floor(x/size),Math.floor(z/size));
    if (!tiles.has(k)) tiles.set(k,[]);
    tiles.get(k).push(row);
  }
  return {
    nativeRows(city,bounds) {
      // Route extracts predate the distinction between ways and relations.
      const [left,top,right,bottom]=bounds;
      const nativeIds=new Set(city.buildings.map(b=>Math.abs(b[5])));
      const kept = city.buildings.filter(b=>!ids.has(b[5]) && !ids.has(-b[5]));
      const tags = {...city.buildingTags};
      for (const [height,ring,base,style,holes,id,info] of rows) {
        const [x,z]=ring[0];
        const outside=x<left-800 || x>right+800 || z<top-800 || z>bottom+800;
        if (outside && !nativeIds.has(Math.abs(id))) continue;
        const material = {...(tags[id] ?? tags[Math.abs(id)]),...info,corridor:true};
        kept.push([height,base,ring,style,holes,id,0,material]);
        tags[id] = material;
      }
      return {...city,buildings:kept,buildingTags:tags};
    },
    tileRows(original,x,z) {
      const addition = tiles.get(key(x,z));
      const kept = original.filter(row=>!ids.has(row[5]));
      if (addition) for (const [h,ring,base,style,holes,id,tags] of addition)
        kept.push([h,ring,base,style,holes,id,{...tags,corridor:true}]);
      return kept;
    },
  };
}

let pending;
export function loadYananCorridor() {
  return pending ??= fetch(mapAsset('assets/shanghai/yanan/corridor.json.gz')).then(response=>{
    if (!response.ok) throw Error('延安高架沿线建筑未能载入');
    return mapTileJSON(response,true);
  }).then(corridorIndex).catch(error=>{pending=null; throw error;});
}
