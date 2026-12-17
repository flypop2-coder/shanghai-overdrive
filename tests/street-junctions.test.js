import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Course } from '../src/course.js';
import { RoadBoundaries } from '../src/road-boundaries.js';
import { joinedEdges, makeStreetTile, StreetPlan } from '../src/street-plan.js';
import { MeshBasicMaterial } from 'three';

const json = (name) =>
  JSON.parse(readFileSync(new URL('../dist/assets/' + name, import.meta.url)));
function layout(id) {
  const track = id === 'bund-lujiazui' ? 'track.json' : 'routes/' + id + '/track.json';
  const course = new Course({ ...json(track), id });
  const plan = new StreetPlan(course, json('routes/' + id + '/junctions.json'));
  return { course, plan, bounds: new RoadBoundaries(course, [], plan) };
}
function correction(course, bounds, s, lane) {
  const p = course.at(s, lane);
  const vehicle = {
    ...p,
    d: s,
    car: { width: 1.96, length: 4.55 },
    rearSlip: 0,
    speed: 15,
  };
  bounds.resolve(vehicle);
  return Math.hypot(vehicle.x - p.x, vehicle.z - p.z);
}

test('the Bund river wall continues past the first three side streets and their city-side mouths are driveable', () => {
  const { course, plan, bounds } = layout('bund-lujiazui');
  for (const s of [165, 268, 414]) {
    assert.ok(plan.openAt(s, 1));
    assert.ok(!plan.openAt(s, -1));
    const [east, west] = plan.width(s);
    assert.ok(correction(course, bounds, s, east) > 0.8);
    assert.ok(correction(course, bounds, s, west) < 0.01);
  }
  for (const s of [130, 158, 174])
    assert.ok(correction(course, bounds, s, plan.width(s)[1]) > 0.8);
  for (let d = 0; d < 500; d += 3) {
    for (let side = 0; side < 2; side++)
      assert.ok(Math.abs(plan.width(d)[side] - plan.width(d + 3)[side]) < 0.8);
  }
  // The first kerb turns through several short segments, all also present in the collision mesh.
  const rounded = plan.data.tiles
    .flatMap((t) => t[4])
    .flatMap((l) => l.slice(1).map((b, i) => [l[i], b]))
    .filter(
      ([a, b]) =>
        a[2] > 159 &&
        a[2] < 172 &&
        a[3] >= plan.width(a[2])[1] - 0.02 &&
        a[3] < plan.width(a[2])[1] + 3.7 &&
        Math.hypot(a[0] - b[0], a[1] - b[1]) < 1,
    );
  assert.ok(rounded.length >= 8);
  for (const [a, b] of rounded) {
    const cell = Math.floor((a[2] - course.pavementStart) / 6);
    assert.ok(
      bounds.sections[cell].some(
        (w) => w.ax === a[0] && w.az === a[1] && w.bx === b[0] && w.bz === b[1],
      ),
    );
  }
});

test('bridge transitions do not cap the running lane or leave a missing half-section', () => {
  const { course, plan, bounds } = layout('dishu-disney');
  for (const [from, to] of plan.data.runs)
    for (const seam of [from, to]) {
      if (seam <= 0 || seam >= course.length) continue;
      for (let d = seam - 6; d <= seam + 6; d += 0.75)
        assert.ok(correction(course, bounds, d, 0) < 0.015, 'seam at ' + d);
    }
  // This approach at Dishui Lake used to extend a rounded end cap across the road.
  for (let s = 1088; s < 1105; s++) assert.ok(correction(course, bounds, s, 0) < 0.001);
  const s = 1878;
  assert.ok(correction(course, bounds, s + 1.5, course.halfWidth(s + 1.5)) > 0.65);
});

test('a slanting footpath and its kerb share a lowered landing all the way across a marked crossing', () => {
  const course = new Course({
    points: [
      [0, 0],
      [0, -80],
    ],
    id: 'test',
    sections: [[0, 'street', 5, 2]],
  });
  const data = { runs: [[-72, 100]], widths: [], openings: [], tiles: [] };
  const p = new StreetPlan(course, data, [['crossing', 0, -10, 0, '', '', 2, 0, 10]]);
  const at = (s, l) => [l, -s, s, l],
    ring = [at(0, 5), at(22, 5), at(22, 8), at(0, 8)];
  const m = new MeshBasicMaterial();
  const tile = makeStreetTile([0, 0, [], [[ring]], [[at(22, 5), at(0, 5)]]], p, {
    road: m,
    paving: m,
    kerb: m,
  });
  const pavement = tile.children[0].geometry.attributes.position;
  const kerb = tile.children[1].geometry.attributes.position;
  function points(arr) {
    return Array.from({ length: arr.count }, (_, i) => [
      arr.getX(i),
      arr.getY(i),
      arr.getZ(i),
    ]);
  }
  for (const station of [8.75, 11.25]) {
    const near = (v) => Math.abs(v[2] + station) < 0.001 && Math.abs(v[0] - 5) < 0.001;
    assert.ok(
      points(pavement).some(
        (v) => near(v) && Math.abs(v[1] - (course.height(station) + 0.025 - 0.004)) < 0.001,
      ),
    );
    assert.ok(points(kerb).some((v) => near(v) && v[1] < course.height(station) + 0.02));
  }
  tile.children.forEach((n) => n.geometry.dispose());
  m.dispose();
});

test('joined offset strips share the intersection of both segment edges at a bend', () => {
  const edges = joinedEdges(
    [
      [0, 0],
      [0, 0],
      [0, 9],
      [9, 9],
    ],
    4,
  );
  assert.equal(edges.length, 3);
  assert.deepEqual(edges[1].left, [-2, 11]);
  assert.deepEqual(edges[1].right, [2, 7]);
  const loop = joinedEdges(
    [
      [0, 0],
      [0, 9],
      [9, 9],
      [0, 0],
    ],
    3,
  );
  assert.deepEqual(loop[0].right, loop.at(-1).right);
});

test('the Nanjing Road setback moves the physical curb and leaves the west pedestrian stream on pavement', () => {
  const {course, plan, bounds} = layout('bund-lujiazui');
  for (const s of [36, 45, 54, 63]) {
    const edge = plan.width(s)[1];
    assert.ok(correction(course, bounds, s, edge) > .8);
    assert.ok(correction(course, bounds, s, edge - 1.6) < .02);
  }
  const {paths} = JSON.parse(readFileSync(new URL('../dist/assets/routes/bund-lujiazui/people/walks.json', import.meta.url)));
  const west = paths.find(p => p.side === 1 && p.layer === 'sidewalk' && p.station[0] < 21 && p.station[1] > 80);
  for (let i = 0; i < west.points.length; i++) {
    const s = west.stations[i];
    if (s < 21 || s > 80) continue;
    const [x,,z] = west.points[i], p = course.at(s);
    const lane = (z-p.z)*p.tx - (x-p.x)*p.tz;
    assert.ok(lane - west.widths[i] > plan.width(s)[1] + 1);
  }
});

test('the kerb opens for the full asymmetric mouth of a skewed junction, only on its connected side',async()=>{
  const {connectedPlan}=await import('../src/connected-junctions.js');
  const {CityDriveCourse}=await import('../src/city-network.js');
  const make=(id,x,z,dx,dz,left,right,length)=>({
    id,length,pavementStart:0,data:{},roadEdges:()=>[left,right],
    at(s,u=0){return {x:x+dx*s-dz*u,z:z+dz*s+dx*u,tx:dx,tz:dz,heading:Math.atan2(dx,-dz),y:.05};},
    point(s){return this.at(s);},
  });
  const a=make('main',8000,23000,1,0,-7,7,100);
  const b=make('branch',8050,23000,.6,.8,-4,6,80);
  const node={s:50,exits:[{road:b.id,s:0}]};
  const net={roads:new Map([[a.id,a],[b.id,b]]),exitsAt:()=>[node],road:id=>net.roads.get(id)};
  const survey={data:{tiles:[]},width:()=>[-7,7],street:()=>false,openAt:()=>false};
  const plan=connectedPlan(net,a,survey);
  const ends=plan.junctionStations;
  assert.equal(ends.length,2);
  assert.ok(Math.abs(ends[0]-47.75)<.001 && Math.abs(ends[1]-60.25)<.001,ends);
  assert.ok(plan.street(59.9,1));
  assert.ok(!plan.street(48,-1));
  const bounds=new RoadBoundaries(a,[],plan), walls=bounds.sections.flat();
  const near=(a,b)=>Math.abs(a-b)<.001;
  assert.ok(walls.some(w=>near(w.az,23007)&&near(w.bx,8047.75)));
  assert.ok(walls.some(w=>near(w.az,23007)&&near(w.ax,8060.25)));
  assert.ok(walls.some(w=>near(w.az,22993)&&w.ax<8050&&w.bx>=8050));
  const drive={active:a,network:net,exitsAt:()=>[node],closest:(road,x,z,lo,hi)=>{
    const p=road.at(0),s=Math.max(0,Math.min(hi,(x-p.x)*p.tx+(z-p.z)*p.tz)),q=road.at(s);
    return {s,cost:(q.x-x)**2+(q.z-z)**2};
  }};
  const at=(s,u)=>({...a.at(s,u),d:s,lane:u,road:a.at(s),car:{width:2,length:4}});
  assert.ok(CityDriveCourse.prototype.inOpening.call(drive,at(55,7.3),[-7,7]));
  assert.ok(!CityDriveCourse.prototype.inOpening.call(drive,at(50,-7.2),[-7,7]));
});

test('contact uses the four visible corner facets across a spatial-cell seam',async()=>{
  const {indexCornerReturns,onCornerReturn}=await import('../src/junction-return.js');
  const cells=indexCornerReturns({123:[[],[],[],[],[[0,639,639,30,0,0,30]]]});
  assert.ok(onCornerReturn(cells,64.5,64.5));
  assert.ok(onCornerReturn(cells,65.7,64.0));
  assert.ok(!onCornerReturn(cells,65.2,65.2));
  assert.ok(!onCornerReturn(cells,63.5,64.2));
});
