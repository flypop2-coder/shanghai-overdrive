import { mapAsset } from './course.js';
import { mapTileJSON } from './map-tile-json.js';

export function buildingUseIndex(data) {
  const records = new Map(data.records), decoded = new Map();
  function decode(code) {
    if (!decoded.has(code))
      decoded.set(code,{use:data.types[code%8] ?? null,levels:Math.floor(code/8)});
    return decoded.get(code);
  }
  return {
    get(id) {
      if (typeof id === 'string' && /^[wr]/.test(id)) {
        const signed = Number(id.slice(1)) * (id[0] === 'r' ? -1 : 1);
        return decode(records.get(signed) ?? 0);
      }
      // Older race scenery contains unsigned area references.
      return decode(records.get(id) ?? (id>0 ? records.get(-id) : 0) ?? 0);
    },
    legacy(index) {
      const [id,code] = data.legacy[index] ?? [0,0];
      return {id,...decode(code)};
    },
  };
}

let pending;
export function loadBuildingUses() {
  return pending ??= fetch(mapAsset('assets/city-world/building-uses.json.gz')).then(response => {
    if (!response.ok) throw Error('上海建筑用途资料未能载入');
    return mapTileJSON(response,true);
  }).then(buildingUseIndex).catch(error=>{pending=null; throw error;});
}
