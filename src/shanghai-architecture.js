import {changzhiSite} from './changzhi-site.js';
import {magnoliaSite} from './magnolia-site.js';
import {renminSites} from './renmin-site.js';
import {fuchengSite} from './fucheng-site.js';
import {x3Site} from './x3-site.js';
import {mallSite} from './ifc-precinct.js';
import {passageSite} from './financial-passage.js';
import {podiumSite} from './tower-sites.js';
import {dongchengSite} from './dongcheng-site.js';
import {yinchengSite} from './yincheng-site.js';
import {dongyuanSite} from './dongyuan-site.js';
import {ringSite} from './ring-north-site.js';
import {outsideSites} from './pujiang-sites.js';
import {addPeaceHotel,openHotelPodium} from './peace-hotel.js';
import {facadePieces} from './peace-hotel-plan.js';
import { addNanjingLandmarkFrontages } from './nanjing-landmark.js';
import * as T from 'three';
import { hasStreetSoffit, streetBuildingRows } from './drivable-clearance.js';
import { acquireLandmark, instantiateLandmark, landmarkCatalog, landmarkURL, isSurveyEntry, osmID, surveyID } from './landmark-model.js';
import { isSurveyedBuilding } from './surveyed-buildings.js';
import { staticScenery, Batch, flat, linear, WHITE } from './city-geometry.js';

import { daylightGlazing } from './daylight-glazing.js';
import { facadeEnvironment, landmarkLighting } from './lujiazui-landmark-materials.js';
import { loadBuildingUses } from './shanghai-building-use.js';
import { tenantInteriors } from './shanghai-night-use.js';
import { surveyedMasonryDay, surveyedMasonryNight, surveyWindowLayout } from './surveyed-masonry-night.js';
import elevations from './lujiazui-elevations.json' with { type: 'json' };
import { exchangeSpan, exchangeTrusses } from './securities-exchange.js';
import {
  buildingFinish,
  curtainMaterial,
  curtainWall,
  finishCurtainGeometry,
} from './lujiazui-facades.js';

import {fetchRoadSurvey} from './map-tile-json.js';

const directory = 'assets/shanghai/';
let surfaces, resources;
async function data(file) {
  return fetchRoadSurvey(directory + file, {cache:'no-cache'});
}
export function loadShanghaiSurfaces() {
  return (surfaces ??= Promise.all([
    data('districts.json'), data('bund-atlas.json'), data('pudong-reflections.json'), data('bund-info.json'),
    loadBuildingUses().catch(() => null),
  ]).then(async ([survey, photos, reflectionCatalog, infoSpec, buildingUses]) => {
    if (buildingUses) for (const b of survey.buildings) {
      const record = buildingUses.get(b.id);
      if (!b.use && record.use) b.use = record.use;
      if (!b.levels && record.levels) b.levels = record.levels;
    }
    const loader = new T.TextureLoader();
    const [atlas, roofAtlas, reflectionAtlas] = await Promise.all(
      [photos.file, photos.roofFile, 'pudong-reflections.png'].map((file) => loader.loadAsync(directory + file)),
    );
    for (const t of [atlas, roofAtlas]) {
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
    }
    reflectionAtlas.flipY = false;
    reflectionAtlas.minFilter = reflectionAtlas.magFilter = T.LinearFilter;
    reflectionAtlas.generateMipmaps = false;
    return { survey, photos, atlas, roofAtlas, reflectionAtlas, reflectionCatalog, infoSpec };
  }).catch((error) => { surfaces = null; throw error; }));
}
export function loadShanghaiDistricts() {
  return (resources ??= Promise.all([loadShanghaiSurfaces(), data('pudong-landmarks.json'), landmarkCatalog()])
    .then(async ([surfaces, catalog, entries]) => {
      const surveyedBuildings = entries.filter(e => isSurveyedBuilding(e) && (e.kind !== 'yanan-landmark' || e.bounds[2] > -3000));
      const mappedModels = entries.filter(e => surveyedBuildings.includes(e) || e.kind === 'bund-public-space' || e.waterfrontDistrict);
      const urls = [
        ...catalog.landmarks.map((entry) => directory + entry.file + '?v=' + entry.sha256.slice(0, 12)),
        ...mappedModels.map(landmarkURL),
        landmarkURL(entries.find(e => e.id === 'bund-podium')),
        directory+'bund-riverfront.glb', directory+'bund-info.glb',
      ];
      const files = await Promise.allSettled(urls.map(acquireLandmark));
      const failure = files.find((r) => r.status === 'rejected');
      if (failure) {
        files.forEach((r) => { if (r.status === 'fulfilled') r.value.release(); });
        throw failure.reason;
      }
      // The original night course is cached for repeat races. Its instances share
      // immutable geometry and textures with the spatial entries on nearby roads.
      const sources = files.map(r => r.value.original);
      const models = catalog.landmarks.map((entry, i) => ({entry, object: sources[i].clone(true)}));
      const surveyModels = mappedModels.map((entry, i) => ({
        entry, object: instantiateLandmark(entry, sources[models.length + i]),
      }));
      const [podium, riverfront, info] = sources.slice(models.length + mappedModels.length).map(o => o.clone(true));
      const completedFootprints = entries.filter(e => e.waterfrontDistrict || e.url?.startsWith(directory))
        .flatMap(e => (e.replaceIds ?? []).map(surveyID));
      const raceSites=[ringSite,dongyuanSite,yinchengSite,dongchengSite,podiumSite,passageSite,mallSite,x3Site,fuchengSite,magnoliaSite,changzhiSite,...renminSites];
      for(const site of raceSites)completedFootprints.push(...site.replaceIds.map(surveyID));
      return { ...surfaces, models, surveyModels, surveyedBuildings, podium, riverfront, info, completedFootprints, raceSites,
        riverBridges: entries.filter(e => e.role==='bridge' && e.district==='黄浦江越江大桥' && !e.replacesNative),
        waterfrontEntries: outsideSites(entries.filter(isSurveyEntry),raceSites,'-race') };
    }).catch((error) => { resources = null; throw error; }));
}
export function inSurvey(survey, x, z) {
  return survey.bounds.some(
    ([west, north, east, south]) =>
      x >= west && x <= east && z >= north && z <= south,
  );
}
const material = (map = null) =>
  new T.MeshBasicMaterial({ map, vertexColors: true, side: T.DoubleSide });

// Light the surveyed waterfront elevations from below. Each photo panel
// supplies its own eave height so its upper band follows the real roofline.
function waterfrontMaterial(atlas) {
  const wall = material(atlas);
  wall.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float eaveHeight; varying vec3 wallLight;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        wallLight = vec3(dot(position.xz, vec2(0.32, 0.948)), position.y, eaveHeight - position.y);`,
      );
    shader.fragmentShader =
      'varying vec3 wallLight;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float offset = (fract(wallLight.x / 6.8 + 0.5) - 0.5) * 6.8;
        float height = max(0.0, wallLight.y);
        float uplight = exp(-offset * offset / (0.65 + 0.15 * height) - height / 23.0);
        float cornice = exp(-max(0.0, wallLight.z - 0.24) / 0.85);
        diffuseColor.rgb *= vec3(0.245, 0.26, 0.305)
          + vec3(1.9, 1.15, 0.54) * uplight + vec3(2.7, 1.55, 0.75) * cornice;`,
      );
  };
  return wall;
}

function photoPanel(batch, a, b, c, d, tint, uv) {
  batch.quad(a, b, c, d, tint, uv);
  (batch.eaves ??= []).push(c[1], c[1], c[1], c[1], c[1], c[1]);
}

const mean = (ring) =>
  ring.reduce(
    ([x, z], p) => [x + p[0] / ring.length, z + p[1] / ring.length],
    [0, 0],
  );
const light = (rgb, strength) => rgb.map((v) => v * strength);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const along = (p, v) => dot(p, v);

// The survey gives a street-facing edge and its outward bearing. Project all
// coplanar segments into one image, including walls split at doorways or piers.
export function bundFront(building) {
  const [a, b, degrees] = building.front,
    theta = (degrees * Math.PI) / 180;
  const n = [Math.sin(theta), -Math.cos(theta)],
    t = [n[1], -n[0]];
  const face = (along(a, n) + along(b, n)) / 2;
  const ring = building.poly[0][0];
  const isFront = (p, q) => {
    const du = along(q, t) - along(p, t),
      dv = along(q, n) - along(p, n);
    return (
      Math.abs(du) > Math.abs(dv) * 0.9 &&
      Math.min(along(p, n), along(q, n)) >= face - 3.65 &&
      Math.max(along(p, n), along(q, n)) <= face + 5
    );
  };
  const spans = [];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    if (isFront(p, q)) spans.push(along(p, t), along(q, t));
  });
  const min = Math.min(along(a, t), along(b, t), ...spans),
    max = Math.max(along(a, t), along(b, t), ...spans);
  const mid = (max + min) / 2;
  return {
    width: max - min,
    isFront,
    u: (p) => (along(p, t) - min) / (max - min),
    v: (p) => along(p, n) - face,
    point: (u, y, v = 0) => [
      t[0] * (mid + u) + n[0] * (face + v),
      y,
      t[1] * (mid + u) + n[1] * (face + v),
    ],
  };
}

// Lathed and stepped surfaces share one geometry per block, including roof
// ornaments. u runs to the viewer's right and v runs toward the river.
function artisan(batch, point) {
  function loft(u, v, rings, colour, sides = 16, offset = Math.PI / 4) {
    const contours = rings.map(([y, ru, rv = ru]) =>
      Array.from({ length: sides }, (_, i) => {
        const a = offset + (i * Math.PI * 2) / sides;
        return point(u + Math.cos(a) * ru, y, v + Math.sin(a) * rv);
      }),
    );
    for (let k = 1; k < contours.length; k++)
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides,
          shade =
            0.83 + 0.17 * Math.cos(offset + ((i + 0.5) * Math.PI * 2) / sides);
        batch.quad(
          contours[k - 1][i],
          contours[k - 1][j],
          contours[k][j],
          contours[k][i],
          light(colour, shade),
        );
      }
    const top = contours.at(-1);
    for (let i = 1; i < top.length - 1; i++)
      batch.tri(top[0], top[i], top[i + 1], colour);
  }
  function block(u, v, w, d, low, high, c) {
    loft(
      u,
      v,
      [
        [low, w / Math.SQRT2, d / Math.SQRT2],
        [high, w / Math.SQRT2, d / Math.SQRT2],
      ],
      c,
      4,
    );
  }
  return { loft, block };
}
const stone = linear('#d2bda2'),
  ledge = linear('#e8cda4'),
  shadeStone = linear('#948677'),
  pewter = linear('#90958c'),
  copper = linear('#577c70'),
  dark = linear('#515758'),
  brick = linear('#996350'),
  chalk = linear('#d7c9b9');
const bodyHeights = {
  1: 31,
  2: 26,
  3: 26,
  5: 24,
  6: 17,
  7: 25,
  9: 16,
  12: 32,
  13: 37.5,
  14: 27,
  15: 21,
  16: 20,
  17: 35,
  18: 23,
  19: 27,
  20: 43,
  23: 57,
  24: 24,
  26: 24,
  27: 27,
  28: 31,
  29: 22,
  33: 11,
  '15甲': 19,
};
const faceNumber = (key) => (key === '10–12' ? '12' : key);
function addRoofDetails(number, frame, h, byID, solids, faces, crop) {
  const { point, width: w } = frame,
    { loft, block } = artisan(solids, point);
  const half = w / 2,
    start = solids.p.length;
  const uv = (u, v) => [
    crop[0] + u * (crop[2] - crop[0]),
    crop[1] + v * (crop[3] - crop[1]),
  ];
  // Thin projecting ledges follow the photographed full-width cornice.
  block(0, -0.28, w + 0.45, 1.35, h - 0.47, h + 0.12, ledge);
  function dome(u, v, r, y, rise, c) {
    const rings = [
      [y, r * 0.9],
      [y + 0.55, r],
      [y + rise * 0.12, r * 0.97],
      [y + rise * 0.38, r * 0.93],
      [y + rise * 0.65, r * 0.75],
      [y + rise * 0.84, r * 0.49],
      [y + rise, r * 0.15],
    ];
    loft(u, v, rings, c, 24);
  }
  function pavilion(u, v, w, d, y, top, col) {
    block(u, v, w, d, y, top, col);
    block(u, v, w + 0.7, d + 0.7, top - 0.4, top + 0.18, ledge);
  }
  if (number === '12') {
    const v = -17,
      r = 8.9;
    pavilion(0, v, 22, 23, h, h + 3.3, stone);
    loft(
      0,
      v,
      [
        [h + 3.3, r * 1.08],
        [h + 4.4, r * 1.1],
        [h + 5, r],
        [h + 8, r],
        [h + 8.4, r * 1.05],
      ],
      stone,
    );
    dome(0, v, r * 1.04, h + 8.4, 9.3, pewter);
    loft(
      0,
      v,
      [
        [h + 17.4, 1.8],
        [h + 18.1, 2],
        [h + 20.2, 1.45],
        [h + 21.4, 0.32],
      ],
      stone,
      12,
    );
    loft(
      0,
      v,
      [
        [h + 21.4, 0.14],
        [h + 25, 0.08],
      ],
      dark,
      6,
    );
  } else if (number === '13') {
    const tower = byID.get('w178407326'),
      [x, z] = mean(tower.poly[0][0]);
    const front = point(0, 0),
      uPoint = point(1, 0),
      vPoint = point(0, 0, 1);
    const q = (u, y, v) => [
      x + (uPoint[0] - front[0]) * u + (vPoint[0] - front[0]) * v,
      y,
      z + (uPoint[2] - front[2]) * u + (vPoint[2] - front[2]) * v,
    ];
    const clock = artisan(solids, q),
      b = (w, d, lo, hi, c) => clock.block(0, 0, w, d, lo, hi, c);
    b(16.6, 16.6, h, 45, stone);
    b(17.1, 17.1, 44.7, 45.6, ledge);
    b(13.8, 13.8, 45.6, 53.4, stone);
    b(14.5, 14.5, 53.4, 54.15, ledge);
    b(11.3, 11.3, 54.15, 64.3, stone);
    b(12, 12, 64.3, 65.2, ledge);
    b(8.9, 8.9, 65.2, 70.8, stone);
    clock.loft(
      0,
      0,
      [
        [70.8, 6.5],
        [72.5, 4.5],
        [73.8, 2.8],
        [76.2, 1.05],
      ],
      stone,
      4,
    );
    clock.loft(
      0,
      0,
      [
        [76.2, 0.18],
        [79.2, 0.09],
      ],
      dark,
      6,
    );
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2,
        c = Math.cos(ang),
        s = Math.sin(ang);
      const at = (u, y, v) => q(u * c + v * s, y, v * c - u * s);
      // Crops on the four real tiers share the source's masonry, louvres and dial.
      for (const [width, low, high, px0, py0, px1, py1] of [
        [16.6, h, 45, 264, 278, 502, 334],
        [13.8, 45.6, 53.4, 304, 178, 463, 264],
        [11.3, 54.15, 64.3, 326, 65, 442, 172],
        [8.9, 65.2, 70.8, 338, 36, 427, 63],
      ]) {
        const edge = width * 0.5 + 0.025;
        faces.quad(
          at(-width / 2, low, edge),
          at(width / 2, low, edge),
          at(width / 2, high, edge),
          at(-width / 2, high, edge),
          WHITE,
          [
            uv(px0 / 768, 1 - py1 / 336),
            uv(px1 / 768, 1 - py1 / 336),
            uv(px1 / 768, 1 - py0 / 336),
            uv(px0 / 768, 1 - py0 / 336),
          ],
        );
      }
    }
  } else if (number === '20') {
    const v = -12;
    pavilion(0, v, w * 0.83, 21, h, 50.3, stone);
    pavilion(0, v, w * 0.72, 18, 50.3, 55.9, stone);
    block(0, v, w * 0.77, 18.8, 55.8, 57.5, ledge);
    loft(
      0,
      v,
      [
        [57.5, w * 0.51, 12.9],
        [73.8, 2.8, 3],
        [75, 1.65, 1.75],
      ],
      copper,
      4,
    );
    loft(
      0,
      v,
      [
        [75, 1.7],
        [76.6, 0.75],
        [77, 0.25],
      ],
      pewter,
      8,
    );
  } else if (number === '23') {
    const v = -9;
    pavilion(0, v, w * 0.85, 17, h, 61.8, stone);
    pavilion(0, v, w * 0.74, 14, 61.8, 65.4, stone);
    loft(
      0,
      v,
      [
        [65.3, w * 0.59, 11.3],
        [66, w * 0.56, 10.8],
        [67.1, w * 0.43, 8.5],
        [69, w * 0.22, 4.3],
      ],
      copper,
      4,
    );
    block(0, v, w * 0.34, 1.5, 68.8, 69.4, ledge);
  } else if (number === '7' || number === '2') {
    for (const u of [-half * 0.79, half * 0.79]) {
      const r = number === '7' ? 3.25 : 2.05;
      loft(
        u,
        -r,
        [
          [h - 0.1, r * 1.13],
          [h + 1.2, r],
          [h + 2.0, r],
        ],
        stone,
        12,
      );
      dome(u, -r, r, h + 2, r * 1.18, number === '7' ? dark : pewter);
      loft(
        u,
        -r,
        [
          [h + 2 + r * 1.18, 0.28],
          [h + 3.5 + r * 1.18, 0.1],
        ],
        dark,
        6,
      );
    }
  } else if (number === '28') {
    const v = -5;
    pavilion(0, v, w * 0.67, 8, h, h + 2.6, stone);
    loft(
      0,
      v,
      [
        [h + 2.6, 4.6],
        [h + 4.4, 4.4],
        [h + 6.1, 3.8],
        [h + 7.5, 2.6],
        [h + 9.3, 1.1],
      ],
      pewter,
      12,
    );
  } else if (number === '19') {
    for (const u of [-half * 0.84, half * 0.84]) {
      pavilion(u, -3.3, 5.1, 6.3, h, h + 1.55, brick);
      loft(
        u,
        -3.3,
        [
          [h + 1.55, 4.4, 4.9],
          [h + 4.4, 2.9, 3.2],
          [h + 5.2, 0.65, 0.85],
        ],
        dark,
        4,
      );
    }
    for (const u of [-half * 0.53, half * 0.47])
      block(u, -8.8, 1.55, 1.95, h, h + 2.9, brick);
  } else if (number === '18' || number === '15') {
    const g = w * (number === '18' ? 0.24 : 0.19),
      y = h - 0.15;
    solids.tri(
      point(-g, y, 0.48),
      point(g, y, 0.48),
      point(0, y + g * 0.36, 0.48),
      chalk,
    );
    block(0, 0.05, g * 2.13, 1.45, y - 0.3, y + 0.25, ledge);
  }
  // Apply roof photography only to existing east-facing roof and pavilion
  // triangles. Their 3D geometry continues around to the other three sides.
  const fit = {
    12: [22, 21.4, -17],
    20: [w * 0.99, 33.8, -12],
    23: [w * 0.86, 12.3, -9],
    28: [w, 9.3, -5],
  }[number];
  if (fit && crop) {
    const [width, height, depth] = fit;
    for (let idx = start; idx < solids.p.length; idx += 9) {
      const tri = [0, 3, 6].map((k) => solids.p.slice(idx + k, idx + k + 3));
      if (tri.some((p) => p[1] < h - 0.01 || p[1] > h + height + 0.15))
        continue;
      const front = tri.reduce((v, p) => v + frame.v([p[0], p[2]]) / 3, 0);
      if (front < depth + 0.3) continue;
      const coords = tri.map((p) =>
        uv(
          Math.max(
            0,
            Math.min(1, 0.5 + ((frame.u([p[0], p[2]]) - 0.5) * w) / width),
          ),
          Math.max(0, Math.min(1, (p[1] - h) / height)),
        ),
      );
      faces.tri(...tri, [1, 0.94, 0.81], ...coords);
    }
  }
}

function cityCladding(style) {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 384;
  const x = c.getContext('2d'),
    masonry = style === 'stone' || style === 'brick';
  const palette = {
    urban: ['#a49e90', '#526067', '#c1bbab'],
    glass: ['#5a7685', '#364e64', '#acbec7'],
    ifc: ['#8ca6af', '#526978', '#c1ced5'],
    gold: ['#c2a059', '#866b39', '#e3c579'],
    stone: ['#c5b59d', '#5d6262', '#e0cdb1'],
    brick: ['#9c6153', '#615150', '#d2bfa7'],
  };
  const [body, shadow, highlight] = palette[style];
  const cols = masonry || style === 'urban' ? 6 : 12,
    rows = 8,
    w = c.width / cols,
    h = c.height / rows;
  x.fillStyle = body;
  x.fillRect(0, 0, c.width, c.height);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = i * w,
        b = j * h,
        s = Math.sin(i * 55.31 + j * 17.19) * 0.5 + 0.5;
      if (style === 'urban') {
        x.fillStyle = body;
        x.fillRect(a, b, w, h);
        x.fillStyle = highlight;
        x.fillRect(a, b, w, 2);
        x.fillStyle = shadow;
        x.fillRect(a + w * 0.1, b + h * 0.2, w * 0.77, h * 0.6);
        x.fillStyle = s > 0.9 ? '#b3a483' : s > 0.47 ? '#68747a' : '#535e64';
        x.fillRect(a + w * 0.14, b + h * 0.24, w * 0.69, h * 0.48);
        x.fillStyle = '#99a4a2';
        x.fillRect(a + w * 0.48, b + h * 0.2, 2, h * 0.6);
        x.fillStyle = highlight;
        x.fillRect(a + w * 0.07, b + h * 0.79, w * 0.82, h * 0.06);
        x.fillStyle = 'rgba(52,55,55,.18)';
        x.fillRect(a + w * 0.1, b + h * 0.85, w * 0.76, 2);
      } else if (masonry) {
        x.fillStyle = highlight;
        x.fillRect(a, b, w, 2);
        x.fillStyle = 'rgba(55,42,37,.26)';
        x.fillRect(a, b + 3, w, 1);
        x.fillStyle = 'rgba(64,47,45,.24)';
        for (let l = 1; l <= 4; l++) {
          x.fillRect(a, b + (l * h) / 5, w, 1);
          x.fillRect(
            a + (l % 2 ? w * 0.2 : w * 0.72),
            b + ((l - 1) * h) / 5,
            1,
            h / 5,
          );
        }
        x.fillStyle = highlight;
        x.fillRect(a + w * 0.18, b + h * 0.16, w * 0.62, h * 0.7);
        x.fillStyle = shadow;
        x.fillRect(a + w * 0.225, b + h * 0.21, w * 0.53, h * 0.6);
        x.fillStyle = s > 0.8 ? '#b39d78' : s > 0.35 ? '#556369' : '#474e53';
        x.fillRect(a + w * 0.25, b + h * 0.24, w * 0.48, h * 0.49);
        x.fillStyle = shadow;
        x.fillRect(a + w * 0.48, b + h * 0.22, 1.7, h * 0.6);
        x.fillRect(a + w * 0.23, b + h * 0.42, w * 0.51, 2);
        x.fillStyle = highlight;
        x.fillRect(a + w * 0.14, b + h * 0.84, w * 0.68, 2);
        x.fillStyle = 'rgba(55,44,40,.48)';
        x.fillRect(a + w * 0.16, b + h * 0.84 + 2, w * 0.66, 1.7);
      } else {
        const grad = x.createLinearGradient(a, b, a + w * 0.8, b + h);
        grad.addColorStop(0, s > 0.79 ? highlight : body);
        grad.addColorStop(0.52, body);
        grad.addColorStop(1, shadow);
        x.fillStyle = grad;
        x.fillRect(a, b, w, h);
        x.fillStyle = 'rgba(17,33,49,.38)';
        x.fillRect(a, b, w, h * 0.17);
        x.fillRect(a, b, 1.6, h);
        x.fillStyle = 'rgba(237,241,230,.50)';
        x.fillRect(a + 1.6, b, style === 'ifc' ? 2 : 1, h);
        if (s > 0.86) {
          x.fillStyle =
            style === 'gold'
              ? 'rgba(255,214,127,.24)'
              : 'rgba(237,207,159,.33)';
          x.fillRect(a + 3, b + h * 0.24, w - 5, h * 0.34);
        }
        x.fillStyle = highlight;
        x.fillRect(a, b + h - 2.3, w, 1);
        x.fillStyle = shadow;
        x.fillRect(a, b + h - 1.3, w, 1.3);
      }
    }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// Modern glazed buildings outside the facade-probe survey use the same
// street-level HDR calibration. Their mapped bay spacing is 12 by 8 per tile.
function cityGlass(map, night) {
  const wall = new T.MeshStandardMaterial({
    map, vertexColors: true, side: T.DoubleSide, roughness: .29, metalness: .29,
  });
  if (night) wall.color.setRGB(.30,.31,.32);
  wall.customProgramCacheKey = () => night ? 'city-glass-night' : 'city-glass-day';
  wall.onBeforeCompile = shader => {
    facadeEnvironment(shader, night, true);
    if (!night) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 cells = vMapUv*vec2(12.,8.);
        vec2 loc = fract(cells), edge = min(loc,1.-loc);
        vec2 footprint = fwidth(cells);
        vec2 blur = clamp(footprint*.5,vec2(.003),vec2(.22));
        // The canvas atlas reserves its left strip, head and sill for frames.
        vec2 opening = smoothstep(vec2(.075,.055)-blur,vec2(.075,.055)+blur,vec2(loc.x,edge.y));
        opening.y *= 1.-smoothstep(.83-blur.y,.83+blur.y,loc.y);
        opening = mix(opening,vec2(.925,.775),smoothstep(vec2(.3),vec2(1.),footprint));
      `);
      daylightGlazing(shader,'opening.x*opening.y','.16');
      return;
    }
    shader.vertexShader = 'attribute vec3 windowLayout; varying vec3 wallPlan;\n' +
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwallPlan=windowLayout;');
    shader.fragmentShader = 'varying vec3 wallPlan;\n' + tenantInteriors +
      shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float paneLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      diffuseColor.rgb=mix(vec3(paneLuma),diffuseColor.rgb,.32);
    `).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      vec2 cells = vMapUv*vec2(12.,8.);
      cells.x += wallPlan.z;
      vec2 pane = fract(cells);
      vec2 inset = min(pane,1.-pane);
      vec2 fw=fwidth(cells), blur=clamp(fw*.5,vec2(.015),vec2(.35));
      vec2 aperture = smoothstep(vec2(.035,.16)-blur,vec2(.035,.16)+blur,inset);
      aperture=mix(aperture,vec2(.93,.68),smoothstep(vec2(.34),vec2(1.),fw));
      float use=floor(wallPlan.y+.5), occupancy=use==0.?.145:use==5.?.052:use==3.?.30:.23;
      totalEmissiveRadiance+=tenantLight(cells,wallPlan.x,use,occupancy,vec3(1.))*aperture.x*aperture.y;
    `);
  };
  return wall;
}
const facades = {
  w423304682: 'ifc',
  w164968674: 'ifc',
  w40778072: 'ifc',
  w526005642: 'ifc',
  w164970992: 'gold',
  w520990202: 'glass',
  w40779113: 'stone',
  w803292747: 'ifc',
  w281580982: 'stone',
  w281583582: 'glass',
  w10726438: 'stone',
};
function scaleRing(r, c, k) {
  return r.map(([x, z]) => [c[0] + (x - c[0]) * k, c[1] + (z - c[1]) * k]);
}
function ringBelt(batch, r, upper, low, high, col) {
  r.forEach(([x, z], i) => {
    const j = (i + 1) % r.length;
    batch.quad(
      [x, low, z],
      [r[j][0], low, r[j][1]],
      [upper[j][0], high, upper[j][1]],
      [upper[i][0], high, upper[i][1]],
      col,
    );
  });
}
function telecomMast(ring, base, top, solid) {
  const centre = mean(ring),
    steel = linear('#979a97');
  function member(a, b, radius) {
    const axis = new T.Vector3()
      .fromArray(b)
      .sub(new T.Vector3().fromArray(a))
      .normalize();
    const v = axis
      .clone()
      .cross(new T.Vector3(1, 0, 0))
      .normalize()
      .multiplyScalar(radius);
    const u = axis.clone().cross(v);
    const offsets = [u, v, u.clone().negate(), v.clone().negate()];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4,
        at = (p, o) => [p[0] + o.x, p[1] + o.y, p[2] + o.z];
      solid.quad(
        at(a, offsets[i]),
        at(a, offsets[j]),
        at(b, offsets[j]),
        at(b, offsets[i]),
        steel,
      );
    }
  }
  function level(i, t) {
    const scale = 1 - 0.88 * t * t,
      p = ring[i];
    return [
      centre[0] + (p[0] - centre[0]) * scale,
      base + (top - base) * t,
      centre[1] + (p[1] - centre[1]) * scale,
    ];
  }
  const tiers = 12;
  for (let k = 0; k < tiers; k++)
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      const a = level(i, k / tiers),
        b = level(j, k / tiers);
      const c = level(j, (k + 1) / tiers),
        d = level(i, (k + 1) / tiers);
      member(a, d, 0.2 - (0.085 * k) / tiers);
      member(a, b, 0.13);
      member(k % 2 ? b : a, k % 2 ? d : c, 0.11);
    }
}

function auroraSign(ring, height, batch) {
  // The red roof sign follows the gilded river-facing arc. Across the Huangpu
  // the northern end reads on the left, so the lettering runs towards +Z.
  const arc = [...ring.slice(4), ring[0]];
  const run = [0];
  for (let i = 1; i < arc.length; i++)
    run.push(
      run[i - 1] + Math.hypot(arc[i][0] - arc[i - 1][0], arc[i][1] - arc[i - 1][1]),
    );
  const width = 35,
    start = (run.at(-1) - width) * 0.5;
  for (let i = 0; i < arc.length - 1; i++) {
    const left = Math.max(start, run[i]),
      right = Math.min(start + width, run[i + 1]);
    if (right <= left) continue;
    const p = arc[i],
      q = arc[i + 1],
      length = run[i + 1] - run[i];
    const at = (s, y) => {
      const t = (s - run[i]) / length,
        dx = q[0] - p[0],
        dz = q[1] - p[1];
      return [
        p[0] + t * dx - (0.2 * dz) / length,
        y,
        p[1] + t * dz + (0.2 * dx) / length,
      ];
    };
    const u = (left - start) / width,
      v = (right - start) / width;
    batch.quad(
      at(left, height - 10.8),
      at(right, height - 10.8),
      at(right, height - 3),
      at(left, height - 3),
      WHITE,
      [
        [u, 0],
        [v, 0],
        [v, 1],
        [u, 1],
      ],
    );
  }
}
function auroraLetters(night) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 110px "PingFang SC", "Noto Sans CJK SC", sans-serif';
  ctx.fillStyle = night ? '#ff473e' : '#ca2a23';
  if (night) { ctx.shadowBlur = 8; ctx.shadowColor = '#ef251c'; }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('震', 150, 66);
  ctx.fillText('旦', 362, 66);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  if (night) {
    mat.toneMapped = false;
    mat.color.setRGB(1.35,.72,.68);
  }
  mat.name = '震旦楼顶字标';
  return mat;
}
function bankOfShanghai(outer, finish, walls, solid) {
  // The intermediate vertices on each short side are collinear survey points.
  const [a, , b, c, , d] = outer;
  const lerp = (p, q, t) => [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
  const band = (lo, hi) => [
    lerp(a, d, lo),
    lerp(b, c, lo),
    lerp(b, c, hi),
    lerp(a, d, hi),
  ];
  const end = 8.1 / Math.hypot(a[0] - d[0], a[1] - d[1]);
  const pier = {
    ...finish,
    tint: linear('#a7a9a4'),
    mode: 4,
    roughness: 0.48,
    accent: 5,
    occupancy: 0,
    frame: 0.08,
    bayMetres: 0.9,
  };
  for (const [plan, top, surface] of [
    [band(0, end), 230, pier],
    [band(end, 1 - end), 222.5, finish],
    [band(1 - end, 1), 230, pier],
  ]) {
    let run = 0;
    for (let i = 0; i < plan.length; i++) {
      const q = plan[(i + 1) % plan.length],
        p = plan[i];
      curtainWall(walls, plan, i, 0.12, top, surface, run);
      run += Math.hypot(q[0] - p[0], q[1] - p[1]);
    }
    flat(solid, plan, top, greyRoof);
  }
  const core = band(end, 1 - end);
  const cap = scaleRing(core, mean(core), 0.952);
  ringBelt(solid, core, cap, 222.5, 229, linear('#778995'));
  flat(solid, cap, 229, greyRoof);
  for (const t of [end * 0.5, 1 - end * 0.5]) {
    const [x, z] = lerp(lerp(a, b, 0.5), lerp(d, c, 0.5), t);
    artisan(solid, (u, y, v) => [x + u, y, z + v]).loft(
      0,
      0,
      [
        [230, 0.95],
        [239, 0.6],
        [252, 0.13],
      ],
      linear('#9faaa9'),
      8,
    );
  }
}

// The Customs House has a skeletal circular lantern above its narrower drum.
// Open metalwork lets the stepped roof and the sky show through the crown.
function customsLantern(solid, ring, y) {
  const [cx, cz] = mean(ring);
  const radius = Math.max(...ring.map(([x, z]) => Math.hypot(x - cx, z - cz)));
  const count = 48,
    top = y - 0.45,
    bottom = y - 6.6;
  const metal = linear('#ccad77'),
    edge = linear('#f0cc83');
  const point = (i, r, h) => {
    const theta = (2 * Math.PI * i) / count;
    return [cx + radius * r * Math.cos(theta), h, cz + radius * r * Math.sin(theta)];
  };
  for (let i = 0; i < count; i++) {
    solid.quad(
      point(i, 1.23, top),
      point(i + 1, 1.23, top),
      point(i + 1, 1.23, y),
      point(i, 1.23, y),
      edge,
    );
    solid.quad(
      point(i, 1.18, y),
      point(i + 1, 1.18, y),
      point(i + 1, 1.23, y),
      point(i, 1.23, y),
      metal,
    );
    solid.quad(
      point(i, 0.85, bottom),
      point(i + 0.14, 0.85, bottom),
      point(i + 0.14, 1.23, top),
      point(i, 1.23, top),
      metal,
    );
  }
}
function addPudongCrown(id, poly, y, solid, walls, finish) {
  const r = poly[0],
    c = mean(r);
  if (id === 'w899205736') {
    const terrace = scaleRing(r, c, 0.92),
      upper = scaleRing(r, c, 0.78);
    ringBelt(solid, r, terrace, y - 10, y - 7, linear('#aaa9a0'));
    ringBelt(solid, terrace, upper, y - 7, y, linear('#8e9999'));
    flat(solid, upper, y, linear('#748274'));
  } else if (id === 'w423304682' || id === 'w164968674') {
    const a = scaleRing(r, c, 0.994),
      b = scaleRing(r, c, 0.92);
    const tint = linear('#90a3ad'),
      seam = linear('#c6ccd0');
    // Each IFC tower has its own asymmetric mapped floor plate. The cut
    // glass planes and slanting cornice follow that same plate at its crown.
    const projection = r.map(([x, z]) => (x - c[0]) * 0.65 + (z - c[1]) * 0.35);
    const min = Math.min(...projection),
      span = Math.max(...projection) - min;
    const top = a.map((_, i) => y - 8 + (8 * (projection[i] - min)) / span);
    let run = 0;
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      const at = (p, h) => [p[0], h, p[1]];
      if (finish) {
        curtainWall(walls, r, i, y - 12, top[i], finish, run, a, top[j]);
        run += Math.hypot(r[j][0] - r[i][0], r[j][1] - r[i][1]);
      } else
        solid.quad(
          at(r[i], y - 12),
          at(r[j], y - 12),
          at(a[j], top[j]),
          at(a[i], top[i]),
          tint,
        );
      solid.quad(
        at(a[i], top[i]),
        at(a[j], top[j]),
        at(b[j], top[j] + 0.5),
        at(b[i], top[i] + 0.5),
        seam,
      );
      solid.tri(
        at(b[i], top[i] + 0.5),
        at(b[j], top[j] + 0.5),
        [c[0], y - 6, c[1]],
        tint,
      );
    }
  } else if (id === 'w10726438') {
    // The flared crown of the Bund Center rises above the western blocks.
    const c1 = scaleRing(r, c, 0.88),
      c2 = scaleRing(r, c, 0.64);
    ringBelt(solid, r, c1, y - 23, y - 10, shadeStone);
    ringBelt(solid, c1, c2, y - 10, y - 3, ledge);
    flat(solid, c2, y - 3, shadeStone);
    for (let i = 0; i < r.length; i++) {
      const j = (i + 1) % r.length;
      for (let k = 0; k < 3; k++) {
        const t = (k + 0.5) / 3,
          at = (s, rad, h) => [
            (r[i][0] * (1 - s) + r[j][0] * s - c[0]) * rad + c[0],
            h,
            (r[i][1] * (1 - s) + r[j][1] * s - c[1]) * rad + c[1],
          ];
        solid.tri(
          at(t - 0.12, 0.96, y - 19),
          at(t + 0.12, 0.96, y - 19),
          at(t, 0.72, y - (k === 1 ? 0 : 4)),
          ledge,
        );
      }
    }
  }
}
// For mapped pitched roofs, clip each triangulated patch against roof ridges.
// This also preserves concave roof plans and open courtyards.
export function mappedRoof(poly, y, rise, shape, solid, colour, bearing) {
  const ring = poly[0],
    c = mean(ring),
    eaves = y - rise;
  if (
    (shape === 'mansard' || shape === 'pyramidal' || shape === 'dome') &&
    poly.length === 1
  ) {
    const mid = scaleRing(ring, c, shape === 'pyramidal' ? 0.42 : 0.86),
      top = scaleRing(ring, c, shape === 'mansard' ? 0.73 : 0.09);
    ringBelt(solid, ring, mid, eaves, eaves + rise * 0.65, colour);
    ringBelt(solid, mid, top, eaves + rise * 0.65, y, colour);
    flat(solid, top, y, colour);
    return;
  }
  let span = 0,
    n = [1, 0];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      len = Math.hypot(dx, dz);
    if (len > span) {
      span = len;
      n = [-dz / len, dx / len];
    }
  }
  if (bearing !== undefined) {
    // OSM roof:direction is the bearing of descent. Game +Z points south.
    const theta = (bearing * Math.PI) / 180;
    n = [-Math.sin(theta), Math.cos(theta)];
  }
  const lo = Math.min(...ring.map((p) => dot(p, n))),
    hi = Math.max(...ring.map((p) => dot(p, n)));
  const across = (p) => (dot(p, n) - lo) / (hi - lo || 1);
  const h = (p) => {
    const t = across(p);
    return (
      eaves +
      rise *
        (shape === 'skillion'
          ? t
          : shape === 'round'
            ? Math.sin(Math.PI * t)
            : 1 - Math.abs(2 * t - 1))
    );
  };
  const verts = poly.flat(),
    vectors = (r) => r.map((p) => new T.Vector2(...p));
  const clip = (ring, k, sign) => {
    const out = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length],
        da = (across(a) - k) * sign,
        db = (across(b) - k) * sign;
      if (da >= 0) out.push(a);
      if (da < 0 !== db < 0) {
        const t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out;
  };
  const at = (p) => [p[0], h(p), p[1]];
  const cuts =
    shape === 'skillion'
      ? [0, 1]
      : shape === 'round'
        ? [0, 0.25, 0.5, 0.75, 1]
        : [0, 0.5, 1];
  for (const indices of T.ShapeUtils.triangulateShape(
    vectors(ring),
    poly.slice(1).map(vectors),
  )) {
    const tri = indices.map((i) => verts[i]);
    for (let j = 1; j < cuts.length; j++) {
      const face = clip(clip(tri, cuts[j - 1], 1), cuts[j], -1);
      for (let i = 1; i < face.length - 1; i++)
        solid.tri(at(face[0]), at(face[i]), at(face[i + 1]), colour);
    }
  }
  for (const r of poly)
    for (let i = 0; i < r.length; i++) {
      const a = r[i],
        b = r[(i + 1) % r.length],
        order = cuts
          .filter((t) => (across(a) - t) * (across(b) - t) < 0)
          .map((t) => (t - across(a)) / (across(b) - across(a)))
          .sort((x, y) => x - y);
      let from = a;
      for (const u of [...order, 1]) {
        const to = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
        solid.quad(
          [from[0], eaves, from[1]],
          [to[0], eaves, to[1]],
          at(to),
          at(from),
          colour,
        );
        from = to;
      }
    }
}
function publishedTower(b, outer, walls, solid, finish) {
  // These sources give the architectural top. Only the tower rises above the
  // podium. Use the straight and curved edges of the mapped base for its plan.
  let plan, top, topWidth;
  if (b.id === 'w965004738') {
    plan = outer.slice(1, 18);
    top = b.apex - 3.3;
    topWidth = 0.96;
  } else if (b.id === 'r12981053') {
    plan = [outer[3], outer[4], outer[9], outer[11]];
    plan = scaleRing(plan, mean(plan), 0.8);
    top = b.apex - 38;
    topWidth = 0.82;
  } else return;
  const centre = mean(plan),
    cap = scaleRing(plan, centre, topWidth);
  let run = 0;
  for (let i = 0; i < plan.length; i++) {
    const j = (i + 1) % plan.length,
      a = plan[i],
      c = plan[j],
      u = Math.hypot(c[0] - a[0], c[1] - a[1]) / 25;
    if (finish) {
      curtainWall(walls, plan, i, b.h, top, finish, run);
      run += u * 25;
      continue;
    }
    surveyWindowLayout(walls,b,null,run*12/25);
    run += u*25;
    walls.quad(
      [a[0], b.h, a[1]],
      [c[0], b.h, c[1]],
      [c[0], top, c[1]],
      [a[0], top, a[1]],
      WHITE,
      [
        [0, b.h / 30],
        [u, b.h / 30],
        [u, top / 30],
        [0, top / 30],
      ],
    );
  }
  const roof = b.id === 'r12981053' ? b.apex - 16 : b.apex;
  ringBelt(solid, plan, cap, top, roof, linear('#8b9fa9'));
  flat(solid, cap, roof, greyRoof);
  if (roof < b.apex) {
    const pivot = (u, y, v) => [centre[0] + u, y, centre[1] + v],
      tool = artisan(solid, pivot);
    tool.loft(
      0,
      0,
      [
        [roof, 2],
        [roof + 6, 1.15],
        [b.apex, 0.25],
      ],
      greyRoof,
      8,
    );
  }
}
// The Grand Tower has roof-only parts. The Bank of Shanghai's outer boundary
// also encloses the low six-storey podium. Its separate tower part carries the height.
const greyRoof = linear('#74858c');
const architectureMaterials = new WeakMap(), claddingMaps = new Map();
function buildingMaterials(atlas, roofAtlas, reflectionAtlas, reflectionCatalog, night) {
  let versions = architectureMaterials.get(atlas);
  if (!versions) architectureMaterials.set(atlas, versions = new Map());
  if (versions.has(night)) return versions.get(night);
  const wall = night ? material : (map = null) =>
    new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide });
  const materials = {
    plain: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    historicStone: wall(),
    curtain: curtainMaterial(reflectionAtlas, reflectionCatalog, night),
    aurora: auroraLetters(night),
    photo: night ? waterfrontMaterial(atlas) : wall(atlas),
  };
  for (const skin of ['stone', 'brick', 'glass', 'ifc', 'gold', 'urban']) {
    if (!claddingMaps.has(skin)) claddingMaps.set(skin, cityCladding(skin));
    const glass = skin === 'glass' || skin === 'ifc' || skin === 'gold';
    const map = claddingMaps.get(skin);
    materials[skin] = glass ? cityGlass(map, night) : night ? surveyedMasonryNight(map, skin) : surveyedMasonryDay(map, skin);
  }
  if (night) materials.historicStone.color.setRGB(0.52, 0.54, 0.6);
  materials.roofs = wall(roofAtlas);
  materials.roofs.alphaTest = 0.45;
  materials.roofs.polygonOffset = true;
  materials.roofs.polygonOffsetFactor = -2;
  materials.roofs.polygonOffsetUnits = -2;
  versions.set(night, materials);
  return materials;
}
const buildingIndex = new WeakMap();
function lightSurvey(group, data, night) {
  const mats = buildingMaterials(data.atlas, data.roofAtlas, data.reflectionAtlas, data.reflectionCatalog, night);
  group.traverse((mesh) => {
    const surface = mesh.userData.shanghaiSurface;
    if (!surface) return;
    mesh.material = mats[surface];
    mesh.castShadow = mesh.receiveShadow = !night;
  });
}
// The podium GLB contains separate entrances along 650 m of the Bund.
// Entering the nearest end of the file must not upload every distant doorway.
export function podiumDetailRange(model, radius) {
  const eye = new T.Vector3();
  model.updateWorldMatrix(true,true);
  const entries = model.children.map(node => [node,new T.Box3().setFromObject(node)]);
  return (position) => {
    eye.set(position.x,position.y ?? 0,position.z);
    for (const [node,bounds] of entries)
      node.visible = bounds.distanceToPoint(eye) <= radius + (node.visible ? 25 : 0);
  };
}

export function waterfrontStreetRows(building,top,base,polygons=building.poly) {
  const id=osmID(building.id);
  return streetBuildingRows(polygons.map(([outer,...holes])=>[top,base,outer,0,holes,id]));
}

export function addShanghaiBuildings(
  root,
  district,
  { surveyIds, night = true } = {},
) {
  const {survey, photos, atlas, roofAtlas, models, podium, riverfront, info, infoSpec, reflectionAtlas, reflectionCatalog} = district;
  const group = new T.Group(), sharedIds = new Set();
  const modelsLighting = [];
  group.name = '上海两岸街区';
  group.userData.riverSilhouette = true;
  root.add(group);
  const replaced = new Set(['w440730276', 'w520214798']);
  if (!surveyIds) {
    for (const id of district.completedFootprints ?? []) replaced.add(id);
    // The night race can remain parked in memory while free driving nearby.
    // The same registered chunks supply both scenes and keep one set of GPU buffers.
    for (const entry of district.waterfrontEntries ?? []) {
      for (const id of [...(entry.replaceIds ?? []), ...(entry.surveyIds ?? [])]) sharedIds.add(surveyID(id));
      const chunk = acquireSurveyBuildings(district, entry, night).group;
      chunk.userData.cityLandmark = entry.id;
      group.add(chunk);
    }
    info.position.set(infoSpec.originXZ[0], infoSpec.floorY, infoSpec.originXZ[1]);
    openHotelPodium(podium);
    group.add(podium, riverfront, info);
    group.userData.updatePodium = podiumDetailRange(podium,700);
    for (const object of [riverfront, info]) object.userData.flightStructure = true;
    for (const object of [podium, riverfront, info])
      modelsLighting.push(landmarkLighting(object, night, false));
    for (const {entry, object} of district.surveyModels ?? []) {
      group.add(object);
      modelsLighting.push(landmarkLighting(object, night, isSurveyedBuilding(entry), entry.kind === 'yanan-landmark'));
      const frontages = addNanjingLandmarkFrontages(entry,object,night);
      if (frontages) modelsLighting.push(frontages);
    }
    for (const { entry, object } of models) {
      const id = entry.osmid.replace('way/', 'w').replace('relation/', 'r');
      replaced.add(id);
      modelsLighting.push(landmarkLighting(object, night, true));
      object.name = entry.name;
      object.userData.flightStructure = true;
      object.position.set(entry.projectXZ[0], 0, entry.projectXZ[1]);
      object.rotation.y = entry.rotationYRadians ?? 0;
      object.scale.setScalar(entry.scale ?? 1);
      group.add(object);
    }
  }
  const materials = buildingMaterials(atlas, roofAtlas, reflectionAtlas, reflectionCatalog, night);
  let byID = buildingIndex.get(survey);
  if (!byID) buildingIndex.set(survey, byID = new Map(survey.buildings.map((b) => [b.id, b])));
  const blocks = new Map();
  function localBatch(x, z, type) {
    const key = Math.floor(x / 780) + ',' + Math.floor(z / 780) + '/' + type;
    if (!blocks.has(key)) blocks.set(key, { type, batch: new Batch() });
    return blocks.get(key).batch;
  }
  const cornerHouses = new Set(['w178407323', 'w178407328', 'w178407330', 'w178407333']);
  const records = surveyIds ? surveyIds.map((id) => byID.get(id)).filter(Boolean) : survey.buildings;
  for (const record of records) {
    const b = elevations[record.id] ? { ...record, ...elevations[record.id] } : record;
    if (
      sharedIds.has(b.id) || replaced.has(b.id) ||
      replaced.has(b.parent) ||
      b.id === 'w178407326' ||
      b.id === 'w177995048'
    )
      continue;
    const number = faceNumber(b.bund),
      photo = photos.walls[number],
      front = b.front && bundFront(b);
    const hotel=b.id==='r2376366';
    if (hotel) addPeaceHotel(group);
    const bodyTop = bodyHeights[number] ?? (cornerHouses.has(b.id) ? 39.4 : b.h),
      bodyBase = cornerHouses.has(b.id) ? 37.5 : (b.base ?? 0.08);
    if (b.covered && !front) continue;
    const parent = byID.get(b.parent);
    const finish =
      !front && buildingFinish(b, parent, reflectionCatalog?.buildings[b.id]);
    const footprint = b.id === infoSpec.sourceBuildingId ? infoSpec.retainedPoly : exchangeSpan(b);
    for (const [h,base,outer,,holes,id] of waterfrontStreetRows(b,bodyTop,bodyBase,footprint)) {
      const poly = [outer,...holes], roofLevel = h===bodyTop;
      const [x, z] = mean(poly[0]);
      const solid = localBatch(x, z, front ? 'historicStone' : 'plain');
      if (b.id === 'w153273252') exchangeTrusses(solid, outer, base, h);
      if (hasStreetSoffit(id,outer,base,holes))
        flat({tri:(a,b,c,colour)=>solid.tri(c,b,a,colour)},outer,base,greyRoof,holes);
      if (roofLevel && b.id === 'w520990200') auroraSign(poly[0], h, localBatch(x, z, 'aurora'));
      const style = front
        ? number === '19' || number === '9'
          ? 'brick'
          : 'stone'
        : (facades[b.id] ?? facades[b.parent] ?? b.skin);
      const walls = localBatch(x, z, finish ? 'curtain' : style),
        panels = photo ? localBatch(x, z, 'photo') : null;
      if (b.id === 'w525374006') {
        telecomMast(poly[0], byID.get('w525374009').h, b.h, solid);
        continue;
      }
      if (b.id === 'w166602811' && finish) {
        bankOfShanghai(poly[0], finish, walls, solid);
        continue;
      }
      const ifc = b.id === 'w423304682' || b.id === 'w164968674',
        customs = b.id === 'w165166861',
        crowned = ifc || customs || b.id === 'w10726438' || b.id === 'w899205736';
      const rise =
        b.roof && !front && !crowned
          ? Math.min(
              h - base - 0.1,
              b.roofRise ??
                (b.id === 'w281580982' ? 10 : Math.max(1.5, Math.min(4.8, h * 0.18))),
            )
          : 0;
      const eaves = customs
        ? h - 6.6
        : ifc
          ? h - 12
          : b.id === 'w10726438'
            ? h - 23
            : b.id === 'w899205736'
              ? h - 10
              : h - rise;
      const tint =
        b.tint && /^#[a-f0-9]{6}$/i.test(b.tint) && style !== 'gold'
          ? linear(b.tint)
          : WHITE;
      for (const [ringIndex, ring] of poly.entries()) {
        let run = 0;
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i],
            c = ring[(i + 1) % ring.length],
            dx = c[0] - a[0],
            dz = c[1] - a[1],
            len = Math.hypot(dx, dz);
          const from = run;
          run += len;
          if (len < 0.06 || eaves <= base) continue;
          const at = (p, y) => [p[0], y, p[1]];
          const pieces=hotel && !ringIndex ? facadePieces(a,c) : [[0,1,false]];
          const point=t=>[a[0]+dx*t,a[1]+dz*t];
          if (photo && ringIndex === 0 && front.isFront(a, c)) {
            const [u0, v0, u1, v1] = photo.uv;
            const u = (p) => u0 + Math.min(1, Math.max(0, front.u(p))) * (u1 - u0);
            const lo = base + (h - base) * photo.wall[0],
              hi = base + (h - base) * photo.wall[1];
            for(const [t0,t1,gate] of pieces){
              const l=point(t0),r=point(t1),y=gate?4.22:lo;
              const v=v0+(v1-v0)*(y-lo)/(hi-lo);
              if(!gate && lo>base+.02)solid.quad(at(l,base),at(r,base),at(r,lo),at(l,lo),shadeStone);
              photoPanel(panels,at(l,y),at(r,y),at(r,hi),at(l,hi),[1.02,.97,.86],
                [[u(l),v],[u(r),v],[u(r),v1],[u(l),v1]]);
            }
            if (hi < h - 0.01)
              solid.quad(at(a, hi), at(c, hi), at(c, h), at(a, h), stone);
          } else if (finish) {
            if (b.id === 'w803292747' && Math.max(a[0], c[0]) < -424 && len > 50) {
              // Two west-facing Mirror Halls, 55 m wide. The remaining elevations are stone.
              const mirror = {
                ...finish,
                mode: 0,
                tint: linear('#617685'),
                occupancy: 0,
                frameTint: linear('#9ba8aa'),
                spandrelTint: linear('#6e7a80'),
                accent: 6,
                bayMetres: 3,
                floorMetres: 12,
                frame: 0.024,
                spandrel: 0.018,
                roughness: 0.16,
              };
              for (const [bottom, top, surface] of [
                [base, 5.5, finish],
                [5.5, 11.5, mirror],
                [11.5, 13.2, finish],
                [13.2, 25.2, mirror],
                [25.2, eaves, finish],
              ])
                curtainWall(walls, ring, i, bottom, top, surface, from);
            } else if (b.id === 'w520990200') {
              const band = {
                ...finish,
                tint: linear('#3d443c'),
                spandrelTint: linear('#3d443c'),
                accent: 0,
                occupancy: 0,
              };
              const signBacking = { ...finish, occupancy: 0, accent: 0 };
              curtainWall(walls, ring, i, base, eaves - 18, finish, from);
              curtainWall(walls, ring, i, eaves - 18, eaves - 12, band, from);
              curtainWall(walls, ring, i, eaves - 12, eaves, signBacking, from);
            } else {
              curtainWall(walls, ring, i, base, eaves, finish, from);
            }
          } else {
            const panelWidth =
              style === 'glass' || style === 'ifc' || style === 'gold' ? 25 : 22;
            const masonry = style === 'stone' || style === 'brick' || style === 'urban';
            const measuredFloor = (eaves-base) / b.levels;
            const useLevels = masonry && measuredFloor >= 2.25 && measuredFloor <= 6.5;
            const floorHeight = front ? h / Math.max(3,b.levels || 5) : useLevels ? measuredFloor : 3.55;

            const col = light(
              tint,
              0.74 + (0.18 * Math.abs(dx)) / len + (0.08 * dz) / len,
            );
            for(const [t0,t1,gate] of pieces) {
              // The mapped light wells begin over the restored double-height
              // public floor. Their upper walls and roof remain in place.
              const low=gate?4.22:hotel && ringIndex>0 ? 8.48:base;
              const l=point(t0),r=point(t1),x0=len*t0/panelWidth,x1=len*t1/panelWidth;
              const y0=low/(8*floorHeight),y1=eaves/(8*floorHeight);
              surveyWindowLayout(walls,b,parent,(from+len*t0)*(masonry ? 6 : 12)/panelWidth);
              walls.quad(at(l,low),at(r,low),at(r,eaves),at(l,eaves),col,
                [[x0,y0],[x1,y0],[x1,y1],[x0,y1]]);
            }
            if (
              number === '20' &&
              ringIndex === 0 &&
              len > 95 &&
              (a[1] + c[1]) / 2 > -1675
            ) {
              // Only the central entrance wing was photographed from Nanjing Road.
              const side = photos.walls['sassoon-nanjing'];
              if (side) {
                const [left, right] = a[0] < c[0] ? [a, c] : [c, a],
                  w = (h - base) * (side.wall[1] - side.wall[0]) * 1.329;
                const at = (t, y) => [
                  left[0] + (right[0] - left[0]) * t,
                  y,
                  left[1] + (right[1] - left[1]) * t + 0.035,
                ];
                const [u0, v0, u1, v1] = side.uv,
                  t0 = 0.5 - w / (2 * len),
                  t1 = 0.5 + w / (2 * len),
                  lo = Math.max(5.34,base+(h-base)*side.wall[0]),
                  crop=v0+(v1-v0)*(1-(h-lo)/((h-base)*(1-side.wall[0])));
                photoPanel(
                  panels,
                  at(t0, lo),
                  at(t1, lo),
                  at(t1, h),
                  at(t0, h),
                  [1, 0.97, 0.87],
                  [
                    [u0, crop],
                    [u1, crop],
                    [u1, v1],
                    [u0, v1],
                  ],
                );
              }
            }
          }
        }
      }
      if (customs) {
        flat(solid, poly[0], eaves, greyRoof);
        customsLantern(solid, poly[0], h);
      } else if (crowned) addPudongCrown(b.id, poly, h, solid, walls, finish);
      else if (rise > 0)
        mappedRoof(
          poly,
          h,
          rise,
          b.roof,
          solid,
          linear(
            b.roofTint ??
              (b.roofBearing !== undefined || b.id === 'w281580982'
                ? '#64747e'
                : '#62615b'),
          ),
          b.roofBearing,
        );
      else
        flat(
          solid,
          poly[0],
          h,
          front
            ? shadeStone
            : linear(
                style === 'gold' ? '#9d9469' : style === 'stone' ? '#837b6f' : '#586472',
              ),
          poly.slice(1),
        );
      if (roofLevel && b.apex && (b.id === 'w965004738' || b.id === 'r12981053'))
        publishedTower(
          b,
          poly[0],
          finish ? walls : localBatch(x, z, 'glass'),
          solid,
          finish,
        );
      if (roofLevel && front)
        addRoofDetails(
          number,
          front,
          h,
          byID,
          solid,
          localBatch(x, z, 'roofs'),
          photos.roofs[number],
        );
    }
  }
  for (const { type, batch } of blocks.values()) {
    const mesh = batch.mesh(materials[type]);
    if (!mesh) continue;
    if (type === 'curtain') finishCurtainGeometry(mesh.geometry, batch);
    if (batch.windowLayout) mesh.geometry.setAttribute('windowLayout',
      new T.Float32BufferAttribute(batch.windowLayout, 3));
    if (batch.eaves)
      mesh.geometry.setAttribute(
        'eaveHeight',
        new T.Float32BufferAttribute(batch.eaves, 1),
      );
    mesh.userData.shanghaiSurface = type;
    mesh.userData.flightStructure = true;
    mesh.castShadow = mesh.receiveShadow = !night;
    group.add(mesh);
  }
  if (!surveyIds) group.userData.setNight = (value) => {
    lightSurvey(group, district, value);
    for (const lighting of modelsLighting) lighting.setNight(value);
  };
  return staticScenery(group);
}

// The day and night versions differ only in surface lighting. Reuse the same
// measured geometry, including the facade shader's survey attributes, for both.
const registered = new WeakMap();
export function acquireSurveyBuildings(data, entry, night) {
  let chunks = registered.get(data.survey);
  if (!chunks) registered.set(data.survey, chunks = new Map());
  let record = chunks.get(entry.id);
  if (!record) {
    const base = new T.Group();
    const ids = (entry.surveyIds ?? entry.replaceIds).map(surveyID);
    const template = addShanghaiBuildings(base, data, {surveyIds: ids, night});
    record = {template, users: 0};
    chunks.set(entry.id, record);
  }
  record.users++;
  const group = record.template.clone(true);
  lightSurvey(group, data, night);
  let held = true;
  return {group, setNight(value) { if (night !== value) { night = value; lightSurvey(group, data, night); } }, release() {
    if (!held) return;
    held = false;
    if (--record.users) return;
    chunks.delete(entry.id);
    record.template.traverse((o) => o.geometry?.dispose());
  }};
}
