import assert from 'node:assert/strict';
import test from 'node:test';
import {BoxGeometry,Group,Mesh,MeshStandardMaterial,Scene,ShaderLib,Vector3} from 'three';
import {drivingShadow} from '../src/vehicle-day-shadow.js';
import {bodyFinish} from '../src/car-finish.js';
import {Batch} from '../src/city-geometry.js';
import {FacadeBatch} from '../src/night-facades.js';
import {recessedLobby,urbanBuildingDetail} from '../src/urban-building-detail.js';
import {yananPier} from '../src/yanan-deck-finish.js';
import {roadStructureMaterial} from '../src/viaduct-material.js';

test('bevels stay within pier clearances and the bearing follows deck grade',()=>{
  const batch=new Batch(),p={x:-6001,z:213,y:13.9,tx:-.8,tz:.6,grade:.068};
  yananPier(batch,p);
  let contacts=0;
  for(let i=0;i<batch.p.length;i+=3){
    const x=batch.p[i]-p.x, y=batch.p[i+1], z=batch.p[i+2]-p.z;
    assert.ok(Math.abs(x)<.95001 && Math.abs(z)<1.10001);
    const depth=p.y+p.grade*(x*p.tx+z*p.tz)-y;
    assert.ok(y>=-.45 && depth>=.91999);
    if(depth<.94)contacts++;
  }
  assert.ok(contacts>7);
  const m=roadStructureMaterial(), shader={uniforms:{},...ShaderLib.lambert};
  shader.uniforms={};
  m.onBeforeCompile(shader);
  const image=shader.uniforms.viaductAtlas.value.image;
  assert.equal(image.data.length,image.width*image.height*4);
  assert.ok(image.data.some((v,i)=>i%4===0 && v>128));
  assert.ok(image.data.some((v,i)=>i%4===3 && v===0));
  m.dispose();
});

test('the contact map follows the lower body, inset roof and tyre spacing in local car coordinates',()=>{
  const car=new Group(),body=new Mesh(new BoxGeometry(2,.58,4,2,6,120));
  const roof=new Mesh(new BoxGeometry(1.5,.59,1.6,2,6,70));
  body.position.y=.3;
  roof.position.set(0,.9,.32);
  car.add(body,roof);
  car.position.set(-1034,13,1850);
  car.rotation.y=2.3;
  car.userData.car={dimensions:new Vector3(2,1.2,4),
    axles:{rearZ:1.3,wheelbase:2.55,frontHalfTrack:.82,rearHalfTrack:.86}};
  const shade=drivingShadow(car), scene=new Scene();
  const shader={uniforms:{},vertexShader:ShaderLib.shadow.vertexShader,fragmentShader:ShaderLib.shadow.fragmentShader};
  shade.material.onBeforeCompile(shader);
  assert.equal(shade.receiveShadow,true);
  assert.equal(shade.castShadow,false);
  assert.deepEqual(shader.uniforms.wheelHubs.value.toArray(),[.82,1.3-2.55,.86,1.3]);
  const {data,width:w,height:h}=shader.uniforms.silhouette.value.image;
  const at=(x,y)=>Array.from(data.slice((w*y+x)*4,(w*y+x+1)*4));
  assert.deepEqual(at(w/2,h/2),[255,255,255,255]);
  assert.deepEqual(at(w/2,20),[255,255,0,0]);
  assert.deepEqual(at(0,h/2),[0,0,0,0]);
  scene.userData.night=true;
  shade.onBeforeRender(null,scene);
  assert.equal(shader.uniforms.afterDark.value,true);
  let closed=false;
  shader.uniforms.silhouette.value.addEventListener('dispose',()=>closed=true);
  shade.material.dispose();
  assert.ok(closed);
});

test('street daylight response is inactive in the showroom and at night',()=>{
  const m=bodyFinish(new MeshStandardMaterial(),'812');
  const shader={uniforms:{},fragmentShader:ShaderLib.physical.fragmentShader};
  m.onBeforeCompile(shader);
  const scene=new Scene();
  for(const night of [undefined,false,true,false]){
    scene.userData.night=night;
    m.onBeforeRender(null,scene);
    assert.equal(shader.uniforms.drivingSun.value,night===false);
  }
});

test('both windings keep rooftop equipment and the recessed entrance within the mapped footprint',()=>{
  const profile={storey:3.8,use:2,seed:4047};
  for(const sign of [1,-1]){
    const ring=[[0,0],[32,0],[32,23],[0,23]];
    if(sign<0)ring.reverse();
    const data=[38,0,ring,1,[],44265];
    const batch=new Batch(),glass=new FacadeBatch();
    const lobby=urbanBuildingDetail(batch,data,{},profile);
    assert.ok(batch.p.length && lobby?.length);
    for(const i of lobby){
      const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length],dx=u-x,dz=v-z;
      const len=Math.hypot(dx,dz);
      const at=(t,h,d)=>[x+t*dx+d*sign*dz/len,h,z+t*dz-d*sign*dx/len];
      assert.equal(recessedLobby(batch,glass,at,len,0,profile,0),3.8);
    }
    assert.equal(glass.rooms.length*3,glass.p.length*4);
    for(const b of [batch,glass])for(let j=0;j<b.p.length;j+=3){
      const [x,y,z]=b.p.slice(j,j+3);
      assert.ok(x>=0 && x<=32 && z>=0 && z<=23 && y>=0 && y<43);
    }
    for(const tags of [{roof:'spire'},{hengfu:true},{footprintSource:'survey'}]){
      const untouched=new Batch();
      assert.equal(urbanBuildingDetail(untouched,data,tags,profile),undefined);
      assert.equal(untouched.p.length,0);
    }
  }
});

