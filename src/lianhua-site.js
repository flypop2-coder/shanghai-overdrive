import {insideRing} from './acoustic-reflections.js';
import {mapAsset} from './course.js';

// Bounding box of OSM way 966406221, rounded outward in city metres.
export const lianhuaBounds=[-9855,9373,-9364,9697];
let request,outline;
export function lianhuaLayout(){
  return request??=fetch(mapAsset('assets/shanghai/sta-lianhua-campus.json')).then(async response=>{
    if(!response.ok)throw Error('无法读取上戏莲花路校区测绘资料');
    const data=await response.json();
    outline=data.boundary;
    return data;
  }).catch(error=>{request=undefined;throw error;});
}

export function inLianhuaCampus(x,z){
  const [left,top,right,bottom]=lianhuaBounds;
  return x>=left && x<=right && z>=top && z<=bottom && !!outline && insideRing(outline,x,z);
}

export async function loadLianhuaCampus(night,wanted,materials){
  const [layout,{createLianhuaCampus}]=await Promise.all([lianhuaLayout(),import('./lianhua-campus.js')]);
  if(!wanted())return null;
  const group=createLianhuaCampus(layout,night,materials);
  return {group,buildings:group.userData.walls,
    setNight(value){group.userData.setNight?.(value);},
    release(){group.userData.dispose?.();}};
}
