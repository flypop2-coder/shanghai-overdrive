import { registerStreetWalls } from './hengfu-wall-registration.js';
import { Group } from 'three';
import {loadTowerAssembly} from './shanghai-tower-frame.js';
import { GameModelLoader } from './game-model-loader.js';
export { landmarkCatalog } from './landmark-catalog.js';
export const isSurveyEntry = (e) => e.runtime === 'shanghai-waterfront' || /^waterfront-(bund|pudong)/.test(e.id);
export const osmID = (id) => typeof id === 'string' && /^[wr]\d+$/.test(id)
  ? Number(id.slice(1)) * (id[0] === 'r' ? -1 : 1) : Number(id);
export const surveyID = (id) => osmID(id) < 0 ? 'r' + -osmID(id) : 'w' + osmID(id);
export const landmarkURL = e => (e.yananVariant ?? e.url) + (e.revision ? '?v='+e.revision : '');

// Place the registered roots, preserving local transforms inside the source GLB.
export function instantiateLandmark(entry, source) {
  const group = new Group();
  for (const part of entry.roots ? entry.roots.map(i => source.children[i]) : [source])
    group.add(part.clone(true));
  group.traverse(node=>{
    if(node.isMesh && !node.customDepthMaterial)node.onBeforeShadow=landmarkDepth;
  });
  group.position.fromArray(entry.position ?? [0, 0, 0]);
  group.rotation.y = entry.rotationY ?? 0;
  if (Array.isArray(entry.scale)) group.scale.fromArray(entry.scale);
  else group.scale.setScalar(entry.scale ?? 1);
  group.name = entry.name || entry.id;
  group.userData.cityLandmark = entry.id;
  if (entry.role === 'bridge') group.userData.walkSurface = 'paving';
  else if (entry.role !== 'detail') group.userData.flightStructure = true;
  return group;
}

// Three reuses a single depth material for opaque meshes. Its sampler
// uniforms can otherwise retain the last GLB's bitmap after a district
// unloads. The renderer copies the current mesh maps before every shadow
// draw, so only strip colour maps from opaque, unmasked shadow passes.
function landmarkDepth(renderer,object,camera,shadowCamera,geometry,depth) {
  if (!depth.isMeshDepthMaterial || depth.alphaTest>0 || depth.alphaHash) return;
  depth.map=null;
}

// Subtrees in a catalog often share one GLB. Geometry and image bitmaps
// remain valid until both the city and the race release their last instance.
const files = new Map();
export async function acquireLandmark(url) {
  const key = url.split('?')[0];
  let record = files.get(key);
  if (!record) {
    const source=new GameModelLoader().loadAsync(url);
    const loaded=key.endsWith('/shanghai-tower.glb')?loadTowerAssembly(source):source;
    record = { users: 0, promise: loaded.then((g) => registerStreetWalls(g.scene,url)) };
    files.set(key, record);
  }
  record.users++;
  let original;
  try { original = await record.promise; }
  catch (error) {
    if (!--record.users) files.delete(key);
    throw error;
  }
  let held = true;
  return {
    original,
    release() {
      if (!held) return;
      held = false;
      if (--record.users) return;
      files.delete(key);
      const geometry = new Set(), materials = new Set(), textures = new Set();
      original.traverse((part) => {
        if (!part.isMesh) return;
        geometry.add(part.geometry);
        for (const m of [].concat(part.material)) materials.add(m);
      });
      for (const m of materials) {
        for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
        m.dispose();
      }
      for (const g of geometry) g.dispose();
      for (const t of textures) {
        t.dispose();
        t.source?.data?.close?.();
      }
    },
  };
}
