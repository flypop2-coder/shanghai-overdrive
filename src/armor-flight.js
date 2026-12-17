import { soundSpeed } from './sound-propagation.js';
import { PedestrianTraversal } from './pedestrian-traversal.js';
import { FlightState, landingGround } from './flight.js';

const clamp = (value,low,high) => Math.min(high,Math.max(low,value));
const approach = (value,target,delta) => value+clamp(target-value,-delta,delta);
export const armorWalkSpeed = 1.65, armorRunSpeed = 6.0;

function forwardInput(keys) {
  return clamp(keys.walkForward || Number(!!keys.gas)-Number(!!(keys.reverse || keys.brakeReverse)),-1,1);
}

export class ArmorFlightState extends FlightState {
  constructor(y) {
    super(y);
    this.groundSpeed = this.runMix = this.thrust = this.stepCount = 0;
    this.stridePhase = -Math.PI*.25;
    this.lastFoot = 1;
    this.walkSurface = 'paving';
    this.traversal = new PedestrianTraversal();
    this.idleSurveyTime=0;
    this.supersonicDrive = false;
    this.footPosition = {x:0,y,z:0};
    this.sprinting = false;
  }
  stride(r, distance, dt) {
    this.runMix += (clamp((Math.abs(this.groundSpeed)-armorWalkSpeed)/(armorRunSpeed-armorWalkSpeed),0,1)-this.runMix)*-Math.expm1(-12*dt);
    if (!distance) return;
    // Phase follows actual distance covered. Both animation and Foley use
    // the same heel strike, even on a curb, against a wall or after a pause.
    const previous = this.stridePhase;
    const stepLength = .775 + (1.41 - .775)*this.runMix;
    this.stridePhase += distance*Math.PI/stepLength;
    const halfCycle = Math.floor(this.stridePhase/Math.PI);
    if (halfCycle === Math.floor(previous/Math.PI)) return;
    this.stepCount++;
    this.lastFoot = halfCycle%2 ? 1 : -1;
    const side = this.lastFoot*.135, ahead = Math.sign(this.groundSpeed)*(.21+.18*this.runMix);
    const sin = Math.sin(r.heading), cos = Math.cos(r.heading);
    const dx = side*cos+ahead*sin, dz = side*sin-ahead*cos;
    this.footPosition.x = r.x+dx; this.footPosition.z = r.z+dz;
    this.footPosition.y = this.y+side*Math.tan(this.groundRoll)+ahead*Math.tan(this.groundPitch)+.025;
  }
  stayGrounded(r, course, space, keys, turn, climb, dt) {
    if (climb>0) {
      this.traversal.reset();
      this.forwardSpeed = this.groundSpeed;
      this.groundSpeed = this.runMix = 0;
      return false;
    }
    const input = forwardInput(keys);
    const steer = this.traversal.busy ? 0 : keys.walkX || turn;
    r.yawRate += (steer*(keys.run ? 2.75 : 2.4)-r.yawRate)*-Math.expm1(-13*dt);
    if(!this.traversal.busy)r.heading += r.yawRate*dt;
    const speed = input*(input<0 ? 1.35 : keys.run ? armorRunSpeed : armorWalkSpeed);
    const old = this.groundSpeed;
    this.groundSpeed = approach(old, speed, dt*(speed === 0 ? 14 : keys.run ? 9 : 6));
    let travel = (old+this.groundSpeed)*.5*dt;
    const sin = Math.sin(r.heading), cos = Math.cos(r.heading);
    const walker=space?.walkSurfaces;
    const previousPose=this.traversal.pose;
    if (walker) {
      const pos={x:r.x,y:this.y,z:r.z};
      const step=this.traversal.move(walker,pos,sin*travel,-cos*travel,dt,{allowActions:input>0&&!this.boat});
      if(step){
        this.idleSurveyTime=0;
        const hit=step.hit;
        this.y=step.y;
        const t=this.traversal.pose;
        const floor=this.traversal.busy && t.advance<t.edge ? t.startY : hit.y;
        this.alignGround({floor,sx:hit.sx??0,sz:hit.sz??0},r.heading);
        this.walkSurface=hit.surface;
        this.boat=hit.boat;
        if(step.x!==r.x || step.z!==r.z){
          r.x=step.x;r.z=step.z;
          r.road=course.projectAir?.(r.x,r.z,r.d) ?? course.project(r.x,r.z,r.d);
          r.d=r.road.d;r.lane=r.road.lane;
        }
        travel=step.distance;
      }else if(Math.abs(travel)>1e-7) {
        this.groundSpeed=travel=0;
      }else if(!this.traversal.pose && (this.idleSurveyTime-=dt)<=0){
        this.idleSurveyTime=.14;
        const here=walker.sample(r.x,r.z,this.y);
        if(here && Math.abs(here.y-this.y)<.32){
          this.alignGround({floor:here.y,sx:here.sx??0,sz:here.sz??0},r.heading);
          this.y=this.floor;this.boat=here.boat;this.walkSurface=here.surface;
        }else if(!here && space.waterAt?.(r.x,r.z)) {
          const below=space.surfaces?.at(r.x,r.z,r.heading,this.y,r.car.width/2,r.car.height,false);
          if(below?.ready && !Number.isFinite(below.floor) && !Number.isFinite(below.edge)){
            this.traversal.reset();this.boat=null;
            return false;
          }
        }
      }
    } else if (Math.abs(travel)>1e-7) {
      const x = r.x+sin*travel, z = r.z-cos*travel;
      const bounds = space?.extent;
      const hit = space?.surfaces?.at(x,z,r.heading,this.y,r.car.width/2,r.car.height,true,undefined,.32);
      const room = !bounds || (x>=bounds[0] && x<=bounds[2] && z>=bounds[1] && z<=bounds[3]);
      let moved = false;
      if (room && !hit?.blocked && hit?.ready!==false) {
        const project = (px,pz) => course.projectAir?.(px,pz,r.d) ?? course.project(px,pz,r.d);
        const road = project(x,z);
        const ground = landingGround(course,road,space,hit ?? {floor:-Infinity,ceiling:Infinity},x,z,this.y,r.car.height);
        const rise = ground.floor-this.y;
        if (!ground.water && rise<=.32 && rise>=-.72 && ground.ceiling>=ground.floor-.015 &&
            !(hit?.edge>ground.floor+.32)) {
          this.alignGround(ground,r.heading);
          this.y = this.floor; this.standingCeiling = ground.ceiling;
          this.walkSurface = hit?.kind === 'grass' ? 'grass' : hit?.kind === 'asphalt' ? 'asphalt' : 'paving';
          r.x = x; r.z = z; r.road = road; r.d = road.d; r.lane = road.lane;
          moved = true;
        } else if (course.projectAir) project(r.x,r.z);
      }
      if (!moved) this.groundSpeed = travel = 0;
    }
    this.height = this.traversal.busy ? Math.max(0,this.y-this.floor) : 0;
    this.vy = this.thrust = 0;
    this.pitch = this.groundPitch; this.roll = this.groundRoll;
    this.sprinting = this.supersonicDrive = false;
    this.forwardSpeed = this.groundSpeed;
    this.vx = sin*this.groundSpeed; this.vz = -cos*this.groundSpeed;
    if(this.traversal.busy){
      this.forwardSpeed = Math.sign(this.groundSpeed || 1)*travel/dt;
      this.vx=sin*this.forwardSpeed;this.vz=-cos*this.forwardSpeed;
    }
    r.speed = Math.abs(this.forwardSpeed);
    const pose=this.traversal.pose;
    // During an automatic action the boot contact belongs to its landing,
    // independent of the residual walking clip's cadence.
    if(pose || previousPose) {
      this.stride(r,0,dt);
      const contact=pose ?? previousPose, touchdown=contact.kind==='stairs' ? .62 : .84;
      const prior=previousPose?.kind===contact.kind && previousPose.lead===contact.lead ? previousPose.phase : 0;
      const finished=!pose && Math.abs(this.y-contact.endY)<.035;
      if((finished || (pose && pose.phase>=touchdown)) && prior<touchdown){
        this.stepCount++;this.lastFoot=contact.lead===0?-1:1;
        this.footPosition.x=r.x;this.footPosition.y=this.floor+.025;this.footPosition.z=r.z;
      }
      if(travel)this.stridePhase+=Math.abs(travel)*Math.PI/(.775+.635*this.runMix);
    } else this.stride(r,Math.abs(travel),dt);
    r.engine.updateThrusters(r.speed,0,dt);
    return true;
  }
  advanceHorizontal(r,keys,turn,dt) {
    const stick = forwardInput(keys), brake = keys.brake || keys.handbrake;
    this.supersonicDrive = !!keys.supersonic && stick>=0 && !brake;
    const input = this.supersonicDrive ? 1 : stick;
    this.sprinting = !!(keys.boost || keys.run) && input>0 && !brake;
    const limit = this.supersonicDrive ? Math.sqrt((2*soundSpeed)**2-this.vy**2) : (this.sprinting ? r.car.sprint : r.car.cruise)/3.6;
    const target = brake ? 0 : input*(input<0 ? 14 : limit);
    const speed = Math.hypot(this.vx,this.vz);
    const yaw = (keys.walkX || turn)*Math.min(clamp(49/Math.max(15,speed),.38,2.35),133/Math.max(1,speed));
    r.yawRate += (yaw-r.yawRate)*-Math.expm1(-10*dt);
    r.heading += r.yawRate*dt;
    const sin = Math.sin(r.heading), cos = Math.cos(r.heading);
    const acceleration = brake ? 100 : this.supersonicDrive ? 97 : !input ? 52 : Math.abs(target)<speed ? 70 : this.sprinting ? 49 : 24;
    const forward = approach(this.forwardSpeed,target,acceleration*dt);
    this.vx = forward*sin; this.vz = -forward*cos;
    this.pitch += (-clamp(this.vy/60,-.36,.36)-this.pitch)*-Math.expm1(-6*dt);
    this.roll += (-clamp(r.yawRate*forward/75,-.68,.68)-this.roll)*-Math.expm1(-6*dt);
  }
  verticalThrust(climb,clearance,dt) {
    const target = climb<0 ? -Math.min(48,1.35+clearance*.94) : climb*60;
    this.vy = approach(this.vy,target,dt*(climb ? 43 : 70));
  }
  updatePropulsion(r,dt) {
    // Vertical and horizontal motion share one airspeed budget, including the
    // first step of a climb while already at the level-flight limit.
    const horizontalLimit = Math.sqrt(Math.max(0,(2*soundSpeed)**2-this.vy**2));
    if (r.speed>horizontalLimit) {
      const scale=horizontalLimit/r.speed;
      this.vx*=scale; this.vz*=scale; this.forwardSpeed*=scale; r.speed=horizontalLimit;
    }
    if (this.landed) this.supersonicDrive = this.sprinting = false;
    this.thrust = this.landed ? 0 : this.supersonicDrive ? 1 : clamp(.32+.30*Math.abs(this.forwardSpeed)/(r.car.cruise/3.6)+.21*this.vy/60+
      (this.sprinting ? .21 : 0),.16,1);
    r.engine.updateThrusters(r.speed,this.thrust,dt);
  }
}
