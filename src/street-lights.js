import {boxRoute} from './box-route.js';
import bridgeHeads from './huangpu-bridge-lamps.json' with {type:'json'};
import { MathUtils, PointLight } from 'three';
import { districtLampStream, registeredDistrictLamps } from './district-street-lamps.js';
import { streetLampHalos } from './street-lamp-halos.js';
import { streetIlluminance } from './street-illuminance.js';

// One head occupies one city cell regardless of the race course that first
// supplied it. A fixed pool keeps mobile shaders independent of the city's size.
export function streetLighting(scene, night = true, network, inventory) {
  const survey=registeredDistrictLamps(inventory,network);
  const range = 34, cell = 36;
  const buckets = new Map();
  const lights = Array.from({length:4}, () => {
    const light = new PointLight(0xffffff, 0, range);
    light.visible = night;
    scene.add(light);
    return light;
  });
  const heads=streetLampHalos(scene,'道路常亮灯头',night);
  const candidates = [];
  let coveredCount = 0, field, district, lastPosition;
  const irradiance=()=>field??=streetIlluminance(survey);
  const rig={
    hasSurveyTunnels:false,
    // A null station marks a shared city light; route-specific tunnel and flyover
    // heads also retain their station gate where adjacent roads occupy the same tile.
    add(station, x, y, z, color, intensity, covered = false, footprint) {
      const key = Math.floor(x/cell)+','+Math.floor(z/cell);
      let bucket = buckets.get(key);
      if (!bucket) buckets.set(key, bucket = new Set());
      const lamp = {station,x,y,z,color,intensity,covered,footprint,distance:0};
      const forget=footprint && irradiance().add(x,z,footprint);
      const removeHalo=!covered && !footprint?.inInventory && !footprint?.openCut && heads.add(x,y-.04,z,color);
      bucket.add(lamp);
      if (covered) coveredCount++;
      return () => {
        if (!bucket.delete(lamp)) return;
        forget?.();
        if (removeHalo) removeHalo();
        if (covered) coveredCount--;
        if (!bucket.size) buckets.delete(key);
      };
    },
    setNight(value) {
      night = value;
      district?.setNight(value);
      heads.root.visible=value;
      if (lastPosition) field?.update(lastPosition,night);
      for (const light of lights) {
        light.visible = value;
        light.intensity = 0;
      }
    },
    update(station, position) {
      lastPosition=position;
      heads.flush();
      district?.update(position);
      field?.update(position,night);
      if (!night && !coveredCount && !lights[0].visible) return;
      candidates.length = 0;
      const ix = Math.floor(position.x/cell), iz = Math.floor(position.z/cell);
      for (let x=ix-1; x<=ix+1; x++) for (let z=iz-1; z<=iz+1; z++) {
        const bucket = buckets.get(x+','+z);
        if (!bucket) continue;
        for (const lamp of bucket) {
          if (!night && !lamp.covered) continue;
          if (lamp.footprint && !!lamp.footprint.subgrade !== (position.y<-.7)) continue;
          if (lamp.footprint && Math.abs(position.y-lamp.footprint.surfaceY)>3.8) continue;
          if (lamp.station!=null && Math.abs(lamp.station-station)>range+8+cell) continue;
          const dx=lamp.x-position.x, dy=lamp.y-position.y, dz=lamp.z-position.z;
          lamp.distance = dx*dx+dy*dy+dz*dz;
          if (lamp.distance < range*range) candidates.push(lamp);
        }
      }
      candidates.sort((a,b) => a.distance-b.distance);
      for (let i=0; i<lights.length; i++) {
        const light = lights[i], lamp = candidates[i];
        light.visible = night || candidates.length > 0;
        if (!lamp) {
          light.intensity = 0;
          continue;
        }
        light.position.set(lamp.x,lamp.y,lamp.z);
        light.color.setHex(lamp.color);
        light.intensity = lamp.intensity*(1-MathUtils.smoothstep(Math.sqrt(lamp.distance),24,range));
      }
    },
    bindSurface(material, receiver) { irradiance().bindSurface(material, receiver); },
    coversCurb(x,y,z) { return survey?.hasCurb(x,y,z) ?? false; },
    suspend() { district?.suspend(); lastPosition=null; },
    dispose() {
      district?.dispose();
      heads.dispose();
      field?.dispose();
      for (const light of lights) light.removeFromParent();
      buckets.clear();
    },
  };
  if (survey) district=districtLampStream(scene,survey,rig.add,night);
  if (network) for (const [x,z,surfaceY,ux,uz,width] of bridgeHeads) {
    const height=10.4;
    rig.add(null,x,surfaceY+height,z,0xffe7bc,250,false,{surfaceY,height,ux,uz,width,tier:2});
  }
  for (const road of network?.roads?.values()??[]) for (const tunnel of road.data.underpasses??[]) {
    rig.hasSurveyTunnels=true;
    const [from,to]=tunnel.covered, height=tunnel.clearance-.09;
    // The Ring's retaining walls interrupt the street lights well before
    // the first ceiling strip. Carry spill from alternating curb fixtures
    // into the open cut, on the underground receiver only.
    if(boxRoute(road)){
      for(const [start,end] of [[tunnel.start,from-5],[to+5,tunnel.end]]){
        for(let s=Math.ceil(start/12)*12;s<end;s+=12){
          const side=s%24===0?1:-1,[l,r]=road.roadEdges(s);
          const p=road.at(s,side<0?l:r);
          if(p.y>-.48)continue;
          rig.add(null,p.x,p.y+3.78,p.z,0xffeacf,72,false,{
            surfaceY:p.y,height:3.78,ux:p.tz*side,uz:-p.tx*side,width:r-l,
            tier:0,subgrade:true,openCut:true,
          });
        }
      }
    }
    // The continuous city and native Bund race share the same 6 m ceiling
    // strips. Their centres are 3 m into an 18 m repeat in road station metres.
    for(let s=18*Math.ceil((from-3)/18)+3;s<to;s+=18) {
      const p=road.at(s),[left,right]=road.roadEdges(s);
      for(const side of [-1,1]) {
        const q=road.at(s,(side<0?left:right)-side*.18);
        rig.add(null,q.x,q.y+height,q.z,0xffead1,112,true,{
          surfaceY:q.y,height,ux:p.tz*side,uz:-p.tx*side,width:right-left,tier:1,subgrade:true,
        });
      }
    }
  }
  return rig;
}
