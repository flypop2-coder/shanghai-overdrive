import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {CityDriveCourse,loadCityTile} from '../src/city-network.js';
import {Batch} from '../src/city-geometry.js';
import {sideStreet} from '../src/route-scene.js';

const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
main.local=graph;

test('motor lanes cross short links without catching an invisible cross-street kerb',()=>{
  for (const [name,...ids] of [
    ['鲁班路',4610,4844,4848], ['天目中路',3068,3069,3070],
    ['中山南二路',28540,28541,32886], ['汉阳路',240,47041,47334], ['浦东大道',3824,5040,4981],
  ]) {
    const [approach,middle,exit]=ids.map(i=>graph.road('local-'+i));
    assert.equal(middle.title,name);
    const lane=middle.trafficLane(middle.length/2,false);
    for (const step of [.32,4.05]) {
      const drive=new CityDriveCourse(main,{road:approach.id,s:approach.length-7});
      const length=14+middle.length;
      for(let i=0;i<=Math.ceil(length/step);i++) {
        const d=Math.min(length,i*step);
        const road=d<7 ? approach : d<7+middle.length ? middle : exit;
        const s=road===approach ? road.length-7+d : road===middle ? d-7 : d-7-middle.length;
        const p=road.at(s,lane),q=drive.project(p.x,p.z,drive.location.s);
        const car={x:p.x,z:p.z,heading:p.heading,road:q,lane:q.lane,d:q.d,rearSlip:0,speed:30,car:{width:1.96,length:4.85}};
        drive.resolve(car,null,()=>assert.fail(name+' contacted a kerb at '+d));
      }
      assert.equal(drive.active,exit);
    }
  }
});

test('a car inside a tight paved bend clears the kerbs while an actual overhang still hits',()=>{
  const road=graph.road('local-16628'),s=5.41,lane=road.trafficLane(s,false);
  for (const [offset,expected] of [[lane,true],[road.roadEdges(s)[1]+1,false]]) {
    const p=road.at(s,offset),car={...p,car:{width:1.96,length:4.85}};
    assert.equal(road.fitsPavedBend(s,car),expected);
  }
});

test('the outer lane of West Yan’an Road touches the rendered asphalt throughout a graded approach',()=>{
  const road=graph.road('local-2308'),way=road.data.osmWays[0];
  assert.equal(way,1007520281);
  const drive=new CityDriveCourse(main,{road:road.id,s:3});
  const axis=Array.from(road.distances,(_,i)=>[road.xy[i*2],road.xy[i*2+1]]);
  const asphalt=new Batch();
  sideStreet(new Batch(),asphalt,[2,axis,road.width,0,0,way]);
  for(let s=3;s<=15;s+=.43) {
    const p=road.at(s,road.trafficLane(s,false)),contact=drive.project(p.x,p.z,drive.location.s);
    let drawn;
    for(let i=0;i<asphalt.p.length;i+=9) {
      const [x,y,z,bx,by,bz,cx,cy,cz]=asphalt.p.slice(i,i+9);
      const det=(bx-x)*(cz-z)-(bz-z)*(cx-x);
      if(Math.abs(det)<1e-9) continue;
      const u=((p.x-x)*(cz-z)-(p.z-z)*(cx-x))/det;
      const v=((bx-x)*(p.z-z)-(bz-z)*(p.x-x))/det;
      if(u>=-1e-8 && v>=-1e-8 && u+v<=1+1e-8) {drawn=y+(by-y)*u+(cy-y)*v;break;}
    }
    assert.ok(Number.isFinite(drawn));
    assert.ok(Math.abs(contact.y-drawn)<.0001);
  }
});

test('outer tyres use the same transverse cut on both sides of the North Xizang Road bridge joint',()=>{
  const find=(way)=>graph.road('local-'+graph.data.edges.findIndex(e=>graph.data.ways[e[2]][0]===way));
  const bridge=find(39959340),approach=find(1064340569);
  const end=bridge.at(bridge.length,3.3),start=approach.at(0,3.3);
  assert.ok(Math.hypot(end.x-start.x,end.z-start.z)<.02);
  const drive=new CityDriveCourse(main,{road:bridge.id,s:bridge.length-5});
  let last;
  for (let d=-5;d<5;d+=.1) {
    const p=d<0 ? bridge.at(bridge.length+d,3.3) : approach.at(d,3.3);
    const hit=drive.project(p.x,p.z,drive.location.s);
    assert.ok(Math.abs(hit.lane-3.3)<.025 && Math.abs(hit.y-p.y)<.012);
    if(last!==undefined) assert.ok(Math.abs(hit.y-last)<.016);
    last=hit.y;
  }
  assert.equal(drive.active,approach);
});

test('sparse city tiles share an in-flight request, retry failures and retain negative tile coordinates',async t=>{
  const requests=[];
  t.mock.method(globalThis,'fetch',async url=>{
    const key=url.split('/').at(-1).split('?')[0];
    requests.push(key);
    if(requests.length===1) return new Response(null,{status:503});
    return Response.json(key.startsWith('group') ? {'-1_2':{r:[1]},'-2_3':{r:[2]}} : {r:[]});
  });
  const idx={tileEncoding:'gzip',sparseTileGroups:['-1_1']};
  await assert.rejects(loadCityTile(idx,-1,2));
  assert.deepEqual(await Promise.all([loadCityTile(idx,-1,2),loadCityTile(idx,-2,3)]),[{r:[1]},{r:[2]}]);
  assert.deepEqual(await loadCityTile(idx,2,2),{r:[]});
  assert.deepEqual(await loadCityTile({},3,-2),{r:[]});
  assert.deepEqual(requests,['group--1_1.json.gz','group--1_1.json.gz','2_2.json.gz','3_-2.json']);
});
