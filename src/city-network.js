import {avenueDrives} from './century-fork.js';
import {riverStops} from './pujiang-sites.js';
import {apronStops} from './airliner-stops.js';
import {junctionGradeTolerance,junctionMouths} from './junction-mouths.js';
import {nauticalParkEntrance} from './north-bund-park-site.js';
import {gardenPlace} from './yuyuan-site.js';
import {hotelPlace} from './peace-hotel-plan.js';
import {wukangPlaza} from './wukang-place.js';
import { registerConnectorPoint } from './road-registration.js';
import { onObservedJunction, onPavedReturn } from './district-junction-survey.js';
import { mapTileJSON, fetchRoadSurvey } from './map-tile-json.js';
import { atBundParking, bundParkingFloor, bundParkingRoomName, bundParkingPlace, resolveBundParking } from './bund-parking.js';
import { atGarageAccess, garageFloor, garageRoomName, gaoyangWaterfront, resolveGarage } from './garage-driving.js';
import { Course, getCatalog, getCourse, dividerOpen, rampGapAt, mapAsset } from './course.js';
import { landmarkCatalog } from './landmark-catalog.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const chunkLength = 240,
  cellSize = 480;
const cell = (x, z) => x + ',' + z;
const root = 'assets/city-world/';
// An arrival on the approach gives the driver a view of the crossing and
// lets the planner choose a legal direction of travel from that carriageway.
const junctionPlaces = [
  ...avenueDrives,
  {id:'yincheng-south',name:'银城中路地道 · 往花园石桥路',district:'浦东 · 陆家嘴',
    center:[410,-1677],arrival:{course:'yincheng-south',way:71316421,point:[410,-1677]}},
  {id:'yincheng-north',name:'银城中路地道 · 往陆家嘴环路',district:'浦东 · 陆家嘴',
    center:[340.37,-1218.64],arrival:{course:'yincheng-north',way:71316424,point:[340.37,-1218.64]}},
  {id:'renmin-puxi',name:'人民路隧道 · 陆家嘴往浦西',district:'浦东 · 陆家嘴',
    center:[846,-864],arrival:{course:'renmin-puxi',way:71316465,point:[846,-864]}},
  {id:'renmin-pudong',name:'人民路隧道 · 福建南路往陆家嘴',district:'黄浦 · 人民路',
    center:[-1499,-431],arrival:{course:'renmin-pudong',way:71310791,point:[-1499,-431]}},
  {id:'renmin-henan-in',name:'人民路隧道 · 河南南路进口',district:'黄浦 · 豫园',
    center:[-1204,-544],arrival:{course:'renmin-henan-in',way:71310758,point:[-1204,-544]}},
  {id:'renmin-henan-out',name:'人民路隧道 · 河南南路出口',district:'黄浦 · 豫园',
    center:[-1203,-575],arrival:{course:'renmin-henan-out',way:71310746,point:[-1203,-575]}},
  {id:'renmin-pucheng',name:'人民路隧道 · 浦城路出口',district:'浦东 · 陆家嘴',
    center:[862,-1024],arrival:{course:'renmin-pucheng',way:71316443,point:[862,-1024],y:-.62}},
  {id:'lujiazui-ring-south',name:'陆家嘴环路地道 · 东城路往浦城路',district:'浦东 · 陆家嘴',
    center:[679,-1637],arrival:{course:'lujiazui-ring-south',way:71316455,point:[679,-1637]}},
  {id:'lujiazui-ring-north',name:'陆家嘴环路地道 · 东泰路往东城路',district:'浦东 · 陆家嘴',
    center:[661,-985],arrival:{course:'lujiazui-ring-north',way:71316437,point:[661,-985]}},
  {id:'lujiazui-pucheng',name:'浦城路 · 陆家嘴环路地道出口',district:'浦东 · 陆家嘴',
    center:[855,-1004],arrival:{way:40784417,point:[855,-1004]}},
  {id:'lujiazui-dongtai',name:'陆家嘴环路 × 东泰路',district:'浦东 · 陆家嘴',
    center:[666,-998],arrival:{course:'bund-lujiazui',way:1126658993,point:[666,-998]}},
  {id:'xinjian-hongkou',name:'新建路隧道 · 陆家嘴往北外滩',district:'浦东 · 陆家嘴',
    center:[722,-1566],arrival:{course:'xinjian-hongkou',way:166332795,point:[722,-1566]}},
  {id:'xinjian-pudong',name:'新建路隧道 · 海伦路往陆家嘴',district:'虹口 · 北外滩',
    center:[-483,-3586],arrival:{course:'xinjian-pudong',way:145007020,point:[-483,-3586]}},
  {id:'xinjian-dongyuhang',name:'新建路隧道 · 东余杭路进口',district:'虹口 · 北外滩',
    center:[-251,-3240],arrival:{course:'xinjian-dongyuhang',way:145007019,point:[-251,-3240]}},
  hotelPlace,
  wukangPlaza,
  gardenPlace,
  ...riverStops,
  {id:'hongqiao-t1',name:'虹桥机场 · 1 号航站楼',district:'上海 · 虹桥机场',
    center:[-14608,3313],arrival:{way:10689587,point:[-14563.69,3422.69]}},
  {id:'hongqiao-t2',name:'虹桥机场 · 2 号航站楼出发层',district:'上海 · 虹桥机场',
    center:[-16448,3362],arrival:{way:183941702,point:[-16450.15,3614.84],y:10.48}},
  ...apronStops,

  {id:'stiei-library',name:'奉贤校区 · 图文信息中心',district:'奉贤区 · 奉城镇',
    center:[18529,33457],arrival:{way:538422201,point:[18485.98,33414.93]}},
  {id:'fengxian-hongmiao',name:'川南奉公路 × 瓦洪公路',district:'奉贤区 · 奉城镇',
    center:[18153.9,32634.6],arrival:{way:403126826,point:[18169.76,32655.09]}},
  {id:'nanpu-west-spiral',name:'南浦大桥 · 浦西螺旋引桥',center:[117,1775],
    arrival:{course:'bund-lujiazui',way:48686923,y:31,point:[35,1680]}},
  {id:'nanpu-main-span',name:'南浦大桥 · 黄浦江主跨',center:[468.35,2053.92],
    arrival:{course:'bund-lujiazui',way:742396768,y:50,point:[468.3,2062.5]}},
  {id:'shaanxi-xinzha',name:'陕西北路 × 新闸路',center:[-4616.6,-900.4],
    arrival:{way:83563432,point:[-4607,-878]}},
  {id:'ruihong-tianhong',name:'瑞虹路 × 天虹路',center:[-144.37,-4343.27],
    arrival:{way:24446738,point:[-158.4,-4320.2]}},
  {id:'dongsha-north',name:'东沙虹港路 · 北段',district:'虹口区',center:[-372.45,-5103.34],
    arrival:{way:39693799,point:[-372.45,-5103.34]}},
  {id:'dongsha-south',name:'东沙虹港路 · 南段',district:'虹口区',center:[-454.79,-4797.83],
    arrival:{way:39693799,point:[-454.79,-4797.83]}},
  {id:'lujiazui-baibu',name:'陆家嘴环路 × 百步街',center:[443.42,-2025.43],
    arrival:{way:40784602,point:[431.7,-2049.7]}},
  {id:'xujiahui-nandan',name:'徐家汇 · 漕溪北路 × 南丹东路',center:[-6028.09,3902.86],
    arrival:{way:1068916348,point:[-6016.13,3901.86]}},
  {id:'zhangjiang-jinke',name:'张江 · 金科路 × 祖冲之路',center:[9495.83,2177.38],
    arrival:{way:1338361251,point:[9507.59,2174.97]}},
  {id:'yanchao-west',name:'盐朝公路 · 跨线桥西侧',district:'浦东新区',center:[27079.7,14911.6],
    arrival:{way:226902657,point:[27051.22,14913.73]}},
  {id:'yanchao-east',name:'盐朝公路 · 跨线桥东侧',district:'浦东新区',center:[27379.2,14898.4],
    arrival:{way:226902656,point:[27434.64,14895.32]}},
  {id:'henan-lujiabang',name:'河南南路 × 陆家浜路',center:[-692.5,1257.05],
    arrival:{way:1091984824,point:[-692.0,1221.6]}},
  {id:'luban-liyuan-north',name:'鲁班路 · 丽园路口北侧',district:'黄浦区',center:[-2561.3,1920.6],
    arrival:{way:1068434228,point:[-2561.3,1920.6]}},
  {id:'luban-liyuan-south',name:'鲁班路 · 丽园路口南侧',district:'黄浦区',center:[-2529.75,2018.15],
    arrival:{way:1204845154,point:[-2529.75,2018.15]}},
  {id:'xizang-bridge-south',name:'西藏路桥 · 南岸北向引道',district:'黄浦区',center:[-2610.85,-1650.95],
    arrival:{way:39960670,point:[-2610.85,-1650.95]}},
  {id:'xizang-bridge-north',name:'西藏路桥 · 北岸西藏北路',district:'静安区',center:[-2741.18,-1938.92],
    arrival:{way:1064340569,point:[-2741.18,-1938.92]}},
].map(place=>({district:'实景路口',...place}));

// The student residence and showroom front the surface street below the Yan'an viaduct.
const staNorthGate={id:'sta-huashan-north',name:'上戏北门 · 尚熙大厦与兰博基尼展厅',district:'上海 · 静安区',
  center:[-5820.44,632.19],arrival:{way:39773349,point:[-5820.42,632.22]}};

export async function cityJSON(path) {
  const r = await fetch(mapAsset(root + path));
  if (!r.ok) throw Error('无法读取上海地图 ' + path);
  return mapTileJSON(r,path.endsWith('.gz'));
}

const tileCaches=new WeakMap();
export function loadCityTile(index,x,z) {
  const key=x+'_'+z,ext=index.tileEncoding==='gzip' ? '.json.gz' : '.json';
  if (!index.sparseTileGroups) return cityJSON('tiles/'+key+ext);
  let cache=tileCaches.get(index);
  if (!cache) {
    cache={groups:new Set(index.sparseTileGroups),requests:new Map()};
    tileCaches.set(index,cache);
  }
  const group=Math.floor(x/2)+'_'+Math.floor(z/2);
  if (!cache.groups.has(group)) return cityJSON('tiles/'+key+ext);
  let request=cache.requests.get(group);
  if (request) cache.requests.delete(group);
  else request=cityJSON('tiles/group-'+group+ext).catch(error=>{
    if (cache.requests.get(group)===request) cache.requests.delete(group);
    throw error;
  });
  cache.requests.set(group,request);
  if (cache.requests.size>12) cache.requests.delete(cache.requests.keys().next().value);
  return request.then(tiles=>{
    if (!tiles[key]) throw Error('上海街区数据缺少地图瓦片 '+key);
    return tiles[key];
  });
}

let shared;
export function getNetwork() {
  if (!shared) {
    const routes = getCatalog().then(async catalog => {
      const courses = await Promise.all(catalog.map(route => getCourse(route.id)));
      return {catalog, courses};
    });
    const packedStreets=globalThis.document?.querySelector?.('meta[name=street-network-encoding]')?.content==='gzip';
    shared = Promise.all([
      routes,
      fetchRoadSurvey(mapAsset(root+'network.json')),
      import('./local-street-network.js'),
      fetch(mapAsset('assets/local-streets/network.json'+(packedStreets ? '.gz' : ''))).then(r => {
        if (!r.ok) throw Error('上海支路地图未能载入');
        return mapTileJSON(r,packedStreets);
      }),
    ]).then(([{catalog,courses}, data, {LocalStreetNetwork}, streets]) => {
      const network = new CityNetwork(courses, catalog, data);
      network.local = new LocalStreetNetwork(streets, network);
      return network;
    }).catch(error => {
      shared = null;
      throw error;
    });
  }
  return Promise.all([shared, landmarkCatalog().catch(() => [])]).then(([network, landmarks]) => {
    network.addLandmarkPlaces([...landmarks, staNorthGate, gaoyangWaterfront, bundParkingPlace, nauticalParkEntrance, ...junctionPlaces]);
    return network;
  });
}

// Project only onto a reachable stretch. Parallel decks and the two ends of a
// hairpin may share X/Z without sharing a junction or even an elevation.
function closest(road, x, z, lo, hi, y) {
  lo = clamp(lo, 0, road.length);
  hi = clamp(hi, lo, road.length);
  let distance = lo,
    cost = Infinity;
  const start = Math.max(0, Math.floor((lo + 90) / road.step));
  const end = Math.min(
    road.samples.length - 2,
    Math.floor((hi + 90) / road.step),
  );
  for (let i = start; i <= end; i++) {
    const a = road.samples[i],
      b = road.samples[i + 1],
      station = i * road.step - 90;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const t = clamp(
      ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1),
      Math.max(0, (lo - station) / road.step),
      Math.min(1, (hi - station) / road.step),
    );
    const gap =
      (a.x + t * dx - x) ** 2 +
      (a.z + t * dz - z) ** 2 +
      (y == null ? 0 : (0.85 * (a.y + t * (b.y - a.y) - y)) ** 2);
    if (gap < cost) {
      distance = station + t * road.step;
      cost = gap;
    }
  }
  return { road, s: distance, cost };
}

function onCarriageway(road, s, lane) {
  const [left, right] = road.roadEdges(s);
  if (lane >= left && lane <= right) return true;
  const adjacent = road.parallelSection?.(s);
  return !!adjacent && lane >= adjacent.left && lane <= adjacent.right;
}

function lateralAt(p,x,z) {
  return ((z-p.z)*p.tx-(x-p.x)*p.tz)/(p.lateralScale ?? 1);
}

// Long oblique merges start well before the shared graph node. The extra
// search windows come from the same pavement overlap that cuts the guardrail.
function turnNodes(drive,s) {
  const near=drive.exitsAt(s,40);
  if (!drive.network.exitsAt || !drive.active.roadEdges) return near;
  const {extended}=junctionMouths(drive.network,drive.active);
  const far=extended.filter(n=>s>=n.first-4 && s<=n.last+4);
  return far.length ? near.concat(far) : near;
}

function trace(road, start, end, spacing = 28) {
  const steps = Math.max(1, Math.ceil(Math.abs(end - start) / spacing)),
    pts = [];
  for (let i = 0; i <= steps; i++) {
    const { x, z } = road.point(start + ((end - start) * i) / steps);
    pts.push([x, z]);
  }
  return pts;
}

function anchorRoad(roads, loc) {
  const id = loc.road ?? loc.route,
    road = roads.get(id);
  if (!road || !Number.isFinite(loc.s)) throw Error('无效的上海道路接点 ' + id);
  return { road: id, s: clamp(loc.s, 0, road.length) };
}

function alignConnector(course, from, to) {
  // Source stations reference raw OSM polylines. The tyre model follows their
  // smoothed centrelines. Ease only the endpoint difference onto the connector.
  const a = course.point(0),
    b = course.point(course.length);
  const blendLength = Math.min(36, course.length / 2);
  const span = course.data.bridgeSpan;
  const north = span && course.raw(span[0]), south = span && course.raw(span[1]);
  const smooth = (u) => { u=clamp(u,0,1); return u*u*(3-2*u); };
  for (let i = 0; i < course.samples.length; i++) {
    const s = i * course.step - 90,
      v = course.samples[i];
    const f = smooth(1 - Math.max(0, s) / blendLength);
    const g = smooth(1 - Math.max(0, course.length - s) / blendLength);
    v.x += (from.x - a.x) * f + (to.x - b.x) * g;
    v.z += (from.z - a.z) * f + (to.z - b.z) * g;
    registerConnectorPoint(course.id,s,v);
    v.y += (from.y - a.y) * f + (to.y - b.y) * g;
    if (span) {
      // An inflexible surveyed deck shares its axis with the two kerbs. Ease
      // the normal curve smoothing onto that tangent over the approach only.
      const t = (s-span[0])/(span[1]-span[0]);
      const before = s<span[0] ? smooth(1-(span[0]-s)/Math.min(19,span[0] || 19)) : 1;
      const after = s>span[1] && course.length-span[1]>.02
        ? smooth(1-(s-span[1])/Math.min(19,course.length-span[1])) : 1;
      const weight=before*after;
      v.x += weight*(north[0]+t*(south[0]-north[0])-v.x);
      v.z += weight*(north[1]+t*(south[1]-north[1])-v.z);
    }
  }
}

export class CityNetwork {
  constructor(courses, catalog, data) {
    this.catalog = catalog;
    this.roads = new Map(courses.map((c) => [c.id, c]));
    this.names = new Map(catalog.map((r) => [r.id, r.name]));
    this.stops = new Map();
    this.nodes = [];
    this.grid = new Map();
    this.places = [];
    this.streetLinkedRoads = new Set();
    const joins = [];
    for (const link of data.links) {
      // An approach can end at an existing surface-street junction. Its OSM
      // node is registered by LocalStreetNetwork once both graphs are loaded.
      const mainAnchor = loc => loc.streetNode && !loc.route ? null : anchorRoad(this.roads, loc);
      const from = mainAnchor(link.from), to = mainAnchor(link.to);
      const location = (anchor, index) => {
        if (anchor) return this.roads.get(anchor.road).point(anchor.s);
        const [x,z] = link.points.at(index);
        return {x, z, y:link.heights.at(index)[1]};
      };
      const a = location(from, 0), b = location(to, -1);
      if (
        link.points.length < 2 ||
        (link.points.length === 2 && Math.hypot(a.x - b.x, a.z - b.z) < 1)
      ) {
        if (from && to) joins.push([from, to]);
        continue;
      }
      const c = new Course({
        ...link,
        stages: link.stages?.length ? link.stages : [[0, link.name]],
      });
      alignConnector(c, a, b);
      this.roads.set(c.id, c);
      this.names.set(c.id, link.name);
      if (from) joins.push([from, {road:c.id, s:0}]);
      if (to) joins.push([to, {road:c.id, s:c.length}]);
      // A slip road may have two main-network endpoints but still rely on
      // street ports for onward travel (e.g. Ring exit into Xinjian).
      if (!from || !to || this.streetLinkedRoads.has(from.road) || this.streetLinkedRoads.has(to.road))
        this.streetLinkedRoads.add(c.id);
    }
    for (const j of data.junctions ?? [])
      joins.push(j.map((a) => anchorRoad(this.roads, a)));
    for (const road of this.roads.values()) {
      this.stops.set(road.id, []);
      this.node(road.id, 0);
      this.node(road.id, road.length);
      if (road.closed)
        joins.push([
          { road: road.id, s: 0 },
          { road: road.id, s: road.length },
        ]);
      for (let start = 0; start < road.length; start += chunkLength) {
        const end = Math.min(road.length, start + chunkLength);
        const points = trace(road, start, end, 20),
          xs = points.map((p) => p[0]),
          zs = points.map((p) => p[1]);
        const bounds = [
          Math.min(...xs) - 12,
          Math.min(...zs) - 12,
          Math.max(...xs) + 12,
          Math.max(...zs) + 12,
        ];
        const chunk = { road, start, end, points, bounds };
        for (
          let x = Math.floor(bounds[0] / cellSize);
          x <= Math.floor(bounds[2] / cellSize);
          x++
        )
          for (
            let z = Math.floor(bounds[1] / cellSize);
            z <= Math.floor(bounds[3] / cellSize);
            z++
          ) {
            const key = cell(x, z);
            if (!this.grid.has(key)) this.grid.set(key, []);
            this.grid.get(key).push(chunk);
          }
      }
    }
    for (const endpoints of joins) {
      const stops = endpoints.map((a) => this.node(a.road, a.s));
      for (let i = 1; i < stops.length; i++)
        this.connect(stops[0], stops[i], 0);
    }
    for (const stops of this.stops.values()) {
      stops.sort((a, b) => a.s - b.s);
      for (let i = 1; i < stops.length; i++)
        this.connect(stops[i - 1], stops[i], stops[i].s - stops[i - 1].s);
    }
    // A multi-arm junction is a single physically reachable area, including
    // zero-length joins and the start/finish seam of a closed circuit.
    for (const n of this.nodes) {
      const group = new Set([n]);
      for (const member of group)
        for (const e of member.edges) if (e.length === 0) group.add(e.node);
      n.exits = [...group].filter((v) => v !== n);
    }
    for (const info of catalog) {
      const c = this.roads.get(info.id);
      this.places.push({
        id: info.id + '/start',
        road: info.id,
        s: 0,
        name: info.start,
      });
      if (!info.closed)
        this.places.push({
          id: info.id + '/end',
          road: info.id,
          s: c.length,
          name: info.end,
        });
    }
  }
  addLandmarkPlaces(landmarks) {
    for (const {id, name, arrival, center, district} of landmarks) {
      if (!arrival || this.places.some(place => place.id === id)) continue;
      const [x,z] = arrival.point;
      let hit;
      if (arrival.course) {
        const road = this.roads.get(arrival.course);
        if (!(road?.data.sourceWayIds ?? road?.data.osmWays)?.includes(arrival.way)) continue;
        for (const chunk of this.nearby(x, z, 20)) {
          if (chunk.road !== road) continue;
          const candidate = closest(road, x, z, chunk.start, chunk.end, arrival.y ?? 0);
          if (candidate.cost <= 18 ** 2 && (!hit || candidate.cost < hit.cost)) hit = candidate;
        }
      } else {
        const candidate = this.local.nearest(x, z, {radius:18, y:arrival.y ?? 0});
        if (arrival.access!=null ? candidate?.road.data.access===arrival.access :
            candidate?.road.data.osmWays?.includes(arrival.way)) hit = candidate;
      }
      if (hit)
        this.places.push({id, name, road:hit.road.id, s:hit.s, plot:center, district:district ?? '浦东滨江建筑'});
    }
  }
  node(road, s) {
    const stops = this.stops.get(road);
    let n = stops.find((v) => Math.abs(v.s - s) < 0.8);
    if (!n) {
      n = { road, s, edges: [] };
      stops.push(n);
      this.nodes.push(n);
    }
    return n;
  }
  connect(a, b, length) {
    if (a === b) return;
    a.edges.push({ node: b, length });
    b.edges.push({ node: a, length });
  }
  nearby(x, z, radius) {
    const found = new Set();
    for (
      let i = Math.floor((x - radius) / cellSize);
      i <= Math.floor((x + radius) / cellSize);
      i++
    )
      for (
        let j = Math.floor((z - radius) / cellSize);
        j <= Math.floor((z + radius) / cellSize);
        j++
      )
        for (const c of this.grid.get(cell(i, j)) ?? []) {
          const b = c.bounds;
          if (
            b[0] <= x + radius &&
            b[2] >= x - radius &&
            b[1] <= z + radius &&
            b[3] >= z - radius
          )
            found.add(c);
        }
    return found;
  }
  anchors(loc) {
    const stops = this.stops.get(loc.road);
    const after = stops.findIndex((n) => n.s >= loc.s);
    if (after < 0) return [stops.at(-1)];
    if (after === 0 || Math.abs(stops[after].s - loc.s) < 0.01)
      return [stops[after]];
    return [stops[after - 1], stops[after]];
  }
  road(id) {
    return this.roads.get(id) ?? this.local?.road(id);
  }
  exitsAt(road,s,reach) {
    const main = this.stops.get(road)?.filter(n => n.exits.length && Math.abs(n.s-s)<=reach) ?? [];
    const local = this.local?.exitsAt(road,s,reach) ?? [];
    return local.length ? main.concat(local) : main;
  }
  path(from, to) {
    if (this.local && (this.streetLinkedRoads.size || !this.roads.has(from.road) || !this.roads.has(to.road)))
      return this.local.path(from,to);
    return this.mainPath(from,to);
  }
  canNavigate(road, from, to) {
    return to >= from - .0001 || !this.roads.get(road)?.data.navigationOneway;
  }
  mainPath(from, to) {
    // Temporary endpoints can be anywhere on a road; split those particular
    // edges for this search without mutating the shared graph.
    const source = { ...from },
      goal = { ...to },
      starts = this.anchors(source),
      ends = this.anchors(goal);
    const dist = new Map([[source, 0]]),
      prev = new Map(),
      todo = new Set([source]);
    while (todo.size) {
      let u;
      for (const v of todo) if (!u || dist.get(v) < dist.get(u)) u = v;
      todo.delete(u);
      if (u === goal) break;
      const edges =
        u === source
          ? starts.filter(node => this.canNavigate(source.road,source.s,node.s)).map((node) => ({
              node,
              length: Math.abs(source.s - node.s),
            }))
          : u.edges.filter(e => !e.length || this.canNavigate(u.road,u.s,e.node.s));
      const candidates = [...edges];
      if ((ends.includes(u) || (u === source && from.road === to.road)) && this.canNavigate(to.road,u.s,goal.s))
        candidates.push({ node: goal, length: Math.abs(u.s - goal.s) });
      for (const { node, length } of candidates) {
        const cost = dist.get(u) + length;
        if (cost >= (dist.get(node) ?? Infinity)) continue;
        dist.set(node, cost);
        prev.set(node, u);
        todo.add(node);
      }
    }
    if (!dist.has(goal)) throw Error('两地间缺少可行驶的连接道路');
    const chain = [];
    for (let n = goal; n; n = prev.get(n)) chain.push(n);
    chain.reverse();
    const legs = [];
    for (let i = 1; i < chain.length; i++) {
      const a = chain[i - 1],
        b = chain[i];
      if (
        a.road !== b.road ||
        a.edges?.some((e) => e.node === b && e.length === 0) ||
        Math.abs(a.s - b.s) < 0.01
      )
        continue;
      const last = legs.at(-1);
      if (
        last?.road === a.road &&
        Math.abs(last.to - a.s) < 0.01 &&
        (last.to - last.from) * (b.s - a.s) > 0
      )
        last.to = b.s;
      else legs.push({ road: a.road, from: a.s, to: b.s });
    }
    return { length: dist.get(goal), legs };
  }
  line(leg, spacing) {
    return trace(this.road(leg.road), leg.from, leg.to, spacing);
  }
}

export class CityDriveCourse {
  constructor(network, start, destination) {
    this.id = 'shanghai-city';
    this.network = network;
    this.active = network.road(start.road);
    this.spawn = start;
    this.length = Infinity;
    this.pavementStart = -Infinity;
    this.destination = destination;
    this.location = { road: start.road, s: start.s };
    this.eventStation = start.s;
    if (destination) this.setDestination(destination);
  }
  followRace(road, boundaries) {
    this.eventRoad = road;
    this.eventBoundaries = boundaries;
  }
  get outsideEvent() {
    return !!this.eventRoad && (this.active !== this.eventRoad || !!this.awayFromRoad);
  }
  departure() {
    const first = this.plan?.legs[0];
    if (!first || Number.isFinite(this.spawn.x) || Number.isFinite(this.spawn.heading)) return this.spawn;
    // At an intersection the first leg may use a different axis than the itinerary marker.
    this.active = this.network.road(first.road);
    this.location = { road: first.road, s: first.from };
    const reverse = first.to < first.from;
    return { ...this.location, lane: this.active.trafficLane?.(first.from, reverse) ?? 0,
      heading: this.active.at(first.from).heading + (reverse ? Math.PI : 0) };
  }
  setDestination(destination) {
    const plan = this.network.path(this.location, destination);
    this.destination = destination;
    this.customDestination = !!this.eventRoad;
    this.plan = plan;
    this.startDistance = this.plan.length;
    this.planAt = { ...this.location };
  }
  reroute() {
    try {
      this.plan = this.network.path(this.location,this.destination);
    } catch {
      // A driver can face the wrong way in a one-way cul-de-sac. Keep the
      // selected destination and try again as soon as the vehicle moves on.
      this.plan = {length:Infinity,legs:[]};
    }
    this.planAt = {...this.location};
  }
  at(s, offset = 0) {
    return this.active.at(s, offset);
  }
  section(s) {
    return this.active.section(s);
  }
  carriageway(s) {
    return this.active.carriageway?.(s);
  }
  roadEdges(s) {
    return this.active.roadEdges(s);
  }
  inUnderpass(s) {
    return this.active.inUnderpass?.(s);
  }
  cornerSpeed(s) {
    return this.active.cornerSpeed(s);
  }
  name(s) {
    return this.roomName || this.active.name(s) || this.network.names.get(this.active.id);
  }
  exitsAt(s, reach = 40) {
    return this.network.exitsAt(this.active.id,s,reach);
  }
  closest(road,x,z,lo,hi,y) {
    if (!this.network.roads.has(road.id)) return this.network.local.closest(road.id,x,z,lo,hi,y);
    const hit = closest(road,x,z,lo,hi,y);
    // At a divided ramp the return lane can be a full carriageway away from
    // the control axis. Compare the actual motor lanes where the surface-road
    // mouths meet the ramp; the frontage and both lower quays remain separate.
    const bank = road.parallelSection?.(hit.s);
    if (bank?.surveyed) {
      const p=road.at(hit.s), u=(z-p.z)*p.tx-(x-p.x)*p.tz;
      const along=(x-p.x)*p.tx+(z-p.z)*p.tz;
      // Compare the surveyed lanes at their world position, including the
      // fourth lane, when choosing which road owns the moving vehicle.
      const gap=Math.max(0,bank.left-u,u-bank.right);
      hit.cost=Math.min(hit.cost,gap*gap+along*along+(y==null?0:((p.y-y)*.85)**2));
    }
    if (road.data.laneAccess?.some(g => Math.abs(g.s-hit.s)<45)) {
      const p=road.at(hit.s), cross=road.carriageway(hit.s);
      const along=(x-p.x)*p.tx+(z-p.z)*p.tz, side=(z-p.z)*p.tx-(x-p.x)*p.tz;
      const common=along*along+(y==null?0:((p.y-y)*.85)**2);
      for (const reverse of [false,true]) {
        const count=reverse?cross.opposing:cross.forward;
        for (let i=0;i<count;i++) {
          const lane=road.trafficLane(hit.s,reverse,i);
          hit.cost=Math.min(hit.cost,common+(side-lane)**2);
        }
      }
    }
    return hit;
  }
  track(road, s, x, z, inAir = false) {
    const p = road.at(s);
    p.d = s;
    p.lane = lateralAt(p,x,z);
    if (!inAir) road.fitContact?.(p,x,z);
    const inWorkshop = !inAir && atGarageAccess(x,z,road);
    const onBundDrive = !inAir && atBundParking(x,z,road);
    this.parkingArea = inWorkshop || onBundDrive;
    this.roomName = inWorkshop ? garageRoomName(x,z) : onBundDrive ? bundParkingRoomName(x,z) : '';
    if (this.parkingArea) {
      p.y = inWorkshop ? garageFloor(x,z,p.y) : bundParkingFloor(x,z,p.y);
      p.grade = 0;
    }
    const wasOutside = this.outsideEvent;
    const next={road:road.id,s:clamp(s,0,road.length)};
    const viaState=!inAir && this.network.local?.trackTurn?.(this.location,next,x,z);
    if (viaState) next.viaState=viaState;
    if (road.local && !inAir && this.location.road===road.id) {
      next.approached=this.location.approached || Math.abs(this.location.s-next.s)>.03;
    }
    if (this.active !== road || inAir) this.pendingTurn = null;
    this.active=road;
    this.lastX = x;
    this.lastZ = z;
    this.location=next;
    const [left,right] = road.roadEdges(s), other = road.parallelSection?.(s);
    let lateral = Math.max(0,left-p.lane,p.lane-right);
    if (other) lateral = Math.min(lateral,Math.max(0,other.left-p.lane,p.lane-other.right));
    const along = (x-p.x)*p.tx + (z-p.z)*p.tz;
    const beyondEnd = s <= 0 ? Math.max(0,-along-s) : Math.max(0,along+s-road.length);
    this.roadGap = Math.hypot(lateral,beyondEnd);
    this.awayFromRoad = this.roadGap > (inAir ? 28 : 12);
    if (this.eventRoad) {
      if (this.outsideEvent && !wasOutside) {
        this.rejoin = {road:this.eventRoad.id, s:this.eventStation, name:'比赛路线'};
        if (!this.customDestination) {
          this.destination = this.rejoin;
          this.reroute();
          this.startDistance = this.plan.length;
        }
      } else if (!this.outsideEvent) {
        this.eventStation = this.location.s;
        if (wasOutside && !this.customDestination) this.plan = this.destination = null;
      }
    }
    return p;
  }
  projectAir(x, z, near) {
    // At suit cruise speed a single physics tick can clear the gate and land
    // over the next OSM way. Register this crossing before changing streets.
    const road=this.active;
    if(road===this.eventRoad && !this.awayFromRoad && near<road.length && near>=road.length-32){
      const gate=road.at(road.length),dx=x-gate.x,dz=z-gate.z;
      const along=dx*gate.tx+dz*gate.tz,lateral=dz*gate.tx-dx*gate.tz;
      const [left,right]=road.raceLimits?.(road.length) ?? road.roadEdges(road.length);
      if(along>=0 && along<=16 && lateral>=left && lateral<=right)
        return this.track(road,road.length+along,x,z,true);
    }
    let best = this.closest(this.active,x,z,near-32,near+32);
    // A vertical takeoff at a junction stays over the same carriageway.
    // Its off-centre lane can be closer to the axis of the crossing street.
    const p = this.active.at(best.s);
    const along = (x-p.x)*p.tx + (z-p.z)*p.tz;
    const side = lateralAt(p,x,z);
    const [left,right] = this.active.roadEdges(best.s);
    const other=this.active.parallelSection?.(best.s);
    if (Math.abs(along)<1.2 && (side>=left && side<=right || other && side>=other.left && side<=other.right))
      return this.track(this.active,best.s,x,z,true);
    for (const c of this.network.nearby(x,z,75)) {
      const hit = closest(c.road,x,z,c.start,c.end);
      if (hit.cost + 1 < best.cost) best = hit;
    }
    const street = this.network.local?.nearest(x,z,{radius:40});
    if (street && street.cost + 4 < best.cost) best = street;
    return this.track(best.road,best.s,x,z,true);
  }
  continuation(x,z,at,side,dx,dz,travel,station) {
    // A through lane often crosses the centreline of a side street before it
    // crosses the next through centreline. Compare travel and lateral position
    // on the connected pavement when the previous road's end plane is behind us.
    const incoming=Math.sign(dx*at.tx+dz*at.tz);
    const reach=Math.hypot(x-at.x,z-at.z)+2;
    const seen=new Set([this.active.id]);
    let best=null,score=Infinity;
    const visit=(nodes,remaining)=>{
      for(const node of nodes) for(const entry of node.exits){
        const road=this.network.road(entry.road);
        if(seen.has(road.id)) continue;
        const hit=this.closest(road,x,z,entry.s-reach,entry.s+reach,at.y);
        if(!hit) continue;
        const p=road.at(hit.s), ox=x-p.x, oz=z-p.z;
        const lane=lateralAt(p,x,z), along=ox*p.tx+oz*p.tz;
        const speed=dx*p.tx+dz*p.tz,dir=Math.sign(speed),align=Math.abs(speed)/travel;
        if(align<.65 || Math.abs(p.y-at.y)>1.35 || (hit.s-entry.s)*dir<-.35 ||
            !onCarriageway(road,hit.s,lane)) continue;
        if(Math.abs(along)<=.35){
          const offset=lane*dir-side*incoming;
          const cost=16*(1-align*align)+.15*offset*offset+along*along+(p.y-at.y)**2;
          if(cost<score){score=cost;best=hit;}
        } else {
          // A single tyre step can span several short, connected OSM ways.
          // Follow only the intervening strip the car actually crossed.
          const end=dir>0 ? road.length : 0, span=(end-entry.s)*dir;
          if(along*dir>.35 && Math.abs(hit.s-end)<.005 && span>.01 && span<=remaining){
            seen.add(road.id);
            visit(this.network.exitsAt(road.id,end,.25),remaining-span);
            seen.delete(road.id);
          }
        }
      }
    };
    visit(this.exitsAt(station,.25),Math.min(travel+.35,14));
    return best;
  }
  project(x, z, near) {
    const y = this.active.point(near).y;
    const home = this.eventRoad && this.active === this.eventRoad;
    let native;
    if (home) {
      // The racing line extends through both timing gates. Keep its signed station
      // across a circuit seam and across the width of a junction until the car leaves it.
      native = this.active.project(x,z,near);
      const [l,r] = this.active.roadEdges(native.d);
      // A single tyre step can clear the gate's entire tolerance before the
      // adjoining street is projected. Give the crossing step to the race.
      const crossedFinish = near < this.active.length && native.d >= this.active.length;
      if (native.d >= -0.5 && (native.d <= this.active.length + 0.5 || crossedFinish)
          && native.lane >= l && native.lane <= r)
        return this.track(this.active,native.d,x,z);
    }
    let best = this.closest(this.active, x, z, near - 17, near + 17, y);
    if (atGarageAccess(x,z,this.active) || atBundParking(x,z,this.active)) return this.track(this.active,best.s,x,z);
    // A crossing street often has its centreline under an outer traffic lane.
    // A tyre moving along that lane still belongs to its deck. At a shallow
    // fork, compare travel direction as well as distance to each road axis.
    const current = best;
    const deck = this.active.at(current.s);
    const side = lateralAt(deck,x,z);
    const along = (x - deck.x) * deck.tx + (z - deck.z) * deck.tz;
    const insideSpan = current.s > Math.max(0, near - 17) && current.s < Math.min(this.active.length, near + 17);
    const onCurrent = (insideSpan || Math.abs(along) < .35) && onCarriageway(this.active, current.s, side);
    const dx = x - (this.lastX ?? x), dz = z - (this.lastZ ?? z);
    const travel = Math.hypot(dx, dz);
    const crossing = Math.abs(dx * deck.tz - dz * deck.tx);
    if(travel>1e-5 && ((current.s<.005 && along<-.025) ||
        (current.s>this.active.length-.005 && along>.025))){
      const next=this.continuation(x,z,deck,side,dx,dz,travel,current.s);
      if(next) return this.track(next.road,next.s,x,z);
    }
    if (onCurrent && crossing <= .025 * travel) {
      if (travel > 0) this.pendingTurn = null;
      return this.track(this.active, current.s, x, z);
    }
    if (this.awayFromRoad) {
      // Reacquire pavement under the wheels after an open street end. A road
      // merely crossing overhead (or on a lower deck) cannot take the car.
      const consider = hit => {
        if (!hit || hit.cost + 1 >= best.cost) return;
        const p = hit.road.at(hit.s), [l,r] = hit.road.roadEdges(hit.s);
        const lane = lateralAt(p,x,z);
        const along = (x-p.x)*p.tx + (z-p.z)*p.tz;
        if (Math.abs(p.y-y)<1.4 && Math.abs(along)<2 && lane>=l && lane<=r) best=hit;
      };
      for (const c of this.network.nearby(x,z,28))
        consider(this.closest(c.road,x,z,c.start,c.end,y));
      consider(this.network.local?.nearest(x,z,{y,radius:24}));
    }
    let sharpExit = false;
    for (const node of turnNodes(this,near))
      for (const n of node.exits) {
        if (home && n.road === this.active.id) continue;
        const candidate = this.closest(
          this.network.road(n.road),
          x,
          z,
          (n.from ?? n.s) - 45,
          (n.to ?? n.s) + 45,
          y,
        );
        if (!candidate || candidate.cost + .16 >= best.cost ||
            Math.abs(candidate.road.point(candidate.s).y-deck.y)>junctionGradeTolerance) continue;
        let sharpTurn = false;
        if (onCurrent) {
          const next = candidate.road.at(candidate.s);
          const nextSide = lateralAt(next,x,z);
          // The far carriageway of a divided road can be closer to another
          // street's centreline while still many metres outside its kerbs.
          if (!onCarriageway(candidate.road, candidate.s, nextSide)) continue;
          // At a terminating street a tight turn crosses the outgoing axis
          // before the wheels align. Keep the centre of that junction open.
          const forward = dx * deck.tx + dz * deck.tz;
          const enteringTerminal = node.s < .1 && forward < 0 || node.s > this.active.length - .1 && forward > 0;
          const exitTravel = Math.abs(dx * next.tx + dz * next.tz);
          const atMouth = enteringTerminal && exitTravel > .45 * travel && crossing > .18 * travel &&
            Math.hypot(current.s - node.s, side) < 3.5;
          const through = atMouth && node.exits.some(entry=>{
            if (entry.road===this.active.id) return false;
            const other=this.network.road(entry.road), tangent=other.at(entry.s);
            const ahead=(deck.tx*tangent.tx+deck.tz*tangent.tz)*Math.sign(forward);
            return ahead>.9 && entry.s<other.length-.02 || ahead<-.9 && entry.s>.02;
          });
          if (!atMouth || through) {
            const nextCrossing = Math.abs(dx * next.tz - dz * next.tx);
            sharpTurn = Math.abs(deck.tx * next.tz - deck.tz * next.tx) > .34;
            if ((sharpTurn && nextCrossing > .18 * travel) || nextCrossing + .012 * travel >= crossing) continue;
          }
        }
        sharpExit = sharpTurn;
        best = candidate;
      }
    // A lateral track correction can point into an exit for one tick. Wait
    // for actual travel into the mouth while both surfaces are still underfoot.
    if (sharpExit && best.road !== this.active) {
      if (this.pendingTurn?.road !== best.road) this.pendingTurn = {road:best.road, x, z};
      if (Math.hypot(x - this.pendingTurn.x, z - this.pendingTurn.z) < 1.2) {
        return this.track(this.active, current.s, x, z);
      }
    }
    this.pendingTurn = null;
    if (home && best.road === this.active) best.s = native.d;
    return this.track(best.road,best.s,x,z);
  }
  resolve(r, previous, onContact) {
    const garageImpact = resolveGarage(this,r,previous,onContact);
    if (garageImpact !== null) return garageImpact;
    const bundImpact = resolveBundParking(this,r,previous,onContact);
    if (bundImpact !== null) return bundImpact;
    const p = r.road, s = r.d, road = this.active;
    let edges = road.raceLimits?.(s) ?? road.roadEdges(s);
    // Keep the race's surveyed kerbs everywhere except the actual mouth of
    // a connected street. The blind side of a T-junction retains its kerb.
    const paired = road.parallelSection?.(s);
    const previousLane = previous ? lateralAt(p,previous.x,previous.z) : r.lane;
    const enteringRiverRoad = paired?.surveyed && r.lane>=paired.left && r.lane<=paired.right &&
      (paired.open || r.oppositeRoad===undefined || previousLane<=(paired.right+edges[0])*.5);
    const onRiverRoad = paired?.surveyed && (r.oppositeRoad===road || enteringRiverRoad);
    const eventEdge=road===this.eventRoad && !onRiverRoad;
    if (paired && !eventEdge) {
      const opposite = [paired.left, paired.right];
      const onLeft = paired.left < edges[0];
      const divider = onLeft ? (paired.right + edges[0]) / 2 : (edges[1] + paired.left) / 2;
      if (paired.open || (dividerOpen(road.data, s) && !rampGapAt(road.data, s))) {
        // Carry the selected carriageway through the far end of an at-grade median break.
        r.oppositeRoad = (onLeft ? r.lane < divider : r.lane > divider) ? road : null;
        edges = [Math.min(edges[0], paired.left), Math.max(edges[1], paired.right)];
      } else {
        if (enteringRiverRoad || (r.oppositeRoad === undefined && r.lane >= paired.left && r.lane <= paired.right))
          r.oppositeRoad = road; // Resuming a saved city drive on the return carriageway.
        if (r.oppositeRoad === road) edges = opposite;
      }
    } else if (!eventEdge) {
      r.oppositeRoad = null;
    }
    const barrier=!eventEdge && road.medianBarrier?.(s);
    const innerEdge=barrier && (previousLane<(barrier[0]+barrier[1])/2 ? barrier[0] : barrier[1]);
    if (barrier) edges=innerEdge===barrier[0] ? [edges[0],innerEdge] : [innerEdge,edges[1]];
    const slip = r.heading - p.heading,
      dx = Math.sin(r.heading + r.rearSlip),
      dz = -Math.cos(r.heading + r.rearSlip);
    const body =
      (Math.abs(Math.cos(slip)) * r.car.width +
        Math.abs(Math.sin(slip)) * r.car.length) /
      (2*(p.lateralScale ?? 1));
    let lane = clamp(
      r.lane,
      Math.min((edges[0] + edges[1]) / 2, edges[0] + body),
      Math.max((edges[0] + edges[1]) / 2, edges[1] - body),
    );
    const along = (r.x - p.x) * p.tx + (r.z - p.z) * p.tz;
    const pastEnd =
      (s < 0.02 && along < 0) || (s > this.active.length - 0.02 && along > 0);
    if (lane===r.lane && !pastEnd)
      return eventEdge ? (this.inOpening(r,edges) ? 0 : this.eventBoundaries.resolve(r,previous,onContact)) : 0;
    const hitMedian=barrier && (innerEdge===barrier[0] ? r.lane>lane : r.lane<lane);
    const junctions=turnNodes(this,s);
    if (!hitMedian && ((!eventEdge && !barrier && !pastEnd && road.fitsPavedBend?.(s,r)) ||
        this.inOpening(r,edges,0,junctions))) return 0;
    // Near the tip of a merge the outside corner can touch the branch's
    // parapet while the inner half of the car is still on the main deck.
    // Fit the body to the union instead of pushing it an entire shoulder back.
    const side=Number(r.lane>lane);
    const sharedEdge=lane!==r.lane && !pastEnd && !hitMedian && junctions.length &&
      junctionMouths(this.network,road).intervals[side].some(([a,b])=>a<=s && s<=b);
    if (sharedEdge) {
      let outside=0,inside=lane-r.lane;
      for (let i=0;i<11 && Math.abs(inside-outside)>.001;i++) {
        const offset=(outside+inside)/2;
        if (this.inOpening(r,edges,offset,junctions)) inside=offset;
        else outside=offset;
      }
      lane=r.lane+inside;
    } else if (eventEdge) return this.eventBoundaries.resolve(r,previous,onContact);
    let impact = 0;
    if (lane !== r.lane) {
      const diff = (r.lane - lane)*(p.lateralScale ?? 1);
      onContact?.(-p.tz*Math.sign(diff),p.tx*Math.sign(diff));
      r.x += p.tz * diff;
      r.z -= p.tx * diff;
      impact = Math.max(
        0,
        Math.sign(diff * r.speed) * (-dx * p.tz + dz * p.tx),
      );
    }
    if (pastEnd) {
      onContact?.(p.tx*Math.sign(along),p.tz*Math.sign(along));
      r.x -= p.tx * along;
      r.z -= p.tz * along;
      impact = Math.max(
        impact,
        Math.sign(along * r.speed) * (dx * p.tx + dz * p.tz),
      );
    }
    // The boundary correction is perpendicular to this carriageway (or
    // along its end cap). It is not a steering input toward a crossing road.
    r.road = this.track(road,s,r.x,r.z);
    r.d = r.road.d;
    r.lane = r.road.lane;
    return Math.min(1, impact);
  }
  inOpening(r,edges,offset=0,junctions=turnNodes(this,r.d)) {
    if(!junctions.length)return false;
    const at=r.road,ground=Math.abs(at.y)<.7;
    const shift=offset*(at.lateralScale ?? 1);
    // Test only the part of the car leaving its current strip. A connected
    // road may be asymmetric, or end at this T rather than continue through it.
    const beyond=[];
    const sin=Math.sin(r.heading),cos=Math.cos(r.heading);
    for(const u of [-r.car.width/2,r.car.width/2])for(const v of [-r.car.length/2,r.car.length/2]){
      const x=r.x-shift*at.tz+cos*u+sin*v, z=r.z+shift*at.tx+sin*u-cos*v;
      const lane=lateralAt(at,x,z);
      const ahead=(x-at.x)*at.tx+(z-at.z)*at.tz+r.d;
      if(lane<edges[0] || lane>edges[1] || ahead<0 || ahead>this.active.length)beyond.push({x,z});
    }
    if(!beyond.length)return offset!==0;
    const onConnector=({x,z})=>{
      if(ground && (onObservedJunction(x,z) || onPavedReturn(x,z)))return true;
      for(const node of junctions)for(const n of node.exits){
        if(n.road===this.active.id)continue;
        const next=this.network.road(n.road), [l,right]=next.roadEdges(n.s);
        const reach=Math.max(10,-edges[0],edges[1],-l,right)+8;
        const hit=this.closest(next,x,z,(n.from ?? n.s)-reach,(n.to ?? n.s)+reach,at.y);
        if(!hit)continue;
        const bed=next.at(hit.s);
        if(Math.abs(bed.y-at.y)>junctionGradeTolerance)continue;
        const lane=lateralAt(bed,x,z);
        const along=(x-bed.x)*bed.tx+(z-bed.z)*bed.tz;
        if(Math.abs(along)>.35)continue;
        if(onCarriageway(next,hit.s,lane))return true;
      }
      return false;
    };
    return beyond.every(onConnector);
  }
  navigation() {
    if (!this.destination) return null;
    const here = this.location;
    const [previous, following] = this.plan.legs;
    if (here.road !== this.planAt.road && following?.road === here.road &&
        previous.road === this.planAt.road && Math.abs(previous.to-this.planAt.s)<50 &&
        Math.abs(here.s-following.from)<50) {
      this.plan.length -= Math.abs(previous.to-previous.from);
      this.plan.legs.shift();
    }
    if (
      this.planAt.road !== here.road ||
      Math.abs(here.s - this.planAt.s) > 16 ||
      (here.s !== this.planAt.s && this.plan.legs[0]?.road === here.road &&
        (here.s - this.plan.legs[0].to) * Math.sign(this.plan.legs[0].to - this.plan.legs[0].from) >= 0)
    ) {
      const leg = this.plan.legs[0];
      const direction = leg && Math.sign(leg.to-leg.from);
      const progress = leg && (here.s - leg.from) * direction;
      // A detour along an uninterrupted edge changes only its remaining
      // length. Reconsider the route when a junction offers another choice.
      const sameLeg = leg?.road === here.road && (leg.to - here.s) * direction > 0;
      const crossedExit = sameLeg && progress < 0 && this.network.exitsAt(
        here.road, (leg.from + here.s) / 2, Math.abs(progress) / 2 + .01,
      ).length > 0;
      if (sameLeg && !crossedExit && (progress >= 0 || this.planAt.road === here.road)) {
        this.plan.length -= progress;
        leg.from = here.s;
        this.planAt = {...here};
      } else this.reroute();
    }
    const first = this.plan.legs[0],
      next = this.plan.legs[1];
    const local =
      first?.road === here.road
        ? (here.s - this.planAt.s) * Math.sign(first.to - first.from)
        : 0;
    const gap = this.awayFromRoad ? this.roadGap : 0;
    const left = gap + Math.max(0, this.plan.length - local);
    const rejoining = this.outsideEvent && this.destination === this.rejoin;
    return { left, first, next, gap, rejoining, arrived: left < 16 && !rejoining, place: this.destination, reachable:Number.isFinite(left) };
  }
}

// A route announcement has the same information as "turn left at the next
// junction". The receiving driver gets no lane centre, radius or steering angle.
export function createTurnAnnouncements(course,drive){
  const turns=[],forks=[];
  const direction=angle=>angle>0?'right':'left';
  const angleBetween=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  if(drive.eventRoad===course){
    // At shallow forks the itinerary may continue on the main street while
    // a named exit peels away. Announce which branch the itinerary takes.
    // Only the same-level joined road and a spoken categorical cue are used.
    for(const node of drive.network.stops.get(course.id)??[]){
      if(node.s<15 || node.s+35>=course.length)continue;
      const origin=course.at(node.s),destination=course.at(node.s+35);
      for(const exit of node.exits){
        const road=drive.network.road(exit.road);if(!road || road===course)continue;
        const sign=exit.s<1?1:exit.s>road.length-1?-1:0;if(!sign)continue;
        const mouth=road.at(exit.s),other=road.at(exit.s+sign*35);
        if(Math.abs(mouth.y-origin.y)>1.3 || Math.hypot(mouth.x-origin.x,mouth.z-origin.z)>4)continue;
        const a=Math.atan2(destination.x-origin.x,origin.z-destination.z);
        const b=Math.atan2(other.x-origin.x,origin.z-other.z);
        const branch=angleBetween(a,b);
        if(Math.abs(branch)<.055 || Math.abs(branch)>.64 || Math.hypot(other.x-destination.x,other.z-destination.z)<2.2)continue;
        let after=35;
        while(after<130){
          const main=course.at(node.s+after),ramp=road.at(exit.s+sign*after);
          if(Math.hypot(ramp.x-main.x,ramp.z-main.z)>19)break;
          after+=8;
        }
        forks.push({at:node.s,end:node.s+after+16,turn:branch<0?'keep-right':'keep-left'});
        break;
      }
    }
    for(let s=20;s+22<course.length;s+=6){
      const angle=angleBetween(course.at(s-17).heading,course.at(s+17).heading);
      if(Math.abs(angle)<.69)continue;
      const previous=turns.at(-1);
      if(previous && s-previous.last<30 && previous.turn===direction(angle)){
        previous.last=s;
        if(Math.abs(angle)>previous.strength){previous.at=s;previous.strength=Math.abs(angle);}
      }else turns.push({at:s,last:s,turn:direction(angle),strength:Math.abs(angle)});
    }
  }
  return ()=>{
    if(drive.active===course && !drive.outsideEvent){
      const s=drive.location?.s;
      return turns.find(t=>s>=t.at-21 && s<=t.at+4)?.turn??forks.find(t=>s>=t.at-48 && s<=t.end)?.turn??'follow';
    }
    const first=drive.plan?.legs?.[0],next=drive.plan?.legs?.[1];
    if(!first||!next||drive.active?.id!==first.road||Math.abs(first.to-drive.location.s)>24)return 'follow';
    const other=drive.network.road(next.road);
    if(!other)return 'follow';
    const a=drive.active.at(first.to).heading+(first.to<first.from?Math.PI:0);
    const b=other.at(next.from).heading+(next.to<next.from?Math.PI:0);
    const difference=angleBetween(a,b);
    return Math.abs(difference)>.55 ? direction(difference) : 'follow';
  };
}
