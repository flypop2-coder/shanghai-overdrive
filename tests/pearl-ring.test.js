import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene,Raycaster,Vector3} from 'three';
import {addShanghaiStreets} from '../src/shanghai-streets.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {circlePoint,pearlCenter,islandCenter,pearlWay,pearlLocation,pearlStart} from '../src/pearl-site.js';

const load=file=>JSON.parse(readFileSync(new URL('../dist/assets/'+file+'.json',import.meta.url)));
const survey=load('shanghai/districts');
const lines=survey.streets.lines;
const scene=new Scene();
scene.userData.walkBase=0;
const walls=scene.userData.walls=new StreetAcoustics();
for(const i of [-1,0]){
  for(const [h,ring,base,,holes] of load('city-world/tiles/'+i+'_-2').b)addBuildingWalls(walls,ring,holes,base,h);
}
const streets=addShanghaiStreets(scene,survey,{data:{},at:()=>({x:0,z:0,tx:0,tz:1})},
  {crossings:[],signs:[]},[],null,{}, {'granite-paving':{map:null,repeat:[1,1]}},null,{pedestrianOnly:true});
scene.updateMatrixWorld();
const walk=createWalkSurfaces({scene,network:{nearby:()=>[]},survey:{extent:[-2000,-2500,2000,0],wet:()=>false}});

test('one Pearl Ring follows the bridge centreline, offset from the planted island',()=>{
  const model=scene.getObjectByName('陆家嘴 · 明珠环');
  assert.ok(model);
  const {center,level}=pearlStart;
  assert.equal(pearlLocation(...center,level),'陆家嘴 · 明珠环');
  assert.equal(pearlLocation(...center,0),'');
  assert.equal(pearlLocation(...islandCenter,.1),'陆家嘴环岛');
  const d=([x,z])=>Math.hypot(x-pearlCenter[0],z-pearlCenter[1]);
  assert.ok(d(islandCenter)>13&&d(islandCenter)<15);
  const surveyLine=lines.find(row=>row[4]===pearlWay)[1];
  assert.ok(surveyLine.every(p=>Math.abs(d(p)-58.75)<1.4));
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,16.01);
  for(let i=0;i<108;i++){
    for(const delta of [0,4.72,-4.72]){
      const [x,z]=circlePoint((i+.24)*Math.PI/54,delta);
      ray.ray.origin.set(x,25,z);
      const hits=ray.intersectObject(streets).filter(h=>h.object.userData.walkSurface==='paving');
      assert.ok(hits.some(h=>Math.abs(h.point.y-9)<.002));
      assert.ok(!hits.some(h=>h.point.y>9.01));
    }
  }
  const mat=model.getObjectByName('花簇').material;
  streets.userData.setNight(true);assert.ok(mat.emissive.r>0);
  streets.userData.setNight(false);assert.equal(mat.emissive.r,0);
});

test('walk both ways round the ring, through elevated junctions, down the flights and clear the mall wall',()=>{
  const ring=Array.from({length:426},(_,i)=>circlePoint(i*Math.PI*2/425));
  const paths=[['ring',ring,9,9]];
  for(const [id,start,end] of [[63127625,9,0],[104439069,0,6.48],[104439070,0,0],[104439072,9,6.48],
      [104439075,9,6.48],[104441053,9,0],[104441056,9,0],[166125933,9,0],[166125934,9,0],
      [166125935,6.48,6.48],[166125936,9,0],[188703989,6.48,0],
      [553692632,6.48,6.48],[553692633,6.48,0],[520629581,6.48,6.48],[166547266,6.48,0]]){
    const path=lines.find(row=>row[4]===id)[1].slice();
    // Last source node lies in the plane of the shopfront. Turn on the
    // bottom landing, leaving the physical wall in the collision survey.
    if(id===104441056)path.splice(-1,1,[-24.3,-1496.63],[-21.8,-1495.01]);
    if(id===520629581)path.splice(-1,1,[257.21,-1423.43]);
    paths.push([id,path,start,end]);
  }
  for(const [id,path,start,end] of paths){
    for(const [points,initial,target] of [[path,start,end],[path.toReversed(),end,start]]){
      let y=initial;
      for(let i=1;i<points.length;i++){
        const [a,b]=points[i-1],[x,z]=points[i],n=Math.ceil(Math.hypot(x-a,z-b)/.15);
        for(let j=0;j<=n;j++){
          const u=a+(x-a)*j/n,v=b+(z-b)*j/n,h=walk.sample(u,v,y);
          assert.ok(h&&Math.abs(h.y-y)<.24,id+' at '+[u,v,y,h?.y]);
          y=h.y;
        }
      }
      assert.ok(Math.abs(y-target)<.24,String(id));
    }
  }
});

test('Century Bridge retains the wide fork, shop forecourt and a single surface above the avenue',()=>{
  const bridge=scene.getObjectByName('陆家嘴 · 东方浮庭与世纪天桥');
  assert.ok(bridge);
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,5.2);
  // A section normal to the steel span. Both four-metre offsets used
  // to fall outside the generic strip. The street below stays separate.
  for(const u of [-4.04,-3.4,0,3.4,4.04]){
    const x=245-.410*u,z=-1532.46+.912*u;
    const h=walk.sample(x,z,6.48);
    assert.ok(h&&Math.abs(h.y-6.48)<.003,'width at '+u);
    assert.equal(pearlLocation(x,z,6.48),'陆家嘴 · 世纪天桥');
    assert.equal(pearlLocation(x,z,.08),'');
    ray.ray.origin.set(x,10,z);
    const hits=ray.intersectObject(streets).filter(hit=>hit.object.userData.walkSurface==='paving');
    assert.equal(hits.length,1);
    assert.equal(hits[0].object.parent,bridge);
  }
  for(const [x,z] of [[154,-1604],[194,-1577],[210,-1561],[286,-1473],[350,-1499]]){
    assert.ok(Math.abs(walk.sample(x,z,6.48)?.y-6.48)<.01,'plaza at '+[x,z]);
  }
  assert.equal(pearlLocation(154,-1604,6.48),'陆家嘴 · 东方浮庭');
  const sign=bridge.getObjectByName('东方浮庭 · 沿街店招');
  const panes=bridge.getObjectByName('世纪天桥 · 玻璃护栏');
  assert.ok(panes.material.transparent);
  streets.userData.setNight(true);
  assert.ok(sign.material.color.r>1);
  streets.userData.setNight(false);
  assert.ok(sign.material.color.r<1);
});

test('all six Line 2 access landings reach their covered thresholds and keep the public paths open',async()=>{
  const {stationExits}=await import('../src/century-site.js');
  assert.deepEqual(stationExits.map(a=>a[0]),[1,2,3,4,5,6]);
  for(const [id,x,z,dx,dz] of stationExits){
    const front=id===2?-6.48:id===3?-6.35:0;
    for(const reverse of [false,true]){
      let prev=(id===3||id===4||id===5)&&reverse?.312:.09;
      for(let j=0;j<=37;j++){
        const d=front-2.7+(reverse?37-j:j)*.1;
        const hit=walk.sample(x+dx*d,z+dz*d,prev);
        assert.ok(hit&&Math.abs(hit.y-prev)<.2,'exit '+id+' at '+[d,prev,hit?.y]);
        prev=hit.y;
      }
    }
  }
});

test('the pavement between metro exits 4 and 5 leaves the Century Avenue kerb and roadway clear',async()=>{
  const {stationExits}=await import('../src/century-site.js');
  const {frame}=await import('../src/pujiang-detail.js');
  const f=frame(stationExits[3].slice(1),stationExits[4].slice(1));
  const mesh=scene.getObjectByName('陆家嘴 · 东方浮庭与世纪天桥');
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.1);
  for(let i=0;i<105;i++){
    const s=i*.5-2;
    for(const d of [-5.31,3.82]){
      const [x,z]=f(s,d);
      ray.ray.origin.set(x,1,z);
      const hits=ray.intersectObject(mesh).filter(h=>h.object.userData.walkSurface==='paving');
      if(d<0)assert.ok(hits.length,'break in paving at '+s);
      else assert.equal(hits.length,0,'kerb covered at '+s);
    }
  }
});
