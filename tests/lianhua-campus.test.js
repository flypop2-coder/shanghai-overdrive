import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshLambertMaterial, Raycaster, Vector3} from 'three';
import {createLianhuaCampus} from '../src/lianhua-campus.js';

const survey=JSON.parse(readFileSync(new URL('../dist/assets/shanghai/sta-lianhua-campus.json',import.meta.url)));
const down=new Vector3(0,-1,0);

test('莲花路东门可驾车通过，两个中庭通天，实体屋顶与场地能被地面采样命中',()=>{
  const campus=createLianhuaCampus(survey);
  campus.updateMatrixWorld();
  const mesh=id=>campus.getObjectByName('莲花路校区 · '+id);
  const vertical=(id,x,z)=>new Raycaster(new Vector3(x,45,z),down).intersectObject(mesh(id));
  const {point:[x,z],facing:[nx,nz]}=survey.gates[0];
  const drivingPassage=new Raycaster(new Vector3(x+nx*5,1.80,z+nz*5),new Vector3(-nx,0,-nz).normalize(),0,10);
  assert.equal(drivingPassage.intersectObjects(campus.children).length,0);
  assert.ok(vertical('roof',x,z)[0].point.y>7);
  assert.equal(vertical('roof',-9612,9572.5).length,0);
  assert.equal(vertical('roof',-9512.5,9519.5).length,0);
  assert.ok(vertical('roof',-9500,9533)[0].point.y>18);
  assert.equal(mesh('roof').userData.walkSurface,'roof');
  assert.ok(vertical('grass',-9685,9611)[0].point.y>0);
  assert.equal(vertical('sports',-9685,9611).length,0);
  campus.userData.dispose();
});

test('校区能切换夜景，卸载时保留城市共享材质',()=>{
  const material=new MeshLambertMaterial();
  let released=false;
  material.addEventListener('dispose',()=>{released=true;});
  const campus=createLianhuaCampus(survey,true,{paving:material,grass:material,road:material});
  const lit=campus.getObjectByName('莲花路校区 · lit').material;
  assert.ok(lit.emissiveIntensity>0);
  campus.userData.setNight(false);
  assert.equal(lit.emissiveIntensity,0);
  assert.equal(campus.userData.walls.length,survey.buildings.length);
  campus.userData.dispose();
  assert.equal(released,false);
  material.dispose();
});

test('滨河停车位露天，莲花台有可走台面，旱喷泉庭院逐级向下',()=>{
  const campus=createLianhuaCampus(survey);
  campus.updateMatrixWorld();
  campus.traverse(object=>{
    const a=object.geometry?.attributes;
    if(a?.color)assert.equal(a.color.count,a.position.count,object.name);
  });
  const rayHeight=(batch,x,z)=>new Raycaster(new Vector3(x,40,z),down)
    .intersectObject(campus.getObjectByName('莲花路校区 · '+batch))[0]?.point.y;
  assert.equal(rayHeight('roof',-9648,9667.5),undefined);
  assert.ok(rayHeight('drive',-9648,9667.5)>.05);
  const deck=survey.surfaces.find(item=>item.id==='lianhua-stage').ring;
  const [x,z]=deck.reduce(([x,z],[px,pz])=>[x+px/4,z+pz/4],[0,0]);
  assert.ok(Math.abs(rayHeight('deck',x+.04,z)-.60)<.001);
  assert.equal(campus.getObjectByName('莲花路校区 · deck').userData.walkSurface,'deck');
  const cx=-9890+777/2,cz=9330+476/2;
  const heights=[8.98,8.57,8.14,7.75,.5].map(r=>rayHeight('paving',cx+r,cz));
  assert.ok(heights.every((y,i)=>Number.isFinite(y)&&(!i||heights[i-1]>y)));
  campus.userData.dispose();
});

test('行政楼、图书馆满足已记录的楼层；窗灯按用途切换且不重排',()=>{
  const campus=createLianhuaCampus(survey);
  for(const id of ['gate-wing','southeast-court']){
    const index=survey.buildings.findIndex(b=>b.id===id);
    assert.ok(survey.buildings[index].levels>=4);
    assert.ok(campus.userData.walls[index].height>=14);
  }
  const lamps=['shaded','lit','foyer'].map(id=>campus.getObjectByName('莲花路校区 · '+id));
  const locations=lamps.map(m=>m.geometry.getAttribute('position'));
  for(const night of [true,false,true]){
    campus.userData.setNight(night);
    assert.equal(campus.getObjectByName('旗杆庭院 · 旱喷泉').visible,!night);
    if(night){
      const [quiet,room,lobby]=lamps.map(m=>m.material.emissiveIntensity);
      assert.ok(quiet>0 && quiet<room && room<lobby);
    }else assert.ok(lamps.every(m=>m.material.emissiveIntensity===0));
    assert.ok(lamps.every((m,i)=>m.geometry.getAttribute('position')===locations[i]));
  }
  campus.userData.dispose();
});
