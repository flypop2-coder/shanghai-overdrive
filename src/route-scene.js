import {approachEdges,approachHeight,joinStreetCorners} from './street-seams.js';
import {changzhiEdges,changzhiWay} from './changzhi-road.js';
import {boxRoute} from './box-route.js';
import {xinjianRoad} from './xinjian-tunnel.js';
import {ringUnderpass} from './ring-underpass.js';
import {renminRoad} from './renmin-tunnel.js';
import { roadStructureMaterial } from './viaduct-material.js';
import { urbanBuildingDetail, recessedLobby } from './urban-building-detail.js';
import { yananMainline, addYananDeck, yananPier } from './yanan-deck-finish.js';
import { nanjingPavingWay } from './nanjing-paving.js';
import { squareBuilding } from './peoples-square-architecture.js';
import { nanjingBuildingTags } from './nanjing-building-survey.js';
import {blockRange,blockStream,gridStream,mapWork,finishWork} from './map-work.js';
import {mergeSteps,MountedRoadAsphalt,roadAsphalt} from './asphalt-coverage.js';
import { parkSurvey } from './north-bund-park-site.js';
import {addNanpuBridge} from './nanpu-bridge.js';
import {addNanpuApproaches,nanpuApproachRange,nanpuSupportsOwned} from './nanpu-approaches.js';
import {surveyedApproach} from './suzhou-bridgehead.js';
import {addSuzhouJunctions} from './suzhou-junction-scene.js';
import { clearPierPoint, pierStations } from './pier-clearance.js';
import { outdoorAsphalt } from './retail-street-walls.js';
import { hasStreetSoffit, streetBarriers, streetBuildingRows } from './drivable-clearance.js';
import { centerYellow, laneWhite } from './road-paint.js';
import { yananGlazing } from './yanan-glazing.js';
import { documentedHengfuWall, hengfuSpire, loadHengfu, nearHengfu } from './hengfu-streetscape.js';
import { addWukangPavements, loadWukangPavements, nearWukang } from './wukang-pavements.js';
import {wukangPlaza} from './wukang-place.js';
import { installWukangShops, wukangBuilding } from './wukang-junction.js';
import { registerPlaza } from './wukang-plaza.js';
import { loadYananCorridor } from './yanan-corridor.js';
import { junctionsForRace, districtCrossingPath, districtPaintBatches, districtRoadStyles, attachDistrictPaint, districtStreetDetails } from './district-junctions.js';
import { districtStreetSection, surveyedRoadPoints, streetWidthAt } from './district-road-sections.js';
import { isEastDaming, northBundRoad } from './north-bund-road.js';
import { trimCrossingBeds, trimBedSteps } from './bund-junctions.js';
import {approachKerbs} from './century-kerbs.js';
import { portalOpenings, portalStations, portalTerrain } from './portal-terrain.js';
import { addBundPaint } from './bund-road-markings.js';
import { bundFootprint, bundRoadSurveys } from './bund-road-survey.js';
import { attachBundStreetLights, isBundLightPosition } from './bund-street-lights.js';
import creekSpans from './district-creek-bridges.json' with {type:'json'};
import hongkouBridges from './hongkou-bridges.json' with { type: 'json' };
import * as T from 'three';
import { addBuildingWalls, walkSurface } from './walk-surfaces.js';
import { addSurveyedWalls } from './surveyed-buildings.js';
import { waterMaterial } from './river-material.js';
import { prepareWaterSurface } from './tidal-water-surface.js';
import { StreetAcoustics } from './street-acoustics.js';
import { addRoadside, loadRoadside } from './roadside.js';
import { dividerOpen } from './course.js';
import { addParallelRoad, dividerCuts, intersectionPaintGap, uncoveredRoadLines } from './parallel-road.js';
import { addLaneDashCuts, edgeLineOffset, laneBoundary, laneDashAt } from './motor-lanes.js';
import { elevatedDeck, elevatedLanePaint } from './elevated-road-paint.js';
import {addVerifiedBridgeSides,hasVerifiedBridgeBed} from './verified-bridge-sections.js';
import {deckHeight,hasDeckGrade,isGroundApproach} from './elevated-road-grades.js';
import {elevatedWayStation} from './elevated-road-sections.js';
import { pavedStreetEdges } from './ground-road-joins.js';
import {atStreetGrade,streetDatum,streetGradeEdges,drapeGroundQuad} from './street-elevation.js';
import { joinedEdges } from './street-plan.js';
import { loadAsphalt, asphaltMaterial, mappedMinorWay, minorStreetRuns } from './road-surface.js';
import { mappedRoof } from './shanghai-architecture.js';
import {insideHongqiao} from './hongqiao-venue.js';
import { insidePvg, pvgNativeHalls } from './pvg-venue.js';
import { GameModelLoader } from './game-model-loader.js';
import { captureStreetReflection, raceAtmosphere, streetSunShadows } from './race-atmosphere.js';
import { dayWindowHeights, dayWindowPads, FacadeBatch, facadeProfile, nightFacadeMaterial } from './night-facades.js';
import { installDayGrassVariation, modelGrassProfile } from './grass-material.js';
import { centralGround, parkGroundMaterial } from './central-ground.js';
import { streetLighting } from './street-lights.js';
import { loadDistrictLamps } from './district-street-lamps.js';
import { staticScenery, Batch, flat, linear, meshInto } from './city-geometry.js';
import { RoadBoundaries } from './road-boundaries.js';
import { installDistrict, loadDistrict } from './imported-district.js';
import { importedFacadeLighting } from './imported-facade-night.js';
import { createLandmarkStream, isSharedLandmark, landmarkCatalog } from './city-landmarks.js';
import { connectedPlan, junctionApproaches, registeredDeckWay } from './connected-junctions.js';
import { acquireLandmark, landmarkURL, osmID } from './landmark-model.js';

const paint = Object.fromEntries(
  Object.entries({
    line: laneWhite,
    yellow: centerYellow,
    curb: 0xa79d8a,
    sidewalk: 0xa9a6a0,
    concrete: 0x9f9c90,
    deck: 0x686965,
    steel: 0x969da1,
    dark: 0x323a40,
    red: 0xc84232,
    white: 0xe6e3d3,
    runoff: 0x577360,
    gravel: 0xad9d85,
    grass: 0x647651,
    water: 0x607d83,
    apron: 0x929188,
    roof: 0x8c8a82,
    light: 0xffefbc,
  }).map(([k, v]) => [k, linear(v)]),
);
const material = (options) =>
  new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, ...options });
const white = [1, 1, 1];

export function dayFacade(style, wallMap) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const [wall, sill, glass] = [
    ['#afa99c', '#e2d9cb', '#52656c'],
    ['#75868a', '#aab9b9', '#4d7185'],
    ['#af9182', '#d6c3ae', '#52606a'],
    ['#a8aaab', '#d2d3c9', '#708288'],
  ][style];
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 256, 256);
  if (wallMap) {
    ctx.globalAlpha = style === 2 ? 0.79 : 0.55;
    for (let y = 0; y < 256; y += 64)
      for (let x = 0; x < 256; x += 64) ctx.drawImage(wallMap.image, x, y, 64, 64);
    ctx.globalAlpha = 1;
  }
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = sill;
    ctx.fillRect(0, y, 256, style === 1 ? 2 : 3);
    for (let x = 0; x < 256; x += 32) {
      const pad = dayWindowPads[style],
        w = 32 - pad * 2,
        h = dayWindowHeights[style];
      const g = ctx.createLinearGradient(x, y, x + 9, y + 26);
      g.addColorStop(0, glass);
      g.addColorStop(0.38, (x / 32 + y / 32) % 3 === 0 ? '#a5b2ae' : '#8499a4');
      g.addColorStop(1, '#415155');
      ctx.fillStyle = '#686a62';
      ctx.fillRect(x + pad - 1, y + 5, w + 2, h + 2);
      ctx.fillStyle = g;
      ctx.fillRect(x + pad, y + 5, w, h);
      ctx.fillStyle = sill;
      ctx.fillRect(x + 15, y + 5, 1.4, h);
      ctx.fillRect(x + pad, y + 5 + h, w + 1, 2);
      if (style === 0 && ((x + y) / 32) % 5 === 0) {
        ctx.fillStyle = '#aba798';
        ctx.fillRect(x + 2, y + 24, 28, 4);
      }
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
function onRoad(p, offset, h = 0) {
  return [p.x - p.tz * offset, p.y + h, p.z + p.tx * offset];
}
function band(batch, a, b, left, right, dy, color, uv, nextLeft = left, nextRight = right) {
  batch.quad(
    onRoad(a, left, dy),
    onRoad(a, right, dy),
    onRoad(b, nextRight, dy),
    onRoad(b, nextLeft, dy),
    color,
    uv,
  );
}
function sidewall(batch, a, b, offset, low, high, color, nextOffset = offset) {
  batch.quad(
    onRoad(a, offset, low),
    onRoad(b, nextOffset, low),
    onRoad(b, nextOffset, high),
    onRoad(a, offset, high),
    color,
  );
}
// Cuboids are batched with the rest of each road sector, including bridge piers.
function box(batch, x, y, z, rx, ry, rz, col) {
  const a = [x - rx, y, z - rz],
    b = [x + rx, y, z - rz],
    c = [x + rx, y, z + rz],
    d = [x - rx, y, z + rz];
  const cap = (p) => [p[0], y + ry, p[2]],
    A = cap(a),
    B = cap(b),
    C = cap(c),
    D = cap(d);
  batch.quad(a, A, B, b, col);
  batch.quad(b, B, C, c, col);
  batch.quad(c, C, D, d, col);
  batch.quad(d, D, A, a, col);
  batch.quad(D, C, B, A, col);
}
export function drawRoad(...args) {
  return finishWork(drawRoadSteps(...args));
}
export function* drawRoadSteps(course, start, end, mats, plan, hasModelSurface, raceMarkings = true, replacements) {
  if(course.data?.renmin)return renminRoad(course,start,end,mats);
  if(boxRoute(course))return ringUnderpass(course,start,end,mats);
  if(course.data.xinjian)return xinjianRoad(course,start,end,mats,plan);
  // The registered Bund street already includes pavement and markings, including
  // the part of Waibaidu Road underneath the old negative starting-grid extension.
  const owned = course.data.modelDeck;
  if (owned) {
    const group=new T.Group();
    if(start<owned[0])group.add(yield* roadGeometrySteps(course,start,Math.min(end,owned[0]),mats,plan,hasModelSurface,raceMarkings));
    if(end>owned[1])group.add(yield* roadGeometrySteps(course,Math.max(start,owned[1]),end,mats,plan,hasModelSurface,raceMarkings));
    const from=Math.max(start,owned[0]), to=Math.min(end,owned[1]);
    const bucket=replacements?.forBridge(course.data.modelLandmark);
    if(bucket && from<to){
      // Supply tyres and the loading frame with the same graded pavement until
      // the painted, surveyed deck is mounted. Keep this fallback on a failed load.
      const fallback=yield* roadGeometrySteps(course,from,to,mats,plan,false,false);
      fallback.traverse(mesh=>{delete mesh.userData.asphaltOwner;});
      group.add(fallback);
      group.userData.releaseBridgeFallback=replacements.bind(bucket,fallback);
    }
    return group;
  }
  const spec = bundRoadSurveys.get(course.id);
  if (spec && plan.bundArea) {
    const [first,last]=spec.range;
    const g=new T.Group();
    if (course.id!=='bund-lujiazui' && start<first)
      g.add(yield* roadGeometrySteps(course,start,Math.min(end,first),mats,plan,hasModelSurface,raceMarkings));
    if (end>last+.002) {
      const from=Math.max(start,last);
      if (replacements && course.data.bridgeSurvey) {
        const [lo,hi]=nanpuApproachRange;
        if(from<lo)g.add(yield* roadGeometrySteps(course,from,Math.min(end,lo),mats,plan,hasModelSurface,raceMarkings));
        if(end>hi)g.add(yield* roadGeometrySteps(course,Math.max(from,hi),end,mats,plan,hasModelSurface,raceMarkings));
      } else g.add(yield* roadGeometrySteps(course,from,end,mats,plan,hasModelSurface,raceMarkings));
    }
    return g;
  }
  return yield* roadGeometrySteps(course,start,end,mats,plan,hasModelSurface,raceMarkings);
}

// Fixed bridge pavement remains visible from the opposite bank and high above
// the streaming radius. The same registered course owns the near driving deck.
export function addNanpuCrossing(scene,network,mats,night,distant=false) {
  const road=network.road('bund-lujiazui');
  const root=new T.Group();root.name='南浦大桥 · 跨江路面与引桥';scene.add(root);
  const plan=connectedPlan(network,road);
  const [start,end]=distant ? road.data.bridgeSurvey.mainBridge : nanpuApproachRange;
  for(let s=start;s<end;s+=360)root.add(roadGeometry(road,s,Math.min(s+360,end),mats,plan,false,false));
  const structures=new T.Group();root.add(structures);
  const main=addNanpuBridge(structures,road,night), approaches=addNanpuApproaches(structures,night);
  return {root,setNight(value){main(value);approaches(value);},disposeMaterials(){
    const materials=new Set();structures.traverse(n=>{if(n.material)materials.add(n.material);});
    for(const material of materials){material.map?.dispose();material.dispose();}
  }};
}
// The river-side lanes are wider than the old opposing OSM way. Own their
// asphalt and median here so race entry, city streaming and flying use one mesh.
function addRiverApproach(root, road, rows, mats, plan) {
  const deck = new Batch(), median = new Batch(), grass = new Batch();
  const knots = new Set(rows.map((r) => r.s));
  for (let s = rows[0].s; s < rows.at(-1).s; s += 3) knots.add(s);
  const stations = [...knots].sort((a, b) => a - b);
  const edges = (s) => {
    const bank = road.parallelSection(s),
      main = road.roadEdges(s)[0];
    return {
      p: road.at(s),
      left: Math.min(bank.left, main),
      right: Math.min(bank.right, main),
      main,
    };
  };
  let a = edges(stations[0]);
  for (let i = 1; i < stations.length; i++) {
    const s = stations[i - 1],
      end = stations[i],
      b = edges(end),
      mid = road.parallelSection((s + end) / 2);
    const right = mid.open ? a.main : a.right,
      nextRight = mid.open ? b.main : b.right;
    const fill = (batch, l, r, ll, rr, h, color) => {
      if (r - l < 0.001 && rr - ll < 0.001) return;
      band(
        batch,
        a.p,
        b.p,
        l,
        r,
        h,
        color,
        undefined,
        ll,
        rr,
      );
    };
    fill(deck, a.left, right, b.left, nextRight, 0, white);
    if (!mid.open) {
      const y = mid.median === 1 ? 0.16 : 0.12;
      fill(
        mid.median === 1 ? grass : median,
        a.right,
        a.main,
        b.right,
        b.main,
        y,
        mid.median === 1 ? paint.grass : paint.curb,
      );
      if (a.main - a.right > 0.02 || b.main - b.right > 0.02) {
        sidewall(median, a.p, b.p, a.right, 0, y, paint.curb, b.right);
        sidewall(median, a.p, b.p, a.main, 0, y, paint.curb, b.main);
      }
    }
    a = b;
  }
  const group = new T.Group();
  group.name = '延安东路至金陵东路 · 江侧北行车道';
  meshInto(
    group,
    trimCrossingBeds(deck, plan.crossingBeds),
    mats.road,
  );
  meshInto(group, trimCrossingBeds(median, plan.crossingBeds), mats.solid);
  walkSurface(meshInto(group, trimCrossingBeds(grass, plan.crossingBeds), mats.medianGrass ?? mats.solid), 'grass');
  group.children.forEach((mesh) => {
    mesh.receiveShadow = true;
  });
  root.add(walkSurface(group));
}

export function addBundRoadSurface(scene,network,mats,lighting=scene.userData.streetLighting) {
  const group=new T.Group();
  group.name='中山东一路 · 连续路面';
  for(const spec of bundRoadSurveys.values()) {
    const road=network.roads.get(spec.id);
    if(!road) continue;
    const plan=connectedPlan(network,road);
    const obj=roadGeometry(road,spec.range[0],Math.min(road.length,spec.range[1]),mats,plan,false,false,true);
    if(spec.riverApproach) addRiverApproach(group,road,spec.riverApproach.rows,mats,plan);
    obj.name=spec.id;
    group.add(obj);
  }
  addSuzhouJunctions(group,mats,bundFootprint(network));
  addBundPaint(group,network,mats.road,lighting);
  scene.add(group);
  return group;
}

function roadGeometry(...args) {
  return finishWork(roadGeometrySteps(...args));
}
function* roadGeometrySteps(course,start,end,mats,plan,hasModelSurface,raceMarkings,registered=false) {
  const surface = new Batch(), hengfuSurface = new Batch(), grass = new Batch(),
    markings = new Batch(),
    plain = new Batch(),
    promenade = new Batch(),
    concreteWalk = new Batch(),
    detail = new Batch(),
    ceilingLights = new Batch(),
    span = 3;
  const last = Math.min(end, course.closed ? course.length : course.length + 120);
  const stations = new Set([start, last]);
  for (const s of plan.junctionStations ?? [])if(s>start && s<last)stations.add(s);
  for (let s = start + span; s < last; s += span) stations.add(s);
  const profile = course.data.carriageway;
  const minorRuns = registered ? [] : minorStreetRuns(course,mats.streetRoad);
  const boundaries = [
    ...portalStations(course), ...minorRuns.flatMap(([a,b])=>[a,b]),
    ...(course.bundSurvey?.riverApproach?.rows??[]).map(r=>r.s),
    ...dividerCuts(course.data,start,last), ...(course.data.bridgeSpan ?? course.data.trussDeck?.span ?? []), ...(profile?.paintedMedian ?? []).map(row => row[0]),
    ...(profile?.sideOpenings ?? []).flatMap(([a, b]) => [a, b]), ...(profile?.ranges ?? []).flat(),
  ];
  for (const s of boundaries) if (start < s && s < last) stations.add(s);
  if (!registered && course.id!=='shanghai-circuit') addLaneDashCuts(stations,course,start,last);
  const knots = [...stations].sort((a, b) => a - b);
  const circuitRoad = course.id === 'shanghai-circuit' || course.id === 'circuit-pitlane';
  let raisedDeck = false;
  const pairedBatches = { tarmac: plain, mark: markings, structure: detail, grass,
    colors: { white: paint.line, curb: paint.curb, planted: paint.grass, rail: paint.steel, deck: paint.deck } };
  for (let k = 1; k < knots.length; k++) {
    if(k%12===0)yield;
    const s = knots[k - 1], next = knots[k], mid = (s + next) / 2,
      a = course.at(s),
      b = course.at(next);
    const cross = course.carriageway(s), nextCross = cross && course.carriageway(next);
    const [, sectionKind, , lanes] = course.section(s, cross);
    const kind = plan.kindAt?.(mid, sectionKind) ?? sectionKind;
    const paintOwned = registered || cross?.markings===false || intersectionPaintGap(course.data,mid) || plan.bundArea?.contains((a.x+b.x)/2,(a.z+b.z)/2,0,(a.y+b.y)/2);
    const [left, right] = plan.width(s), [nl, nr] = plan.width(next);
    const circuit = kind === 'circuit',
      elevated = kind === 'elevated',
      tunnel = kind === 'tunnel',
      city = kind === 'street';
    const ceilingHeight = tunnel ? course.inUnderpass?.(mid)?.clearance ?? 5.5 : 0;
    const i = Math.floor(s / 6);
    const sharedWalk = !!(cross?.flags & 32);
    if (!hasModelSurface) {
      const minor = city && !circuitRoad && minorRuns.some(([first,last])=>first <= mid && mid < last);
      const changle = course.id === 'changle-east' || (course.id === 'yuyuan-changle-huashan' && mid >= 3821.9);
      let batch = changle && mats.hengfuRoad ? hengfuSurface : minor ? surface : plain;
      let coords;
      if (sharedWalk) {
        batch = s >= 1295.1 && s < 1566.7 ? concreteWalk : promenade;
        coords = [[left,s],[right,s],[nr,next],[nl,next]].map(([u,t]) => [u / 1.8, -t / 1.8]);
      }
      batch.quad(onRoad(a, left), onRoad(a, right), onRoad(b, nr), onRoad(b, nl), white, coords);
    }
    const paired = course.parallelSection(mid);
    const medianSide = paired && (paired.right < (left + right) / 2 ? -1 : 1);
    const expressEdges=cross && (elevated || kind==='highway' || paired?.median>=4);
    const dash=!paintOwned && !circuit && laneDashAt(course,mid);
    if (paired && !paired.surveyed && !hasModelSurface)
      addParallelRoad(course, s, next, a, b, [left, right], [nl, nr], paired, pairedBatches,
        paintOwned || (!expressEdges && (plan.openAt(mid,-1) || plan.openAt(mid,1))), dash);
    const finished = elevated && !hasModelSurface && yananMainline(course,mid);
    if (!tunnel && !circuit && !hasModelSurface &&
        (Math.max(a.y,b.y) > 2.5 || (paired?.level ?? 0) > 2.5)) {
      raisedDeck = true;
      // Project from the soffit. A second copy at driving height produces
      // self-shadow stripes on the asphalt at low camera angles.
      if (!finished && Math.min(a.y,b.y)>2.1)
        band(detail,a,b,left,right,-.94,paint.deck,undefined,nl,nr);
    }
    if (finished) {
      const wall = side => side !== medianSide && paired?.median !== 3 &&
        !plan.openAt(mid,side) && !plan.junctionAt?.(mid,side);
      const ends = (station,dir,side) => {
        const t=station+dir*.001;
        if (!yananMainline(course,t) || plan.openAt(t,side)) return true;
        if (paired || side===1) return false;
        const other=course.parallelSection(t);
        return other && other.right<(left+right)/2;
      };
      addYananDeck(detail,a,b,left,right,nl,nr,s,next,wall(-1),wall(1),ends);
    }
    // All strips use the same end width as the next strip's start, including
    // on interchanges, flyovers and at a streaming sector boundary.
    for (const side of [-1, 1]) {
      const surveyed = plan.street(mid, side);
      const edge = side < 0 ? left : right, nextEdge = side < 0 ? nl : nr;
      const ribbon = (l, r, h, col, batch=detail) =>
        band(
          batch,
          a,
          b,
          edge + side * l,
          edge + side * r,
          h,
          col,
          undefined,
          nextEdge + side * l,
          nextEdge + side * r,
        );
      const wall = (off, lo, hi, col) =>
        sidewall(detail, a, b, edge + side * off, lo, hi, col, nextEdge + side * off);
      if (!paintOwned && !sharedWalk && !plan.openAt(mid, side) && !(side === medianSide && dividerOpen(course.data, mid))) {
        if (expressEdges) {
          const u=edgeLineOffset(cross,side), v=edgeLineOffset(nextCross??cross,side);
          band(markings,a,b,u-.075,u+.075,.027,paint.line,undefined,v-.075,v+.075);
        } else ribbon(-0.3, -0.16, 0.027, paint.line, markings);
      }
      if (finished || side === medianSide || paired?.median === 3) continue;
      if (circuit) {
        const kerb = course.data.circuitDetails?.kerbs.find(([from, to, dir]) =>
          dir === side && from <= (s + next) / 2 && (s + next) / 2 < to);
        if (kerb) {
          const tint = Math.floor((s - kerb[0]) / 3) % 2 ? paint.red : paint.white;
          ribbon(0, kerb[3], 0.045, tint);
          wall(kerb[3], -0.18, 0.045, tint);
        }
      } else if (!tunnel && Math.min(a.y,b.y)<-.43 && !plan.junctionAt?.(mid,side)) {
        const topA=Math.max(1,.35-a.y), topB=Math.max(1,.35-b.y);
        const lip=side*.3;
        detail.quad(onRoad(a,edge),onRoad(b,nextEdge),onRoad(b,nextEdge,topB),onRoad(a,edge,topA),paint.concrete);
        detail.quad(onRoad(a,edge,topA),onRoad(b,nextEdge,topB),onRoad(b,nextEdge+lip,topB),onRoad(a,edge+lip,topA),paint.white);
      } else if ((elevated || kind === 'highway' || tunnel) && !(plan.junctionAt?.(mid,side))) {
        const h = tunnel ? ceilingHeight : 1;
        wall(0, 0, h, tunnel ? paint.curb : paint.concrete);
        ribbon(0, 0.3, h, paint.white);
        if (tunnel && i % 3 === 0) ribbon(-0.29, -0.07, h - 0.055, paint.light, mats.tunnelLens ? ceilingLights : detail);
      } else if (city && lanes > 1 && !surveyed && !plan.openAt(mid, side) && !(registered && course.id==='bund-lujiazui')) {
        band(detail, a, b, edge, edge + side * course.walkWidth(s, side), 0.13, paint.sidewalk,
          undefined, nextEdge, nextEdge + side * course.walkWidth(next, side));
        wall(0, 0, 0.13, paint.curb);
      }
      if (elevated || ((kind === 'highway' || city) && a.y > 2.1))
        wall(0.12, -0.94, 0, paint.deck);
    }
    if (tunnel) band(detail, a, b, left, right, ceilingHeight+.02, paint.dark, undefined, nl, nr);
    if (!paintOwned && !circuit && !sharedWalk && (expressEdges || (!plan.openAt(mid,-1) && !plan.openAt(mid,1)))) {
      const mark = (from, to, tint) =>
        band(markings, a, b, from - 0.07, from + 0.07, 0.03, tint, undefined, to - 0.07, to + 0.07);
      const count = cross ? cross.opposing + cross.forward : lanes;
      const lo = left + (cross?.leftMargin ?? 0), hi = right - (cross?.rightMargin ?? 0);
      const nextLo = nl + (nextCross?.leftMargin ?? 0), nextHi = nr - (nextCross?.rightMargin ?? 0);
      const pattern = cross && course.lanePattern(s, cross);
      const after = cross && course.lanePattern(next, cross);
      const median = course.paintedMedian(s), nextMedian = course.paintedMedian(next);
      const startLayout = cross ?? {forward:count,opposing:0,left,right,leftMargin:0,rightMargin:0};
      // At a lane-count knot the incoming line must meet its own taper endpoint.
      const endLayout = nextCross && nextCross.forward===startLayout.forward && nextCross.opposing===startLayout.opposing ? nextCross :
        {...startLayout,left:nl,right:nr,leftMargin:nextCross?.leftMargin??0,rightMargin:nextCross?.rightMargin??0};
      for (let lane = 1; lane < count; lane++) {
        const divider = lane === cross?.opposing;
        if (divider || pattern?.solid.includes(lane) || dash) {
          const u = laneBoundary(startLayout,lane,pattern,median), v = laneBoundary(endLayout,lane,after,nextMedian);
          mark(u, v, divider ? paint.yellow : paint.line);
          if (divider && (median || nextMedian)) mark(median?.[1] ?? u, nextMedian?.[1] ?? v, paint.yellow);
        }
      }
      // Flush painted chevrons occupy the channelized area. The pavement stays driveable.
      if (median && nextMedian && next - s > 0.6 && Math.floor(s / 3) % 2 === 0) {
        const center = (nextMedian[0] + nextMedian[1]) / 2;
        for (const edge of median) mark(edge, center, paint.yellow);
      }
      if (!expressEdges && cross?.leftMargin > 0.85) mark(lo, nextLo, paint.line);
      if (!expressEdges && cross?.rightMargin > 0.85 && !(cross.flags & 64)) mark(hi, nextHi, paint.line);
    }
    if (raceMarkings && !circuit && (s === 0 || (!course.closed && s < course.length && next >= course.length))) {
      const line = s === 0 ? 0 : course.length;
      for (let row = 0; row < 2; row++)
        for (let n = 0; n < Math.ceil(right - left); n++) {
          const tileLeft = left + n,
            tileRight = Math.min(right, tileLeft + 1);
          band(
            detail,
            course.at(line + row * 0.82),
            course.at(line + (row + 1) * 0.82),
            tileLeft,
            tileRight,
            0.045,
            (n + row) % 2 ? paint.dark : paint.white,
          );
        }
    }
  }
  for (const s of pierStations(start,last)) {
    const raw=course.section(s)[1], kind=plan.kindAt?.(s,raw) ?? raw, a=course.at(s);
    if ((course.data.modelDeck && course.data.modelDeck[0]<=s && s<=course.data.modelDeck[1]) ||
        nanpuSupportsOwned(course,s) || !['elevated','highway','street'].includes(kind) || a.y<=2.5 ||
        (course.id==='outer-ring' && s>50826 && s<51901)) continue;
    const pier=clearPierPoint(course,s,a);
    if (pier && yananMainline(course,s) && pier.y>4) yananPier(detail,pier);
    else if (pier) box(detail,pier.x,-.45,pier.z,.95,Math.max(1,pier.y-.5),1.1,paint.concrete);
  }
  const g = new T.Group();
  const spanRange=[start,last];
  if (mats.hengfuRoad) roadAsphalt(meshInto(g, yield* trimBedSteps(hengfuSurface,plan.crossingBeds), mats.hengfuRoad),course.id,spanRange);
  roadAsphalt(meshInto(g, yield* trimBedSteps(surface,plan.crossingBeds), mats.streetRoad ?? mats.road),course.id,spanRange);
  roadAsphalt(meshInto(g, yield* trimBedSteps(plain,plan.crossingBeds), circuitRoad ? mats.trackRoad ?? mats.road : mats.road),course.id,spanRange);
  walkSurface(meshInto(g, yield* trimBedSteps(grass,plan.crossingBeds), mats.medianGrass ?? mats.solid), 'grass');
  meshInto(g, promenade, mats.quayStone);
  meshInto(g, concreteWalk, mats.quayConcrete);
  if(mats.tunnelLens) meshInto(g, ceilingLights, mats.tunnelLens);
  const paintMesh=meshInto(g, yield* trimBedSteps(markings,plan.crossingBeds), mats.districtPaint ?? mats.roadDetail ?? mats.solid);
  if(paintMesh && course.id==='yanan-central'){
    paintMesh.userData.roadMarkingOwner=course.id;
    paintMesh.userData.asphaltSpan=spanRange;
  }
  const structure = meshInto(g, yield* trimBedSteps(detail,approachKerbs(course,plan.crossingBeds,start,last)), mats.roadDetail ?? mats.solid);
  g.children.forEach((n) => {
    n.receiveShadow = true;
    // Only the solid spans block sunlight. Markings, surface streets and
    // decorative layers do not need a second draw into the static shadow map.
    if (raisedDeck && n === structure) n.castShadow = true;
  });
  return walkSurface(g);
}
const riverSpans = new Set([...Object.values(hongkouBridges).flat(), ...Object.keys(creekSpans).map(Number)]);

export function isDistrictCreekBridge(way) { return riverSpans.has(way); }

export function sideStreet(batch, roads, item, district, protectedPoint) {
  const [rank, pts, width, layer, style, way, registeredWidth] = item,
    half = (registeredWidth ? width : way===northBundRoad.haimen.way ? northBundRoad.haimen.width : districtStreetSection(way)?.width ?? width) / 2;
  if (nanjingPavingWay(way) || parkSurvey.bridgeWays.includes(way)) return;
  if (style===4 && layer===0 && districtCrossingPath(way)) return;
  if (isEastDaming(way) || way===northBundRoad.huangpuFrontage.way) return;
  if (registeredDeckWay(way, pts, layer) || surveyedApproach(way)) return;
  const y =
    layer > 0 && !riverSpans.has(way)
      ? layer * 5.45 + 0.05
      : style === 1
        ? 0.09
        : style === 2
          ? 0.07
          : style===0 || style===4 ? streetDatum : 0.025 + rank * 0.025;
  const deck = style === 0 && layer >= 0 ? elevatedDeck(way,pts) : null;
  const verifiedBed=deck && hasVerifiedBridgeBed(way);
  if (deck && district && isGroundApproach(way) && !verifiedBed) {
    const riseAt=(x,z)=>atStreetGrade(x,z,deckHeight(way,elevatedWayStation(way,x,z)))-streetDatum;
    districtStreetDetails(batch,roads,district,way,deck.map(edge=>edge.p),half*2,streetDatum,protectedPoint,riseAt);
  } else if (deck) elevatedLanePaint(district?.paint ?? batch,way,deck,y);
  else if (layer===0 && style===0) districtStreetDetails(batch,roads,district,way,pts,half*2,y,protectedPoint);
  const paved = style === 2 || style === 3 || style === 4;
  let surface = !paved && districtStreetSection(way)?.walkLeft && district?.hengfuAsphalt ? district.hengfuAsphalt : paved ? batch : roads;
  if (style===4 && layer===0 && district?.footways) surface = district.footways;
  if (style===0 && layer===0) surface=outdoorAsphalt(surface,way);
  const color = style === 2 ? paint.apron : style === 3 ? paint.steel : style === 4 ? paint.sidewalk : white;
  const surveyedPoints = !layer && !style && surveyedRoadPoints(way,pts);
  let edges = deck ?? (layer===0 && style===0
    ? pavedStreetEdges(way,surveyedPoints || pts,surveyedPoints ? p=>streetWidthAt(way,p,half*2) : half*2)
    : joinedEdges(pts,half*2));
  if(!deck && layer===1 && !style && !riverSpans.has(way))edges=approachEdges(way,edges);
  const onGround=!deck && y===streetDatum;
  const changzhi=onGround && style===0 && changzhiWay(way);
  if(changzhi)edges=changzhiEdges(changzhi,edges);
  if (onGround && riverSpans.has(way)) edges=streetGradeEdges(edges);
  if(!style)joinStreetCorners(surface,way,edges,color);
  const groundPoint=p=>[p[0],streetDatum,p[1]];
  for (let i = 1; i < edges.length; i++) {
    const a = edges[i - 1],
      b = edges[i];
    const level=p=>y===streetDatum ? atStreetGrade(p[0],p[1]) : y;
    const atA = (p, dy = 0) => [p[0], (a.y ?? level(p)) + dy, p[1]];
    const atB = (p, dy = 0) => [p[0], (b.y ?? level(p)) + dy, p[1]];
    if (onGround)
      drapeGroundQuad(surface,groundPoint(a.left),groundPoint(b.left),groundPoint(b.right),groundPoint(a.right),color);
    else surface.quad(atA(a.left), atB(b.left), atB(b.right), atA(a.right), color);
    if(verifiedBed) addVerifiedBridgeSides(batch,surface,district?.footways??batch,a,b,paint,layer>0);
    if (layer > 0 || riverSpans.has(way))
      for (const key of ['left', 'right']) {
        batch.quad(
          atA(a[key]),
          atB(b[key]),
          atB(b[key], -1.15),
          atA(a[key], -1.15),
          paint.deck,
        );
        if (riverSpans.has(way) && !verifiedBed) {
          // A low parapet follows each bank-to-bank span at street level.
          const inner = key === 'left' ? 'right' : 'left';
          const lip = edge => [edge[key][0] + (edge[inner][0]-edge[key][0])*.022,
                               edge[key][1] + (edge[inner][1]-edge[key][1])*.022];
          batch.quad(atA(a[key], .82), atB(b[key], .82), atB(b[key]), atA(a[key]), paint.deck);
          batch.quad(atA(lip(a)), atB(lip(b)), atB(lip(b), .82), atA(lip(a), .82), paint.deck);
          batch.quad(atA(a[key], .82), atA(lip(a), .82), atB(lip(b), .82), atB(b[key], .82), paint.deck);
        }
        // The Yanchao G1503 crossing has a continuous outer edge on each
        // side. Keep the parapet outside the paved shoulder throughout the ramp.
        if (way===226902646 && deck) {
          const outside=edge=>{
            const p=edge[key],dx=p[0]-edge.p[0],dz=p[1]-edge.p[1];
            const scale=.24/Math.hypot(dx,dz);
            return [p[0]+scale*dx,p[1]+scale*dz];
          };
          const ar=outside(a),br=outside(b);
          batch.quad(atA(a[key]),atB(b[key]),atB(b[key],.82),atA(a[key],.82),paint.deck);
          batch.quad(atA(a[key],.82),atB(b[key],.82),atB(br,.82),atA(ar,.82),paint.curb);
          batch.quad(atA(ar,.82),atB(br,.82),atB(br,-.28),atA(ar,-.28),paint.deck);
        }
      }
  }
}
const photoFacades = [
  'shanghai-clerestory',
  'shanghai-glass',
  'shanghai-casement',
  'shanghai-store-glass',
];
export function streetFacades(maps, night, lighting) {
  const surfaces=['lime-render','clad-base','grey-brick','clad-base'].map((name,i)=>{
    const map=dayFacade(i,maps[name].map);
    const material=nightFacadeMaterial(map,i,maps.windowApertures,night,lighting);
    material.addEventListener('dispose',()=>map.dispose());
    return material;
  });
  return surfaces.concat(photoFacades.map((name,i)=>
    nightFacadeMaterial(maps[name].map,i+4,maps.windowApertures,night,lighting)),[yananGlazing(night,lighting)]);
}
export function building(batches, roofs, data, tags = {}, near = false, maps) {
  if (wukangBuilding(data,roofs,batches[1])) return;
  if (squareBuilding(data[5],roofs,batches[1])) return;
  const [h, base, ring, originalStyle, holes, id] = data;
  const streetTags = nanjingBuildingTags(id);
  if (streetTags) tags = {...tags,...streetTags};
  if (hasStreetSoffit(id,ring,base,holes)) {
    // The underside of the upper floor is visible while driving through it.
    flat({tri:(a,b,c,colour)=>roofs.tri(c,b,a,colour)},ring,base,paint.curb,holes);
  }
  if (tags.hengfu) near = tags.frontage;
  const style = { glass: 1, brick: 2, stone: 2, metal: 3 }[tags.material] ?? originalStyle;
  const house = tags.occupancy === 'home' || ['house', 'terrace', 'detached', 'residential', 'apartments'].includes(
    tags.use,
  );
  const shop = tags.occupancy === 'retail' || tags.use === 'retail' || (!tags.corridor && tags.use === 'commercial');
  const facade =
    tags.material === 'glass' || (!tags.hengfu && style === 1 && h > 21)
      ? 1
      : house && h < 16 && (tags.material === 'plaster' || tags.use === 'terrace')
        ? 2
        : (house && (!tags.footprintSource || !tags.material)) || (near && !tags.material && style === 0)
          ? 0
          : -1;
  const variation = 0.71 + (0.23 * (Math.abs((Number(id)||0) * 37) % 61)) / 60;
  const color = tags.wall
    ? linear(tags.wall)
    : tags.hengfu ? [0.85, 0.83, 0.80] : [variation, variation * 0.986, variation * 0.95];
  const rise = tags.roof && tags.roof !== 'flat'
    ? Math.min(h - base - 0.3, tags.rise ?? Math.max(1.0, Math.min(3.9, h * 0.16)))
    : 0;
  const eaves = h - rise;
  const mapped = maps.buildingUses?.get(id);
  const known = tags.corridor ? {levels:tags.levels, use:tags.occupancy ?? mapped?.use} : mapped;
  const profile = facadeProfile(known,id,ring,eaves,base,style,tags.use);
  if (tags.levels) profile.storey=(eaves-base)/tags.levels;
  const roofColour = tags.roofTint
    ? linear(tags.roofTint)
    : tags.roof
      ? linear('#807267')
      : paint.roof;
  const lobby = streetTags ? null : urbanBuildingDetail(roofs,data,tags,profile);
  for (const loop of [ring, ...holes]) {
    let firstBay = 0;
    let signed = 0;
    for (let j = 0; j < loop.length; j++) {
      const a = loop[j],
        b = loop[(j + 1) % loop.length];
      signed += a[0] * b[1] - b[0] * a[1];
    }
    const side = (signed > 0 ? 1 : -1) * (loop === ring ? 1 : -1);
    for (let i = 0; i < loop.length; i++) {
      const [x, z] = loop[i],
        [xx, zz] = loop[(i + 1) % loop.length],
        dx = xx - x,
        dz = zz - z,
        len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const recess = loop === ring && lobby?.includes(i);
      const plinth =
        !recess && near && base < 1 && eaves - base > 2.5 ? Math.min(0.52, (eaves - base) * 0.08) : 0;
      const at = (t, y, depth) => [
        x + dx * t + ((side * dz) / len) * depth,
        y,
        z + dz * t - ((side * dx) / len) * depth,
      ];
      if (plinth)
        roofs.quad(
          at(0, base, 0.05),
          at(1, base, 0.05),
          at(1, base + plinth, 0.05),
          at(0, base + plinth, 0.05),
          paint.curb,
        );
      const wall = (from, to, photo) => {
        if (to <= from) return;
        if (tags.finish && photo !== 3) {
          documentedHengfuWall(roofs,batches[8],tags.finish,at,from,to,len,color,profile,firstBay);
          return;
        }
        if (tags.unoccupied) {
          roofs.quad(at(0,from,0), at(1,from,0), at(1,to,0), at(0,to,0), tags.wall ? color : paint.curb);
          return;
        }
        if (tags.corridor && photo===1) {
          const bays=Math.max(1,Math.round(len/(profile.use===3 ? 1.7 : 1.55)));
          batches[8].wall(at(0,from,0),at(1,from,0),at(1,to,0),at(0,to,0),color,
            [[0,0],[1,0],[1,1],[0,1]],profile,firstBay,firstBay+bays,(from-base)/profile.storey,(to-base)/profile.storey);
          return;
        }
        const size = photo >= 0 ? maps[photoFacades[photo]].repeat : [26, 25.6];
        // A repeated facade has eight openings per tile. End at a jamb,
        // even on a short corner wall or where a lobby replaces one storey.
        const across = photo >= 0 ? Math.max(1, Math.round(len / size[0])) :
          Math.max(1,Math.round(len / profile.bay))/8;
        const metresHigh = to-from;
        const up = photo < 0 ? Math.max(1,Math.round(metresHigh/profile.storey))/8 :
          tags.corridor && photo!==3 ? metresHigh/profile.storey :
          Math.max(1, Math.round((to - from) / size[1]));
        // On the ordinary textured walls there are eight original windows
        // per UV repeat. Count exactly those apertures for tenant allocation.
        const widthInBays=photo<0 ? across*8 : photo===1 ? Math.max(1,Math.round(len/profile.bay)) : across;
        const firstFloor=photo===1 ? (from-base)/profile.storey : 0;
        const lastFloor=photo<0 ? up*8 : photo===1 ? (to-base)/profile.storey : up;
        batches[photo >= 0 ? 4 + photo : style].wall(
          at(0, from, 0),
          at(1, from, 0),
          at(1, to, 0),
          at(0, to, 0),
          color,
          [
            [0, 0],
            [across, 0],
            [across, up],
            [0, up],
          ],
          profile, firstBay, firstBay+widthInBays, firstFloor, lastFloor,
          photo===3 ? 4 : profile.use,
        );
      };
      const bottom = base + plinth,
        shopTop = recess ? recessedLobby(roofs,batches[7],at,len,base,profile,firstBay) :
          near && (tags.hengfu ? tags.shopWalls?.includes(i) : shop) && loop === ring && base < 1
            ? Math.min(eaves, bottom + 3.12)
            : bottom;
      if (!recess && shopTop > bottom) wall(bottom, shopTop, 3);
      wall(shopTop, eaves, facade);
      firstBay+=Math.max(1,Math.round(len/(tags.corridor && facade===1 ? (profile.use===3 ? 1.7 : 1.55) : profile.bay)));
      if (near && eaves - base > 2.8 && len > 2) {
        // Narrow sill and coping sections catch sidelight close to a house.
        // Keep the rooftop profile on the mapped footprint.
        roofs.quad(
          at(0, eaves - 0.17, 0.1),
          at(1, eaves - 0.17, 0.1),
          at(1, eaves + 0.018, 0.1),
          at(0, eaves + 0.018, 0.1),
          roofColour,
        );
        roofs.quad(
          at(0, eaves + 0.018, 0.1),
          at(1, eaves + 0.018, 0.1),
          at(1, eaves + 0.018, -0.02),
          at(0, eaves + 0.018, -0.02),
          roofColour,
        );
        if (facade < 0 && (style === 0 || style === 2))
          for (
            let floor = recess ? profile.storey + 3.18 : 3.18 + plinth;
            floor < Math.min(15, eaves - base - 0.4);
            floor += 3.2
          ) {
            const bays = Math.min(55, Math.max(1, Math.floor(len / 3.25)));
            for (let bay = 0; bay < bays; bay++) {
              const t = (bay + 0.5) / bays,
                half = Math.min(0.72 / len, 0.38 / bays);
              roofs.quad(
                at(t - half, base + floor, 0),
                at(t + half, base + floor, 0),
                at(t + half, base + floor, 0.15),
                at(t - half, base + floor, 0.15),
                paint.curb,
              );
            }
          }
      }
    }
  }
  if (tags.roof === 'spire' && rise > 0.1) {
    const [x,z]=hengfuSpire(roofs,ring,eaves,h,roofColour);
    if (tags.crossTop>h) {
      box(roofs,x,h-.1,z,.12,tags.crossTop-h+.1,.12,paint.steel);
      box(roofs,x,tags.crossTop-1.5,z,.13,.21,1.05,paint.steel);
    }
  } else if (rise > 0.1) mappedRoof([ring, ...holes], h, rise, tags.roof, roofs, roofColour,tags.bearing);
  else flat(roofs, ring, h + 0.02, roofColour, holes);
}
// OSM signal nodes often identify the point where a stop line crosses the
// centreline. Use that station to put the housing on the edge of the carriageway.
function roadLookup(course, radius = 36, from = 0, to = course.length) {
  const cells = new Map(),
    key = (x, z) => x + ',' + z,
    size = 44, reach = Math.ceil(radius/size);
  for (let sample = from; sample < to+14; sample += 14) {
    const s=Math.min(sample,to), p = course.at(s),
      k = key(Math.floor(p.x / size), Math.floor(p.z / size));
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push([s, p.x, p.z]);
  }
  return (x, z) => {
    const tx = Math.floor(x / size),
      tz = Math.floor(z / size);
    let best = Infinity,
      station = null;
    for (let i = tx - reach; i <= tx + reach; i++)
      for (let j = tz - reach; j <= tz + reach; j++)
        for (const [s, a, b] of cells.get(key(i, j)) ?? []) {
          const d = (a - x) ** 2 + (b - z) ** 2;
          if (d < best) {
            best = d;
            station = s;
          }
        }
    return best < radius ** 2 ? course.project(x, z, station) : null;
  };
}

// A mapped way can continue beyond a race exit. Keep the untravelled portion
// and let the measured main or opposite deck own the surface beside the player.
export function nativeRoadRemainders(course,approaches=[]) {
  const byWay=new Map();
  for (const {road,from,to} of [{road:course,from:0,to:course.length},...approaches]) {
    const nearest=roadLookup(road,80,from,to);
    for (const [ways,opposing] of [[road.data.sourceWayIds,false],[road.data.opposingWayIds,true]]) {
      for (const way of new Set(ways)) {
        if (!byWay.has(way)) byWay.set(way,[]);
        byWay.get(way).push({road,from,to,opposing,nearest});
      }
    }
  }
  return (line,way,layer=0)=>{
    const owners=byWay.get(way);
    if (!owners) return [line];
    const graded=hasDeckGrade(way);
    return uncoveredRoadLines(line,(x,z,dx,dz,len)=>{
      const y=graded ? atStreetGrade(x,z,deckHeight(way,elevatedWayStation(way,x,z))) :
        layer>0 ? approachHeight(way,x,z) ?? layer*5.45+.05 : atStreetGrade(x,z,streetDatum);
      return owners.some(({road,from,to,opposing,nearest})=>{
        const p=nearest(x,z);
        if (!p || p.d<from || p.d>to ||
            Math.abs(dx*p.tx+dz*p.tz)<.87*len || Math.abs((x-p.x)*p.tx+(z-p.z)*p.tz)>4) return false;
        const edges=road.roadEdges(p.d), bank=opposing && road.parallelSection(p.d);
        if(opposing)return bank && (!bank.way || bank.way===way) && Math.abs((bank.level ?? p.y)-y)<=1.35 &&
          p.lane>=bank.left-1 && p.lane<=bank.right+1;
        return Math.abs(p.y-y)<=1.35 && p.lane>=edges[0]-1 && p.lane<=edges[1]+1;
      });
    });
  };
}

function railing(batch, item) {
  const [type, points, h, layer] = item,
    y = layer > 0 ? layer * 5.45 : 0.12;
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1],
      [xx, zz] = points[i],
      len = Math.hypot(xx - x, zz - z);
    if (!len) continue;
    const panel = (a, b, col) =>
      batch.quad([x, y + a, z], [xx, y + a, zz], [xx, y + b, zz], [x, y + b, z], col);
    if (type.endsWith('wall')) {
      panel(0, h, paint.concrete);
      continue;
    }
    panel(h - 0.1, h, paint.steel);
    panel(
      type === 'guard_rail' ? h - 0.36 : h * 0.39,
      type === 'guard_rail' ? h - 0.19 : h * 0.45,
      paint.steel,
    );
    const n = Math.ceil(len / (type === 'railing' ? 2.5 : 4.2));
    for (let j = 0; j < n; j++) {
      const f = j / n;
      box(batch, x + (xx - x) * f, y, z + (zz - z) * f, 0.045, h, 0.045, paint.steel);
    }
  }
}
const cellSize = 475,
  sectorSize = 480;
// Each model contains its surveyed building, roof and street-facing photo elevations.
const frontageBuildings = {
  'north-suzhou': [495678280],
  'yuyuan-changle-huashan': [449196807],
};
function addStreamingGeometry(scene, course, city, mats, plan, maps, district, landmarks, localIds, network, paving, junctions, pavement, approaches) {
  const cells = new Map();
  const key = (x, z) => x + ',' + z;
  function add(type, p, item) {
    const k = key(Math.floor(p[0] / cellSize), Math.floor(p[1] / cellSize));
    if (!cells.has(k))
      cells.set(k, {
        roads: [],
        paving: [],
        buildings: [],
        lamps: [],
        barriers: [],
      });
    cells.get(k)[type].push(item);
  }
  const nearest = roadLookup(course);
  const excluded = new Set([
    ...(course.data.excludeBuildings ?? []),
    ...(frontageBuildings[course.id] ?? []),
    ...(district?.replacements ?? []),
    ...localIds,
  ]);
  for (const b of city.buildings) if (!excluded.has(b[5]) && !excluded.has(Math.abs(b[5]))) add('buildings', b[2][0], b);
  const roadRemainders = nativeRoadRemainders(course,approaches);
  function addRoad(road, lines) {
    const [rank, originalLine, ...attributes] = road;
    if(road[4]===2 && originalLine.every(([x,z])=>insidePvg(x,z)||insideHongqiao(x,z)))return;
    for (const line of lines) {
      const visible = road[4]===0 ? roadRemainders(line,road[5],road[3]) : [line];
      for (const pts of visible)
        if (pts.length > 1) add('roads', pts[pts.length >> 1], [rank, pts, ...attributes]);
    }
  }
  city.roads.forEach((road,i)=>{
    const lines = district?.roadRemainders[i] ?? [road[1]];
    addRoad(road,paving ? lines.flatMap(points=>paving.remainders(road,points)) : lines);
  });
  if (paving) {
    for (const road of paving.roads) addRoad(road,[road[1]]);
    for (const cell of paving.cells)
      add('paving',[(cell[0]+.5)*paving.size,(cell[1]+.5)*paving.size],cell);
  }
  for (const p of city.lamps ?? []) {
    if (isBundLightPosition(network,...p)) continue;
    if (scene.userData.streetLighting?.coversCurb(p[0],0,p[1])) continue;
    const road = nearest(...p),
      width = !road ? 0 : course.data.carriageway
        ? Math.abs(plan.width(road.d)[road.lane < 0 ? 0 : 1])
        : course.section(road.d)[2];
    const spot =
      road && road.y < 2.7 && Math.abs(road.lane) < width + 0.55
        ? course.at(road.d, (road.lane < 0 ? -1 : 1) * (width + 0.85))
        : null;
    const position = spot ? [spot.x, spot.z] : p;
    const side=(road?.lane??-1)<0 ? -1 : 1;
    scene.userData.streetLighting?.add(null,position[0]+.42,7.7,position[1],0xffe1b4,220,false,{
      surfaceY:0,height:7.7,ux:side*(road?.tz??1),uz:-side*(road?.tx??0),width:Math.max(8,width*2),tier:1,
    });
    add('lamps', position, position);
  }
  for (const barrier of city.barriers ?? [])
    add('barriers', barrier[1][barrier[1].length >> 1], barrier);
  function* cell(id) {
    const data=cells.get(id);
    const group = new T.Group(),
      solid = new Batch(),
      facades = mats.facades.map(() => new FacadeBatch());
    const roads = new Batch(), minorRoads = new Batch();
    const districtPaint=districtPaintBatches(junctions);
    if (paving) addWukangPavements(group,data.paving,paving.size,mats);
    for (const row of data.roads) {
      yield;
      const target = row[3]===0 && row[4]===0 && mappedMinorWay(mats.streetRoad,row[5]) ? minorRoads : roads;
      sideStreet(solid,target,row,districtPaint,plan.bundArea?.hasCrossing.bind(plan.bundArea));
    }
    yield* mergeSteps([districtPaint.hengfuAsphalt,roads,minorRoads]);
    attachDistrictPaint(group,districtPaint,mats);
    walkSurface(roadAsphalt(meshInto(group, roads, mats.road),'native-streets'), 'asphalt');
    walkSurface(roadAsphalt(meshInto(group, minorRoads, mats.streetRoad),'native-streets'), 'asphalt');
    const substitutes = new Map(), unbind = [];
    for (const b of data.buildings) {
      yield;
      const p = b[2][0],
        r = nearest(p[0], p[1]);
      const bucket = landmarks.replacements.forId(b[5]);
      if (bucket && !substitutes.has(bucket)) substitutes.set(bucket, {
        facades: mats.facades.map(() => new FacadeBatch()), solid: new Batch(),
      });
      const target = substitutes.get(bucket);
      building(
        target?.facades ?? facades,
        target?.solid ?? solid,
        b,
        b[7] ?? city.buildingTags?.[b[5]],
        !!r && Math.abs(r.lane) < 31,
        maps,
      );
    }
    for (const [bucket, batches] of substitutes) {
      const item = new T.Group();
      item.userData.flightStructure = true;
      meshInto(item, batches.solid, mats.solid);
      batches.facades.forEach((b,i) => meshInto(item,b,mats.facades[i]));
      group.add(item);
      unbind.push(landmarks.replacements.bind(bucket, item));
    }
    installWukangShops(group,solid);
    group.userData.unbindLandmarks = () => unbind.forEach((remove) => remove());
    const lenses = new Batch();
    for (const [x, z] of data.lamps) {
      box(solid, x, 0, z, 0.075, 7.8, 0.075, paint.steel);
      box(solid, x + 0.42, 7.72, z, 0.52, 0.12, 0.17, paint.steel);
      box(lenses, x + .42, 7.69, z, .48, .03, .15, white);
    }
    meshInto(group, lenses, mats.lamps);
    data.barriers.forEach((item) => railing(solid, item));
    walkSurface(meshInto(group, solid, mats.solid));
    facades.forEach((b, i) => {
      const mesh = meshInto(group, b, mats.facades[i]);
      if (mesh) mesh.userData.flightStructure = true;
    });
    group.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    return group;
  }
  const clear = (object) => {
    object.userData.unbindLandmarks?.();
    scene.remove(object);
    object.traverse((n) => n.geometry?.dispose());
  };
  // The hand-built Wukang corner includes a plaza, shop canvases and
  // detailed facades. Build this single outlier behind the loading screen.
  // It still enters and leaves the scene with its normal neighbours.
  const [px,pz]=wukangPlaza.center.map(v=>Math.floor(v/cellSize));
  const plazaKey=key(px,pz);
  const passesPlaza=paving && cells.has(plazaKey) && course.points.some(([x,z])=>{
    const [l,r]=blockRange(x,cellSize,2),[t,b]=blockRange(z,cellSize,2);
    return px>=l && px<=r && pz>=t && pz<=b;
  });
  const plaza=passesPlaza ? finishWork(cell(plazaKey)) : null;
  const scenery=gridStream(scene,pavement,cells,cellSize,2,function* (id){
    if(plaza && id===plazaKey)return plaza;
    return yield* cell(id);
  },group=>{
    if(group===plaza)group.removeFromParent();
    else clear(group);
  });
  const count=Math.ceil((course.length+(course.closed ? 0 : 120))/sectorSize);
  const sectors=blockStream(scene,pavement,function* (n) {
    const start=n===0 && !course.closed ? course.pavementStart : n*sectorSize;
    return yield* drawRoadSteps(course,start,(n+1)*sectorSize,mats,plan,district?.hasRoadSurface);
  },clear);
  let lastStart,lastEnd;
  function update(s,p,work) {
    district?.update(p,work);
    const [start,end]=blockRange(s,sectorSize,3);
    if(start!==lastStart || end!==lastEnd){
      lastStart=start;
      lastEnd=end;
      const wanted=new Set();
      for(let i=start;i<=end;i++){
        const n=course.closed ? ((i%count)+count)%count : i;
        if(n>=0 && n<count)wanted.add(n);
      }
      sectors.set(wanted,work);
    }
    scenery.update(p,work);
  }
  function suspend() {
    district?.suspend();
    scenery.clear();
    sectors.clear();
    lastStart=lastEnd=undefined;
  }
  return {update, suspend, close(){suspend();if(plaza)clear(plaza);}};
}
// Some original precinct chunks include a plain body under a more accurate
// waterfront building. Swap only that co-registered cell for its cropped version.
async function installCroppedCells(course, data, entries) {
  const mounted = [];
  const release = () => {
    for (const { group, asset } of mounted) {
      group.removeFromParent();
      asset.release();
    }
  };
  if (!data) return release;
  try {
    for (const e of entries) {
      const source = e.localSource;
      if (source?.course !== course.id) continue;
      const i = course.data.cityModel.buildings.indexOf(source.file);
      const original = data.buildings[i];
      const chunk = original?.children.find((o) => {
        const cell = o.userData.streamCell ?? o.userData.cell;
        return cell && cell[0] === source.cell[0] && cell[1] === source.cell[1];
      });
      if (!chunk) continue;
      const asset = await acquireLandmark(landmarkURL(e));
      const group = asset.original.clone(true);
      original.add(group);
      chunk.removeFromParent();
      const omitted = new Set(source.omittedIds.map(osmID));
      original.userData.osmReplacementIds = original.userData.osmReplacementIds.filter((id) => !omitted.has(id));
      mounted.push({group,asset});
    }
  } catch (error) { release(); throw error; }
  return release;
}
export async function routeScene(course, city, info, environment, renderer, network) {
  const root = 'assets/routes/' + course.id + '/';
  const tloader = new T.TextureLoader();
  const loader = new GameModelLoader();
  const ownsCorridor = ['yanan-central','xintiandi-jingan','yuyuan-changle-huashan','north-suzhou'].includes(course.id);
  const [satellite, asphalt, circuitAsphalt, site, kit, frontages, model, entries, lampInventory, corridor, hengfu, paving] = await Promise.all([
    tloader.loadAsync(root + 'terrain.webp'),
    loadAsphalt(), course.id === 'shanghai-circuit' ? loadAsphalt(true) : null,
    loader.loadAsync(root + 'site.glb' + (course.data.siteRevision ? '?v=' + course.data.siteRevision : '')),
    loadRoadside(course),
    frontageBuildings[course.id] ? loader.loadAsync(root + 'frontages.glb') : null,
    loadDistrict(root, course.data.cityModel, loader),
    landmarkCatalog(),
    loadDistrictLamps(),
    ownsCorridor ? loadYananCorridor() : null,
    nearHengfu(course.bounds) ? loadHengfu() : null,
    nearWukang(course.bounds) ? loadWukangPavements() : null,
  ]);
  if (corridor) city = corridor.nativeRows(city,course.bounds);
  if (hengfu) city = await hengfu.nativeRows(city,course.bounds);
  city={...city, buildings:streetBuildingRows(city.buildings), barriers:streetBarriers(city.barriers ?? [])};
  const junctions=await junctionsForRace(city.roads);
  const scene = new T.Scene();
  scene.matrixAutoUpdate = false; // The map has a fixed world origin.
  scene.name = '上海 · ' + info.name;
  const area=bundFootprint(network);
  const seesBund=area?.visibleFrom(course);
  const atmosphere = raceAtmosphere(scene, renderer, {environment, bundArea:seesBund ? area : null});
  const lighting = streetLighting(scene,false,network,lampInventory);
  scene.userData.streetLighting = lighting;
  const groundCover = centralGround(scene,kit.maps);
  satellite.colorSpace = T.SRGBColorSpace;
  satellite.anisotropy = 4;
  const ground = portalTerrain(info.extent,info.extent,portalOpenings(course),
    new T.MeshLambertMaterial({map:satellite}));
  lighting?.bindSurface(ground.material,'terrain');
  ground.position.y = -.43;
  ground.renderOrder = -3;
  scene.userData.walkBase = ground.position.y;
  scene.add(ground);
  const mats = {
    ...districtRoadStyles(lighting),
    solid: material({}),
    roadDetail: roadStructureMaterial(),
    tunnelLens: new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),
    lamps: new T.MeshBasicMaterial({color: 0xd4d2c7}),
    road: asphaltMaterial(asphalt),
    medianGrass: parkGroundMaterial(kit.maps,false,{mappedAtNight:false,profile:'strip'}),
    streetRoad: asphaltMaterial(asphalt,{localRepairs:true}),
    hengfuRoad: asphaltMaterial(asphalt,{localRepairs:true,heritage:true}),
    ...(circuitAsphalt ? {trackRoad:asphaltMaterial(circuitAsphalt)} : {}),
    ...(paving ? {wukangWalk:material({map:kit.maps['granite-paving'].map,color:0xc6c1b6})} : {}),
    ...(course.id === 'north-suzhou' ? {
      quayStone: material({ map: kit.maps['granite-paving'].map, color: 0xe4ded2 }),
      quayConcrete: material({ map: kit.maps['slab-paving'].map, color: 0xc9cbc7 }),
    } : {}),
    facades: streetFacades(kit.maps,false,lighting),
  };
  if (mats.quayConcrete) {
    // The Fújiàn Rd–Zhèjiāng Rd promenade has grey, rippled pervious concrete.
    // Preserve the scanned aggregate at distance; short grooves are visible near the car.
    mats.quayConcrete.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
        `#include <map_fragment>
         float wave = vMapUv.x*7.5 + .8*sin(vMapUv.y*3. + .55*sin(vMapUv.x*1.2));
         float width = max(.03, fwidth(wave));
         float groove = 1.-smoothstep(.012, .022+width, abs(fract(wave)-.5));
         diffuseColor.rgb *= 1.-.16*groove*(1.-smoothstep(.10,.44,width));`);
    };
  }
  const surfaces = new Batch(),
    water = new Batch(),
    waterMat = waterMaterial();
  for (const ring of city.water) flat(water, ring, -0.23, white);
  scene.userData.raceWater = prepareWaterSurface(meshInto(scene, water, waterMat));
  for (const [ring, holes] of city.aprons) if(!ring.every(([x,z])=>insidePvg(x,z)||insideHongqiao(x,z)))flat(surfaces, ring, -0.04, paint.apron, holes);
  walkSurface(meshInto(scene, surfaces, mats.solid), 'land');
  const land = new Batch();
  for (const [ring, holes] of city.parks) flat(land, ring, -0.3, paint.grass, holes);
  const parkOverlay = parkGroundMaterial(kit.maps, false, {overlay:true, mappedAtNight:false});
  const parks = walkSurface(meshInto(scene, land, parkOverlay), 'land');
  if (parks) parks.receiveShadow = true;
  site.scene.position.set(
    course.data.siteOrigin?.[0] ?? 0,
    0,
    course.data.siteOrigin?.[1] ?? 0,
  );
  for (const entry of entries) {
    if (entry.replacesNative?.url === root + 'site.glb') {
      for (const i of entry.replacesNative.roots)
        site.scene.children[i].traverse(part => { part.visible = false; });
    }
    if (entry.url !== root + 'site.glb' || !entry.roots) continue;
    for (const i of entry.roots) {
      const part = site.scene.children[i];
      part.position.x += entry.position[0] - site.scene.position.x;
      part.position.y += entry.position[1] - site.scene.position.y;
      part.position.z += entry.position[2] - site.scene.position.z;
      part.userData.cityLandmark = entry.id;
    }
  }
  if (frontages) {
    // The landmarks use survey coordinates. The older site asset has a local origin.
    frontages.scene.traverse((n) => {
      if (n.isMesh) n.castShadow = n.receiveShadow = true;
    });
    scene.add(staticScenery(frontages.scene));
  }
  const siteGrass = new Map();
  site.scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    for (const mat of [].concat(mesh.material)) {
      const profile = modelGrassProfile(mat.name);
      if (profile && !siteGrass.has(mat)) siteGrass.set(mat,installDayGrassVariation(mat,false,profile));
    }
  });
  site.scene.userData.riverSilhouette = true;
  scene.add(staticScenery(walkSurface(site.scene)));
  walkSurface(model?.road, 'asphalt');
  for (const structure of model?.structures ?? []) walkSurface(structure);
  const acoustics = new StreetAcoustics();
  if(paving)registerPlaza(lighting,acoustics);
  const surveyIds = addSurveyedWalls(acoustics, entries);
  for (const [height, base, outer, , holes, id] of city.buildings)
    if (!surveyIds.has(id)) addBuildingWalls(acoustics, outer, holes, base, height);
  acoustics.addModel(site.scene);
  acoustics.addTunnels(course, (s) => kit.plan.width(s));
  scene.userData.walls = acoustics;
  const plan = connectedPlan(network, course, kit.plan);
  scene.userData.boundaries = new RoadBoundaries(course, [], plan);
  const localEntries = entries.filter(e => !e.replacesNative && e.id.startsWith(course.id + '-'));
  const releaseCrops = await installCroppedCells(course, model, localEntries);
  if (model) {
    const facades = [site.scene, frontages?.scene, model.frontages, ...model.buildings, ...model.structures].filter(Boolean);
    model.facadeLighting = await importedFacadeLighting(facades, true);
  }
  const localIds = new Set(localEntries.filter(e => !e.venue).flatMap((e) => (e.replaceIds ?? []).map(osmID)));
  scene.userData.finishAsphalt=mats.road;
  const raceSurface = minorStreetRuns(course,mats.streetRoad).length ? mats.streetRoad : mats.road;
  const pavement=new MountedRoadAsphalt(network);
  const district = installDistrict(scene, model, mats.streetRoad, kit.maps['slab-paving'].map, raceSurface, pavement);
  const nearbyEntries = entries.filter(e => (isSharedLandmark(e) && !localEntries.includes(e)) || (e.venue === course.id && !e.nativeSite));
  const landmarks = createLandmarkStream(scene, nearbyEntries, false, undefined, renderer);
  if (course.id==='pudong-airport') for(const part of site.scene.children) {
    const hall=pvgNativeHalls.get(part.userData.cityLandmark);
    if(hall) landmarks.replacements.bind(landmarks.replacements.forId(hall),part);
  }
  const approaches=junctionApproaches(network,course);
  const work=mapWork();
  const terrain = addStreamingGeometry(scene, course, city, mats, plan, kit.maps, district, landmarks, localIds, network, paving, junctions, pavement, approaches);
  for (const material of [mats.road,mats.roadDetail,mats.streetRoad,mats.hengfuRoad,mats.trackRoad,mats.wukangWalk].filter(Boolean)) lighting?.bindSurface(material);
  const bundLamps = seesBund ? attachBundStreetLights(scene,network,lighting,false,mats.road,kit.maps) : null;
  if (seesBund) pavement.mount(addBundRoadSurface(scene,network,mats));
  const seesNanpu = network && course.points.some(([x,z])=>Math.hypot(x-468.35,z-2053.92)<6500);
  const nanpu = seesNanpu ? addNanpuCrossing(scene,network,mats,false,true) : null;
  if (nanpu) pavement.mount(nanpu.root);
  for (const {road, from, to, plan} of approaches)
    scene.add(pavement.mount(drawRoad(road, from, to, mats, plan, false, false)));
  const precinct = {...kit, plan, pavement, crowns:hengfu ? hengfu.crowns(kit.crowns) : kit.crowns};
  let roadside = addRoadside(scene, precinct, mats.road, false);
  const first = course.at(0),
    origin = new T.Vector3(first.x, first.y + 1.6, first.z);
  lighting?.update(0,origin);
  terrain.update(0, origin);
  groundCover.update(origin);
  landmarks.update(origin);
  scene.userData.landingReady = landmarks.landingReady;
  roadside.update(0, origin);
  if (course.data.startingGrid) await landmarks.readyNearby();
  ground.receiveShadow = true;
  site.scene.traverse((n) => {
    if (n.isMesh) {
      n.castShadow = true;
      n.receiveShadow = true;
    }
  });
  const updateSun = streetSunShadows(renderer, atmosphere.sun);
  updateSun(origin);
  bundLamps?.update(origin);
  const reflection = captureStreetReflection(scene, renderer, origin);
  atmosphere.setDayReflection(reflection.texture,origin);
  scene.userData.setNight = (night) => {
    if (!atmosphere.setNight(night)) return;
    for (const m of [mats.road, mats.streetRoad, mats.hengfuRoad, ...mats.facades])
      m.userData.setNight(night);
    mats.trackRoad?.userData.setNight(night);
    groundCover.grass.userData.setNight(night);
    parkOverlay.userData.setNight(night);
    mats.medianGrass.userData.setNight(night);
    for (const setNight of siteGrass.values()) setNight(night);
    district?.setNight?.(night);
    nanpu?.setNight(night);
    mats.lamps.color.setHex(night ? 0xffe4b7 : 0xd4d2c7).multiplyScalar(night ? 2.8 : 1);
    waterMat.uniforms.night.value = night ? 1 : 0;
    lighting?.setNight(night);
    bundLamps?.setNight(night);
    roadside?.setNight(night);
    landmarks.setNight(night);
    scene.userData.prepareDaylight?.(scene);
  };
  scene.userData.stream = (s, p) => {
    bundLamps?.update(p);
    groundCover.update(p);
    terrain.update(s, p, work);
    landmarks.update(p);
    roadside ??= addRoadside(scene, precinct, mats.road, scene.userData.night);
    roadside.update(s, p, work);
    work.run();
    waterMat.uniforms.clock.value = performance.now() / 1000;
    atmosphere.lightAt(p);
    updateSun(p);
  };
  scene.userData.readyAt = async (point, station) => {
    scene.userData.stream(station, point);
    await Promise.all([work.drain(),landmarks.readyNearby(),groundCover.ready(point)]);
    return true;
  };
  scene.userData.suspend = () => {
    lighting?.suspend();
    groundCover.suspend();
    landmarks.suspend();
    pavement.removeTogether(()=>{terrain.suspend();roadside?.dispose();});
    roadside = null;
  };
  // Release both currently visible chunks and shared materials unused by the last tile.
  scene.userData.close = () => {
    pavement.clear();
    district?.dispose?.();
    lighting?.dispose();
    groundCover.close();
    bundLamps?.dispose();
    landmarks.close();
    terrain.close();
    releaseCrops();
    roadside?.dispose();
    renderer.shadowMap.enabled = false;
    atmosphere.sun.shadow.dispose();
    atmosphere.close();
    reflection.dispose();
    const geometry = new Set(),
      materials = new Set([waterMat,parkOverlay,mats.medianGrass,mats.districtPaint,mats.districtSignals, mats.solid, mats.roadDetail, mats.tunnelLens, mats.lamps, mats.road, mats.streetRoad, mats.hengfuRoad, ...mats.facades, ...[mats.quayStone, mats.quayConcrete,mats.trackRoad,mats.wukangWalk].filter(Boolean)]),
      textures = new Set();
    scene.traverse((n) => {
      if (n.geometry) geometry.add(n.geometry);
      if (n.material) [].concat(n.material).forEach((m) => materials.add(m));
    });
    for (const m of materials) {
      for (const tex of Object.values(m))
        if (tex?.isTexture && !tex.userData.streetLibrary) textures.add(tex);
      m.dispose();
    }
    geometry.forEach((g) => g.dispose());
    textures.forEach((tex) => tex.dispose());
  };
  scene.userData.prepareDaylight?.(scene);
  return scene;
}
