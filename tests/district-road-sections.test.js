import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { Group, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { districtFootwayTile } from '../src/district-footways.js';
import { decodeLampInventory } from '../src/district-street-lamps.js';
import { districtStreetSection, streetWidthAt, surveyedRoadPoints, marginsAtWidth } from '../src/district-road-sections.js';
import { elevatedWaySection } from '../src/elevated-road-sections.js';
import { loadNetwork } from '../tools/audit_local_street_network.mjs';

const assets = fileURLToPath(new URL('../dist/assets/', import.meta.url));
const { graph } = loadNetwork(assets);

test('the reconstructed Dongshahonggang lamp stands wholly on the sidewalk outside the widened vehicle surface',()=>{
  const bytes=readFileSync(assets+'shanghai/central-street-lamps.bin');
  const lamps=decodeLampInventory(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  const pole=[...lamps.cells.values()].flat().find(p=>Math.hypot(p.x+389,p.z+5022)<3);
  assert.ok(pole);
  assert.equal(pole.width,12);
  const road=graph.road('local-3905'), tx=Math.floor(pole.x/1024),tz=Math.floor(pole.z/1024);
  const surf=JSON.parse(gunzipSync(readFileSync(assets+'city-world/district-footways.json.gz')));
  const tile=new Group(),material=new MeshBasicMaterial();
  districtFootwayTile(tile,surf.tiles[tx+'_'+tz],tx,tz,material,material);
  tile.updateMatrixWorld(true);
  for(const i of [-1,1])for(const j of [-1,1]){
    const x=pole.x+i*.2*pole.height/10*pole.ux-j*.2*pole.uz;
    const z=pole.z+i*.2*pole.height/10*pole.uz+j*.2*pole.ux;
    const s=road.closest(x,z).s,p=road.point(s);
    assert.ok(Math.hypot(x-p.x,z-p.z)>road.halfWidth(s)+.40);
    assert.ok(new Raycaster(new Vector3(x,5,z),new Vector3(0,-1,0)).intersectObject(tile.children[0]).length);
  }
  for(const mesh of tile.children)mesh.geometry.dispose();
  material.dispose();
});

test('Yanchao bridge keeps two motor lanes and the visible paved shoulders through both surveyed approaches',()=>{
  const deck=elevatedWaySection(226902646,148);
  assert.deepEqual([deck.width,deck.forward,deck.opposing,deck.leftMargin,deck.rightMargin],[12.5,1,1,2.5,2.5]);
  for(const [way,x,expected] of [[226902657,26980,7],[226902657,27035,12.5],[226902656,27400,12.5],[226902656,27550,7]]) {
    const width=streetWidthAt(way,[x,14900],7);
    assert.equal(width,expected);
    assert.deepEqual(marginsAtWidth(districtStreetSection(way),width),expected===7 ? [.3,.3] : [2.5,2.5]);
  }
});

test('municipal pavement widths reach the driving edges and retain the recorded motor lane counts',()=>{
  for (const [way,edge,width] of [
    [39693799,3905,12], [1241652740,9316,12], [47277958,10740,14],
    [72083069,11366,13], [1288259451,37253,17.5],
  ]) {
    const road=graph.road('local-'+edge);
    assert.deepEqual(road.data.osmWays,[way]);
    assert.equal(districtStreetSection(way).width,width);
    assert.deepEqual(road.roadEdges(road.length/2),[-width/2,width/2]);
  }
  const pinglu=districtStreetSection(1241652740);
  assert.deepEqual([pinglu.forward,pinglu.opposing,pinglu.leftMargin,pinglu.rightMargin],[1,1,2.5,2.5]);
});

test('Baotun Road keeps the southern block and tapers at Quxi Road in both drawing directions',()=>{
  const way=835645753, a=graph.road('local-4463'), b=graph.road('local-4464');
  assert.deepEqual(a.data.osmWays,[way]);
  assert.deepEqual(b.data.osmWays,[way]);
  assert.deepEqual(a.roadEdges(50),[-1.9,1.9]);
  assert.deepEqual(b.roadEdges(100),[-4.25,4.25]);
  const south=a.point(a.length-12), north=b.point(12);
  const line=[[south.x,south.z],[north.x,north.z]];
  const cuts=surveyedRoadPoints(way,line);
  assert.equal(cuts.length,4);
  const widths=cuts.map(p=>streetWidthAt(way,p,3.8));
  assert.ok(widths.every((w,i)=>Math.abs(w-[3.8,3.8,8.5,8.5][i])<1e-6));
  const reverse=surveyedRoadPoints(way,[...line].reverse()).map(p=>streetWidthAt(way,p,3.8));
  assert.ok(reverse.every((w,i)=>Math.abs(w-widths[3-i])<1e-6));
  assert.ok(Math.abs(a.roadEdges(a.length)[1]-b.roadEdges(0)[1])<.006);
});

test('the Hongkou and Puming sidewalks provide walkable ground on both sides of the open carriageway',()=>{
  const walks=JSON.parse(gunzipSync(readFileSync(assets+'city-world/district-footways.json.gz')));
  const material=new MeshBasicMaterial(), down=new Vector3(0,-1,0);
  for(const [id,station,half,walkWidth] of [[3905,94,6,4],[34,235,7,6]]) {
    const road=graph.road('local-'+id),center=road.at(station,0);
    const tx=Math.floor(center.x/1024),tz=Math.floor(center.z/1024);
    const tile=new Group();
    districtFootwayTile(tile,walks.tiles[tx+'_'+tz],tx,tz,material,material);
    tile.updateMatrixWorld(true);
    for(const offset of [-half+.5,0,half-.5,-half-walkWidth+.6,half+walkWidth-.6]) {
      const p=road.at(station,offset),ray=new Raycaster(new Vector3(p.x,5,p.z),down);
      assert.equal(ray.intersectObject(tile.children[0]).length>0,Math.abs(offset)>half);
    }
    for(const mesh of tile.children)mesh.geometry.dispose();
  }
  material.dispose();
});

test('Puming Road has four motor lanes and a 14 metre pavement in the scene and navigation', () => {
  const way = 964420116;
  const section = districtStreetSection(way);
  assert.deepEqual([section.forward, section.opposing, section.width], [2, 2, 14]);
  const road = graph.road('local-2224');
  assert.deepEqual(road.data.osmWays, [way]);
  const s = road.length / 2;
  assert.deepEqual(road.roadEdges(s), [-7, 7]);
  const centers = [road.trafficLane(s,true,0), road.trafficLane(s,true,1),
    road.trafficLane(s,false,1), road.trafficLane(s,false,0)];
  assert.ok(centers[0] > -7 && centers[3] < 7);
  for (let i=1; i<centers.length; i++) assert.ok(centers[i]-centers[i-1] > 3);
  const {x,z}=road.point(s);
  const file=`${Math.floor(x/1024)}_${Math.floor(z/1024)}.json`;
  const tile=JSON.parse(readFileSync(assets+'city-world/tiles/'+file));
  assert.equal(tile.r.find(row => row[5]===way)[1], section.width);
});

test('the corrected Zhangyang to Pudian stretch carries four motor lanes through all three source ways', () => {
  const sections=[[34,10260585],[2822,1155731222],[2882,1202688183]];
  let length=0;
  for(const [id,way] of sections){
    const road=graph.road('local-'+id);
    assert.deepEqual(road.data.osmWays,[way]);
    const mid=road.length/2;
    assert.deepEqual(road.roadEdges(mid),[-7,7]);
    assert.deepEqual([road.forward,road.opposing],[2,2]);
    const p=road.point(mid),key=Math.floor(p.x/1024)+'_'+Math.floor(p.z/1024);
    const tile=JSON.parse(readFileSync(assets+'city-world/tiles/'+key+'.json'));
    assert.ok(tile.r.some(row=>row[5]===way && row[1]===14));
    length+=road.length;
  }
  assert.ok(Math.abs(length-948.19)<.1);
});

test('a saved street keeps its stationing when a newly connected branch opens in the middle', () => {
  const oldStreet = graph.road('local-471');
  assert.equal(oldStreet.title,'南仓街');
  assert.ok(Math.abs(oldStreet.length-166.7055) < .01);
  const s = 65.14;
  const [junction] = graph.exitsAt(oldStreet.id,s,.1);
  const mouth = junction.exits.find(exit => graph.road(exit.road).title==='多稼路');
  assert.ok(mouth);
  const sideStreet=graph.road(mouth.road);
  const there={road:sideStreet.id,s:mouth.s===0?12:sideStreet.length-12};
  const here={road:oldStreet.id,s:s-7};
  const path=graph.path(here,there);
  assert.ok(Math.abs(path.length-19)<.01);
  assert.deepEqual(path.legs.map(leg=>leg.road),[oldStreet.id,sideStreet.id]);
  assert.ok(Math.abs(path.legs[0].to-s)<.01);
});

test('public road sections at northern Hongkou and the Lujiazui tip join the drive network', () => {
  for (const [x,z,way] of [[443.42,-2025.43,40784602],[-144.37,-4343.27,24465651]]) {
    const hit=graph.nearest(x,z,{radius:8});
    assert.ok(hit);
    assert.equal(hit.road.data.osmWays[0],way);
    const destination={road:hit.road.id,s:hit.s};
    const origin={road:'bund-lujiazui',s:140};
    assert.ok(graph.path(origin,destination).length>0);
    assert.ok(graph.path(destination,origin).length>0);
  }
});

test('Jing’an published sections keep the cycle lane outside the motor lanes and preserve ten motor lanes across Zhongxing Road', () => {
  const shaanxi = districtStreetSection(83563432);
  assert.equal(shaanxi.width - shaanxi.leftMargin, 7);
  assert.equal(shaanxi.leftMargin, 1.5);
  const road = graph.road('local-839');
  const section = road.carriageway(road.length / 2);
  assert.deepEqual([section.forward, section.opposing], [2, 0]);
  assert.equal(section.leftMargin, 1.5);
  for (const [id,way] of [[6898,151369007], [8301,1074409235]]) {
    const carriageway = graph.road('local-'+id);
    assert.equal(carriageway.data.osmWays[0], way);
    assert.equal(carriageway.forward, 5);
    assert.equal(carriageway.opposing, 0);
  }
});

test('wheels, asphalt, parapets and abutments share the same elevation on Daning Road and Linping Road bridges', async () => {
  const { Batch } = await import('../src/city-geometry.js');
  const { sideStreet } = await import('../src/route-scene.js');
  const cityBridges = JSON.parse(readFileSync(new URL('../src/district-creek-bridges.json', import.meta.url)));
  for (const [id, way] of [[6556,52205558],[6258,47281533]]) {
    const road = graph.road('local-'+id), mid=road.point(road.length/2);
    assert.equal(cityBridges[way], road.title);
    const tile = JSON.parse(readFileSync(assets+'city-world/tiles/'+Math.floor(mid.x/1024)+'_'+Math.floor(mid.z/1024)+'.json'));
    const [rank,width,points,layer,style] = tile.r.find(row=>row[5]===way);
    const structures = new Batch(), asphalt = new Batch();
    sideStreet(structures, asphalt, [rank,points,width,layer,style,way]);
    const heights = batch=>batch.p.filter((_,i)=>i%3===1);
    assert.ok(asphalt.p.length > 0 && structures.p.length > asphalt.p.length);
    const deck = road.height(road.length/2);
    assert.ok(heights(asphalt).every(y=>Math.abs(y-deck)<.001));
    assert.ok(Math.abs(Math.max(...heights(structures))-(deck+.82))<.001);
    assert.ok(Math.abs(Math.min(...heights(structures))-(deck-1.15))<.001);
    for (const s of [0, road.length]) {
      const junction = graph.exitsAt(road.id, s, .1).find(exit=>exit.exits.length);
      assert.ok(junction);
      const other = junction.exits.find(exit=>exit.road!==road.id);
      assert.ok(Math.abs(graph.road(other.road).height(other.s)-road.height(s))<.081);
    }
  }
});

test('Xuhui and Pudong tiles use the same motor carriageways as the section survey', () => {
  for (const [tile, way, width, forward, opposing] of [
    ['-5_10', 1206661042, 18, 5, 0], // Longwu Road southbound approach to Huafa Road
    ['9_4', 275515199, 12.5, 3, 0],  // Jinke Road, one of two separately mapped carriageways
    ['4_11', 1126610722, 14.5, 2, 2], // Shangnan Road standard motor cross section
  ]) {
    const road = districtStreetSection(way);
    assert.deepEqual([road.width, road.forward, road.opposing], [width, forward, opposing]);
    const tileData = JSON.parse(readFileSync(assets + 'city-world/tiles/' + tile + '.json'));
    const fragments = tileData.r.filter(row => row[4] === 0 && row[5] === way);
    assert.ok(fragments.length);
    assert.ok(fragments.every(row => row[1] === width));
  }
  assert.equal(districtStreetSection(1227641665).forward, 3);
});

test('Hengfu local survey keeps its measured widths and lane counts in the generated navigation input', () => {
  const readSurvey = file => JSON.parse(readFileSync(new URL('../tools/surveys/'+file, import.meta.url)));
  const survey = readSurvey('district-road-sections.json');
  const hengfu = readSurvey('hengfu-streets.json');
  for (const [way, section] of Object.entries(hengfu.sections)) {
    const [dm, forward, opposing] = survey.profiles[survey.ways[way]];
    assert.deepEqual([dm / 10, forward, opposing], [section.width, section.forward, section.opposing]);
  }
});

test('restored Xuhui pavement meets its original road at the tile boundary and keeps the elevated mainline above it', () => {
  const tile = key => JSON.parse(readFileSync(assets + 'city-world/tiles/' + key + '.json')).r;
  const west = tile('-7_4'), east = tile('-6_4');
  for (const [way, level, seam] of [
    [33204440, 0, [-6144, 4225.1]],
    [10305457, 3, [-6144, 4986.5]],
  ]) {
    for (const rows of [west, east]) {
      const adjacent = rows.filter(row => row[5] === way && row[2].some(p =>
        Math.abs(p[0] - seam[0]) < .15 && Math.abs(p[1] - seam[1]) < .15));
      assert.equal(adjacent.length, 1);
      assert.equal(adjacent[0][3], level);
      assert.equal(adjacent[0][1], districtStreetSection(way).width);
    }
  }
  assert.ok(west.some(row => row[5] === 72084621 && row[3] === 1));
});

test('one paved axis represents both coincident Pudong residential OSM ways', () => {
  const index = JSON.parse(readFileSync(assets + 'city-world/tiles/index.json'));
  const canonical = index.sourceWayAliases[1177251370];
  assert.equal(canonical, 1469203602);
  const rows = JSON.parse(readFileSync(assets + 'city-world/tiles/32_28.json')).r;
  assert.equal(rows.filter(r => r[5] === canonical && r[3] === 0 && r[4] === 0).length, 1);
  assert.ok(rows.every(row => row[5] !== 1177251370));
});

test('Wuxuan Road stays bidirectional as its extra southbound turn pocket opens at Shilong Road',()=>{
  const north=graph.road('local-35002'), south=graph.road('local-35017');
  assert.equal(north.data.osmWays[0],1225879512);
  assert.equal(south.data.osmWays[0],1225879526);
  for(const road of [north,south]){
    assert.equal(road.flags&3,3);
    assert.equal(road.halfWidth(road.length*.5),10.5);
    const cross=road.carriageway(road.length*.3);
    assert.deepEqual([cross.forward,cross.opposing],[2,2]);
  }
  const approach=south.carriageway(south.length-40);
  assert.deepEqual([approach.forward,approach.opposing],[3,1]);
  assert.ok(south.trafficLane(south.length-40,false,2) > south.trafficLane(south.length-40,true,0));
  const range=districtStreetSection(1225879526).approach;
  const a=[-5160,range[1]/10-2], b=[-5160,range[2]/10+2];
  assert.deepEqual(surveyedRoadPoints(1225879526,[a,b]).map(p=>p[1]),
    [a[1],range[1]/10,range[2]/10,b[1]]);
});

test('the Chifeng school walking strip reaches the pavement along North Zhongshan No. 2 Road at grade',()=>{
  const data=JSON.parse(gunzipSync(readFileSync(assets+'city-world/district-footways.json.gz')));
  const tile=new Group(),material=new MeshBasicMaterial();
  districtFootwayTile(tile,data.tiles['-2_-7'],-2,-7,material,material);
  tile.updateMatrixWorld(true);
  const painted=tile.children.find(o=>o.name.includes('齐平'));
  assert.equal(painted.userData.walkSurface,'paving');
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  for(const [a,b] of [
    [[-1371.7,-6824.6],[-1367.6,-6831.1]],
    [[-1367.6,-6831.1],[-1366.7,-6832.7]],
    [[-1402,-6833.2],[-1333,-6832.24]],
  ]){
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*2);
    for(let i=0;i<=n;i++){
      ray.ray.origin.set(a[0]+(b[0]-a[0])*i/n,2,a[1]+(b[1]-a[1])*i/n);
      const [hit]=ray.intersectObject(painted);
      assert.ok(hit && Math.abs(hit.point.y-.096)<.002,'gap or step at '+ray.ray.origin.toArray());
    }
  }
  assert.ok(!graph.data.ways.some(w=>w[0]===1093112871));
  for(const mesh of tile.children)mesh.geometry.dispose();
  material.dispose();
});

test('Jiangshan Road carries six lanes across the canal and relinquishes its extra width before the gate',()=>{
  const cross=elevatedWaySection(1229490503,17);
  assert.deepEqual([cross.width,cross.forward,cross.opposing,cross.leftMargin,cross.rightMargin],
    [28,3,3,2.8,2.8]);
  assert.deepEqual(cross.sideWalk,[3,3]);
  for(const s of [0,4]) {
    const east=elevatedWaySection(1229490502,s);
    assert.equal(east.width,28);
  }
  assert.equal(elevatedWaySection(1229490502,17).width,7.3);
  assert.equal(elevatedWaySection(1338068672,24).width,28);
  // The eastern gatehouse is outside the reconstructed public motor section.
  assert.ok(!graph.data.ways.some(w=>w[0]===1229490502 || w[0]===907920271));
});
