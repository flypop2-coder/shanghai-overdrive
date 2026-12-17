import {southJunctions} from './lujiazui-south-junctions.js';
import {serviceMouth,ringMouth,pudongMouth} from './century-junctions.js';
import {bankReturn} from './fucheng-junctions.js';
import {gardenApron} from './jinmao-junction.js';
import {huayuanApron} from './huayuan-junction.js';
import {dongtaiApron} from './dongtai-junction.js';
import {crossingSurface,refugeBeds} from './yincheng-junction.js';
import { indexCornerReturns, onCornerReturn } from './junction-return.js';
import core from '../tools/surveys/district-junction-index.json' with {type:'json'};
import observedJunctions from '../tools/surveys/district-junction-aprons.json' with { type: 'json' };
import officeApron from '../tools/surveys/magnolia-drive.json' with {type:'json'};
import {cruiseJunctions} from './changzhi-junctions.js';
import {hotelKerb,hotelPlanters,plinth} from './w-drive.js';

const hotelIslands=[plinth(1),...hotelPlanters];

export { observedJunctions };
let coreReturns;
const streamedReturns=new Map();
export function registerCornerPack(key,records){
  if(streamedReturns.has(key))return;
  streamedReturns.set(key,indexCornerReturns(records));
  if(streamedReturns.size>24)streamedReturns.delete(streamedReturns.keys().next().value);
}

export function onPavedReturn(x,z){
  coreReturns??=indexCornerReturns(core.roads);
  if(onCornerReturn(coreReturns,x,z))return true;
  for(let i=Math.floor((x-4)/core.size);i<=Math.floor((x+4)/core.size);i++)
    for(let j=Math.floor((z-4)/core.size);j<=Math.floor((z+4)/core.size);j++){
      const cells=streamedReturns.get(i+'_'+j);
      if(cells && onCornerReturn(cells,x,z))return true;
    }
  return false;
}

function insideRing(x, z, ring) {
  let inside = false;
  for (let j = ring.length - 1, i = 0; i < ring.length; j = i++) {
    const [ax, az] = ring[j],
      [bx, bz] = ring[i];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

// Normal lane boundaries open only on the surveyed at-grade turning apron.
// The rendered pavement, approach tapers and drivable area use the same rings.
export function onObservedJunction(x, z) {
  if(x>847&&x<876&&z>-1227&&z< -1212&&insideRing(x,z,serviceMouth))return true;
  if(x>778&&x<865&&z>-1299&&z< -1180&&insideRing(x,z,ringMouth.boundary))return true;
  if(x>1159&&x<1270&&z>-1176&&z< -1052&&insideRing(x,z,pudongMouth.boundary))return true;
  if(x> -560&&x< -12&&z> -3022&&z< -2570){
    if(x< -325&&x> -416&&z> -2760&&z< -2658&&insideRing(x,z,hotelKerb))
      return !hotelIslands.some(h=>insideRing(x,z,h));
    if(x> -260&&x< -195&&z> -2775&&z< -2740&&insideRing(x,z,officeApron[0]))return !insideRing(x,z,officeApron[1]);
    for(const j of cruiseJunctions)if(insideRing(x,z,j.boundary))return true;
  }
  if(bankReturn(x,z,insideRing))return true;
  if(x>70&&x<397&&z> -1166&&z< -916)
    for(const j of southJunctions)if(insideRing(x,z,j.boundary))return true;
  if(Math.abs(x-337)<38 && Math.abs(z+1176)<39 && insideRing(x,z,gardenApron))return true;
  if(Math.abs(x-581)<25 && Math.abs(z+1146)<28 && insideRing(x,z,huayuanApron))return true;
  if(Math.abs(x-631)<38 && Math.abs(z+978)<44 && insideRing(x,z,dongtaiApron))return true;
  if(Math.abs(x-573)<57 && Math.abs(z+1822)<57 && insideRing(x,z,crossingSurface))
    return !refugeBeds.some(ring=>insideRing(x,z,ring));
  return observedJunctions.some(
    ({ center, pavement, holes }) =>
      Math.abs(x - center[0]) < 90 &&
      Math.abs(z - center[1]) < 90 &&
      insideRing(x, z, pavement) &&
      !holes.some((h) => insideRing(x, z, h)),
  );
}

// Cast from the centre of an approach towards its right-hand kerb in the
// surveyed plane. Refuge cutouts can form the nearest kerb along that ray.
export function observedCurbDistance(x, z, dx, dz) {
  for (const { center, pavement, holes } of observedJunctions) {
    if (Math.abs(x - center[0]) > 90 || Math.abs(z - center[1]) > 90 || !insideRing(x, z, pavement))
      continue;
    let closest = Infinity;
    for (const ring of [pavement, ...holes]) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, az] = ring[j],
          [bx, bz] = ring[i],
          ex = bx - ax,
          ez = bz - az;
        const det = dx * ez - dz * ex;
        if (Math.abs(det) < 1e-8) continue;
        const t = ((ax - x) * ez - (az - z) * ex) / det;
        const v = ((ax - x) * dz - (az - z) * dx) / det;
        if (t > 0 && v >= 0 && v < 1) closest = Math.min(closest, t);
      }
    }
    if (closest > 1 && closest < 38) return closest;
  }
}
