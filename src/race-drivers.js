import { metadata } from './models.js';
import { CarDriver } from './driver-control.js';
import { createDriverAvatar, createSeatedDriver } from './driver-avatar.js';
import { createDriverDoor, getDriverCabin } from './car-doors.js';
import { createWalkSurfaces, loadWalkSurfaces } from './walk-surfaces.js';
import { createDriverShadow } from './driver-shadow.js';
import { doorwayPassage } from './driver-passage.js';

async function playerDriver(vehicle, race, network, drive, scene, moving, appearance) {
  const results = await Promise.allSettled([
    createDriverDoor(vehicle, race.car.id), createDriverAvatar(appearance), loadWalkSurfaces(),
  ]);
  const failed = results.find(r => r.status === 'rejected');
  if (failed) {
    for (const result of results) if (result.status === 'fulfilled') result.value?.dispose?.();
    throw failed.reason;
  }
  const [door, avatar, survey] = results.map(r => r.value);
  const surfaces = createWalkSurfaces({ network, drive, course: race.course, scene, survey });
  const shadow = createDriverShadow(avatar.root, surfaces, race.course.id === 'bund-lujiazui');
  moving.add(avatar.root, shadow.mesh);
  return new CarDriver({ vehicle, door, avatar, surfaces, race, shadow });
}

export async function mountedDriver(vehicle, car, appearance) {
  const rig = vehicle.userData.car;
  const fit = rig.riderFit;
  let options, x, z;
  if (fit) {
    [x,,z] = fit.seat;
    const pair = ([side,y,forward]) => [-1,1].map(sign=>[sign*Math.abs(side)-x,y,forward-z]);
    options = {seat:1, hipAboveOrigin:fit.seat[1]+.08, feet:pair(fit.foot),
      grips:pair(fit.grip), riderLean:car.id==='zx820rr' ? .83 : .17, headroom:2.5};
  } else {
    const seat = (await metadata(car.id)).cabinSeats[0];
    const model=vehicle.children[0], offset=model.position;
    x=seat.hip[0]+offset.x;
    z=seat.hip[2]+offset.z;
    options={seat:1, hipAboveOrigin:seat.hip[1]+offset.y, floorHeight:seat.floorY+offset.y,
      headroom:seat.innerRoofY+offset.y, wheel:[0,seat.hip[1]+offset.y+.22,-.39]};
    model.getObjectByName('X2_Driver').visible=false;
  }
  const avatar=await createDriverAvatar(appearance);
  avatar.root.position.set(x,0,z);
  vehicle.add(avatar.root);
  avatar.pose(options);
  return avatar;
}

export async function seatRaceDrivers(vehicles, race, network, drive, scene, moving, appearance) {
  const results = await Promise.allSettled(race.racers.map(async (r, index) => {
    const vehicle = vehicles[index];
    if (r.car.armor) return null;
    if (r.car.twoWheeler || r.car.aircraft)
      return index===0 ? mountedDriver(vehicle,r.car,appearance) : null;
    if (index === 0) return playerDriver(vehicle, race, network, drive, scene, moving, appearance);
    const cabin = getDriverCabin(vehicle, r.car.id);
    const [x, y, z] = cabin.seat;
    const wheel = cabin.wheel && [cabin.wheel[0] - x, cabin.wheel[1], cabin.wheel[2] - z];
    const passage = doorwayPassage(cabin, vehicle.userData.car.dimensions.x);
    const occupant = await createSeatedDriver({ hipAboveOrigin: y, wheel, wheelFit:cabin.wheelFit,
      floorHeight: passage.floor, leftPedal: passage.leftPedal,
      headroom: cabin.ceiling ?? vehicle.userData.car.dimensions.y - .055 }, r.car.appearance);
    occupant.root.position.set(x, 0, z);
    vehicle.add(occupant.root);
    vehicle.userData.car.occupant=occupant.root;
    vehicle.userData.car.setDriverSteering=occupant.setSteering;
    return occupant;
  }));
  const dispose = () => {
    for (const r of results) if (r.status === 'fulfilled') r.value?.dispose();
  };
  const failure = results.find(r => r.status === 'rejected');
  if (failure) { dispose(); throw failure.reason; }
  const mounted=race.car.twoWheeler || race.car.aircraft;
  return { player:mounted ? null : results[0].value, mounted:mounted ? results[0].value : null, dispose };
}
