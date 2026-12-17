import {magnoliaEye} from './magnolia-site.js';
import {limitArcadeCamera} from './ifc-precinct.js';
import {limitPassageCamera} from './financial-passage.js';
import {limitCourtCamera} from './ifc-site.js';
import { limitBundParkingCamera } from './bund-parking.js';
import { garageContains, northBundGarageSite as garage } from './north-bund-garage-site.js';
import { MathUtils, PerspectiveCamera, Quaternion, Spherical, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createFinishCamera } from './finish-camera.js';
import {hotelLocation,hotelUV} from './peace-hotel-plan.js';
import {plazaDistance} from './wukang-place.js';

// Driver eye positions in the grounded, nose-forward coordinate system of each GLB.
const driverEyes = {
  sf90: [-0.35, 0.975, 0.08],
  jesko: [-0.35, 0.93, 0.015],
  812: [-0.395, 1.095, 0.46],
  revuelto: [-0.44, 1.005, 0.1],
};

// Fraction of a camera boom available before it reaches a building on this deck.
function wallClearance(from, eye, walls) {
  const dx = eye.x - from.x, dz = eye.z - from.z;
  const length = Math.hypot(dx, dz);
  if (!walls || length < .1) return 1;
  let limit = 1;
  for (const wall of walls.nearby(from.x, from.z, length + .2)) {
    if (wall.tunnel) continue;
    const ring = wall.ring;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az] = ring[j], [bx, bz] = ring[i];
      const sx = bx - ax, sz = bz - az, cross = dx * sz - dz * sx;
      if (Math.abs(cross) < 1e-8) continue;
      const x = ax - from.x, z = az - from.z;
      const t = (x * sz - z * sx) / cross, u = (x * dz - z * dx) / cross;
      if (t < 0 || t >= limit || u < 0 || u > 1) continue;
      const y = MathUtils.lerp(from.y, eye.y, t);
      if (y >= wall.base - .12 && y <= wall.top + .12) limit = Math.max(.04, t - .15 / length);
    }
  }
  return limit;
}

// Integrate a critically damped camera axis exactly for this frame. Limiting
// the displacement seen by the spring bounds its slew on large pinch steps.
function followOrbitAxis(axis, goal, dt, speedLimit) {
  const omega = 25;
  const error = MathUtils.clamp(axis.value-goal,-2*speedLimit/omega,2*speedLimit/omega);
  const impulse = axis.velocity+omega*error;
  const decay = Math.exp(-omega*dt);
  axis.value += (error+impulse*dt)*decay-error;
  axis.velocity = (axis.velocity-omega*impulse*dt)*decay;
}

// The same mode switch must hide the same cockpit geometry in both eras.
export function setRiderView(rig, mounted, mode) {
  const inside = mode === 'cockpit';
  mounted?.setCockpit(inside);
  if (rig.pilotHead) rig.pilotHead.visible = !inside;
  rig.armor?.setFirstPerson?.(inside);
}

export function createRaceCamera(vehicle, id, canvas, district = null) {
  const camera = new PerspectiveCamera(57, 1, 0.15, 14000);
  const size = vehicle.userData.car.dimensions;
  const bike = vehicle.userData.car.bike;
  const armor = vehicle.userData.car.armor;
  const eye = vehicle.userData.car.driverEye || driverEyes[id] ||
    [-size.x * 0.17, size.y * 0.79, size.z * 0.043];
  const seat = new Vector3(...eye);
  const orbitTarget = new Vector3(0, size.y * 0.47, 0);
  // The X2 orbit translates with the craft but keeps its own level reference.
  let flightOrbitFrame;
  const orbitEye = new PerspectiveCamera();
  const boom = new Spherical(), localOffset = new Vector3();
  const radius = {value:0,velocity:0}, polar = {value:0,velocity:0}, yaw = {value:0,velocity:0};
  const look = new Vector3(),
    nextLook = new Vector3(),
    nextPos = new Vector3();
  const previousCenter = new Vector3(),
    translation = new Vector3();
  const footEye = new PerspectiveCamera(), footTarget = new Vector3(), footPosition = new Vector3();
  const garageTarget = new Vector3();
  const footLook = new PerspectiveCamera(), up = new Vector3(0, 1, 0);
  let hotelView=0;
  let mode = 'chase',
    controls,
    footControls, followingDriver = false,
    paused = false,
    cut = true,
    orbitStarted = false, finishCamera;

  function detachOrbit() {
    controls?.dispose();
    controls = null;
    canvas.classList.remove('orbit-camera');
  }

  function attachOrbit() {
    if (!orbitStarted) {
      orbitEye.position.set(
        0,
        camera.aspect < 0.9 ? 2.65 : 2.1,
        armor ? 3.7 : camera.aspect < 0.9 ? 8 : 6.5,
      );
      orbitStarted = true;
    }
    controls = new OrbitControls(orbitEye, canvas);
    controls.target.copy(orbitTarget);
    controls.enablePan = false;
    controls.rotateSpeed = 0.75;
    controls.minPolarAngle = MathUtils.degToRad(8);
    controls.maxPolarAngle = MathUtils.degToRad(91);
    controls.minDistance = Math.hypot(size.x, size.z) / 2 + 0.14;
    controls.maxDistance = 18;
    controls.update();
    canvas.classList.add('orbit-camera');
  }

  function setMode(next) {
    if (next === mode) return;
    detachOrbit();
    mode = next;
    cut = true;
    if (mode === 'manual' && !paused && !followingDriver) attachOrbit();
  }

  function attachFootOrbit() {
    footControls = new OrbitControls(footEye, canvas);
    footControls.enablePan = false;
    footControls.rotateSpeed = .72;
    footControls.minDistance = 1.65;
    footControls.maxDistance = 8;
    footControls.minPolarAngle = .19;
    footControls.maxPolarAngle = Math.PI * .54;
    footControls.update();
    canvas.classList.add('orbit-camera');
  }

  function detachFootOrbit() {
    footControls?.dispose();
    footControls = null;
    canvas.classList.remove('orbit-camera');
  }

  let hiddenWalker;
  function update(race, dt, driver, walls,apronView=0) {
    if(hiddenWalker){hiddenWalker.visible=true;hiddenWalker=null;}
    const p = race.player,
      center = vehicle.position,
      portrait = camera.aspect < 0.9;
    // Moving directly between two pedestrian destinations doesn't toggle parked.
    if (!!driver?.parked !== followingDriver || (followingDriver && driver?.initialWalkHeading != null)) {
      followingDriver = !!driver?.parked;
      if (followingDriver) {
        detachOrbit();
        if (footControls) detachFootOrbit();
        if(driver.initialWalkHeading!=null){
          const distance=driver.initialOrbitDistance;
          driver.initialOrbitDistance=null;
          footEye.position.set(0,driver.initialOrbitY??1.18,distance?distance/(portrait?1.2:1):3.86).applyAxisAngle(up,-driver.initialWalkHeading);
          driver.initialOrbitY=null;
          driver.initialWalkHeading=null;
        }else footEye.position.set(driver.door.side * 3.55, 1.25, 3.35).applyAxisAngle(up, -p.heading);
        if (!paused) attachFootOrbit();
      } else {
        detachFootOrbit();
        if (!paused && mode === 'manual') attachOrbit();
      }
      cut = true;
    }
    let fov,insideStair=false;
    if (mode === 'cockpit') {
      camera.position
        .copy(seat)
        .applyQuaternion(vehicle.quaternion)
        .add(center);
      if (driver && !followingDriver) driver.avatar.getEyePoint(camera.position);
      armor?.getEye?.(camera.position);
      if (armor) camera.rotation.set(0,-p.heading,0,'YXZ');
      else {
        camera.quaternion.copy(vehicle.quaternion);
        camera.rotateX(-0.045);
      }
      fov = (portrait ? 75 : 67) + (race.boosting ? 4 : 0);
    } else if (mode === 'manual') {
      // Touch and wheel events set the requested framing. Sample the moving
      // camera itself for both picture and sound, including between gestures.
      boom.setFromVector3(localOffset.copy(orbitEye.position).sub(orbitTarget));
      if (cut || !radius.value) {
        radius.value=boom.radius; polar.value=boom.phi; yaw.value=boom.theta;
        radius.velocity=polar.velocity=yaw.velocity=0;
      } else {
        const turn=Math.atan2(Math.sin(boom.theta-yaw.value),Math.cos(boom.theta-yaw.value));
        followOrbitAxis(radius,boom.radius,dt,22);
        followOrbitAxis(polar,boom.phi,dt,5);
        followOrbitAxis(yaw,yaw.value+turn,dt,5);
      }
      if (id === 'xpeng-x2' && !flightOrbitFrame) {
        flightOrbitFrame = new Quaternion().setFromAxisAngle(up, -p.heading);
      }
      const orbitFrame = flightOrbitFrame ?? vehicle.quaternion;
      camera.position.setFromSphericalCoords(radius.value,polar.value,yaw.value)
        .add(orbitTarget).applyQuaternion(orbitFrame).add(center);
      const roadHeight = p.flight?.floor ?? (
        p.road.y +
        p.road.grade *
          ((camera.position.x - center.x) * p.road.tx +
            (camera.position.z - center.z) * p.road.tz));
      camera.position.y = Math.max(camera.position.y, roadHeight + 0.2);
      look.copy(orbitTarget).applyQuaternion(orbitFrame).add(center);
      camera.lookAt(look);
      fov = portrait ? 62 : 55;
    } else {
      // Keep the full rotor span in frame on narrow phones and show the cabin
      // closer on wide displays, using the model dimensions in world metres.
      const wide=armor && p.flight.landed?apronView:0;
      const follow = armor ? (portrait ? 4 : 3.15)+3.8*wide+Math.min(2.15,Math.abs(p.speed)*.013) : p.flight
        ? Math.max(7.8, size.z * .44 + size.x / (2 * camera.aspect * Math.tan(MathUtils.degToRad(31)) * .88))
        : bike ? (portrait ? 4.9 : 4.1) : (portrait ? 8 : 6.5);
      const height = armor ? (p.flight.landed ? 1.57 : 1.8) : p.flight ? .5 + follow * .29 : bike ? (portrait ? 2.0 : 1.72) : (portrait ? 2.65 : 2.1);
      const grade = p.flight ? 0 : p.road.grade;
      const back = follow + (race.boosting ? 0.6 : 0),
        ahead = armor ? (p.flight.landed ? .8 : 3.1) : portrait ? 9 : 10.3;
      const travelHeading = p.heading + 0.85 * (p.rearSlip ?? 0);
      const forwardX = Math.sin(travelHeading),
        forwardZ = -Math.cos(travelHeading);
      nextPos.set(
        center.x - forwardX * back,
        center.y -
          grade * back +
          height + .43*wide +
          Math.abs(p.speed) * 0.0018,
        center.z - forwardZ * back,
      );
      nextLook.set(
        center.x + forwardX * ahead,
        center.y + grade * ahead + (portrait ? 1.14 : 1.07)+1.22*wide,
        center.z + forwardZ * ahead,
      );
      if (cut) {
        camera.position.copy(nextPos);
        look.copy(nextLook);
      } else {
        translation.subVectors(center, previousCenter);
        camera.position.add(translation).lerp(nextPos, -Math.expm1(-dt * 4.8));
        look.add(translation).lerp(nextLook, -Math.expm1(-dt * 6));
      }
      camera.lookAt(look);
      fov =
        (portrait ? 62 : 57) +
        (race.boosting ? 10 : Math.min(4, Math.abs(p.speed) * 0.045));
    }
    if (followingDriver) {
      // Keep both the sill and the driver's shoes in view during transfers.
      // The orbit remains in world space so turning the walker never steers the camera.
      const t = driver.t, mix = mode === 'cockpit' ? 1 : driver.cameraMix;
      footTarget.copy(center).lerp(driver.avatar.root.position, .36 + .64 * t);
      footTarget.y += .70 + .28 * t;
      const inLobby=!district && driver.onFoot && driver.foot.y<4 && !!hotelLocation(driver.foot.x,driver.foot.z);
      const entry=!district && driver.onFoot && driver.foot.y<2 && Math.abs(footTarget.x+1083)<35 &&
        Math.abs(footTarget.z+1654)<20 && Math.abs(hotelUV(footTarget.x,footTarget.z)[1])<10;
      const plaza=!district && driver.onFoot && driver.foot.y<2?1-MathUtils.smoothstep(plazaDistance(footTarget.x,footTarget.z),8,22):0;
      const level = inLobby ? 1 : entry ? .6 : .68*plaza;
      hotelView=MathUtils.lerp(hotelView,level,cut?1:-Math.expm1(-4*dt));
      if(footControls)footControls.maxPolarAngle=Math.PI*(.54+.17*hotelView);
      footTarget.y+=.59*hotelView;
      footPosition.copy(footEye.position).multiplyScalar(portrait ? 1.2 : 1).add(footTarget);
      footPosition.y-=.85*hotelView+.56*plaza;
      if(inLobby)footPosition.y=Math.min(footPosition.y,7.17);
      footPosition.y = Math.max(footTarget.y - .56, footPosition.y);
      footPosition.lerp(footTarget, 1 - wallClearance(footTarget, footPosition, walls));
      if(!district&&driver.onFoot){
        limitCourtCamera(driver.foot,footTarget,footPosition);
        limitArcadeCamera(driver.foot,footTarget,footPosition);
        limitPassageCamera(driver.foot,footTarget,footPosition);
        insideStair=!driver.lift&&magnoliaEye(driver.foot,footTarget,footPosition);
      }
      footLook.position.copy(footPosition);
      // Allow an upward drag to reveal the skylight without putting the
      // orbit camera below the marble floor or lifting the player.
      footTarget.y+=hotelView*Math.max(0,-footEye.position.y)*1.68+.72*plaza;
      footLook.lookAt(footTarget);
      camera.position.lerp(footPosition, mix);
      camera.quaternion.slerp(footLook.quaternion, mix);
      fov = MathUtils.lerp(fov, (portrait ? 63 : 54)+15*hotelView, mix);
    }
    const road = followingDriver && driver.onFoot ? driver.foot.route : race.playerCourse ?? race.course;
    const station = followingDriver && driver.onFoot ? driver.foot.d : p.d;
    let tunnel = road?.inUnderpass?.(station);
    // A pedestrian's nearest road is also used for the street label.
    // At Dishui Garden that can be the Xinjian bore under the lawn.
    // Only constrain the orbit when the walker is on the tunnel level.
    if(tunnel && followingDriver && driver.onFoot){
      const bed=road.at(station),[left,right]=road.roadEdges(station);
      const offset=(driver.foot.z-bed.z)*bed.tx-(driver.foot.x-bed.x)*bed.tz;
      if(driver.foot.y<bed.y-.35 || driver.foot.y>bed.y+.85 || offset<left-1 || offset>right+1)tunnel=null;
    }
    if ((mode !== 'cockpit' || followingDriver) && tunnel && (!p.flight || center.y < p.road.y+tunnel.clearance && Math.abs(p.lane)<12)) {
      const base = road.at(station);
      const d = station + (camera.position.x-base.x)*base.tx + (camera.position.z-base.z)*base.tz;
      if (d >= tunnel.covered[0] && d <= tunnel.covered[1]) {
        const bed = road.at(d), [left,right] = road.roadEdges(d);
        const lane = (camera.position.z-bed.z)*bed.tx - (camera.position.x-bed.x)*bed.tz;
        const shift = MathUtils.clamp(lane,left+0.18,right-0.18)-lane;
        camera.position.x -= bed.tz * shift;
        camera.position.z += bed.tx * shift;
        camera.position.y = MathUtils.clamp(camera.position.y, bed.y+0.18, bed.y+tunnel.clearance-0.20);
        camera.lookAt(followingDriver ? footTarget : look);
      }
    }
    const focus = followingDriver ? footTarget : center;
    if (!district && (mode !== 'cockpit' || followingDriver) && focus.y < garage.floorY+4 &&
        Math.abs(focus.x-garage.origin[0])<26 && Math.abs(focus.z-garage.origin[1])<28) {
      garageTarget.copy(focus);
      if (!followingDriver) garageTarget.y += size.y*.55;
      const available = wallClearance(garageTarget,camera.position,walls);
      camera.position.lerp(garageTarget,1-available);
      if (garageContains(camera.position.x,camera.position.z))
        camera.position.y = Math.min(camera.position.y,garage.camera.maxY);
      camera.lookAt(followingDriver ? footTarget : look);
    }
    if (!district && (mode !== 'cockpit' || followingDriver) && limitBundParkingCamera(camera.position,focus))
      camera.lookAt(followingDriver ? footTarget : look);
    if (district && (followingDriver || mode !== 'cockpit')) {
      garageTarget.copy(focus);
      if (!followingDriver) garageTarget.y+=size.y*.5;
      district.clip(camera,garageTarget,followingDriver?footTarget:look,
        followingDriver?1.17:armor?1.56:Math.max(size.z*.55,Math.hypot(size.y,size.x)*.72),followingDriver);
    }
    if(insideStair){
      const {x,y,z}=driver.foot;
      const planar=Math.max(.01,Math.hypot(footEye.position.x,footEye.position.z));
      const slope=MathUtils.clamp(.035-footEye.position.y/planar,-.92,.45);
      camera.position.set(x,y+1.604,z);
      camera.lookAt(x-footEye.position.x/planar,y+1.604+slope,z-footEye.position.z/planar);
      if(driver.avatar.root.visible){
        hiddenWalker=driver.avatar.root;hiddenWalker.visible=false;
      }
      fov=portrait?88:73;
    }
    if(driver?.lift){
      driver.lift.view(camera);
      fov=portrait?86:76;
    }
    previousCenter.copy(center);
    camera.near = insideStair || mode === 'cockpit' && !followingDriver ? 0.055 : 0.15;
    camera.fov = cut
      ? fov
      : MathUtils.lerp(camera.fov, fov, -Math.expm1(-dt * 4));
    camera.updateProjectionMatrix();
    cut = false;
  }

  return {
    camera,
    update,
    updateFinish(player, elapsed, walls, course, racers, previewAt) {
      if (!finishCamera) {
        paused = true;
        detachOrbit();
        detachFootOrbit();
        finishCamera = createFinishCamera(camera, vehicle, wallClearance);
      }
      return finishCamera(player, elapsed, walls, course, racers, previewAt);
    },
    setMode,
    // Only pass the requested local orbit between eras. The camera's last
    // world position may have been shortened by a wall or by a door transfer.
    rememberOrbit(cache) {
      if (!orbitStarted) return;
      // The rotorcraft keeps a level, world-fixed orbit while yawing. Copy
      // its reference frame too when another map spawns it on a new heading.
      cache.set(id, {eye:orbitEye.position.toArray(),frame:flightOrbitFrame?.toArray()});
    },
    restoreOrbit(cache) {
      const saved = cache.get(id);
      if (!saved) return;
      orbitEye.position.fromArray(saved.eye);
      flightOrbitFrame = saved.frame && new Quaternion().fromArray(saved.frame);
      orbitStarted = cut = true;
      controls?.update();
    },
    reset() { cut = true; },
    walkHeading() { return Math.atan2(-footEye.position.x, footEye.position.z); },
    pause() {
      if (paused) return;
      paused = true;
      detachOrbit();
      detachFootOrbit();
    },
    resume() {
      if (!paused) return;
      paused = false;
      finishCamera = null;
      if (followingDriver) attachFootOrbit();
      else if (mode === 'manual') attachOrbit();
    },
    dispose() { detachOrbit(); detachFootOrbit(); },
  };
}
