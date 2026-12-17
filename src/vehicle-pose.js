import { MathUtils } from 'three';
import { spinWheels, spinRotors } from './models.js';
const {clamp}=MathUtils;

// Both eras display the solver's rack angle, body roll and flight pose.
export function applyVehiclePose(o,r,dt,sole,playerShadow){
  o.position.set(r.x,r.flight?.y ?? (r.road.y+.035),r.z);
  o.rotation.order = 'YXZ';
  o.rotation.y = -r.heading;
  if (r.flight) {
    const rig = o.userData.car;
    if (rig.armor) {
      const ground = r.flight.landed;
      const blend = dt>0 ? -Math.expm1(-18*dt) : 1;
      o.rotation.x += ((ground ? r.flight.groundPitch : 0)-o.rotation.x)*blend;
      o.rotation.z += ((ground ? r.flight.groundRoll : 0)-o.rotation.z)*blend;
      rig.armor.update(dt,r.flight,r.speed,sole);
    } else {
      o.rotation.x = r.flight.pitch;
      o.rotation.z = r.flight.roll;
      spinRotors(rig, r.engine, dt);
    }
    return;
  }
  o.rotation.x = Math.atan(
    r.road.grade * Math.cos(r.heading - r.road.heading),
  );
  if (r.car.twoWheeler) {
    const lean = -clamp(Math.atan(r.yawRate * r.speed / 9.81), -0.60, 0.60);
    o.rotation.z += (lean - o.rotation.z) * -Math.expm1(-dt * 9);
  } else o.rotation.z = clamp(r.yawRate * r.speed * 0.0012, -0.045, 0.045);
  // A sprung body rolls in a corner, the road beneath its wheels does not.
  if (playerShadow) playerShadow.rotation.z = -o.rotation.z;
  spinWheels(o, r.speed, r.frontAngle, dt);
  if(r.runout) o.userData.car.setFinishBrake?.(!!r.runout.braking);
  o.userData.car.setDriverSteering?.(r.frontAngle);
}
