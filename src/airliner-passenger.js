import {ArmorFlightState} from './armor-flight.js';

// A walking driver leaves a car behind. The suit IS the player, so the
// driver's foot state, parked car and door animation do not exist for it.
export function airlinerPassenger(race,driver) {
  const p=race.player;
  if(p.car.armor){
    function place(point){
      const {x,y,z,heading}=point;
      const road=race.playerCourse.projectAir(x,z,p.d);
      const flight=new ArmorFlightState(y);
      flight.walkSurface=point.surface??'paving';
      Object.assign(flight.footPosition,{x,y,z});
      Object.assign(p,{x,z,heading,road,d:road.d,lane:road.lane,flight,speed:0,
        sideSpeed:0,yawRate:0,frontAngle:0,buttonHold:0});
      race.steer=0;
    }
    return {
      location(){
        const f=p.flight;
        if(f.boat||f.traversal.busy)return null;
        return {x:p.x,y:f.y,z:p.z,heading:p.heading,flying:!f.landed,
          fast:!f.landed && (Math.hypot(f.vx,f.vz)>8 || Math.abs(f.vy)>3)};
      },
      sample:(x,z,y)=>race.flightSpace.walkSurfaces.sample(x,z,y),
      start:place,
      board(){
        // Silence the thrusters and stop all previous motion while the
        // airliner owns the controls, including boarding from a low hover.
        p.speed=p.yawRate=race.steer=0;
        p.flight=new ArmorFlightState(p.flight.y);
      },
      leave(point){if(point)place(point)},
    };
  }
  if(!driver)return null;
  function stop(){
    driver.foot.speed=0;
    driver.velocity.set(0,0,0);
    driver.footfall=null;
  }
  return {
    location(){
      return driver.state==='walking'&&!driver.inTender&&!driver.usingLatch&&
        !driver.lift&&!driver.traversal.busy ? driver.foot : null;
    },
    sample:(x,z,y)=>driver.surfaces.sample(x,z,y),
    blocked:(x,z,y)=>driver.blockedByVehicle(x,z,y),
    start(point){
      driver.state='walking';driver.t=1;race.revParked=true;
      p.speed=0;driver.initialWalkHeading=point.heading;
      Object.assign(driver.foot,point);
      stop();
    },
    board(){
      driver.foot.boat=null;driver.foot.route=null;
      stop();
      driver.avatar.root.visible=false;
      driver.shadow.mesh.visible=false;
    },
    follow(f){
      Object.assign(driver.foot,{x:f.x,y:f.y,z:f.z,heading:f.heading,speed:0,route:null,d:0});
    },
    leave(point){
      driver.avatar.root.visible=true;
      if(point){
        Object.assign(driver.foot,point);
        driver.initialWalkHeading=point.heading;
      }
      stop();
    },
  };
}
