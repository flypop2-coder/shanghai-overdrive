// Count actual legal ingress/egress for every directed local street, including turns at the next junction.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { CityNetwork } from '../src/city-network.js';
import { Course } from '../src/course.js';
import { LocalStreetNetwork } from '../src/local-street-network.js';
import districtSurvey from './surveys/district-road-sections.json' with { type: 'json' };
import observations from './surveys/district-road-observations.json' with { type: 'json' };
import coverage from './surveys/central-road-coverage.json' with {type:'json'};

export function accessibility(graph, respectTurns = true) {
  const d = graph.data,
    count = 2 * graph.arcs.length,
    incoming = Array.from({ length: count }, () => []),
    outgoing = Array.from({ length: count }, () => []);
  const entry = [],
    exit = [],
    gates = new Set([...d.ports,...(d.lanePorts ?? [])].map((p) => p[0]));
  // A directed arc reached after a restricted approach can have different
  // legal exits from the same arc reached from a side street.
  const arcAt = Array.from({length:count},(_,i)=>i);
  const stateAt = Array(count).fill(0);
  const contexts = new Map();
  function address(directed,state) {
    if (!state) return directed;
    const key=directed+'/'+state;
    if (!contexts.has(key)) {
      contexts.set(key,arcAt.length);
      arcAt.push(directed);stateAt.push(state);
      incoming.push([]);outgoing.push([]);
    }
    return contexts.get(key);
  }
  for (let id=0; id<arcAt.length; id++) {
    const directed=arcAt[id], state=stateAt[id], i=Math.floor(directed/2);
    const {a,b,way}=graph.arcs[i], forward=Boolean(directed%2);
    if (!(d.ways[way][2] & (forward?1:2))) continue;
    const node=forward?b:a, origin=forward?a:b;
    if (!state && gates.has(origin)) entry.push(id);
    if (!state && gates.has(node)) exit.push(id);
    for (const next of graph.incident[node]) {
      const row=graph.arcs[next], ahead=node===row.a;
      if (!(d.ways[row.way][2] & (ahead?1:2))) continue;
      const after=respectTurns?graph.turnContext(node,i,next,state):0;
      if (after<0) continue;
      const nextId=address(2*next+Number(ahead),after);
      outgoing[id].push(nextId);incoming[nextId].push(id);
    }
  }
  function flood(edges, seed) {
    const seen = new Set(seed),
      queue = [...seen];
    while (queue.length)
      for (const next of edges[queue.pop()])
        if (!seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
    return seen;
  }
  const from = new Set([...flood(outgoing,entry)].map(i=>arcAt[i])),
    to = flood(incoming,exit);
  const arcs = graph.arcs.map(
    (_, i) =>
      Number(from.has(i * 2) || from.has(i * 2 + 1)) +
      2 * Number(to.has(i * 2) || to.has(i * 2 + 1)),
  );
  const sections = d.edges.map((_, i) => (graph.splitArcs.get(i) ?? [i]).reduce((mask,a) => mask & arcs[a], 3));
  return {
    sections,
    neither: sections.filter((x) => !x).length,
    fromMainOnly: sections.filter((x) => x === 1).length,
    toMainOnly: sections.filter((x) => x === 2).length,
    both: sections.filter((x) => x === 3).length,
  };
}

export function loadNetwork(assets, streets, options) {
  const get = (name) => JSON.parse(readFileSync(resolve(assets, name), 'utf8')),
    catalog = get('routes/catalog.json');
  const main = new CityNetwork(
    catalog.map(
      ({ id }) =>
        new Course({
          ...get(
            id === 'bund-lujiazui'
              ? 'track.json'
              : 'routes/' + id + '/track.json',
          ),
          id,
        }),
    ),
    catalog,
    get('city-world/network.json'),
  );
  const graph = new LocalStreetNetwork(streets ?? get('local-streets/network.json'), main,options);
  return { main, graph };
}
function sourceReport(assets, target) {
  const { main, graph } = loadNetwork(assets, undefined, {publicOnly:true}),
    d = graph.data;
  const { sections, ...legal } = accessibility(graph),
    { sections: _, ...physical } = accessibility(graph, false);
  const restricted = sections.flatMap((v, i) =>
    v === 3 ? [] : [[i, d.ways[d.edges[i][2]][0], v]],
  );
  const counts = {};
  const gateways = [...d.ports,...(d.lanePorts ?? [])];
  for (const p of gateways) {
    const id = d.main[p[1]];
    counts[id] = (counts[id] ?? 0) + 1;
  }
  const clipped = new Set();
  for (let i = 0; i < d.edges.length; i++) {
    const xy = graph.coordinates(i);
    for (let k = 2; k < xy.length; k += 2) {
      const n = Math.max(
        1,
        Math.ceil(Math.hypot(xy[k] - xy[k - 2], xy[k + 1] - xy[k - 1]) / 100),
      );
      for (let j = 0; j <= n; j++) {
        const t = j / n;
        clipped.add(
          Math.floor((xy[k - 2] * (1 - t) + xy[k] * t) / 1024) +
            '_' +
            Math.floor((xy[k - 1] * (1 - t) + xy[k + 1] * t) / 1024),
        );
      }
    }
  }
  const gate = graph
    .exitsAt('north-suzhou', 100.8, 1)
    .flatMap((p) => p.exits)
    .find((p) => graph.road(p.road).name() === '吴淞路');
  if (!gate) throw Error('Missing Wusong Road motor junction');
  const r = graph.road(gate.road),
    src = { road: r.id, s: r.length / 2 },
    dst = { road: 'bund-lujiazui', s: 140 },
    out = graph.path(src, dst),
    back = graph.path(dst, src);
  const result = {
    source: d.source,
    networkSHA256: createHash('sha256')
      .update(readFileSync(resolve(assets, 'local-streets/network.json')))
      .digest('hex'),
    directionalClearance: {
      edges: Object.keys(d.clearances ?? {}).length,
      method: '两侧各自按已绘制的路面宽度、沿线建筑、实体围栏和水域逐段计算。遇到单侧障碍时，仅在邻近位置收窄受影响的一侧。原边记录仍保存全段最窄的对称通行带。',
      columns: ['stationMetres','leftDecimetres','rightDecimetres'],
    },
    centralDistricts: {
      streetsReviewed: Object.keys(districtSurvey.ways).length,
      mapBoundaries: Object.keys(districtSurvey.districts).map(id => 'https://www.openstreetmap.org/relation/'+id),
      byBoundary: districtSurvey.districts,
      sources: observations.sources,
      measurements: observations.ways,
      centrelineComparison: coverage.updatedExtract,
      basis: 'osm 为逐段地图标签，course 为赛道已有断面，observed 为政府工程资料或正射影像抽测，design 为批复中的标准机动车横断面，pairedAxes 为双幅中心线间距推估，continuation 为同路相邻连续路段推估，class 为按道路等级及自行车等标签估计。跨界路段可以计入多个地区。',
    },
    sections: d.edges.length,
    nodes: d.nodes.length,
    ways: d.ways.length,
    names: d.names.length,
    renderedTiles: clipped.size,
    kilometres: Math.round(graph.lengths.reduce((s, n) => s + n) / 10) / 100,
    gateways: gateways.length,
    laneOffsetGateways: d.lanePorts?.length ?? 0,
    connectionsToMain: counts,
    nativeRoads: main.roads.size,
    reachabilityWithTurnRestrictions: legal,
    reachabilityWithoutTurnRestrictions: physical,
    limitedSectionColumns: [
      'local road numeric ID',
      'OSM way',
      '1 reachable from main network, 2 can return to main network',
    ],
    limitedSections: restricted,
    northSuzhouSample: {
      osmWay: r.data.osmWays[0],
      gateMetres: 100.8,
      from: src,
      to: dst,
      outMetres: Math.round(out.length),
      returnMetres: Math.round(back.length),
      roads: out.legs.map((l) => [
        l.road,
        graph.road(l.road).name((l.from + l.to) / 2),
      ]),
    },
    methods: [
      'A street must have a painted motor ribbon with the same OSM way in the installed city tiles. Physical connections use identical source OSM node references; crossings in projection never add an edge.',
      'Public motor access, signed turns, gates and physical obstacles limit the graph. Bridge crossings use shared OSM nodes, recorded longitudinal profiles and usable vehicle clearance. Unregistered tunnels and elevated alignments without validated access stay outside navigation.',
      'Connected public ground streets on mapped pavement are eligible inside the Huangpu, Jing’an, Xuhui, Hongkou, Pudong and Lujiazui Subdistrict boundaries and within 2 km of Wukang Mansion. The public approaches to the Fengxian campus continue via Situan to the existing Pudong network. Other local streets use the existing feeder limits. Driving clearance follows the buildings, water, mapped fences and registered kerbs on each side. The original street geometry and stored stations survive a new branch at an interior node.',
      'A limited street can still be driven. If a directed legal exit or entry is outside this modeled network, navigation reports that no route is available in that direction.',
    ],
  };
  if (target) {
    const previous = existsSync(target)
      ? JSON.parse(readFileSync(target, 'utf8'))
      : null;
    if (
      previous?.networkSHA256 === result.networkSHA256 &&
      previous.geometryVerification
    )
      result.geometryVerification = previous.geometryVerification;
    // Keep the independently audited terminal access and the previous
    // geometry report under its original network hash.
    for(const key of ['previousGeometryVerification','hongqiaoTerminalAccess'])
      if(previous?.[key])result[key]=previous[key];
    writeFileSync(target, JSON.stringify(result, null, 2) + '\n');
  }
  console.log(
    JSON.stringify({
      ...legal,
      physical,
      renderedTiles: clipped.size,
      outMetres: Math.round(out.length),
      returnMetres: Math.round(back.length),
    }),
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
)
  if (process.argv[2] === '--unreachable') {
    const {graph}=loadNetwork(process.argv[3],JSON.parse(readFileSync(0,'utf8')));
    const legal=accessibility(graph), physical=accessibility(graph,false);
    console.log(JSON.stringify(legal.sections.flatMap((directions,index)=>
      directions && physical.sections[index]===3 ? [] : [index])));
  } else sourceReport(
    process.argv[2] ??
      fileURLToPath(new URL('../dist/assets/', import.meta.url)),
    process.argv[3],
  );
