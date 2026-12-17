import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {ferryWash,wakePath} from '../src/shanghai1936/ferry-wash.js';
import {daylight,distantBlocks,haze,streetRange,horizon,skylineRange} from '../src/shanghai1936/daylight.js';
import {bankField} from '../src/shanghai1936/bank-field.js';
import {grid} from '../src/shanghai1936/network.js';
import {basin,waterways,mirrorSize,shoreWeight} from '../src/shanghai1936/waterways.js';
import {wenWater} from '../src/shanghai1936/wenmiao-plan.js';
import {pool,bathWater} from '../src/shanghai1936/hongkew-plan.js';
import {waters} from '../src/shanghai1936/koukaza-park.js';
import {pool as lotus} from '../src/shanghai1936/market-plan.js';
import {createHuangpuTide} from '../src/huangpu-tide.js';
import {streetSunDirection} from '../src/race-atmosphere.js';
import {waterMaterial} from '../src/river-material.js';

test('daylight over Shanghai remains clear at ground level and at altitude',()=>{
 const scene=new T.Scene(),update=daylight(scene,false);
 const sun=scene.children.find(c=>c.isDirectionalLight);
 update(812.3,410.8,0);
 assert.ok(sun.intensity>=6&&sun.castShadow);
 assert.ok(sun.position.clone().sub(sun.target.position).normalize().distanceTo(streetSunDirection)<1e-6);
 // Clear weather, without losing the veil near the far clip.
 assert.ok(Math.exp(-((scene.fog.density*500)**2))>.91);
 assert.ok(Math.exp(-((scene.fog.density*1000)**2))>.70);
 assert.ok(Math.exp(-((scene.fog.density*horizon)**2))<.025);
 assert.ok(scene.children.find(c=>c.isHemisphereLight).intensity>=2.8);
 for(const alt of [50,200,500,2200]){
  update(-941,-1451,alt);
  assert.ok(scene.fog.density<haze(false));
  assert.ok(Math.exp(-((scene.fog.density*horizon)**2))<.025);
 }
 assert.ok(haze(true)<.003&&haze(true)>haze(false));
 const street=new T.Scene();daylight(street,true)(0,0,0);
 assert.ok(!street.children.find(c=>c.isDirectionalLight).castShadow);
});

test('historical shoreline ripples taper before the high altitude mirror cutoff',()=>{
 assert.equal(shoreWeight(62),1);assert.equal(shoreWeight(83.5),.5);
 assert.equal(shoreWeight(105),0);assert.equal(shoreWeight(1000),0);
 for(let y=61;y<=108;y+=.25){
  const delta=shoreWeight(y)-shoreWeight(y+.25);
  assert.ok(delta>=0&&delta<.009);
 }
});
test('the period mirror follows orientation without changing the pixel budget or resizing during toolbar movement',()=>{
 for(const mobile of [true,false]){
  const landscape=mirrorSize(mobile,844/390),portrait=mirrorSize(mobile,390/844);
  assert.deepEqual(portrait,[landscape[1],landscape[0]]);
  assert.ok(portrait[0]<portrait[1]);
  assert.deepEqual(mirrorSize(mobile,390/713),portrait);
  for(const aspect of [.5,1,1.5,2.2]){
   const [w,h]=mirrorSize(mobile,aspect);
   assert.ok(w*h<=(mobile?384*224:576*352));
  }
 }
});
test('period shore tiles reuse the same texels across camera moves, bend around corners and ignore ornamental pools',()=>{
 const banks=grid(128);
 banks.add({shore:[-40,0,20,0,0,1]},-40,0,20,0);
 banks.add({shore:[20,0,20,45,-1,0]},20,0,20,45);
 banks.add({},-70,-20,-70,20);
 const field=bankField(banks),map=field.update(0,0);
 const sample=(x,z)=>{
  const k=4*((z-field.bounds.y)*map.image.width+x-field.bounds.x);
  return [...map.image.data.subarray(k,k+3)];
 };
 assert.deepEqual(sample(4,2),[42,128,255]);
 assert.deepEqual(sample(17,12),[42,0,128]);
 assert.equal(sample(-69,0)[0],255);
 const version=map.version;
 assert.equal(field.update(40,40),map);assert.equal(map.version,version);
 assert.equal(field.update(84,0),map);assert.equal(map.version,version+1);
 assert.deepEqual(sample(4,2),[42,128,255]);
 assert.equal(field.update(1900,2100),null);assert.equal(field.bounds.w,0);
 field.dispose();
});

test('each street plot changes once between detailed geometry and the distant skyline',()=>{
 const scene=new T.Scene(),plot={x:streetRange,z:0,w:14,d:11,h:15,angle:.2,type:'shop',model:3};
 const update=distantBlocks(scene,{slots:{near:()=>[plot,{...plot,id:'a'},{...plot,precinct:true,reserved:true}]}},false);
 const shell=scene.children[0],m=new T.Matrix4();
 let visits=0;
 const near=o=>{assert.equal(o,plot);visits++;return true;};
 update(0,0,near);assert.equal(visits,1);assert.equal(shell.count,0);
 update(-1,0,near);assert.equal(visits,1);assert.equal(shell.count,1);
 shell.getMatrixAt(0,m);
 assert.ok(Math.abs(m.elements[12]-plot.x)<.001&&Math.abs(m.elements[13]+.094-plot.h/2)<.001);
 update(0,0,()=>false);assert.equal(shell.count,1);
 update(streetRange-skylineRange+1,0,near);assert.equal(shell.count,1);
 update(streetRange-skylineRange-1,0,near);assert.equal(shell.count,0);
});

test('one surveyed channel, calm pools and flowing creeks share the modern wave clock without moving pontoon or pond heights',()=>{
 const plan=JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url))));
 const water=[...plan.water,pool,bathWater,...waters,...wenWater];
 assert.equal(water.filter(a=>basin(a)===1).length,1);
 assert.equal(basin(bathWater),-2);
 for(const p of [pool,lotus,...waters,...wenWater])assert.equal(basin(p),-1);
 const modern=waterMaterial(false);
 assert.ok(!modern.fog&&!modern.defines.PERIOD_WATER);
 const tide=createHuangpuTide(Date.UTC(2025,0,1,2)/1000);
 for(const night of [false,true]){
  const scene=new T.Scene(),river=waterways(scene,{plan:{water}},night,tide);
  const sheet=scene.children[0],{geometry:g,material:m}=sheet;
  const {position,riverProfile}=g.attributes;
  assert.equal(riverProfile.count,position.count);
  assert.deepEqual([...new Set(Array.from({length:position.count},(_,i)=>riverProfile.getX(i)))].sort((a,b)=>a-b),[-2,-1,0,1]);
  const begin=tide.waveTime,travel=tide.travel;
  river.update(begin+1);river.update(begin+1);
  assert.equal(tide.waveTime,begin+1);assert.notEqual(travel,tide.travel);
  assert.ok(m.fog&&m.defines.PERIOD_WATER);
  m.onBeforeRender({},scene,new T.PerspectiveCamera(),g,sheet);
  assert.equal(m.uniforms.clock.value,tide.waveTime);
  assert.equal(m.uniforms.tideTravel.value,tide.travel);
  assert.equal(m.uniforms.night.value,Number(night));
  assert.equal(m.uniforms.hasReflection.value,0);
  assert.equal(m.uniforms.bank.value,null);
  for(let i=0;i<position.count;i++){
   const x=position.getX(i),z=position.getZ(i);
   assert.ok(Number.isFinite(x+z));
   const y=lotus.includes(x)&&lotus.includes(z)?-.021:-.082;
   assert.ok(Math.abs(position.getY(i)-y)<.0001);
  }
  const sky=new T.CubeTexture();
  scene.background=sky;scene.backgroundIntensity=.71;
  m.onBeforeRender({},scene,new T.PerspectiveCamera(),g,sheet);
  assert.equal(scene.backgroundIntensity,.71);
  assert.equal(m.uniforms.daySkyStrength.value,night?0:.71*.86);
  assert.equal(m.uniforms.daySkyMap.value,night?null:sky);
  sky.dispose();river.dispose();m.dispose();g.dispose();
 }
 modern.dispose();
});

test('a turning ferry leaves its wake in the river, and docking and fast travel cannot drag it across land',()=>{
 const line={beam:5.58},s={line,x:0,z:0,docked:false},trail=[],wet=()=>true;
 wakePath(trail,s,0,wet);
 s.x=2;wakePath(trail,s,.15,wet);
 const prior={...trail[1]};
 s.z=2;wakePath(trail,s,.3,wet);
 assert.deepEqual(trail[1],prior);assert.equal(trail[1].u,1);assert.equal(trail[2].v,1);
 assert.ok(trail[2].power>0);
 s.x=4;wakePath(trail,s,.45,(x,z)=>z>0);
 assert.equal(trail.at(-1).power,0);
 s.z=-130;wakePath(trail,s,.6,wet);
 assert.equal(trail.length,1);assert.equal(trail[0].power,0);
 const lines=[line,{beam:6.4,long:true}],scene=new T.Scene();
 const draw=ferryWash(scene,{ferries:{lines},wet},false);
 const [mesh]=scene.children;
 const ships=lines.map((line,j)=>({line,x:0,z:j*68,docked:false}));
 for(let i=0;i<600;i++){
  for(const v of ships){v.x=i*.39;v.docked=i>=500;}
  draw({x:0,z:0},i/30,ships);
 }
 const g=mesh.geometry;
 assert.ok(mesh.visible);
 assert.ok(g.attributes.position.array.every(Number.isFinite));
 assert.ok(g.drawRange.count>0&&g.drawRange.count<=g.index.count);
 for(let i=600;i<905;i++)draw({x:0,z:0},i/30,ships);
 assert.ok(!mesh.visible);
 g.dispose();mesh.material.dispose();
});
