import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadNetwork } from '../tools/audit_local_street_network.mjs';
import { CityDriveCourse } from '../src/city-network.js';
import { RaceState } from '../src/physics.js';
import { startingPose, steerToward } from '../src/steering.js';
import { cars } from '../src/ui.js';
import { eastDamingPoint, eastDamingSection, huangpuAxis, huangpuEdges, northBundRoad } from '../src/north-bund-road.js';
import { magnoliaFestiveDate, showSurface } from '../src/lujiazui-light-show.js';
import { northBundLightPositions } from '../src/north-bund-streets.js';
import { gaoyangWaterfront } from '../src/garage-driving.js';
import {
  northBundGarageSite as site,
  garageToLocal,
  garageInteriorAt,
  garageToWorld,
} from '../src/north-bund-garage-site.js';

const assets = fileURLToPath(new URL('../dist/assets/', import.meta.url));
const { main, graph } = loadNetwork(assets);
main.local = graph;
const catalog = JSON.parse(readFileSync(assets + 'city-world/landmarks/catalog.json')).entries;
const sites = catalog.filter((e) => e.kind === 'hongkou-landmark');
main.addLandmarkPlaces([...sites, gaoyangWaterfront]);

test('North Bund buildings and the waterfront address connect to the racing network in both directions', () => {
  const roofs = {
    'sinar-mas-plaza':319.5, 'hyatt-on-the-bund':120, 'north-bund-cruise-terminal':100,
    'banyan-tree-on-the-bund':49.1, 'raffles-city-the-bund':263,
  };
  assert.deepEqual(
    new Set(sites.map((e) => e.id)),
    new Set(Object.keys(roofs)),
  );
  for (const entry of [...sites, gaoyangWaterfront]) {
    const stop = main.places.find((p) => p.id === entry.id),
      road = main.road(stop.road);
    const at = road.point(stop.s);
    assert.equal(stop.district, '虹口 · 北外滩');
    assert.deepEqual(road.data.osmWays, [entry.arrival.way]);
    assert.ok(Math.hypot(at.x - entry.arrival.point[0], at.z - entry.arrival.point[1]) < 0.5);
    for (const path of [
      main.path({ road: 'north-suzhou', s: 0 }, stop),
      main.path(stop, { road: 'bund-lujiazui', s: 100 }),
    ])
      assert.ok(path.legs.length && Number.isFinite(path.length));
  }
  for (const entry of sites) {
    assert.equal(
      catalog.filter((e) => e.replaceIds.some((id) => entry.replaceIds.includes(id))).length,
      1,
    );
    assert.ok(entry.walls.length > 1);
    assert.ok(Math.abs(Math.max(...entry.walls.map(w=>w[1]))-roofs[entry.id])<.5,entry.id);
  }
});

const axles = { wheelbase: 2.46, rearZ: 1.18, rearHalfTrack: 0.78 };
function start() {
  const road = graph.nearest(...site.roadConnection, { radius: 2 }).road,
    s = 19;
  const drive = new CityDriveCourse(main, { road: road.id, s });
  const race = new RaceState(drive, [cars.find((c) => c.id === 'gt3')], [axles], drive, drive);
  const p = race.player;
  Object.assign(p, startingPose(road, s, 0, axles));
  p.heading += Math.PI;
  return { race, p, drive, road };
}
function follow(race, points, back = false) {
  const p = race.player;
  for (const [x, z] of points) {
    for (let i = 0; Math.hypot(x - p.x, z - p.z) > 1.25 && i < 750; i++) {
      const steering = steerToward(p, { x, z });
      race.drivePlayer(1 / 90, back ? { reverse: true } : { gas: p.speed < 3.1 }, false, steering);
    }
    assert.ok(Math.hypot(p.x - x, p.z - z) < 1.3, 'missed ' + [x, z] + ' at ' + [p.x, p.z]);
  }
}
test('a GT3 drives off Gaoyang Road into its showroom and reverses across the open threshold', () => {
  const { race, p, drive, road } = start();
  follow(race, [site.roadConnection, ...site.driveway.slice(1)]);
  assert.equal(drive.name(p.d), site.name);
  assert.ok(Math.abs(p.road.y - site.floorY) < 0.001);
  p.speed = 0;
  for (let i = 0; i < 90; i++) race.drivePlayer(1 / 90, {}, true, 0);
  assert.equal(p.speed, 0, 'a parked car stays put with automatic throttle enabled');
  const street = road.point(13);
  follow(race, [...site.driveway.slice(0, -1).reverse(), [street.x, street.z]], true);
  assert.equal(drive.name(p.d), '高阳路');
  assert.equal(drive.parkingArea, false);
});

test('both original side walls enclose the show floor and the parking route ends on the inset turntable', () => {
  const {p, drive} = start();
  const heading = site.parkingHeading;
  assert.equal(site.room[2] - site.room[0],20.28);
  assert.deepEqual(site.driveway.at(-1),garageToWorld(-.8,-3.25));
  for (const side of [-1, 1]) {
    const aisleZ = side < 0 ? 3.6 : -1;
    const [x, z] = garageToWorld(side*12.4, aisleZ);
    const [oldX, oldZ] = garageToWorld(side*7.4, aisleZ);
    Object.assign(p, {x,z,heading,road:drive.project(x,z,0)});
    assert.equal(drive.resolve(p,{x:oldX,z:oldZ,heading}),1);
    assert.equal(garageInteriorAt(x,site.floorY+1.5,z),false);
    assert.equal(garageInteriorAt(oldX,site.floorY+1.5,oldZ),true);
    assert.equal(garageInteriorAt(oldX,site.floorY+6.2,oldZ),false);
    assert.equal(garageInteriorAt(oldX,site.floorY-.2,oldZ),false);
  }
  const inside = (x, z, h) => {
    const [wx, wz] = garageToWorld(x,z);
    return garageInteriorAt(wx,site.floorY+h,wz);
  };
  assert.ok(inside(0,site.door.z-.05,1.7));
  assert.equal(inside(0,site.door.z+.05,1.7),false);
  assert.equal(inside(site.door.right+.2,site.door.z-.05,1.7),false);
  assert.equal(inside(0,site.door.z-.05,site.door.height+.1),false);
});

test('a high-speed car cannot cut the shutter jamb or drive through the river window', () => {
  const { p, drive } = start(),
    { threshold } = site;
  for (const [old, next] of [
    [
      [-1, 0],
      [-1, -17],
    ],
    [
      [-5.2, 15],
      [-5.2, 6],
    ],
    [
      [8, 0],
      [14, 0],
    ],
  ]) {
    const a = garageToWorld(...old),
      b = garageToWorld(...next);
    p.x = b[0];
    p.z = b[1];
    p.heading = site.parkingHeading;
    p.road = drive.project(p.x, p.z, 0);
    p.d = p.road.d;
    p.lane = p.road.lane;
    assert.equal(drive.resolve(p, { x: a[0], z: a[1], heading: p.heading }), 1);
    assert.ok(Math.hypot(p.x - b[0], p.z - b[1]) > 0.5);
  }
  assert.ok(Math.abs(garageToLocal(...threshold)[1] - site.door.z) < 0.001);
});


test('East Daming Road uses the same four lanes, median gaps and kerbs for driving and rendering', () => {
  const lights=northBundLightPositions();
  const smartHeads=lights.filter(f=>f.junction===1 && f.fullColumn);
  assert.equal(smartHeads.length,2);
  assert.ok(smartHeads.every(f=>f.s>160 && f.s<180));
  for (const {p,s,side} of lights) {
    const cross=eastDamingSection(s);
    const edge=eastDamingPoint(s,side<0?cross.left:cross.right);
    assert.ok(Math.abs(Math.hypot(p.x-edge.x,p.z-edge.z)-.85)<.005);
  }
  for (const station of [105,170.6,318,410,490,665.5,825,1090,1240]) {
    const pt=eastDamingPoint(station), road=graph.nearest(pt.x,pt.z,{radius:2}).road;
    const hit=road.closest(pt.x,pt.z), sec=road.carriageway(hit.s), expected=eastDamingSection(station);
    assert.deepEqual([sec.forward,sec.opposing],[2,2]);
    assert.ok(Math.abs(sec.left-expected.left)<.07 && Math.abs(sec.right-expected.right)<.07);
    const lanes=[road.trafficLane(hit.s,true,0),road.trafficLane(hit.s,true,1),
      road.trafficLane(hit.s,false,1),road.trafficLane(hit.s,false,0)];
    assert.ok(lanes[0]>sec.left && lanes.at(-1)<sec.right);
    assert.ok(lanes.every((v,i)=>!i || v-lanes[i-1]>2.65));
    assert.equal(Boolean(road.medianBarrier(hit.s)),northBundRoad.medianRuns.some(([a,b])=>a<=station && station<=b));
  }
  const hm=graph.nearest(774.1,-3242.9,{radius:2}).road;
  assert.deepEqual([hm.data.osmWays[0],hm.forward,hm.opposing],[northBundRoad.haimen.way,2,1]);
});

test('a car stays on its side of an East Daming planter and can cross at the plaza opening', () => {
  for(const [station,protectedByRail] of [[102,true],[170.6,false]]) {
    const at=eastDamingPoint(station),hit=graph.nearest(at.x,at.z,{radius:2}),road=hit.road;
    const drive=new CityDriveCourse(main,{road:road.id,s:hit.s});
    const race=new RaceState(drive,[cars.find(c=>c.id==='gt3')],[axles],drive,drive);
    const car=race.player, center=eastDamingSection(station).median;
    const before=road.at(hit.s,center+2.3),after=road.at(hit.s,center-.25);
    Object.assign(car,startingPose(road,hit.s,center-.25,axles),{speed:11});
    car.road=drive.project(after.x,after.z,hit.s);car.d=car.road.d;car.lane=car.road.lane;
    drive.resolve(car,before);
    assert.equal(car.lane>center+1,protectedByRail);
    if(!protectedByRail)assert.ok(Math.hypot(car.x-after.x,car.z-after.z)<.02);
  }
});


test('Huangpu Road keeps the hotel approach flush and its two traffic lanes inside the surveyed kerbs', () => {
  for (const s of [41,114,181,226,327,419,466]) {
    const p=huangpuAxis.point(s),nearest=graph.nearest(p.x,p.z,{radius:2});
    assert.equal(nearest.road.data.osmWays[0],northBundRoad.huangpuFrontage.way);
    const [left,right]=nearest.road.roadEdges(nearest.s),[south,north]=huangpuEdges(s);
    assert.ok(Math.abs(left+north)<.02 && Math.abs(right+south)<.02);
    assert.ok(right-left>7 && right-left<9);
  }
});

test('the Magnolia media facade follows Shanghai dates without applying the display to the W hotel windows', () => {
  assert.equal(magnoliaFestiveDate(Date.UTC(2026,11,3,15,59)),false);
  assert.equal(magnoliaFestiveDate(Date.UTC(2026,11,3,16)),true);
  assert.equal(magnoliaFestiveDate(Date.UTC(2026,11,6,16)),false);
  const glass=role=>showSurface({landmark:'sinar-mas-plaza',role});
  assert.ok(glass('office-media-glass') && glass('petal-rim') && glass('media-led-rail'));
  assert.equal(glass('residential-glass'),undefined);
});
