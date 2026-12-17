import {planting} from './river-planting.js';
import {installDayGrassVariation} from './grass-material.js';
import {waterfrontPlatforms} from './fucheng-site.js';
import {bridgeKit} from './dongchang-deck.js';
import {dongchangBridge} from './dongchang-bridge.js';
import {fuduPark} from './fudu-park.js';
import {landing} from './dongchang-landing.js';
import {dockBuildings} from './dongchang-station.js';
import {fuduHouses} from './fudu-houses.js';
import {riverWindows} from './dongchang-windows.js';
import {mooredLaunches} from './dongchang-marina.js';
import {fuchengStreetscape} from './fucheng-streetscape.js';

export const bankCaptions=['富城路','Fucheng Rd.','拾步街','Shibu St.','东昌路','Dongchang Rd.',
  ...waterfrontPlatforms.flatMap(e=>[e.name,e.services]),'东昌路渡口　东金线','东昌路渡口　东复线',
  '上海轮渡','东昌路游艇码头','东金线　金陵东路','东复线　复兴东路',
  '银城中路','Yincheng Rd. (M)','浦明路','Puming Rd.','浦之星','STAR OF PU'];

export function fuchengFrontage(k,night){
  const bridge=bridgeKit(k),plants=planting(1167918418),walls=[];
  const ctx={k,plants,bridge,walls};
  dockBuildings(ctx);
  fuduHouses(ctx);
  dongchangBridge(ctx);
  fuduPark(ctx);
  landing(ctx);
  const important=k.beamCount;
  fuchengStreetscape(ctx);
  const model=k.finish(night,false);
  mooredLaunches(k,model);
  riverWindows(model);
  model.buildings=walls;
  model.group.name='陆家嘴 · 富城路、东昌栈桥和东昌路渡口';
  bridge.install(model);
  const change=model.setNight,green=plants.install(model);
  const grass=installDayGrassVariation(model.group.getObjectByName('沿江花境').material,night,'lawn');
  model.setNight=v=>{change(v);green(v);grass(v);};
  const shrubs=model.group.getObjectByName('绿篱与叶簇');
  const flowers=model.group.getObjectByName('花簇');
  const trim=model.group.getObjectByName('门窗、挑檐、灯柱与沿街小品');
  const count=trim.count;
  trim.computeBoundingSphere();
  model.update=({x,y=0,z})=>{
    const d=Math.min(Math.hypot(Math.max(0,-287-x,x-413),Math.max(0,-1435-z,z+551),
      Math.max(0,y-9),Math.max(0,Math.abs(x-z-1064)-128)*.67),
      Math.hypot(Math.max(0,335-x,x-706),Math.max(0,-925-z,z+647),Math.max(0,y-9)));
    trim.count=d>613?important:count;
    shrubs.visible=d<505;
    flowers.visible=d<292;
  };
  model.setNight(night);
  return model;
}
