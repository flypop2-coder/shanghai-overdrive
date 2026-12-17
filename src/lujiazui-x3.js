import {publicRoom} from './culture-finishes.js';
import {planting} from './river-planting.js';
import {stationBoard} from './lujiazui-station.js';
import {x3Glass} from './x3-facades.js';
import {eastAsiaTower} from './east-asia-tower.js';
import {taipingTower} from './taiping-tower.js';
import {bricsTower,gardenAnnex} from './brics-tower.js';
import {x3Paving} from './x3-paving.js';
import {southPlatforms} from './x3-site.js';
import {ringFrontage} from './x3-ringside.js';
import {x3Planting} from './x3-gardens.js';
import {installDayGrassVariation} from './grass-material.js';
import {pocketFurniture,cutSteel,foliageEtching} from './x3-furniture.js';

export const x3Captions=['东亚银行','THE BANK OF EAST ASIA','东亚银行金融大厦',
  '中国太平','CHINA TAIPING','中国太平金融大厦','金砖大厦','ORIENTAL FINANCIAL CENTER',
  g=>stationBoard(g,'9A'),g=>stationBoard(g,'9B'),
  '花园石桥路','Huayuanshiqiao Rd.','陆家嘴环路','Lujiazui Ring Rd.','银城中路','Middle Yincheng Rd.',
  ...southPlatforms.flatMap(stop=>[stop.name,stop.routes]),'陆家嘴金融城','银城中路 488 号','中国电信','陆家嘴环路 325 号',
  cutSteel,foliageEtching];

export function x3Block(k,night){
  const r=publicRoom(k,x3Glass),plants=planting(446935274);
  const walls=[],ctx={k,r,walls,plants};
  eastAsiaTower(ctx);
  taipingTower(ctx);
  bricsTower(ctx);
  gardenAnnex(ctx);
  const towerCount=k.beamCount;
  x3Paving(ctx);
  ringFrontage(ctx);
  x3Planting(ctx);
  pocketFurniture(ctx);
  const model=r.install(k.finish(night,false),night,[159,-1136],18);
  model.group.name='陆家嘴 · 东亚银行、太平金融、金砖大厦';
  model.buildings=walls;
  const update=model.setNight,leaves=plants.install(model);
  const turf=installDayGrassVariation(model.group.getObjectByName('沿江花境').material,night,'strip');
  model.setNight=v=>{update(v);leaves(v);turf(v);};
  // Keep the skyline and every walk surface even across the river. Avoid
  // drawing tiny petals and the individual grate bars from that distance.
  const trims=model.group.getObjectByName('门窗、挑檐、灯柱与沿街小品');
  const petals=model.group.getObjectByName('花簇'),shrubs=model.group.getObjectByName('绿篱与叶簇');
  const all=trims.count;
  trims.computeBoundingSphere();
  model.update=({x,y=0,z})=>{
    const d=Math.hypot(Math.max(0,58-x,x-605),Math.max(0,-1183-z,z+918),Math.max(0,y-7));
    petals.visible=d<260;
    shrubs.visible=d<550;
    trims.count=d<765?all:towerCount;
  };
  model.setNight(night);
  return model;
}
