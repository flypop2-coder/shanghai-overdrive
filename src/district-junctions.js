import {hasThroughLanes,throughMarkings,throughEdges,throughCount} from './underpass-lanes.js';
import {gridStream} from './map-work.js';
import {centuryMarkings,duplicateCenturyStripe} from './century-markings.js';
import {ringMouth,pudongMouth,nearRingSignal} from './century-junctions.js';
import {centuryCrossing} from './century-crossings.js';
import {changzhiWay} from './changzhi-road.js';
import {cruiseGaps} from './changzhi-junctions.js';
import {paintChangzhi} from './changzhi-paint.js';
import {southPaint,southBoxes} from './lujiazui-south-junctions.js';
import {bankJunctions,bankPaint} from './fucheng-junctions.js';
import {puchengPaint} from './renmin-paint.js';
import {renminJunctions,puchengJunction} from './renmin-junction.js';
import {dockMasts} from './dongchang-junctions.js';
import {paintFucheng} from './fucheng-paint.js';
import {gardenPaint,gardenGuides,gardenApron,gardenCrossings,gardenArms} from './jinmao-junction.js';
import {huayuanPaint,huayuanArms,huayuanApron,huayuanCrossings} from './huayuan-junction.js';
import {junctionMarkingCuts,paintYinchengApproach} from './yincheng-paint.js';
import {yinchengStop,crossingSurface} from './yincheng-junction.js';
import {roadAsphalt} from './asphalt-coverage.js';
import {signalGLSL,signalSeconds} from './traffic-signal-phases.js';
import {waterfrontProgram} from './traffic-signal-sites.js';
import { returnArc } from './junction-return.js';
import { crosswalkBars, centerYellow, crossingWhite, laneWhite, roadPaintMaterial } from './road-paint.js';
import * as T from 'three';
import hengfu from '../tools/surveys/hengfu-streets.json' with { type: 'json' };
import survey from '../tools/surveys/district-junction-index.json' with { type: 'json' };
import { observedCurbDistance, observedJunctions, registerCornerPack } from './district-junction-survey.js';
import { Batch, WHITE, flat, linear, meshInto } from './city-geometry.js';
import { dashDimensions } from './motor-lanes.js';
import { districtStreetSection, surveyedRoadPoints, streetWidthAt, marginsAtWidth, approachFraction } from './district-road-sections.js';
import { joinedGroundStreet } from './ground-road-joins.js';
import {drapeGroundTriangle,liftGroundBatch,streetDatum,streetGradeEdges} from './street-elevation.js';
import { walkSurface } from './walk-surfaces.js';
import { mapTileJSON } from './map-tile-json.js';
import {drawNativeStop} from './route-stop-paint.js';
import {paintLaneArrow} from './bund-road-markings.js';

const waterfrontJunctions=bankJunctions.concat(renminJunctions);
const roads = new Map();
const crossingWays = new Set(survey.crossingWays);
const white = linear(laneWhite),
  crossing = linear(crossingWhite), yellow = linear(centerYellow);
const steel = linear(0x81827a),
  housing = linear(0x393e3f);
const granite = linear(0xaaa7a1), paving = linear(0x97958f);
const none = [];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const districtCrossingPath = (way) => crossingWays.has(way);

const packCache=new Map();
const packAt=(x,z)=>Math.floor(x/survey.size)+'_'+Math.floor(z/survey.size);
function junctionPack(key) {
  const version=survey.packs[key];
  if (!version) return null;
  if (packCache.has(key)) return packCache.get(key);
  const url='assets/city-world/junctions/'+key+'.json.gz?v='+version;
  const loading=fetch(url).then(response=>{
    if (!response.ok) throw Error('无法读取上海路口 '+key);
    return mapTileJSON(response,true);
  }).then(records=>{registerCornerPack(key,records);return records;}).catch(error=>{
    if (packCache.get(key)===loading) packCache.delete(key);
    throw error;
  });
  packCache.set(key,loading);
  if (packCache.size>16) packCache.delete(packCache.keys().next().value);
  return loading;
}

export function junctionTileAt(x,z) {
  return junctionPack(packAt(x,z));
}

export async function junctionsForRace(rows) {
  const packs=new Map();
  for (const [,points,,layer,style,way] of rows) {
    if (!way || layer || style || survey.roads[way] || !points.length) continue;
    const key=packAt(...points[Math.floor(points.length/2)]);
    if (!survey.packs[key]) continue;
    if (!packs.has(key)) packs.set(key,new Set());
    packs.get(key).add(way);
  }
  const wanted={};
  await Promise.all([...packs].map(async ([key,ways])=>{
    const records=await junctionPack(key);
    for (const way of ways) if (records[way]) wanted[way]=records[way];
  }));
  return wanted;
}

// The single OSM traffic signal node usually lies in the traffic stream. The
// actual game heads for this junction stand at the outer approach stop lines.
const signalCells = new Map();
for (const [x, z] of survey.junctionSignalNodes) {
  const key = Math.floor(x / 80) + ',' + Math.floor(z / 80);
  if (!signalCells.has(key)) signalCells.set(key, []);
  signalCells.get(key).push([x / 10, z / 10]);
}
export function districtSignalNode(x, z) {
  for (let i = Math.floor((x - 1.5) / 8); i <= Math.floor((x + 1.5) / 8); i++)
    for (let j = Math.floor((z - 1.5) / 8); j <= Math.floor((z + 1.5) / 8); j++)
      if (signalCells.get(i + ',' + j)?.some(([a, b]) => Math.hypot(x - a, z - b) < 1.5))
        return true;
  return false;
}

// A stop line only solidifies the approach travelling towards it. Keep the
// metre cuts on the source axis when a tile ends midway through a dash.
function solidApproaches(stops, direction) {
  const ranges=stops.filter(([,travel])=>travel===direction).map(([sd])=>{
    const stop=sd/10, begin=stop-direction*21;
    return [Math.min(begin,stop),Math.max(begin,stop)];
  }).sort((a,b)=>a[0]-b[0]);
  const cuts=[];
  for (const [a,b] of ranges) {
    if (cuts.length && a<=cuts.at(-1)) cuts[cuts.length-1]=Math.max(cuts.at(-1),b);
    else cuts.push(a,b);
  }
  return cuts;
}

function reference(way,records) {
  if (roads.has(way)) return roads.get(way);
  const row = survey.roads[way] ?? records?.[way] ?? hengfu.roads[way];
  if (!row) return null;
  const [
    deltas,
    cuts = none,
    crossings = none,
    originalStops = none,
    corners = none,
    observed = none,
    pavements = none,
  ] = row;
  let x = 0,
    z = 0,
    s = 0;
  const axis = [];
  for (let i = 0; i < deltas.length; i += 2) {
    const dx = deltas[i] / 10,
      dz = deltas[i + 1] / 10;
    x += dx;
    z += dz;
    if (i) s += Math.hypot(dx, dz);
    axis.push({ x, z, s });
  }
  const arm=yinchengStop(way,s,x,z);
  const initialGaps=junctionMarkingCuts(way,cuts.map((n,i) => way===85711357 && i===1 ? 32.12 : n/10),crossings,s,arm);
  const garden=cruiseGaps(way,bankPaint(way,s,southPaint(way,s,gardenPaint(way,s,initialGaps,originalStops,crossings))));
  const {gaps,stops:heads}=garden;
  const huayuan=huayuanPaint(way,s,gaps);
  const stops=huayuan!=null ? [...heads,[huayuan,1,huayuanArms[way].phase,0]] : arm && !heads.some(([d])=>Math.abs(d/10-arm.s)<3)
    ? [...heads,[Math.round(arm.s*10),arm.sign,arm.phase,arm.plan]] : heads;
  // Runtime axes are decimetre-quantised. Exact endpoints stay owned when an
  // original (unrounded) measured station differs by a few centimetres.
  const r = {
    axis,
    length: s,
    // The southwest crossing between the plaza and Xingguo Tower now
    // spans both carriageways. Keep lane paint behind its stop bar.
    cuts:gaps, huayuan,
    arm,
    sidewalkCuts: hengfu.roads[way]?.[1].map((n) => n / 10),
    crossings:garden.crossings,
    gardenStation:garden.station,
    stops,
    approaches: {forward:solidApproaches(stops,1), reverse:solidApproaches(stops,-1)},
    corners:changzhiWay(way)?corners.filter(([s])=>!changzhiWay(way).within(s/10)):corners,
    observed,
    pavements,
  };
  roads.set(way, r);
  if (roads.size>1600) roads.delete(roads.keys().next().value);
  return r;
}

function projectStation(road, [x, z]) {
  let s = 0,
    best = Infinity;
  for (let i = 1; i < road.axis.length; i++) {
    const a = road.axis[i - 1],
      b = road.axis[i],
      dx = b.x - a.x,
      dz = b.z - a.z;
    const d2 = dx * dx + dz * dz;
    if (!d2) continue;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / d2, 0, 1),
      q = (a.x + t * dx - x) ** 2 + (a.z + t * dz - z) ** 2;
    if (q < best) {
      best = q;
      s = a.s + (b.s - a.s) * t;
    }
  }
  return s;
}

function frameAt(road, station) {
  let i = 1;
  while (i + 1 < road.axis.length && road.axis[i].s <= station) i++;
  const a = road.axis[i - 1],
    b = road.axis[i],
    len = b.s - a.s || 1;
  const t = clamp((station - a.s) / len, 0, 1);
  return {
    x: a.x + t * (b.x - a.x),
    z: a.z + t * (b.z - a.z),
    dx: (b.x - a.x) / len,
    dz: (b.z - a.z) / len,
  };
}

// Remove cross-street mouths, marked crossings and stop lines before dashing.
// All distances use the source way's station, also across tile boundaries.
function openIntervals(start, end, cuts, draw) {
  let from = start;
  for (let i = 0; i < cuts.length && from < end; i += 2) {
    if (cuts[i + 1] <= from) continue;
    if (cuts[i] >= end) break;
    if (cuts[i] > from) draw(from, cuts[i]);
    from = Math.max(from, cuts[i + 1]);
  }
  if (from < end) draw(from, end);
}

function profiles(section) {
  if (section.shared || !section.markings) return [];
  const { width, forward, opposing, center, leftMargin, rightMargin } = section;
  const count = forward + opposing + center;
  const lo = -width / 2 + leftMargin,
    hi = width / 2 - rightMargin;
  const lines = [];
  for (let n = 1; n < count; n++) {
    const u = lo + ((hi - lo) * n) / count;
    const divider = forward && opposing && (n === opposing || n === opposing + center);
    if (divider && count >= 4 && !center)
      lines.push([u - 0.12, yellow, false], [u + 0.12, yellow, false]);
    else lines.push([u, divider ? yellow : white, !divider, n <= opposing ? -1 : 1]);
  }
  if (leftMargin >= 0.8) lines.push([lo, white, false,0,-1]);
  if (rightMargin >= 0.8) lines.push([hi, white, false,0,1]);
  return lines;
}

export function districtRoadStyles(lighting) {
  const paint = roadPaintMaterial();
  lighting?.bindSurface(paint);
  return { districtPaint: paint, districtSignals: createSignalMaterial() };
}

export function createSignalMaterial(){
  // Every streamed approach uses one shared clock, including opposite arms of
  // a divided boulevard. The offset is carried by each lens, with no per-head lights.
  const signals = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    vertexColors: true,
    vertexShader: `varying vec3 state; void main(){state=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float clock; varying vec3 state;
      ${signalGLSL}
      void main(){float lit=1.-step(.25,abs(state.x-vehicleLamp(clock,state.y,state.z)));
      vec3 c=state.x<.5 ? vec3(1.35,.045,.023) : state.x<1.5 ? vec3(1.15,.64,.04) : vec3(.08,.95,.41);
      gl_FragColor=vec4(mix(vec3(.027,.031,.027),c,lit),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
  signals.side = T.DoubleSide;
  signals.onBeforeRender = (_,scene) => {
    signals.uniforms.clock.value = signalSeconds(scene);
  };
  return signals;
}

export function districtPaintBatches(records) {
  return { records, paint: new Batch(), lenses: new Batch(), footways: new Batch(), hengfuAsphalt: new Batch() };
}
export function attachDistrictPaint(group, batches, styles) {
  if (styles.hengfuRoad) {
    const road = roadAsphalt(meshInto(group, batches.hengfuAsphalt, styles.hengfuRoad),'native-streets');
    if (road) { road.receiveShadow = true; walkSurface(road, 'asphalt'); }
  }
  if (styles.roadDetail) walkSurface(meshInto(group, batches.footways, styles.roadDetail));
  const pavement = meshInto(group, batches.paint, styles.districtPaint);
  if (pavement) {
    pavement.name = '车行标线与实测过街线';
    pavement.receiveShadow = true;
  }
  const lamps = meshInto(group, batches.lenses, styles.districtSignals);
  if (lamps) lamps.name = '路口信号灯组';
}

function stripeLine(paint, x, z, xx, zz, depth, y, gap, fit) {
  crosswalkBars(paint, x, z, xx, zz, depth, y, crossing, gap, fit);
}

export function signalPole(solid, lenses, at, offset, travel, phase, scramble, cantilever=false) {
  const s = travel * 0.5;
  const [x, , z] = at(0, 0, s),
    [xx, , zz] = at(travel, 0, s);
  const curb = observedCurbDistance(x, z, xx - x, zz - z);
  const mast = curb === undefined ? offset : travel * (curb + 0.76);
  const cuboid = (u, h, d, w, height, depth, color) => {
    const lo = u - w / 2,
      hi = u + w / 2,
      a = at(lo, h, d - depth / 2),
      b = at(hi, h, d - depth / 2),
      c = at(hi, h, d + depth / 2),
      e = at(lo, h, d + depth / 2),
      A = at(lo, h + height, d - depth / 2),
      B = at(hi, h + height, d - depth / 2),
      C = at(hi, h + height, d + depth / 2),
      E = at(lo, h + height, d + depth / 2);
    solid.quad(a, b, B, A, color);
    solid.quad(b, c, C, B, color);
    solid.quad(c, e, E, C, color);
    solid.quad(e, a, A, E, color);
    solid.quad(A, B, C, E, color);
  };
  const top = cantilever || Math.abs(offset)>7 ? 5.75 : 4.2;
  const reach = cantilever ? Math.abs(mast) : Math.abs(offset) > 7 ? Math.min(5.2, 0.46 * Math.abs(offset)) : 0.38;
  const head = cantilever ? 0 : mast - travel * reach;
  cuboid(mast, 0, s, 0.12, top + 0.35, 0.12, steel);
  cuboid((mast + head) / 2, top + 0.25, s, reach + 0.1, 0.13, 0.13, steel);
  cuboid(head, top - 0.82, s, 0.4, 1.07, 0.28, housing);
  const face = s - travel * 0.145;
  for (let j = 0; j < 3; j++) {
    const h = top + 0.05 - j * 0.34,
      c = at(head, h, face),
      optics = [j, phase, scramble ?? 0];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4,
        b = ((i + 1) * Math.PI) / 4;
      lenses.tri(
        c,
        at(head + 0.12 * Math.cos(a), h + 0.12 * Math.sin(a), face),
        at(head + 0.12 * Math.cos(b), h + 0.12 * Math.sin(b), face),
        optics,
      );
    }
  }
}

// Points are already clipped to this actual mesh and its elevation. Intersection
// nodes, longitudinal dashes and photographed zebra strokes each have one owner.
export function districtStreetDetails(
  solid,
  asphalt,
  batches,
  way,
  points,
  width,
  y,
  protectedPoint,
  riseAt,
) {
  if (!batches || points.length < 2) return;
  const section = districtStreetSection(way),
    road = section && reference(way,batches.records);
  if (!road) return;
  const groundStarts=new Map();
  if (y===streetDatum) {
    for (const b of [solid,asphalt,batches.paint,batches.lenses,batches.footways,batches.hengfuAsphalt])
      if (b?.p) groundStarts.set(b,b.p.length);
  }
  const surveyedPoints=surveyedRoadPoints(way,points);
  const widthAt=point=>surveyedPoints ? streetWidthAt(way,point,width) : width;
  let vertices=joinedGroundStreet(way,surveyedPoints || points,widthAt,true);
  if(y===streetDatum) vertices=streetGradeEdges(vertices);
  if (vertices.length < 2) return;
  let first = projectStation(road, vertices[0].p),
    last = projectStation(road, vertices.at(-1).p);
  if (Math.abs(first - last) < 0.12) return;
  const reversed = last < first;
  const low = Math.min(first, last),
    high = Math.max(first, last);
  const owns = (s) =>
    s >= low - 0.015 &&
    (s < high - 0.015 || (high >= road.length - 0.16 && s <= road.length + 0.25));
  const band=section.rangeMargins;
  const template=band ? {...section,width:band[0]/10,leftMargin:band[1]/10,rightMargin:band[2]/10} : section;
  const typicalLines=profiles(template);
  const clearances=hasThroughLanes(way) ? throughMarkings(way,p=>projectStation(road,p)) : null;
  const approach=section.approach;
  const pocketLines=approach && profiles({...template,forward:approach[3],opposing:approach[4]});
  const paintLines=(a,b)=>{
    if (!approach) return typicalLines;
    const first=approachFraction(approach,...a),last=approachFraction(approach,...b);
    if (first===0 && last===0) return typicalLines;
    if (first===1 && last===1) return pocketLines;
    // The divider sweeps across as one lane becomes a turn pocket. Its
    // displaced white divider ends before the taper and resumes beyond it.
    const nextYellow=pocketLines.filter(row=>row[1]===yellow);
    let index=0;
    return typicalLines.flatMap(row=>{
      const [u,color]=row;
      if (color!==yellow) return pocketLines.some(line=>line[0]===u && line[1]===color) ? [row] : [];
      const delta=nextYellow[index++][0]-u;
      return [[u+first*delta,color,false,0,0,u+last*delta]];
    });
  };
  const paint=batches.paint;
  centuryMarkings(way,asphalt,paint,y,owns(0));
  for(const j of waterfrontJunctions){
    if(j.way!==way||!owns(j.station))continue;
    if(j===puchengJunction)puchengPaint(paint,y);
    for(const [a,b,w] of j.crossings)stripeLine(paint,...a,...b,w,y+.028,undefined,[1.01]);
  }
  paintFucheng(way,owns,paint,asphalt,y);
  paintChangzhi(changzhiWay(way),low,high,owns,solid,asphalt,batches,y,signalPole);
  const junction=southBoxes[way];
  if(junction && owns(0)){
    for(const [a,b,w] of junction.crossings)
      stripeLine(paint,...a,...b,w,y+.039,undefined,[1.02]);
    for(const {x,z,dx,dz,width,phase,lanes} of junction.arms){
      const at=(u,h,d)=>[x-dz*u+dx*d,y+h,z+dx*u+dz*d];
      drawNativeStop(paint,at,-width/2,width/2,1,.041,.183,white);
      signalPole(solid,batches.lenses,at,width/2+1.36,1,phase,0,true);
      for(const [i,turn] of lanes.entries()){
        const u=width*((i+.5)/lanes.length-.5);
        paintLaneArrow(paint,(v,t)=>at(u+v,.036,t-9.51),turn);
      }
    }
  }
  // The halves of the ring and Yincheng run around four separate
  // routing nodes. The continuous box belongs to one incoming street.
  if(way===1108464060 && owns(road.length))flat(asphalt,crossingSurface,y-.009,WHITE);
  if(way===803292728 && owns(0)){
    flat(asphalt,gardenApron,y-.009,WHITE);
    gardenGuides(paint,y+.024,crossing);
    for(const [a,b,w] of gardenCrossings)
      stripeLine(paint,...a,...b,w,y+.029,undefined,[1.01]);
  }
  if(way===803292728 && owns(road.length)){
    flat(asphalt,huayuanApron,y-.009,WHITE);
    for(const [a,b,w] of huayuanCrossings)
      stripeLine(paint,...a,...b,w,y+(a[0]>600 ? .128 : .029),undefined,[1.01]);
  }
  const walks = hengfu.sections[way];
  const mouth = hengfu.junctions[way];
  if (mouth && owns(road.length)) {
    // The Huaihai Zhong Lu crossing sits beneath all six approach surfaces.
    // Keeping its base lower leaves a single visible surface along each arm.
    flat(batches.hengfuAsphalt, mouth.pavement, y - 0.011, WHITE);
    for (const [x, z, xx, zz, depth] of mouth.crossings)
      stripeLine(paint, x, z, xx, zz, depth, y + 0.063);
  }
  let start = first;
  for (let i = 1; i < vertices.length && (typicalLines.length || walks || clearances); i++) {
    const a = vertices[i - 1],
      b = vertices[i],
      end = i + 1 === vertices.length ? last : projectStation(road, b.p);
    const span = end - start;
    if (Math.abs(span) > 0.08) {
      const fromWidth=widthAt(a.p),toWidth=widthAt(b.p);
      const position = (s, u, rise = .018, sidewalkSide = 0) => {
        const t = clamp((s - start) / span, 0, 1);
        // Surveyed segments can flare to a different width along the same
        // OSM way. Carry both paint and the kerb onto the actual asphalt edge.
        const widthHere=fromWidth+(toWidth-fromWidth)*t;
        let offset=sidewalkSide ? u+sidewalkSide*widthHere/2 : u*widthHere/section.width;
        if (band && !sidewalkSide) {
          const [left,right]=marginsAtWidth(section,widthHere);
          const fraction=(u+template.width/2-template.leftMargin)/(template.width-template.leftMargin-template.rightMargin);
          offset=left-widthHere/2+fraction*(widthHere-left-right);
        }
        const k = reversed ? -offset : offset;
        return [
          a.p[0] +
            t * (b.p[0] - a.p[0]) +
            k * ((1 - t) * (a.left[0] - a.p[0]) + t * (b.left[0] - b.p[0])),
          y + rise,
          a.p[1] +
            t * (b.p[1] - a.p[1]) +
            k * ((1 - t) * (a.left[1] - a.p[1]) + t * (b.left[1] - b.p[1])),
        ];
      };
      if (walks && batches.footways) {
        openIntervals(Math.min(start, end), Math.max(start, end), road.sidewalkCuts, (from, to) => {
          for (const [sign, depth] of [[-1, walks.walkLeft], [1, walks.walkRight]]) {
            const edge=0, lip=sign*.15, outer=sign*depth;
            const band = (inner, lower, outside, upper, color) => batches.footways.quad(
              position(from, inner, lower,sign), position(to, inner, lower,sign),
              position(to, outside, upper,sign), position(from, outside, upper,sign), color,
            );
            band(edge, .004, edge, .115, granite);
            band(edge, .115, lip, .115, granite);
            band(lip, .115, outer, .13, paving);
          }
        });
      }
      const bar = (l, r, u, color, endU=u) => {
        const offset=s=>u===endU ? u : u+(endU-u)*clamp((s-start)/span,0,1);
        if (r - l < 0.04) return;
        if(way===1232879430||way===1232879431||way===1192417730||way===40784645||way===8792644){
          const [x,,z]=position((l+r)/2,offset((l+r)/2));
          if(duplicateCenturyStripe(way,x,z))return;
        }
        if (protectedPoint) {
          const [x, , z] = position((l + r) / 2, offset((l+r)/2));
          if (protectedPoint(x, z)) return;
        }
        const half = 0.073;
        paint.quad(
          position(l, offset(l) - half),
          position(l, offset(l) + half),
          position(r, offset(r) + half),
          position(r, offset(r) - half),
          color,
        );
      };
      const lines=paintLines(a.p,b.p);
      openIntervals(Math.min(start, end), Math.max(start, end), road.cuts, (from, to) => {
        // Use the same taper as traffic. Keep the original dash phase
        // on either side of a tile cut, including a reversed fragment.
        const span=clearances?.find(c=>(from+to)/2>=c.start && (from+to)/2<c.end);
        if(span){
          const {start:origin,rows}=span;
          const draw=(l,r)=>{
            const [left,right]=throughEdges(rows,(l+r)/2-origin);
            const n=throughCount(right-left,section.forward);
            const point=(s,i)=>{
              const [a,b]=throughEdges(rows,s-origin);
              return (a+.15+(b-a-.30)*i/n)*section.width/widthAt(aPoint(s));
            };
            const aPoint=s=>{
              const t=(s-start)/(end-start);
              return [a.p[0]+(b.p[0]-a.p[0])*t,a.p[1]+(b.p[1]-a.p[1])*t];
            };
            const line=(lo,hi,i)=>{
              if(hi-lo<.04)return;
              const u=point(lo,i),v=point(hi,i);
              if(protectedPoint){
                const [x,,z]=position((lo+hi)/2,(u+v)/2);
                if(protectedPoint(x,z))return;
              }
              paint.quad(position(lo,u-.073),position(lo,u+.073),position(hi,v+.073),position(hi,v-.073),white);
            };
            line(l,r,0);line(l,r,n);
            const {period,length}=dashDimensions(false);
            for(let i=1;i<n;i++)for(let s=Math.floor(l/period)*period;s<r;s+=period)
              line(Math.max(s,l),Math.min(s+length,r),i);
          };
          let lo=from;
          for(let i=1;i<rows.length;i++){
            const cut=origin+rows[i][0];
            if(cut>lo && cut<to){draw(lo,cut);lo=cut;}
          }
          draw(lo,to);
          return;
        }
        for (const [u, color, dashed, direction, side, endU] of lines) {
          if (side && band && marginsAtWidth(section,Math.max(fromWidth,toWidth))[side<0 ? 0 : 1]<.8) continue;
          if (!dashed) { bar(from,to,u,color,endU); continue; }
          const stops = direction < 0 ? road.approaches.reverse : road.approaches.forward;
          for (let j=0;j<stops.length;j+=2)
            bar(Math.max(from,stops[j]),Math.min(to,stops[j+1]),u,color);
          const {period,length}=dashDimensions(false);
          openIntervals(from,to,stops,(start,end)=>{
            for (let a=Math.floor(start/period)*period; a<end; a+=period)
              bar(Math.max(a,start),Math.min(a+length,end),u,color);
          });
        }
      });
    }
    start = end;
  }
  for (const [sd, id] of road.pavements)
    if (owns(sd / 10))
      flat(asphalt, observedJunctions[id].pavement, y - 0.063, WHITE, observedJunctions[id].holes);
  for (const [sd, xd, zd, ex, ez, depth, ga, gb] of road.observed)
    if (owns(sd / 10) && !protectedPoint?.((xd + ex) / 20, (zd + ez) / 20))
      stripeLine(
        paint,
        xd / 10,
        zd / 10,
        ex / 10,
        ez / 10,
        depth / 10,
        y + 0.063,
        ga === undefined ? null : [ga / 10, gb / 10],
        survey.stripeRepeats[xd+','+zd],
      );
  for (const [sd, depth, skew, island] of road.crossings) {
    if (!owns(sd / 10)) continue;
    const f = frameAt(road, sd / 10);
    if (protectedPoint?.(f.x, f.z)) continue;
    const tx = -f.dz + (f.dx * skew) / 100,
      tz = f.dx + (f.dz * skew) / 100;
    const reach = Math.max(0.7, widthAt([f.x,f.z]) / 2 - 0.22);
    for (const [lo, hi] of island
      ? [
          [-reach, -0.8],
          [0.8, reach],
        ]
      : [[-reach, reach]])
      stripeLine(
        paint,
        f.x + tx * lo,
        f.z + tz * lo,
        f.x + tx * hi,
        f.z + tz * hi,
        depth / 10,
        y + 0.026,
      );
  }
  if(road.arm)paintYinchengApproach(paint,white,y+.028,way,road.arm.s,section,owns,
    s=>frameAt(road,s),protectedPoint);
  if(road.huayuan!=null){
    const {turns}=huayuanArms[way];
    for(const d of [5.9,34.5]){
      const s=road.huayuan/10-d;
      if(!owns(s))continue;
      const f=frameAt(road,s);
      const pitch=(widthAt([f.x,f.z])-section.leftMargin-section.rightMargin)/turns.length;
      for(const [j,turn] of turns.entries()){
        const u=(j+.5-turns.length*.5)*pitch;
        paintLaneArrow(paint,(v,t)=>[f.x-f.dz*(u+v)+f.dx*t,y+.028,f.z+f.dx*(u+v)+f.dz*t],turn);
      }
    }
  }
  const stopPaint=approach?.[5];
  if (stopPaint && owns(road.length-stopPaint[2])) {
    const frame=frameAt(road,road.length-stopPaint[2]);
    if (!protectedPoint?.(frame.x,frame.z)) {
      const lo=-section.width/2+section.leftMargin;
      const lane=(section.width-section.leftMargin-section.rightMargin)/(approach[3]+approach[4]);
      for (const [i,movement] of stopPaint[3].entries()) {
        const offset=lo+(approach[4]+i+.5)*lane;
        paintLaneArrow(paint,(u,d)=>[frame.x-frame.dz*(offset+u)+frame.dx*d,
          y+.028,frame.z+frame.dx*(offset+u)+frame.dz*d],movement);
      }
    }
  }
  for (const [sd, travel, phase, scramble] of road.stops) {
    if (!owns(sd / 10)) continue;
    const f = frameAt(road, sd / 10);
    if (nearRingSignal(f.x,f.z)||protectedPoint?.(f.x, f.z)) continue;
    const at = (u, h, d) => [f.x - f.dz * u + f.dx * d, y + h, f.z + f.dx * u + f.dz * d];
    const bedWidth=widthAt([f.x,f.z]);
    const margins=band && marginsAtWidth(section,bedWidth);
    const garden=road.gardenStation===sd?gardenArms[way]:null;
    const l = garden?.left ?? -bedWidth / 2 + (margins ? margins[0] : section.leftMargin*bedWidth/section.width) + 0.12,
      r = garden?.right ?? bedWidth / 2 - (margins ? margins[1] : section.rightMargin*bedWidth/section.width) - 0.12;
    const opposing=approach && approachFraction(approach,f.x,f.z)>=.5 ? approach[4] : section.opposing;
    const count = section.opposing + section.center + section.forward;
    const left =
      travel < 0 || section.shared
        ? l
        : l + ((r - l) * (opposing + section.center)) / count;
    const right = travel > 0 || section.shared ? r : l + ((r - l) * opposing) / count;
    if (stopPaint && travel===1 && Math.abs(road.length-sd/10-stopPaint[0])<1) {
      const split=left+(right-left)/approach[3];
      drawNativeStop(paint,(u,h,d)=>at(u,h,d-stopPaint[1]),left,split,travel,.026,.19,white);
      drawNativeStop(paint,at,split,right,travel,.026,.19,white);
    } else if (right - left > 0.4)drawNativeStop(paint,at,left,right,travel,.026,.19,white);
    const override=waterfrontProgram(f.x,f.z,f.dx,f.dz);
    signalPole(solid,batches.lenses,at,dockMasts[way]??garden?.mast??travel*(bedWidth/2+.72),travel,
      override?.offset??phase,override?.plan??scramble,!!dockMasts[way]||!!garden||road.arm?.s===sd/10||road.huayuan===sd);
  }
  for (const [sd, xd, zd, ax, az, bx, bz] of road.corners) {
    if (!owns(sd / 10) || protectedPoint?.(xd / 10, zd / 10)) continue;
    const point = (x, z) => [x, y - 0.002, z],
      q = point(xd / 10, zd / 10);
    let p = point((xd + ax) / 10, (zd + az) / 10);
    for (let i = 1; i < returnArc.length; i++) {
      const [a,b]=returnArc[i];
      const next = point((xd + ax * a + bx * b) / 10, (zd + az * a + bz * b) / 10);
      asphalt.tri(q, p, next, WHITE);
      p = next;
    }
  }
  for (const [b,start] of groundStarts) liftGroundBatch(b,start,riseAt);
  // A triangulated corner polygon can span a whole 50 m junction. Sample
  // the terrain along the inside as well as at its kerb vertices. Lifting
  // just the edge vertices sinks this road by 12 cm at the centre.
  function apron(boundary){
    if(y===streetDatum)flat({tri:(a,b,c,tint)=>drapeGroundTriangle(asphalt,a,b,c,tint)},
      boundary,y-.006,WHITE);
    else flat(asphalt,boundary,y-.006,WHITE);
  }
  if(junction && owns(0))apron(junction.boundary);
  for(const j of waterfrontJunctions)if(j.way===way&&owns(j.station))apron(j.boundary);
}

// The original Bund race loads its panoramic basemap all at once. Retain its
// visible pavement strips but stream the new fine geometry around the driver.
export function nativeDistrictPaint(scene, lighting, asphaltMaterial, protectedPoint) {
  const size = 250,
    cells = new Map(),
    styles = districtRoadStyles(lighting);
  const solidMaterial = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const avenue=new Map([['3,-5',ringMouth],['4,-5',pudongMouth]]);
  for(const key of avenue.keys())cells.set(key,[]);
  styles.roadDetail = solidMaterial;
  styles.hengfuRoad = asphaltMaterial;
  lighting?.bindSurface(solidMaterial);
  const stream=gridStream(scene,null,cells,size,2,function* (key) {
    const group = new T.Group(), solid = new Batch(), road = new Batch(), details = districtPaintBatches();
    group.name = '街口标线与交通信号 ' + key;
    if(avenue.has(key))centuryCrossing(avenue.get(key),road,details,solid,signalPole);
    for (const [way, line, width, y] of cells.get(key)){
      yield;
      districtStreetDetails(solid, road, details, way, line, width, y, protectedPoint);
    }
    meshInto(group, solid, solidMaterial);
    meshInto(group, road, asphaltMaterial);
    attachDistrictPaint(group, details, styles);
    return group;
  },group=>{
    group.removeFromParent();
    group.traverse(o=>o.geometry?.dispose());
  });
  return {
    signals:styles.districtSignals,
    add(way, points, width, y) {
      if (!survey.roads[way] && !hengfu.roads[way]) return;
      let line = [],
        key = '';
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1],
          b = points[i],
          next =
            Math.floor((a[0] + b[0]) / (size * 2)) + ',' + Math.floor((a[1] + b[1]) / (size * 2));
        if (next !== key) {
          line = [a];
          key = next;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push([way, line, width, y]);
        }
        line.push(b);
      }
    },
    update:stream.update,
    suspend:stream.clear,
  };
}
