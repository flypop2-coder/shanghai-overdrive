import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { createVesselTender } from '../src/vessel-tender.js';

const a={x:0,y:2.1,z:-.2,edgeX:.8,edgeZ:0,nx:1,nz:0};
const b={x:94,y:5,z:22,edgeX:91,edgeZ:22,nx:-1,nz:0};

test('the transfer carries feet continuously from the quay onto the tender and onto a moving deck',()=>{
  const scene=new Scene(),ride=createVesselTender(scene);
  const [root]=scene.children,boat=root.getObjectByName('敞式接驳艇');
  let last;
  for(let k=0;k<=1000;k++){
    const t=k/1000, deck={...b,z:b.z+4*t,edgeZ:b.edgeZ+4*t};
    const feet=ride.move(a,deck,t,-.4);
    if(!k) assert.deepEqual([feet.x,feet.y,feet.z],[a.x,a.y,a.z]);
    if(k===1000) assert.deepEqual([feet.x,feet.y,feet.z],[deck.x,deck.y,deck.z]);
    if(last) assert.ok(Math.hypot(feet.x-last.x,feet.y-last.y,feet.z-last.z)<.27);
    if(t>=.13 && t<=.87){
      assert.equal(feet.x,boat.position.x);
      assert.equal(feet.z,boat.position.z);
      assert.ok(Math.abs(feet.y-boat.position.y-.55)<1e-8);
    }
    const heading=boat.rotation.y;
    const halfFootprint=1.1*Math.abs(Math.cos(heading))+3.15*Math.abs(Math.sin(heading));
    assert.ok(boat.position.x-halfFootprint>=a.edgeX);
    assert.ok(boat.position.x+halfFootprint<=b.edgeX);
    last=feet;
  }
  ride.hide(); assert.equal(root.visible,false);
  ride.move(b,a,0,-.4); assert.equal(root.visible,true);
  ride.dispose();assert.equal(scene.children.length,0);
});

test('boarding bridge reaches the actual quay and ship heights in both directions',()=>{
  const scene=new Scene(),ride=createVesselTender(scene);
  const plank=scene.children[0].getObjectByName('伸缩登艇跳板');
  for(const [from,to] of [[a,b],[b,a]]) {
    for(const [t,end] of [[.03,from],[.96,to]]) {
      ride.move(from,to,t,.72);
      const endOfRamp=plank.localToWorld(new Vector3(0,0,1));
      assert.ok(endOfRamp.distanceTo(new Vector3(end.x,end.y,end.z))<1e-8);
    }
    ride.move(from,to,.5,.72);assert.equal(plank.visible,false);
  }
  ride.dispose();
});
