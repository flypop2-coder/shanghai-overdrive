import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';

const directory=new URL('../dist/assets/',import.meta.url);
const {main,graph}=loadNetwork(fileURLToPath(directory));
main.local=graph;
const halls=[
  {id:'test-sha-t1',arrival:{way:10689587,point:[-14563.69,3422.69],y:.08}},
  {id:'test-sha-t2',arrival:{way:183941702,point:[-16450.15,3614.84],y:10.48}},
];
main.addLandmarkPlaces(halls);
const survey=graph.data.source.hongqiaoTerminalAccess;
// Other street extensions can be appended after the airport survey.
const newWays=new Set(survey.ways);
const airportEnd=1+graph.data.edges.findLastIndex(e=>newWays.has(graph.data.ways[e[2]][0]));
const addedFrom=airportEnd-survey.addedEdges;
const isApproach=road=>road.index>=addedFrom&&road.index<airportEnd;

test('both Hongqiao terminal kerbs are drivable from downtown and can return on the legal road directions',()=>{
  const bund={road:'bund-lujiazui',s:150};
  for(const hall of halls){
    const at=main.places.find(p=>p.id===hall.id);
    assert.ok(at,hall.id);
    const road=graph.road(at.road),point=road.at(at.s);
    assert.deepEqual(road.data.osmWays,[hall.arrival.way]);
    assert.ok(Math.abs(point.y-hall.arrival.y)<.02);
    assert.ok(Math.hypot(point.x-hall.arrival.point[0],point.z-hall.arrival.point[1])<.1);
    for(const [a,b] of [[bund,at],[at,bund]]){
      const route=graph.path(a,b);
      assert.ok(route?.length>14000 && route.length<24000);
      let prior;
      for(const leg of route.legs){
        const road=main.road(leg.road);
        if(road.local)assert.ok(road.flags&(leg.from<leg.to?1:2));
        if(prior && isApproach(road) && isApproach(prior.road)){
          const p=road.at(leg.from);
          assert.ok(Math.hypot(prior.p.x-p.x,prior.p.z-p.z)<.22);
          assert.ok(Math.abs(prior.p.y-p.y)<.12);
        }
        prior={p:road.at(leg.to),road};
      }
    }
  }
});

test('each newly routable airport approach has the matching painted axis in its streamed world tile',()=>{
  const tiles=new Map();
  assert.ok(addedFrom>=0 && survey.addedEdges===113);
  for(let i=addedFrom;i<airportEnd;i++){
    const road=graph.road('local-'+i),way=road.data.osmWays[0];
    assert.ok(newWays.has(way));
    const count=Math.max(1,Math.ceil(road.length/12));
    for(let j=0;j<count;j++){
      const s=(j+.5)/count*road.length,p=road.at(s);
      const cell=Math.floor(p.x/1024)+'_'+Math.floor(p.z/1024);
      if(!tiles.has(cell))tiles.set(cell,JSON.parse(readFileSync(new URL('city-world/tiles/'+cell+'.json',directory))).r);
      const fits=tiles.get(cell).some(r=>r[5]===way && r[4]===0 && r[2].slice(1).some(([x,z],k)=>{
        const [a,b]=r[2][k],dx=x-a,dz=z-b,d2=dx*dx+dz*dz;
        const u=d2?Math.max(0,Math.min(1,((p.x-a)*dx+(p.z-b)*dz)/d2)):0;
        return Math.hypot(a+u*dx-p.x,b+u*dz-p.z)<.18;
      }));
      assert.ok(fits,road.id+' / '+way+' in '+cell);
    }
  }
});
