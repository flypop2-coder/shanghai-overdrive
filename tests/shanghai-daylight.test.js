import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Vector3,MeshBasicMaterial,MeshStandardMaterial,Scene,Group,Mesh,BoxGeometry,Texture,
  CubeTexture,ShaderLib,Matrix4} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {mirrorGrid,mirrorVolume,heightRange,lightExtent,sunSlope,encodeCityHeight} from '../src/shanghai-daylight-grid.js';
import {distanceField} from '../tools/tower_distance_field.mjs';
import {cityDaylight} from '../src/shanghai-daylight.js';
import {laneWear} from '../src/avenue-wear.js';
import {cloudProbe,mirrorDistance} from '../src/tower-optics.js';
import {mountTowerAssembly,atria,modules} from '../src/shanghai-tower-frame.js';
import {landmarkLighting} from '../src/lujiazui-landmark-materials.js';
import {asphaltMaterial} from '../src/road-surface.js';

const file=p=>readFileSync(new URL('../dist/assets/shanghai/'+p,import.meta.url));
const unpack=p=>gunzipSync(file(p));
const [x0,z0,span]=lightExtent;
const [a,b,f]=mirrorVolume.lower;
function light(n){
  const bytes=unpack('daylight-'+n+'.bin.gz');
  assert.equal(bytes.length,n*n*4);
  const decode=h=>(h/255)**2*heightRange;
  return (x,z)=>{
    const index=Math.floor((x-x0)*n/span)+Math.floor((z-z0)*n/span)*n;
    const [h,s,ambient,finish]=bytes.subarray(index*4,index*4+4);
    return {h:decode(h),sun:decode(s),sky:ambient/255,finish};
  };
}
function sample(bytes,step,x,y,z){
  const [nx,ny]=mirrorGrid(step);
  return bytes[Math.floor((x-a)/step)+nx*(Math.floor((y-b)/step)+ny*Math.floor((z-f)/step))]*
    (mirrorVolume.maximum/255);
}
test('the geometric sun projection, roof heights and ambient sky use the same Shanghai frame',()=>{
  assert.equal(encodeCityHeight(-2),0);
  assert.equal(encodeCityHeight(999),255);
  assert.ok(encodeCityHeight(4)>encodeCityHeight(1));
  for(const n of [2048,1024]){
    const probe=light(n);
    for(const [x,z,h]of [[501,-1062,588],[513,-1251,420],[669,-1176,492]]){
      const roof=probe(x,z);
      assert.ok(Math.abs(roof.h-h)<8,[n,x,roof.h]);
      assert.ok(roof.finish>170);
      const body=h===420?377:h;
      const shadow=probe(x-body*sunSlope[0],z-body*sunSlope[1]);
      assert.ok(shadow.sun>body-19,[n,x,shadow.sun]);
    }
    assert.ok(probe(-577,-1525).sky>.85);
    assert.equal(probe(-577,-1525).h,0);
    assert.ok(probe(575,-1187).sky<probe(-577,-1525).sky);
  }
});
test('both 3D grids keep the observation opening, bridge and ground volumes distinct',()=>{
  for(const step of [4,8]){
    const bytes=unpack('curtain-rays-'+step+'.bin.gz');
    assert.equal(bytes.length,mirrorGrid(step).reduce((a,b)=>a*b));
    const d=(x,y,z)=>sample(bytes,step,x,y,z);
    assert.ok(d(669,447,-1176)>=16,'opening');
    assert.ok(d(669,418,-1176)<5,'observation floor');
    assert.ok(d(669,483,-1176)<6,'sky bridge');
    assert.ok(d(669,540,-1176)>33,'above roof');
    assert.ok(d(501,585,-1062)<9,'mechanical roof skylight');
    assert.ok(d(501,444,-1062)>12,'cylindrical enclosure');
  }
});
test('3D transform measures full Euclidean distance including a diagonal and saturates at the volume limit',()=>{
  const field=distanceField(8);
  const x=228,y=84,z=-1524;
  field.triangle(new Vector3(x,y,z),new Vector3(x+1,y,z),new Vector3(x,y+1,z));
  const data=field.finish();
  assert.equal(sample(data,8,x,y,z),0);
  assert.ok(Math.abs(sample(data,8,x+24,y+32,z)-40)<.2);
  assert.ok(Math.abs(sample(data,8,x+24,y+16,z-24)-8*Math.sqrt(22))<.2);
  assert.equal(sample(data,8,x,y+224,z),96);
});
async function parse(filename){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(parser=>({name:'NO_BITMAPS',loadMaterial(i){
    const material=new MeshStandardMaterial();
    material.userData=parser.json.materials[i].extras??{};
    return Promise.resolve(material);
  }}));
  const raw=file(filename);
  return (await loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'')).scene;
}
test('compressed courses follow the real shell, retain the V-strike and clone without detaching the trusses',async()=>{
  let last=Infinity;
  for(const coarse of [false,true]){
    const [source,assembly]=await Promise.all([parse('shanghai-tower.glb'),parse('tower-frame'+(coarse?'-mobile':'')+'.glb')]);
    let shell,inner,outer;
    source.traverse(o=>{
      const role=o.material?.userData.lujiazui?.role;
      if(role==='outer-glass')shell=o;
      if(role==='inner-glass')inner=o;
    });
    assembly.traverse(o=>{if(o.userData.part==='glazing')outer=o;});
    assert.ok(shell&&inner&&outer);
    assert.equal(outer.userData.courses,atria.slice(0,7).reduce((n,v)=>n+v[3],0));
    const original=shell.geometry,skin=inner.geometry;
    mountTowerAssembly(source,assembly,coarse);
    assert.notEqual(shell.geometry,original);
    assert.equal(inner.geometry,skin);
    const {position,uv}=shell.geometry.attributes;
    assert.equal(position.count,modules*(120+10)*4);
    const pt=new Vector3();
    for(let k=0;k<120;k++){
      const start=k*modules*4;
      assert.ok(Math.abs(uv.getX(start))<.0002);
      assert.ok(Math.abs(uv.getX(start+modules*4-2)-.975)<.0002);
      for(let j=1;j<modules-1;j++){
        const i=start+4*j;
        for(const axis of ['getX','getZ'])assert.equal(position[axis](i),position[axis](i+3));
        const pitch=position.getY(i+3)-position.getY(i);
        assert.ok(pitch>4.25&&pitch<4.6);
        assert.ok(Number.isFinite(pt.fromBufferAttribute(position,i).lengthSq()));
      }
    }
    const clone=source.clone(true);
    let mesh,lod;
    clone.traverse(o=>{if(o.userData.part==='trusses')mesh=o;if(o.isLOD)lod=o;});
    assert.equal(mesh.userData.atriumRings,119);
    assert.ok(mesh.geometry.index.count<last);
    last=mesh.geometry.index.count;
    assert.ok(lod.levels[1].distance>380);
    clone.updateMatrixWorld(true);
    assert.ok(mesh.matrixWorld.equals(new Matrix4()));
  }
});
function compile(material,type='standard'){
  const shader={...ShaderLib[type],uniforms:{}};
  material.onBeforeCompile(shader);
  return shader;
}
test('curtain optics compose with the GLB room atlas and road lighting without accumulating hooks',()=>{
  const scene=new Scene(),day=cityDaylight(scene,false),texture=new Texture();
  const g=new Group();
  for(const [landmark,role]of [['shanghai-tower','outer-glass'],['jin-mao','curtain-glass'],
    ['world-financial-center','curtain-glass'],['shanghai-tower','inner-glass']]){
    const mat=new MeshStandardMaterial({map:texture,emissiveMap:texture,roughnessMap:texture});
    mat.userData.lujiazui={landmark,role,interiorDepthM:.5};
    g.add(new Mesh(new BoxGeometry(),mat));
  }
  const lighting=landmarkLighting(g,false,true);
  scene.add(g);
  const keys=new Set();
  for(const night of [false,true,false]){
    lighting.setNight(night);
    scene.userData.prepareDaylight(g);
    scene.userData.prepareDaylight(g);
    for(const {material:m}of g.children){
      const f=compile(m).fragmentShader;
      assert.equal(f.split('uniform float shCityPower;').length,2);
      assert.equal(f.split('directLight.color *= shSun;').length,2);
      assert.match(f,/shOpticalPath/);
      const inner=m.userData.lujiazui.role==='inner-glass';
      assert.equal(f.includes('towerFresnel'),!inner);
      if(m.userData.lujiazui.role!=='outer-glass')assert.match(f,/intoGlass=refract/);
      keys.add(m.customProgramCacheKey());
    }
  }
  assert.equal(keys.size,8);
  const asphalt=asphaltMaterial(texture);
  const surface=new Mesh(new BoxGeometry(),asphalt);
  scene.add(surface);
  const shader=compile(asphalt,'lambert');
  assert.ok(shader.fragmentShader.includes('shOcclusion'));
  assert.ok(shader.fragmentShader.includes('float sheen'));
  assert.ok(shader.fragmentShader.includes('shWheelTrack'));
  assert.ok(!shader.fragmentShader.includes('shDistance3D'));
  asphalt.userData.setNight(true);
  assert.match(compile(asphalt,'lambert').fragmentShader,/lightY/);
  const sign=new MeshBasicMaterial(),standard=sign.onBeforeCompile;
  scene.add(new Mesh(surface.geometry,sign));
  assert.equal(sign.onBeforeCompile,standard);
  lighting.dispose();day.close();
  assert.equal(scene.userData.prepareDaylight,undefined);
});
test('late network responses cannot install lighting on a reopened scene and double disposal is harmless',async()=>{
  const oldDocument=globalThis.document,oldFetch=globalThis.fetch;
  const finish=[];
  try{
    globalThis.document={};
    globalThis.fetch=url=>new Promise(resolve=>finish.push(()=>resolve(new Response(file(url.split('?')[0].split('/').at(-1))))));
    const first=new Scene(),second=new Scene();
    const a=cityDaylight(first,true);
    a.update({x:0,z:-1121});
    assert.equal(finish.length,3);
    a.close();a.close();
    const b=cityDaylight(second,true);
    const material=new MeshStandardMaterial();
    second.background=new CubeTexture();
    second.add(new Mesh(new BoxGeometry(),material));
    const shader=compile(material);
    for(const send of finish.splice(0))send();
    await new Promise(resolve=>setTimeout(resolve,30));
    assert.equal(shader.uniforms.shCityGrid.value,null);
    assert.equal(mirrorDistance.value,null);
    b.update({x:15567,z:3400});
    assert.equal(finish.length,0);
    b.update({x:105,z:-1494});
    for(const send of finish.splice(0))send();
    for(let i=0;i<300&&(!shader.uniforms.shCityGrid.value||!mirrorDistance.value||!laneWear.value);i++)
      await new Promise(resolve=>setTimeout(resolve,12));
    assert.equal(shader.uniforms.shCityGrid.value.image.width,1024);
    assert.equal(mirrorDistance.value.image.depth,160);
    assert.equal(laneWear.value.image.width,2048);
    second.onBeforeRender();
    assert.equal(cloudProbe.value,second.background);
    second.userData.night=true;
    second.onBeforeRender();
    assert.ok(shader.uniforms.shCityPower.value<0);
    material.onBeforeRender(null,new Scene());
    assert.equal(shader.uniforms.shCityPower.value,0);
    b.close();
    assert.equal(laneWear.value,null);
    assert.equal(shader.uniforms.shCityGrid.value,null);
    assert.equal(mirrorDistance.value,null);
  }finally{
    globalThis.fetch=oldFetch;
    if(oldDocument===undefined)delete globalThis.document;
    else globalThis.document=oldDocument;
  }
});

import {streetIlluminance} from '../src/street-illuminance.js';
test('survey lamps and sunlight both affect the actual road receiver in either binding order',()=>{
  for(const lampsFirst of [true,false]){
    const scene=new Scene(),day=cityDaylight(scene,false),lum=streetIlluminance();
    const material=asphaltMaterial(new Texture());
    if(lampsFirst)lum.bindSurface(material);
    scene.add(new Mesh(new BoxGeometry(),material));
    if(!lampsFirst)lum.bindSurface(material);
    for(const night of [true,false]){
      material.userData.setNight(night);
      const {fragmentShader:frag,uniforms:u}=compile(material,'lambert');
      for(const key of ['shCityGrid','shCityPower','shWheelTrack','streetLuxMap','streetLuxTunnel'])
        assert.ok(u[key],key);
      for(const phrase of ['directLight.color *= shSun;', 'streetLuxEnabled>.5 || (streetTunnelActive',
        'float polished=', 'float shOpticalPath=', 'getDirectionalLightInfo( directionalLight, directLight );'])
        assert.equal(frag.split(phrase).length,2,phrase);
    }
    day.close();
    lum.dispose();
  }
});
