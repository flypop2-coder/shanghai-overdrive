// Elevations and cylinder radii match the two shells of shanghai-tower.glb.
// Intermediate pitches are reconstructed from the Gensler design report.
// [bottom, upper service band, internal radius, nominal number of bays]
export const atria=[
  [0,91,33.9,20],[91,172,31.9,18],[172,251,29.7,18],[251,327,27.7,17],
  [327,400,25.8,16],[400,471,24,16],[471,536,22.4,15],[536,583.4,20.6,11],
];
export const curtainEnd=.975,modules=140,braces=28;
export const exteriorBays=modules/curtainEnd;

import {Group,LOD} from 'three';
import {GameModelLoader} from './game-model-loader.js';
import {mapAsset} from './course.js';

// Parse the two resources concurrently. Both meshes are owned by the
// same reference-counted landmark, including when a race remains live.
export async function loadTowerAssembly(base,coarse=globalThis.matchMedia?.('(pointer: coarse)').matches){
  const file='assets/shanghai/tower-frame'+(coarse?'-mobile':'')+'.glb';
  const supplement=new GameModelLoader().loadAsync(mapAsset(file)).catch(error=>{
    console.warn('上海中心幕墙精细构件未载入，沿用基础双层幕墙',error.message);
  });
  const [gltf,frame]=await Promise.all([base,supplement]);
  if(frame)mountTowerAssembly(gltf.scene,frame.scene,coarse);
  return gltf;
}

export function mountTowerAssembly(root,assembly,coarse){
  let shell,glass,metal,trim;
  root.traverse(o=>{if(o.material?.userData.lujiazui?.role==='outer-glass')shell=o;});
  assembly.traverse(o=>{
    if(o.userData.part==='glazing')glass=o;
    if(o.userData.part==='trusses')metal=o;
    if(o.userData.part==='flashing')trim=o;
  });
  if(!shell||!glass||!metal||!trim)return;
  shell.geometry.dispose();
  shell.geometry=glass.geometry;
  glass.material.dispose();
  const detail=new LOD();
  detail.position.y=269;
  metal.position.y=-detail.position.y;
  detail.addLevel(metal,0);
  detail.addLevel(new Group(),coarse?415:660,.11);
  shell.add(detail,trim);
}
