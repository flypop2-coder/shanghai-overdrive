import { sampleBundShore } from './bund-shore.js';
import { huangpuBanks } from './huangpu-channel.js';
import { mapAsset } from './course.js';
import { mapTileJSON } from './map-tile-json.js';
import { createBankSampler } from './shore-index.js';

export const smallBankRange = 10, huangpuBankRange = 46;

let main, creek, pending, retryAt=0;
export function creekBankSampler(rows) {
  const paths=rows.map(coords=>{
    let x=0,z=0;
    const line=[];
    for(let i=0;i<coords.length;i+=2){
      x+=coords[i]; z+=coords[i+1];
      line.push([x/10,z/10]);
    }
    return ['creek',line];
  });
  return createBankSampler(paths,smallBankRange,64);
}

export function sampleWaterfrontBank(position) {
  // The old Bund survey also supplies measured widths at the confluence.
  // Only audio uses the shorter lookup radius; camera reflections use their own.
  main ??= createBankSampler(huangpuBanks.map(line=>['huangpu',line]),huangpuBankRange);
  if(!creek && !pending && performance.now()>=retryAt) {
    pending=fetch(mapAsset('assets/city-world/creek-shores.json.gz')).then(response=>{
      if(!response.ok) throw Error('河岸数据未载入');
      return mapTileJSON(response,true);
    }).then(rows=>{creek=creekBankSampler(rows);}).catch(()=>{retryAt=performance.now()+15000;})
      .finally(()=>{pending=null;});
  }
  const original=sampleBundShore(position);
  if(original?.river==='huangpu' && original.distance<huangpuBankRange) return original;
  const river=main(position);
  if(river) return river;
  if(original?.river==='suzhou' && original.distance<smallBankRange) return original;
  return creek?.(position) ?? null;
}
