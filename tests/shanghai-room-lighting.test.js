import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Mesh, MeshDepthMaterial, MeshStandardMaterial, ShaderLib, Texture } from 'three';
import { Batch } from '../src/city-geometry.js';
import { paneLighting } from '../src/pane-lighting.js';
import { lampSpectrum, tenantInteriors } from '../src/shanghai-night-use.js';
import { nightFacadeMaterial } from '../src/night-facades.js';
import { landmarkLighting } from '../src/lujiazui-landmark-materials.js';
import { shoreModel } from '../src/pujiang-waterfront.js';
import { instantiateLandmark } from '../src/landmark-model.js';

function compile(material) {
  const shader={...ShaderLib.standard,uniforms:{}};
  material.onBeforeCompile(shader);
  return shader;
}

test('窗片两组三角形共享光色，换序加载不改变灯光',()=>{
  const panels=Array.from({length:60},(_,i)=>[i%10*5,Math.floor(i/10)*4]);
  function panes(list,warm=false){
    const batch=new Batch();
    for(const [x,y] of list)
      batch.quad([x,y,3],[x+2,y,3],[x+2,y+2,3],[x,y+2,3]);
    const mesh=batch.mesh(new MeshStandardMaterial());
    paneLighting(mesh,warm);
    const {geometry,material}=mesh;
    const lamps=geometry.attributes.paneLamp;
    assert.equal(lamps.count,geometry.attributes.position.count);
    assert.ok(lamps.normalized);
    const out=[];
    for(let i=0;i<lamps.count;i++){
      const color=[lamps.getX(i),lamps.getY(i),lamps.getZ(i)];
      if(i%6===0)out.push(color);
      else assert.deepEqual(color,out.at(-1));
    }
    assert.match(compile(material).fragmentShader,/totalEmissiveRadiance\*=paneLight/);
    material.dispose();geometry.dispose();
    return out;
  }
  const values=panes(panels);
  assert.deepEqual(values,panes([...panels].reverse()).reverse());
  assert.ok(values.some(([r,g,b])=>b>r*1.25));
  assert.ok(values.some(([r,g,b])=>r>b*1.5));
  assert.ok(values.some(c=>Math.max(...c)<.08));
  assert.ok(values.every(c=>Math.max(...c)<.84));
  assert.ok(panes(panels,true).every(([r,g,b])=>r>g && r>b));
});

test('上海街坊八种立面共用夜间光色，白天退出窗灯着色',()=>{
  const map=new Texture();
  for(let layout=0;layout<8;layout++){
    const material=nightFacadeMaterial(map,layout,map,true);
    const night=compile(material).fragmentShader;
    assert.ok(night.includes(lampSpectrum));
    assert.ok(night.includes('roomPower(level)'));
    material.userData.setNight(false);
    assert.ok(!compile(material).fragmentShader.includes(lampSpectrum));
    material.userData.setNight(true);
    assert.equal(compile(material).fragmentShader,night);
    material.dispose();
  }
  map.dispose();
});

test('陆家嘴独立幕墙共用租户照明，昼夜切换保留门窗分格',t=>{
  for(const id of ['dongcheng','dongyuan','yincheng','x3']){
    const model=shoreModel(id,true);
    t.after(()=>model.release());
    const office=model.group.children.find(m=>m.material?.onBeforeCompile &&
      compile(m.material).fragmentShader.includes('vec3 districtRoom('));
    assert.ok(office,id);
    const shader=compile(office.material);
    assert.ok(shader.fragmentShader.includes(tenantInteriors));
    assert.equal(shader.uniforms.evening.value,1);
    const attr=office.geometry.attributes.uv;
    model.setNight(false);
    assert.equal(shader.uniforms.evening.value,0);
    model.setNight(true);
    assert.equal(shader.uniforms.evening.value,1);
    assert.equal(office.geometry.attributes.uv,attr);
  }
});

test('上海中心中庭与客房保留原发光贴图，不改变媒体屏与日景材质',()=>{
  const map=new Texture(), geo=new BoxGeometry();
  for(const role of ['inner-glass','crown-media']){
    const original=new MeshStandardMaterial({emissiveMap:map,roughnessMap:map,map});
    original.userData.lujiazui={landmark:'shanghai-tower',role,interiorDepthM:role==='inner-glass'?.49:0};
    const mesh=new Mesh(geo,original);
    const controller=landmarkLighting(mesh,true,true);
    const night=compile(mesh.material).fragmentShader;
    assert.equal(night.includes('vec3 lampHue'),role==='inner-glass');
    assert.equal(night.includes('vec4 metres=level-'),role==='inner-glass');
    controller.setNight(false);
    assert.ok(!compile(mesh.material).fragmentShader.includes('vec3 lampHue'));
    assert.equal(mesh.material.emissiveMap,map);
    controller.setNight(true);
    assert.equal(compile(mesh.material).fragmentShader,night);
    controller.dispose();original.dispose();
  }
  map.dispose();geo.dispose();
});

test('卸载楼群后共享深度材质不会保留不透明墙面贴图，镂空窗框仍使用遮罩',()=>{
  const tex=new Texture(), wall=new Mesh(new BoxGeometry(),new MeshStandardMaterial({map:tex}));
  const mesh=instantiateLandmark({id:'test-wall'},wall).children[0];
  const depth=new MeshDepthMaterial({map:tex});
  const shadow=()=>mesh.onBeforeShadow(null,mesh,null,null,mesh.geometry,depth,null);
  shadow();
  assert.equal(depth.map,null);
  assert.equal(mesh.material.map,tex);
  depth.alphaTest=.4;depth.map=tex;
  shadow();
  assert.equal(depth.map,tex);
  wall.geometry.dispose();wall.material.dispose();tex.dispose();depth.dispose();
});
