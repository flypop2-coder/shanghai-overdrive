import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {CityDriveCourse} from '../src/city-network.js';
import {southJunctions} from '../src/lujiazui-south-junctions.js';
import {signalStops} from '../src/traffic-signal-stops.js';
import {signalAspect} from '../src/traffic-signal-phases.js';
import {dividerOpen} from '../src/course.js';
import {intersectionPaintGap} from '../src/parallel-road.js';
import {RaceState} from '../src/physics.js';
import {startingPose} from '../src/steering.js';
import {createTestAutopilot} from '../src/test-autopilot.js';
import {cars} from '../src/ui.js';
import {groundRise,streetDatum} from '../src/street-elevation.js';

const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
main.local=graph;
const {ways,nodes,edges}=graph.data;
function edge(way,start){
  const i=edges.findIndex(([a,,w])=>ways[w][0]===way&&(start==null||nodes[a][2]===start));
  assert.ok(i>=0,'missing edge '+[way,start]);
  return 'local-'+i;
}
const across=edge(40784707),west=edge(40784707,495771117),connector=edge(1192341090),
  ring=edge(289722806),hotel=edge(1211164733),north=edge(1211164732,495635912),
  lower=edge(168949178),east=edge(803292726,8920858655),upper=edge(803292728),
  junction=edge(1192341082),south=edge(1192341082,495771300),
  sg=edge(964451984,1765485347),approach=edge(1192341091,495772550);

test('Huayuanshiqiao is split on the correct southbound lane and respects the Mingshang Rd restrictions',()=>{
  const n=nodes.findIndex(p=>p[2]===495771117);
  const j=Number(junction.slice(6));
  assert.ok(graph.data.interiorJunctions[j].some(([i,d])=>i===n&&Math.abs(d-19.836)<.0011));
  assert.equal(edges[Number(across.slice(6))][1],n);
  assert.equal(edges[Number(west.slice(6))][0],n);
  for(const id of [across,west,connector,ring,hotel]){
    const r=main.road(id);
    assert.equal(r.carriageway(r.length*.5).opposing,0);
    assert.equal(r.carriageway(r.length*.5).forward,id===ring||id===hotel?3:2);
    assert.equal(r.flags&3,1);
  }
  const m=nodes.findIndex(p=>p[2]===495635912);
  const left=edges.findIndex(([a,b,w])=>(a===m||b===m)&&ways[w][0]===40779134);
  assert.ok(left>=0);
  assert.equal(graph.turnContext(m,Number(hotel.slice(6)),left),-1);
  assert.equal(graph.turnContext(m,Number(hotel.slice(6)),Number(north.slice(6))),0);
  const v=graph.viaTurns.step(0,495635912,1211164733,40779134);
  assert.ok(v>0);
  assert.equal(graph.viaTurns.step(v,602360650,40779134,1211164730),-1);
});

test('both westbound lanes stay on the counterflow asphalt until they separate from the Bund course',()=>{
  const r=main.road(west),race=main.road('bund-lujiazui');
  let count=0;
  for(let s=.1;s<r.length;s+=.23){
    const c=r.at(s);
    assert.ok(Math.abs(c.y-groundRise(c.x,c.z)-streetDatum)<.026);
    if(s<102||s>197)continue;
    for(let lane=0;lane<2;lane++)for(const dx of [-.94,.94]){
      const p=r.at(s,r.trafficLane(s,false,lane)+dx);
      const q=race.project(p.x,p.z,12337-s),other=race.parallelSection(q.d);
      assert.ok(other&&q.lane>other.left-.1&&q.lane<other.right+.1,[s,q.lane,other?.left,other?.right].join());
      assert.ok(Math.abs(race.at(q.d,q.lane).y-p.y)<.027,'grade at '+s);
      count++;
    }
  }
  assert.ok(count>1600);
});

test('cars can drive to the IFC turn, hotel and Fucheng without jumping the divider or taking the wrong carriageway',()=>{
  const trips=[
    [approach,52,north,68,across,west,ring,hotel],
    [approach,70,lower,93,across,west,connector],
    ['yincheng-south',100,north,70,junction,west,ring,hotel],
    [east,16,upper,50,edge(1192417732)],
    [sg,52,lower,62,junction,west,connector],
    [west,25,ring,116],[ring,5,north,48,hotel],
    [west,60,lower,100,connector],[sg,120,upper,78,junction],
    [approach,115,south,91,across,junction]
  ];
  proveTrips(trips);
});

function proveTrips(trips,deadline=90){
  const axle={wheelbase:2.75,rearZ:1.37,frontHalfTrack:.84,rearHalfTrack:.86},dt=1/60;
  for(const [road,s,id,end,...via] of trips){
    const drive=new CityDriveCourse(main,{road,s},{road:id,s:end});
    const race=new RaceState(drive,[cars.find(c=>c.id==='812')],[axle],drive);
    const spawn=drive.departure(),pilot=createTestAutopilot(race),seen=[];
    Object.assign(race.player,startingPose(drive,spawn.s,spawn.lane??0,axle),{heading:spawn.heading});
    for(let i=0;i<deadline/dt;i++){
      race.step(dt,pilot.inputs(dt),false);
      if(seen.at(-1)!==drive.active.id)seen.push(drive.active.id);
      if(i%4===0&&drive.navigation().left<3&&race.player.speed===0)break;
    }
    // One lane shares the final race axis. Its two equivalent projections
    // may alternate at a tangent. Check the order of physical approaches.
    assert.deepEqual([...new Set(seen.filter(name=>via.includes(name)))],via);
    assert.equal(drive.active.id,id,[road,s,id,end].join());
    assert.equal(race.hits,0,[road,s,id,end].join());
    assert.ok(drive.navigation().left<2.6,[road,s,id,end,drive.navigation().left].join());
  }
}

const bund='bund-lujiazui',fromRiver=edge(40784697),fromNorth=edge(1211164730),
  fromShibu=edge(10211620),shibu=edge(1126658977),toShibu=edge(1211164735),
  toRiver=edge(1192341090),toCorner=edge(1192341089),toIFC=edge(1211164734),
  eastBend=edge(803292726,602360670),counter=edge(1192341094),outer=edge(1126658978),
  around=edge(1192341095),entrance=edge(168949174),down=edge(1192417721);

test('all four corner restrictions and both Shibu restrictions survive transfers at the same intersection',()=>{
  const rows=graph.viaTurns.rules.filter(([ref])=>ref>=16385663&&ref<=16385668);
  assert.equal(rows.length,6);
  for(const [,only,ids,vertices] of rows){
    assert.equal(only,false);
    let state=0;
    for(let i=0;i<vertices.length;i++){
      state=graph.viaTurns.step(state,vertices[i],ids[i],ids[i+1]);
      if(i+1<vertices.length)assert.ok(state>0);
    }
    assert.equal(state,-1);
    const ix=(way,n,at)=>edges.findIndex(r=>ways[r[2]][0]===way&&nodes[r[at]][2]===n);
    const origin='local-'+ix(ids[0],vertices[0],1),end='local-'+ix(ids.at(-1),vertices.at(-1),0);
    const p=main.path({road:origin,s:main.road(origin).length-45},{road:end,s:Math.min(40,main.road(end).length-.5)});
    assert.notDeepEqual(p.legs.map(l=>main.road(l.road).data.osmWays?.[0]),ids);
  }
  const start={road:bund,s:12180},goal={road:ring,s:70};
  const loop=main.path(start,goal);
  assert.ok(loop.legs[0].to>start.s);
  assert.ok(loop.legs.some(l=>l.road===west));
  const finish=main.road(bund).length;
  assert.equal(graph.mainPorts.get(bund).at(-1).s,finish);
  assert.ok(main.path({road:bund,s:finish},goal).length>100);
});

test('all eleven crossings form three open intersections with aligned signal cycles on both route systems',()=>{
  const b=main.road(bund),all=signalStops(b);
  assert.deepEqual(southJunctions.map(j=>j.crossings.length),[4,3,4]);
  for(const {arms,crossings} of southJunctions){
    assert.equal(arms.length,crossings.length);
    for(const a of arms){
      const r=a.way===1192417723?b:main.road(a.way===1192341082?south:a.way===40784707?west:edge(a.way));
      const bar=signalStops(r).find(m=>m.phase===a.phase&&m.sign===a.sign);
      assert.ok(bar,'no stop on '+a.way);
      const p=r.at(bar.s,a.way===10211620?-3.05:0);
      assert.ok(Math.hypot(p.x-a.x,p.z-a.z)<2);
      if(a.race){
        const s=Math.abs(a.race);
        assert.ok(dividerOpen(b.data,s)&&intersectionPaintGap(b.data,s));
        assert.ok(all.some(m=>m.s===s&&m.phase===a.phase&&m.sign===Math.sign(a.race)));
      }
      for(const other of arms){
        if(other.phase===a.phase)continue;
        for(let t=0;t<68;t+=.5)
          assert.ok(signalAspect(t,bar.phase)!=='green'||signalAspect(t,other.phase)!=='green');
      }
    }
  }
});

test('the three X3 junctions connect to Shibu, Fucheng, Dongtai and the original race course',()=>{
  const f=edges.findIndex(e=>nodes[e[0]][2]===84488206&&ways[e[2]][0]===1211164737);
  const river='local-'+f;
  assert.equal(nodes[graph.data.interiorJunctions[f][0][0]][2],602360669);
  proveTrips([
    [fromRiver,61,east,65,entrance,eastBend],[fromRiver,70,ring,100,entrance,toIFC],
    [fromRiver,42,counter,55,toShibu],[fromNorth,90,counter,103,down,toShibu],
    [fromNorth,220,east,66,down,entrance,eastBend],[fromNorth,119,lower,74],
    [west,95,counter,76,toRiver,down,toShibu],[west,123,ring,100],[west,125,lower,92],
    [around,10,ring,74,toCorner,toIFC],[around,10,lower,108,toCorner,toIFC,toRiver],
    [around,16,east,70,toCorner,eastBend],[toCorner,100,ring,101,toIFC],
    [toCorner,100,lower,84,toIFC,toRiver],[toCorner,100,east,57,eastBend],
    [toShibu,45,outer,110,counter,edge(1192341083)],[toShibu,115,fromShibu,74],
    [fromShibu,60,ring,63,shibu,toCorner,toIFC],[fromShibu,60,outer,84,counter],
    [around,10,fromShibu,48,shibu],[south,91,ring,113,around,toCorner,toIFC],
    [south,118,outer,134,edge(1298040455)],[edge(10639415),92,outer,125],
    [toShibu,80,edge(164957801),45,counter],[river,136,east,70,fromRiver],
    [edge(1211164737,495636197),214,east,67,river,fromRiver],
    [bund,11983,ring,61,toIFC],[bund,11829,lower,72,toIFC],
    [bund,12180,ring,70,east,west],[fromRiver,90,bund,12217,entrance],
    [fromRiver,90,bund,11967,toShibu,counter],[fromRiver,90,outer,210,counter],
    [fromNorth,150,edge(1192417715),95,outer]
  ]);
});

const mall=edge(10639405,84487663),fcNorth=edge(1211164737,495636197),fcSouth=edge(1211164737,84488206),
  pier=edge(1126658976),inbound=edge(961322851),outbound=edge(961322853),mingshang=edge(1211164731),
  link=edge(1211164736),toNorth=edge(10639415),slip=edge(1192341083),toSouth=edge(164957801),
  puming=edge(964420116),dongchang=edge(1255166880),westbound=edge(12655537,848698196),
  dongtaiExit=edge(10211697),toRing=edge(1192417731),toDongchang=edge(961323188,1782376799),
  dongtaiEntry=edge(1255166896);

test('Fucheng medians leave the Shibu and Huayuan turns clear from both directions',()=>{
  proveTrips([
    [mall,13,fcNorth,95],[mall,85,fcSouth,140],
    [mall,30,pier,189],[fcNorth,39,pier,130],
    [fcNorth,280,fcSouth,211],[fcNorth,209,fromRiver,90],
    [fcNorth,44,fromShibu,78],[fcSouth,141,fcNorth,192],
    [fcSouth,210,mall,82],[fcSouth,90,fromShibu,52],
    [fcSouth,100,pier,140],[fcSouth,75,fromRiver,65],
    [pier,125,fromShibu,70],[pier,133,fcSouth,50],
    [pier,122,fcNorth,110],[pier,127,fromRiver,100],
    [fromShibu,41,pier,155],[fromShibu,58,fcNorth,85],
    [lower,49,fcNorth,131],[lower,45,fcSouth,145],
    [lower,60,pier,150],[lower,50,fromShibu,71],
    [inbound,12,fromShibu,40],[inbound,20,pier,125],
    [inbound,21,outbound,60],[pier,88,outbound,62],
    [mingshang,120,fcNorth,160],[fcNorth,155,mingshang,123],
    [mall,55,mingshang,110],[mingshang,102,mall,61]
  ],125);
});

test('the Shibu ring transfer avoids an immediate reversal on the same edge',()=>{
  proveTrips([
    [link,3.4,counter,40,fromShibu,fcSouth,fromRiver],[around,23,counter,79,fromShibu,fcSouth,fromRiver],
    [link,3.4,toNorth,50,fromShibu,pier,outbound],[link,3.4,slip,12],
    [shibu,10,counter,31],[link,4.31,counter,10,fromShibu,fcSouth,fromRiver],
    [link,4.31,toSouth,124],[around,21,outer,80,fromShibu,pier,outbound],
    [link,4.31,outer,80,fromShibu,pier,outbound],[fromShibu,62,counter,22],
    [fromShibu,32,fcSouth,50]
  ],125);
});

test('Dongchang terminal and the two eastern crossings connect Puming to Yincheng and Dongtai',()=>{
  proveTrips([
    [toSouth,51,puming,83],[toSouth,78,inbound,48],
    [toSouth,54,dongchang,139],[toNorth,37,fromRiver,94],
    [westbound,88,inbound,46],[westbound,78,pier,89],
    [westbound,172,toNorth,96],[westbound,133,puming,65],
    [outbound,23,toNorth,82],[outbound,25,dongchang,194],
    [outbound,25,puming,82],[puming,155,toNorth,162],
    [puming,153,inbound,45],[puming,135,dongchang,133],
    [pier,92,toNorth,91],[pier,105,dongchang,189],
    [fcNorth,237,puming,90],[fromShibu,55,dongchang,162],
    [dongchang,42,dongtaiExit,78],[dongchang,63,toRing,72],
    [toDongchang,19,westbound,155],[toDongchang,16,dongtaiExit,65],
    [dongtaiEntry,42,westbound,150],[dongtaiEntry,53,toRing,75],
    [dongchang,178,fromRiver,111],[puming,92,fromShibu,59],
    [fromRiver,101,puming,59],[fromRiver,118,westbound,142],
    [inbound,11,puming,55],[pier,78,dongtaiExit,136]
  ],125);
});
