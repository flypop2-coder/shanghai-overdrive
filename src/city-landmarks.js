import { addNanjingLandmarkFrontages } from './nanjing-landmark.js';
import { finishWukangMansion } from './wukang-mansion-finish.js';
import { openHotelPodium } from './peace-hotel.js';
import {hongqiaoFieldEntry,loadHongqiaoField} from './hongqiao-venue.js';
import { loadCampus } from './fengxian-site.js';
import { loadLianhuaCampus } from './lianhua-site.js';
import { addBuildingWalls } from './walk-surfaces.js';
import * as T from 'three';
import { pvgVenues, pvgNativeHalls, loadPvgPart } from './pvg-venue.js';
import { getCity, getCourse } from './course.js';
import { loadAsphalt, asphaltMaterial } from './road-surface.js';
import { loadRoadside } from './roadside.js';
import { acquireLandmark, instantiateLandmark, isSurveyEntry, landmarkURL, osmID } from './landmark-model.js';
import { isSurveyedBuilding } from './surveyed-buildings.js';
export { landmarkCatalog } from './landmark-model.js';
import { landmarkLighting } from './lujiazui-landmark-materials.js';
import { importedFacadeLighting } from './imported-facade-night.js';
import { acquireSurveyBuildings, loadShanghaiSurfaces, podiumDetailRange } from './shanghai-architecture.js';
import { addShanghaiStreets, streetJunctions } from './shanghai-streets.js';
import { flightTextureUploads } from './flight-texture-upload.js';
import { staticScenery } from './city-geometry.js';
import { spatialStream } from './scene-stream.js';

const campusLoaders = new Map([
  ['fengxian-campus', loadCampus],
  ['sta-lianhua-campus', loadLianhuaCampus],
]);

export const boxDistance = ([l,t,r,b], x, z) =>
  Math.hypot(Math.max(l-x, 0, x-r), Math.max(t-z, 0, z-b));
export const isSharedLandmark = (e) => e.kind === 'hengfu-landmark' || e.waterfrontDistrict || isSurveyEntry(e) || e.url?.startsWith('assets/shanghai/');

// OSM way 123 and relation 123 are distinct. Group the lightweight geometry
// by the asset(s) that replace it, so loading a block doesn't add a draw per house.
export function replacementGroups(entries) {
  const owners = new Map(), buckets = new Map(), byId = new Map(), byEntry = new Map();
  for (const e of entries) {
    if (e.role === 'bridge') owners.set('bridge/'+e.id, [e.id]);
    for (const source of e.replaceIds ?? []) {
      const id = osmID(source);
      if (!owners.has(id)) owners.set(id, []);
      owners.get(id).push(e.id);
    }
  }
  for (const [id, entries] of owners) {
    const keys = [...new Set(entries)].sort(), key = keys.join('|');
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {active: 0, objects: new Set()};
      buckets.set(key, bucket);
      for (const entry of keys) {
        if (!byEntry.has(entry)) byEntry.set(entry, []);
        byEntry.get(entry).push(bucket);
      }
    }
    byId.set(id, bucket);
  }
  return {
    forId(id) { return byId.get(osmID(id)); },
    forBridge(id) { return byId.get('bridge/'+id); },
    bind(bucket, object) {
      bucket.objects.add(object);
      object.visible = !bucket.active;
      return () => bucket.objects.delete(object);
    },
    toggle(entry, delta) {
      for (const bucket of byEntry.get(entry) ?? []) {
        bucket.active += delta;
        for (const object of bucket.objects) object.visible = !bucket.active;
      }
    },
  };
}

// The Bund's raised promenade and steps plus Lujiazui's actual pedestrian
// decks. Vehicular roads and the Waibaidu truss have their own measured meshes.
const pedestrianEntry = {
  id: 'bund-pedestrian-streets', bounds: [-1293.2,-2223.9,1521.4,-266.9], radius: 950,
};
async function loadWalks(night, wanted, lighting) {
  const [data, course, city] = await Promise.all([loadShanghaiSurfaces(), getCourse(), getCity()]);
  if (!wanted()) return null;
  const kit = await loadRoadside(course);
  if (!wanted()) return null;
  const group = new T.Group();
  const junctions = streetJunctions(data.survey, course);
  const streets = addShanghaiStreets(group, data.survey, course, junctions, city.water, lighting, kit.plan, kit.maps, null,
    { pedestrianOnly: true, night });
  return {group, setNight: streets.userData.setNight, release() {
    const materials = new Set(), textures = new Set();
    group.traverse((o) => {
      o.geometry?.dispose();
      if (o.isInstancedMesh) o.dispose();
      if (o.material) for (const m of [].concat(o.material)) materials.add(m);
    });
    for (const m of materials) {
      if (m.map && !m.map.userData.streetLibrary) textures.add(m.map);
      m.dispose();
    }
    for (const t of textures) t.dispose();
  }};
}
async function loadArchitecture(entry, night, wanted) {
  const data = await loadShanghaiSurfaces();
  if (!wanted()) return null;
  return acquireSurveyBuildings(data, entry, night);
}
async function loadModel(e, night, wanted, streetLighting) {
  const asset = await acquireLandmark(landmarkURL(e));
  if (!wanted()) { asset.release(); return null; }
  const group = instantiateLandmark(e, asset.original);
  if(e.id==='bund-podium') openHotelPodium(group.children[0]);
  let imported, asphalt;
  try {
    if (e.role==='bridge') asphalt = await loadAsphalt();
    imported = await importedFacadeLighting([group]);
  } catch (error) {
    asset.release();
    throw error;
  }
  if (!wanted()) { imported?.dispose(); asset.release(); return null; }
  const bridgeMaterials=new Map(), decks=[];
  let dayDeck;
  const replaceDeck = mat => mat.name==='沥青桥面' ? dayDeck : mat;
  const bridgeReceiver=material=>{
    if (!['沥青桥面','桥面标线','检修道'].includes(material.name)) return material;
    if (!bridgeMaterials.has(material)) {
      const local=material.clone();
      streetLighting.bindSurface(local);
      bridgeMaterials.set(material,local);
    }
    return bridgeMaterials.get(material);
  };
  group.traverse((o) => {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    o.castShadow = !o.userData.internalCurtainPart;
    if (e.role==='bridge') {
      if (streetLighting) o.material=Array.isArray(o.material)?o.material.map(bridgeReceiver):bridgeReceiver(o.material);
      if ([].concat(o.material).some(mat => mat.name==='沥青桥面')) {
        if (!dayDeck) {
          dayDeck=asphaltMaterial(asphalt);
          dayDeck.userData.walkSurface='asphalt';
          streetLighting?.bindSurface(dayDeck);
        }
        decks.push([o,o.material,Array.isArray(o.material)?o.material.map(replaceDeck):dayDeck]);
      }
    }
  });
  const lighting = landmarkLighting(group, night, e.finish === 'pudong' || isSurveyedBuilding(e), e.kind === 'yanan-landmark' || e.kind === 'hengfu-landmark' || e.kind === 'huashan-frontage');
  const frontages = addNanjingLandmarkFrontages(e,group,night);
  const normandie = finishWukangMansion(e,group,night);
  const deckTime = night => {
    for (const [mesh,evening,day] of decks) mesh.material=night ? evening : day;
  };
  deckTime(night);
  imported?.setNight(night);
  const update = e.id === 'bund-podium' ? podiumDetailRange(group.children[0],e.radius) : undefined;
  staticScenery(group);
  return {group, update, setNight(value) {
    deckTime(value);
    frontages?.setNight(value);
    normandie?.setNight(value);
    lighting.setNight(value);
    imported?.setNight(value);
  }, release() {
    imported?.dispose();
    lighting.dispose();
    frontages?.dispose();
    normandie?.dispose();
    dayDeck?.dispose();
    for(const mat of bridgeMaterials.values())mat.dispose();
    asset.release();
  }};
}
// The static garage window and moving race camera instantiate the same registered
// survey chunks and authored GLBs, including their per-instance daylight finish.
export function loadCityLandmark(entry, night, wanted, lighting) {
  return isSurveyEntry(entry) ? loadArchitecture(entry, night, wanted) :
    loadModel(entry, night, wanted, lighting);
}

export function createLandmarkStream(scene, catalog, night, acoustics, renderer, includeDistricts = true, materials, aerial=false) {
  const entries = includeDistricts ? [...catalog.filter(e=>!pvgNativeHalls.has(e.id)), pedestrianEntry, ...pvgVenues,hongqiaoFieldEntry] : catalog;
  const live = new Set();
  const replacements = replacementGroups(entries);
  const shaderCamera = new T.PerspectiveCamera();
  const parallelShaders = renderer?.extensions?.has('KHR_parallel_shader_compile');
  const upload=renderer?.initTexture && renderer.properties ? flightTextureUploads(renderer) : null;
  const stream = spatialStream(async (e, wanted) => {
    const campusLoader = campusLoaders.get(e.kind);
    const record = e.shoreScene ? await import('./pujiang-waterfront.js')
      .then(module=>wanted()?module.shoreModel(e.shoreScene,night,materials):null)
      : campusLoader ? await campusLoader(night,wanted,materials)
      : e.id===hongqiaoFieldEntry.id ? await loadHongqiaoField(night,wanted,renderer)
      : e.pvg ? await loadPvgPart(e,night,wanted,renderer)
      : e.id === pedestrianEntry.id ? await loadWalks(night, wanted, scene.userData.streetLighting)
      : await loadCityLandmark(e, night, wanted, scene.userData.streetLighting);
    if (!record) return null;
    const { group, release } = record;
    group.name = e.name || e.id;
    group.userData.cityLandmark = e.id;
    if (e.venue) group.userData.walkSurface = 'paving';
    // Approaching a bridge opens a sightline to whole blocks on the far bank.
    // Link their screen shaders during streaming, before the first visible draw.
    // Send distant facade textures to the GPU one per frame on the road
    // too. Nearby spawns keep priority over the background upload queue.
    const stageTextures=upload && (aerial || boxDistance(e.bounds,lastX,lastZ)>200);
    if ((parallelShaders || stageTextures) && wanted()) {
      try {
        record.setNight(night);
        scene.userData.prepareDaylight?.(group);
        await Promise.all([parallelShaders && renderer.compileAsync(group,shaderCamera,scene),stageTextures && upload.prepare(group,wanted)]);
      } catch (error) {
        console.warn('街景材质将在首次显示时准备', e.id, error);
      }
    }
    let mounted = false, walls = [];
    return {
      mount() {
        mounted = true;
        record.setNight(night);
        record.update?.({x:lastX,y:lastY,z:lastZ});
        live.add(record);
        scene.add(group);
        replacements.toggle(e.id, 1);
        if (acoustics && e.url?.endsWith('/site.glb')) walls = acoustics.addModel(group);
        if (acoustics && record.barriers) walls.push(...acoustics.addModel(record.barriers));
        if (acoustics && record.buildings) {
          for (const b of record.buildings) addBuildingWalls(acoustics,b.ring,b.holes ?? [],b.base ?? 0,b.height,walls);
        }
      },
      close() {
        live.delete(record);
        if (mounted) replacements.toggle(e.id, -1);
        for (const wall of walls) acoustics.remove(wall);
        group.removeFromParent();
        release();
      },
    };
  }, 4);
  let near = [], lastX = Infinity, lastY = 0, lastZ = Infinity, last = -Infinity;
  function update(p) {
    if (Math.hypot(p.x - lastX, (p.y??0)-lastY, p.z - lastZ) < 40 && performance.now() - last < 2100) return;
    lastX = p.x; lastY = p.y??0; lastZ = p.z; last = performance.now();
    for (const record of live) record.update?.(p);
    const horizon=aerial ? T.MathUtils.smoothstep(p.y??0,35,250) : 0;
    near = entries.map((e) => {
      const d = boxDistance(e.bounds, p.x, p.z);
      const priority = e.finish === 'pudong' && e.radius >= 4000 ? d * 0.45 - 550 : d;
      return {entry: e, d, priority};
    }).filter(({entry, d}) => d <= entry.radius+(entry.radius>=4000 ? 3500*horizon : 0)).sort((a,b) => a.priority - b.priority);
    stream.set(near.map(({entry}) => ({...entry, key: entry.id})));
  }
  return {
    replacements, update,
    landingReady(x,z) {
      return !near.some(({entry}) => {
        const [l,t,r,b] = entry.bounds;
        return x >= l-1 && z >= t-1 && x <= r+1 && z <= b+1 && stream.pending(entry.id);
      });
    },
    setNight(value) {
      if (night === value) return;
      night = value;
      for (const record of live) {
        record.setNight(value);
        record.update?.({x:lastX,y:lastY,z:lastZ});
      }
    },
    readyNearby() {
      const onWaterfront = boxDistance(pedestrianEntry.bounds, lastX, lastZ) < 300;
      return Promise.all(near.filter(({entry, d}) => d < 55 || (entry.shoreScene && d < 380) || (entry.role === 'campus' && d < 220) || (entry.kind === 'hengfu-landmark' && d < 165) || (entry.pvg && d<850) || (onWaterfront && (
        (isSharedLandmark(entry) && d < 380) || entry.waterfrontDistrict || entry.id === 'waterfront-bund' ||
        (entry.finish === 'pudong' && entry.radius >= 4000)
      )))
        .map(({entry}) => stream.ready(entry.id)));
    },
    suspend() { stream.set([]); near = []; last = -Infinity; lastX = lastZ = Infinity; },
    close() { stream.close();upload?.close(); },
  };
}
