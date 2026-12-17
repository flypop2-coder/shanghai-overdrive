import {prepareStreetMesh,dressStreetShader,streetKey,streetLooks} from './street-fashion.js';
import * as T from 'three';
import {nanjingWalks} from './nanjing-walks.js';
import { mapAsset } from './course.js';
import {fetchRoadSurvey,fetchSurveyBuffer} from './map-tile-json.js';
import { GameModelLoader } from './game-model-loader.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import {
  advanceWalker,
  createWalkers,
  curbCars,
  enterWalkway,
  resumeWalker,
} from './pedestrian-behavior.js';
import { createBundGround } from './pedestrian-ground.js';
import { createPose } from './pedestrian-pose.js';

const base = 'assets/routes/bund-lujiazui/people/';
let shared;
async function getJSON(file) {
  return fetchRoadSurvey(base + file, {cache:'no-cache'});
}
function detailLevels(model, entry, buffer) {
  const byGeometry = new Map();
  model.scene.updateWorldMatrix(true, true);
  model.scene.traverse((node) => {
    if (!node.isMesh) return;
    if (node.isSkinnedMesh) {
      // All clones share this rest mesh. Allow the raised hands and extended stride.
      prepareStreetMesh(node,entry.file);
      node.computeBoundingSphere();
      node.boundingSphere.radius += 0.46;
    }
    const association = model.parser.associations.get(node);
    const offsets = entry.lod?.[association?.meshes + '/' + (association?.primitives ?? 0)];
    const full = node.geometry;
    if (!offsets || !buffer || byGeometry.has(full)) return;
    const levels = [full];
    for (const [start, count, width] of offsets) {
      const geo = new T.BufferGeometry();
      for (const [key, attribute] of Object.entries(full.attributes))
        geo.setAttribute(key, attribute);
      const Type = width === 4 ? Uint32Array : Uint16Array;
      geo.setIndex(new T.BufferAttribute(new Type(buffer, start, count), 1));
      geo.boundingSphere = full.boundingSphere;
      levels.push(geo);
    }
    byGeometry.set(full, levels);
  });
  return {
    scene: model.scene,
    levels: byGeometry,
    name: entry.name,
    face: entry.face ?? entry.file,
  };
}

export function loadBundPedestrians() {
  if (!shared) {
    const loader = new GameModelLoader();
    shared = Promise.all([
      getJSON(mapAsset('walks.json')),
      getJSON('gaits.json?v=3'),
      getJSON(mapAsset('walk-ground.json')).then(createBundGround),
      Promise.all([
        getJSON('models.json'),
        fetchSurveyBuffer(base + 'lod-indices.bin', { cache: 'no-cache' })
          .catch(() => null),
      ]).then(async ([entries, buffer]) => {
        const results = await Promise.allSettled(
          entries.map((entry) =>
            loader
              .loadAsync(base + entry.file + (entry.version ? '?v=' + entry.version : ''))
              .then((model) => detailLevels(model, entry, buffer)),
          ),
        );
        const models = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
        if (!models.length) throw new Error('外滩行人模型未能加载');
        if (models.length < entries.length) shared = null;
        return models;
      }),
    ])
      .then(([paths, gaits, ground, models]) => ({
        paths: { ...paths, ground },
        gaits: gaits.clips,
        models,
      }))
      .catch((error) => {
        shared = null;
        throw error;
      });
  }
  return shared;
}

function streetClothes(original, mask, variant, textureFor) {
  const m = original.isMeshStandardMaterial
    ? original.clone()
    : new T.MeshStandardMaterial({
        color: original.color ?? 0xffffff,
        vertexColors: !!original.vertexColors,
        roughness: 0.83,
        side: original.side,
        alphaTest: original.alphaTest,
        transparent: original.transparent,
      });
  m.map = textureFor(original.map, 1536);
  m.normalMap = textureFor(original.normalMap, 768);
  m.roughnessMap = textureFor(original.roughnessMap, 768);
  m.envMapIntensity = 0.61;
  if (mask) {
    m.onBeforeCompile=shader=>dressStreetShader(shader,original,variant,false);
    m.customProgramCacheKey=()=>streetKey(original);
  }
  return m;
}

function makePhone() {
  const body = new T.Mesh(
    new T.BoxGeometry(0.152, 0.078, 0.01),
    new T.MeshStandardMaterial({
      color: 0x98a6a7,
      emissive: 0x353e40,
      metalness: 0.4,
      roughness: 0.33,
    }),
  );
  const screen = new T.Mesh(
    new T.PlaneGeometry(0.141, 0.067),
    new T.MeshBasicMaterial({ color: 0x72919c }),
  );
  screen.rotation.y = Math.PI;
  screen.position.z = -0.0052;
  body.add(screen);
  const lens = new T.Mesh(
    new T.CircleGeometry(0.0074, 12),
    new T.MeshBasicMaterial({ color: 0x18202a }),
  );
  lens.position.set(-0.057, 0.025, 0.0052);
  body.add(lens);
  const secondLens = lens.clone();
  secondLens.position.y = 0.007;
  body.add(secondLens);
  body.name = '手持手机';
  return body;
}

function makeShadow(count) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 48;
  const ctx = canvas.getContext('2d'),
    g = ctx.createRadialGradient(24, 24, 1, 24, 24, 23);
  g.addColorStop(0, 'rgba(0,0,0,.47)');
  g.addColorStop(0.45, 'rgba(0,0,0,.26)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 48, 48);
  const geometry = new T.PlaneGeometry(0.82, 0.55);
  geometry.rotateX(-Math.PI / 2);
  const map = new T.CanvasTexture(canvas);
  const mat = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const shadows = new T.InstancedMesh(geometry, mat, count);
  shadows.name = '行人脚下投影';
  shadows.frustumCulled = false;
  shadows.count = 0;
  shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return shadows;
}

export function createBundPedestrians(scene, course, data, compact) {
  const cityDrive = course.id === 'shanghai-city';
  const group = new T.Group();
  group.name = '外滩人行道';
  scene.add(group);
  const walkers = createWalkers(data.paths);
  const offset=walkers.length;
  for (const w of createWalkers({paths:nanjingWalks})) {
    w.id+=offset;
    walkers.push(w);
  }
  // Overlapping waterfront paths can be close in world space even when their
  // places in the route file are far apart. Keep the same face apart locally.
  const byFace = new Map(data.models.map((model) => [model.face, []]));
  walkers.forEach((walker) => {
    const first = (walker.id + Math.floor(walker.id / 5)) % data.models.length;
    let best = -1;
    for (let step = 0; step < data.models.length; step++) {
      const index = (first + step) % data.models.length;
      let clearance = 25 ** 2;
      for (const other of byFace.get(data.models[index].face))
        clearance = Math.min(clearance, (walker.x - other.x) ** 2 + (walker.z - other.z) ** 2);
      if (clearance > best) {
        best = clearance;
        walker.model = index;
      }
      if (clearance === 25 ** 2) break;
    }
    byFace.get(data.models[walker.model].face).push(walker);
  });
  const limit = compact ? 19 : 27,
    radius = compact ? 102 : 128;
  const shadows = makeShadow(limit),
    shadowPose = new T.Object3D();
  group.add(shadows);
  const phone = makePhone(),
    materials = new Map();
  const actors = new Map(),
    pool = data.models.map(() => []),
    all = [];
  let clock = 0,
    nextSelection = 0,
    previousStation = Infinity;

  const mobileTextures = new Map();
  function textureFor(texture, limit) {
    if (!compact || !texture || Math.max(texture.image.width, texture.image.height) <= limit)
      return texture ?? null;
    if (!mobileTextures.has(texture)) {
      const canvas = document.createElement('canvas'),
        ratio = limit / Math.max(texture.image.width, texture.image.height);
      canvas.width = Math.round(texture.image.width * ratio);
      canvas.height = Math.round(texture.image.height * ratio);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(texture.image, 0, 0, canvas.width, canvas.height);
      const reduced = texture.clone();
      reduced.source = new T.Source(canvas);
      reduced.needsUpdate = true;
      mobileTextures.set(texture, reduced);
    }
    return mobileTextures.get(texture);
  }
  function makeActor(model) {
    const root = new T.Group(),
      source = data.models[model],
      skin = cloneRig(source.scene);
    const handset = phone.clone();
    handset.visible = false;
    root.add(skin, handset);
    group.add(root);
    root.updateWorldMatrix(true, true);
    const parts = [];
    skin.traverse((n) => {
      if (!n.isMesh) return;
      const original = Array.isArray(n.material) ? n.material : [n.material];
      parts.push({
        mesh: n,
        original,
        levels: source.levels.get(n.geometry) ?? [n.geometry],
        mask: !!n.geometry.getAttribute('_showCloth'),
      });
      n.castShadow = false;
    });
    const actor = {
      root,
      parts,
      pose: createPose(root, handset, data.gaits),
      model,
      nextPose: -1,
      source,
    };
    all.push(actor);
    return actor;
  }
  function attach(w) {
    const model = w.model,
      actor = pool[model].pop() ?? makeActor(model);
    const variant = Math.floor(w.style * streetLooks.length);
    for (const part of actor.parts) {
      const tinted = part.original.map((original) => {
        const key = original.uuid + '-' + Number(part.mask) + '-' + (part.mask ? variant : 0);
        if (!materials.has(key))
          materials.set(key, streetClothes(original, part.mask, variant, textureFor));
        return materials.get(key);
      });
      part.mesh.material = tinted.length === 1 ? tinted[0] : tinted;
    }
    actor.root.visible = true;
    actor.root.name = '行人 ' + w.id;
    actor.root.userData.outfit = actor.source.name;
    actor.root.scale.setScalar(w.scale);
    w.stride = actor.pose.stride(w.gaitIndex) * w.scale;
    actor.pose.reset();
    actor.root.userData.pedestrian = w;
    actor.nextPose = -1;
    actors.set(w, actor);
  }
  const frustum = new T.Frustum(),
    projection = new T.Matrix4(),
    silhouette = new T.Sphere(new T.Vector3(), 0.98);
  const nearbyWalkers = new Map();
  function headway(w) {
    let space = Infinity;
    for (const other of nearbyWalkers.get(w.path) ?? []) {
      if (other === w || other.direction !== w.direction) continue;
      const ahead = (other.distance - w.distance) * w.direction;
      if (ahead > 0 || (ahead === 0 && other.id < w.id))
        space = Math.min(space, Math.max(0, ahead - 0.9));
    }
    return space;
  }
  function observable(x, y, z, camera, radius) {
    const sq = (camera.position.x - x) ** 2 + (camera.position.z - z) ** 2;
    if (sq < 11 ** 2) return true;
    if (sq > (radius + 10) ** 2) return false;
    silhouette.center.set(x, y + 0.85, z);
    return frustum.intersectsSphere(silhouette);
  }
  function refresh(player, quality, camera, cars, frameStart) {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const choices = [];
    nearbyWalkers.clear();
    for (const w of walkers) {
      const [lo, hi] = w.path.station;
      if (w.path.bounds) {
        const [left,top,right,bottom]=w.path.bounds;
        if (camera.position.x<left-radius || camera.position.x>right+radius ||
            camera.position.z<top-radius || camera.position.z>bottom+radius) continue;
      } else if ((!cityDrive || course.active.id === 'bund-lujiazui') &&
          (player.d < lo - radius - 8 || player.d > hi + radius + 8)) continue;
      const elapsed = frameStart - w.simulatedAt;
      if (!actors.has(w) && elapsed > 0) {
        const close = (player.x - w.x) ** 2 + (player.z - w.z) ** 2 < (radius + 12) ** 2;
        if (close && elapsed < 0.65) advanceWalker(w, elapsed, cars);
        else resumeWalker(w, elapsed);
        w.simulatedAt = frameStart;
      }
      // Leave a real destination only while both the departure and the new
      // entrance are off camera. Visible travellers never jump back to the start.
      if (!w.turn && w.arrival > 7 + w.style * 9) {
        const gate = w.direction > 0 ? w.path.points[0] : w.path.points.at(-1);
        if (!observable(w.x, w.y, w.z, camera, radius) && !observable(...gate, camera, radius)) {
          enterWalkway(w);
          actors.get(w)?.pose.reset();
        }
      }
      const dist = (player.x - w.x) ** 2 + (player.z - w.z) ** 2;
      if (dist < (radius + 8) ** 2) {
        if (!nearbyWalkers.has(w.path)) nearbyWalkers.set(w.path, []);
        nearbyWalkers.get(w.path).push(w);
      }
      if (dist < radius * radius) {
        silhouette.center.set(w.x, w.y + 0.83, w.z);
        choices.push([dist - (actors.has(w) ? 22 : 0), w, frustum.intersectsSphere(silhouette)]);
      }
    }
    choices.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id);
    const currentLimit = quality < 0.9 ? Math.ceil(limit * 0.76) : limit;
    const chosen = new Set();
    // Keep people around the car as the manual camera turns, and give each
    // sidewalk screen space ahead even within a narrow portrait field of view.
    for (const [, w] of choices.slice(0, Math.floor(currentLimit * 0.37))) chosen.add(w);
    for (const side of [-1, 1]) {
      let visible = 0;
      for (const [, w, onScreen] of choices)
        if (onScreen && w.path.side === side) {
          chosen.add(w);
          if (++visible === 3) break;
        }
    }
    for (const [, w, onScreen] of choices) {
      if (chosen.size >= Math.ceil(currentLimit * 0.84)) break;
      if (onScreen) chosen.add(w);
    }
    for (const [, w] of choices) {
      if (chosen.size >= currentLimit) break;
      chosen.add(w);
    }
    for (const [w, actor] of actors)
      if (!chosen.has(w)) {
        actors.delete(w);
        actor.root.visible = false;
        pool[actor.model].push(actor);
      }
    for (const w of chosen) if (!actors.has(w)) attach(w);
  }
  return {
    setEnabled(enabled){group.visible=enabled;nextSelection=0;},
    update(dt, racers, quality, camera) {
      if(!group.visible)return;
      clock += dt;
      const player = racers[0];
      const cars = cityDrive && course.active.id !== 'bund-lujiazui' ? [] : curbCars(course, racers);
      if (clock >= nextSelection || Math.abs(player.d - previousStation) > 6) {
        nextSelection = clock + 0.25;
        previousStation = player.d;
        refresh(player, quality, camera, cars, clock - dt);
      }
      let index = 0;
      for (const [w, actor] of actors) {
        advanceWalker(w, dt, cars, headway(w));
        w.simulatedAt = clock;
        const sq = (camera.position.x - w.x) ** 2 + (camera.position.z - w.z) ** 2;
        const level =
          sq < (quality < 0.9 ? 12 : 16) ** 2 ? 0 : sq < (quality < 0.9 ? 34 : 44) ** 2 ? 1 : 2;
        if (level !== actor.detail) {
          actor.detail = level;
          for (const part of actor.parts) part.mesh.geometry = part.levels[level] ?? part.levels[0];
        }
        const heightChange = Math.abs(w.y - actor.root.position.y);
        actor.root.position.set(w.x, w.y, w.z);
        actor.root.rotation.y = w.heading;
        const poseInterval =
          sq < 25 ** 2 || (sq < 48 ** 2 && Math.abs(w.yawRate) > 0.25)
            ? 0
            : sq < 49 ** 2
              ? 1 / 30
              : 1 / 16;
        if (!poseInterval || heightChange > 0.009 || clock >= actor.nextPose) {
          actor.pose(w, clock);
          actor.nextPose = poseInterval
            ? clock + poseInterval - (Math.max(0, clock - actor.nextPose) % poseInterval)
            : clock;
        }
        shadowPose.position.copy(actor.root.position);
        shadowPose.position.y += 0.012;
        shadowPose.rotation.y = actor.root.rotation.y;
        shadowPose.scale.setScalar(w.scale);
        shadowPose.updateMatrix();
        shadows.setMatrixAt(index++, shadowPose.matrix);
      }
      shadows.count = index;
      if (index) shadows.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      scene.remove(group);
      for (const a of all) {
        const skeletons = new Set(
          a.parts.filter((p) => p.mesh.isSkinnedMesh).map((p) => p.mesh.skeleton),
        );
        skeletons.forEach((s) => s.dispose());
      }
      for (const m of materials.values()) m.dispose();
      for (const texture of mobileTextures.values()) texture.dispose();
      phone.traverse((n) => {
        if (n.isMesh) {
          n.geometry.dispose();
          n.material.dispose();
        }
      });
      shadows.material.map.dispose();
      shadows.material.dispose();
      shadows.geometry.dispose();
      shadows.dispose();
      group.clear();
      actors.clear();
    },
  };
}
