import test from 'node:test';
import assert from 'node:assert/strict';
import { TiltSteering } from '../src/tilt-steering.js';

function setup() {
  const host = Object.assign(new EventTarget(), {
    DeviceOrientationEvent: {},
    DeviceMotionEvent: {},
    isSecureContext: true,
    screen: { orientation: Object.assign(new EventTarget(), { angle: 0 }) },
    setTimeout(fn) { this.timeout = fn; return 1; },
    clearTimeout() { this.timeout = null; },
  });
  let now=0;
  host.performance={now:()=>now};
  const tilt = new TiltSteering(host, () => {});
  function emit(type, fields) {
    const event = new Event(type);
    for (const [key, value] of Object.entries(fields))
      Object.defineProperty(event, key, { value });
    host.dispatchEvent(event);
  }
  return { host, tilt, emit, at(t){now=t;} };
}
const rad = Math.PI / 180;
const close = (actual, expected, tolerance = 1e-6) =>
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} vs ${expected}`);

// Generate device readings for a physical screen-edge tilt and holding pitch.
function pose(bank, pitch, screenAngle) {
  const rightUp = -Math.sin(bank * rad);
  const topUp = Math.cos(bank * rad) * Math.sin(pitch * rad);
  const z = Math.cos(bank * rad) * Math.cos(pitch * rad);
  const x = rightUp * Math.cos(screenAngle * rad) + topUp * Math.sin(screenAngle * rad);
  const y = topUp * Math.cos(screenAngle * rad) - rightUp * Math.sin(screenAngle * rad);
  return { beta: Math.asin(y) / rad, gamma: Math.atan2(-x, z) / rad };
}

test('screen-relative tilt is proportional from a comfortable grip in either landscape and portrait', async () => {
  for (const angle of [0, 90, 180, 270, -90]) {
    for (const pitch of [0, 43, 83]) {
      const { tilt, host, emit } = setup();
      host.screen.orientation.angle = angle;
      await tilt.start();
      const tip = (bank) => emit('deviceorientation', pose(bank, pitch, angle));
      tip(7);
      assert.equal(tilt.status, 'ready');
      for (const [offset, expected] of [[-50, -1], [-19, -0.5], [1.8, 0], [11, 0.25], [27, 0.75], [43, 1]]) {
        tip(7 + offset);
        close(tilt.value, expected);
      }
      tip(7);
      close(tilt.value, 0);
      tilt.stop();
    }
  }
});

test('recenter works without a fresh event; rotating the screen and resuming establish new neutral positions', async () => {
  const { tilt, host, emit } = setup();
  await tilt.start();
  emit('deviceorientation', { beta: 0, gamma: 0 });
  emit('deviceorientation', { beta: 0, gamma: 25 });
  assert.ok(tilt.value > 0.6);
  tilt.calibrate();
  close(tilt.value, 0);
  emit('deviceorientation', { beta: 0, gamma: 25 });
  close(tilt.value, 0);
  emit('deviceorientation', { beta: 0, gamma: 0 });
  assert.ok(tilt.value < -0.6);
  host.screen.orientation.angle = 90;
  host.screen.orientation.dispatchEvent(new Event('change'));
  close(tilt.value, 0);
  emit('deviceorientation', { beta: 12, gamma: 35 });
  close(tilt.value, 0);
  emit('deviceorientation', { beta: 31, gamma: -35 });
  close(tilt.value, 0.5);
  tilt.stop();
  emit('deviceorientation', { beta: -40, gamma: 0 });
  close(tilt.value, 0);
  await tilt.start();
  emit('deviceorientation', { beta: -20, gamma: 0 });
  close(tilt.value, 0);
});

test('empty sensor events fall back to gravity, and late valid orientation takes over without resetting a held turn', async () => {
  const { tilt, host, emit } = setup();
  await tilt.start();
  emit('deviceorientation', { beta: null, gamma: null });
  emit('devicemotion', { accelerationIncludingGravity: { x: null, y: 0, z: 0 } });
  host.timeout();
  assert.equal(tilt.status, 'unavailable');
  function gravity(bank, timeStamp, length = 9.81) {
    emit('devicemotion', { timeStamp, accelerationIncludingGravity:
      { x: -length * Math.sin(bank * rad), y: 0, z: length * Math.cos(bank * rad) } });
  }
  gravity(4, 10);
  assert.equal(tilt.status, 'ready');
  for (let t = 30; t < 1200; t += 20) gravity(23, t);
  close(tilt.value, 0.5, 0.0001);
  gravity(-45, 1200, 20);
  close(tilt.value, 0.5, 0.0001);
  emit('deviceorientation', { beta: 0, gamma: 23 });
  gravity(-35, 1500);
  close(tilt.value, 0.5);
  emit('deviceorientation', { beta: 0, gamma: 4 });
  close(tilt.value, 0);
});

test('permission gates listen only in the current race and allow a user-initiated retry', async () => {
  const { tilt, host, emit } = setup();
  let resolve, calls = 0;
  host.DeviceOrientationEvent.requestPermission = () => {
    calls++;
    return new Promise(done => { resolve = done; });
  };
  host.DeviceMotionEvent.requestPermission = async ()=>'denied';
  const first = tilt.start();
  assert.equal(calls, 1);
  resolve('denied');
  await first;
  assert.equal(tilt.status, 'denied');
  emit('deviceorientation', { beta: 0, gamma: 25 });
  close(tilt.value, 0);
  await tilt.start();
  assert.equal(calls, 1);
  const retry = tilt.start(true);
  tilt.stop();
  resolve('granted');
  await retry;
  assert.equal(host.timeout, null);
  await tilt.start();
  assert.equal(calls, 2);
  emit('deviceorientation', { beta: 0, gamma: 0 });
  assert.equal(tilt.status, 'ready');
  host.isSecureContext = false;
  await tilt.start();
  assert.equal(tilt.status, 'insecure');
  assert.equal(host.timeout, null);
});


test('a frozen orientation cannot suppress changing gravity, even if the browser keeps repeating its initial pose', async()=>{
  const {tilt,emit,at}=setup();
  await tilt.start();
  const gravity=(bank,t)=>emit('devicemotion',{timeStamp:t,accelerationIncludingGravity:{
    x:-9.81*Math.sin(bank*rad),y:0,z:9.81*Math.cos(bank*rad)}});
  emit('deviceorientation',pose(0,0,0));
  for(let t=20;t<=1600;t+=20) {
    at(t);gravity(t<600 ? 0 : 25,t);emit('deviceorientation',pose(0,0,0));
  }
  close(tilt.value,(25-3)/32,.002);
  for(let t=1620;t<3200;t+=20) {at(t);gravity(-25,t);}
  close(tilt.value,-(25-3)/32,.002);
  at(3250);emit('deviceorientation',pose(-24,0,0));close(tilt.value,-21/32);
  tilt.stop();
});

test('absolute-only, gravity-only, and a separately granted motion permission can drive the wheel',async()=>{
  const {host,tilt,emit,at}=setup();
  delete host.DeviceOrientationEvent;
  await tilt.start();emit('deviceorientationabsolute',pose(4,32,0));
  at(30);emit('deviceorientationabsolute',pose(23,32,0));close(tilt.value,.5);
  tilt.stop();host.DeviceOrientationEvent={requestPermission:async()=>'denied'};
  host.DeviceMotionEvent.requestPermission=async()=>'granted';
  await tilt.start(true);
  emit('deviceorientation',pose(0,0,0));assert.equal(tilt.status,'waiting');
  emit('devicemotion',{timeStamp:30,accelerationIncludingGravity:{x:0,y:0,z:9.8}});
  at(400);emit('devicemotion',{timeStamp:400,accelerationIncludingGravity:{x:-4.9,y:0,z:8.487}});
  assert.ok(tilt.value>.80);
  tilt.stop();
});

test('generic gravity sensor fallback starts on silence and releases the sensor on motion recovery or exit',async()=>{
  const {host,tilt,emit,at}=setup();let sensor,stops=0;
  host.GravitySensor=class{
    constructor(options){assert.equal(options.referenceFrame,'device');sensor=this;}
    start(){}
    stop(){stops++;}
  };
  await tilt.start();at(1300);host.timeout();assert.ok(sensor);
  Object.assign(sensor,{x:0,y:0,z:9.81,timestamp:1300});sensor.onreading();
  Object.assign(sensor,{x:4.905,z:8.495,timestamp:2300});at(2300);sensor.onreading();
  assert.ok(tilt.value<-.8);
  emit('devicemotion',{accelerationIncludingGravity:{x:4.905,y:0,z:8.495}});
  assert.equal(stops,1);assert.equal(sensor.onreading,null);
  tilt.stop();assert.equal(host.timeout,null);
});

test('motion can steer while a separate orientation prompt is pending, and embedding restrictions leave sensors off', async()=>{
  const {host,tilt,emit}=setup();
  let finish;
  host.DeviceOrientationEvent.requestPermission=()=>new Promise(resolve=>{finish=resolve;});
  host.DeviceMotionEvent.requestPermission=async()=>'granted';
  const opening=tilt.start();
  await new Promise(resolve=>setImmediate(resolve));
  emit('devicemotion',{timeStamp:0,accelerationIncludingGravity:{x:0,y:0,z:9.81}});
  emit('devicemotion',{timeStamp:650,accelerationIncludingGravity:{x:-4.905,y:0,z:8.495}});
  assert.equal(tilt.status,'ready');assert.ok(tilt.value>.82);
  tilt.stop();finish('granted');await opening;
  assert.equal(tilt.status,'idle');assert.equal(tilt.value,0);
  host.document={permissionsPolicy:{allowsFeature:()=>false}};
  await tilt.start(true);emit('deviceorientation',pose(32,0,0));
  assert.equal(tilt.status,'blocked');assert.equal(tilt.value,0);
});
