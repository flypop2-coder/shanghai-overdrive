import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, Scene } from 'three';
import { addBuildingWalls, armorBoots, createFlightSurfaces, createWalkSurfaces, walkSurface } from '../src/walk-surfaces.js';
import { StreetAcoustics } from '../src/street-acoustics.js';
import { Course } from '../src/course.js';
import { CityNetwork, CityDriveCourse } from '../src/city-network.js';
import { waterTest } from '../src/flight.js';

function quad(root, corners, kind) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(corners.flat(), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = walkSurface(new Mesh(geometry), kind);
  root.add(mesh);
  return mesh;
}
const rect = (x0, z0, x1, z1) => [[x0,z0], [x1,z0], [x1,z1], [x0,z1]];
const plain = { extent: [-100,-100,100,100], wet: () => false };
const noRoads = { nearby: () => [] };
const flat = (ring, y) => ring.map(([x,z]) => [x,y,z]);
const empty = () => { const scene = new Scene(); scene.userData.walkBase = 0; return scene; };

test('a contact keeps the material of the supporting surface, including raised paving above asphalt', () => {
  const scene=empty();
  quad(scene,flat(rect(-8,-4,8,4),.02),'asphalt');
  quad(scene,flat(rect(1,-2,4,2),.17),'paving');
  quad(scene,flat(rect(5,-2,7,2),.18),'grass');
  const walk=createWalkSurfaces({network:noRoads,scene,survey:plain});
  assert.equal(walk.sample(-2,0,0).surface,'asphalt');
  assert.equal(walk.sample(2,0,0).surface,'paving');
  assert.equal(walk.sample(6,0,0).surface,'grass');
});

test('feet stay on measured pavement and steps, with shoulder clearance around railings and overhanging floors', () => {
  const scene = empty(), street = new Group();
  street.position.x = 13;
  street.rotation.y = Math.PI / 2;
  scene.add(street);
  quad(street, [[-2,0,-4],[2,0.24,-4],[2,0.24,4],[-2,0,4]]);
  quad(scene, flat(rect(21,-2,24,2), 0.18));
  quad(scene, [[24,0,-2],[24,0.96,-2],[24,0.96,2],[24,0,2]]);
  quad(scene, flat(rect(31,-2,40,2), 1.52));
  const walk = createWalkSurfaces({network:noRoads,scene,survey:plain});
  assert.ok(Math.abs(walk.sample(13,0,0).y - 0.12) < 1e-6);
  assert.ok(Math.abs(walk.sample(22,0,0).y - 0.18) < 1e-6);
  assert.equal(walk.sample(23.82,0,0.18),null);
  assert.equal(walk.sample(32,0,0),null);
  assert.equal(walk.sample(32,0,1.52).y,Math.fround(1.52));
  assert.equal(walk.sample(96,0,5),null);
});

test('the river and unready city tiles cannot be walked on, while a bridge crossing keeps its own foot level', () => {
  const scene = empty();
  quad(scene, flat(rect(-5,-5,5,5), -0.12), 'land');
  quad(scene, flat(rect(-1,-8,1,8), 5.2));
  const survey = {...plain,wet: (x,z) => Math.abs(z) < 3};
  const walk = createWalkSurfaces({network:noRoads,scene,survey});
  assert.equal(walk.sample(3,0,0),null);
  assert.ok(Math.abs(walk.sample(0,0,5.2).y - 5.2) < 1e-6);
  assert.equal(walk.sample(0,0,0),null);
  scene.userData.walkReady = () => false;
  assert.equal(walk.sample(0,0,5.2),null);
  const next = empty();
  walk.setScene(next);
  assert.equal(walk.sample(0,0,5.2),null);
  assert.equal(walk.sample(0,6,0).y,0);
});

test('building interiors and facade lines block the body, with room in mapped courtyards and beneath upper storeys', () => {
  const scene = empty(), walls = new StreetAcoustics();
  scene.userData.walls = walls;
  const surfaces = [];
  addBuildingWalls(walls, rect(0,0,20,20), [rect(4,4,15,15)], 0, 14, surfaces);
  addBuildingWalls(walls, rect(22,0,26,5), [], 2.5, 12);
  walls.add([[32,-3],[32,3]],0,4);
  const walk = createWalkSurfaces({network:noRoads,scene,survey:plain});
  assert.equal(walk.sample(2,8,0),null);
  assert.equal(walk.sample(4.15,8,0),null);
  assert.equal(walk.sample(7,8,0).y,0);
  assert.equal(walk.sample(24,2,0).y,0);
  assert.equal(walk.sample(31.82,0,0),null);
  for (const surface of surfaces) walls.remove(surface);
  assert.equal(walk.sample(2,8,0).y,0);
});

test('all nine measured grids and the upper and lower Shanghai crossings can be sampled without moving the parked car or its route', () => {
  const asset = path => JSON.parse(readFileSync(new URL('../dist/assets/' + path,import.meta.url)));
  const catalog = asset('routes/catalog.json');
  const roads = catalog.map(({id}) => new Course({ ...asset(id === 'bund-lujiazui' ? 'track.json' : 'routes/' + id + '/track.json'), id }));
  const network = new CityNetwork(roads,catalog,asset('city-world/network.json'));
  const drive = new CityDriveCourse(network,{road:'bund-lujiazui',s:9});
  const water = asset('city-world/flight-water.json');
  const wet = (x,z) => waterTest(water.tiles[Math.floor(x/water.size)+'_'+Math.floor(z/water.size)] ?? [])(x,z);
  const scene = empty(), survey = {...asset('city-world/ground.json'), wet};
  scene.userData.walkBase = -0.44;
  const walk = createWalkSurfaces({network,drive,scene,survey});
  const pinned = drive.active, station = drive.location.s;
  for (const road of roads) {
    const p = road.at(6, road.trafficLane(6,false,0) ?? 0);
    const floor = walk.sample(p.x,p.z,p.y);
    assert.ok(floor && Math.abs(floor.y - p.y) < 0.13, road.id + ' grid at height ' + p.y);
  }
  const bund = network.roads.get('bund-lujiazui');
  const tunnel = bund.data.underpasses[0];
  const s = (tunnel.covered[0]+tunnel.covered[1])/2, floor = bund.at(s);
  assert.ok(floor.y < -1);
  assert.ok(Math.abs(walk.sample(floor.x,floor.z,floor.y).y-floor.y) < 0.005);
  const bridge = network.roads.get('waibaidu');
  const span = bridge.data.trussDeck.span;
  const deck = bridge.at((span[0] + span[1]) / 2);
  assert.ok(Math.abs(deck.y-bridge.data.trussDeck.roadSurface) < 0.01);
  assert.ok(Math.abs(walk.sample(deck.x,deck.z,deck.y).y-deck.y) < 0.01);
  assert.equal(walk.sample(-630,-1450,0),null);
  assert.equal(drive.active,pinned);
  assert.equal(drive.location.s,station);
});

test('a supersonic sweep rechecks a revealed building and still clears its roof', () => {
  const scene=empty(), root=new Group();
  scene.add(root);
  const outer=quad(root,[[22,0,-3],[22,40,-3],[22,40,3],[22,0,3]],'structure');
  outer.visible=false;
  const solver=createFlightSurfaces(scene,()=>false,armorBoots);
  const sweep=y=>solver.crossesWall(18,0,25,0,y,.41,1.9);
  solver.at(2,0,0,25,.41,1.9,true);
  assert.equal(sweep(25),false);
  outer.visible=true;
  solver.at(5,0,0,25,.41,1.9,true);
  assert.equal(sweep(25),true);
  assert.equal(sweep(41),false);
});
