import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshLambertMaterial,Scene} from 'three';
import {buildNorthBundPark} from '../src/north-bund-park.js';
import {walks,rainbow,terrainHeight,walkGrade} from '../src/north-bund-park-layout.js';
import {createWalkSurfaces} from '../src/walk-surfaces.js';

const scene=new Scene();scene.userData.walkBase=0;
const park=buildNorthBundPark(scene,null,null,{paving:new MeshLambertMaterial(),terrazzo:new MeshLambertMaterial()});
const feet=createWalkSurfaces({scene,network:{nearby:()=>[]},survey:{extent:[-1000,-3000,1000,-2000],wet:()=>false}});
function follow(line,reverse=false){
  let y=walkGrade(line.at(reverse?line.length:0).x,line.at(reverse?line.length:0).z);
  const n=Math.ceil(line.length/.17);
  for(let i=0;i<=n;i++){
    const station=.012+(line.length-.024)*(reverse?1-i/n:i/n),p=line.at(station),next=feet.sample(p.x,p.z,y);
    assert.ok(next,'blocked at '+JSON.stringify([station,p.x,p.z,y]));
    assert.equal(next.surface,'paving','lost paving at '+station);
    assert.ok(Math.abs(next.y-y)<.30,'sudden height change at '+station);y=next.y;
  }
}
test('both directions from East Daming to the quay stay walkable, including steps and the path under Rainbow Bridge',()=>{
  for(const line of [...Object.values(walks),rainbow]){
    follow(line);follow(line,true);
  }
});
test('the open grass banks rise above the path and both levels of the bridge crossing exist',()=>{
  const [x,z]=[-244.423,-2549.804];const low=feet.sample(x,z,walkGrade(x,z));
  const high=feet.sample(x,z,walkGrade(x,z)+6.74);
  assert.ok(high && low && high.y-low.y>5.5 && high.y-low.y<8);
  const p=walks.main.at(38);
  assert.ok(terrainHeight(-271,-2591)>walkGrade(p.x,p.z)+1.25);
  assert.ok(park.group.getObjectByName('云影园 · 镜面种子与电梯门'));
});

test('Rainbow Bridge departure, underpass, lift landing and coloured fins stay distinct by day and at night',async()=>{
  const {rainbowStart:start,rainbowLocation}=await import('../src/north-bund-park-site.js');
  const deck=feet.sample(...start.center,start.level);
  assert.ok(Math.abs(deck.y-start.level)<.01);
  assert.equal(rainbowLocation(...start.center,deck.y),'北外滩 · 彩虹桥');
  assert.equal(rainbowLocation(...start.center,walkGrade(...start.center)),'');
  assert.equal(rainbowLocation(-243.5,-2519.3,.56),'北外滩 · 云影园');
  let y=.55;
  for(let i=0;i<=14;i++){
    const hit=feet.sample(-243.5-.1*i,-2519.3-.038*i,y);
    assert.ok(hit&&hit.surface==='paving'&&Math.abs(hit.y-y)<.08);
    y=hit.y;
  }
  assert.ok(y>.61);
  const shell=park.group.getObjectByName('云影园 · 镜面不锈钢');
  const soffit=park.group.getObjectByName('彩虹桥 · 桥底镜面分格');
  const fins=park.group.getObjectByName('彩虹桥 · 彩色竖向翼片');
  assert.ok(fins.geometry.attributes.position.count>25000);
  assert.notEqual(shell.material,soffit.material);
  assert.ok(shell.material.uniforms.groundY.value>.6);
  assert.ok(soffit.material.uniforms.probe.value.y>5);
  for(const night of [true,false]){
    park.setNight(night);
    assert.equal(fins.material.emissiveIntensity>0,night);
    for(const mesh of [shell,soffit]){
      assert.equal(mesh.material.uniforms.tone.value,Number(night));
      assert.equal(mesh.userData.excludeFromRiverReflection,true);
    }
  }
});
