import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {columnIndex} from './road-clearance-probe.js';
import {Scene} from 'three';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {shoreWays,shoreBuildings,riverCatalog,outsideSites,riverLocation} from '../src/pujiang-sites.js';
import {streetBuildingRows} from '../src/drivable-clearance.js';
import {crossing,walkLines,highRoute,spanY,parkAccess,energyLoop,energyBack,financeLoop,eastLink,
  energyBase,energySkirt,financeBase,financeSkirt,dongchengSite,dongchengStops,huaneng,finance,
  busWalk,pavement,energyPath,bankPath,toSpan,accessWays} from '../src/dongcheng-site.js';
import {financialCityLine} from '../src/dongcheng-bus.js';
import {bankWest} from '../src/yincheng-site.js';
import {green} from '../src/park-sites.js';
import {mix,len} from '../src/pujiang-detail.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {RaceState} from '../src/physics.js';
import {CityDriveCourse} from '../src/city-network.js';
import {createTestAutopilot} from '../src/test-autopilot.js';
import {startingPose} from '../src/steering.js';
import {cars} from '../src/ui.js';

const root=new URL('../dist/assets/',import.meta.url);
const read=name=>JSON.parse(readFileSync(new URL('city-world/'+name+'.json',root)));
const {main,graph}=loadNetwork(fileURLToPath(root));
main.local=graph;
const road=(way,last=false)=>{
  const matches=e=>graph.data.ways[e[2]][0]===way;
  const i=last?graph.data.edges.findLastIndex(matches):graph.data.edges.findIndex(matches);
  assert.ok(i>=0,'missing '+way);
  return graph.road('local-'+i);
};

test('the two podiums no longer inherit tower heights in the street, flight and race models',()=>{
  const {entries}=read('landmarks/catalog');
  const city=riverCatalog(entries),race=outsideSites(entries,[dongchengSite],'-race');
  const tile=read('tiles/0_-2');
  for(const id of dongchengSite.replaceIds){
    assert.ok(entries.some(e=>e.surveyIds?.includes(id)));
    assert.ok(shoreBuildings.has(id));
    assert.deepEqual(city.filter(e=>e.replaceIds?.includes(id)).map(e=>e.id),[dongchengSite.id]);
    assert.ok(![...race,...city].some(e=>e.surveyIds?.includes(id)));
  }
  for(const [id,y]of [[energyBase,energySkirt],[financeBase,financeSkirt]]){
    const [old,ring,base,style,holes]=tile.b.find(row=>row[5]===id);
    assert.ok(old>180);
    assert.equal(streetBuildingRows([[old,ring,base,style,holes,id]],true)[0][0],y);
    assert.equal(streetBuildingRows([[old,base,ring,style,holes,id]])[0][0],y);
  }
  for(const id of accessWays)assert.ok(shoreWays.has(id));
  for(const id of [1192341085,47283779,40784465,1298040499,166332795,666886088])assert.ok(!shoreWays.has(id));
});

test('each spire ends at its registered height, and the two glazed towers share one day/night material',t=>{
  const model=shoreModel('dongcheng',false);
  t.after(()=>model.release());
  const peak=[0,0];
  for(const mesh of model.group.children){
    for(const attr of Object.values(mesh.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
    if(mesh.isInstancedMesh){assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));continue}
    const pos=mesh.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const which=pos.getZ(i)<-1650?0:1;
      peak[which]=Math.max(peak[which],pos.getY(i));
    }
  }
  assert.deepEqual(peak,[188,212]);
  const window=model.group.children.find(m=>m.name.includes('华能蓝玻璃')).material;
  const day=window.envMapIntensity;
  model.setNight(true);assert.ok(window.envMapIntensity<day);
  model.setNight(false);assert.equal(window.envMapIntensity,day);
  assert.equal(financialCityLine.length,13);
  assert.equal(financialCityLine[0],financialCityLine.at(-1));
  assert.equal(financialCityLine[6],'东城路陆家嘴环路');
  assert.ok(model.group.children.some(m=>m.name.includes(financialCityLine[6])));
});

function walking(t){
  const scene=new Scene(),walls=scene.userData.walls=new StreetAcoustics();
  scene.userData.walkBase=-.44;
  for(const id of ['lake','yincheng','dongcheng']){
    const model=shoreModel(id,false);
    t.after(()=>model.release());
    scene.add(model.group);
    if(model.barriers)walls.addModel(model.barriers);
    for(const b of model.buildings)addBuildingWalls(walls,b.ring,[],b.base,b.height);
  }
  scene.updateMatrixWorld(true);
  return createWalkSurfaces({scene,network:{nearby:()=>[]},survey:{extent:[0,-2048,1024,-1024],wet:()=>false}});
}
function traverse(walk,path,start=.18){
  let y=start,n=0,steps=0;
  for(let i=1;i<path.length;i++){
    const count=Math.ceil(len(path[i-1],path[i])/.131);
    for(let j=0;j<=count;j++){
      const p=mix(path[i-1],path[i],j/count),q=walk.sample(...p,y);
      if(!q||Math.abs(q.y-y)>.243)assert.fail('walk discontinuity '+[...p,y,q?.y]);
      if(Math.abs(q.y-y)>.145)steps++;
      n++;y=q.y;
    }
  }
  return {steps,n,y};
}

test('both flights meet the same curved deck and stay distinct from the paths underneath',t=>{
  const walk=walking(t);
  for(const path of [crossing.slice(0,2),crossing.slice(-2).reverse()]){
    const up=traverse(walk,path),down=traverse(walk,path.toReversed(),spanY);
    assert.equal(up.steps,39);assert.equal(down.steps,39);
    assert.ok(Math.abs(up.y-spanY)<.002&&Math.abs(down.y-.181)<.002);
  }
  for(const p of highRoute){
    assert.ok(Math.abs(walk.sample(...p,spanY).y-spanY)<.002);
    assert.match(riverLocation(...p,false,spanY),/天桥/);
    assert.doesNotMatch(riverLocation(...p,false,.08),/天桥/);
  }
  assert.ok(traverse(walk,green.paths[144724522][1]).y<.26);
  assert.ok(traverse(walk,crossing).steps===78);
  assert.ok(traverse(walk,crossing.toReversed()).steps===78);
  for(const [i,p]of dongchengStops.entries()){
    assert.ok(walk.sample(...p.center,p.level));
    assert.match(riverLocation(...p.center,false,p.level),[/天桥/,/华能联合/,/世界金融/][i]);
  }
});

test('the park, Huaneng reception, both stair landings, the bus platform and bank doors connect on foot',t=>{
  const walk=walking(t);
  const links=[...walkLines,energyLoop,financeLoop,energyBack,
   [...parkAccess,...crossing.slice(1),...eastLink.slice(1,3),...busWalk.slice(1)],
   [...bankWest,...pavement.slice(1,5),...toSpan.slice(1),...crossing.toReversed().slice(1)],
   [huaneng(32.45,-11.9),energyPath[1],energyPath[0],...pavement.slice(3,7),...bankPath.slice(1)],
   [dongchengStops[1].center,huaneng(32.45,0),huaneng(32.45,-12.73)],
   [dongchengStops[2].center,finance(32,13.51)]];
  const level=p=>huaneng.local(...p)[1]<0&&len(p,huaneng(32.45,-11.6))<2?.891:.18;
  for(const path of links)for(const line of [path,path.toReversed()]){
    const result=traverse(walk,line,level(line[0]));
    assert.ok(Math.abs(result.y-level(line.at(-1)))<.15,line.at(-1).join());
  }
  assert.equal(walk.sample(...huaneng(32.45,-13.35),.891),null);
  assert.equal(walk.sample(...finance(32,12.38),.178),null);
});

test('through and turning routes under the bridge reach the Ring, Dongcheng, Jinzhou and Yinzhou streets',()=>{
  const axle={wheelbase:2.75,rearZ:1.37,frontHalfTrack:.84,rearHalfTrack:.86},dt=1/60;
  const moves=[
    [1298335697,107,40784465,116],[40784465,28,40784465,186],
    [666886088,40,1298040499,82],[666886088,18,166332793,55,true],
    [666886088,40,47283779,66],[666886088,18,1192341085,61,true],
    [1192341085,13,1298040499,67],[10210595,16,1192341085,72,true],
    [1192341086,16,1192341085,50],[1192341085,13,10210595,29,false,true],
    [1192341085,22,40784652,49],[47283779,10,40784652,54,false,true]];
  for(const [way,s,dest,end,last,far]of moves){
    const from=road(way,last),to=road(dest,far);
    const drive=new CityDriveCourse(main,{road:from.id,s},{road:to.id,s:end});
    const race=new RaceState(drive,[cars.find(c=>c.id==='812')],[axle],drive);
    const spawn=drive.departure(),pilot=createTestAutopilot(race);
    Object.assign(race.player,startingPose(drive,spawn.s,spawn.lane,axle),{heading:spawn.heading});
    for(let t=0;t<70/dt;t++){
      race.step(dt,pilot.inputs(dt),false);
      if(t%4===0&&drive.navigation().left<3&&race.player.speed===0)break;
    }
    assert.equal(drive.active.id,to.id);
    assert.equal(race.hits,0);
    assert.ok(drive.navigation().left<2.6);
  }
});

test('bridge piers, gantry and hedge leave the traffic lanes and descending bore clear',t=>{
  const model=shoreModel('dongcheng',false);
  t.after(()=>model.release());
  const probe=columnIndex([model.group],{instances:true,requireAsphalt:false,minHeight:.065});
  for(const id of [40784465,666886088,1298040499,1192341085,47283779,166332793,40784652,1192341086]){
    for(const r of new Set([road(id),road(id,true)]))for(let s=.1;s<r.length;s+=.22){
      const {opposing,forward}=r.carriageway(s);
      for(let j=-opposing;j<forward;j++)for(const u of [-1,-.5,0,.5,1])
        probe(r.at(s,r.trafficLane(s,j<0,j<0?-1-j:j)+u),r,s);
    }
  }
  const bore=main.road('xinjian-hongkou');
  for(let s=0;s<390;s+=.22)for(let u=-3.46;u<3.53;u+=.38)probe(bore.at(s,u),bore,s);
});
