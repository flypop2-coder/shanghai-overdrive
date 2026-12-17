import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Mesh, BoxGeometry } from 'three';
import { createWalkSurfaces, walkSurface } from '../src/walk-surfaces.js';
import { PedestrianTraversal } from '../src/pedestrian-traversal.js';
function world(base=0,wet=()=>false){
  const scene=new Scene();scene.userData.walkBase=base;
  const surface=createWalkSurfaces({network:{nearby:()=>[]},scene,survey:{extent:[-50,-50,50,50],wet}});
  function slab(left,right,bottom,top,width=4,kind='paving'){
    const m=walkSurface(new Mesh(new BoxGeometry(right-left,top-bottom,width)),kind);
    m.position.set((right+left)/2,(top+bottom)/2,0);scene.add(m);return m;
  }
  return {surface,slab,scene};
}
function walker(world,x,y,hz=60) {
  const motion=new PedestrianTraversal(),pos={x,y,z:0},kinds=new Set(),poses=[],dt=1/hz;
  function go(seconds,speed,options){
    for(let i=0;i<Math.round(seconds*hz);i++){
      const p=motion.move(world.surface,pos,speed*dt,0,dt,options);
      if(p){pos.x=p.x;pos.y=p.y;pos.z=p.z;}
      if(motion.pose){kinds.add(motion.pose.kind);poses.push({...motion.pose});}
      assert.ok(Number.isFinite(pos.x+pos.y));
    }
  }
  return {pos,motion,kinds,poses,go};
}
test('a continuous stair flight works both ways at walk and run speeds',()=>{
  for(const hz of [30,120]) for(const speed of [1.6,4.45]){
    const w=world();
    for(let i=0;i<14;i++)w.slab(.34*i,i===13?16:.34*(i+1),-.3,.17*(i+1));
    const a=walker(w,-1,0,hz);
    a.go(6.15/speed,speed);a.go(.4,0);
    assert.ok(a.pos.x>4.5);assert.ok(Math.abs(a.pos.y-2.38)<.001);
    assert.deepEqual([...a.kinds],['stairs']);
    a.go(6.5/speed,-speed);a.go(.4,0);
    assert.ok(a.pos.x<0);assert.equal(a.pos.y,0);
    assert.ok(a.poses.some(p=>p.rise<-.1) && a.poses.some(p=>p.rise>.1));
  }
});
test('walkers keep their footing across narrow mesh seams without bridging open water',()=>{
  for(const axis of ['x','z']){
    const w=world(0,()=>true),a=w.slab(-5,-.06,1.8,2),b=w.slab(.06,5,1.8,2);
    if(axis==='z'){a.rotation.y=b.rotation.y=Math.PI/2;a.position.z=a.position.x;b.position.z=b.position.x;a.position.x=b.position.x=0;}
    assert.ok(Math.abs(w.surface.sample(0,0,2).y-2)<.00001);
    assert.equal(w.surface.sample(axis==='x'?5.05:0,axis==='z'?5.05:0,2),null);
  }
  const w=world(0,()=>true);w.slab(-5,0,1.8,2);w.slab(.52,5,1.8,2);
  const a=walker(w,-1,2);a.go(2,1.65);assert.ok(a.pos.x<.02);
  for(const direction of [-1,1]){
    const seam=world();seam.slab(-5,-.105,-.25,.64);seam.slab(.105,5,-.25,.64);
    const cross=walker(seam,-direction*1.5,.64);cross.go(2,direction*1.5);
    assert.ok(cross.pos.x*direction>1 && Math.abs(cross.pos.y-.64)<.001);
    assert.equal(cross.kinds.size,0);
  }
  const overhang=world();overhang.slab(-4,4,1.20,1.35);
  assert.equal(overhang.surface.recover(0,0,0),null);
  const crack=world();crack.slab(-5,-.07,.80,.92);crack.slab(.07,5,.80,.92);
  const trapped=walker(crack,0,0);trapped.go(1.1,1.2);assert.ok(trapped.pos.x>.5 && Math.abs(trapped.pos.y-.92)<.01);
});
test('a hop or hand-assisted mantle commits to a stable top and finishes after input release',()=>{
  for(const [h,kind] of [[.54,'hop'],[1.14,'climb']]){
    const w=world();w.slab(0,5,-.25,h);
    const a=walker(w,-1,0);
    for(let n=0;n<75 && !a.motion.busy;n++)a.go(1/60,1.6);
    assert.ok(a.motion.busy,kind);a.go(2,0);
    assert.ok(a.kinds.has(kind));assert.ok(a.pos.x>.23 && Math.abs(a.pos.y-h)<.001);
    assert.ok(a.poses.some(p=>p.phase>.1 && p.phase<.5 && p.rootY>0 && p.advance<.03));
    if(h<1){a.go(2,-1.65);assert.ok(a.kinds.has('drop'));assert.ok(a.pos.x<-.5&&a.pos.y===0);}
  }
});
test('climbing requires a reachable clear platform with room for the boots and head',()=>{
  for(const obstacle of ['tall','beam','rail','narrow','traffic','stream']){
    const w=world();
    w.slab(0,5,-.1,obstacle==='tall'?1.9:.91,obstacle==='narrow'?.09:4,obstacle==='rail'?'barrier':'paving');
    if(obstacle==='beam') w.slab(-1,2,2.23,2.50);
    if(obstacle==='stream')w.scene.userData.walkReady=x=>x<.1;
    const a=walker(w,-1,0);a.go(2,2,{blocked:obstacle==='traffic'?x=>x>.12:undefined});
    assert.ok(a.pos.x<0 && a.pos.y===0,obstacle+' '+JSON.stringify(a.pos));assert.ok(!a.kinds.has('climb'));
  }
});
test('a tile replacement can recover a recent clear footprint without crossing a new wall',()=>{
  for(const fenced of [false,true]){
    const w=world(0,()=>true);
    w.slab(-4,0,1.9,2);const temporary=w.slab(0,1.5,1.9,2);
    const a=walker(w,-1,2);a.go(1.2,1);
    w.scene.remove(temporary);
    if(fenced)w.slab(.04,.07,1.8,4,3,'barrier');
    const before=a.pos.x;a.go(.30,1);
    if(fenced)assert.ok(Math.abs(a.pos.x-before)<.001);
    else assert.ok(a.pos.x<=.001 && a.pos.x>-.60 && Math.abs(a.pos.y-2)<1e-5);
  }
});
