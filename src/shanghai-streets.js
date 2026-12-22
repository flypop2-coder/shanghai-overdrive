import {joinStreetCorners} from './street-seams.js';
import {willowWays} from './willow-site.js';
import {fuchengPaths} from './fucheng-site.js';
import {x3Paths} from './x3-site.js';
import {mallStreetCut} from './fucheng-cuts.js';
import {mallWays} from './ifc-precinct.js';
import {passageWays} from './financial-passage.js';
import {centuryGallery} from './century-gallery.js';
import {galleryWays,pathWays} from './tower-sites.js';
import {accessWays as dongchengWalks} from './dongcheng-site.js';
import {greenWays} from './park-sites.js';
import {ifcWays} from './ifc-site.js';
import {createCenturySkywalk} from './century-skywalk.js';
import {centuryWays} from './century-site.js';
import {ringLanding} from './pearl-joints.js';
import {createPearlRing} from './pearl-ring.js';
import {pearlWay} from './pearl-site.js';
import {gardenBridges,teaPierId} from './yuyuan-site.js';
import { nanjingPavingWay } from './nanjing-paving.js';
import {mergeStreetAsphalt} from './asphalt-coverage.js';
import {clearRampOverlays,rampClearances} from './portal-terrain.js';
import { parkSurvey } from './north-bund-park-site.js';
import {surveyedApproach} from './suzhou-bridgehead.js';
import {surveyStairJoints, exposedRail, deckJunctionFraction} from './survey-stair-joints.js';
import { deckEdges, surveyPierFrames } from './survey-bridge-piers.js';
import { districtCrossingPath, districtSignalNode } from './district-junctions.js';
import {drapeGroundQuad,streetDatum} from './street-elevation.js';
import {pavedStreetEdges} from './ground-road-joins.js';
import { districtStreetSection, surveyedRoadPoints, streetWidthAt } from './district-road-sections.js';
import { elevatedDeck, elevatedLanePaint } from './elevated-road-paint.js';
import { isEastDaming, northBundRoad } from './north-bund-road.js';
import { registeredDeckWay } from './connected-junctions.js';
import { pavementFootprint, trimCrossingBeds } from './bund-junctions.js';
import { bundParkingApron } from './bund-parking.js';
import { bundRoadSurveys } from './bund-road-survey.js';
import { bundDeckLimits, bundDeckSection, southBundDeckHeight } from './bund-shore.js';
import * as T from 'three';
import { walkSurface } from './walk-surfaces.js';
import { roadHalfWidth, roadStep } from './road-boundaries.js';
import { staticScenery, Batch, flat, linear, meshInto } from './city-geometry.js';
import { unlitAtNight } from './street-materials.js';
import { graniteFootway } from './central-ground.js';
import { mappedMinorWay } from './road-surface.js';

const grey = linear('#677076'),
  stone = linear('#a79c8b'),
  deck = linear('#979b9a'),
  iron = linear('#47585a');
const marble = linear('#e2e5e8'),
  metal = linear('#b5b5a7'),
  rail = linear('#899aa0');
const asphalt = linear('#555653');
const parkingSlope = bundParkingApron.filter(tri => tri.some(p => p[1] !== tri[0][1]));
const parkingSlopeCuts = parkingSlope.map(pavementFootprint);
function box(batch, x, z, h, w, d, y, color) {
  const a = [x - w / 2, y, z - d / 2],
    b = [x + w / 2, y, z - d / 2],
    c = [x + w / 2, y, z + d / 2],
    e = [x - w / 2, y, z + d / 2];
  const atop = a.map((n, i) => n + (i === 1 ? h : 0)),
    btop = b.map((n, i) => n + (i === 1 ? h : 0)),
    ctop = c.map((n, i) => n + (i === 1 ? h : 0)),
    etop = e.map((n, i) => n + (i === 1 ? h : 0));
  batch.quad(atop, btop, ctop, etop, color);
  batch.quad(a, b, btop, atop, color);
  batch.quad(b, c, ctop, btop, color);
  batch.quad(c, e, etop, ctop, color);
  batch.quad(e, a, atop, etop, color);
}
function wall(batch, a, b, y0, y1, col) {
  batch.quad(
    [a[0], y0, a[1]],
    [b[0], y0, b[1]],
    [b[0], y1, b[1]],
    [a[0], y1, a[1]],
    col,
  );
}
function deckRail(batch, a, b, y, z, walk) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const side = (lo, hi, col) =>
    batch.quad(
      [a[0], y + lo, a[1]],
      [b[0], z + lo, b[1]],
      [b[0], z + hi, b[1]],
      [a[0], y + hi, a[1]],
      col,
    );
  side(-0.63, 0.04, grey);
  side(0.38, walk ? 0.44 : 0.72, rail);
  side(0.98, 1.07, metal);
  for (let j = 0; j < length; j += 2.8) {
    const t = j / length;
    box(
      batch,
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      1.06,
      0.085,
      0.085,
      y + (z - y) * t,
      iron,
    );
  }
}

// The survey supplies the two deck elevations and the footprint of each run.
// Split the elevation change into level treads, leaving a landing at bends.
function addPedestrianStairs(batch,{points:line,strip:edges,start:startY,end:endY,flatStart,flatEnd}) {
  const lengths=[0];
  for(let i=1;i<line.length;i++)lengths.push(lengths.at(-1)+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));
  const last=line.length-1;
  const landings=line.map((p,i)=>{
    if(i===0 || i===last)return .28;
    const a=line[i-1], b=line[i+1], before=lengths[i]-lengths[i-1], after=lengths[i+1]-lengths[i];
    const cosine=((p[0]-a[0])*(b[0]-p[0])+(p[1]-a[1])*(b[1]-p[1]))/(before*after || 1);
    return cosine<.87 ? Math.min(.95,before*.27,after*.27) : 0;
  });
  const spans=[];
  let usable=0;
  for(let i=1;i<=last;i++){
    const length=lengths[i]-lengths[i-1];
    if(length<=1e-6)continue;
    const from=Math.max(Math.min(length,flatStart-lengths[i-1]),Math.min(length*.27,landings[i-1]));
    const to=Math.max(from,length-Math.max(Math.min(length,flatEnd-(lengths.at(-1)-lengths[i])),Math.min(length*.27,landings[i])));
    spans.push({i,length,from,to,offset:usable});
    usable+=to-from;
  }
  if(!usable)return;
  const count=Math.max(1,Math.ceil(Math.abs(endY-startY)/.16)), rise=(endY-startY)/count;
  const nosing=linear('#a9abad');
  for(const {i,length,from,to,offset} of spans){
    const first=Math.round(count*offset/usable), lastRiser=Math.round(count*(offset+to-from)/usable);
    let y=startY+first*rise, station=0;
    function point(side,d,h){
      const a=edges[i-1][side], b=edges[i][side], t=d/length;
      return [a[0]+(b[0]-a[0])*t,h,a[1]+(b[1]-a[1])*t];
    }
    function tread(end,color){
      if(end>station+1e-6)batch.quad(point(0,station,y),point(0,end,y),point(1,end,y),point(1,station,y),color);
      station=end;
    }
    for(let j=first;j<lastRiser;j++){
      const run=(to-from)/(lastRiser-first), edge=from+(j-first+.5)*run, strip=Math.min(.042,run*.25);
      if(rise<0)tread(edge-strip,deck);
      tread(edge,rise<0?nosing:deck);
      const high=startY+(j+1)*rise;
      batch.quad(point(0,edge,y),point(0,edge,high),point(1,edge,high),point(1,edge,y),grey);
      y=high;
      if(rise>0)tread(edge+strip,nosing);
    }
    tread(length,deck);
    // Stop the stair's own side rails at the top landing to leave access
    // from either direction along the upper boardwalk.
    const lo=Math.max(0,flatStart-lengths[i-1]);
    const hi=Math.min(length,lengths.at(-1)-flatEnd-lengths[i-1]);
    if(hi>lo+.04)for(const side of [0,1]){
      const a=point(side,lo,0),b=point(side,hi,0);
      deckRail(batch,[a[0],a[2]],[b[0],b[2]],startY+first*rise,y,true);
    }
  }
}
// The route follows one carriageway on the Bund. Use the opposing OSM way
// to locate the median and both sets of lane markings in the full road.
function roadSections(survey, samples) {
  const grid = new Map(),
    cell = 56;
  for (const [kind, line, width, bridge, id] of survey.streets.lines) {
    const name = survey.streets.roadNames[id]?.[0],
      lanes = survey.streets.lanes[id];
    if (kind !== 'road' || bridge) continue;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        length = Math.hypot(dx, dz);
      if (length < 0.1) continue;
      const segment = {
        a,
        dx: dx / length,
        dz: dz / length,
        length,
        width,
        name,
        lanes: lanes?.[1] ? lanes[0] : 0,
      };
      for (
        let gx = Math.floor((Math.min(a[0], b[0]) - 22) / cell);
        gx <= Math.floor((Math.max(a[0], b[0]) + 22) / cell);
        gx++
      )
        for (
          let gz = Math.floor((Math.min(a[1], b[1]) - 22) / cell);
          gz <= Math.floor((Math.max(a[1], b[1]) + 22) / cell);
          gz++
        ) {
          const key = gx + ',' + gz;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(segment);
        }
    }
  }
  const sections = new Map();
  for (const p of samples) {
    const segs =
        grid.get(Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell)) ?? [],
      hits = [];
    for (const line of segs) {
      if (!line.name || !line.lanes) continue;
      const dot = line.dx * p.tx + line.dz * p.tz;
      if (Math.abs(dot) < 0.9) continue;
      const t = Math.min(
        line.length,
        Math.max(0, (p.x - line.a[0]) * line.dx + (p.z - line.a[1]) * line.dz),
      );
      const x = line.a[0] + line.dx * t - p.x,
        z = line.a[1] + line.dz * t - p.z;
      hits.push({
        line,
        dot,
        dist: Math.hypot(x, z),
        offset: -p.tz * x + p.tx * z,
      });
    }
    hits.sort((a, b) => a.dist - b.dist);
    const main = hits.find((h) => h.dist < 3.2);
    if (!main) continue;
    const opp = hits.find(
      (h) =>
        h.line.name === main.line.name &&
        h.dot * main.dot < 0 &&
        h.dist < 21 &&
        Math.abs(h.offset) > 5,
    );
    const offsets = [],
      center = opp ? (opp.offset + main.offset) * 0.5 : null;
    let lo = -roadHalfWidth,
      hi = roadHalfWidth;
    for (const hit of [main, opp].filter(Boolean)) {
      const l = hit.line,
        width = opp
          ? Math.min(l.width, Math.abs(opp.offset - main.offset))
          : l.width;
      const lane = Math.min(5, l.lanes);
      const near = hit.offset - width / 2,
        far = hit.offset + width / 2;
      lo = Math.min(lo, near - 0.35);
      hi = Math.max(hi, far + 0.35);
      for (let i = 1; i < lane; i++)
        offsets.push(near + ((far - near) * i) / lane);
    }
    sections.set(p.d, { lo, hi, center, offsets });
  }
  function onRoad(p, margin = 0.8) {
    const nearby =
      grid.get(Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell)) ?? [];
    return nearby.some((line) => {
      const t = Math.max(
        0,
        Math.min(
          line.length,
          (p.x - line.a[0]) * line.dx + (p.z - line.a[1]) * line.dz,
        ),
      );
      return (
        Math.hypot(
          p.x - line.a[0] - line.dx * t,
          p.z - line.a[1] - line.dz * t,
        ) <
        line.width / 2 + margin
      );
    });
  }
  return { sections, onRoad };
}
export function streetJunctions(survey, course) {
  const parts = [];
  for (let d = course.pavementStart; d <= course.length + 100; d += roadStep) {
    const p = course.at(d);
    if ((d < 1650 || d > 9500) && p.y < 1.6) parts.push({ d, ...p });
  }
  const nearest = (x, z) => {
    let hit = null,
      dist = Infinity;
    for (const p of parts) {
      const dd = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (dd < dist) {
        dist = dd;
        hit = p;
      }
    }
    return { p: hit, dist: Math.sqrt(dist) };
  };
  const crossings = [];
  for (const [kind, x, z] of survey.streets.nodes) {
    if (kind !== 'crossing' && kind !== 'traffic_signals') continue;
    const { p, dist } = nearest(x, z);
    if (dist > 12 || !p) continue;
    const match = crossings.find((a) => Math.abs(a.p.d - p.d) <= 12);
    if (match) {
      if (kind === 'traffic_signals') {
        match.signals=true;
        match.mappedHead ||= districtSignalNode(x,z);
      } else if (!match.marked) {
        match.p=p;
        match.marked=true;
      }
      continue;
    }
    crossings.push({p, signals:kind==='traffic_signals', marked:kind==='crossing', mappedHead:districtSignalNode(x,z)});
  }
  const gaps = [],
    signs = [],
    seen = new Map();
  for (const [kind, line, width, elevated, id] of survey.streets.lines) {
    if (kind !== 'road' || elevated) continue;
    const names = survey.streets.roadNames[id];
    for (const idx of [0, line.length - 1]) {
      const a = line[idx],
        b = line[idx === 0 ? 1 : idx - 1],
        { p, dist } = nearest(...a);
      if (!p || dist > 17) continue;
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        l = Math.hypot(dx, dz);
      if (l < 0.1 || Math.abs((dx * p.tx + dz * p.tz) / l) > 0.78) continue;
      const side = Math.sign(-p.tz * dx + p.tx * dz);
      gaps.push({ d: p.d, side, r: Math.max(4.5, width * 0.6 + 2.4) });
      if (
        !names ||
        names[0].length > 12 ||
        !side ||
        (seen.get(names[0]) || []).some((d) => Math.abs(d - p.d) < 170)
      )
        continue;
      if (!seen.has(names[0])) seen.set(names[0], []);
      seen.get(names[0]).push(p.d);
      signs.push({
        d:p.d+Math.max(5,width*.51+2), side,
        names,
      });
    }
  }
  return { crossings, gaps, signs, ...roadSections(survey, parts) };
}
function placePlate(group, p, names) {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 144;
  const x = c.getContext('2d');
  x.fillStyle = '#17558c';
  x.fillRect(0, 0, 480, 144);
  x.strokeStyle = '#ecf1ee';
  x.lineWidth = 6;
  x.strokeRect(5, 5, 470, 134);
  x.fillStyle = '#f4f2e7';
  x.textAlign = 'center';
  x.font = 'bold 64px sans-serif';
  x.fillText(names[0], 240, 77, 440);
  x.font = '25px sans-serif';
  x.fillText(names[1], 240, 118, 442);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 2;
  const sign = new T.Mesh(
    new T.PlaneGeometry(2.55, 0.77),
    new T.MeshBasicMaterial({ map: t, side: T.DoubleSide }),
  );
  sign.position.set(p.x, p.y + 3.05, p.z);
  // Face approaching traffic; lettering on a reverse side is a second front.
  sign.rotation.y = Math.atan2(-p.tx, -p.tz);
  group.add(sign);
}
function promenade(batch, paving, course, water, junctions, [across,along]) {
  const granite=linear('#a3a4a2');
  // Intersect rays from Zhongshan East Road with the mapped west bank of
  // the Huangpu. This retains the changing distance between road and river.
  const shore = (d) => {
    const p = course.at(d),
      ex = p.tz,
      ez = -p.tx;
    let best = Infinity;
    for (const ring of water)
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          den = ex * dz - ez * dx;
        if (Math.abs(den) < 0.00001) continue;
        const x = a[0] - p.x,
          z = a[1] - p.z,
          t = (x * dz - z * dx) / den,
          k = (x * ez - z * ex) / den;
        if (k >= 0 && k <= 1 && t > 25 && t < best) best = t;
      }
    if (best > 125) return null;
    const at = (offset, y) => [
      p.x + ex * (best + offset),
      y,
      p.z + ez * (best + offset),
    ];
    return { at, p, bankDistance: best };
  };
  function terrace(d) {
    const q = shore(d);
    if (!q) return null;
    const z = q.at(0,0)[2];
    const parallel = course.parallelSection(d);
    const roadEdge = Math.max(20, -(parallel?.left ?? 0));
    const roadside=q.at(roadEdge-q.bankDistance,.53);
    const deck=bundDeckSection(z);
    if (deck) return {...deck,d,roadside};
    return {...q,d,z,width:16,top:southBundDeckHeight(z),roadside};
  }
  function joinSection(a,b,z) {
    const t=(z-a.z)/(b.z-a.z);
    return {...bundDeckSection(z),d:a.d+(b.d-a.d)*t,
      roadside:a.roadside.map((v,i)=>v+t*(b.roadside[i]-v))};
  }
  function draw(a,b) {
    const d=(a.d+b.d)/2, mid=(a.z+b.z)/2;
    // Huangpu Park and the bridge landing follow their own surveyed perimeter.
    if (mid<bundDeckLimits[0]) return;
    const strip=(l,r,y,colour)=>batch.quad(a.at(l,a.top+y),b.at(l,b.top+y),
      b.at(r,b.top+y),a.at(r,a.top+y),colour);
    const insideA=-Math.hypot(a.roadside[0]-a.at(0,0)[0],a.roadside[2]-a.z);
    const insideB=-Math.hypot(b.roadside[0]-b.at(0,0)[0],b.roadside[2]-b.z);
    paving.quad(a.roadside,b.roadside,b.at(-b.width,.53),a.at(-a.width,.53),marble,
      [[insideA/across,a.d/along],[insideB/across,b.d/along],[-b.width/across,b.d/along],[-a.width/across,a.d/along]]);
    // The lower street paving remains continuous behind the survey model.
    if (mid<=bundDeckLimits[1]) return;
    paving.quad(a.at(-a.width,a.top),b.at(-b.width,b.top),b.at(0,b.top),a.at(0,a.top),marble,
      [[-a.width/across,a.d/along],[-b.width/across,b.d/along],[0,b.d/along],[0,a.d/along]]);
    if (junctions.crossings.some(c=>c.marked && Math.abs(c.p.d-d)<7.5)) {
      const count=Math.ceil((Math.max(a.top,b.top)-.53)/.19);
      for(let j=0;j<count;j++) {
        const lA=-a.width-(count-j)*.46,lB=-b.width-(count-j)*.46;
        const hA=.53+(a.top-.53)*(j+1)/count,hB=.53+(b.top-.53)*(j+1)/count;
        paving.quad(a.at(lA,hA),b.at(lB,hB),b.at(lB+.46,hB),a.at(lA+.46,hA),marble,
          [[lA/across,a.d/along],[lB/across,b.d/along],[(lB+.46)/across,b.d/along],[(lA+.46)/across,a.d/along]]);
        batch.quad(a.at(lA,hA-(a.top-.53)/count),b.at(lB,hB-(b.top-.53)/count),b.at(lB,hB),a.at(lA,hA),granite);
      }
    }
    batch.quad(a.at(-a.width,a.top+.06),b.at(-b.width,b.top+.06),
      b.at(-b.width+.7,b.top+.06),a.at(-a.width+.7,a.top+.06),granite);
    strip(-1.25,-.96,.04,granite);
    batch.quad(a.at(0,-.36),b.at(0,-.36),b.at(0,b.top+.03),a.at(0,a.top+.03),grey);
    batch.quad(a.at(-a.width,.08),b.at(-b.width,.08),b.at(-b.width,b.top),a.at(-a.width,a.top),granite);
    batch.quad(a.at(-.25,a.top+.11),b.at(-.25,b.top+.11),b.at(-.25,b.top+.8),a.at(-.25,a.top+.8),granite);
    strip(-.56,.08,.82,marble);
    if (Math.floor(a.d/24)!==Math.floor(b.d/24)) {
      const p=b.at(-.25,0);
      box(batch,p[0],p[2],1.05,.58,.58,b.top,granite);
    }
  }
  let previous;
  for(let d=-70;d<=1080;d+=6) {
    const current=terrace(d);
    if(previous && current) {
      let a=previous;
      const limits=previous.z<=current.z ? bundDeckLimits : [...bundDeckLimits].reverse();
      for(const z of limits) if((a.z-z)*(current.z-z)<0) {
        const split=joinSection(a,current,z);
        draw(a,split);a=split;
      }
      draw(a,current);
    }
    previous=current;
  }
}
export function addShanghaiStreets(
  root,
  survey,
  course,
  junctions,
  water,
  lighting,
  plan,
  maps,
  roadMaterial,
  { pedestrianOnly = false, night = true, districtPaint, minorRoadMat, grass, roadRemainders,ringCuts,ringWays } = {},
) {
  const group = new T.Group();
  group.name = '两岸街道与步行系统';
  root.add(group);
  const base = new Batch(),
    roads = new Batch(), minorRoads = new Batch(),
    footways = new Batch(),
    lawns = new Batch(),
    paving = new Batch(),
    overpasses = new Batch(),
    fixtures = new Batch(),
    paint = new Batch();
  const finishes = [];
  function surface(options, nightColor, dayColor = 0xffffff) {
    const m = unlitAtNight(new T.MeshLambertMaterial(options), night);
    m.color.set(night ? nightColor : dayColor);
    finishes.push((value) => {
      m.color.set(value ? nightColor : dayColor);
      m.userData.setNight(value);
    });
    return m;
  }
  const physical = surface({vertexColors: true, side: T.DoubleSide}, new T.Color(.51, .55, .63));
  for (const [kind, r, raised, id, holes = []] of survey.streets.areas) {
    // The tea house now owns its stone plinth. The old pier was higher
    // than the interior floor and extended across the water at its corners.
    if (pedestrianOnly && (id===teaPierId||ifcWays.has(id)||greenWays.has(id))) continue;
    if (fuchengPaths.has(id) || nanjingPavingWay(id) || pedestrianOnly && (kind === 'road' || kind === 'green')) continue;
    if (kind === 'green') {
      flat(lawns, r, -0.17, linear(0x536447), holes);
      continue;
    }
    const elevated = !!raised,
      y = elevated
        ? (survey.streets.heights[id] ?? 6.55)
        : kind === 'pier'
          ? 0.62
          : 0.065;
    const batch = elevated ? overpasses : base;
    flat(
      kind === 'road' ? (!elevated && mappedMinorWay(minorRoadMat,id) ? minorRoads : roads) : kind === 'walk' && !elevated ? footways : batch,
      r,
      y,
      kind === 'walk'
        ? elevated
          ? deck
          : stone
        : kind === 'road'
          ? asphalt
          : grey,
      holes,
    );
    if (elevated)
      for (let i = 0; i < r.length; i++)
        deckRail(batch, r[i], r[(i + 1) % r.length], y, y, true);
  }
  const {levels:nodeDeck,plans:stairPlans,openings}=surveyStairJoints(survey.streets);
  const century=createCenturySkywalk(survey.streets,openings,night);
  if(century){
    group.add(century.group);
    finishes.push(century.setNight);
  }
  const gallery=centuryGallery(survey.streets,night);
  if(gallery){
    group.add(gallery.group);
    finishes.push(gallery.setNight);
  }
  const pearl=createPearlRing(survey.streets,openings,night);
  if(pearl){
    group.add(pearl.group);
    finishes.push(pearl.setNight);
  }
  const raceWays = new Set([...(course.data.sourceWayIds ?? []), ...(course.data.opposingWayIds ?? [])]);
  const lines=roadRemainders ? survey.streets.lines.flatMap(row=>{
    const [kind,points,width,bridge,id]=row;
    return kind==='road' ? roadRemainders(points,id,bridge || 0).map(line=>[kind,line,width,bridge,id]) : [row];
  }) : survey.streets.lines;
  for (const [kind, sourceLine, mappedWidth, bridge, id] of lines) {
    if(willowWays.has(id)||ringWays?.has(id)||mallWays.has(id)||x3Paths.has(id)||fuchengPaths.has(id))continue;
    // The city tile owns the entire walk, including the landing at the tea
    // house. Keep the waterfront survey from adding a second deck above it.
    if ((gallery&&galleryWays.has(id)) || passageWays.has(id) || pathWays.has(id) || dongchengWalks.has(id) || id===pearlWay || (century && centuryWays.has(id)) || (pedestrianOnly && (gardenBridges.has(id)||ifcWays.has(id)||greenWays.has(id)))) continue;
    if (nanjingPavingWay(id) || parkSurvey.bridgeWays.includes(id)) continue;
    if (!bridge && districtCrossingPath(id)) continue;
    if (kind==='road' && (id===northBundRoad.huangpuFrontage.way || isEastDaming(id) || surveyedApproach(id))) continue;
    // The registered bridge and its measured driving course own this span.
    if (registeredDeckWay(id, sourceLine, bridge) || (pedestrianOnly && kind === 'road')) continue;
    const express = kind === 'road' ? elevatedDeck(id,sourceLine) : null;
    const width = kind==='road' ? districtStreetSection(id)?.width ?? mappedWidth : mappedWidth;
    const groundRoad=kind==='road' && !bridge && !express;
    const surveyed=groundRoad && surveyedRoadPoints(id,sourceLine);
    const strip=groundRoad && pavedStreetEdges(id,surveyed || sourceLine,
      surveyed ? p=>streetWidthAt(id,p,width) : width);
    if(groundRoad)joinStreetCorners(mappedMinorWay(minorRoadMat,id) ? minorRoads : roads,id,strip,asphalt);
    const profile=express || strip;
    const line=profile ? profile.map(v=>v.p) : sourceLine;
    if(line.length<2)continue;
    const walk = kind === 'walk' || kind === 'steps',
      stairs = kind === 'steps';
    const elevated =
      (bridge && (walk || kind === 'road')) ||
      (stairs &&
        (nodeDeck.has(line[0].join()) || nodeDeck.has(line.at(-1).join())));
    const y = elevated
      ? (survey.streets.heights[id] ?? (walk ? 6.48 : 5.4))
      : kind === 'road'
        ? streetDatum
        : kind === 'pier'
          ? 0.58
          : 0.073;
    if (express && !raceWays.has(id)) elevatedLanePaint(paint,id,express,y);
    else if (kind==='road' && !elevated && !raceWays.has(id))districtPaint?.add(id,line,width,y);
    const edges = profile ? profile.map(v=>[v.left,v.right]) : deckEdges(line, width);
    const lengths = [0];
    for (let i = 1; i < line.length; i++)
      lengths[i] =
        lengths[i - 1] +
        Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    const endY = nodeDeck.get(line.at(-1).join()) ?? (stairs ? 0.11 : y),
      startY = nodeDeck.get(line[0].join()) ?? (stairs ? 0.11 : y);
    if(stairs && stairPlans.has(id)){
      for(const flight of stairPlans.get(id)){
        // At Super Brand Mall the last node is the building threshold.
        // Terminate the handrails before the forecourt to let walkers turn.
        const mall=id===104441056 && flight.end<.2;
        addPedestrianStairs(overpasses,mall?{...flight,flatEnd:2.22}:flight);
      }
      continue;
    }
    const height = (i) =>
      express?.[i].y ?? (!walk || !elevated
        ? y
        : stairs
          ? startY + ((endY - startY) * lengths[i]) / (lengths.at(-1) || 1)
          : (nodeDeck.get(line[i].join()) ?? y));
    if (elevated && !stairs)
      for (const pier of surveyPierFrames(id, line, lengths, height))
        box(overpasses, pier.x, pier.z, pier.y - 0.62, 0.72, 0.88, 0, grey);
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i],
        len = lengths[i] - lengths[i - 1];
      if (len < (kind==='road' ? .001 : .12)) continue;
      if (kind === 'wall') {
        wall(base, a, b, -0.13, 1.3, stone);
        continue;
      }
      if (!elevated) {
        const [la,ra]=edges[i-1],[lb,rb]=edges[i], at=(p,j)=>[p[0],height(j),p[1]];
        const surface = kind === 'road' ? (mappedMinorWay(minorRoadMat,id) ? minorRoads : roads) : walk ? footways : base;
        if(groundRoad)drapeGroundQuad(surface,at(la,i-1),at(lb,i),at(rb,i),at(ra,i-1),asphalt);
        else surface.quad(at(la,i-1),at(lb,i),at(rb,i),at(ra,i-1),walk ? stone : kind === 'road' ? asphalt : grey);
        continue;
      }
      const ay = height(i - 1),
        by = height(i),
        la = edges[i - 1][0],
        ra = edges[i - 1][1],
        lb = edges[i][0],
        rb = edges[i][1];
      const surface = kind === 'road' ? roads : overpasses;
      const landing=walk?ringLanding(id,i,edges[i-1],edges[i]):0;
      if(landing && id===104439075){
        // Short connector above the two station stairways. The tread run
        // begins outside the main deck and ends at the central landing.
        addPedestrianStairs(overpasses,{points:[a,b],strip:[edges[i-1],edges[i]],start:ay,end:by,
          flatStart:landing*len,flatEnd:1.26});
        continue;
      }
      const rows=[[ay,la,ra]];
      if(walk && Math.abs(by-ay)>.01){
        const start=edges[i-1],end=edges[i];
        for(const [from,to,h] of [[start,end,ay],[end,start,by]]){
          const f=Math.max(from===start?landing:0,deckJunctionFraction(from,to,len,h,openings));
          if(f>0)rows.push([h,...from.map(([x,z],j)=>[x+(to[j][0]-x)*f,z+(to[j][1]-z)*f])]);
        }
      }
      rows.push([by,lb,rb]);
      const at=(p,h)=>[p[0],h,p[1]];
      for(let j=1;j<rows.length;j++){
        const [h0,l0,r0]=rows[j-1],[h1,l1,r1]=rows[j];
        surface.quad(at(l0,h0),at(l1,h1),at(r1,h1),at(r0,h0),walk?deck:asphalt);
        for(const [a,b] of [[l0,l1],[r0,r1]]){
          if(landing&&j===1)continue;
          if(walk && Math.abs(h1-h0)<.01){
            for(const [from,to] of exposedRail(a,b,h0,openings))deckRail(overpasses,from,to,h0,h1,true);
          }else deckRail(overpasses,a,b,h0,h1,walk);
        }
      }
    }
  }
  const {map:stoneMap, repeat}=maps['granite-paving'];
  promenade(base, paving, course, water, junctions, repeat);
  // The flat promenade meets the ramp at its sides. Keep the same grade
  // walkable even while the detailed parking model is still streaming in.
  trimCrossingBeds(paving, parkingSlopeCuts);
  clearRampOverlays([base,paving,footways],[mallStreetCut]);
  if(ringCuts)clearRampOverlays([paving,base,roads,minorRoads,footways,lawns,paint],ringCuts);
  for (const tri of parkingSlope) {
    const points = tri.map(([x, y, z]) => [x, y - .014, z]);
    const uvs = tri.map(([x, , z]) => [x / repeat[0], -z / repeat[1]]);
    paving.tri(...points, asphalt, ...uvs);
  }
  walkSurface(meshInto(
    group,
    paving,
    surface({
      map: stoneMap,
      vertexColors: true,
      side: T.DoubleSide,
    }, new T.Color(.52, .57, .66)),
  ));
  for (const { d,side,names } of junctions.signs) {
    let station=d;
    while(station<d+16 && plan.openAt(station,side))station+=1;
    const p=course.at(station,plan.width(station)[side<0?0:1]+side*1.05);
    box(fixtures, p.x, p.z, 3.42, 0.11, 0.11, p.y, iron);
    placePlate(group, p, names);
  }
  clearRampOverlays([roads,minorRoads,footways],rampClearances(course));
  mergeStreetAsphalt(roads,minorRoads);
  walkSurface(meshInto(group, roads, roadMaterial ?? physical), 'asphalt');
  walkSurface(meshInto(group, minorRoads, minorRoadMat), 'asphalt');
  const footwayMat = graniteFootway(maps);
  lighting?.bindSurface?.(footwayMat);
  walkSurface(meshInto(group, footways, footwayMat));
  if (lawns.p.length) {
    const nightLawn = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const lawn = walkSurface(meshInto(group, lawns, night || !grass ? nightLawn : grass), 'grass');
    if (grass) finishes.push(value => { lawn.material = value ? nightLawn : grass; });
  }
  for (const b of [base, overpasses]) walkSurface(meshInto(group, b, physical));
  for (const b of [fixtures, paint])
    meshInto(group, b, physical);
  group.userData.setNight = (value) => {
    if (night === value) return;
    night = value;
    for (const apply of finishes) apply(value);
  };
  return staticScenery(group);
}
