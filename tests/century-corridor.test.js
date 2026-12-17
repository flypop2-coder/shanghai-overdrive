import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {Group,MeshBasicMaterial,Scene} from 'three';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {runAvenueRoutes} from './century-drive-probe.js';
import {columnIndex} from './road-clearance-probe.js';
import {Batch,meshInto} from '../src/city-geometry.js';
import {districtPaintBatches,signalPole} from '../src/district-junctions.js';
import {ringArms,pudongArms,centuryJunctions} from '../src/century-junctions.js';
import {centuryGroundTile} from '../src/century-crossings.js';
import {pedestrianStages,walkState} from '../src/century-indications.js';
import {lampReturns,walkPoles} from '../src/century-lamp-sites.js';
import {registeredDistrictLamps,decodeLampInventory} from '../src/district-street-lamps.js';
import {ringPlan,pudongPlan,signalAspect,walkingCycle} from '../src/traffic-signal-phases.js';
import {signalStops,redLightDistance} from '../src/traffic-signal-stops.js';
import {crossingZones,crossingRoom} from '../src/street-crosswalks.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import survey from '../tools/surveys/century-corridor.json' with {type:'json'};

const assets=new URL('../dist/assets/',import.meta.url);
const {main,graph}=loadNetwork(fileURLToPath(assets));
main.local=graph;
const road=i=>main.road('local-'+i),bund=main.road('bund-lujiazui');
const {edges,ways,nodes,source}=graph.data;

test('the through roads, feeders and two short links use the mapped one-way nodes',()=>{
  const {east,west,restrictions}=source.centuryAvenue;
  assert.equal(east.length,11);
  assert.equal(west.length,12);
  assert.equal(restrictions.length,15);
  const ids=[];
  for(let i=53668;i<=53691;i++){
    const [a,b,w]=edges[i],r=road(i);
    assert.equal(ways[w][2]&3,1);
    const p=r.at(0),q=r.at(r.length);
    for(const [index,{x,z}] of [[a,p],[b,q]]){
      assert.ok(Math.hypot(x*10-nodes[index][0],z*10-nodes[index][1])<.001);
    }
    ids.push(ways[w][0]);
  }
  assert.deepEqual([...new Set(ids)],[...east,...west]);
  for(const chain of [[7866,8952,7921,53668,53669,53670,2974],[53645,53671,53672,53669],
    [53671,53673,53676,53677,3118],[4101,53678,53679,53674,53675,3032,53691],
    [4987,53680,53681,53686,53687,53688,53689,53690,32],[53691,53685,53684,53682,4923]]){
    for(let j=1;j<chain.length;j++){
      const a=road(chain[j-1]),b=road(chain[j]);
      const p=a.at(a.length),q=b.at(0);
      assert.equal(edges[chain[j-1]][1],edges[chain[j]][0]);
      assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.041,a.id+' → '+b.id);
    }
  }
});

function turn(chain){
  let state=0;
  for(let j=1;j<chain.length;j++){
    const i=chain[j-1],k=chain[j],node=edges[i][1];
    assert.equal(node,edges[k][0]);
    assert.ok(state>=0,'forbidden before final turn');
    state=graph.turnContext(node,i,k,state);
  }
  return state;
}

test('via-way restrictions cannot be reset by transferring to another name for the same carriageway',()=>{
  for(const path of [[53646,53668],[9152,53688],[8953,8952,7921,9152],
    [4924,53678],[53677,9383],[53676,53685],[53682,4924],[53683,53678],
    [53687,8959],[53688,8952],[53684,53681,53679],[53680,53681,53679,53670],
    [53679,53670,53684],[53670,53684,53681],[53670,53684,53683]]){
    assert.equal(turn(path),-1,JSON.stringify(path));
  }
  for(const path of [[53646,9152,8959],[53645,53671,53672,53669],[7866,8952,7921,9152,8959],
    [53687,53688,53689,53690],[53670,53684,53682,4923],[53680,53681,53679,53674]]){
    assert.equal(turn(path),0,JSON.stringify(path));
  }
  const via=main.path({road:road(53669).id,s:125},{road:road(32).id,s:130});
  assert.ok(via.legs.some(l=>l.road===road(3032).id));
  assert.ok(!via.legs.some(l=>l.road===road(53670).id));
});

test('all eleven arrivals share their physical approach, stop, phase and pedestrian clearance',()=>{
  const indices=[7866,8953,53646,53671,53687,53669,53673,4101,53680,4926,53691];
  for(const [i,arm]of [...ringArms,...pudongArms].entries()){
    const r=road(indices[i]),mark=signalStops(r).find(m=>m.s===arm.s);
    const plan=i<ringArms.length?ringPlan:pudongPlan;
    assert.equal(r.data.osmWays[0],arm.way);
    assert.equal(mark.sign,1);
    assert.equal(mark.phase,arm.phase);
    assert.equal(mark.plan,plan);
    const p=r.at(mark.s);
    assert.ok(Math.hypot(p.x-arm.x,p.z-arm.z)<.2,r.id);
    const zone=crossingZones(r).toSorted((a,b)=>a.from-b.from)[0];
    assert.ok(zone.from>mark.s+.6&&zone.from<mark.s+18,r.id);
    const {stripe:{x,z}}=zone;
    assert.ok(crossingRoom(r,mark.s-8,1,4.6,100,{x,z,y:.45})<30);
    assert.equal(crossingRoom(r,mark.s-8,1,4.6,100,{x,z,y:20}),100);
    const red=70-arm.phase%34;
    assert.ok(Math.abs(redLightDistance(r,mark.s-8,1,0,red,4.6)-5.7)<.01);
    assert.ok(redLightDistance(r,mark.s-8,1,0,arm.phase<34?1:35,4.6)>40);
    if(arm.main){
      const shared=signalStops(bund).find(m=>m.s===arm.main);
      assert.equal(shared.phase,mark.phase);
      assert.equal(shared.plan,mark.plan);
    }
  }
  for(const i of [2974,4923,53675,53686,4880])assert.ok(!signalStops(road(i)).some(m=>m.s<28));
  assert.equal(crossingZones(bund).length,4);
  assert.equal(signalStops(bund).filter(m=>m.plan===ringPlan||m.plan===pudongPlan).length,4);
});

test('all-red walking intervals fit the diagonal and skew crossing at 1.2 m/s',()=>{
  assert.equal(pedestrianStages.length,10);
  for(const stage of pedestrianStages){
    const {a,b,phase,plan}=stage,L=Math.hypot(a[0]-b[0],a[1]-b[1]);
    let span=0,flashes=0;
    for(let t=0;t<walkingCycle(plan);t+=.125){
      const primary=signalAspect(t,phase,plan),other=signalAspect(t,phase+34,plan);
      assert.ok(primary==='red'||other==='red');
      const indication=walkState(stage,t);
      if(!indication)continue;
      assert.equal(primary,'red');assert.equal(other,'red');
      span+=.125;
      if(indication<0)flashes++;
    }
    assert.ok(span>L/1.2);
    assert.ok(flashes>0);
  }
});

test('both lamp inventories have clear crossings and the relocated heads point towards the road',()=>{
  assert.equal(walkPoles.flat().length,20);
  assert.equal(lampReturns.length,31);
  for(const file of ['central-street-lamps.bin','route-street-lamps.bin']){
    const bytes=readFileSync(new URL('shanghai/'+file,assets));
    const inv=decodeLampInventory(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    const all=[...registeredDistrictLamps(inv,main).cells.values()].flat().filter(p=>
      p.y>-1&&p.y<1.5&&p.x>=755&&p.x<1310&&p.z>-1350&&p.z< -1020);
    let changes=0;
    for(const p of all){
      assert.ok(!lampReturns.some(([x,z])=>x===p.x&&z===p.z));
      if(lampReturns.some(([,,x,z])=>x===p.x&&z===p.z))changes++;
      for(const {a,b,width}of pedestrianStages){
        const x=b[0]-a[0],z=b[1]-a[1],d=Math.hypot(x,z),u=p.x-a[0],v=p.z-a[1];
        const along=(x*u+z*v)/d,side=Math.abs(x*v-z*u)/d;
        assert.ok(along<-.32||along>d+.32||side>width/2+.32);
      }
    }
    assert.ok(changes>=28,changes);
  }
});

test('signal aspects, platform and landscaped islands keep the full driving envelope clear',t=>{
  const group=new Group(),material=new MeshBasicMaterial();
  const model=shoreModel('century-avenue',false),scene=new Scene();
  scene.add(group,model.group);
  t.after(()=>{
    group.traverse(o=>o.geometry?.dispose());material.dispose();model.release();
  });
  for(const [index,intersection]of centuryJunctions.entries()){
    const asphalt=new Batch(),solid=new Batch(),details=districtPaintBatches({});
    centuryGroundTile(index,-2,asphalt,details,solid,signalPole);
    const {paint,lenses,footways}=details;
    for(const batch of [asphalt,solid,paint,lenses,footways]){
      assert.ok(batch.p.length&&batch.p.every(Number.isFinite));
      meshInto(group,batch,material);
    }
    const phases=new Set();
    for(let i=0;i<lenses.c.length;i+=3){
      const [state,offset,plan]=lenses.c.slice(i,i+3);
      assert.equal(plan,index?pudongPlan:ringPlan);
      phases.add(offset+' '+state);
    }
    assert.equal(phases.size,6);
    assert.ok(paint.p.length>500*intersection.crossings.length);
  }
  const lights=model.group.getObjectByName('世纪大道 · 人行横道灯');
  for(const night of [true,false,true]){
    model.setNight(night);
    const colors=lights.geometry.attributes.color;
    scene.userData.trafficSeconds=0;lights.onBeforeRender(null,scene);
    assert.ok(colors.getX(0)>colors.getY(0));
    scene.userData.trafficSeconds=71;lights.onBeforeRender(null,scene);
    assert.ok(colors.getX(0)<.05);
  }
  const probe=columnIndex([scene],{instances:true,requireAsphalt:false,minHeight:.117});
  const list=[32,3983,4880,7866,7921,8952,8953,8959,9152,2177,3032,2974,4101,4923,4924,4926,3118,3119,9383,4987,4988];
  for(let i=53645;i<=53691;i++)if(i<53647||i>=53668)list.push(i);
  let count=0;
  for(const r of [...list.map(road),bund]){
    const end=r===bund?11520:Math.min(2680,r.length);
    for(let s=r===bund?10490:0;s<end;s+=.42){
      const [l,h]=r.roadEdges(s);
      for(const u of [l+.28,l+.87,(l-1.24)/2,-1.19,1.19,(h+1.24)/2,h-.87,h-.28]){
        const p=r.at(s,u);
        if(p.x<739||p.z< -1340||p.x>1621||p.z> -925)continue;
        probe(p,r,s);count++;
      }
    }
  }
  assert.equal(count,111320);
});

test('the west-facing stop is on a separate island with the eight mapped destinations',()=>{
  assert.equal(survey.trees.length,133);
  assert.equal(survey.moved.length,10);
  assert.equal(survey.lawns.length,18);
  assert.equal(survey.src.sha256,source.centuryAvenue.sha256);
  assert.deepEqual(survey.buses.map(r=>r[0]),[13239963,16130588,16130593,16813854,17719395,17719399,18164205,18270718]);
  const r=road(53669),[x,z]=survey.nodes[8955354776];
  assert.ok(Math.abs(r.project(x,z).lane)<6.6);
  const p=r.project(...survey.platform);
  assert.ok(p.lane>r.width/2+1.4&&p.lane<r.width/2+6);
  assert.equal(Object.keys(survey.paths).length,4);
});

test('an 812 negotiates all 28 eastbound and 32 westbound and northbound routes at both paces',()=>{
  const east=[
    [2230,2,2974,112],[2,4,2974,322],[53665,4,53669,274],[7866,13,2974,241],
    [53666,20,53676,19],[6203,128,2974,115],[8953,10,53669,200],[53645,24,2974,263],
    [53645,20,53673,126],[53645,48,53677,148],[53645,1,3983,92],[4101,388,2974,148],
    [4101,360,53675,52],[53671,14,3118,85],[53673,11,53675,53],[53673,41,3118,32],
    [53669,190,53677,43],[53669,9,53675,53],[53678,1,2974,277],[53678,2,53675,30],
    [53678,6,53677,201],[53672,1,53675,54],[53671,5,2974,137],[53668,1,53669,140],
    [4924,2,4880,62],[53673,267,53677,140],[53666,1,3032,12],[53645,11,3032,13]],
  west=[
    [4987,15,32,160],[4987,68,4923,59],[4987,42,53675,66],[4987,1,4880,105],
    [4987,90,53677,70],[53680,90,53686,77],[53680,180,53689,22],[53680,27,53674,5],
    [53680,45,53679,20],[3032,12,4923,47],[3032,4,32,55],[3032,9,4880,85],
    [3032,3,2974,90],[53691,20,53677,218],[53691,13,4923,44],[53691,14,53686,188],
    [53691,42,32,151],[53691,2,2974,72],[53691,11,4880,224],[53669,28,4923,54],
    [53666,28,4923,47],[53669,125,32,130],[53673,27,32,163],[53671,18,4923,52],
    [4101,350,32,114],[4101,322,53686,132],[4101,381,4880,220],[8953,1,32,154],
    [7866,5,32,91],[53666,5,32,99],[53686,11,32,150],[53687,1,32,164]];
  assert.equal(east.length+west.length,60);
  runAvenueRoutes(main,east.concat(west));
});
