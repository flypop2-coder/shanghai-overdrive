import {IcosahedronGeometry} from 'three';
import {changzhiLights} from './changzhi-indicators.js';
import {gateGarden,stationTrees} from './cruise-station-garden.js';
import {cruiseBlock,worksTitles} from './cruise-block.js';
import {hotelGarden,hotelTrees} from './w-garden.js';
import {shopApron,apronTrees} from './magnolia-apron.js';
import {northSquare,squareTrees,squareCycles} from './magnolia-square.js';
import {deliveryBikes,deliveryPanel,deliverySign} from './magnolia-delivery.js';
import {sharedBicycles} from './shared-bicycles.js';
import {twinPlaza,lionTrees,parkedCycles} from './changzhi-plaza.js';
import {installDayGrassVariation} from './grass-material.js';
import {changzhiPlatform,busCaptions} from './changzhi-platform.js';
import {cruiseIslands,xinjianTrees} from './changzhi-islands.js';
import crowns from '../tools/surveys/changzhi-crowns.json' with {type:'json'};
import {cruisePaving} from './changzhi-sidewalk.js';
import {publicRoom} from './culture-finishes.js';
import {planting,plantPatches} from './river-planting.js';
import {twinLion,lionGlass} from './twin-lion.js';
import {lion} from './changzhi-site.js';
import {lester} from './lester-site.js';
import {lesterInstitute} from './lester-institute.js';
import {lesterFinish} from './lester-finish.js';
import {lesterGarden,lesterTrees} from './lester-garden.js';
import {lesterLight} from './lester-light.js';
import {officeForecourt,forecourtTrees,forecourtCycles} from './magnolia-forecourt.js';

const planted=[...lionTrees,...xinjianTrees,...lesterTrees,...forecourtTrees,...apronTrees,...squareTrees,...hotelTrees,...stationTrees];
export const changzhiTrees=planted.concat(crowns.filter(([x,z])=>{
  const [s,v]=lion.local(x,z);
  if(s> -139&&s<12&&v> -13&&v<15)return false;
  const [u,d]=lester.local(x,z);
  if(Math.abs(u)<43&&d<60-.63*Math.abs(u)&&d> -18)return false;
  return planted.every(([a,b])=>Math.hypot(a-x,b-z)>4.42);
}));
export const changzhiCaptions=['I B G    双 狮 汇','双狮汇  ·  西塔','双狮汇  ·  东塔',
  '东长治路','East Changzhi Rd.','旅顺路','Lüshun Rd.','商丘路','Shangqiu Rd.','新建路','Xinjian Rd.',...busCaptions,
  '潮汐车道  看灯通行',deliveryPanel,...worksTitles];
export function changzhiFrontage(k,night){
  const r=publicRoom(k,{...lionGlass,entrances:[...lionGlass.entrances,
    [...lester(0,12),10],[...lester(-21,16),6],[...lester(21,16),6],
    [...lester(-15,45),8],[...lester(14,46),8]]});
  const walls=[],plants=planting(1323407614),ls=lesterFinish(k);
  const ctx={k,r,plants,walls,ls};
  twinLion(ctx);lesterInstitute(ctx);
  const towerCount=k.beamCount;
  cruisePaving(k);cruiseIslands(ctx);changzhiPlatform(ctx);
  twinPlaza(ctx);officeForecourt(ctx);shopApron(ctx);northSquare(ctx);hotelGarden(ctx);
  gateGarden(ctx);
  deliverySign(ctx,changzhiCaptions.indexOf(deliveryPanel));
  cruiseBlock(ctx,changzhiCaptions.length-worksTitles.length,changzhiTrees);
  const signals=changzhiLights(ctx);
  const garden=planting(1317964106);
  lesterGarden({...ctx,plants:garden});
  const installSculpture=lesterLight(ctx);
  const model=r.install(k.finish(night,false),night,lion(-53,-5),19);
  signals(model);ls.apply(model);installSculpture(model);
  model.buildings=walls;
  const bicycles=sharedBicycles(model,parkedCycles);
  const cycles=sharedBicycles(model,forecourtCycles);
  const northCycles=sharedBicycles(model,squareCycles.filter(r=>!r[5]));
  const delivery=deliveryBikes(model,squareCycles.filter(r=>r[5]));
  const grass=installDayGrassVariation(model.group.getObjectByName('沿江花境').material,night,'strip');
  const change=model.setNight,leaves=plants.install(model),beds=garden.install(model,'雷士德花园 · ');
  model.setNight=value=>{change(value);leaves(value);beds(value);grass(value);};
  const trim=model.group.getObjectByName('门窗、挑檐、灯柱与沿街小品');
  const patch=(name,distance,size)=>plantPatches(model.group.getObjectByName(name),distance,size);
  const patches=[patch('绿篱与叶簇',239),patch('花簇',99),patch('雷士德花园 · 花簇',107,21)];
  const leaf=model.group.getObjectByName('雷士德花园 · 绿篱与叶簇');
  const full=leaf.geometry;
  const distant=new IcosahedronGeometry(1,0);
  const release=model.release;
  model.release=()=>{
    (leaf.geometry===full?distant:full).dispose();
    release();
  };
  const count=trim.count;trim.computeBoundingSphere();
  model.update=({x,y=0,z})=>{
    const d=Math.hypot(Math.max(0,-527-x,x-17),Math.max(0,-3074-z,z+2562),Math.max(0,y-21));
    bicycles.visible=d<181&&Math.hypot(x+373,z+2858)<228;
    cycles.visible=d<181&&Math.hypot(x+178,z+2741)<178;
    northCycles.visible=Math.hypot(x+237,z+2888,y)<145;
    delivery.visible=Math.hypot(x+201,z+2899,y)<106;
    trim.count=d>558?towerCount:count;
    for(const adjust of patches)adjust(x,y,z);
    const view=Math.hypot(x+270,z+2935,y-1);
    leaf.visible=view<329;
    leaf.geometry=view<121?full:distant;
  };
  model.setNight(night);
  return model;
}
