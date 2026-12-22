import {joinStreetCorners} from './street-seams.js';
import {mapWork} from './map-work.js';
import {stationCuts} from './magnolia-cuts.js';
import {boxRoute} from './box-route.js';
import {mergeStreetAsphalt,MountedRoadAsphalt,roadAsphalt} from './asphalt-coverage.js';
import {passageCuts} from './ifc-opening.js';
import {inPassageCourt} from './financial-passage.js';
import {clearRampOverlays,openCutContains,portalOpenings,rampClearances} from './portal-terrain.js';
import {tunnelMaterials} from './xinjian-tunnel.js';
import {makeCanopies,canopyMaterial} from './street-canopy.js';
import {approachTrees} from './approach-trees.js';
import { parkSurvey } from './north-bund-park-site.js';
import {createLandmarkStream} from './city-landmarks.js';
import {addNanpuBridge} from './nanpu-bridge.js';
import {addNanpuApproaches, nanpuSupportsOwned} from './nanpu-approaches.js';
import {surveyedApproach} from './suzhou-bridgehead.js';
import { clearPierPoint } from './pier-clearance.js';
import { centerYellow, laneWhite, roadPaintMaterial } from './road-paint.js';
import { nativeDistrictPaint } from './district-junctions.js';
import { districtStreetSection, surveyedRoadPoints, streetWidthAt } from './district-road-sections.js';
import { bundFootprint, bundRoadSurveys } from './bund-road-survey.js';
import * as T from 'three';
import { addBuildingWalls, walkSurface } from './walk-surfaces.js';
import { addSurveyedWalls } from './surveyed-buildings.js';
import { osmID } from './landmark-model.js';
import { StreetAcoustics } from './street-acoustics.js';
import { unlitAtNight } from './street-materials.js';
import { FacadeBatch, facadeProfile, nightFacadeMaterial } from './night-facades.js';
import { captureStreetReflection, raceAtmosphere, streetSunShadows } from './race-atmosphere.js';
import { waterMaterial } from './river-material.js';
import { prepareWaterSurface } from './tidal-water-surface.js';
import { centralGround, parkGroundMaterial } from './central-ground.js';
import { asphaltMaterial, mappedMinorWay } from './road-surface.js';

import {
  RoadBoundaries,
  roadHalfWidth,
  roadStep,
  railOffset,
} from './road-boundaries.js';
import { dividerOpen } from './course.js';
import { addParallelRoad, at, strip, dividerCuts, intersectionPaintGap, uncoveredRoadLines } from './parallel-road.js';
import { addLaneDashCuts, edgeLineOffset, laneBoundary, laneDashAt } from './motor-lanes.js';
import { Batch, WHITE, linear, flat, meshInto } from './city-geometry.js';
import { addShanghaiBuildings, inSurvey, waterfrontStreetRows } from './shanghai-architecture.js';
import { addShanghaiStreets, streetJunctions } from './shanghai-streets.js';
import { streetLighting } from './street-lights.js';
import { attachBundStreetLights, isBundLightPosition } from './bund-street-lights.js';
import { outdoorAsphalt } from './retail-street-walls.js';
import { streetBuildingRows, hasStreetSoffit } from './drivable-clearance.js';
import { pavedStreetEdges } from './ground-road-joins.js';
import {streetDatum,drapeGroundQuad} from './street-elevation.js';
import { joinedEdges } from './street-plan.js';
import { addRoadside } from './roadside.js';
import { connectedPlan, junctionApproaches, registeredDeckWay } from './connected-junctions.js';
import { addBundRoadSurface, dayFacade, drawRoad, nativeRoadRemainders, sideStreet, isDistrictCreekBridge } from './route-scene.js';
import { elevatedWaySection } from './elevated-road-sections.js';

function tex(canvas, repeat = true) {
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function canvas(size, h = size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = h;
  return c;
}
function addCityBlocks(root, city, course, survey, acoustics, replacedBlocks, maps, lighting) {
  const mats = [1,0,2].map(layout=>{
    const map=dayFacade(layout);
    const material=nightFacadeMaterial(map,layout,maps.windowApertures,true,lighting);
    material.addEventListener('dispose',()=>map.dispose());
    return material;
  });
  const roofMat = unlitAtNight(new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}), true),
    blocks = new Map(),
    roadGrid = new Map(),
    cell = 40;
  for (let d = -30; d < course.length + 40; d += 8) {
    const p = course.point(d);
    const k = Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell);
    if (!roadGrid.has(k)) roadGrid.set(k, []);
    roadGrid.get(k).push(p);
  }
  const touches = (x, z, lo, hi) => {
    const nearby = roadGrid.get(
      Math.floor(x / cell) + ',' + Math.floor(z / cell),
    );
    return nearby?.some(
      (p) => p.y < hi && p.y > lo - 1 && Math.hypot(x - p.x, z - p.z) < 12,
    );
  };
  for (const [index, [height, base, ring]] of city.buildings.entries()) {
    if (replacedBlocks.has(index)) continue;
    if (ring.length < 3) continue;
    const n = ring.length,
      cx = ring.reduce((a, p) => a + p[0], 0) / n,
      cz = ring.reduce((a, p) => a + p[1], 0) / n;
    if (inSurvey(survey, cx, cz)) continue;
    if (
      touches(cx, cz, base, height) ||
      ring.some(([x, z]) => touches(x, z, base, height))
    )
      continue;
    const info = maps.buildingUses.legacy(index);
    for (const [top, floor, exterior, , holes] of streetBuildingRows([[height,base,ring,0,[],info.id]]))
      drawBlock(top,floor,exterior,holes,info,cx,cz);
  }
  function drawBlock(height,base,ring,holes,info,cx,cz) {
    addBuildingWalls(acoustics, ring, holes, base, height);
    const key = Math.floor(cx / 380) + ',' + Math.floor(cz / 380);
    if (!blocks.has(key))
      blocks.set(key, [new FacadeBatch(), new FacadeBatch(), new FacadeBatch(), new Batch()]);
    const batches = blocks.get(key);
    const old = cx < -510 && cz < -75;
    const type = old ? 2 : height > 32 ? 0 : 1;
    const y0 = Math.max(0.02, base),
      y1 = height;
    const profile = facadeProfile(info,info.id,ring,height,base,[1,0,2][type]);
    let firstBay=0;
    const tint = 0.75 + Math.abs(Math.cos(cx * 1.3 + cz)) * 0.23;
    for (const wall of [ring,...holes]) for (let i = 0; i < wall.length; i++) {
      const a = wall[i],
        b = wall[(i + 1) % wall.length],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        len = Math.hypot(dx, dz);
      if (len < 0.2) continue;
      const sh = tint * (0.82 + 0.13 * Math.abs(dx / len) + (0.05 * dz) / len);
      const bays = len/23*8;
      const floorRepeat = 31;
      batches[type].wall(
        [a[0], y0, a[1]],
        [b[0], y0, b[1]],
        [b[0], y1, b[1]],
        [a[0], y1, a[1]],
        [sh, sh, sh],
        [
          [0, y0 / floorRepeat],
          [len / 23, y0 / floorRepeat],
          [len / 23, y1 / floorRepeat],
          [0, y1 / floorRepeat],
        ],
        profile,firstBay,firstBay+bays,y0/floorRepeat*8,y1/floorRepeat*8,
      );
      firstBay+=Math.max(1,Math.round(bays));
    }
    const roof = linear(old ? '#736857' : '#414b55');
    flat(batches[3],ring,y1,roof,holes);
    if (hasStreetSoffit(info.id,ring,base,holes))
      flat({tri:(a,b,c,colour)=>batches[3].tri(c,b,a,colour)},ring,base,roof,holes);
  }
  for (const b of blocks.values())
    b.forEach((g, i) => {
      const mesh = meshInto(root, g, i === 3 ? roofMat : mats[i]);
      if (mesh) mesh.userData.flightStructure = true;
    });
  return (night) => { for (const m of [...mats, roofMat]) m.userData.setNight(night); };
}
function addBox(root, p, size, material) {
  const m = new T.Mesh(new T.BoxGeometry(...size), material);
  m.position.set(...p);
  root.add(m);
  return m;
}
function terrain(root, city, survey, course, roadMat, minorRoadMat, districtPaint, lighting, grass, rest,ringCuts,ringWays) {
  const cuts = course.data.portalSurface;
  const bed = new Batch();
  flat(
    bed,
    [
      [-9000, -9000],
      [9000, -9000],
      [9000, 9000],
      [-9000, 9000],
    ],
    -0.4,
    linear('#4c4b47'),
    cuts?.holes ?? [],
  );
  const groundMaterial = unlitAtNight(new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}), true);
  lighting.bindSurface(groundMaterial);
  clearRampOverlays([bed],[...ringCuts,...passageCuts,...stationCuts]);
  const basemap=meshInto(root, bed, groundMaterial);
  basemap.renderOrder=-3;
  // The flat basemap extends beneath open water. At low tide the reflection
  // camera sits below its double-sided ground material.
  basemap.userData.excludeFromRiverReflection=true;
  const water = new Batch(),
    parks = new Batch(),
    streets = new Batch(), minorStreets = new Batch();
  for (const p of city.water) flat(water, p, -0.23, linear('#485a64'));
  city.parks.forEach((ring, i) => {
    for (const [outer, ...holes] of cuts?.parks[i] ?? [[ring]])
      flat(parks, outer, -0.17, linear('#536147'), holes);
  });
  const waterMat = waterMaterial(true);
  const waterSurface = prepareWaterSurface(meshInto(root, water, waterMat));
  clearRampOverlays([parks],[...ringCuts,...passageCuts,...stationCuts]);
  const lawn = walkSurface(meshInto(root, parks, groundMaterial), 'grass');
  waterSurface.userData.setNight = (night) => {
    waterMat.uniforms.night.value = Number(night);
    groundMaterial.userData.setNight(night);
    grass.userData.setNight(night);
    if (lawn) lawn.material = night ? groundMaterial : grass;
  };
  const raceWays = new Set([...(course.data.sourceWayIds ?? []), ...(course.data.opposingWayIds ?? [])]);
  const namedStreetWays = new Set(survey.streets.lines.filter(r=>r[0]==='road').map(r=>r[4]));
  const deckDetail = new Batch(), deckAsphalt = new Batch();
  for (const [roadIndex, [cat,line,width,layer,style,way]] of city.roads.entries()) {
    if (ringWays.has(way)||parkSurvey.bridgeWays.includes(way)) continue;
    if (registeredDeckWay(way, line, layer) || surveyedApproach(way)) continue;
    if (layer<0)continue;
    const motor=layer>=0 && style===0;
    const elevated=motor && (layer>0 || elevatedWaySection(way) || isDistrictCreekBridge(way));
    const w=motor ? (districtStreetSection(way)?.width ?? width ?? [5.8,8.2,11.6][cat])/2 : [2.9,4.1,5.8][cat];
    // Only remove a street if its owner actually has a replacement here.
    // Cut precisely at the survey boundary, including on long OSM segments.
    for(const piece of motor ? rest(line,way,layer) : [line]){
      const visible=(!motor || namedStreetWays.has(way))
        ? uncoveredRoadLines(piece,(x,z)=>inSurvey(survey.streets,x,z)) : [piece];
      for(const points of visible){
        if(elevated){
          sideStreet(deckDetail,deckAsphalt,[cat,points,width,layer,style,way]);
          continue;
        }
        const surface=motor ? outdoorAsphalt(mappedMinorWay(minorRoadMat,way) ? minorStreets : streets,way) : streets;
        const surveyed=motor && surveyedRoadPoints(way,points);
        const edges=motor ? pavedStreetEdges(way,surveyed || points,surveyed ? p=>streetWidthAt(way,p,2*w) : 2*w)
          : joinedEdges(points,2*w);
        if(motor)joinStreetCorners(surface,way,edges);
        const at=q=>[q[0],motor ? streetDatum : -.06,q[1]];
        let fragments=[];
        const flush=()=>{
          if(fragments.length>1 && !raceWays.has(way))districtPaint.add(way,fragments,w*2,streetDatum);
          fragments=[];
        };
        for(let i=1;i<edges.length;i++){
          const a=edges[i-1],b=edges[i];
          if(!motor){
            surface.quad(at(a.left),at(b.left),at(b.right),at(a.right),WHITE);
            continue;
          }
          drapeGroundQuad(surface,at(a.left),at(b.left),at(b.right),at(a.right),WHITE);
          if(cuts?.streets[roadIndex+'/'+i])flush();
          else {if (!fragments.length)fragments.push(a.p);fragments.push(b.p);}
        }
        flush();
      }
    }
  }
  // Cut the current kerb-to-kerb asphalt. Baked ramp fragments contain the
  // historical class width and can leave a step beside a remeasured road.
  clearRampOverlays([streets,minorStreets],portalOpenings(course));
  clearRampOverlays([streets,minorStreets],ringCuts);
  clearRampOverlays([streets,minorStreets,deckAsphalt,deckDetail],rampClearances(course));
  mergeStreetAsphalt(deckAsphalt,streets,minorStreets);
  walkSurface(meshInto(root, streets, roadMat), 'asphalt');
  walkSurface(meshInto(root, minorStreets, minorRoadMat), 'asphalt');
  walkSurface(meshInto(root, deckAsphalt, roadMat), 'asphalt');
  walkSurface(meshInto(root, deckDetail, groundMaterial));
  return waterSurface;
}
function road(root, course, survey, junctions, kit, roadMat, lighting, medianGrass) {
  const plan = kit.plan,
    tarmac = new Batch(),
    mark = new Batch(),
    ceilingLights = new Batch(),
    structure = new Batch(), grass = new Batch();
  const colors = {
    white: linear(laneWhite),
    edge: linear(centerYellow),
    rail: linear('#83919b'),
    deck: linear('#505966'),
    curb: linear('#a2a8a7'),
    red: linear('#963f3c'),
    planted: linear('#526349'),
    wall: linear('#c8c8ba'),
    wallJoint: linear('#c1c3b6'),
    tile: linear('#699392'),
    ceiling: linear('#848c88'),
    light: linear('#fff2cb'),
  };
  const pairedBatches = { tarmac, mark, structure, grass, colors };
  const side = (a, b, u, v, low, high, col) =>
    structure.quad(at(a, u, low), at(b, v, low), at(b, v, high), at(a, u, high), col);
  const step = 3;
  const knots = new Set(plan.junctionStations);
  for (let s = course.pavementStart; s < course.length + 133; s += step) knots.add(s);
  for (const v of course.data.underpasses ?? [])
    [v.start, ...v.covered, v.end].forEach((s) => knots.add(s));
  for (const s of dividerCuts(course.data)) knots.add(s);
  addLaneDashCuts(knots,course,course.pavementStart,course.length+133);
  for (const r of course.bundSurvey?.riverApproach?.rows??[]) knots.add(r.s);
  const sharedEnd = plan.bundArea && bundRoadSurveys.get(course.id)?.range[1];
  if(sharedEnd) knots.add(sharedEnd);
  const stations = [...knots].filter(s=>!sharedEnd || s>=sharedEnd).sort((a, b) => a - b);
  for (let k = 1; k < stations.length; k++) {
    const s = stations[k - 1],
      end = stations[k],
      a = course.at(s),
      b = course.at(end),
      [l, r] = plan.width(s),
      [ll, rr] = plan.width(end);
    const station = (s + end) * 0.5;
    const tunnel = course.inUnderpass(station);
    const covered = tunnel && station >= tunnel.covered[0] && station < tunnel.covered[1];
    const cross = course.carriageway(s),
      nextCross = course.carriageway(end);
    const paired = course.parallelSection(station);
    const expressEdges = cross && (paired?.median>=3 || Math.min(a.y,b.y)>3);
    const otherOnLeft = paired && paired.right < (l + r) / 2;
    const openDivider = dividerOpen(course.data, station);
    strip(tarmac, a, b, l, r, ll, rr, WHITE, 0);
    const paintGap = cross?.markings===false || intersectionPaintGap(course.data,station);
    const dash = !paintGap && laneDashAt(course,station);
    const crossing = plan.openAt(station, -1) || plan.openAt(station, 1);
    const lane = (u, v, color) =>
      strip(mark, a, b, u - 0.068, u + 0.068, v - 0.068, v + 0.068, color);
    if (!paintGap && (!crossing || expressEdges) && cross) {
      const count = cross.forward + cross.opposing;
      const lo = l + cross.leftMargin,
        hi = r - cross.rightMargin;
      const netLo = ll + nextCross.leftMargin,
        netHi = rr - nextCross.rightMargin;
      const pattern = course.lanePattern(s, cross), nextPattern = course.lanePattern(end, cross);
      const median = course.paintedMedian(s), nextMedian = course.paintedMedian(end);
      const endLayout = nextCross.forward===cross.forward && nextCross.opposing===cross.opposing ? nextCross :
        {...cross,left:ll,right:rr,leftMargin:nextCross.leftMargin,rightMargin:nextCross.rightMargin};
      for (let n = 1; n < count; n++) {
        const u = laneBoundary(cross,n,pattern,median),
          v = laneBoundary(endLayout,n,nextPattern,nextMedian);
        if (n === cross.opposing) {
          lane(u - 0.13, v - 0.13, colors.edge);
          lane(u + 0.13, v + 0.13, colors.edge);
        } else if (dash || pattern.solid.includes(n)) lane(u, v, colors.white);
      }
      if (!expressEdges && cross.leftMargin > 1) lane(lo, netLo, colors.white);
      if (!expressEdges && cross.rightMargin > 1 && !(cross.flags & 64)) lane(hi, netHi, colors.white);
    }
    if (paired && !paired.surveyed)
      addParallelRoad(course, s, end, a, b, [l, r], [ll, rr], paired, pairedBatches, paintGap || (crossing && !expressEdges), dash);
    if (tunnel) {
      const shade = Math.floor(station / 4) % 2 ? colors.wall : colors.wallJoint;
      const cap = tunnel.clearance;
      const highA = covered ? cap : Math.max(0.45, 0.35 - a.y);
      const highB = covered ? cap : Math.max(0.45, 0.35 - b.y);
      for (const dir of [-1, 1]) {
        const u = (dir < 0 ? l : r) + dir * 0.31,
          v = (dir < 0 ? ll : rr) + dir * 0.31;
        structure.quad(at(a, u, 0), at(b, v, 0), at(b, v, highB), at(a, u, highA), shade);
        side(
          a,
          b,
          u - dir * 0.025,
          v - dir * 0.025,
          0.18,
          Math.min(0.42, highA, highB),
          colors.tile,
        );
        strip(structure, a, b, u - dir * 0.34, u, v - dir * 0.34, v, colors.curb, 0.12);
        if (covered && Math.floor(station / 6) % 3 === 0)
          strip(
            ceilingLights,
            a,
            b,
            u - dir * 0.52,
            u - dir * 0.3,
            v - dir * 0.52,
            v - dir * 0.3,
            colors.light,
            cap - 0.055,
          );
      }
      if (covered) {
        strip(structure, a, b, l - 0.32, r + 0.32, ll - 0.32, rr + 0.32, colors.ceiling, cap);
        for (const dir of [-1, 1]) {
          const u = dir < 0 ? l : r,
            v = dir < 0 ? ll : rr;
          structure.quad(
            at(a, u + dir * 0.315, cap - 0.3),
            at(b, v + dir * 0.315, cap - 0.3),
            at(b, v - dir * 0.12, cap - 0.005),
            at(a, u - dir * 0.12, cap - 0.005),
            colors.wallJoint,
          );
        }
      }
    }
    for (const sign of [-1, 1]) {
      const u = sign < 0 ? l : r,
        v = sign < 0 ? ll : rr;
      const edge = expressEdges ? edgeLineOffset(cross,sign) : u-sign*.54;
      const endEdge = expressEdges ? edgeLineOffset(nextCross,sign) : v-sign*.54;
      if (!paintGap && !plan.openAt(station, sign) && !(openDivider && sign === (otherOnLeft ? -1 : 1)))
        strip(
          mark,
          a,
          b,
          edge - 0.07,
          edge + 0.07,
          endEdge - 0.07,
          endEdge + 0.07,
          colors.white,
        );
      if (
        plan.street(station, sign) ||
        tunnel ||
        (paired && (paired.median === 3 || sign === (otherOnLeft ? -1 : 1)))
      )
        continue;
      const e = u + railOffset * sign,
        f = v + railOffset * sign,
        elevated = a.y > 1.1;
      strip(
        structure,
        a,
        b,
        u - 0.22 * sign,
        u + 0.23 * sign,
        v - 0.22 * sign,
        v + 0.23 * sign,
        colors.curb,
        0.04,
      );
      strip(
        structure,
        a,
        b,
        e,
        e + sign * (elevated ? 0.36 : 1.5),
        f,
        f + sign * (elevated ? 0.36 : 1.5),
        colors.deck,
        0.11,
      );
      if (elevated) {
        side(a, b, e, f, -1.4, 0.62, colors.deck);
        strip(structure, a, b, e, e + sign * 0.38, f, f + sign * 0.38, colors.rail, 0.65);
      } else {
        side(a, b, e, f, 0.34, 0.49, colors.rail);
        if (s % 12 === 0) side(a, course.at(s + 0.22), e, e, 0, 0.58, colors.rail);
      }
    }
  }
  walkSurface(roadAsphalt(meshInto(root, tarmac, roadMat),course.id), 'asphalt');
  const roadPaint=roadPaintMaterial();
  lighting.bindSurface(roadPaint);
  meshInto(root, mark, roadPaint);
  meshInto(root, ceilingLights, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  walkSurface(meshInto(root, grass, medianGrass), 'grass');
  walkSurface(meshInto(root, structure, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
  const checks = new Batch(),
    white = linear('#eff3dc'),
    dark = linear('#252831');
  for (const d of sharedEnd ? [course.length] : [0, course.length]) {
    const p = course.at(d),
      [left, right] = plan.width(d);
    const at = (u, v) => [p.x - p.tz * u + p.tx * v, p.y + 0.032, p.z + p.tx * u + p.tz * v];
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 20; i++) {
        const lo = left + ((right - left) * i) / 20,
          hi = left + ((right - left) * (i + 1)) / 20,
          from = (j - 1) * 0.8;
        checks.quad(
          at(lo, from),
          at(hi, from),
          at(hi, from + 0.8),
          at(lo, from + 0.8),
          (i + j) % 2 ? white : dark,
        );
      }
  }
  meshInto(root, checks, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
}

function instanced(root, geo, mat, items) {
  if (!items.length) return;
  const m = new T.InstancedMesh(geo, mat, items.length),
    o = new T.Object3D();
  items.forEach(([x, y, z, sx, sy, sz, rot], i) => {
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.rotation.set(0, rot || 0, 0);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.computeBoundingSphere();
  root.add(m);
  return m;
}
function urbanFurniture(root, course, survey, junctions, lighting, plan, network) {
  const poles = [],
    arms = [],
    lamps = [],
    reflectors = [],
    piers = [],
    globes = [],
    lampColors = [];
  const warm = new T.Color(0xffe1b4),
    cool = new T.Color(0xd6e8ff);
  const lightMat = new T.MeshBasicMaterial({
      color: new T.Color(3.2, 3.2, 3.2),
    }),
    metal = new T.MeshLambertMaterial({ color: 0x889599 }),
    poleGeo = new T.BoxGeometry(1, 1, 1);
  for (let d = -40; d < course.length + 100; d += 39) {
    const p = course.at(d);
    const tunnel = course.inUnderpass(d);
    if (tunnel) {
      if (!lighting.hasSurveyTunnels && d >= tunnel.covered[0] && d <= tunnel.covered[1]) {
        const edges = plan.width(d);
        for (const edge of edges) {
          const light = course.at(d, edge - Math.sign(edge) * 0.48);
          lighting.add(d, light.x, light.y + tunnel.clearance - 0.08, light.z, 0xffecd4, 105, true);
        }
      }
      continue;
    }
    const historic = p.x < -500 && p.z < -980 && inSurvey(survey, p.x, p.z);
    for (const sign of [-1, 1]) {
      if (historic) continue;
      const kerb = plan.width(d)[sign < 0 ? 0 : 1];
      const pos = course.at(d, kerb + sign * 0.9);
      if (isBundLightPosition(network,pos.x,pos.z) || lighting.coversCurb(pos.x,pos.y,pos.z)) continue;
      if (
        p.y < 1.6 &&
        (junctions.onRoad(pos, 0.25) ||
          junctions.gaps.some((g) => g.side === sign && Math.abs(g.d - d) < g.r))
      )
        continue;
      const height = p.y > 4 ? 8.5 : 8.1;
      const yaw = -p.heading;
      poles.push([pos.x, pos.y + height / 2, pos.z, 0.13, height, 0.13, yaw]);
      const arm = course.at(d, kerb - sign * 0.22);
      arms.push([arm.x, pos.y + height, arm.z, 2.35, 0.12, 0.15, yaw]);
      const tip = course.at(d, kerb - sign * 1.31);
      const color = d < 7715 ? warm : cool;
      lampColors.push(color);
      lighting.add(d, tip.x, pos.y + height - 0.12, tip.z, color.getHex(), 290,false,{
        surfaceY:p.y,height,ux:sign*p.tz,uz:-sign*p.tx,width:plan.width(d)[1]-plan.width(d)[0],tier:2,
      });
      lamps.push([tip.x, pos.y + height - 0.08, tip.z, 0.6, 0.16, 0.96, yaw]);
      if (d < 3200) {
        globes.push([tip.x, pos.y + height - 0.31, tip.z, 0.32, 0.42, 0.32, 0]);
      }
      reflectors.push([
        pos.x + p.tz * sign * 0.6,
        p.y + 0.53,
        pos.z - p.tx * sign * 0.6,
        0.25,
        0.12,
        0.12,
        yaw,
      ]);
    }
    if (p.y > 4 && !nanpuSupportsOwned(course,d) && Math.floor((d + 40) / 39) % 2 === 0) {
      const pier = clearPierPoint(course,d,p,true);
      if (pier) piers.push([pier.x, pier.y / 2 - 1, pier.z, 2.4, pier.y, 2.1, -pier.heading]);
    }
  }
  instanced(root, poleGeo, metal, poles);
  instanced(root, poleGeo, metal, arms);
  const heads = instanced(root, poleGeo, lightMat, lamps);
  lampColors.forEach((color, i) => heads.setColorAt(i, color));
  instanced(root, poleGeo, new T.MeshBasicMaterial({ color: 0xf2c177 }), reflectors);
  instanced(root, poleGeo, new T.MeshLambertMaterial({ color: 0x616976 }), piers);

  const globeMat = new T.MeshBasicMaterial({
    color: warm.clone().multiplyScalar(3.2),
  });
  instanced(root, new T.SphereGeometry(1, 8, 8), globeMat, globes);
  return (night) => {
    lightMat.color.setScalar(night ? 3.2 : .7);
    globeMat.color.copy(warm).multiplyScalar(night ? 3.2 : .78);
  };
}
function finishSign(root, course) {
  const steel = new T.MeshLambertMaterial({color:0xb5b8ba});
  const signs = [[course.length + 2, '终点', 'FINISH']];
  for (const [d, cn, en] of signs) {
    const p = course.at(d),
      g = new T.Group();
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = -p.heading;
    root.add(g);
    const c = canvas(768, 192),
      x = c.getContext('2d'),
      finish = en === 'FINISH';
    x.fillStyle = finish ? '#d8f644' : '#21564f';
    x.fillRect(0, 0, 768, 192);
    x.strokeStyle = finish ? '#272a1d' : '#e2efdf';
    x.lineWidth = 5;
    x.strokeRect(8, 8, 752, 176);
    x.fillStyle = finish ? '#191c16' : '#eef2e6';
    x.textAlign = 'center';
    x.font = 'bold 76px sans-serif';
    x.fillText(cn, 384, 94);
    x.font = '600 39px sans-serif';
    x.fillText(en, 384, 153);
    const sign = new T.Mesh(
      new T.PlaneGeometry(10, 2.5),
      new T.MeshBasicMaterial({ map: tex(c, false), side: T.DoubleSide }),
    );
    sign.position.y = 7.7;
    g.add(sign);
    for (const side of [-1, 1]) addBox(g, [side * 8.9, 3.9, 0], [0.32, 7.8, 0.32], steel);
    addBox(g, [0, 7.5, -0.22], [18, 0.28, 0.28], steel);
  }
}

let built;
export function cityScene(course, city, environment, panorama, district, kit, asphalt, network, renderer, lampInventory) {
  if (built) {
    built.userData.setNight(true);
    return built;
  }
  const scene = new T.Scene();
  scene.matrixAutoUpdate = false; // The map has a fixed world origin.
  const atmosphere = raceAtmosphere(scene, renderer, {night: true, panorama, environment, bund: true});
  const updateSun = streetSunShadows(renderer, atmosphere.sun);
  const lighting = streetLighting(scene,true,network,lampInventory);
  scene.userData.streetLighting = lighting;
  const approaches=junctionApproaches(network,course);
  const ringCuts=[],ringWays=new Set();
  for(const {road} of approaches){
    if(boxRoute(road)){
      for(const way of road.data.sourceWayIds)ringWays.add(way);
      ringCuts.push(...portalOpenings(road));
    }else if(road.id==='xinjian-hongkou'){
      ringCuts.push(...portalOpenings(road).filter(c=>c.z0> -1900));
      for(const way of road.data.sourceWayIds.slice(0,2))ringWays.add(way);
    }
  }
  const groundCover = centralGround(scene,kit.maps,ringCuts);
  const root = new T.Group();
  scene.add(root);
  const ringCrown=canopyMaterial(kit.maps.canopy.map,true);
  const ringBark=new T.MeshLambertMaterial({color:0x736756});
  root.add(makeCanopies(approachTrees,ringCrown,kit.maps.trunk,ringBark));
  const roadMat = asphaltMaterial(asphalt, { night: true });
  scene.userData.finishAsphalt=roadMat;
  const minorRoadMat = asphaltMaterial(asphalt, { night:true, localRepairs:true });
  lighting.bindSurface(roadMat);
  lighting.bindSurface(minorRoadMat);
  scene.userData.walkBase = -0.4;
  const waterfront=bundFootprint(network);
  const districtPaint=nativeDistrictPaint(scene,lighting,roadMat,(x,z)=>waterfront?.hasCrossing(x,z));
  const rest=nativeRoadRemainders(course,approaches);
  scene.userData.raceWater = terrain(root,city,district.survey,course,roadMat,minorRoadMat,districtPaint,lighting,groundCover.grass,rest,ringCuts,ringWays);
  scene.userData.groundOpening=(x,z)=>inPassageCourt(x,z)||openCutContains(stationCuts,x,z)||openCutContains(ringCuts,x,z);
  const acoustics = new StreetAcoustics();
  const replacedIds = addSurveyedWalls(acoustics, district.surveyModels.map(m => m.entry));
  for(const site of district.raceSites)for(const id of site.replaceIds)replacedIds.add(id);
  const replacedBlocks = new Set(district.surveyedBuildings.flatMap(e => e.legacyBlocks));
  const lightBlocks = addCityBlocks(root, city, course, district.survey, acoustics, replacedBlocks,kit.maps,lighting);
  for (const b of district.survey.buildings) {
    if (replacedIds.has(osmID(b.id))) continue;
    if (b.covered && !b.front) continue;
    const polygons=b.id===district.infoSpec.sourceBuildingId ? district.infoSpec.retainedPoly : b.poly;
    for (const [h,base,outer,,holes] of waterfrontStreetRows(b,b.h,b.base ?? .08,polygons))
      addBuildingWalls(acoustics,outer,holes,base,h);
  }
  acoustics.addTunnels(course, (s) => kit.plan.width(s), true);
  scene.userData.walls = acoustics;
  const buildings = addShanghaiBuildings(root, district);
  const crossingStream = createLandmarkStream(scene,[...district.riverBridges,...district.raceSites],true,acoustics,renderer,false);
  const junctions = streetJunctions(district.survey, course);
  const plan = connectedPlan(network, course, kit.plan);
  const pavement=new MountedRoadAsphalt(network);
  kit = {...kit, plan, pavement};
  const legacyCrossings = junctions.crossings.filter(
    ({ p, marked }) => marked && !plan.bundArea?.contains(p.x,p.z) && !plan.marked.some((o) => Math.abs(o[8] - p.d) < 5),
  );
  const existingMarks = legacyCrossings.map(({ p }) => [
    'crossing',
    p.x,
    p.z,
    Math.atan2(p.tx, p.tz),
    '',
    '',
    2,
    0,
    p.d,
  ]);
  plan.addCrossings(existingMarks);
  const skipSigns = new Set(
    district.infoSpec.skipRoadside.map(([kind, id]) => kind + '/' + id),
  );
  plan.objects = [
    ...plan.objects.filter((o) => !skipSigns.has(o[0] + '/' + o[4])),
    ...existingMarks,
  ];
  const medianGrass = parkGroundMaterial(kit.maps,true,{mappedAtNight:false,profile:'strip'});
  road(root, course, district.survey, junctions, kit, roadMat, lighting, medianGrass);
  scene.userData.boundaries = new RoadBoundaries(course, [], plan);
  const approachMats = {
    ...tunnelMaterials(),districtSignals:districtPaint.signals,
    tunnelLens:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),
    road: roadMat, streetRoad: minorRoadMat, medianGrass, solid: new T.MeshLambertMaterial({vertexColors:true, side:T.DoubleSide}),
    quayStone: new T.MeshLambertMaterial({map:kit.maps['granite-paving'].map}),
    quayConcrete: new T.MeshLambertMaterial({map:kit.maps['slab-paving'].map}),
  };
  if(network) {
    lighting.bindSurface(approachMats.solid);
    addBundRoadSurface(root,network,approachMats,lighting);
  }
  pavement.mount(root);
  for (const {road, from, to, plan} of approaches){
    if(boxRoute(road))acoustics.addTunnels(road,s=>road.roadEdges(s));
    root.add(pavement.mount(drawRoad(road,from,to,approachMats,plan,false,false)));
  }
  const work=mapWork();
  let extra = addRoadside(scene, kit, roadMat, true);
  const first = course.at(0);
  extra.update(0, new T.Vector3(first.x, first.y, first.z));
  crossingStream.update(first);
  scene.userData.stream = (s,p) => {
    buildings.userData.updatePodium?.(p);
    sharedLamps.update(p);
    groundCover.update(p);
    crossingStream.update(p);
    districtPaint.update(p,work);
    extra ??= addRoadside(scene, kit, roadMat, scene.userData.night);
    extra.update(s,p,work);
    work.run();
    updateSun(p);
    atmosphere.lightAt(p);
    const clock = scene.userData.raceWater.material.uniforms?.clock;
    if (clock) clock.value = performance.now() * .001;
  };
  scene.userData.readyAt = async (point,station) => {
    scene.userData.stream(station,point);
    await Promise.all([work.drain(),crossingStream.readyNearby(),groundCover.ready(point)]);
    return true;
  };
  scene.userData.suspend = () => { crossingStream.suspend(); districtPaint.suspend(); groundCover.suspend(); pavement.removeTogether(()=>extra?.dispose()); extra = null; lighting.suspend(); };
  const streets = addShanghaiStreets(
    root,
    district.survey,
    course,
    junctions,
    city.water,
    lighting,
    plan,
    kit.maps,
    roadMat,
    {districtPaint,minorRoadMat,grass:groundCover.grass,roadRemainders:rest,ringCuts,ringWays},
  );
  districtPaint.update(first);
  const sharedLamps = attachBundStreetLights(scene,network,lighting,true,roadMat,kit.maps);
  sharedLamps.update(first);
  const lightLamps = urbanFurniture(root, course, district.survey, junctions, lighting, plan, network);
  finishSign(root, course);
  const bridgeLights = addNanpuBridge(root,course,true);
  const approachLights = addNanpuApproaches(root,true);
  root.traverse((o) => {
    if (!o.isMesh || o === scene.userData.raceWater) return;
    o.receiveShadow = true;
    if (!o.userData.internalCurtainPart &&
        (o.userData.shanghaiSurface || o.isInstancedMesh || o.material?.isMeshStandardMaterial))
      o.castShadow = true;
  });
  let dayReflection;
  scene.userData.setNight = (night) => {
    if (!atmosphere.setNight(night)) return;
    roadMat.userData.setNight(night);
    minorRoadMat.userData.setNight(night);
    medianGrass.userData.setNight(night);
    ringCrown.userData.setNight(night);
    ringBark.color.setHex(night?0x736756:0xbeb5a0);
    scene.userData.raceWater.userData.setNight(night);
    lightBlocks(night);
    bridgeLights(night);
    crossingStream.setNight(night);
    approachLights(night);
    lightLamps(night);
    sharedLamps.setNight(night);
    lighting.setNight(night);
    streets.userData.setNight(night);
    buildings.userData.setNight(night);
    extra?.setNight(night);
    scene.userData.prepareDaylight?.(scene);
    if (!night && !dayReflection) {
      const eye = new T.Vector3(first.x, first.y + 1.6, first.z);
      updateSun(eye);
      dayReflection = captureStreetReflection(scene, renderer, eye, 64, scene.getObjectByName('racer-0')?.parent);
      atmosphere.setDayReflection(dayReflection.texture,eye);
    }
  };
  scene.userData.prepareDaylight?.(scene);
  built = scene;
  return scene;
}
