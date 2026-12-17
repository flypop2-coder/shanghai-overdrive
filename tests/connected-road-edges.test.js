import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {DoubleSide,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {CityDriveCourse} from '../src/city-network.js';
import {connectedPlan} from '../src/connected-junctions.js';
import {RoadBoundaries} from '../src/road-boundaries.js';
import {StreetPlan,makeStreetTile} from '../src/street-plan.js';
import {drawRoad} from '../src/route-scene.js';
import {deckHeight} from '../src/elevated-road-grades.js';
import {elevatedWayStation} from '../src/elevated-road-sections.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';

const assets=new URL('../dist/assets/',import.meta.url);
const {main,graph}=loadNetwork(fileURLToPath(assets));
main.local=graph;

test('Shimen ramp shares the visible deck and a driveable merge over 90 m before its graph node',()=>{
  const deck=main.road('yanan-central'), ramp=main.road('yanan-stonegate');
  const plan=connectedPlan(main,deck);
  const mat=new MeshBasicMaterial({side:DoubleSide});
  const mesh=drawRoad(deck,3204,3280,{road:mat,solid:mat,streetRoad:mat,districtPaint:mat},plan,false,false);
  const drive=new CityDriveCourse(main,{road:deck.id,s:3210},{road:ramp.id,s:640});
  for (const [s,open] of [[3210,false],[3238,true],[3253,true],[3270,true]]) {
    const p=deck.at(s,deck.roadEdges(s)[1]), tangent=new Vector3(-p.tz,0,p.tx);
    const ray=new Raycaster(new Vector3(p.x,p.y+.48,p.z).addScaledVector(tangent,-.7),tangent,0,1.45);
    assert.equal(ray.intersectObject(mesh,true).length===0,open,'visible rail at '+s);
    const r={...p,d:s,lane:deck.roadEdges(s)[1],road:deck.at(s),car:{width:1.96,length:4.55},rearSlip:0,speed:25};
    drive.resolve(r);
    assert.equal(Math.hypot(r.x-p.x,r.z-p.z)<.01,open,'contact at '+s);
  }
  for (let s=614;s<ramp.length;s+=1.5) {
    const p=ramp.point(s), node=deck.project(p.x,p.z,3329.399-(ramp.length-s));
    assert.ok(Math.abs(p.y-node.y)<.03);
    const native=deckHeight(515126303,elevatedWayStation(515126303,p.x,p.z));
    assert.ok(Math.abs(native-p.y)<.03);
  }
  mesh.traverse(o=>o.geometry?.dispose());mat.dispose();
});

test('a low, diverging deck retains its parapet underneath an ascending linked flyover',()=>{
  const road=(id,tx,tz,rise)=>({id,length:140,data:{},roadEdges:()=>[-4,4],
    at:s=>({x:s*tx,z:s*tz,y:s*rise,tx,tz})});
  const low=road('low',1,0,0), high=road('high',Math.cos(.09),Math.sin(.09),.065);
  const net={exitsAt:()=>[{s:0,exits:[{road:high.id,s:0}]}],road:()=>high};
  const plan=connectedPlan(net,low);
  assert.ok(plan.junctionAt(15,1));
  assert.ok(!plan.junctionAt(36,1));
  assert.ok(!plan.junctionAt(15,-1));
});

test('Nanjing West Road and Tongren Road remove the old kerb face and contact at the same crossing',()=>{
  const id='xintiandi-jingan',road=main.road(id);
  const survey=new StreetPlan(road,JSON.parse(readFileSync(new URL('routes/'+id+'/junctions.json',assets))));
  const p=[-4769.07,-123.73], match=v=>Math.hypot(v[0]-p[0],v[1]-p[1])<.013;
  const tile=survey.data.tiles.find(t=>t[4].some(line=>line.some(match)));
  const line=tile[4].find(l=>l.some(match)),i=line.findIndex(match), a=line[i], b=line[i+1];
  const plan=connectedPlan(main,road,survey);
  const kerb=new MeshBasicMaterial({side:DoubleSide}), ground=new MeshBasicMaterial({side:DoubleSide});
  function hits(layout) {
    const mesh=makeStreetTile(tile,layout,{kerb,road:ground,paving:ground});
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),normal=new Vector3(-dz/len,0,dx/len);
    const point=new Vector3((a[0]+b[0])/2,survey.ground(a)+.04,(a[1]+b[1])/2);
    const ray=new Raycaster(point.addScaledVector(normal,-.45),normal,0,.9);
    const visible=ray.intersectObject(mesh,true).some(hit=>hit.object.material===kerb);
    const bounds=new RoadBoundaries(road,[],layout), walls=bounds.sections[Math.floor((a[2]-road.pavementStart)/6)];
    const physical=walls.some(w=>Math.hypot(w.ax-a[0],w.az-a[1])<.001 && Math.hypot(w.bx-b[0],w.bz-b[1])<.001);
    mesh.traverse(o=>o.geometry?.dispose());
    return [visible,physical];
  }
  assert.deepEqual(hits(survey),[true,true]);
  assert.deepEqual(hits(plan),[false,false]);
  ground.dispose();kerb.dispose();
});
