import {dockStopIds} from './fucheng-site.js';
import { fetchRoadSurvey as getJSON } from './map-tile-json.js';
import { installDayGrassVariation } from './grass-material.js';
import { streetTrees, fixtureOffset } from './drivable-clearance.js';
import { crossingWhite, roadPaintMaterial } from './road-paint.js';
import { hasNorthBundCrown } from './north-bund-road.js';
import { bundKerbCrossings } from './bund-road-survey.js';
import { mapAsset } from './course.js';
import { loadBuildingUses } from './shanghai-building-use.js';
import * as T from 'three';
import { Batch, linear, meshInto, WHITE } from './city-geometry.js';
import { canopyMaterial, makeCanopies, scanTrunk, withBundPromenadeTrees } from './street-canopy.js';
import { makeStreetTile, StreetPlan } from './street-plan.js';
import {ringStopIds} from './x3-site.js';

const base = 'assets/streets/';
const survey = new Map();
let library;

export function streetLibrary() {
  if (!library)
    library = (async () => {
      const manifest = await getJSON(mapAsset(base + 'street-materials.json'));
      const loader = new T.TextureLoader(),
        maps = {};
      await Promise.all(
        manifest.materials
          .filter(({ id }) => !id.endsWith('-ochre'))
          .map(async (entry) => {
            const map = await loader.loadAsync(base + entry.file);
            map.colorSpace = T.SRGBColorSpace;
            map.wrapS = map.wrapT = T.RepeatWrapping;
            map.anisotropy = 4;
            map.userData.streetLibrary = true;
            maps[entry.id] = { map, repeat: entry.repeatMeters };
          }),
      );
      const [tree, wood, apertures, buildingUses] = await Promise.all([
        loader.loadAsync(base + 'canopy-layers.webp'),
        getJSON(base + 'tree-trunk.json'),
        loader.loadAsync(mapAsset(base+'window-apertures.png')),
        loadBuildingUses(),
      ]);
      apertures.userData.streetLibrary = true;
      apertures.anisotropy = 4;
      maps.windowApertures = apertures;
      maps.buildingUses = buildingUses;
      maps.trunk = scanTrunk(wood);
      tree.colorSpace = T.SRGBColorSpace;
      tree.anisotropy = 4;
      tree.userData.streetLibrary = true;
      maps.canopy = { map: tree };
      return maps;
    })().catch((e) => {
      library = null;
      throw e;
    });
  return library;
}
async function loadDistrictPaving(root, files) {
  if (!files) return {};
  const loader = new T.TextureLoader();
  const pairs = await Promise.all(Object.entries(files).map(async ([key, filename]) => {
    const map = await loader.loadAsync(root + filename);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 6;
    map.userData.streetLibrary = true;
    return [key, { map }];
  }));
  return Object.fromEntries(pairs);
}
export async function loadRoadside(course) {
  const id = course.id;
  if (!survey.has(id)) {
    const root = 'assets/routes/' + id + '/';
    survey.set(
      id,
      Promise.all([
        getJSON(mapAsset(root + (course.data.cityModel?.junctions ?? 'junctions.json'))),
        getJSON(mapAsset(root + (course.data.cityModel?.roadside ?? 'roadside.json'))),
        getJSON(mapAsset(root + (course.data.cityModel?.canopy ?? 'canopy.json'))),
        loadDistrictPaving(root, course.data.cityModel?.paving),
      ]).catch((e) => {
        survey.delete(id);
        throw e;
      }),
    );
  }
  const [[junctions, objects, canopy, paving], maps] = await Promise.all([
    survey.get(id),
    streetLibrary(),
  ]);
  const plan = new StreetPlan(course, junctions, bundKerbCrossings(course,objects.objects));
  const crowns=withBundPromenadeTrees(canopy.crowns).filter(([x,z])=>!hasNorthBundCrown(x,z));
  return { plan, maps: { ...maps, ...paving }, stops: objects.stopRoutes ?? {}, crowns };
}

const shades = Object.fromEntries(
  Object.entries({
    steel: 0x6c7475,
    bright: 0xb8c2bf,
    base: 0x808782,
    frame: 0x263338,
    glass: 0x507177,
    wood: 0x91684b,
    white: 0xe5e5da,
    red: 0xb43428,
    green: 0x266646,
    black: 0x383b39,
    metal: 0x9b9d99,
    tile: 0xb5afa3,
    roof: 0x78888a,
    paint: crossingWhite,
  }).map(([k, v]) => [k, linear(v)]),
);
const title = {
  stop: '公共交通',
  metro: '地铁出入口',
  exit: '出口',
  frontage: '',
  address: '门牌',
  entrance: '入口',
};
function labelPages(objects, stops, night) {
  const signs = objects.filter(
    ([kind, , , , , name]) => name && Object.hasOwn(title, kind),
  );
  const labels = new Map(),
    materials = [];
  const cols = 4,
    rows = 12,
    w = 320,
    h = 80;
  for (let off = 0; off < signs.length; off += cols * rows) {
    const len = Math.min(cols * rows, signs.length - off),
      height = Math.ceil(len / cols) * h;
    const cv = document.createElement('canvas');
    cv.width = w * cols;
    cv.height = height;
    const ctx = cv.getContext('2d');
    for (let i = 0; i < len; i++) {
      const obj = signs[off + i],
        [kind, , , , id, name] = obj,
        x = (i % cols) * w,
        y = Math.floor(i / cols) * h;
      const bg = {
        stop: '#f2f0e3',
        metro: '#9d272d',
        exit: '#216844',
        frontage: '#474944',
        address: '#194b75',
        entrance: '#434c4c',
      }[kind];
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (kind === 'stop') {
        ctx.fillStyle = '#315e70';
        ctx.fillRect(x, y, w, 26);
        ctx.fillStyle = '#fff';
        ctx.font = '600 21px sans-serif';
        ctx.fillText(
          (stops[id] ?? []).slice(0, 5).join('  ') || '公交站',
          x + w / 2,
          y + 13,
          w - 16,
        );
      }
      if (kind === 'address') {
        ctx.strokeStyle = '#e9ece6';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
      }
      ctx.fillStyle = kind === 'stop' ? '#243537' : '#f4f1e5';
      ctx.font = '600 ' + (name.length > 10 ? '34' : '41') + 'px sans-serif';
      ctx.fillText(name, x + w / 2, y + (kind === 'stop' ? 54 : 41), w - 18);
      labels.set(obj, {
        page: materials.length,
        uv: [
          [x + 1, y + h - 1],
          [x + w - 1, y + h - 1],
          [x + w - 1, y + 1],
          [x + 1, y + 1],
        ].map(([u, v]) => [u / cv.width, 1 - v / cv.height]),
      });
    }
    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    materials.push(
      new T.MeshBasicMaterial({
        map: tex,
        color: night ? 0xb9bec2 : 0xffffff,
        side: T.DoubleSide,
      }),
    );
  }
  return { labels, materials };
}
function panel(batch, at, x, y, z, w, h, color, uv) {
  batch.quad(
    at(x - w / 2, y, z),
    at(x + w / 2, y, z),
    at(x + w / 2, y + h, z),
    at(x - w / 2, y + h, z),
    color,
    uv,
  );
}
function cuboid(batch, at, x, y, z, w, h, d, color) {
  const a = at(x - w / 2, y, z - d / 2),
    b = at(x + w / 2, y, z - d / 2),
    c = at(x + w / 2, y, z + d / 2),
    e = at(x - w / 2, y, z + d / 2);
  const A = at(x - w / 2, y + h, z - d / 2),
    B = at(x + w / 2, y + h, z - d / 2),
    C = at(x + w / 2, y + h, z + d / 2),
    E = at(x - w / 2, y + h, z + d / 2);
  batch.quad(a, A, B, b, color);
  batch.quad(b, B, C, c, color);
  batch.quad(c, C, E, e, color);
  batch.quad(e, E, A, a, color);
  batch.quad(E, C, B, A, color);
}
export function objectFrame(obj, plan, registered=true) {
  const [kind, x0, z0, angle, , , flags, , s] = obj,
    course = plan.course;
  let x = x0,
    z = z0,
    baseY = 0.055;
  const road = course.project(x, z, s),
    [left, right] = plan.width(road.d);
  const sign = road.lane < 0 ? -1 : 1;
  let border = sign < 0 ? left : right;
  const opposite = course.parallelSection(road.d);
  const inOpposing = opposite && road.lane >= opposite.left && road.lane <= opposite.right;
  if (inOpposing) border = sign < 0 ? opposite.left : opposite.right;
  const highway = kind === 'exit' && flags & 16,
    roadside = !['frontage', 'address', 'entrance', 'crossing'].includes(kind);
  if (
    highway || inOpposing ||
    (plan.street(road.d) && Math.abs(road.lane) < Math.max(-left, right) + 9)
  ) {
    if (roadside && sign * (road.lane - border) < 0.5 && !plan.openAt(road.d, sign)) {
      const location = course.at(road.d, border + sign * (highway ? 1.2 : 0.72));
      x = location.x;
      z = location.z;
    }
    baseY = highway
      ? road.y
      : plan.ground([x, z, road.d, road.lane]) + (roadside ? 0.14 : 0);
  }
  const delta=registered && fixtureOffset(course.id,kind,x0,z0);
  if (delta) {x+=delta[0];z+=delta[1];}
  const sn = Math.sin(angle),
    cs = Math.cos(angle);
  return (u, y, v) => [x + cs * u + sn * v, baseY + y, z - sn * u + cs * v];
}
function makeFixtures(items, kit, atlas, mats) {
  const solid = new Batch(),
    paint = new Batch(),
    signs = atlas.materials.map(() => new Batch());
  const guide = new Batch(),
    warning = new Batch(),
    plan = kit.plan;
  function bench(at, x = 0, z = 0) {
    for (const ox of [-0.64, 0.64])
      cuboid(solid, at, x + ox, 0, z, 0.12, 0.44, 0.45, shades.frame);
    for (let n = 0; n < 4; n++)
      cuboid(solid, at, x, 0.46, z - 0.2 + n * 0.13, 1.85, 0.07, 0.1, shades.wood);
    for (let n = 0; n < 3; n++)
      cuboid(solid, at, x, 0.61 + n * 0.12, z - 0.25, 1.85, 0.09, 0.055, shades.wood);
  }
  for (const obj of items) {
    const [kind, , , , , name, flags, span, s] = obj,
      at = objectFrame(obj, plan),
      lab = atlas.labels.get(obj);
    const box = (x, y, z, w, h, d, c) => cuboid(solid, at, x, y, z, w, h, d, shades[c]);
    const sign = (w, h, y, z) => {
      if (lab) panel(signs[lab.page], at, 0, y, z, w, h, WHITE, lab.uv);
    };
    switch (kind) {
      case 'crossing': {
        if (!obj[9]?.surveyKerb && plan.bundArea?.hasCrossing(obj[1],obj[2])) break;
        const [lo, hi] = plan.width(s);
        const onCourse = !!(flags & 2) && plan.street(s);
        const w = onCourse ? hi - lo - 0.55 : span;
        const basis = onCourse
          ? (x, y, z) => {
              const p = plan.course.at(s + z, x + (lo + hi) / 2);
              return [p.x, p.y + y, p.z];
            }
          : at;
        const observed = obj[9];
        if (observed?.surveyKerb) {
          // The permanent Bund layer draws the stripe. Only its tactile landing is local.
        } else if (observed?.triangles) {
          for (const triangle of observed.triangles) {
            const [a, b, c] = triangle.map((v) => [v[0], plan.ground(v) + .035, v[1]]);
            paint.tri(a, b, c, shades.paint);
          }
        } else {
          for (let x = -w / 2 + ((w-.4)%1)/2; x + .4 <= w / 2 + .001; x += 1)
            paint.quad(
            basis(x, 0.035, -1.7),
            basis(x + 0.4, 0.035, -1.7),
            basis(x + 0.4, 0.035, 1.7),
            basis(x, 0.035, 1.7),
            shades.paint,
          );
        }
        // Only marked city crossings, with a continuing sidewalk at this side.
        // The warning strip sits behind the kerb nose; bars run towards the crossing.
        if (onCourse)
          for (const side of observed?.sides ?? [-1, 1]) {
            const landing = s + (observed?.skew ?? 0) * plan.width(s)[side < 0 ? 0 : 1];
            if (plan.openAt(landing, side)) continue;

            const tread = (b, a, c, wide) => {
              const corner = (d, u) => {
                const lane = plan.width(landing + d)[side < 0 ? 0 : 1] + side * u;
                const p = plan.course.at(landing + d, lane),
                  v = [p.x, p.z, landing + d, lane];
                return [p.x, plan.ground(v) + plan.kerbRise(v) + 0.012, p.z];
              };
              b.quad(
                corner(-wide, a),
                corner(wide, a),
                corner(wide, c),
                corner(-wide, c),
                WHITE,
                [
                  [0, 0],
                  [(wide * 2) / 0.3, 0],
                  [(wide * 2) / 0.3, (c - a) / 0.3],
                  [0, (c - a) / 0.3],
                ],
              );
            };
            tread(warning, 0.3, 0.6, 0.9);
            tread(guide, 0.6, 1.5, 0.15);
          }
        break;
      }
      case 'stop':
        box(0, 0, 0, 0.095, 2.89, 0.095, 'steel');
        box(0, 1.13, 0, 0.66, 1.05, 0.085, 'white');
        box(0, 2.12, 0, 1.03, 0.57, 0.1, 'bright');
        sign(0.97, 0.51, 2.15, 0.058);
        // The timetable panel is distinct from the upper stop-name blade.
        for (let row = 0; row < 5; row++)
          box(0, 1.22 + row * 0.15, 0.05, 0.48, 0.018, 0.01, 'steel');
        if (flags & 1) {
          box(0, 2.75, -0.78, 4.25, 0.14, 1.65, 'roof');
          for (const u of [-1.83, 1.83]) box(u, 0, -1.3, 0.1, 2.8, 0.11, 'steel');
        }
        if (flags & 4) bench(at, 1.32, -0.75);
        break;
      case 'exit':
        for (const u of [-1.3, 1.3]) box(u, 0, 0, 0.12, 4.25, 0.12, 'bright');
        box(0, 3.15, 0, 3.5, 1.23, 0.15, 'bright');
        sign(3.4, 1.13, 3.2, 0.083);
        break;
      case 'metro':
        box(-0.48, 0, 0, 0.12, 2.8, 0.12, 'steel');
        box(0.48, 0, 0, 0.12, 2.8, 0.12, 'steel');
        box(0, 2.15, 0, 1.38, 0.62, 0.12, 'bright');
        sign(1.32, 0.55, 2.18, 0.068);
        break;
      case 'frontage': {
        const w = Math.min(4.8, Math.max(1.2, span));
        box(0, 2.52, 0.075, w, 0.57, 0.13, 'frame');
        sign(w - 0.1, 0.49, 2.56, 0.15);
        break;
      }
      case 'address':
        box(0, 1.93, 0.05, 0.63, 0.22, 0.055, 'bright');
        sign(0.6, 0.19, 1.945, 0.083);
        break;
      case 'entrance':
        if (flags & 8) {
          // A mapped door leaf, transom and frame sit on the recorded wall segment.
          const w = Math.min(1.28, Math.max(0.76, span));
          box(0, 0.04, 0.06, w, 2.24, 0.075, 'frame');
          box(0, 0.12, 0.105, w - 0.15, 1.88, 0.025, 'glass');
          box(w * 0.34, 0.93, 0.14, 0.035, 0.31, 0.045, 'bright');
          box(0, 2.04, 0.105, w - 0.14, 0.14, 0.025, 'glass');
          if (name) sign(w + 0.16, 0.32, 2.4, 0.09);
        } else if (name) {
          box(0, 0, 0, 0.08, 2.28, 0.08, 'steel');
          sign(1.0, 0.36, 1.88, 0.06);
        }
        break;
      case 'bench':
        bench(at);
        break;
      case 'bin':
        box(0, 0.04, 0, 0.52, 0.86, 0.4, 'steel');
        box(0, 0.66, 0.205, 0.34, 0.14, 0.012, 'black');
        box(0, 0.92, 0, 0.56, 0.055, 0.44, 'metal');
        break;
      case 'postbox':
        box(0, 0.02, 0, 0.6, 1.25, 0.48, 'green');
        box(0, 0.91, 0.245, 0.43, 0.09, 0.018, 'black');
        box(0, 1.25, 0, 0.64, 0.1, 0.51, 'green');
        break;
      case 'hydrant':
        box(0, 0.01, 0, 0.23, 0.64, 0.25, 'red');
        box(0, 0.4, 0, 0.43, 0.15, 0.19, 'red');
        box(0, 0.66, 0, 0.28, 0.09, 0.26, 'red');
        break;
      case 'cabinet':
        box(0, 0.02, 0, 0.82, 1.08, 0.38, 'metal');
        for (let i = 0; i < 4; i++)
          box(0, 0.24 + i * 0.06, 0.195, 0.53, 0.012, 0.01, 'frame');
        break;
      case 'bikes':
        for (let i = -1; i <= 1; i++) {
          for (const z of [-0.31, 0.31]) box(i * 0.7, 0, z, 0.045, 0.61, 0.045, 'steel');
          box(i * 0.7, 0.61, 0, 0.045, 0.045, 0.65, 'steel');
        }
        break;
      case 'bollard':
        box(0, 0.02, 0, 0.15, 0.82, 0.15, 'steel');
        box(0, 0.63, 0, 0.16, 0.07, 0.16, 'white');
        break;
    }
  }
  const g = new T.Group();
  meshInto(g, solid, mats.fixture);
  meshInto(g, paint, mats.paint);
  meshInto(g, guide, mats.guide);
  meshInto(g, warning, mats.warning);
  signs.forEach((b, i) => meshInto(g, b, atlas.materials[i]));
  g.children.forEach((n) => {
    n.receiveShadow = true;
  });
  return g;
}

// Stream in neighbouring 480-metre blocks, sharing the mesh materials across
// roadside objects. The Bund scene is retained; other routes release their own blocks.
export function addRoadside(scene, kit, roadMaterial, night) {
  const { plan, maps } = kit;
  const photo = (id, tint = 0xffffff) =>
    new T.MeshLambertMaterial({
      map: maps[id].map,
      color: tint,
      side: T.DoubleSide,
      vertexColors: true,
      ...(night
        ? { emissive: 0x758095, emissiveIntensity: 0.72, emissiveMap: maps[id].map }
        : {}),
    });
  const basic = (tint) =>
    new T.MeshLambertMaterial({
      color: tint,
      vertexColors: true,
      side: T.DoubleSide,
      emissive: night ? 0x171b20 : 0,
    });
  const paving = plan.course.id === 'bund-lujiazui' ? 'granite-paving' : 'slab-paving';
  const mats = {
    road: roadMaterial,
    paving: photo(paving, night ? 0xbec5cb : 0xe4e3dd),
    pavingRepeat: maps[paving].repeat,
    ...(maps.setts ? { setts: photo('setts', 0xc1c3c2), planting: photo('planting', night ? 0xa4af91 : 0xacd99a) } : {}),
    kerb: photo('granite-kerb'),
    fixture: basic(night ? 0xc3c8cb : 0xffffff),
    paint: roadPaintMaterial(),
    guide: photo('guide-grey'),
    warning: photo('warn-grey'),
    bark: new T.MeshLambertMaterial({ vertexColors: true, emissive: night ? 0x292823 : 0 }),
    leaves: canopyMaterial(maps.canopy.map, night),
  };
  const setPlanting = mats.planting && installDayGrassVariation(mats.planting, night, 'strip');
  const atlas = labelPages(plan.objects, kit.stops, night);
  for (const surface of [mats.paving,mats.setts,mats.kerb,mats.paint,mats.guide,mats.warning])
    if (surface) scene.userData.streetLighting?.bindSurface(surface);
  function setNight(value) {
    if (value === night) return;
    night = value;
    for (const m of [mats.paving, mats.kerb, mats.guide, mats.warning, mats.setts, mats.planting].filter(Boolean)) {
      m.emissive.setHex(night ? 0x758095 : 0);
      m.emissiveIntensity = night ? .72 : 1;
      m.emissiveMap = night ? m.map : null;
      m.needsUpdate = true;
    }
    mats.paving.color.setHex(night ? 0xbec5cb : 0xe4e3dd);
    mats.fixture.color.setHex(night ? 0xc3c8cb : 0xffffff);
    mats.fixture.emissive.setHex(night ? 0x171b20 : 0);
    setPlanting?.(night);
    mats.planting?.color.setHex(night ? 0xa4af91 : 0xacd99a);
    mats.bark.emissive.setHex(night ? 0x292823 : 0);
    mats.leaves.userData.setNight(night);
    for (const m of atlas.materials) m.color.setHex(night ? 0xb9bec2 : 0xffffff);
  }
  const blocks = new Map(),
    visible = new Map(),
    key = (x, z) => x + ',' + z;
  function block(x, z) {
    const id = key(x, z);
    if (!blocks.has(id))
      blocks.set(id, { tile: [0, 0, [], [], [], {}], objects: [], crowns: [] });
    return blocks.get(id);
  }
  for (const [gx, gz, asphalt, walk, kerbs, bands] of plan.data.tiles) {
    const t = block(Math.floor(gx / 3), Math.floor(gz / 3)).tile;
    t[2].push(...asphalt);
    t[3].push(...walk);
    t[4].push(...kerbs);
    for (const [kind, rings] of Object.entries(bands ?? {})) (t[5][kind] ??= []).push(...rings);
  }
  for (const obj of plan.objects){
    // The IFC and south ring models supply the platforms and their signs.
    if(plan.course.id==='bund-lujiazui' && (obj[4]==='n10302136233'||ringStopIds.has(obj[4])||dockStopIds.has(obj[4])
        || obj[4]==='n848697997' && plan.junctionAt))continue;
    block(Math.floor(obj[1] / 480), Math.floor(obj[2] / 480)).objects.push(obj);
  }
  for (const crown of streetTrees(kit.crowns))
    block(Math.floor(crown[0] / 480), Math.floor(crown[1] / 480)).crowns.push(crown);
  const disposeNode = (n) => {
    if (n.geometry && !n.geometry.userData.sharedCanopy) n.geometry.dispose();
    if (n.isInstancedMesh) n.dispose();
  };
  let last = '';
  function update(s, position) {
    const x = Math.floor(position.x / 480),
      z = Math.floor(position.z / 480),
      k = key(x, z);
    if (k === last) return;
    last = k;
    const wanted = new Set();
    for (let i = x - 1; i <= x + 1; i++)
      for (let j = z - 1; j <= z + 1; j++) if (blocks.has(key(i, j))) wanted.add(key(i, j));
    for (const [id, g] of visible)
      if (!wanted.has(id)) {
        scene.remove(g);
        g.traverse(disposeNode);
        visible.delete(id);
      }
    for (const id of wanted)
      if (!visible.has(id)) {
        const b = blocks.get(id),
          g = makeStreetTile(b.tile, plan, mats);
        g.add(makeFixtures(b.objects, kit, atlas, mats));
        if (b.crowns.length) {
          const trees = makeCanopies(b.crowns, mats.leaves, maps.trunk, mats.bark);
          g.add(trees);
        }
        g.name = '实测路口和路旁设施';
        scene.add(kit.pavement?.mount(g) ?? g);
        visible.set(id, g);
      }
  }
  function dispose() {
    for (const g of visible.values()) {
      scene.remove(g);
      g.traverse(disposeNode);
    }
    for (const m of atlas.materials) {
      m.map.dispose();
      m.dispose();
    }
    for (const [k, m] of Object.entries(mats))
      if (k !== 'road' && m.isMaterial) m.dispose();
  }
  return { update, setNight, dispose };
}
