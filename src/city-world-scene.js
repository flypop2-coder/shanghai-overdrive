import {approachHeight} from './street-seams.js';
import {stationCuts} from './magnolia-cuts.js';
import {boxRoute} from './box-route.js';
import hailunTrees from '../tools/surveys/xinjian-crowns.json' with {type:'json'};
import {approachTrees} from './approach-trees.js';
import {tunnelMaterials} from './xinjian-tunnel.js';
import {ifcWays,inCourt} from './ifc-site.js';
import {inPassageCourt} from './financial-passage.js';
import {financialCuts,ifcCuts,trimCourtGround} from './ifc-opening.js';
import {pearlWalks,withPearlTrees} from './pearl-site.js';
import {riverCatalog,shoreWays,shoreBuildings} from './pujiang-sites.js';
import { addBlockStreet, outerNeighbourhoods } from './block-ground.js';
import { gardenBridges, gardenBuildings, gardenCatalog, gardenWall } from './yuyuan-site.js';
import { roadStructureMaterial } from './viaduct-material.js';
import {streamStreetAsphalt,MountedRoadAsphalt,roadAsphalt} from './asphalt-coverage.js';
import { campusTrees } from './fengxian-site.js';
import { streetBuildingRows, streetTrees } from './drivable-clearance.js';
import {insideHongqiao} from './hongqiao-venue.js';
import { insidePvg } from './pvg-venue.js';
import { loadHengfu } from './hengfu-streetscape.js';
import { addWukangPavements, loadWukangPavements, nearWukang } from './wukang-pavements.js';
import { installWukangShops } from './wukang-junction.js';
import { registerPlaza } from './wukang-plaza.js';
import { loadYananCorridor } from './yanan-corridor.js';
import { junctionTileAt, districtStreetDetails, districtPaintBatches, districtRoadStyles, attachDistrictPaint, signalPole } from './district-junctions.js';
import {centuryGroundTile} from './century-crossings.js';
import { hasNorthBundCrown } from './north-bund-road.js';
import { bundFootprint } from './bund-road-survey.js';
import { attachBundStreetLights } from './bund-street-lights.js';
import { streetLighting } from './street-lights.js';
import { loadDistrictLamps } from './district-street-lamps.js';
import { uncoveredRoadLines } from './parallel-road.js';
import {hasDeckGrade,deckHeight} from './elevated-road-grades.js';
import {elevatedWayStation} from './elevated-road-sections.js';
import {atStreetGrade,streetDatum} from './street-elevation.js';
import * as T from 'three';
import {nearNanjingWalks} from './nanjing-walks.js';
import { addBuildingWalls, walkSurface } from './walk-surfaces.js';
import { addSurveyedWalls } from './surveyed-buildings.js';
import { waterMaterial } from './river-material.js';
import { prepareWaterSurface } from './tidal-water-surface.js';
import { centralGround, parkGroundMaterial } from './central-ground.js';
import { clearRampOverlays, rampClearances, portalOpenings, portalTerrain, openCutContains } from './portal-terrain.js';
import { StreetAcoustics } from './street-acoustics.js';
import { createLandmarkStream, landmarkCatalog, boxDistance } from './city-landmarks.js';
import { flightSkyline, loadFlightSkyline } from './flight-skyline.js';
import { spatialStream } from './scene-stream.js';
import { connectedPlan } from './connected-junctions.js';
import { raceAtmosphere, streetSunShadows } from './race-atmosphere.js';
import { FacadeBatch } from './night-facades.js';
import { staticScenery, Batch, WHITE, flat, linear, meshInto } from './city-geometry.js';
import { addGaoyangCycleBridge } from './gaoyang-cycle-bridge.js';
import {
  addBundRoadSurface, addNanpuCrossing,
  building,
  streetFacades,
  drawRoadSteps,
  sideStreet,
} from './route-scene.js';
import { loadAsphalt, asphaltMaterial, mappedMinorWay } from './road-surface.js';
import { addRoadside, loadRoadside, streetLibrary } from './roadside.js';
import { makeCanopies, canopyMaterial, withBundPromenadeTrees } from './street-canopy.js';
import {
  loadBundPedestrians,
  createBundPedestrians,
} from './bund-pedestrians.js';
import { cityJSON, loadCityTile } from './city-network.js';
import {blockStream,mapWork,finishWork} from './map-work.js';
import { nextRaceFrame,scheduleRaceWork } from './race-loop.js';

const worldRoot = 'assets/city-world/';
const lambert = (options) =>
  new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    ...options,
  });
const keyOf = (x, z) => x + '_' + z;

function releaseGeometry(g) {
  g.userData.releaseBridgeFallback?.();
  g.removeFromParent();
  g.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (
      o.geometry &&
      !o.geometry.userData.worldShared &&
      !o.geometry.userData.streetLibrary
    )
      o.geometry.dispose();
  });
}

function groundTile(x, z, size, map, extent, near) {
  const bounds=[x*size,z*size,(x+1)*size,(z+1)*size];
  const roads=new Set(near.map(chunk=>chunk.road));
  const cuts=[...roads].flatMap(portalOpenings);
  if(x===0&&z===-2)cuts.push(...financialCuts);
  if(x===-1&&z===-3)cuts.push(...stationCuts);
  const mesh=portalTerrain(bounds,extent,cuts,new T.MeshLambertMaterial({map}));
  mesh.position.y = -.44;
  mesh.renderOrder = -3;
  mesh.receiveShadow = true;
  return mesh;
}

export function backgroundRoad(solid, asphalt, row, near, paint, protectedPoint) {
  const [rank, width, line, layer, style, way, registeredWidth] = row;
  if (line.length < 2 || layer < 0) return;
  if (addGaoyangCycleBridge(solid, row)) return;
  const matches = near.filter((c) => c.road.worldWays.has(way) || c.road.worldOpposingWays.has(way));
  if (!matches.length) {
    sideStreet(solid, asphalt, [rank, line, width, layer, style, way, registeredWidth],paint,protectedPoint);
    return;
  }
  const graded=hasDeckGrade(way);
  const visible = uncoveredRoadLines(line, (x, z, lx, lz, len) => {
    let surfaceY;
    return matches.some((c) =>
      c.points.some((p, k) => {
        if (!k) return false;
        const q = c.points[k - 1],
          dx = p[0] - q[0],
          dz = p[1] - q[1],
          norm = dx * dx + dz * dz || 1;
        if (Math.abs(dx * lx + dz * lz) < 0.87 * Math.sqrt(norm) * len)
          return false;
        const t = Math.max(
          0,
          Math.min(1, ((x - q[0]) * dx + (z - q[1]) * dz) / norm),
        );
        const separation = (q[0]+t*dx-x)**2+(q[1]+t*dz-z)**2;
        if (separation>140**2) return false;
        const station = c.start+(c.end-c.start)*(k-1+t)/(c.points.length-1);
        const axis = c.road.at(station), ox=x-axis.x, oz=z-axis.z;
        const along=ox*axis.tx+oz*axis.tz;
        // A background road can continue beyond the last streamed course quad.
        // Do not cut its first metres away with the perpendicular-fit tolerance.
        if (Math.abs(along)>3 || (t===0 && k===1 && along<0) ||
            (t===1 && k===c.points.length-1 && along>0)) return false;
        if (style===0 && (graded || layer===0)) {
          surfaceY??=atStreetGrade(x,z,graded ? deckHeight(way,elevatedWayStation(way,x,z)) : streetDatum);
        }
        if(!style && layer===1 && !graded)surfaceY??=approachHeight(way,x,z);
        const offset = oz*axis.tx-ox*axis.tz;
        const matchesLevel=y=>surfaceY==null || Math.abs(surfaceY-y)<=1.35;
        if (c.road.worldWays.has(way) && matchesLevel(axis.y)) {
          const [left,right]=c.road.roadEdges(station);
          if (offset>=left-1 && offset<=right+1) return true;
        }
        const bank=c.road.worldOpposingWays.has(way) && c.road.parallelSection(station);
        return bank && (!bank.way || bank.way===way) && matchesLevel(bank.level ?? axis.y) && offset>=bank.left-1 && offset<=bank.right+1;
      }),
    );
  });
  for (const points of visible)
    sideStreet(solid, asphalt, [rank, points, width, layer, style, way, registeredWidth],paint,protectedPoint);
}

export async function cityWorldScene(drive, environment, renderer, aircraft = false, options = {}) {
  const {night = false, position} = options;
  const panorama = options.panorama?.mapping === T.EquirectangularReflectionMapping ? options.panorama : null;
  const network = drive.network,
    loader = new T.TextureLoader();
  const [index, entries, ground, atlas, asphalt, circuitAsphalt, maps, lampInventory, corridor, hengfu, horizon] = await Promise.all([
    cityJSON('tiles/index.json'),
    landmarkCatalog(),
    cityJSON('ground.json'),
    loader.loadAsync(worldRoot + 'shanghai.webp'),
    loadAsphalt(),
    loadAsphalt(true),
    streetLibrary(),
    loadDistrictLamps(),
    loadYananCorridor(),
    loadHengfu(),
    aircraft ? loadFlightSkyline().catch(e=>{console.warn(e);return null;}) : null,
  ]);
  const scene = new T.Scene();
  scene.matrixAutoUpdate = false; // The map has a fixed world origin.
  scene.name = '上海市连通路网';
  // Landmarks compile while the player is still in the race scene. Use the
  // same spotlight count as the arriving rig, including during preview renders.
  if(options.standbyRig) {
    const standbyLight=new T.SpotLight(0xffffff,0);
    scene.add(standbyLight);
    scene.addEventListener('childadded',e=>{if(e.child===options.standbyRig)standbyLight.visible=false;});
    scene.addEventListener('childremoved',e=>{if(e.child===options.standbyRig)standbyLight.visible=true;});
  }
  const atmosphere = raceAtmosphere(scene, renderer, {night, panorama, environment, cityWide: true, aerial: aircraft, bundArea:bundFootprint(network)});
  const updateSun = streetSunShadows(renderer, atmosphere.sun, {wide: true});
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 4;
  const lighting = streetLighting(scene,night,network,lampInventory);
  const mats = {
    ...tunnelMaterials(),
    solid: lambert({}),
    roadDetail: roadStructureMaterial(),
    tunnelLens: new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),
    road: asphaltMaterial(asphalt, {night}),
    streetRoad: asphaltMaterial(asphalt, {night,localRepairs:true}),
    hengfuRoad: asphaltMaterial(asphalt, {night,localRepairs:true,heritage:true}),
    trackRoad: asphaltMaterial(circuitAsphalt, {night}),
    water: waterMaterial(night),
    quayStone: lambert({ map: maps['granite-paving'].map }),
    quayConcrete: lambert({ map: maps['slab-paving'].map }),
    wukangWalk: lambert({ map: maps['granite-paving'].map, color:0xc6c1b6 }),
    grass: parkGroundMaterial(maps,night,{mappedAtNight:false}),
    medianGrass: parkGroundMaterial(maps,night,{mappedAtNight:false,profile:'strip'}),
    crown: canopyMaterial(maps.canopy.map, night),
    bark: lambert({ color: night ? 0x736756 : 0xbeb5a0 }),
    facades: streetFacades(maps,night,lighting),
  };
  lighting.bindSurface(mats.road);
  lighting.bindSurface(mats.hengfuRoad);
  lighting.bindSurface(mats.streetRoad);
  lighting.bindSurface(mats.roadDetail);
  lighting.bindSurface(mats.wukangWalk);
  Object.assign(mats,districtRoadStyles(lighting));
  const waterfront=bundFootprint(network);
  const protectedPaint=(x,z)=>waterfront?.hasCrossing(x,z);
  scene.userData.streetLighting = lighting;
  const crossings=[...network.roads.values()].filter(r=>r.data.xinjian||boxRoute(r));
  const trenches=crossings.flatMap(portalOpenings);
  const tunnelWays=new Set(crossings.flatMap(r=>r.data.sourceWayIds));
  const groundCover = centralGround(scene,maps,trenches);
  const bundLamps = attachBundStreetLights(scene,network,lighting,night,mats.road,maps);
  const bundRoad = addBundRoadSurface(scene,network,mats);
  const pavement=new MountedRoadAsphalt(network);
  const work=mapWork(()=>performance.now(),scheduleRaceWork);
  const nanpuBridge = addNanpuCrossing(scene,network,mats,night);
  pavement.mount(bundRoad);
  pavement.mount(nanpuBridge.root);
  const siteBounds = ground.extent;
  const distant = new T.Mesh(
    new T.PlaneGeometry(
      siteBounds[2] - siteBounds[0],
      siteBounds[3] - siteBounds[1],
    ),
    new T.MeshLambertMaterial({ map: atlas }),
  );
  lighting.bindSurface(distant.material,'terrain');
  distant.renderOrder = -4;
  distant.rotation.x = -Math.PI / 2;
  distant.position.set(
    (siteBounds[0] + siteBounds[2]) / 2,
    -65,
    (siteBounds[1] + siteBounds[3]) / 2,
  );
  scene.add(distant);
  const acoustics = new StreetAcoustics();
  registerPlaza(lighting,acoustics);
  const surveyIds = addSurveyedWalls(acoustics, entries);
  scene.userData.walls = acoustics;
  scene.userData.flightExtent = ground.extent;
  scene.userData.walkBase = -0.44;
  scene.userData.groundOpening=(x,z)=>inCourt(x,z)||inPassageCourt(x,z)||openCutContains(stationCuts,x,z)||openCutContains(trenches,x,z);
  const walkTiles = new Set();
  let farCity=horizon && flightSkyline(scene,horizon,atlas,ground.extent,{streetView:true}), horizonPending, closed=false;
  scene.userData.enableAirlinerHorizon=()=>{
    if(farCity||horizonPending||closed)return;
    horizonPending=loadFlightSkyline().then(data=>{
      if(closed || !data)return;
      farCity=flightSkyline(scene,data,atlas,ground.extent,{streetView:true});
      farCity.setNight(!!scene.userData.night);
    }).catch(error=>console.warn('远景暂未载入',error)).finally(()=>{horizonPending=null});
  };
  farCity?.setNight(night);
  scene.userData.presentFlightHorizon=(active,p,eventBounds)=>{
    if(!farCity)return;
    farCity.update(p,walkTiles,active,eventBounds);
    farCity.setNight(!!active.userData.night);
  };
  scene.userData.walkReady = (x, z) => walkTiles.has(keyOf(Math.floor(x / index.size), Math.floor(z / index.size)));
  const plans = new Map();
  for (const road of network.roads.values()) {
    plans.set(road, connectedPlan(network, road));
    acoustics.addTunnels(road, (s) => road.roadEdges(s));
    road.worldOpposingWays ??= new Set(road.data.opposingWayIds ?? []);
    road.worldWays ??= new Set(
      road.data.osmWays ?? road.data.sourceWayIds ?? [],
    );
  }
  let liveGarden;
  const landmarks = createLandmarkStream(scene, riverCatalog(gardenCatalog(entries)), night, acoustics, renderer, true,
    {road:mats.road,grass:mats.grass,localGrass:v=>parkGroundMaterial(maps,v),
      paving:groundCover.stone,crown:mats.crown,trunk:maps.trunk,bark:mats.bark},aircraft);
  scene.userData.landingReady = landmarks.landingReady;
  const size = index.size,
    tileKeys = new Set(index.tiles.map((t) => keyOf(t[0], t[1])));
  const outer = outerNeighbourhoods(size,ground.extent,aircraft);
  const prefetch=new Map();
  async function tile({ x, z, key }, wanted) {
    const near = [
      ...network.nearby((x + 0.5) * size, (z + 0.5) * size, size * 0.5 + 75),
    ];
    const cached=prefetch.get(key);
    prefetch.delete(key);
    const [original,paving,junctions,crowns,gardenModule] = await Promise.all([
      tileKeys.has(key) ? cached ?? loadCityTile(index,x,z) : outer.load(x,z),
      nearWukang([x*size,z*size,(x+1)*size,(z+1)*size]) ? loadWukangPavements() : null,
      tileKeys.has(key) ? junctionTileAt((x+.5)*size,(z+.5)*size) : null,
      campusTrees(x,z,size),
      x===-1 && z===-1 ? import('./yuyuan.js') : null,
    ]);
    if(!wanted())return null;
    const buildings = streetBuildingRows(await hengfu.tileRows(corridor.tileRows(original?.b ?? [],x,z),x,z),true);
    const data = original || buildings.length ? {...(original ?? {r:[],g:[],w:[]}), b:buildings} : null;
    await nextRaceFrame();
    if (!wanted()) return null;
    const g = new T.Group(),
      groundMesh = groundTile(x, z, size, atlas, ground.extent, near);
    if (paving) addWukangPavements(g,paving.tile(x,z),paving.size,mats);
    lighting.bindSurface(groundMesh.material);
    g.add(groundMesh);
    // Keep the sub-base below mapped lawns. Trim at the same cut profiles
    // as the terrain so no transverse strip closes a diving carriageway.
    const beds=[
      [73,-1650,430,-1405,'世纪大道',ifcCuts],
      [653,-1054,988,-723,'东昌路、浦城路'],
      [-1594,-652,-963,-342,'人民路'],
    ];
    for(const [l,t,r,b,name,extra=[]] of beds){
      const bounds=[Math.max(l,x*size),Math.max(t,z*size),Math.min(r,(x+1)*size),Math.min(b,(z+1)*size)];
      if(bounds[0]>=bounds[2]||bounds[1]>=bounds[3])continue;
      const cuts=[...new Set(near.map(c=>c.road))].flatMap(portalOpenings);
      const bed=portalTerrain(bounds,[0,0,6.4,6.4],[...cuts,...extra],mats.quayConcrete);
      bed.position.y=-.395;
      bed.receiveShadow=true;
      bed.name=name+' · 路缘基层';
      g.add(bed);
    }
    const substitutes = new Map(), unbind = [], acousticFootprints = [];
    const garden=gardenModule && data && await gardenModule.createGarden(data,!!scene.userData.night,nextRaceFrame);
    if(garden)g.add(garden.group);
    if (data) {
      const solid = new Batch(), grass = new Batch(),
        roads = new Batch(),
        minorRoads = new Batch(),
        water = aircraft ? null : new Batch(),
        facades = mats.facades.map(() => new FacadeBatch());
      const districtPaint=districtPaintBatches(junctions);
      centuryGroundTile(x,z,roads,districtPaint,solid,signalPole);
      let sliceStart = performance.now();
      for (const row of data.r) {
        if (performance.now()-sliceStart > 4) {
          await nextRaceFrame();
          if (!wanted()) break;
          sliceStart = performance.now();
        }
        // The tunnel owns the pavement. The signal head and stop bar
        // still belong to the Yincheng / Huayuan Shiqiao junction.
        if(row[5]===71316407&&tunnelWays.has(row[5]))
          districtStreetDetails(solid,roads,districtPaint,row[5],row[2],row[1],streetDatum,protectedPaint);
        if (tunnelWays.has(row[5]) || ifcWays.has(row[5]) || pearlWalks.has(row[5]) || shoreWays.has(row[5]) || paving?.ownsSurface(row) || (garden && gardenBridges.has(row[5]))) continue;
        if(row[4]===2 && row[2].every(([x,z])=>insidePvg(x,z)||insideHongqiao(x,z)))continue;
        const target = row[3]===0 && row[4]===0 && mappedMinorWay(mats.streetRoad,row[5]) ? minorRoads : roads;
        const actual = paving?.measuredRoad(row) ?? row;
        backgroundRoad(solid,target,actual,near,districtPaint,protectedPaint);
      }

      if (data.contextRoads) {
        const bounds=[x*size,z*size,(x+1)*size,(z+1)*size];
        for (const row of data.contextRoads) {
          if (performance.now()-sliceStart > 4) {
            await nextRaceFrame();
            if (!wanted()) break;
            sliceStart = performance.now();
          }
          addBlockStreet(solid,roads,row,bounds);
        }
      }
      if (water) {
        for (const [ring, holes] of data.w) flat(water, ring, -0.23, WHITE, holes);
      }
      for (const [ring, holes] of data.g)
        flat(grass, ring, -0.36, linear(0x64724e), holes);
      for (const [ring, holes] of data.a ?? [])
        if(!ring.every(([x,z])=>insidePvg(x,z)||insideHongqiao(x,z)))flat(solid, ring, -0.075, linear(0x98988e), holes);
      for (const [height, ring, base, style, holes, id, tags] of data.b) {
        if (performance.now()-sliceStart > 4) {
          await nextRaceFrame();
          if (!wanted()) break;
          sliceStart = performance.now();
        }
        if(garden && gardenBuildings.has(id))continue;
        const bucket = landmarks.replacements.forId(id);
        if (bucket && !substitutes.has(bucket)) substitutes.set(bucket, {
          facades: mats.facades.map(() => new FacadeBatch()), roof: new Batch(),
        });
        const replacement = substitutes.get(bucket);
        building(replacement?.facades ?? facades, replacement?.roof ?? solid,
          [height, base, ring, style, holes, id], tags ?? {}, false, maps);
      }
      for (const [bucket, batches] of substitutes) {
        const item = new T.Group();
        item.userData.flightStructure = true;
        meshInto(item, batches.roof, mats.solid);
        batches.facades.forEach((b, i) => meshInto(item, b, mats.facades[i]));
        g.add(item);
        unbind.push(landmarks.replacements.bind(bucket, item));
      }
      installWukangShops(g,solid);
      if (water) prepareWaterSurface(meshInto(g, water, mats.water));
      if(x===0&&z===-2)trimCourtGround([solid,grass]);
      const rampCuts=[...new Set(near.map(chunk=>chunk.road))].flatMap(rampClearances);
      clearRampOverlays([roads,minorRoads,districtPaint.paint],rampCuts);
      const cuts=trenches.filter(b=>b.x0<(x+1)*size&&b.x1>x*size&&b.z0<(z+1)*size&&b.z1>z*size);
      if(x===-1&&z===-3)cuts.push(...stationCuts);
      if(cuts.length)clearRampOverlays([solid,grass,districtPaint.paint,districtPaint.footways],cuts);
      await streamStreetAsphalt([districtPaint.hengfuAsphalt,roads,minorRoads],nextRaceFrame,wanted);
      attachDistrictPaint(g,districtPaint,mats);
      walkSurface(roadAsphalt(meshInto(g, roads, mats.road),'native-streets'), 'asphalt');
      walkSurface(roadAsphalt(meshInto(g, minorRoads, mats.streetRoad),'native-streets'), 'asphalt');
      const lawn = walkSurface(meshInto(g, grass, mats.grass), 'grass');
      if (lawn) lawn.receiveShadow = true;
      walkSurface(meshInto(g, solid, mats.solid));
      facades.forEach((b, i) => {
        const mesh = meshInto(g, b, mats.facades[i]);
        if (mesh) mesh.userData.flightStructure = true;
      });
      const surveyed=withPearlTrees(data.t??[],x,z);
      const canopy=hengfu.crowns(crowns?.length?[...surveyed,...crowns]:surveyed,x,z);
      const treePoints=streetTrees(withBundPromenadeTrees(canopy,x,z,size).filter(([a,b])=>!hasNorthBundCrown(a,b)));
      if(x===-1&&z===-4)treePoints.push(...hailunTrees);
      if(x===0&&(z===-1||z===-2))treePoints.push(...approachTrees.filter(p=>Math.floor(p[1]/size)===z));
      if(garden)treePoints.push(...gardenModule.gardenTrees);
      if (treePoints.length) {
        const crowns = treePoints.map(([x, z, h, w, detail]) => [x, z, h ?? 7, w ?? 4.2,detail]);
        const trees = makeCanopies(crowns, mats.crown, maps.trunk, mats.bark);
        trees.traverse((o) => {
          if (o.geometry) o.geometry.userData.worldShared = true;
        });
        g.add(trees);
      }
    }
    // Complete clipping before publishing the tile. Loading can occur while
    // another scene is still active, so use the same scheduled city queue.
    if(wanted())await work.prepare(pavement.mountSteps(staticScenery(g)),wanted);
    return {
      mount() {
        // Shared road and footprint batches also need the shadow settings used
        // by their event versions. Flat ground only receives the sun shadow.
        g.traverse(mesh => {
          if (!mesh.isMesh || mesh.material === mats.water) return;
          mesh.receiveShadow = true;
          if (mesh.userData.flightStructure || mesh.parent.userData.flightStructure ||
              mesh.isInstancedMesh) mesh.castShadow = true;
        });
        scene.add(g);
        if(garden){
          liveGarden=garden;
          garden.setNight(!!scene.userData.night);
          acousticFootprints.push(...acoustics.addModel(garden.barriers));
        }
        walkTiles.add(key);
        farCity?.changed();
        for (const [height, outer, base, , holes, id] of data?.b ?? []) {
          if(surveyIds.has(id)||shoreBuildings.has(id))continue;
          const outline=garden?gardenWall(id,outer):outer;
          if(outline)addBuildingWalls(acoustics,outline,holes,base,height,acousticFootprints);
        }
      },
      close() {
        if(garden){
          if(liveGarden===garden)liveGarden=null;
          garden.release();
        }
        if(!g.parent)finishWork(pavement.unmountSteps(g));
        walkTiles.delete(key);
        farCity?.changed();
        for (const surface of acousticFootprints) acoustics.remove(surface);
        for (const remove of unbind) remove();
        releaseGeometry(g);
        groundMesh.material.dispose();
      },
    };
  }
  const tiles = spatialStream(tile, 2);
  const originalIds = new Set(network.catalog.map((c) => c.id));
  const asphaltChunks=blockStream(scene,pavement,function* (chunk,plan){
    const group=yield* drawRoadSteps(chunk.road,chunk.start,chunk.end,mats,plan,false,false,landmarks.replacements);
    return staticScenery(group);
  },releaseGeometry,chunk=>plans.get(chunk.road));
  const compact =
    matchMedia('(pointer: coarse)').matches ||
    Math.min(
      renderer.domElement.clientWidth,
      renderer.domElement.clientHeight,
    ) < 550;
  const cityPedestriansEnabled=options.cityPedestriansEnabled ?? (()=>true);
  let nearCrowd=false;
  const crowdStream = spatialStream(async (entry, wanted) => {
    const data = await loadBundPedestrians();
    if (!wanted()) return null;
    let people;
    return {
      mount() {
        people = createBundPedestrians(scene, drive, data, compact);
        scene.userData.updatePedestrians = people.update;
      },
      close() {
        scene.userData.updatePedestrians = null;
        people?.dispose();
      },
    };
  }, 1);
  function refreshCityPedestrians(){
    crowdStream.set(nearCrowd && cityPedestriansEnabled() ? [{key:'bund-lujiazui'}] : []);
  }
  scene.userData.refreshCityPedestrians=refreshCityPedestrians;
  const activeFixtures = new Map();
  let nearbyStreets = [];
  const streetStream = spatialStream(async (entry) => {
    const { road } = entry,
      kit = await loadRoadside(road);
    let fixtures;
    return {
      mount() {
        plans.set(road, connectedPlan(network,road,kit.plan));
        // Trees already have a single owner in the common spatial tile.
        fixtures = addRoadside(scene, { ...kit, plan: plans.get(road), pavement, crowns: [] }, mats.road, scene.userData.night);
        activeFixtures.set(road, fixtures);
        fixtures.update(0, { x: lastX, z: lastZ },work);
        clock = -Infinity;
      },
      close() {
        if (!fixtures) return;
        fixtures.dispose();
        activeFixtures.delete(road);
        plans.set(road, connectedPlan(network, road));
        clock = -Infinity;
      },
    };
  }, 2);
  let lastX = Infinity,
    lastY = 0,
    lastZ = Infinity,
    clock = 0;
  function stream(s, p) {
    bundLamps.update(p);
    groundCover.update(p);
    mats.water.uniforms.clock.value = performance.now() * 0.001;
    for (const fixtures of activeFixtures.values()) fixtures.update(s, p, work);
    atmosphere.lightAt(p);
    updateSun(p);
    if (
      Math.hypot(p.x - lastX, p.z - lastZ) < 54 &&
      performance.now() - clock < 2200
    ) {
      // Vertical journeys such as the observation lift leave the set
      // of road tiles intact while changing which details are in view.
      if (Math.abs((p.y ?? 0) - lastY) >= 40) {
        lastY = p.y ?? 0;
        landmarks.update(p);
      }
      return;
    }
    const dx=p.x-lastX, dz=p.z-lastZ;
    lastX = p.x;
    lastY = p.y ?? 0;
    lastZ = p.z;
    clock = performance.now();
    const want = network.nearby(p.x, p.z, 1040);
    const distances = new Map();
    for (const ch of want) {
      if (!originalIds.has(ch.road.id)) continue;
      let d = distances.get(ch.road) ?? Infinity;
      for (const [x,z] of ch.points) d = Math.min(d, Math.hypot(x-p.x, z-p.z));
      distances.set(ch.road,d);
    }
    // These two measured waterfront kits have disjoint paving tiles and fixture
    // IDs. Both banks can be in view from the same bridge or approach.
    nearbyStreets = [];
    let inland;
    for (const [road, distance] of distances) {
      if (distance >= 560) continue;
      const entry = {key:road.id, road, distance};
      if (road.id === 'bund-lujiazui' || road.id === 'north-suzhou') nearbyStreets.push(entry);
      else if (!inland || distance < inland.distance || (distance === inland.distance && road.id < inland.key)) inland = entry;
    }
    if (inland) nearbyStreets.push(inland);
    nearbyStreets.sort((a,b) => a.distance-b.distance);
    const bund = distances.get(network.roads.get('bund-lujiazui'));
    nearCrowd=bund < 170 || nearNanjingWalks(p,145);
    refreshCityPedestrians();
    streetStream.set(nearbyStreets);
    const distance=chunk=>boxDistance(chunk.bounds,p.x,p.z);
    asphaltChunks.set(new Set([...want].sort((a,b)=>distance(a)-distance(b))),work,chunk=>distance(chunk)<=85);
    const ix = Math.floor(p.x / size),
      iz = Math.floor(p.z / size),
      cells = [];
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const x = ix + dx,
          z = iz + dz;
        cells.push({
          x,
          z,
          key: keyOf(x, z),
          d: Math.hypot((x + 0.5) * size - p.x, (z + 0.5) * size - p.z),
        });
      }
    tiles.set(cells.sort((a, b) => a.d - b.d));
    // Fetch and decode the next row before crossing a 1 km boundary.
    // Keep its data off the GPU until it enters the ordinary 3x3 window.
    const travel=Math.hypot(dx,dz);
    if(!aircraft && travel>=20 && travel<300){
      const ax=Math.floor((p.x+dx/travel*260)/size)-ix;
      const az=Math.floor((p.z+dz/travel*260)/size)-iz;
      if(ax || az)for(let i=-1;i<=1;i++){
        const x=ix+(ax ? 2*ax : i),z=iz+(ax ? i : 2*az),key=keyOf(x,z);
        if(!tileKeys.has(key) || prefetch.has(key) || walkTiles.has(key))continue;
        const request=loadCityTile(index,x,z);
        prefetch.set(key,request);
        request.catch(()=>{if(prefetch.get(key)===request)prefetch.delete(key);});
        if(prefetch.size>3)prefetch.delete(prefetch.keys().next().value);
      }
    }
    landmarks.update(p);
  }
  scene.userData.setNight = (value) => {
    if (!atmosphere.setNight(value)) return;
    for (const m of [mats.road, mats.streetRoad, mats.hengfuRoad, mats.trackRoad, mats.crown, ...mats.facades])
      m.userData.setNight(value);
    mats.bark.color.setHex(value ? 0x736756 : 0xbeb5a0);
    mats.grass.userData.setNight(value);
    groundCover.grass.userData.setNight(value);
    mats.medianGrass.userData.setNight(value);
    mats.water.uniforms.night.value = value ? 1 : 0;
    lighting.setNight(value);
    bundLamps.setNight(value);
    nanpuBridge.setNight(value);
    for (const fixtures of activeFixtures.values()) fixtures.setNight(value);
    landmarks.setNight(value);
    liveGarden?.setNight(value);
    farCity?.setNight(value);
    scene.userData.prepareDaylight?.(scene);
  };
  scene.userData.boundaries = drive;
  scene.userData.stream = stream;
  scene.userData.readyAt = async (p, station = drive.location?.s ?? drive.spawn.s) => {
    stream(station, p);
    const ix = Math.floor(p.x/size), iz = Math.floor(p.z/size);
    const ready = [];
    for (let x=ix-1; x<=ix+1; x++) for (let z=iz-1; z<=iz+1; z++)
      if (boxDistance([x*size,z*size,(x+1)*size,(z+1)*size],p.x,p.z) < 45)
        ready.push(tiles.ready(keyOf(x,z)));
    // Wait for solid ground and the models around the car (e.g. the bridge
    // truss). A missing decorative model can fall back to its mapped footprint.
    const [neighbourhood] = await Promise.all([Promise.all(ready), landmarks.readyNearby(), groundCover.ready(p),
      ...nearbyStreets.map(entry => streetStream.ready(entry.key))]);
    return neighbourhood.every(Boolean);
  };
  scene.userData.suspend = () => {
    lighting.suspend();
    groundCover.suspend();
    nearCrowd=false;
    pavement.removeTogether(()=>{
      crowdStream.set([]); streetStream.set([]); landmarks.suspend(); tiles.set([]);
      asphaltChunks.clear();
    });
    prefetch.clear();
    lastX = lastZ = Infinity; clock = -Infinity;
  };
  scene.userData.close = () => {
    pavement.clear();
    lighting.dispose();
    groundCover.close();
    closed=true;
    outer.dispose();
    delete scene.userData.enableAirlinerHorizon;
    delete scene.userData.presentFlightHorizon;
    farCity?.dispose();
    nanpuBridge.disposeMaterials();
    releaseGeometry(nanpuBridge.root);
    bundLamps.dispose();
    const paint = bundRoad.getObjectByName('车道线')?.material;
    releaseGeometry(bundRoad);
    paint?.dispose();
    crowdStream.close();
    streetStream.close();
    landmarks.close();
    tiles.close();
    atmosphere.sun.shadow.dispose();
    atmosphere.close();
    asphaltChunks.clear();
    prefetch.clear();
    distant.geometry.dispose();
    distant.material.dispose();
    atlas.dispose();
    for (const m of Object.values(mats).flat()) m.dispose();
  };
  const station = drive.location?.s ?? drive.spawn.s;
  stream(station, position ?? drive.at(station));
  // Start after the street tiles are queued. The optional skyline never
  // delays spawning, and mounted tiles retain sole ownership of collisions.
  if (!aircraft) scene.userData.enableAirlinerHorizon();
  scene.userData.prepareDaylight?.(scene);
  return scene;
}
