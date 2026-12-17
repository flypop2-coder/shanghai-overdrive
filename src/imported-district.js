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
    spec.roads ? loader.loadAsync(mapAsset(root + spec.roads)) : null,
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
  let lastX = Infinity,
    lastZ = Infinity;
  return {
    replacements,
    hasRoadSurface: !!data.road,
    roadRemainders: data.network?.roadRemainders ?? {},
    setNight(value) { data.facadeLighting?.setNight(value); },
    dispose() { data.facadeLighting?.dispose(); },
    update({ x, z }) {
      if (Math.hypot(x - lastX, z - lastZ) < 50) return;
      lastX = x;
      lastZ = z;
      const show=[],hide=[];
      for (const entry of chunks) {
        const {chunk,box,range}=entry;
        const dx = Math.max(0, box.min.x - x, x - box.max.x);
        const dz = Math.max(0, box.min.z - z, z - box.max.z);
        const visible = dx * dx + dz * dz < range * range;
        if (visible!==entry.registered) {
          (visible ? show : hide).push(...entry.asphalt);
          entry.registered=visible;
        }
        if (chunk.visible !== visible) {
          chunk.visible = visible;
          surfacesChanged(scene);
        }
      }
      pavement?.setAuthored(show,hide);
    },
  };
}
