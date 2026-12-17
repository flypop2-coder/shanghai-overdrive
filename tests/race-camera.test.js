import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { createRaceCamera } from '../src/race-camera.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import { StreetAcoustics } from '../src/street-acoustics.js';

function setup(id = 'revuelto', district = null) {
  const vehicle = new Group();
  vehicle.userData.car = { dimensions: new Vector3(2.2, 1.2, 4.9) };
  if(id==='iron-man')vehicle.userData.car={armor:{},dimensions:new Vector3(.814,1.9,.478)};
  const document = new EventTarget();
  const canvas = Object.assign(new EventTarget(), {
    clientHeight: 400,
    clientWidth: 850,
    style: {},
    classList: { add() {}, remove() {} },
    getRootNode: () => document,
    setPointerCapture() {},
    releasePointerCapture() {},
  });
  const view = createRaceCamera(vehicle, id, canvas, district);
  view.camera.aspect = canvas.clientWidth / canvas.clientHeight;
  const race = {
    player: { speed: 0, heading: 0, road: { y: 0, grade: 0, tx: 0, tz: -1 } },
  };
  const localEye = () => {
    view.update(race, 1 / 60);
    return vehicle.worldToLocal(view.camera.position.clone());
  };
  const touch = (type, pointerId, x, y) =>
    canvas.dispatchEvent(
      Object.assign(new Event(type, { cancelable: true }), {
        pointerId,
        pointerType: 'touch',
        pageX: x,
        pageY: y,
        clientX: x,
        clientY: y,
      }),
    );
  return { view, vehicle, race, localEye, touch };
}

test('a park or roof above a mapped tunnel does not pull the pedestrian camera underground',()=>{
  const {view,race}=setup();
  const route={
    at:s=>({x:53,y:-26,z:-2699+s-100,tx:0,tz:1}),
    inUnderpass:()=>({covered:[0,200],clearance:4.5}),
    roadEdges:()=>[-3.4,3.4],
  };
  const driver={onFoot:true,parked:true,t:1,cameraMix:1,avatar:{root:new Group()},
    foot:{route,d:100,x:53.4,y:.132,z:-2699.4}};
  for(const [y,x]of [[.132,53.4],[320,53.4],[-26,70],[-26,53.4]]){
    Object.assign(driver.foot,{x,y});
    driver.initialWalkHeading=-Math.PI/2;
    driver.avatar.root.position.set(x,y,driver.foot.z);
    view.update(race,1/60,driver);
    assert.ok(view.camera.position.y>y+.5&&view.camera.position.y<y+4);
    if(y===-26&&x<60)assert.ok(view.camera.position.x<56.4);
    else assert.ok(view.camera.position.x>x+3.5);
  }
  view.dispose();
});

test('1936 and modern manual cameras track the same drag, pinch, single-finger release and heading changes',()=>{
  const space=periodSpace({edges:[]},{slots:{at:()=>[]}});
  for(const id of ['revuelto','xpeng-x2','iron-man']){
    const pair=[setup(id),setup(id,space)];
    for(const {view,localEye} of pair){view.setMode('manual');localEye();}
    for(const gesture of [['pointerdown',1,300,160],['pointermove',1,341,205],
      ['pointerdown',2,461,205],['pointermove',2,572,205],['pointerup',2,572,205],
      ['pointermove',1,320,181],['pointerup',1,320,181]]){
      for(const item of pair)item.touch(...gesture);
      for(let i=0;i<15;i++){
        for(const {race,vehicle,localEye} of pair){
          vehicle.position.z-=.16;
          race.player.heading+=.018;vehicle.rotation.y=-race.player.heading;
          localEye();
        }
        const [a,b]=pair.map(o=>o.view.camera);
        assert.ok(a.position.distanceTo(b.position)<1e-7&&a.quaternion.angleTo(b.quaternion)<1e-7);
      }
    }
    for(const {view} of pair)view.dispose();
  }
});

test('a round trip carries the requested drag and zoom by vehicle, even when a wall shortens the actual view',()=>{
 const memory=new Map();
 const present=setup('revuelto'),past=setup('revuelto',periodSpace({edges:[]},{slots:{at:()=>[]}}));
 present.view.setMode('manual');
 present.localEye();
 present.touch('pointerdown',1,220,150);present.touch('pointermove',1,282,188);
 present.touch('pointerdown',2,453,192);present.touch('pointermove',2,546,192);
 present.touch('pointerup',2,546,192);present.touch('pointerup',1,282,188);
 present.view.reset();
 const eye=present.localEye();
 present.view.pause();present.view.rememberOrbit(memory);
 past.view.restoreOrbit(memory);past.view.setMode('manual');
 assert.ok(eye.distanceTo(past.localEye())<1e-7);
 past.touch('pointerdown',1,242,150);past.touch('pointermove',1,377,177);past.touch('pointerup',1,377,177);
 past.view.reset();
 const next=past.localEye();
 assert.ok(eye.distanceTo(next)>1);
 past.view.camera.position.set(0,1,0);
 past.view.rememberOrbit(memory);
 present.view.restoreOrbit(memory);present.view.resume();
 assert.ok(next.distanceTo(present.localEye())<1e-7);
 assert.deepEqual([...memory.keys()],['revuelto']);
 present.view.dispose();past.view.dispose();
});

test('a second walking destination resets bearing once and keeps manual orbit live after a menu',()=>{
 const {view,race,touch}=setup('revuelto',periodSpace({edges:[]},{slots:{at:()=>[]}}));
 const foot={parked:true,avatar:{root:new Group()},foot:{},onFoot:true,cameraMix:1,t:1,initialWalkHeading:0};
 view.setMode('manual');
 const tick=()=>view.update(race,1/60,foot);
 tick();view.pause();view.resume();
 foot.initialWalkHeading=1.32;
 tick();assert.ok(Math.abs(view.walkHeading()-1.32)<1e-7);
 touch('pointerdown',3,190,140);touch('pointermove',3,251,130);touch('pointerup',3,251,130);
 tick();assert.ok(Math.abs(view.walkHeading()-1.32)>.1);
 view.dispose();
});

test('chase looks just below the horizon and each cockpit stays at its driver seat on bends and grades', () => {
  for (const id of ['sf90', 'jesko', '812', 'revuelto']) {
    const { view, vehicle, localEye } = setup(id);
    assert.ok(localEye().distanceTo(new Vector3(0, 2.1, 6.5)) < 1e-8);
    const pitch = Math.asin(view.camera.getWorldDirection(new Vector3()).y);
    assert.ok(pitch < -0.04 && pitch > -0.08);
    view.setMode('cockpit');
    const seat = localEye();
    assert.ok(seat.x < -0.2 && seat.y > 0.8 && seat.y < 1.15);
    if (id === '812')
      assert.ok(seat.z < 0.6, 'eye must be forward of the headrest');
    vehicle.position.set(930, 27, -540);
    vehicle.rotation.set(0.12, -1.64, 0.035, 'YXZ');
    assert.ok(localEye().distanceTo(seat) < 1e-7);
    const forward = view.camera
      .getWorldDirection(new Vector3())
      .applyQuaternion(vehicle.quaternion.clone().invert());
    assert.ok(forward.z < -0.99);
    view.dispose();
  }
});

test('the chase view stays with a straight-running car when the road bends away', () => {
  const { view, race, localEye } = setup();
  localEye();
  race.player.speed = 24;
  race.player.road.tx = 0.6;
  race.player.road.tz = -0.8;
  for (let i = 0; i < 90; i++) view.update(race, 1 / 60);
  const gaze = view.camera.getWorldDirection(new Vector3());
  assert.ok(Math.abs(gaze.x) < 1e-9 && gaze.z < -0.99);
  view.dispose();
});

test('orbit handles one finger, a pinch in both directions and lifting one finger without a jump', () => {
  const { view, vehicle, localEye, touch } = setup();
  const pivot = new Vector3(0, vehicle.userData.car.dimensions.y * 0.47, 0);
  view.setMode('manual');
  const initial = localEye();
  const settle = () => {
    for (let i=0;i<90;i++) localEye();
    return localEye();
  };
  touch('pointerdown', 1, 210, 160);
  touch('pointermove', 1, 285, 190);
  const rotated = settle();
  assert.ok(Math.abs(rotated.x - initial.x) > 2 && rotated.y > initial.y + 1);
  const radius = rotated.distanceTo(pivot);
  touch('pointerdown', 2, 385, 190);
  touch('pointermove', 2, 475, 190);
  const firstStep = localEye().distanceTo(pivot);
  assert.ok(firstStep < radius && firstStep > radius - 22/60);
  assert.ok(settle().distanceTo(pivot) < radius*.65);
  touch('pointermove', 2, 355, 190);
  const zoomedOut = settle();
  assert.ok(zoomedOut.distanceTo(pivot) > radius * 1.3);
  touch('pointerup', 2, 355, 190);
  assert.ok(localEye().distanceTo(zoomedOut) < 1e-7);
  touch('pointermove', 1, 310, 180);
  touch('pointercancel', 1, 310, 180);
  const framed = settle();
  assert.ok(framed.distanceTo(zoomedOut) > 0.5);
  vehicle.position.set(85, 2, 57);
  vehicle.rotation.y = -1.35;
  assert.ok(localEye().distanceTo(framed) < 1e-7);
  view.pause();
  view.resume();
  view.setMode('cockpit');
  localEye();
  view.setMode('manual');
  assert.ok(localEye().distanceTo(framed) < 1e-7);
  view.dispose();
});

test('X2 manual view holds its world bearing, elevation and range through flight until the player reframes it', () => {
  for (const hz of [30, 60, 120]) {
    const {view, vehicle, race, touch} = setup('xpeng-x2'), p = race.player;
    const heading = 1.24, dt = 1/hz;
    p.heading = heading;
    p.flight = {floor:7, landed:true};
    vehicle.position.set(20,7,-93);
    vehicle.rotation.set(.06, -heading, -.09, 'YXZ');
    const offset = () => { view.update(race,dt); return view.camera.position.clone().sub(vehicle.position); };
    view.setMode('manual');
    const base = offset(), gaze = view.camera.quaternion.clone();
    assert.ok(Math.abs(Math.atan2(-base.x,base.z)-heading)<1e-8, 'starts behind the level heading');
    function maneuver(anchor, orientation) {
      for (let i=0; i<=2*hz; i++) {
        const t=i/(2*hz);
        p.heading = heading + t*Math.PI;
        p.flight.landed = i===0 || i===2*hz;
        vehicle.position.set(20+84*t,7+32*Math.sin(t*Math.PI),-93+54*t);
        vehicle.rotation.set(.22*Math.sin(3*Math.PI*t),-p.heading,.58*Math.sin(2*Math.PI*t),'YXZ');
        assert.ok(offset().distanceTo(anchor)<1e-7);
        assert.ok(view.camera.quaternion.angleTo(orientation)<1e-7);
      }
    }
    maneuver(base,gaze);
    touch('pointerdown',1,200,170); touch('pointermove',1,284,194);
    touch('pointerdown',2,365,194); touch('pointermove',2,422,194);
    touch('pointerup',2,422,194); touch('pointerup',1,284,194);
    for (let i=0;i<2*hz;i++) offset();
    const changed = offset(), newGaze=view.camera.quaternion.clone();
    assert.ok(changed.distanceTo(base)>1 && newGaze.angleTo(gaze)>.25);
    maneuver(changed,newGaze);
    view.pause(); view.resume(); view.setMode('cockpit'); offset(); view.setMode('manual');
    assert.ok(offset().distanceTo(changed)<1e-7);
    view.dispose();
  }
});

function frameBounds(camera, vehicle, height) {
  const { x: width, z: length } = vehicle.userData.car.dimensions;
  let left = 1, right = -1, top = -1, bottom = 1;
  camera.updateMatrixWorld();
  for (const x of [-width / 2, width / 2])
    for (const y of [0, height])
      for (const z of [-length / 2, length / 2]) {
        const clip = vehicle.localToWorld(new Vector3(x, y, z)).project(camera);
        assert.ok(clip.z > -1 && clip.z < 1);
        left = Math.min(left, clip.x); right = Math.max(right, clip.x);
        top = Math.max(top, clip.y); bottom = Math.min(bottom, clip.y);
      }
  return {left, right, top, bottom};
}

const filmRoad = {
  at: d => ({x:0, y:d*.025, z:-d, tx:0, tz:-1, grade:.025}),
  roadEdges: () => [-10,10],
};

function filmFrame(view, vehicle, p, time, {course=filmRoad, walls, lane=1, flight=0, rivals=[]}={}) {
  const speed = 9;
  const sample = t => {
    const d = t*speed, road = course.at(d);
    return {x:road.x-road.tz*lane, z:road.z+road.tx*lane, y:road.y+flight, d};
  };
  const point = sample(time);
  Object.assign(p, point, {lane, speed, heading:Math.sin(time)*.13, road:course.at(point.d)});
  if (flight) p.flight = {y:point.y, height:flight, floor:p.road.y};
  vehicle.position.set(point.x,point.y,point.z);
  vehicle.rotation.y = -p.heading;
  const shot = view.updateFinish(p,time,walls,course,[p,...rivals],sample);
  view.camera.updateMatrixWorld();
  return shot;
}

test('three finish takes retain a level horizon and frame cars, riders and rotors at either aspect', () => {
  for (const aspect of [873/393,393/873]) {
    for (const [width,height,length,rider,flight] of [[2.31,1.217,4.85,0,0],[.72,1.016,1.59,1.46,0],[5.124,1.362,5.172,0,26]]) {
      const {view,vehicle,race} = setup(), p = race.player;
      vehicle.userData.car.dimensions.set(width,height,length);
      if (rider) vehicle.userData.car.riderHelmet = {position:new Vector3(0,rider,0)};
      view.camera.aspect = aspect;
      let previous = -1, orientation, focalLength;
      for (let frame=0; frame<=360; frame++) {
        const t = frame/30, id = filmFrame(view,vehicle,p,t,{flight});
        assert.equal(id,t<3.8?0:t<7.9?1:2);
        if (id !== previous) {
          orientation = view.camera.quaternion.clone();
          focalLength = view.camera.fov;
        }
        if(id===1) assert.ok(orientation.angleTo(view.camera.quaternion)<1e-6);
        assert.equal(view.camera.fov,focalLength);
        assert.ok(Math.abs(view.camera.matrixWorld.elements[1])<1e-7);
        if (id !== 1) {
          const b = frameBounds(view.camera,vehicle,Math.max(height,rider+.17));
          assert.ok(b.left>=-.94 && b.right<=.94 && b.bottom>=-.92 && b.top<=.92);
        }
        previous = id;
      }
      view.dispose();
    }
  }
});

test('the trackside tripod stays planted while the car travels across the image', () => {
  const {view,vehicle,race} = setup(), p = race.player;
  const lens = view.camera;
  const positions=[];
  let eye,rotation;
  for(let i=0;i<120;i++) {
    filmFrame(view,vehicle,p,3.8+i/30);
    if (!i) { eye=lens.position.clone(); rotation=lens.quaternion.clone(); }
    assert.ok(lens.position.distanceTo(eye)<1e-8 && lens.quaternion.angleTo(rotation)<1e-7);
    positions.push(vehicle.position.clone().project(lens).x);
  }
  assert.ok(Math.abs(eye.x)>10, 'tripod is beyond the driving lanes');
  assert.ok(positions[0]*positions.at(-1)<0 && Math.abs(positions.at(-1)-positions[0])>1.1);
  view.dispose();
});

test('the moving shots travel on straight rails with a larger gap for the aerial view', () => {
  const {view,vehicle,race} = setup(), p = race.player;
  for (const [start,end,front] of [[0,3.79,true],[7.9,12,false]]) {
    const eyes=[],ranges=[];
    for(const t of [start,(start+end)/2,end]) {
      filmFrame(view,vehicle,p,t);
      eyes.push(view.camera.position.clone()); ranges.push(view.camera.position.distanceTo(vehicle.position));
      assert.equal(view.camera.position.z < vehicle.position.z,front);
    }
    assert.ok(eyes[1].distanceTo(eyes[0].clone().lerp(eyes[2],.5))<.025);
    assert.ok(eyes[0].z-eyes[2].z>15);
    assert.ok(front ? ranges[0]>8 && ranges[2]<8.5 && ranges[2]<ranges[0]-2 : ranges[0]>25 && ranges[2]>38);
  }
  view.dispose();
});

test('camera placement respects a walled shoulder, a narrowing carriageway and a covered finish', () => {
  const {view,vehicle,race} = setup(), p = race.player;
  const course = {...filmRoad, roadEdges:s => [-5,5].map(edge => edge*(1-Math.min(s/100,.25))),
    inUnderpass:() => ({covered:[-80,400],clearance:4.6})};
  const walls = new StreetAcoustics();
  walls.add([[-1.8,-150],[-1.8,50]],-2,20);
  for(let i=0;i<=360;i++) {
    filmFrame(view,vehicle,p,i/30,{course,walls,lane:0});
    const eye=view.camera.position, [left,right]=course.roadEdges(-eye.z), floor=course.at(-eye.z).y;
    assert.ok(eye.x>=left+.54 && eye.x<=right-.54 && eye.x> -1.8,[i,eye.x,left,right]);
    assert.ok(eye.y>floor && eye.y<=floor+4.31);
  }
  view.dispose();
});

test('manual camera gestures leave the finish edit and the saved orbit untouched', () => {
  const {view,race,localEye,touch} = setup();
  const p = Object.assign(race.player,{x:0,z:0,lane:0,d:0});
  view.setMode('manual');
  const before = localEye();
  view.updateFinish(p,2.4);
  const finish = view.camera.position.clone();
  touch('pointerdown',1,220,140); touch('pointermove',1,520,340); touch('pointerup',1,520,340);
  view.updateFinish(p,2.4);
  assert.ok(view.camera.position.distanceTo(finish) < 1e-8);
  view.resume();
  assert.ok(localEye().distanceTo(before) < 1e-7);
  view.dispose();
});

test('a rotorcraft transfer preserves the requested world orbit across roads facing different directions',()=>{
 const live=setup('xpeng-x2'),old=setup('xpeng-x2',periodSpace({edges:[]},{slots:{at:()=>[]}}));
 const cache=new Map();
 function pose(o,heading){
  o.race.player.heading=heading;
  o.race.player.flight={floor:0,landed:false};
  o.vehicle.rotation.set(.16,-heading,.1,'YXZ');
  o.view.reset();
  o.view.update(o.race,1/60);
  return o.view.camera.position.clone().sub(o.vehicle.position);
 }
 live.view.setMode('manual');pose(live,1.1);
 live.touch('pointerdown',4,260,120);live.touch('pointermove',4,330,182);live.touch('pointerup',4,330,182);
 const offset=pose(live,-.5);
 live.view.rememberOrbit(cache);live.view.pause();
 old.vehicle.position.set(917,55,80);
 old.view.restoreOrbit(cache);old.view.setMode('manual');
 assert.ok(offset.distanceTo(pose(old,2.84))<1e-7);
 old.view.pause();old.view.resume();
 old.touch('pointerdown',6,230,160);old.touch('pointermove',6,121,196);old.touch('pointerup',6,121,196);
 const reframed=pose(old,.04);
 assert.ok(reframed.distanceTo(offset)>1);
 old.view.rememberOrbit(cache);live.view.restoreOrbit(cache);live.view.resume();
 assert.ok(reframed.distanceTo(pose(live,-2.4))<1e-7);
 live.view.dispose();old.view.dispose();
});
