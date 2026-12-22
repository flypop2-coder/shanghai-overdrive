import {nextRaceFrame} from './race-loop.js';
import {drapeGroundTriangle,streetDatum} from './street-elevation.js';
import {finishWork} from './map-work.js';
import { staticScenery } from './city-geometry.js';
import { registerStreetWalls } from './hengfu-wall-registration.js';
import yananVariants from './yanan-native-variants.json' with { type: 'json' };
import * as T from 'three';
import { mapAsset } from './course.js';
import { surfacesChanged } from './walk-surfaces.js';

// The district assets are in the course's metre-based coordinate system. Each
// direct child is a spatial chunk, including its buildings' original materials.
export async function loadDistrict(root, spec, loader) {
  if (!spec) return null;
  const [network, road, frontages, buildings, structures] = await Promise.all([
    spec.roadIndex
      ? fetch(mapAsset(root + spec.roadIndex)).then((r) => {
          if (!r.ok) throw new Error('街区路网载入失败');
          return r.json();
        })
      : null,
    spec.roads ? loader.loadAsync(mapAsset(root + spec.roads)).then(prepareDistrictRoads) : null,
    spec.facades ? loader.loadAsync(root + spec.facades) : null,
    Promise.all(spec.buildings.map((name) => loader.loadAsync(yananVariants[root + name] ?? root + name))),
    Promise.all((spec.structures ?? []).map((name) => loader.loadAsync(root + name))),
  ]);
  return {
    road: road?.scene,
    frontages: frontages ? registerStreetWalls(frontages.scene,root+spec.facades) : null,
    buildings: buildings.map((g,i) => registerStreetWalls(g.scene,yananVariants[root+spec.buildings[i]] ?? root+spec.buildings[i])),
    structures: structures.map((g) => g.scene),
    network,
  };
}

// Let the road work overlap loading the other district models. No geometry
// changes are needed once a street becomes visible during the race.
async function prepareDistrictRoads(model){
  const parts=[];
  model.scene.traverse(part=>{if(part.isMesh)parts.push(part);});
  let start=performance.now();
  for(const part of parts){
    gradeDistrictStreet(part);
    if(performance.now()-start>4 && typeof document!=='undefined'){
      await nextRaceFrame();
      start=performance.now();
    }
  }
  return model;
}

// The Jing'an GLB stores each street in translated local coordinates.
// Keep the original world-space UV scale from import_jingan_roads.py.
// Refit only its flat city layers, once before registering the chunk bounds.
export function gradeDistrictStreet(mesh){
  const name=mesh.material.name,walk=name==='City paving';
  if(!walk && name!=='City asphalt')return;
  const geometry=mesh.geometry,points=geometry.getAttribute('position');
  const index=geometry.index,origin=mesh.position,scale=walk?3:6;
  const vertices=[],uv=[],indices=[],keys=new Map();
  const point=i=>[origin.x+points.getX(i),streetDatum+(walk ? .03 : 0),origin.z+points.getZ(i)];
  function add([x,y,z]){
    const key=x+','+z;
    let j=keys.get(key);
    if(j==null){
      j=vertices.length/3;
      keys.set(key,j);
      vertices.push(x-origin.x,y-origin.y,z-origin.z);
      uv.push(x/scale,z/scale);
    }
    indices.push(j);
  }
  const target={tri(a,b,c){add(a);add(b);add(c);}};
  for(let i=0;i<index.count;i+=3)
    drapeGroundTriangle(target,point(index.getX(i)),point(index.getX(i+1)),point(index.getX(i+2)));
  geometry.setIndex(indices);
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.deleteAttribute('normal');
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

export function installDistrict(scene, data, roadMaterial, paving, raceMaterial = roadMaterial, pavement) {
  if (!data) return null;
  const replacements = new Set();
  const chunks = [];
  const roadMaterials = data.road
    ? {
        'Race asphalt': raceMaterial,
        'City asphalt': roadMaterial,
        'City paving': new T.MeshLambertMaterial({ map: paving, color: 0xe0dcd5 }),
      }
    : {};
  const originalRoadMaterials = new Set();
  if (roadMaterials['City paving']) scene.userData.streetLighting?.bindSurface(roadMaterials['City paving']);
  function mount(group, isRoad) {
    group.userData.flightStructure = true;
    scene.add(staticScenery(group));
    group.updateWorldMatrix(true, true);
    for (const chunk of group.children) {
      const box = new T.Box3().setFromObject(chunk);
      if (box.isEmpty()) continue;
      // Keep the tall Nanjing Road skyline in sight from adjoining streets.
      const range = isRoad ? 800 : Math.min(3500, 960 + 11 * box.max.y);
      const asphalt=[];
      chunks.push({chunk,box,range,asphalt,registered:false});
      chunk.traverse((part) => {
        if (!part.isMesh) return;
        part.castShadow = !isRoad;
        part.receiveShadow = true;
        if (isRoad) {
          const old = part.material;
          originalRoadMaterials.add(old);
          if (old.name==='Race asphalt' || old.name==='City asphalt') asphalt.push(part);
          part.material = roadMaterials[old.name];
        }
      });
    }
  }
  if (data.road) mount(data.road, true);
  for (const group of data.buildings) {
    for (const id of group.userData.osmReplacementIds ?? []) replacements.add(id);
    mount(group, false);
  }
  for (const group of data.structures) mount(group, false);
  if (data.frontages) mount(data.frontages, false);
  originalRoadMaterials.forEach((m) => m.dispose());
  data.facadeLighting?.setNight(!!scene.userData.night);
  let cancelRoads;
  function visibility(chunk,visible) {
    if(chunk.visible===visible)return;
    chunk.visible=visible;
    surfacesChanged(scene);
  }
  function* swapRoads(changes) {
    const show=[],hide=[];
    for(const [entry,visible] of changes)(visible ? show : hide).push(...entry.asphalt);
    if(pavement)yield* pavement.authoredSteps(show,hide);
    for(const [entry,visible] of changes){
      entry.registered=visible;
      visibility(entry.chunk,visible);
    }
    cancelRoads=null;
  }
  let lastX = Infinity,
    lastZ = Infinity;
  return {
    replacements,
    hasRoadSurface: !!data.road,
    roadRemainders: data.network?.roadRemainders ?? {},
    setNight(value) { data.facadeLighting?.setNight(value); },
    dispose() { data.facadeLighting?.dispose(); },
    suspend() { cancelRoads?.(); cancelRoads=null; lastX=Infinity; },
    update({ x, z },work) {
      if (Math.hypot(x - lastX, z - lastZ) < 50) return;
      lastX = x;
      lastZ = z;
      const changes=[];
      for (const entry of chunks) {
        const {chunk,box,range}=entry;
        const dx = Math.max(0, box.min.x - x, x - box.max.x);
        const dz = Math.max(0, box.min.z - z, z - box.max.z);
        // Allow time for the overlap cuts before a road enters its draw range.
        const reach=range+(entry.asphalt.length ? (entry.registered ? 180 : 120) : 0);
        const visible = dx * dx + dz * dz < reach * reach;
        if(!entry.asphalt.length || !work)visibility(chunk,visible);
        if(entry.asphalt.length && visible!==entry.registered)changes.push([entry,visible]);
      }
      cancelRoads?.();
      cancelRoads=null;
      if(!changes.length)return;
      if(work)cancelRoads=work.add(swapRoads(changes));
      else finishWork(swapRoads(changes));
    },
  };
}
