import * as T from 'three';
import { garageToLocal, northBundGarageSite as site } from './north-bund-garage-site.js';
import { landmarkCatalog, osmID } from './landmark-model.js';
import { cityJSON, loadCityTile } from './city-network.js';
import { boxDistance, loadCityLandmark } from './city-landmarks.js';
import { Batch, flat, meshInto, linear, WHITE } from './city-geometry.js';
import { FacadeBatch } from './night-facades.js';
import { building, sideStreet, streetFacades } from './route-scene.js';
import { streetLibrary } from './roadside.js';
import { streetBuildingRows, streetTrees } from './drivable-clearance.js';
import { canopyMaterial, makeCanopies, withBundPromenadeTrees } from './street-canopy.js';
import { hasNorthBundCrown } from './north-bund-road.js';
import { portalTerrain } from './portal-terrain.js';
import { waterMaterial } from './river-material.js';
import { prepareWaterSurface, createTidalBanks } from './tidal-water-surface.js';
import { createHuangpuTide, stillWaterY } from './huangpu-tide.js';
import { loadAsphalt, asphaltMaterial } from './road-surface.js';

// The camera can change height and zoom. Retain a conservative cone around
// the physical window, in survey coordinates, regardless of screen aspect.
export function visibleFromGarage(bounds, reach) {
  const [l,n,r,s] = bounds;
  const corners = [[l,n],[l,s],[r,s],[r,n]].map(([x,z]) => garageToLocal(x,z));
  return boxDistance(bounds,...site.origin) <= reach && !corners.every(([,z]) => z > 18)
    && !corners.every(([x,z]) => x > 25 - z*1.3)
    && !corners.every(([x,z]) => x < -25 + z*1.3);
}

function ringBounds(ring) {
  let l=Infinity,n=Infinity,r=-Infinity,s=-Infinity;
  for (const [x,z] of ring) {
    l=Math.min(l,x); n=Math.min(n,z); r=Math.max(r,x); s=Math.max(s,z);
  }
  return [l,n,r,s];
}

export function garageLandmarks(entries, reach) {
  // The low podium furnishings and stair risers on the opposite bank are
  // subpixel from ground level. Keep their mapped shore; load detail kits
  // only in the near field, as opposed to their tall neighbouring buildings.
  return entries.filter(e => (e.url || e.surveyIds) &&
    visibleFromGarage(e.bounds, Math.min(e.radius, reach, e.role === 'detail' ? 500 : Infinity)));
}

const turn = () => new Promise(resolve => setTimeout(resolve, 0));
async function visit(items, count, wanted, visitOne) {
  let next=0;
  await Promise.all(Array.from({length:count}, async () => {
    while (wanted() && next<items.length) {
      await visitOne(items[next++]);
      await turn();
    }
  }));
}

export function createGarageCityView({onChange, mobile = globalThis.matchMedia?.('(pointer: coarse)').matches} = {}) {
  const group = new T.Group(), terrain = new T.Group();
  group.name = '北外滩窗外 · 上海赛道';
  group.add(terrain);
  const reach = mobile ? 2650 : 3400;
  const releases=[], materials=[], ownedTextures=[];
  const tide=createHuangpuTide();
  let closed=false, previous=null, water, banks;
  const wanted=()=>!closed;
  const notify=()=>{if (!closed) onChange?.();};
  async function load() {
    const [entries,index,ground] = await Promise.all([landmarkCatalog(),cityJSON('tiles/index.json'),cityJSON('ground.json')]);
    if (closed) return;
    const models = garageLandmarks(entries,reach);
    const priority = e => (e.finish==='pudong' && e.radius>=4000 ? -4000 : 0)+boxDistance(e.bounds,...site.origin);
    models.sort((a,b)=>priority(a)-priority(b));
    const replaced=new Set();
    const buildingsReady = visit(models,mobile ? 2 : 3,wanted,async e=>{
      let record;
      try { record = await loadCityLandmark(e,false,wanted); }
      catch (error) {
        // Keep its surveyed footprint visible when an individual GLB cannot load.
        if (wanted()) console.warn('车库窗外建筑暂用地图轮廓',e.id,error);
        return;
      }
      if (!record) return;
      if (closed) {record.release(); return;}
      record.group.name=e.name || e.id;
      record.group.userData.cityLandmark=e.id;
      record.update?.({x:site.origin[0],y:2,z:site.origin[1]});
      group.add(record.group);
      releases.push(()=>{record.group.removeFromParent();record.release();});
      for(const id of e.replaceIds ?? []) replaced.add(osmID(id));
      notify();
    });
    // Fetch only the event-map tiles seen through this aperture. Their OSM
    // shores are clipped at shared tile boundaries in the map build.
    const size=index.size, tiles=index.tiles.map(([x,z])=>({x,z,bounds:[x*size,z*size,(x+1)*size,(z+1)*size]}))
      .filter(tile=>visibleFromGarage(tile.bounds,reach))
      .sort((a,b)=>boxDistance(a.bounds,...site.origin)-boxDistance(b.bounds,...site.origin));
    water=waterMaterial(false);
    materials.push(water);
    banks=createTidalBanks();
    group.add(banks.mesh);
    banks.update(tide.level,false);
    const landscape=async()=>{
      const [maps,asphalt,atlas]=await Promise.all([streetLibrary(),loadAsphalt(),
        new T.TextureLoader().loadAsync('assets/city-world/'+ground.image).then(texture => {
          if (closed) texture.dispose();
          else ownedTextures.push(texture);
          return texture;
        })]);
      if (closed) return;
      atlas.colorSpace=T.SRGBColorSpace; atlas.anisotropy=4;
      const land=new T.MeshLambertMaterial({map:atlas}), solid=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
      const road=asphaltMaterial(asphalt,{night:false}), facades=streetFacades(maps,false);
      const crown=canopyMaterial(maps.canopy.map,false), bark=new T.MeshLambertMaterial({color:0xbeb5a0});
      materials.push(land,solid,road,...facades,crown,bark);
      await visit(tiles,3,wanted,async tile=>{
        const data=await loadCityTile(index,tile.x,tile.z);
        if (closed) return;
        tile.data=data;
        const groundMesh=portalTerrain(tile.bounds,ground.extent,[],land);
        groundMesh.renderOrder=-3;groundMesh.position.y=-.44;terrain.add(groundMesh);
        const river=new Batch(), paving=new Batch(), streets=new Batch();
        for(const [ring,holes] of data.w) flat(river,ring,stillWaterY,WHITE,holes);
        prepareWaterSurface(meshInto(terrain,river,water));
        for(const [ring,holes] of data.g) flat(paving,ring,-.36,linear(0x64724e),holes);
        for(const [ring,holes] of data.a ?? []) flat(paving,ring,-.075,linear(0x98988e),holes);
        for(const [rank,width,line,layer,style,way,registeredWidth] of data.r){
          if(layer>=0 && visibleFromGarage(ringBounds(line),1450))
            sideStreet(paving,streets,[rank,line,width,layer,style,way,registeredWidth]);
        }
        meshInto(terrain,paving,solid);
        meshInto(terrain,streets,road);
        const trees=streetTrees(withBundPromenadeTrees(data.t ?? [],tile.x,tile.z,size))
          .filter(([x,z])=>!hasNorthBundCrown(x,z) && visibleFromGarage([x,z,x,z],1500))
          .map(([x,z,h,w])=>[x,z,h??7,w??4.2]);
        if(trees.length) terrain.add(makeCanopies(trees,crown,maps.trunk,bark));
        notify();
      });
      // Once the registered assets are mounted, omit their footprint fallback
      // from the ordinary blocks. A single landmark may replace many OSM parts.
      await buildingsReady;
      await visit(tiles,1,wanted,async tile=>{
        const roofs=new Batch(), walls=facades.map(()=>new FacadeBatch());
        for(const [height,ring,base,style,holes,id,tags] of streetBuildingRows(tile.data.b,true)){
          if(replaced.has(osmID(id))) continue;
          const bounds=ringBounds(ring);
          if(!visibleFromGarage(bounds,reach) || height<boxDistance(bounds,...site.origin)*.009) continue;
          building(walls,roofs,[height,base,ring,style,holes,id],tags ?? {},false,maps);
        }
        meshInto(terrain,roofs,solid);
        walls.forEach((batch,i)=>meshInto(terrain,batch,facades[i]));
        notify();
      });
    };
    await Promise.all([buildingsReady,landscape()]);
    return closed ? null : group;
  }
  function dispose() {
    if (closed) return;
    closed=true;
    group.removeFromParent();
    for (const release of releases) release();
    banks?.dispose();
    terrain.traverse(mesh=>{
      if (mesh.isInstancedMesh) mesh.dispose(); // tree geometry belongs to the street library
      else mesh.geometry?.dispose();
    });
    for(const mat of materials) mat.dispose();
    for(const texture of ownedTextures) texture.dispose();
    group.clear();
  }
  return {
    group, ready:load().catch(e=>{dispose();throw e;}), dispose,
    update(seconds) {
      if (closed || !Number.isFinite(seconds)) return;
      if(previous!=null)tide.advance(Math.max(0,seconds-previous));
      previous=seconds;
      if (water) {
        water.uniforms.clock.value=tide.waveTime;
        water.uniforms.tideLevel.value=tide.level;
        water.uniforms.tidalCurrent.value=tide.current;
        water.uniforms.tideTravel.value=tide.travel;
        banks.update(tide.level,false);
      }
    },
  };
}
