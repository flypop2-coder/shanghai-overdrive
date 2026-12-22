import {southGaps,onSouthCourse} from './lujiazui-south-junctions.js';
import {onRingCourse} from './century-junctions.js';
import finishRoads from './finish-roads.json' with {type:'json'};
import { finishPath } from './finish-path.js';
import { approachProfile, stationBankOffset } from './road-registration.js';
import { bundRoadSurveys, bundLaneSection, bundLaneCenter, riverSection } from './bund-road-survey.js';
import { runningLaneCenter } from './motor-lanes.js';
import { elevatedWaySection, elevatedWayStation } from './elevated-road-sections.js';
import {deckHeight,hasDeckGrade} from './elevated-road-grades.js';
import { fetchRoadSurvey as fetchJSON } from './map-tile-json.js';
const courseCache = new Map(), cityCache = new Map();
const original = 'bund-lujiazui';
const cityRevision = typeof __CITY_MAP_REVISION__ === 'undefined' ? 'shanghai-city-5' : __CITY_MAP_REVISION__;
export function mapAsset(path) {
  return path.split('?')[0] + '?v=' + cityRevision;
}
function cached(cache, id, url, transform) {
  if (!cache.has(id)) {
    cache.set(id, fetchJSON(url).then(transform).catch(error => {
      cache.delete(id);
      throw error;
    }));
    // Bound memory on mobile when browsing all nine long courses.
    if (cache.size > 2) cache.delete(cache.keys().next().value);
  }
  return cache.get(id);
}
export function getCourse(id = original) {
  const asset = id === original ? 'assets/track.json' : 'assets/routes/' + id + '/track.json';
  return cached(courseCache, id, mapAsset(asset),
    data => new Course({ ...data, id }));
}
export function getCity(id = original) {
  return cached(cityCache, id, mapAsset(id === original ? 'assets/city.json' : 'assets/routes/' + id + '/city.json'), data => data);
}
let catalog;
export function getCatalog() {
  return catalog ??= fetchJSON(mapAsset('assets/routes/catalog.json')).catch(error => { catalog = null; throw error; });
}
function interval(rows, s) {
  let lo = 0, hi = rows.length;
  while (lo+1 < hi) {
    const middle = (lo+hi)>>1;
    if (rows[middle][0] <= s) lo = middle;
    else hi = middle;
  }
  return lo;
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
export function dividerOpen(data, s) {
  if(onRingCourse(data,s))return true;
  if(s>11740&&onSouthCourse(data)&&southGaps.some(([l,h])=>s>=l&&s<h))return true;
  return data.dividerOpenings?.some(([from, to]) => from <= s && s < to);
}

export function rampGapAt(data, s) {
  return data.medianRampGaps?.some(([from, to]) => from <= s && s < to);
}

export class Course {
  constructor(data) {
    data=approachProfile(data);
    this.data = data;
    this.id = data.id || original;
    this.bundSurvey = bundRoadSurveys.get(this.id);
    this.closed = !!data.closed;
    this.parallelStarts = (data.parallelRuns ?? []).map(run => run[0]);
    this.parallelStations = new WeakMap();
    this.sections = data.sections || [[0, 'street', 8.25, 4]];
    this.points = data.points;
    this.stages = data.stages;
    this.towers = data.towers;
    this.distances = [0];
    let len = 0;
    for (let i = 1; i < this.points.length; i++) {
      let a = this.points[i - 1],
        b = this.points[i];
      len += Math.hypot(b[0] - a[0], b[1] - a[1]);
      this.distances.push(len);
    }
    this.length = len;
    this.finishPath = this.closed ? null : finishPath(data.finishRoad ?? finishRoads[this.id],this.points.at(-1));
    this.pavementStart = -72;
    const p = this.points;
    this.bounds = [
      Math.min(...p.map((x) => x[0])) - 250,
      Math.min(...p.map((x) => x[1])) - 230,
      Math.max(...p.map((x) => x[0])) + 220,
      Math.max(...p.map((x) => x[1])) + 180,
    ];
    this.step = 3;
    this.samples = [];
    for (let s = -90; s < len + 168; s += this.step) {
      // Surveyed street axes meet at individual nodes. Average over a short
      // wheel path so joins have a steerable radius on both sides of each node.
      let x = 0,
        z = 0;
      for (let i = -4; i <= 4; i++) {
        const weight = [9, 8, 6, 3, 1][Math.abs(i)],
          p = this.raw(s + 5 * i);
        x += weight * p[0];
        z += weight * p[1];
      }
      this.samples.push({ x: x / 45, z: z / 45, y: this.height(s) });
    }
    // Work backwards so assisted throttle and opponents can brake before a bend.
    this.paceStep = 8;
    this.cornerSpeeds = new Float32Array(Math.ceil(len / this.paceStep) + 1);
    let nextSpeed = 140;
    for (let i = this.cornerSpeeds.length - 1; i >= 0; i--) {
      const curvature = Math.abs(this.curve(i * this.paceStep));
      nextSpeed = Math.sqrt(
        Math.min(18 / Math.max(0.0001, curvature), nextSpeed ** 2 + 2 * 13 * this.paceStep),
      );
      this.cornerSpeeds[i] = nextSpeed;
    }
  }
  sectionStation(s) {
    return this.closed && (s < 0 || s >= this.length)
      ? ((s % this.length) + this.length) % this.length
      : s;
  }
  section(s, cross = this.carriageway(s)) {
    const row = this.sections[interval(this.sections, this.sectionStation(s))];
    return cross ? [row[0], row[1], (cross.right-cross.left)/2, cross.forward+cross.opposing] : row;
  }
  elevatedRun(s) {
    const runs = this.data.elevatedWayRuns;
    if (!runs?.length) return null;
    const run = runs[interval(runs,s)];
    return run[0] <= s && s <= run[1] ? run : null;
  }
  carriageway(s) {
    s = this.sectionStation(s);
    const run = this.elevatedRun(s);
    let deck, reverse = false;
    if (run) {
      const [from,to,way,start,end] = run;
      const t = (s-from)/Math.max(.001,to-from);
      deck = elevatedWaySection(way,start+(end-start)*t);
      reverse = end < start;
    }
    const profile = this.data.carriageway, rows = profile?.rows;
    if (!rows?.length || (profile.ranges && !profile.ranges.some(([from,to])=>from<=s && s<=to))) {
      if (!deck) return null;
      return reverse ? {...deck, forward:deck.opposing, opposing:deck.forward,
        leftMargin:deck.rightMargin, rightMargin:deck.leftMargin, reverseWidths:true} : deck;
    }
    const i = interval(rows, s);
    const a = rows[i], b = rows[i + 1] ?? a;
    const marked = bundLaneSection(this.bundSurvey,s);
    const t = b === a ? 0 : clamp((s - a[0]) / (b[0] - a[0]), 0, 1);
    const forward = marked?.forward ?? a[3], opposing = a[4] ? (marked?.opposing ?? a[4]) : 0;
    const tapers = profile.laneTapers;
    const taper = tapers?.length ? tapers[interval(tapers,s)] : null;
    // Active course tapers already encode the merge fraction. Their backing
    // registry also contains the same narrowing for off-course map tiles.
    const inTaper = taper && s>=taper[0] && s<=taper[1] && taper[5]===forward+opposing;
    return {
      left: a[1] + (b[1] - a[1]) * t,
      right: a[2] + (b[2] - a[2]) * t,
      forward, opposing,
      laneWidths: !inTaper && deck?.laneWidths.length === forward+opposing ? deck.laneWidths : undefined,
      reverseWidths: reverse, markings:deck?.markings,
      leftMargin: a[5] + (b[5] - a[5]) * t, rightMargin: a[6] + (b[6] - a[6]) * t, flags: a[7],
    };
  }
  // Fractions refer to the motor lanes only. A merge lane can taper to zero
  // while the existing through lanes keep their original alignments.
  lanePattern(s, cross) {
    const count = cross.forward + cross.opposing;
    const dividers = this.data.carriageway?.solidDividers;
    const solid = dividers?.length
      ? dividers.filter((r) => r[0] <= s && s < r[1] && r[2] === count).map((r) => r[3])
      : [];
    const tapers = this.data.carriageway?.laneTapers;
    const row = tapers?.length && tapers[interval(tapers, s)];
    let fraction = 1;
    if (row && row[0] <= s && s <= row[1] && row[5] === count) {
      const t = clamp((s - row[0]) / (row[1] - row[0]), 0, 1);
      fraction = row[3] + (row[4] - row[3]) * t;
    }
    return { count, solid, fraction, leftTaper: row?.[2] === 'left' };
  }
  roadEdges(s) {
    const span = this.carriageway(s);
    if (span) return [span.left, span.right];
    const half = this.halfWidth(s);
    return [-half, half];
  }
  paintedMedian(s) {
    const rows = this.data.carriageway?.paintedMedian;
    if (!rows || s < rows[0][0] || s > rows.at(-1)[0]) return null;
    const i = interval(rows, s), a = rows[i], b = rows[i + 1] ?? a;
    const t = b === a ? 0 : (s - a[0]) / (b[0] - a[0]);
    return [a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
  }
  walkWidth(s, side) {
    const rows = this.data.carriageway?.walkWidths?.[side < 0 ? 0 : 1];
    if (!rows || s < rows[0][0]) return 1.5;
    const i = interval(rows, s), a = rows[i], b = rows[i + 1] ?? a;
    return b === a ? a[1] : a[1] + (b[1] - a[1]) * (s - a[0]) / (b[0] - a[0]);
  }
  // Lane zero is the outer through lane in the direction of travel, inside the shoulder.
  trafficLane(s, reverse, index = 0) {
    const cross = this.carriageway(s);
    if (!cross) return null;
    const { opposing } = cross;
    if (reverse) {
      const bank = this.parallelSection(s);
      if (bank?.centers) return bank.centers[index % bank.centers.length];
    }
    const surveyed = bundLaneCenter(this.bundSurvey,s,reverse,index);
    if (surveyed != null) return surveyed;
    if (reverse && !opposing) {
      const paired = this.parallelSection(s);
      if (!paired) return null;
      return runningLaneCenter(paired,true,index);
    }
    return runningLaneCenter(cross,reverse,index,this.lanePattern(s,cross),this.paintedMedian(s));
  }
  raceLimits(s) {
    const rows = this.data.circuitDetails?.usableEdges;
    if (!rows?.length) return null;
    const station = this.sectionStation(s), i = interval(rows, station);
    const a = rows[i], b = rows[i + 1] ?? a;
    const t = b === a ? 0 : clamp((station - a[0]) / (b[0] - a[0]), 0, 1);
    return [a[1] + (b[1]-a[1])*t, a[2] + (b[2]-a[2])*t];
  }
  halfWidth(s) {
    const span = this.carriageway(s);
    if (span) return (span.right - span.left) / 2;
    const station = this.sectionStation(s);
    const i = interval(this.sections, station),
      current = this.sections[i];
    const next =
      this.sections[i + 1] ?? (this.closed ? [this.length, '', this.sections[0][2]] : null);
    if (!next) return current[2];
    const taper = Math.min(
      32,
      (next[0] - current[0]) * 0.45,
      Math.abs(next[2] - current[2]) * 5.5,
    );
    if (!taper || station <= next[0] - taper) return current[2];
    return (
      current[2] + (next[2] - current[2]) * smooth((station - next[0] + taper) / taper)
    );
  }
  raw(s) {
    if (this.closed && (s < 0 || s > this.length))
      s = ((s % this.length) + this.length) % this.length;
    let i = 0,
      j = this.points.length - 1;
    while (j - i > 1) {
      const m = (i + j) >> 1;
      if (this.distances[m] <= s) i = m;
      else j = m;
    }
    const a = this.points[i],
      b = this.points[i + 1],
      t =
        (s - this.distances[i]) / Math.max(0.01, this.distances[i + 1] - this.distances[i]);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  inUnderpass(s) {
    return this.data.underpasses?.find((v) => s >= v.start && s < v.end);
  }
  parallelSection(s, group) {
    const bank = !group && riverSection(this.bundSurvey?.riverApproach?.rows,s);
    if (bank) return bank;
    const runs = this.data.parallelRuns;
    if (!runs?.length) return null;
    const index = group ? 0 : interval(this.parallelStarts, s);
    // At a shared endpoint retain the incoming side, as on older course data.
    const run = group ?? (index > 0 && s === runs[index - 1].at(-1)[0] ? runs[index - 1] : runs[index]);
    if (!group && (s < run[0][0] || s > run.at(-1)[0])) return null;
    const i = interval(run, s),
      a = run[i],
      b = run[i + 1] ?? a;
    const t = b === a ? 0 : (s - a[0]) / (b[0] - a[0]);
    const shift = stationBankOffset(this.id,s);
    const left = a[1] + (b[1] - a[1]) * t + shift, right = a[2] + (b[2] - a[2]) * t + shift;
    const way = a[5];
    let section, level, grade;
    if (way && elevatedWaySection(way)) {
      let stations = this.parallelStations.get(a);
      if (!stations) {
        stations = [a,b].map(row=>{
          const p=this.axisAt(row[0],(row[1]+row[2])/2);
          return elevatedWayStation(way,p.x,p.z);
        });
        this.parallelStations.set(a,stations);
      }
      const chainage=stations[0]+(stations[1]-stations[0])*t;
      section = elevatedWaySection(way,chainage);
      if(this.id==='yanan-central' && a[4]>=4 && hasDeckGrade(way)){
        level=deckHeight(way,chainage);
        const rate=b===a ? 0 : (stations[1]-stations[0])/(b[0]-a[0]);
        grade=(deckHeight(way,chainage+1)-deckHeight(way,chainage-1))*.5*rate;
      }
    }
    const scale = section ? (right-left)/section.width : 0;
    return {
      run, way, level, grade, left, right, lanes:a[3], median:a[4], forward:0, opposing:a[3],
      // The opposite way is digitised against the race axis, so its shoulders swap sides.
      leftMargin: a[6] == null ? (section?.rightMargin ?? 0)*scale : a[6]+((b[6]??a[6])-a[6])*t,
      rightMargin: a[7] == null ? (section?.leftMargin ?? 0)*scale : a[7]+((b[7]??a[7])-a[7])*t,
      laneWidths:section?.laneWidths, reverseWidths:true,
    };
  }
  height(s) {
    if (this.id !== original) {
      const profile = this.data.heights;
      if (!profile?.length) return 0.45;
      if (this.closed && (s < 0 || s > this.length))
        s = ((s % this.length) + this.length) % this.length;
      const i = interval(profile, s),
        [d, y] = profile[i],
        next = profile[i + 1];
      return next ? y + (next[1] - y) * clamp((s - d) / Math.max(0.1, next[0] - d), 0, 1) : y;
    }
    // The Bund finish straight continues through the surface junction at
    // Middle Yincheng beyond the timing line, above the two tunnel mouths.
    if(s>this.length)return .45-.37*smooth((s-this.length-32)/42);
    // The open-ramp vertical curve can continue onto the bridge beyond the
    // retaining wall. The surveyed portal and ground cut keep their own limits.
    const approach = this.data.underpasses?.find(v=>s>=v.levels[0][0] && s<v.levels.at(-1)[0]);
    if (approach) {
      const rows = approach.levels,
        i = interval(rows, s),
        a = rows[i],
        b = rows[i + 1] ?? a;
      const t = b === a ? 0 : clamp((s - a[0]) / (b[0] - a[0]), 0, 1);
      return a[1] + (b[1] - a[1]) * t;
    }
    return (
      0.45 +
      16 * smooth((s - 3340) / 960) +
      31 * smooth((s - 4390) / 1060) +
      2.6 * smooth((s - 5200) / 185) * smooth((6012 - s) / 205) -
      28 * smooth((s - 5978) / 920) -
      19 * smooth((s - 6920) / 770)
    );
  }
  point(s) {
    const u = clamp((s + 90) / this.step, 0, this.samples.length - 1.001),
      i = Math.floor(u),
      f = u - i,
      a = this.samples[i],
      b = this.samples[i + 1];
    return {
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      z: a.z + (b.z - a.z) * f,
    };
  }
  at(s, offset = 0) {
    const p=this.axisAt(s,offset);
    this.applyParallelGrade(p,s,offset);
    return p;
  }
  applyParallelGrade(p,s,offset) {
    if(this.id!=='yanan-central' || !offset)return;
    const [left,right]=this.roadEdges(s);
    if(offset>=left && offset<=right)return;
    const bank=this.parallelSection(s);
    if(bank?.level!=null && offset>=bank.left && offset<=bank.right){
      p.y=bank.level;p.grade=bank.grade;
    }
  }
  axisAt(s, offset = 0) {
    const p = this.point(s),
      a = this.point(s - 3.5),
      b = this.point(s + 3.5),
      len = Math.hypot(b.x - a.x, b.z - a.z) || 1,
      tx = (b.x - a.x) / len,
      tz = (b.z - a.z) / len;
    return {
      x: p.x - tz * offset,
      y: p.y,
      z: p.z + tx * offset,
      tx,
      tz,
      heading: Math.atan2(tx, -tz),
      grade: (b.y - a.y) / len,
    };
  }
  curve(s) {
    const a = this.at(s - 9),
      b = this.at(s + 9);
    return Math.atan2(b.tx * -a.tz + b.tz * a.tx, b.tx * a.tx + b.tz * a.tz) / 18;
  }
  cornerSpeed(s) {
    const u = clamp(s / this.paceStep, 0, this.cornerSpeeds.length - 1.001);
    const i = Math.floor(u);
    return (
      this.cornerSpeeds[i] + (this.cornerSpeeds[i + 1] - this.cornerSpeeds[i]) * (u - i)
    );
  }
  project(x, z, near) {
    // Only inspect the current stretch: the route crosses itself on the bridge.
    const index = Math.floor((near + 90) / this.step);
    let closest = Infinity,
      distance = near;
    for (
      let i = Math.max(0, index - 4);
      i <= Math.min(this.samples.length - 2, index + 4);
      i++
    ) {
      const a = this.samples[i],
        b = this.samples[i + 1];
      const dx = b.x - a.x,
        dz = b.z - a.z;
      const f = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const gap = (x - a.x - f * dx) ** 2 + (z - a.z - f * dz) ** 2;
      if (gap < closest) {
        closest = gap;
        distance = (i + f) * this.step - 90;
      }
    }
    const road = this.at(distance);
    road.d = distance;
    road.lane = (x - road.x) * -road.tz + (z - road.z) * road.tx;
    this.applyParallelGrade(road,distance,road.lane);
    return road;
  }
  name(s) {
    return this.stages[interval(this.stages, s)][1];
  }
}
function pathStr(points, close = false) {
  return (
    points
      .map(
        (p, i) => (i ? 'L' : 'M') + Math.round(p[0]) + ',' + Math.round(p[1]),
      )
      .join('') + (close ? 'Z' : '')
  );
}
export function mapSVG(course, city) {
  const [x, z, xx, zz] = course.bounds;
  const w = xx - x,
    h = zz - z;
  const begin = course.points[0],
    end = course.points.at(-1);
  let roads = ['', '', ''];
  city.roads.forEach(([c, pts]) => {
    roads[c] += pathStr(pts);
  });
  const dot = (p, color) =>
    '<circle cx="' +
    p[0] +
    '" cy="' +
    p[1] +
    '" r="52" fill="' +
    color +
    '" stroke="#15191d" stroke-width="14"/>';
  const label = (p, s, dx, dz) =>
    '<text x="' +
    (p[0] + dx) +
    '" y="' +
    (p[1] + dz) +
    '" font-size="157" font-weight="700" fill="#f2f2ea" stroke="#14191d" paint-order="stroke" stroke-width="26">' +
    s +
    '</text>';
  return (
    '<svg viewBox="' +
    [x, z, w, h].join(' ') +
    '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="从外滩沿中山南路经南浦大桥到陆家嘴的上海街道图"><path fill="#23363f" d="' +
    city.water.map((p) => pathStr(p, true)).join('') +
    '"/>' +
    roads
      .map(
        (s, i) =>
          '<path d="' +
          s +
          '" fill="none" stroke="' +
          ['#2a3035', '#363e44', '#465055'][i] +
          '" stroke-width="' +
          [6, 9, 12][i] +
          '"/>',
      )
      .join('') +
    '<path d="' +
    pathStr(course.points) +
    '" fill="none" stroke="#111918" stroke-width="48"/><path d="' +
    pathStr(course.points) +
    '" fill="none" stroke="#d9f94a" stroke-width="23" stroke-linejoin="round"/>' +
    dot(begin, '#dcff46') +
    dot(end, '#8bccff') +
    label(begin, '外滩', 100, 40) +
    label(end, '陆家嘴', 110, 50) +
    label(course.raw((course.towers[0]+course.towers[1])/2), '南浦大桥', -280, 195) +
    '<text x="' +
    (x + 230) +
    '" y="' +
    (z + h * 0.51) +
    '" fill="#929a9c" font-size="137" letter-spacing="18">黄浦区</text></svg>'
  );
}
