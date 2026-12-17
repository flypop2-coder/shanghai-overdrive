import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {DoubleSide,Group,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {mergeStreetAsphalt,MountedRoadAsphalt,roadAsphalt} from '../src/asphalt-coverage.js';
import {Batch} from '../src/city-geometry.js';
import {CityDriveCourse} from '../src/city-network.js';
import {connectedPlan,junctionApproaches} from '../src/connected-junctions.js';
import {drawRoad,nativeRoadRemainders,sideStreet} from '../src/route-scene.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';

const assets=new URL('../dist/assets/',import.meta.url);
const read=name=>JSON.parse(readFileSync(new URL(name,assets)));
const {main}=loadNetwork(fileURLToPath(assets));
const asphalt=new MeshBasicMaterial({side:DoubleSide}), solid=new MeshBasicMaterial({side:DoubleSide});
const mats={road:asphalt,streetRoad:asphalt,solid,districtPaint:solid};
const hits=(objects,x,z,y)=>new Raycaster(new Vector3(x,y+.15,z),new Vector3(0,-1,0),0,.3)
  .intersectObjects(objects,true).filter(h=>h.object.material===asphalt).length;

test('Shimen merge keeps one complete deck through either streaming order and restores it when an owner leaves',()=>{
  const deck=main.road('yanan-central'), ramp=main.road('yanan-stonegate');
  const render=(r,from,to)=>drawRoad(r,from,to,mats,connectedPlan(main,r),false,false);
  const probes=Array.from({length:68},(_,i)=>ramp.at(ramp.length-115+.37+i*1.71,.31));
  for (const reverse of [false,true]) {
    const layer=new MountedRoadAsphalt(main), scene=new Group();
    const host=render(deck,3204,3334), branch=render(ramp,ramp.length-116,ramp.length);
    assert.ok(probes.filter(({x,z,y})=>hits([host,branch],x,z,y)>1).length>=35);
    for (const part of reverse?[branch,host]:[host,branch]) scene.add(layer.mount(part));
    for (const {x,z,y} of probes) assert.equal(hits([scene],x,z,y),1);
    scene.remove(host);
    for (const {x,z,y} of probes) assert.equal(hits([scene],x,z,y),1);
    scene.add(layer.mount(host));
    for (const {x,z,y} of probes) assert.equal(hits([scene],x,z,y),1);
    layer.clear();
    scene.traverse(n=>n.geometry?.dispose());
  }
});

test('coincident surveyed ways retain the pavement footprint including the wider Qiaojia carriageway',()=>{
  // One pair straddles a tile boundary. Two distinct ways can share just
  // one segment, then turn away from each other at both ends.
  const pairs=[['-14_-2',1391305598,1391305685],['7_-3',1473599596,1473599600],
    ['8_-3',1473599596,1473599600],['-1_0',1568568031,1568568032],
    ['-14_-6',977537844,1149846772],['-1_7',1322864156,1322864158],['-7_1',1361620485,1361620486]];
  for (const [tile,a,b] of pairs) {
    const rows=read('city-world/tiles/'+tile+'.json').r.filter(row=>row[5]===a || row[5]===b);
    const make=way=>{
      const batch=new Batch();
      for(const [rank,width,line,layer,style,id] of rows.filter(r=>r[5]===way))
        sideStreet(new Batch(),batch,[rank,line,width,layer,style,id]);
      return batch;
    };
    const batches=[make(a),make(b)], old=batches.map(batch=>batch.mesh(asphalt));
    mergeStreetAsphalt(...batches);
    const next=batches.map(batch=>batch.mesh(asphalt)).filter(Boolean);
    let duplicate=0;
    for(const row of rows) for(let i=1;i<row[2].length;i++) {
      const [p,q]=row[2].slice(i-1,i+1),dx=q[0]-p[0],dz=q[1]-p[1],length=Math.hypot(dx,dz);
      for(const t of [.12,.37,.64,.88]) for (const u of [-.46,-.2,.08,.33,.46]){
        const x=p[0]+dx*t-u*row[1]*dz/length,z=p[1]+dz*t+u*row[1]*dx/length;
        const before=hits(old,x,z,.08);
        duplicate+=Number(before>1);
        assert.equal(hits(next,x,z,.08),Number(before>0),tile+' '+[t,u]);
      }
    }
    assert.ok(duplicate>0,tile);
    for(const mesh of [...old,...next])mesh.geometry.dispose();
  }
});

test('projected clearance clips only coplanar pavement and interpolates its original texture coordinates',()=>{
  const batch=(x0,x1,y)=>{
    const b=new Batch(), pts=[[x0,y,-2],[x1,y,-2],[x1,y,2],[x0,y,2]];
    b.quad(...pts,[.2,.3,.4],pts.map(([x,,z])=>[x*2,z*3]));
    return b;
  };
  const upper=batch(-8,8,8), main=batch(-8,2,0), branch=batch(-2,10,.015);
  mergeStreetAsphalt(upper,main,branch);
  for(let i=0;i<branch.p.length;i+=3) {
    assert.ok(branch.p[i]>=2-1e-6);
    assert.ok(Math.abs(branch.uv[i/3*2]-branch.p[i]*2)<1e-6);
    assert.ok(Math.abs(branch.uv[i/3*2+1]-branch.p[i+2]*3)<1e-6);
  }
  assert.equal(upper.p.length,18);
  assert.equal(main.p.length,18);
  assert.ok(branch.p.length>0);
});

test('an imported district chunk clips only while visible, including its GLB node transform',()=>{
  const b=new Batch();
  b.quad([10,0,0],[16,0,0],[16,0,5],[10,0,5]);
  const layer=new MountedRoadAsphalt(main), mesh=roadAsphalt(b.mesh(asphalt),'yanan-stonegate');
  const source=mesh.geometry, fixed=mesh.clone(); fixed.position.set(3,.07,0);
  layer.mount(mesh);layer.setAuthored([fixed],[]);
  assert.equal(hits([fixed,mesh],14.1,1.2,0),1);
  assert.equal(hits([mesh],11,1.2,0),1);
  layer.setAuthored([],[fixed]);
  assert.equal(mesh.geometry,source);
  assert.equal(hits([mesh],14.1,1.2,0),1);
  layer.clear();source.dispose();
});

test('race basemap hands off only the drawn approach and the car follows the taper to its outer rail',()=>{
  const deck=main.road('yanan-central'),ramp=main.road('yanan-stonegate');
  const remaining=nativeRoadRemainders(deck,junctionApproaches(main,deck));
  const source=read('routes/yanan-central/city.json').roads.find(r=>r[5]===515126303);
  const runs=remaining(source[1],source[5],source[3]);
  assert.ok(runs.length && runs[0].length>1);
  for(const p of runs.flat()) assert.ok(ramp.project(...p,ramp.length-112).d<ramp.length-112);
  const drive=new CityDriveCourse(main,{road:deck.id,s:3288},{road:deck.id,s:3400});
  for(const event of [false,true]) {
    if(event)drive.followRace(deck,{resolve:()=>{throw Error('hidden internal edge used');}});
    const edge=deck.roadEdges(3288)[1],p=deck.at(3288,edge);
    const r={...p,road:deck.at(3288),d:3288,lane:edge,car:{width:1.96,length:4.55},rearSlip:0,speed:20};
    drive.resolve(r);
    const move=Math.hypot(r.x-p.x,r.z-p.z);
    assert.ok(move>.3 && move<.4);
    assert.ok(drive.inOpening(r,deck.roadEdges(r.d)));
  }
});
