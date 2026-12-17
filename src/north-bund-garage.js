import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { acquireLandmark } from './landmark-model.js';
import { applyGarageBakedLight } from './garage-baked-light.js';
import { garageModelURL, garageToLocal, northBundGarageSite as site } from './north-bund-garage-site.js';

export { garageModelURL };
const identity = new T.Matrix4();
const raisedShutter = new T.Matrix4().makeTranslation(0, -6.43, 10.60)
  .multiply(new T.Matrix4().makeRotationX(-Math.PI / 2));
const shellPart = /^(Floor slabs|Foundation|Door roller|Door tracks|Shutter |Roof deck|Side walls|Window (frame|sill|masonry)|Glazing|Riverside terrace|Quay rails|Diffuse ceiling panels|Display table|Wall infill)/;

const apron = site.outdoorDriveway.map(p => garageToLocal(...p));
// The ground-level Gaoyang access is 2.5 cm above the common city datum.
const apronHeight = z => (0.025 - site.floorY) *
  T.MathUtils.clamp((z - site.door.z) / (apron[0][1] - site.door.z), 0, 1);

function apronStrip(left, right, outerLeft = 0, outerRight = 0) {
  const positions = [], uv = [], indices = [];
  for (let i = 0; i < apron.length; i++) {
    const [x, z] = apron[i];
    const prev = apron[Math.max(0, i - 1)], next = apron[Math.min(i + 1, apron.length - 1)];
    const dx = next[0] - prev[0], dz = next[1] - prev[1], length = Math.hypot(dx, dz);
    for (const [offset, drop] of [[left, outerLeft], [right, outerRight]]) {
      const px = x - dz * offset / length, pz = z + dx * offset / length;
      positions.push(px, apronHeight(pz) - drop, pz);
      uv.push(px / 4, pz / 4);
    }
    if (i) {
      const a = (i - 1) * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function plaqueTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 224;
  const g = canvas.getContext('2d');
  g.fillStyle = '#303a38';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#eceae0';
  g.font = '600 92px "PingFang SC", "Microsoft YaHei", sans-serif';
  g.fillText('北外滩车库', 47, 112);
  g.font = '500 35px Arial, sans-serif';
  g.fillStyle = '#d2c6ab';
  g.fillText('N O R T H   B U N D    /    G A R A G E', 51, 182);
  // Port signage uses a high-contrast bay number legible from the approach.
  g.fillRect(811, 35, 2, 154);
  g.fillStyle = '#eceae0';
  g.font = '500 91px "Arial Narrow", Arial, sans-serif';
  g.fillText('01', 853, 145);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export async function loadGarageBuilding({ night = false, local = false, wanted = () => true } = {}) {
  const asset = await acquireLandmark(garageModelURL);
  if (!wanted()) {
    asset.release();
    return null;
  }
  const group = new T.Group(), near = new T.Group(), detailLOD = new T.LOD();
  group.name = site.name;
  if (!local) {
    group.position.set(site.origin[0], site.floorY, site.origin[1]);
    group.rotation.y = site.rotationY;
  }
  group.userData.cityLandmark = site.id;
  near.name = '车库室内陈设和工作灯';
  detailLOD.addLevel(near, 0);
  detailLOD.addLevel(new T.Group(), 98, 0.12);
  group.add(detailLOD);

  const materials = new Set(), ownedGeometry = new Set(), ownedTextures = new Set();
  const batches = new Map(), sharedFinish = new Map();
  function dispose() {
    group.removeFromParent();
    group.clear();
    for (const g of ownedGeometry) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of ownedTextures) t.dispose();
    ownedGeometry.clear();
    materials.clear();
    ownedTextures.clear();
    asset.release();
  }
  function finish(source) {
    if (sharedFinish.has(source)) return sharedFinish.get(source);
    const m = source.clone();
    applyGarageBakedLight(m);
    if (m.map) m.map.anisotropy = Math.max(m.map.anisotropy, 4);
    if (m.name === 'Warm white mineral plaster') {
      m.map = null;
      m.color.set(0xf7f7f4);
      m.normalScale.multiplyScalar(.5);
      m.emissive.set(0xffffff);
    } else if (m.name === 'Silk white wall panels' || m.name === 'Porcelain white enamel') {
      m.color.set(0xfafaf7);
      m.emissive.set(0xffffff);
    }
    if (m.name === 'Low-iron window glass') {
      m.transparent = true;
      m.side = T.FrontSide;
      m.color.set(0xeaf2f0);
      m.metalness = 0.75;
      m.roughness = 0.10;
      m.opacity = 0.045;
      m.depthWrite = false;
      m.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <alphamap_fragment>',
          `#include <alphamap_fragment>
           vec3 paneNormal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
           float incidence = abs(dot(normalize(vViewPosition), paneNormal));
           diffuseColor.a = .045 + .81 * pow(1. - incidence, 5.);`);
      };
      m.customProgramCacheKey = () => 'north-bund-city-glass';
    }
    materials.add(m);
    sharedFinish.set(source, m);
    return m;
  }
  function material(name, color, roughness, metalness = 0) {
    const m = new T.MeshStandardMaterial({name, color, roughness, metalness});
    materials.add(m);
    return m;
  }
  function collect(geometry, m, target = group) {
    const key = [m.uuid, target.id, ...Object.keys(geometry.attributes).sort()].join('|');
    let bucket = batches.get(key);
    if (!bucket) {
      bucket = { geometries: [], material: m, target };
      batches.set(key, bucket);
    }
    bucket.geometries.push(geometry);
  }
  function box(m, x, y, z, sx, sy, sz, target = group) {
    const g = new T.BoxGeometry(sx, sy, sz);
    g.translate(x, y, z);
    ownedGeometry.add(g);
    collect(g, m, target);
  }

  try {
    asset.original.updateMatrixWorld(true);
    asset.original.traverse(part => {
      if (!part.isMesh) return;
      const name = part.name.replaceAll('_', ' ');
      // Replace the tiled slab, tile edging and indoor drain together. Even
      // the gap underneath the rotating deck has continuous solid support.
      if (/^(Door wall|Vehicle door surround|Floor slabs|Bay trim|Display (table|rim|joint)|Drain)/.test(name)) return;
      let g = part.geometry;
      const shutter = /^Shutter (slats|folds)/.test(name);
      if (shutter || !part.matrixWorld.equals(identity)) {
        g = g.clone().applyMatrix4(part.matrixWorld);
        if (shutter) g.applyMatrix4(raisedShutter);
        ownedGeometry.add(g);
      }
      collect(g, finish(part.material), shellPart.test(name) ? group : near);
    });

    const floor = material('连续珍珠白树脂地坪', 0xf0f1ee, .40);
    floor.emissive.set(0xffffff);
    const [cx, cz] = site.parkingLocal;
    const deckRadius = 3.1, sealRadius = deckRadius + .024, segments = 192;
    const slab = new T.Shape();
    // Extrude in plan (X, -Z) so the slab, recessed joint and platter have
    // distinct faces, even when viewed nearly level with the floor.
    slab.moveTo(-10.5, 11.11);
    slab.lineTo(10.5, 11.11);
    slab.lineTo(10.5, -11.20);
    slab.lineTo(-10.5, -11.20);
    slab.closePath();
    const opening = new T.Path();
    opening.absarc(cx, -cz, sealRadius, 0, 2 * Math.PI, false);
    slab.holes.push(opening);
    const flooring = new T.ExtrudeGeometry(slab, {depth:.092, bevelEnabled:false, curveSegments:segments / 2});
    flooring.rotateX(-Math.PI / 2).translate(0, -.092, 0);
    ownedGeometry.add(flooring);
    collect(flooring, floor);

    const seal = material('回转台内凹弹性环缝', 0x555751, .84);
    const sealFace = new T.RingGeometry(deckRadius - .002, sealRadius + .002, segments);
    sealFace.rotateX(-Math.PI / 2).translate(cx, -.009, cz);
    ownedGeometry.add(sealFace);
    collect(sealFace, seal);

    const deckFinish = material('哑光珍珠白回转展台', 0xebedea, .34);
    deckFinish.emissive.set(0xffffff);
    const deckSurface = new T.CylinderGeometry(deckRadius, deckRadius, .015, segments);
    deckSurface.translate(0, -.0075, 0);
    ownedGeometry.add(deckSurface);
    const deck = new T.Mesh(deckSurface, deckFinish);
    deck.name = 'TurntableDeck';
    deck.position.set(cx, 0, cz);
    deck.receiveShadow = true;
    deck.userData.walkSurface = 'paving';
    group.add(deck);

    const render = material('外墙浅色矿物面层', 0xf1f1ec, 0.85);
    const panel = material('暖白金属挂板', 0xf2f2ee, 0.45, 0.24);
    const zinc = material('哑光锌板包边', 0x9b9d97, 0.44, 0.65);
    const joint = material('深灰铝合金框', 0x414943, 0.44, 0.48);
    const stone = material('火烧面花岗岩勒脚', 0x85857f, 0.86);
    const roof = material('灰锌直立锁边屋面', 0x969e9d, 0.62, 0.48);
    const vent = material('设备格栅内衬', 0x4c5753, 0.82, 0.18);
    const glass = material('防火门玻璃', 0x566864, 0.18, 0.45);
    const bronze = material('拉丝黄铜标识包边', 0xa29372, 0.36, 0.74);
    const led = material('雨棚灯带', 0xffeacd, 0.36);
    led.emissive.set(0xffdfac);
    const { left, right, height } = site.door;
    const lintel = (left + right) / 2;
    const width = right - left;

    // Extend the original foundation down into the city terrain. The exhibit's
    // original cut-away underside was intended to be seen from inside only.
    box(stone, 0, -0.38, 0, 21.48, 0.51, 22.42);
    const concrete = material('引道扫毛混凝土', 0x918e86, 0.90);
    const mineral = [...sharedFinish.keys()].find(m => m.name === 'Warm white mineral plaster');
    concrete.map = mineral.map;
    concrete.normalMap = mineral.normalMap;
    concrete.normalScale.set(0.28, 0.28);
    concrete.roughnessMap = mineral.roughnessMap;
    const halfWidth = site.drivewayWidth / 2;
    for (const [lo, hi, lowLeft, lowRight, m] of [
      [-halfWidth, halfWidth, 0, 0, concrete],
      [-halfWidth - 0.72, -halfWidth, 0.57, 0, stone],
      [halfWidth, halfWidth + 0.72, 0, 0.57, stone],
    ]) {
      const g = apronStrip(lo, hi, lowLeft, lowRight);
      ownedGeometry.add(g);
      collect(g, m);
    }
    for (const s of [-1, 1]) {
      box(stone, s * 11.36, -0.353, 0.76, 1.29, 0.58, 20.94);
      for (let i = 0; i < 11; i++)
        box(render, s * 11.36, -0.066, -9.70 + (i + 0.5) * 1.90, 1.29, 0.029, 1.88);
    }
    box(stone, 6.92, -0.311, 12.20, 7.01, 0.61, 2.04);
    box(render, 6.92, -0.007, 12.20, 6.99, 0.032, 2.03);
    // A slotted storm drain before the door and two saw-cut construction joints.
    const drainZ = 12.14, drainY = apronHeight(drainZ);
    box(joint, lintel, drainY + 0.002, drainZ, width - 0.30, 0.008, 0.16);
    for (let i = 0; i < 53; i++) {
      const x = left + 0.18 + i * (width - 0.36) / 52;
      box(zinc, x, drainY + 0.008, drainZ, 0.068, 0.009, 0.136, near);
    }
    for (const [x, z, span] of [[-1.04, 16.45, 8.62], [-0.05, 20.63, 8.42]])
      box(stone, x, apronHeight(z) + 0.003, z, span, 0.006, 0.021);

    // Rebuild the masonry around the aperture; the home GLB has a solid
    // backing behind its shutter. Its authentic springs, rails and slats stay.
    for (const [x0, x1] of [[-10.55, left - 0.12], [right + 0.12, 10.55]]) {
      const x = (x0 + x1) / 2, span = x1 - x0;
      box(render, x, 2.83, 11, span, 5.66, 0.4);
      box(stone, x, 0.215, 11.225, span, 0.43, 0.055);
      const panels = Math.ceil(span / 1.60);
      for (let j = 0; j < panels; j++) {
        const px = x0 + (j + 0.5) * span / panels;
        box(panel, px, 2.98, 11.221, span / panels - 0.018, 4.98, 0.037);
      }
    }
    box(render, lintel, (height + 5.69) / 2, 11, width + 0.24, 5.69 - height, 0.40);
    for (const x of [left - 0.06, right + 0.06]) {
      box(joint, x, height / 2, 10.94, 0.12, height, 0.65);
      box(zinc, x, 4.25, 8.54, 0.072, 0.10, 4.43, near);
      for (const z of [6.48, 8.62]) box(zinc, x, 4.78, z, 0.052, 1.02, 0.053, near);
    }
    box(joint, lintel, height + 0.08, 10.94, width + 0.24, 0.16, 0.65);
    box(joint, lintel, 4.61, 11.63, width + 0.84, 0.13, 1.15);
    box(zinc, lintel, 4.69, 11.62, width + 0.90, 0.035, 1.19);
    box(led, lintel, 4.534, 11.93, width - 0.35, 0.022, 0.07);
    // Flush aluminium sill, with no raised strip for vehicle wheels.
    box(zinc, lintel, -0.016, 11.15, width, 0.041, 0.48);
    for (const x of [left - 0.52, right + 0.52]) {
      box(joint, x, 2.95, 11.32, 0.23, 0.42, 0.18);
      box(led, x, 2.925, 11.419, 0.145, 0.26, 0.034);
    }
    box(zinc, left - 0.54, 1.29, 11.34, 0.25, 0.41, 0.08, near);
    box(joint, left - 0.54, 1.32, 11.39, 0.12, 0.14, 0.036, near);

    // An exterior face for the original, closed service door at local x=6.65.
    box(joint, 6.65, 1.30, 11.283, 1.92, 2.60, 0.08);
    box(panel, 6.65, 1.265, 11.34, 1.73, 2.48, 0.045);
    box(joint, 6.65, 1.74, 11.375, 0.98, 0.71, 0.035);
    box(glass, 6.65, 1.74, 11.40, 0.89, 0.62, 0.014);
    box(zinc, 6.22, 1.08, 11.43, 0.36, 0.035, 0.085);
    box(bronze, 6.71, 3.59, 11.285, 4.05, 0.91, 0.085);
    const plaque = plaqueTexture();
    ownedTextures.add(plaque);
    const lettering = material('北外滩车库门牌', 0xffffff, 0.57, 0.10);
    lettering.map = lettering.emissiveMap = plaque;
    lettering.emissive.set(0xfff2dd);
    const signFace = new T.PlaneGeometry(3.99, 0.86);
    signFace.translate(6.71, 3.59, 11.332);
    ownedGeometry.add(signFace);
    collect(signFace, lettering);

    // Folded side-wall cassettes, a dark splash course and an open reveal at
    // each joint. The full-height riverside glass remains clear.
    for (const sign of [-1, 1]) {
      box(stone, sign * 10.69, 0.22, 0.83, 0.10, 0.44, 20.74);
      for (let j = 0; j < 14; j++) {
        box(panel, sign * 10.685, 2.98, -9.51 + (j + 0.5) * 1.479,
          0.064, 4.99, 1.463);
      }
      box(zinc, sign * 10.73, 5.62, 0.79, 0.078, 0.13, 20.94);
      for (const z of [-8.70, 10.25]) {
        box(zinc, sign * 10.76, 2.82, z, 0.106, 5.48, 0.105, near);
        for (const y of [0.6, 2.36, 4.26])
          box(joint, sign * 10.78, y, z, 0.124, 0.042, 0.138, near);
      }
      for (const z of [-4.75, 3.64]) {
        box(zinc, sign * 10.736, 4.42, z, 0.14, 0.99, 2.82);
        box(vent, sign * 10.818, 4.42, z, 0.036, 0.83, 2.61);
        for (let j = 0; j < 8; j++)
          box(zinc, sign * 10.849, 4.07 + j * 0.098, z, 0.070, 0.039, 2.63);
      }
    }
    for (const [x0, x1] of [[-10.67, -5.66], [4.07, 10.67]]) {
      const x = (x0 + x1) / 2;
      box(stone, x, 0.22, -9.73, x1 - x0, 0.44, 0.065);
      box(render, x, 2.96, -9.728, x1 - x0, 4.94, 0.050);
      for (let px = x0 + 1.25; px < x1 - 0.12; px += 1.25)
        box(zinc, px, 2.98, -9.759, 0.013, 4.90, 0.012);
    }
    box(zinc, -0.8, 0.62, -9.73, 9.79, 0.095, 0.26);
    box(joint, -0.8, 5.29, -9.72, 9.88, 0.11, 0.18);

    box(roof, 0, 5.985, 0.79, 21.47, 0.07, 21.0);
    for (let i = -10; i <= 10; i++)
      box(zinc, i * 1.018, 6.033, 0.79, 0.034, 0.045, 20.98);
    for (const x of [-10.68, 10.68])
      box(zinc, x, 5.97, 0.79, 0.135, 0.20, 21.07);
    for (const z of [-9.68, 11.26])
      box(zinc, 0, 5.97, z, 21.48, 0.20, 0.14);
    // A compact rooftop air-handling unit over the workshop shelving.
    box(joint, 7.45, 6.12, -1.34, 2.18, 0.20, 3.81);
    box(panel, 7.45, 6.57, -1.34, 2.27, 0.80, 3.90);
    box(zinc, 7.45, 6.99, -1.34, 2.33, 0.067, 3.95);
    for (const side of [-1, 1]) {
      box(vent, 7.45 + side * 1.142, 6.57, -1.31, 0.018, 0.61, 3.38);
      for (let i = 0; i < 6; i++)
        box(zinc, 7.45 + side * 1.16, 6.31 + i * 0.099, -1.31, 0.035, 0.030, 3.38);
    }

    for (const { geometries, material: m, target } of batches.values()) {
      const combined = geometries.length > 1 ? mergeGeometries(geometries) : null;
      if (combined) ownedGeometry.add(combined);
      for (const g of combined ? [combined] : geometries) {
        const mesh = new T.Mesh(g, m);
        mesh.name = m.name;
        if (m === concrete || m === floor || m === seal) mesh.userData.walkSurface = 'paving';
        if (m === roof || m === zinc || m === panel) mesh.userData.flightStructure = true;
        mesh.castShadow = !m.transparent && m !== floor;
        mesh.receiveShadow = !m.transparent;
        target.add(mesh);
      }
    }

    // The player, car paint and walls share the two real lighting sources.
    // Put them in the near LOD so distant blocks retain their normal light cost.
    const displayLight = new T.SpotLight(0xfff0dc, 105, 19, 1.11, 0.70, 2);
    displayLight.position.set(-3.65, 4.75, -2.45);
    displayLight.target.position.set(cx, 0.35, cz);
    const bayLight = new T.SpotLight(0xe8f1ff, 90, 22, 1.23, 0.73, 2);
    bayLight.position.set(3.65, 4.76, 4.55);
    bayLight.target.position.set(-1.2, 0.40, 4.98);
    near.add(displayLight, displayLight.target, bayLight, bayLight.target);

    const litWalls = [...sharedFinish.values()].filter(m =>
      ['Warm white mineral plaster','Silk white wall panels','Porcelain white enamel'].includes(m.name));
    function setNight(dark) {
      // Soft indirect fill from the long ceiling panels, including in the track's night lighting.
      for (const surface of [floor, deckFinish, ...litWalls]) surface.emissiveIntensity = dark ? .13 : .035;
      displayLight.intensity = dark ? 138 : 77;
      bayLight.intensity = dark ? 118 : 69;
      lettering.emissiveIntensity = dark ? 0.77 : 0.12;
      led.emissiveIntensity = dark ? 2.1 : 0.75;
    }
    setNight(night);
    return { group, deck, setNight, dispose, release: dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
