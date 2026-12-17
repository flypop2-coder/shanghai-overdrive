import assert from 'node:assert/strict';
import {CityDriveCourse} from '../src/city-network.js';
import {RaceState} from '../src/physics.js';
import {createTestAutopilot} from '../src/test-autopilot.js';
import {startingPose} from '../src/steering.js';
import {cars} from '../src/ui.js';

// Exercise the player's stock steering, route changes and collisions.
// No ambient traffic here. Signals and moving obstacles have separate tests.
export function runAvenueRoutes(main,moves){
  const road=i=>main.road('local-'+i);
  const axle={wheelbase:2.75,rearZ:1.37,frontHalfTrack:.84,rearHalfTrack:.86};
  const car=cars.find(c=>c.id==='812');
  for(const [f,s,t,end,...via]of moves)for(const fast of [false,true]){
    const id=road(t).id;
    const drive=new CityDriveCourse(main,{road:road(f).id,s},{road:id,s:end});
    const race=new RaceState(drive,[car],[axle],drive);
    const spawn=drive.departure(),pilot=createTestAutopilot(race),seen=new Set();
    Object.assign(race.player,startingPose(drive,spawn.s,spawn.lane??0,axle),{heading:spawn.heading});
    for(let step=0;step<210*60;step++){
      race.step(1/60,pilot.inputs(1/60,fast),false);
      seen.add(drive.active.id);
      if(step%4===0&&drive.navigation().left<3&&race.player.speed===0)break;
    }
    const what=[f,t,fast,...seen].join(' ');
    for(const leg of via)assert.ok(seen.has(road(leg).id),what);
    assert.equal(drive.active.id,id,what);
    assert.equal(race.hits,0,what);
    assert.equal(race.player.speed,0,what);
    assert.ok(drive.navigation().left<2.6,what);
  }

}
