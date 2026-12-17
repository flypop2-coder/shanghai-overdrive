import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {MeshLambertMaterial, Scene, ShaderLib} from 'three';
import {decodeLampInventory} from '../src/district-street-lamps.js';
import {streetLighting} from '../src/street-lights.js';

function field(rig) {
  const material=new MeshLambertMaterial();
  rig.bindSurface(material);
  const shader={...ShaderLib.lambert,uniforms:{}};
  material.onBeforeCompile(shader);
  const u=shader.uniforms;
  const sample=(x,z,channel=0,tunnel=false)=>{
    const tiles=u.streetLuxTiles.value?.image, bounds=u.streetLuxBounds.value;
    if(!tiles)return 0;
    const tx=Math.floor(x/384),tz=Math.floor(z/384);
    const i=tx-bounds.x,j=tz-bounds.y;
    if(i<0 || j<0 || i>=tiles.width || j>=tiles.height)return 0;
    const offset=2*(j*tiles.width+i),a=tiles.data[offset]-1,b=tiles.data[offset+1]-1;
    const map=(tunnel ? u.streetLuxTunnel : u.streetLuxMap).value?.image;
    if(!map || a<0)return 0;
    const px=a*66+1+Math.floor((x-tx*384)/6),pz=b*66+1+Math.floor((z-tz*384)/6);
    return map.data[(pz*map.width+px)*(tunnel?1:4)+channel]/4;
  };
  return {enabled:()=>u.streetLuxEnabled.value,tunnelActive:()=>u.streetTunnelActive.value,
    undergroundLux:(x,z)=>sample(x,z,0,true),lux:sample,texture:()=>u.streetLuxMap.value,
    fragment:shader.fragmentShader};

}

test('a lit lane stays visible ahead of the car, stays fixed on camera moves and switches off by day',()=>{
  const scene=new Scene(), rig=streetLighting(scene,true), map=field(rig);
  for(let z=-160;z<=320;z+=32)
    rig.add(null,-5,10.45,z,0xffedda,495,false,{surfaceY:.45,height:10,ux:1,uz:0,width:13,tier:2});
  rig.update(0,{x:0,y:.4,z:0});
  const far=map.lux(1,192), between=map.lux(1,208);
  assert.ok(far>12 && between>12);
  assert.ok(scene.children.filter(l=>l.isPointLight && l.intensity>0).every(l=>l.position.z<40));
  assert.equal(map.lux(65,192),0);
  assert.equal(map.lux(1,192,1),0);
  rig.update(140,{x:0,y:.4,z:140});
  assert.equal(map.lux(1,192),far);
  assert.equal(map.lux(1,208),between);
  rig.setNight(false);
  assert.equal(map.enabled(),0);
  rig.setNight(true);
  assert.equal(map.enabled(),1);
  rig.dispose();
});

test('a road below a flyover receives its own light independently of the deck',()=>{
  const scene=new Scene(),rig=streetLighting(scene,true),map=field(rig);
  rig.add(null,-4,15.5,0,0xffedda,495,false,{surfaceY:5.5,height:10,ux:1,uz:0,width:9,tier:2});
  rig.update(0,{x:1,y:.35,z:0});
  assert.equal(map.lux(1,0),0);
  assert.ok(map.lux(1,0,1)>16);
  assert.equal(scene.children.filter(l=>l.isPointLight && l.intensity>0).length,0);
  const remove=rig.add(null,-4,4.1,0,0xffe8ce,190,true,{surfaceY:0,height:4.1,ux:1,uz:0,width:8,tier:1});
  rig.update(0,{x:1,y:.35,z:0});
  assert.ok(map.lux(1,0)>2);
  remove();
  rig.update(0,{x:1,y:.35,z:0});
  assert.equal(map.lux(1,0),0);
  rig.dispose();
});

test('the survey loads district lamps by neighbourhood and clears their instances on leaving',()=>{
  const file=readFileSync(new URL('../dist/assets/shanghai/central-street-lamps.bin',import.meta.url));
  const data=decodeLampInventory(file.buffer.slice(file.byteOffset,file.byteOffset+file.length));
  const scene=new Scene(), rig=streetLighting(scene,true,null,data);
  const subject=scene.getObjectByName('黄浦虹口陆家嘴 · 道路照明');
  for(const p of [{x:1260,y:.1,z:-1020},{x:-1600,y:.1,z:-780},{x:-2100,y:.1,z:-7340}]) {
    rig.update(0,p);
    const count=subject.children.filter(o=>o.isInstancedMesh).reduce((n,o)=>n+o.count,0);
    assert.ok(count>20 && count<data.count/3);
    assert.equal(scene.children.filter(o=>o.isPointLight).length,4);
  }
  rig.update(0,{x:40000,y:0,z:25000});
  assert.equal(subject.children.length,0);
  rig.dispose();
});

test('surveyed tunnel strips light the carriageway by day and night independently of the street above',()=>{
  const tube={covered:[0,120],clearance:4.32};
  const road={data:{underpasses:[tube]},at:(s,d=0)=>({x:-d,y:-6.18,z:s,tx:0,tz:1}),roadEdges:()=>[-6,6]};
  const scene=new Scene(),rig=streetLighting(scene,true,{roads:new Map([['test',road]])}),map=field(rig);
  const lamps=()=>scene.children.filter(l=>l.isPointLight && l.intensity>0);
  for(const night of [true,false]) {
    rig.setNight(night);
    rig.update(40,{x:0,y:-5.8,z:40});
    assert.equal(map.enabled(),Number(night));
    assert.equal(map.tunnelActive(),1);
    assert.ok(map.undergroundLux(0,42)>10);
    assert.equal(map.lux(0,42),0);
    assert.ok(lamps().length);
    rig.update(40,{x:0,y:.4,z:40});
    assert.equal(lamps().length,0);
  }
  rig.update(40,{x:1800,y:0,z:40});
  assert.equal(map.tunnelActive(),1);
  assert.ok(map.undergroundLux(0,42)>10);
  rig.dispose();
});

test('the opposite-bank street stays illuminated while its distant poles are outside the detail radius',()=>{
  const cells=new Map();
  for(const x of [0,1920]) {
    const posts=[];
    for(const z of [12,44,76,108]) posts.push({x,y:0,z,height:10,ux:1,uz:0,width:14,tier:2});
    cells.set((x/192)+',0',posts);
  }
  const scene=new Scene(),rig=streetLighting(scene,true,null,{cells,count:8}),map=field(rig);
  rig.update(0,{x:0,y:.5,z:0});
  const detail=scene.getObjectByName('黄浦虹口陆家嘴 · 道路照明');
  assert.equal(detail.children.reduce((n,o)=>n+o.count,0),4);
  assert.ok(map.lux(1928,76)>4);
  assert.equal(map.lux(1928,76,1),0);
  rig.dispose();
});

test('identical road texels and distant lamp heads survive takeoff, travel and landing',()=>{
  const scene=new Scene(),rig=streetLighting(scene,true),map=field(rig);
  const fixture={surfaceY:.45,height:8,ux:1,uz:0,width:16,tier:2};
  rig.add(null,6410,8.45,-960,0xffebce,315,false,fixture);
  const read=()=>map.lux(6413,-960);
  rig.update(0,{x:6412,y:.45,z:-960});
  const fixed=read(),atlas=map.texture(),version=atlas.version;
  const heads=scene.getObjectByName('道路常亮灯头');
  assert.ok(fixed>15 && heads.visible && heads.children.length===1);
  for(const p of [{x:6412,y:140,z:-960},{x:-5300,y:320,z:2800},{x:6412,y:.45,z:-960}]){
    rig.update(0,p);
    assert.equal(read(),fixed);assert.equal(map.texture(),atlas);assert.equal(atlas.version,version);
    assert.ok(heads.children[0].visible);
  }
  assert.match(map.fragment,/pointLight.distance-34/);
  rig.setNight(false);assert.equal(map.enabled(),0);assert.equal(heads.visible,false);
  rig.setNight(true);assert.equal(read(),fixed);assert.equal(heads.visible,true);
  rig.dispose();
});
