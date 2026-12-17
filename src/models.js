import * as THREE from 'three';
import { GameModelLoader } from './game-model-loader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { vehicleAsset, x2SpinDirections } from './fleet.js';
import { mountCockpitWheel, prepareCockpitWheel, turnCockpitWheel } from './cockpit-wheel.js';
import {
  bodyFinish,
  allowPaintOverride,
  streetFinish,
  garageEnvironment,
  isWindow,
} from './car-finish.js';

const models = new Map(),
  metas = new Map(),
  users = new Map();
let renderer, lightMap, shadowTexture;
export function metadata(id) {
  if (!metas.has(id))
    metas.set(
      id,
      fetch(vehicleAsset(id, 'json'))
        .then((r) => {
          if (!r.ok) throw Error('模型资料读取失败');
          return r.json();
        })
        .catch((e) => {
          metas.delete(id);
          throw e;
        }),
    );
  return metas.get(id);
}
export function rendererAt(host) {
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    lightMap = garageEnvironment(renderer);
  }
  host.appendChild(renderer.domElement);
  renderer.setClearColor(0x11151b, 0);
  const logicalSize = new THREE.Vector2();
  const resize = (pixelRatioLimit = 1.55) => {
    const w = Math.max(1, host.clientWidth),
      h = Math.max(1, host.clientHeight);
    const ratio = Math.min(window.devicePixelRatio || 1, pixelRatioLimit, Math.sqrt(1950000 / (w * h)));
    renderer.getSize(logicalSize);
    if (logicalSize.x !== w || logicalSize.y !== h || renderer.getPixelRatio() !== ratio)
      renderer.setDrawingBufferSize(w, h, ratio);
  };
  resize();
  return { renderer, resize, environment: lightMap.texture };
}
export function preloadCar(id) {
  if (!models.has(id))
    models.set(
      id,
      Promise.all([
        new GameModelLoader().loadAsync(vehicleAsset(id, 'glb')),
        metadata(id),
      ])
        .then(async ([asset, meta]) => {
          const finishes = new Map();
          const reflective = new Set();
          if (meta.armor) asset.scene.animations = asset.animations;
          if (meta.cabinSeats) {
            const crew = await new GameModelLoader().loadAsync(vehicleAsset(id + '-occupants', 'glb'));
            for (const [i, seat] of meta.cabinSeats.entries()) {
              const occupant = crew.scene.getObjectByName(i === 0 ? 'X2_Driver' : 'X2_Passenger');
              occupant.position.fromArray(seat.hip);
              asset.scene.add(occupant);
            }
          }
          function prepare(m) {
            if (meta.paintMaterials.includes(m.name)) {
              if (meta.preserveOriginalMaterials && !allowPaintOverride(id, m.name)) {
                reflective.add(m);
                return m;
              }
              if (!finishes.has(m)) finishes.set(m, bodyFinish(m, id));
              reflective.add(finishes.get(m));
              return finishes.get(m);
            }
            if (!meta.preserveOriginalMaterials && m.transmission > 0.01) {
              m.transmission = 0;
              m.transparent = true;
              m.opacity = 0.27;
              m.depthWrite = false;
            }
            if (isWindow(id, m.name, meta.windowMaterials)) reflective.add(m);
            return m;
          }
          asset.scene.traverse((n) => {
            if (!n.isMesh) return;
            const part = asset.parser.associations.get(n);
            if (meta.wheelNodes?.length === 4 && part?.primitives !== undefined)
              n.userData.carPrimitive = part.meshes + '/' + part.primitives;
            n.frustumCulled = false;
            n.material = Array.isArray(n.material)
              ? n.material.map(prepare)
              : prepare(n.material);
          });
          const framing = meta.rotorNodes?.length ? aircraftFraming(asset.scene) : undefined;
          const armor = meta.armor ? (await import('./iron-armor.js')).createIronArmor : undefined;
          const wheelFit = prepareCockpitWheel(asset.scene, id);
          return { scene: asset.scene, meta, reflective, framing, armor, wheelFit };
        })
        .catch((e) => {
          models.delete(id);
          throw e;
        }),
    );
  return models.get(id);
}
function releaseModel(id) {
  const count = users.get(id) - 1;
  if (count > 0) users.set(id, count);
  else users.delete(id);
  // Retain two recently visited idle models. Clones on the grid share the source
  // geometry and textures and keep them alive until that race is disposed.
  const idle = [...models.keys()].filter(key => !users.has(key));
  for (const key of idle.slice(0, Math.max(0, idle.length - 2))) {
    const pending = models.get(key);
    models.delete(key);
    pending.then(({ scene }) => {
      const geometry = new Set(), materials = new Set(), textures = new Set();
      scene.traverse(o => {
        if (!o.isMesh) return;
        geometry.add(o.geometry);
        for (const material of [].concat(o.material)) materials.add(material);
      });
      for (const m of materials) {
        for (const item of Object.values(m)) if (item?.isTexture) textures.add(item);
        m.dispose();
      }
      for (const g of geometry) g.dispose();
      for (const t of textures) { t.dispose(); t.source.data?.close?.(); }
    }, () => {});
  }
}
export function releaseCar(root) {
  if (root?.userData.releaseRival) return root.userData.releaseRival();
  const id = root?.userData.modelId;
  if (!id) return;
  delete root.userData.modelId;
  root.userData.car.rotorMotion?.dispose();
  root.userData.car.armor?.dispose();
  for (const m of root.userData.streetMaterials || []) m.dispose();
  releaseModel(id);
}
export async function createCar(id, probes) {
  users.set(id, (users.get(id) || 0) + 1);
  const pending = preloadCar(id);
  models.delete(id);
  models.set(id, pending);
  try {
    const source = await pending;
    const root = instantiateCar(source, probes);
    root.userData.modelId = id;
    return root;
  } catch (error) {
    releaseModel(id);
    throw error;
  }
}
// An aircraft's wide propeller tips and low skids occupy different heights.
// Fit the parked exhibit to its geometry throughout a full turn in the garage.
function aircraftFraming(scene) {
  scene.updateMatrixWorld(true);
  const bands = [], point = new THREE.Vector3();
  scene.traverse(n => {
    if (!n.isMesh) return;
    const positions = n.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(n.matrixWorld);
      const index = Math.max(0, Math.floor(point.y * 8));
      const band = bands[index] ??= { radius: 0, low: Infinity, high: -Infinity };
      band.radius = Math.max(band.radius, Math.hypot(point.x, point.z));
      band.low = Math.min(band.low, point.y);
      band.high = Math.max(band.high, point.y);
    }
  });
  return bands.filter(Boolean);
}

function instantiateCar({ scene, meta, reflective, framing, armor, wheelFit }, probes) {
  const model = armor ? cloneSkeleton(scene) : scene.clone(true),
    root = new THREE.Group();
  if (probes) {
    const pair = new THREE.Vector3(),
      active = {value: true},
      materials = new Map();
    for (const m of reflective) materials.set(m, streetFinish(m, probes, pair, active));
    model.traverse((n) => {
      if (!n.isMesh) return;
      n.material = Array.isArray(n.material)
        ? n.material.map((m) => materials.get(m) || m)
        : materials.get(n.material) || n.material;
    });
    root.userData.streetPair = pair;
    root.userData.setStreetReflections = (enabled) => { active.value = enabled; };
    root.userData.streetMaterials = [...materials.values()];
  }
  root.add(model);
  model.rotation.y +=
    { '+Z': Math.PI, '+X': Math.PI / 2, '-X': -Math.PI / 2, '-Z': 0 }[
      meta.front
    ] || 0;
  const box = new THREE.Box3().setFromObject(model,!!armor),
    center = box.getCenter(new THREE.Vector3());
  // Aircraft are authored about the centre of the swept rotor envelope. A
  // bounding box of stopped blades can shift with their parking angles.
  if (!meta.rotorNodes?.length) {
    model.position.x -= center.x;
    model.position.z -= center.z;
  }
  model.position.y -= box.min.y;
  if (armor) {
    const rig = armor(model,meta);
    root.userData.car = {armor:rig, dimensions:box.getSize(new THREE.Vector3()), driverEye:meta.driverEye};
    return root;
  }
  if (meta.rotorNodes?.length) {
    const driverEye = new THREE.Vector3(...meta.driverEye).add(model.position);
    model.getObjectByName('X2_Driver_Eyes')?.getWorldPosition(driverEye);
    root.userData.car = {
      dimensions: box.getSize(new THREE.Vector3()), driverEye: driverEye.toArray(),
      framing, pilotHead: model.getObjectByName('X2_Driver_Head') ?? model.getObjectByName('X2_Driver'),
      rotors: meta.rotorNodes.map(name => model.getObjectByName(name)), bladeMaterials: meta.bladeMaterials,
    };
    return root;
  }
  const tailNames=meta.taillightMaterials ?? [];
  const brakeOnly=tailNames.filter(name=>/brake|break/i.test(name));
  const brakeNames=new Set(brakeOnly.length ? brakeOnly : tailNames.filter(name=>!/reflector/i.test(name)));
  let lit=false, rearMaterials;
  function setFinishBrake(on) {
    if(lit===on || !brakeNames.size) return;
    lit=on;
    if(!rearMaterials){
      rearMaterials=new Map();
      const owned=root.userData.streetMaterials ??= [];
      function privateLamp(mat){
        if(!brakeNames.has(mat.name) || !mat.emissive) return mat;
        if(!rearMaterials.has(mat)){
          const copy=mat.clone();
          rearMaterials.set(mat,copy);owned.push(copy);
        }
        return rearMaterials.get(mat);
      }
      model.traverse(part=>{
        if(part.isMesh) part.material=Array.isArray(part.material) ? part.material.map(privateLamp) : privateLamp(part.material);
      });
    }
    for(const [base,lamp] of rearMaterials){
      lamp.emissive.copy(base.emissive);
      if(on) lamp.emissive.setRGB(1,.013,.006);
      lamp.emissiveIntensity=on ? Math.max(2.4,base.emissiveIntensity+1.5) : base.emissiveIntensity;
    }
  }
  const wheels = meta.wheelNodes.map((name) => model.getObjectByName(name));
  // Read the actual pivots after the model has been centred and turned nose-forward.
  const hub = (name) =>
    model.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  const bike = wheels.length === 2;
  const fl = hub(bike ? 'Wheel_F' : 'Wheel_FL'),
    fr = bike ? fl : hub('Wheel_FR');
  const rl = hub(bike ? 'Wheel_R' : 'Wheel_RL'),
    rr = bike ? rl : hub('Wheel_RR');
  const rearZ = (rl.z + rr.z) / 2;
  const axles = {
    wheelbase: rearZ - (fl.z + fr.z) / 2,
    rearZ,
    frontHalfTrack: (fr.x - fl.x) / 2,
    rearHalfTrack: (rr.x - rl.x) / 2,
  };
  const steering = meta.steeringNodes.map((name) => ({
    pivot: model.getObjectByName(name),
    offset: hub(name).x - (fl.x + fr.x) / 2,
  }));
  // Some complete author models use opaque glazing to achieve their exterior look.
  // A local material is shared with the moving door, without affecting other racers.
  let setCockpitGlazing;
  if (meta.cockpitHiddenMaterials?.length) {
    const names = new Set(meta.cockpitHiddenMaterials);
    const replacements = new Map();
    const owned = root.userData.streetMaterials ??= [];
    function privateGlass(material) {
      if (!names.has(material.name)) return material;
      if (!replacements.has(material)) {
        const copy = owned.includes(material) ? material : material.clone();
        if (copy !== material) owned.push(copy);
        replacements.set(material, copy);
      }
      return replacements.get(material);
    }
    model.traverse(node => {
      if (node.isMesh) node.material = Array.isArray(node.material)
        ? node.material.map(privateGlass) : privateGlass(node.material);
    });
    let inside = false;
    setCockpitGlazing = active => {
      if (inside === active) return;
      inside = active;
      for (const glass of replacements.values()) glass.visible = !active;
    };
  }
  root.userData.car = {
    dimensions: box.getSize(new THREE.Vector3()),
    setCockpitGlazing,setFinishBrake,
    driverEye: meta.driverEye,
    driverCabin: meta.driverCabin,
    driverDoorNode: meta.driverDoorNode,
    riderFit: meta.riderFit,
    bike,
    wheels,
    steering,
    steeringWheel: mountCockpitWheel(root, wheelFit),
    axles,
    radius: meta.wheelRadiusMeters,
    rearRadius: meta.rearWheelRadiusMeters || meta.wheelRadiusMeters,
    dir: meta.front === '+Z' ? 1 : -1,
  };
  return root;
}
export function spinWheels(root, speed, frontAngle, dt) {
  if (root.userData.car.spin) return root.userData.car.spin(speed, frontAngle, dt);
  const { wheels, steering, steeringWheel, axles, radius, rearRadius, dir } = root.userData.car;
  turnCockpitWheel(steeringWheel, frontAngle);
  for (let i = 0; i < wheels.length; i++) {
    const r = i < steering.length ? radius : rearRadius || radius;
    wheels[i].rotation.x = (wheels[i].rotation.x + (dir * speed * dt) / r) % (Math.PI * 2);
  }
  // Both front wheels point towards the same turning circle as the rear axle.
  const tangent = Math.tan(frontAngle);
  for (const { pivot, offset } of steering) {
    pivot.rotation.y = -Math.atan2(
      tangent,
      1 - (offset * tangent) / axles.wheelbase,
    );
  }
}

// At full RPM an animation frame spans a large part of a turn. Blend the
// actual blades into their swept area instead of strobing solid propellers.
export function spinRotors(rig, engine, dt) {
  if (!rig?.rotors || (!engine && !rig.rotorMotion)) return;
  rig.rotorMotion ??= rotorAnimation(rig.rotors, rig.bladeMaterials);
  rig.rotorMotion.update(engine, dt);
}

function rotorAnimation(rotors, bladeNames) {
  const geometry = new THREE.RingGeometry(.08, 1, 48, 10);
  const points = geometry.attributes.position;
  const colors = [];
  for (let i = 0; i < points.count; i++) {
    const r = Math.hypot(points.getX(i), points.getY(i));
    // A blade covers less of the circumference near the tip than at its root.
    const coverage = Math.min(.24, .038 / r) * (1 - THREE.MathUtils.smoothstep(r, .88, 1));
    colors.push(1, 1, 1, coverage);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  const disc = new THREE.MeshBasicMaterial({color:0x626767,vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false,opacity:0});
  const bladeMaterials = new Map();
  const changes = [];
  const discs = [];
  const point = new THREE.Vector3();
  for (const pivot of rotors) {
    let radius = 0;
    pivot.updateWorldMatrix(true, true);
    const inverse = pivot.matrixWorld.clone().invert();
    pivot.traverse(n => {
      if (!n.isMesh) return;
      const original = n.material;
      if (bladeNames && !bladeNames.includes(original.name)) return;
      const local = new THREE.Matrix4().multiplyMatrices(inverse, n.matrixWorld);
      const positions = n.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(local);
        radius = Math.max(radius, Math.hypot(point.x, point.z));
      }
      if (!bladeMaterials.has(original)) {
        const copy = original.clone();
        bladeMaterials.set(original,copy);
      }
      n.material = bladeMaterials.get(original);
      changes.push([n,original]);
    });
    if (radius > 0) {
      const swept = new THREE.Mesh(geometry,disc);
      swept.visible = false;
      swept.scale.setScalar(radius);
      swept.rotation.x = -Math.PI/2;
      pivot.add(swept);
      discs.push(swept);
    }
  }
  return {
    update(engine,dt) {
      const blur = THREE.MathUtils.smoothstep(engine?.rpm ?? 0, 240, 1200);
      for (const [i,pivot] of rotors.entries()) {
        const turn = x2SpinDirections[i] * (engine?.rotorSpeeds[i] ?? 0) * Math.PI / 30 * dt;
        pivot.rotation.y = (pivot.rotation.y + turn) % (2 * Math.PI);
      }
      for (const m of bladeMaterials.values()) {
        m.opacity = 1 - blur;
        m.transparent = blur > 0;
        m.depthWrite = blur === 0;
      }
      disc.opacity = blur;
      for (const swept of discs) swept.visible = blur > 0;
    },
    dispose() {
      for (const [n,original] of changes) n.material = original;
      discs.forEach(d => d.removeFromParent());
      for (const m of bladeMaterials.values()) m.dispose();
      geometry.dispose(); disc.dispose();
    },
  };
}
export function shadowPlane(w = 3.2, l = 5.4) {
  if (!shadowTexture) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d'),
      g = x.createRadialGradient(64, 64, 15, 64, 64, 62);
    g.addColorStop(0, 'rgba(0,0,0,.87)');
    g.addColorStop(0.48, 'rgba(0,0,0,.68)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    shadowTexture = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, l),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.025;
  return m;
}
export function showroom(host, id, onState) {
  const { renderer, resize, environment } = rendererAt(host);
  const scene = new THREE.Scene();
  scene.environment = environment;
  scene.environmentIntensity = 1;
  const camera = new THREE.PerspectiveCamera(29, 1, 0.05, 55);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.61, 0);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minDistance = 3.3;
  controls.maxDistance = 11;
  controls.minPolarAngle = 0.14;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.autoRotateSpeed = 0.58;
  let userFramed = false, fittedDistance = 7;
  controls.addEventListener('start', () => {
    userFramed = true;
    controls.autoRotate = false;
  });
  scene.add(new THREE.HemisphereLight(0xcbd9ee, 0x575666, 0.52));
  const key = new THREE.PointLight(0xffe6c7, 24, 16);
  key.position.set(-3.4, 3.8, -2.8);
  scene.add(key);
  const fill = new THREE.PointLight(0xbbd8ff, 17, 15);
  fill.position.set(3.8, 2.2, 3);
  scene.add(fill, shadowPlane(3.5, 6));
  let raf = 0,
    closed = false,
    last = performance.now(),
    object;
  const direction = new THREE.Vector3(-0.82, 0.18, -0.54).normalize();
  function fit() {
    if (!object || userFramed) return;
    const size = object.userData.car.dimensions;
    controls.target.y = size.y * 0.39;
    const radius = Math.hypot(size.x, size.z) / 2;
    const verticalSlope =
      Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.89;
    const horizontalSlope = verticalSlope * camera.aspect;
    const elevation = direction.y,
      flat = Math.sqrt(1 - elevation * elevation);
    // Fit both edges of the car's swept footprint, so auto-rotation keeps the bumper and roof in view.
    let distance = controls.minDistance;
    for (let i = 0; i < 24; i++) {
      const theta = (i * Math.PI) / 12,
        depth = radius * Math.cos(theta),
        side = radius * Math.sin(theta);
      for (const y of [-controls.target.y, size.y - controls.target.y]) {
        const towardsEye = depth * flat + y * elevation;
        const screenY = y * flat - depth * elevation;
        distance = Math.max(
          distance,
          towardsEye + Math.abs(side) / horizontalSlope,
          towardsEye + Math.abs(screenY) / verticalSlope,
        );
      }
    }
    fittedDistance=distance;
    camera.position.copy(controls.target).addScaledVector(direction, distance);
    controls.maxDistance = Math.max(11, distance * 1.6);
    controls.update();
  }
  function layout() {
    if (closed) return;
    resize();
    camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
    camera.updateProjectionMatrix();
    fit();
  }
  const observer = new ResizeObserver(layout);
  observer.observe(host);
  camera.position.copy(controls.target).addScaledVector(direction, 7);
  layout();
  controls.update();
  createCar(id)
    .then((o) => {
      if (closed) { releaseCar(o); return; }
      object = o;
      if (o.userData.car.bike) controls.minDistance = 1;
      scene.add(o);
      fit();
      onState('');
    })
    .catch(() => {
      if (!closed) onState('车模载入失败，请重新选择这辆车。');
    });
  function animate(t) {
    if (closed) return;
    const dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    controls.update(dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(animate);
  }
  raf = requestAnimationFrame(animate);
  function close() {
    closed = true;
    releaseCar(object);
    cancelAnimationFrame(raf);
    observer.disconnect();
    controls.dispose();
    if (object) scene.remove(object);
    scene.children
      .filter((x) => x.isMesh)
      .forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
      });
    renderer.domElement.remove();
  }
  function zoom(factor) {
    userFramed=true;
    controls.autoRotate=false;
    const offset=camera.position.sub(controls.target);
    offset.setLength(THREE.MathUtils.clamp(offset.length()*factor,controls.minDistance,controls.maxDistance));
    camera.position.add(controls.target);
    controls.update();
  }
  return {
    zoom,
    resetZoom() { zoom(fittedDistance / controls.getDistance()); },
    dispose: close,
    updateRotors(engine, dt, flight) {
      const rig = object?.userData.car;
      if (rig?.armor) rig.armor.update(dt,flight,Math.abs(flight?.groundSpeed || flight?.forwardSpeed || 0));
      else spinRotors(rig, engine, dt);
    },
  };
}
