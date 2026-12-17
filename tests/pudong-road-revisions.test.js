import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import revisions from '../tools/surveys/pudong-road-revisions.json' with {type:'json'};
import sections from '../tools/surveys/district-road-sections.json' with {type:'json'};
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {deckHeight} from '../src/elevated-road-grades.js';
import {elevatedWayStation} from '../src/elevated-road-sections.js';

const base=new URL('../dist/assets/',import.meta.url);
const json=file=>JSON.parse(readFileSync(new URL(file,base),'utf8'));
const city=json('city-world/tiles/index.json');
const map=json('street-map/index.json');
const tiles=new Map();
function tile(folder,x,z){
  const path=folder+'/'+x+'_'+z+'.json';
  if(!tiles.has(path)) tiles.set(path,json(path));
  return tiles.get(path);
}
function chain(points){
  return points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);
}
function distance([x,z],points){
  let best=Infinity;
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],dx=points[i][0]-a,dz=points[i][1]-b;
    const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
    best=Math.min(best,Math.hypot(x-a-dx*t,z-b-dz*t));
  }
  return best;
}

test('each surveyed carriageway has one physical bed on the correct layer, including the split floodway bridges',()=>{
  for(const [key,feature] of Object.entries(revisions.roads)){
    const [,width,axis,level,style,way]=feature.row;
    const xs=axis.map(p=>p[0]),zs=axis.map(p=>p[1]);
    const [xmin,xmax,zmin,zmax]=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)].map(n=>Math.floor(n/city.size));
    const lines=[];
    for(let x=xmin;x<=xmax;x++)for(let z=zmin;z<=zmax;z++)
      for(const row of tile('city-world/tiles',x,z).r)if(row[5]===way){
        assert.deepEqual([row[1],row[3],row[4]],[width,level,style],key);
        lines.push(row[2]);
      }
    assert.ok(lines.length,key);
    assert.ok(Math.abs(lines.reduce((total,line)=>total+chain(line),0)-chain(axis))<1.8,key+' duplicated or missing pavement');
    if(feature.owner!==way)assert.equal(sections.ways[key],sections.ways[feature.widthOwner??feature.owner],key+' lane markings');
  }
  assert.equal(revisions.roads['1586205267'].row[1],3.8);
});

test('the directional creek and expressway strokes appear on the appropriate map scales',()=>{
  for(const id of [1325591902,1325591903,198863352,1586205269,1586205270,1586216390,1586290928]){
    const feature=revisions.roads[id],axis=feature.row[2];
    const sample=axis[Math.floor((axis.length-1)/2)].map((n,i)=>(n+axis[Math.ceil((axis.length-1)/2)][i])/2);
    const [rank,name,layer]=feature.newMap;
    for(const level of map.levels){
      if(level.id==='overview'&&rank>2 || level.id==='district'&&rank>4)continue;
      const [x,z]=sample.map(n=>Math.floor(n/level.size));
      const strokes=tile('street-map/'+level.id,x,z).r.filter(r=>r[0]===rank&&r[1]===name&&r[2]===layer);
      const limit={detail:1.7,district:5.5,overview:19.5}[level.id];
      assert.ok(strokes.some(r=>distance(sample,r[3])<limit),id+' '+level.id);
    }
  }
});

test('old Wenju and Shenjiang stations cross their actual bridge arcs without duplicating a route',()=>{
  const {graph}=loadNetwork(fileURLToPath(base));
  const expected=new Map([[33265,[1586205270,1213245848]],[33336,[1586290927,1586290928,1213398076]]]);
  for(const [index,ways]of expected){
    const road=graph.road('local-'+index),arcs=graph.splitArcs.get(index).map(id=>graph.arcs[id]);
    assert.deepEqual(road.data.osmWays,ways);
    assert.deepEqual(arcs.map(a=>graph.data.ways[a.way][0]),ways);
    assert.equal(arcs[0].from,0);
    assert.equal(arcs.at(-1).to,road.length);
    for(let i=1;i<arcs.length;i++){
      const join=graph.data.nodes[arcs[i].a],at=road.point(arcs[i].from);
      assert.equal(arcs[i-1].b,arcs[i].a);
      assert.equal(arcs[i-1].to,arcs[i].from);
      assert.ok(Math.hypot(at.x-join[0]/10,at.z-join[1]/10)<.12);
    }
  }
  const yard=graph.road('local-28555'),end=yard.point(yard.length);
  assert.ok(Math.hypot(end.x-11190,end.z+8167.1)<.13);
  for(const id of [410551337,410551338,198863352]){
    const axis=revisions.roads[id].row[2];
    for(const [x,z] of [axis[0],axis.at(-1)])
      assert.ok(Math.abs(deckHeight(id,elevatedWayStation(id,x,z))-.08)<.012,id+' bridgehead');
  }
});
