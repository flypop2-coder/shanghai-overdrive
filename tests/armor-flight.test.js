import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Mesh, Scene } from 'three';
import { Course } from '../src/course.js';
import { RaceState } from '../src/physics.js';
import { cars } from '../src/ui.js';
import { armorBoots, createFlightSurfaces, createWalkSurfaces, walkSurface } from '../src/walk-surfaces.js';

const suit = cars.find(car=>car.armor);
const street = new Course({points:[[0,0],[0,-18000]],stages:[[0,'测试路']]});
function run(seconds, keys, race, hz=60) {
  for (let i=0;i<Math.round(seconds*hz);i++) race.step(1/hz,keys,false);
}
function game() { return new RaceState(street,[suit],[null]); }

test('walking and running produce alternate distance-timed boot contacts; hover, cruise and sprint remain distinct', () => {
  for (const hz of [30,60,120]) {
    const r=game(), p=r.player, f=p.flight;
    run(.75,{},r,hz);
    assert.ok(f.landed && p.speed===0 && f.stepCount===0);
    const feet=[];
    for (let i=0;i<hz*2;i++) {
      const count=f.stepCount;
      r.step(1/hz,{gas:true},false);
      if (f.stepCount>count) feet.push(f.lastFoot);
    }
    assert.ok(f.landed && Math.abs(p.speed-1.65)<.001 && feet.length>=4);
    assert.ok(feet.every((foot,i)=>!i || foot===-feet[i-1]));
    const walkZ=p.z;
    run(2,{gas:true,run:true},r,hz);
    assert.ok(p.z<walkZ-10 && f.runMix>.9 && Math.abs(p.speed-6)<.001);
    run(2,{ascend:true},r,hz);
    run(1,{},r,hz);
    const altitude=f.y, count=f.stepCount;
    assert.ok(!f.landed && altitude>50 && f.vy===0);
    run(6,{gas:true},r,hz);
    assert.ok(Math.abs(p.speed*3.6-400)<.001 && f.thrust>0 && f.y===altitude);
    run(7,{gas:true,boost:true},r,hz);
    assert.ok(Math.abs(p.speed*3.6-1260)<.001 && f.sprinting && f.stepCount===count);
    run(5,{handbrake:true},r,hz);
    assert.equal(p.speed,0);
    run(12,{descend:true},r,hz);
    assert.ok(f.landed && f.height===0 && f.thrust===0);
    run(1,{gas:true},r,hz);
    assert.ok(p.speed>1 && f.stepCount>count);
  }
});

test('a sprint cannot skip a thin wall; the suit lands on a boot-sized platform and can walk off a low curb', () => {
  const scene=new Scene();
  function slab(cx,cy,cz,w,h,d) {
    const node=walkSurface(new Mesh(new BoxGeometry(w,h,d)));
    node.position.set(cx,cy,cz); scene.add(node);
  }
  slab(30,9.9,0,1,.2,.85);
  slab(30,9.73,-1.6,4,.2,2.7);
  slab(30,90,-3.1,8,80,.06);
  const r=game(), p=r.player, f=p.flight;
  r.flightSpace={surfaces:createFlightSurfaces(scene,()=>false,armorBoots)};
  p.x=30; p.z=0; p.heading=0; f.y=15; f.landed=false;
  run(6,{descend:true},r);
  assert.ok(f.landed && Math.abs(f.y-10)<.001);
  run(1,{gas:true},r);
  assert.ok(p.z < -.7 && Math.abs(f.y-9.83)<.001);
  p.z=0; f.landed=false; f.y=90; f.vz=-350; f.forwardSpeed=350;
  r.step(1/60,{gas:true,boost:true},false);
  assert.ok(p.z> -3 && p.speed===0 && f.message.includes('建筑'));
});

test('dedicated forward thrust is airborne only, reaches Mach 2 without W, and yields to braking or reverse', () => {
  for (const hz of [30,60,120]) {
    const r=game(), p=r.player, f=p.flight;
    run(1,{supersonic:true},r,hz);
    assert.ok(f.landed && !f.supersonicDrive && p.speed===0);
    run(2,{ascend:true},r,hz);
    run(1,{},r,hz);
    run(3,{supersonic:true},r,hz);
    assert.ok(f.supersonicDrive && p.speed>280 && p.speed<300);
    run(5,{supersonic:true},r,hz);
    assert.ok(Math.abs(p.speed-686)<1e-8 && f.thrust===1);
    const z=p.z;
    run(1,{supersonic:true},r,hz);
    assert.ok(Math.abs(z-p.z-686)<1e-5);
    run(2,{ascend:true,supersonic:true},r,hz);
    assert.ok(f.vy>50 && Math.abs(Math.hypot(p.speed,f.vy)-686)<.01);
    run(.5,{gas:true},r,hz);
    assert.ok(!f.supersonicDrive && p.speed<686 && p.speed>600);
    run(8,{supersonic:true,handbrake:true},r,hz);
    assert.ok(!f.supersonicDrive && p.speed===0);
    run(1,{supersonic:true,brakeReverse:true},r,hz);
    assert.ok(!f.supersonicDrive && f.forwardSpeed<0);
  }
});

test('grounded armor uses the walking capsule on flights of stairs, raised ledges and narrow seams', () => {
  for(const hz of [30,120]){
    const scene=new Scene(); scene.userData.walkBase=0;
    const add=(from,to,y)=>{
      const m=walkSurface(new Mesh(new BoxGeometry(4,y+.3,to-from)));
      m.position.set(0,(y-.3)/2,-(from+to)/2);scene.add(m);
    };
    for(let i=0;i<8;i++) add(i*.36,(i+1)*.36,(i+1)*.17);
    add(2.88,3.70,1.36);add(3.82,6,1.36);add(6,12,2.41);
    const r=game(),p=r.player,f=p.flight;
    p.x=0;p.z=.80;p.heading=0;f.y=f.floor=0;
    r.flightSpace={walkSurfaces:createWalkSurfaces({network:{nearby:()=>[]},scene,survey:{extent:[-30,-30,30,30],wet:()=>false}}),
      surfaces:createFlightSurfaces(scene,()=>false,armorBoots)};
    const kinds=new Set(),ys=[];
    for(let frame=0;frame<hz*6;frame++) {
      r.step(1/hz,{gas:true},false);
      assert.ok(f.landed && f.thrust===0);
      const pose=f.traversal.pose;
      if(pose){kinds.add(pose.kind);ys.push(f.y);assert.equal(f.y,pose.rootY);}
      if(p.z< -7.3) break;
    }
    assert.deepEqual([...kinds],['stairs','climb']);assert.ok(ys.length>8);assert.ok(p.z<-7 && Math.abs(f.y-2.41)<.00001);
    run(.3,{},r,hz);p.heading=Math.PI;
    const descending=[];
    for(let frame=0;frame<hz*7;frame++){
      r.step(1/hz,{gas:true,run:true},false);
      if(f.traversal.pose)descending.push(f.traversal.pose.kind);
      if(p.z>.8)break;
    }
    assert.ok(descending.includes('drop')&&descending.includes('stairs'));assert.ok(p.z>.75 && f.y===0);
  }
});

test('jet takeoff interrupts a ground climb at the current physical height',()=>{
  const scene=new Scene();scene.userData.walkBase=0;
  const platform=walkSurface(new Mesh(new BoxGeometry(4,1,6)));
  platform.position.set(30,.5,-3);scene.add(platform);
  const r=game(),p=r.player,f=p.flight;
  p.x=30;p.z=.5;p.heading=0;f.y=f.floor=0;
  r.flightSpace={walkSurfaces:createWalkSurfaces({network:{nearby:()=>[]},scene,survey:{extent:[-90,-90,90,90],wet:()=>false}}),
    surfaces:createFlightSurfaces(scene,()=>false,armorBoots)};
  for(let i=0;i<100 && !(f.traversal.busy && f.y>.2);i++)r.step(1/60,{gas:true},false);
  assert.ok(f.traversal.busy && f.y>.2 && f.y<.85,'climb at '+f.y+' / '+p.z);
  const takeoff=f.y;
  r.step(1/60,{ascend:true},false);
  assert.ok(!f.landed&&!f.traversal.busy&&!f.traversal.pose);
  assert.ok(f.y>takeoff && f.y<takeoff+.05,'takeoff height '+takeoff+' -> '+f.y);
  run(.5,{ascend:true},r);
  assert.ok(f.y>takeoff+2);
});
