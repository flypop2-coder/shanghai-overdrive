import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Group,Vector3} from 'three';
import {createHuangpuTraffic} from '../src/huangpu-traffic.js';
import {waterTest} from '../src/flight.js';

const survey=JSON.parse(readFileSync(new URL('../dist/assets/city-world/flight-water.json',import.meta.url)));
const wet=new Map(Object.entries(survey.tiles).map(([key,polygons])=>[key,waterTest(polygons)]));
const isWater=(x,z)=>wet.get(Math.floor(x/survey.size)+'_'+Math.floor(z/survey.size))?.(x,z);
const eye={x:-200,y:30,z:-1390};

test('river launches and both edges of the turning wakes stay inside the actual Huangpu water polygons',()=>{
  const scene=new Group(),traffic=createHuangpuTraffic(scene),fleet=scene.children[0];
  try{
    for(let t=0;t<2450;t+=6){
      traffic.update(t,.65,Math.cos(t/400),eye);
      for(let j=0;j<4;j+=2) {
        const boat=fleet.children[j],wake=fleet.children[j+1],{x,z}=boat.position;
        assert.ok(isWater(x,z)); assert.equal(boat.position.y,.65);
        // Move the observer to the vessel so its wake is written even at the far turn.
        traffic.update(t,.65,Math.cos(t/400),boat.position);
        const pos=wake.geometry.attributes.position;
        for(let i=0;i<pos.count;i++) assert.ok(isWater(pos.getX(i),pos.getZ(i)),[t,j,i]);
        const bowX=(pos.getX(0)+pos.getX(1))/2,bowZ=(pos.getZ(0)+pos.getZ(1))/2;
        assert.ok(Math.abs(Math.hypot(bowX-x,bowZ-z)-19.5)<.002);
      }
    }
  } finally {traffic.dispose();}
  assert.equal(scene.children.length,0);
});

test('absolute river traffic time, night lighting, and offscreen culling agree through scene changes',()=>{
  const scene=new Group(),traffic=createHuangpuTraffic(scene),fleet=scene.children[0];
  const vessel=fleet.children[0],wake=fleet.children[1];
  traffic.update(40,-1,0,eye);
  const p=vessel.position.clone();
  traffic.update(41,-1,0,eye);
  const d=vessel.position.distanceTo(p);
  assert.ok(d>2.5 && d<4.2);
  traffic.update(5000,-1,0,new Vector3(-23000,20,0));
  assert.equal(fleet.visible,false);
  traffic.update(40,.62,0,eye);
  assert.equal(vessel.position.x,p.x);
  assert.equal(vessel.position.z,p.z);
  assert.equal(vessel.position.y,.62);
  traffic.setNight(true);
  assert.equal(wake.material.uniforms.night.value,1);
  assert.ok(vessel.children.some(o=>o.material.emissiveIntensity>0 && o.material.emissive.getHex()!==0));
  traffic.dispose();
});

test('large freighters clear both banks on a full circuit and do not overrun other vessels',()=>{
  const scene=new Group(), traffic=createHuangpuTraffic(scene), fleet=scene.children[0];
  const ships=fleet.children.filter(o=>o.userData.vesselType);
  assert.equal(new Set(ships.map(s=>s.userData.vesselType)).size,7);
  const tow=ships.find(s=>s.userData.vesselType==='cargo-pusher');
  tow.add(new Group()); // stand in for the loaded mesh to activate its real wake surface
  const wake=fleet.children[fleet.children.indexOf(tow)+1];
  // At 3–4 m/s this duration covers the outbound and return runs and both turns.
  for(let t=0;t<16000;t+=2){
    traffic.update(t,-1,.7,eye);
    const {x,z}=tow.position, dx=Math.sin(tow.rotation.y), dz=Math.cos(tow.rotation.y);
    for(const s of [-43,0,43]) for(const w of [-7,7])
      assert.ok(isWater(x+s*dx+w*dz,z+s*dz-w*dx), 'hull corner at '+[t,x,z]);
    if(t%8===0){
      traffic.update(t,-1,.7,tow.position);
      const points=wake.geometry.getAttribute('position');
      for(let i=0;i<points.count;i++) assert.ok(isWater(points.getX(i),points.getZ(i)),'tow wake at '+[t,i]);
    }
    // Circumscribed hulls also cover oblique encounters at the turns.
    if(t%14===0) for(let i=0;i<ships.length;i++) for(let j=0;j<i;j++){
      const a=ships[i], b=ships[j];
      assert.ok(a.position.distanceTo(b.position)>(a.userData.vesselLength+b.userData.vesselLength)/2+3,
        'overlapping ships at '+[t,i,j]);
    }
  }
  traffic.dispose();
});

test('ship assets load once per class, catch up to night mode, and release after a late load',async()=>{
  const scene=new Group(), calls=new Map(), releases=[], settle=[];
  const traffic=createHuangpuTraffic(scene,url=>{
    calls.set(url,(calls.get(url)??0)+1);
    return new Promise(resolve=>settle.push(()=>resolve({original:new Group(),release(){releases.push(url);}})));
  });
  for(const t of [0,1800,5200,7500]) traffic.update(t,.1,.4,eye);
  assert.ok([...calls].some(([url])=>url.includes('cargo-')));
  assert.ok([...calls.values()].every(count=>count===1));
  traffic.setNight(true);
  for(const end of settle.splice(0,2)) end();
  await Promise.resolve();
  traffic.update(0,.1,.4,eye);
  assert.ok(scene.children[0].children.some(o=>o.userData.vesselType!=='launch' && o.children.length===1));
  traffic.dispose();
  for(const end of settle) end();
  await Promise.resolve();
  assert.equal(releases.length,calls.size);
});
