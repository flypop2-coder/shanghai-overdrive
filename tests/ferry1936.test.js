import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {bankLots} from '../src/shanghai1936/river-towns.js';
import {buildTown} from '../src/shanghai1936/river-town-works.js';
import {firstFloor,upperFloor,pierSpace,toAisle,upperSupport} from '../src/shanghai1936/peking-pier.js';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {directory,address} from '../src/shanghai1936/directory.js';
import {directions,passageGuide} from '../src/shanghai1936/venues.js';
import {local,ferryBoxes,vesselAt,ramp,riverPace,advanceShip,ferryTraffic} from '../src/shanghai1936/ferry-plan.js';
import {PerspectiveCamera} from 'three';
import {riverPassage,limitFerryCamera} from '../src/shanghai1936/ferry-ride.js';
import {cars} from '../src/ui.js';
import {periodSpace,fitVehicle} from '../src/shanghai1936/arrival.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const {docks,lines}=net.ferries,plots=setPlots(net);
const book=directory(net,plots,[]);

test('1936 municipal service table, Wayside before the move and distinct Pudong Road legs',()=>{
 assert.deepEqual(lines.filter(l=>!l.long).map(l=>[l.name,l.metres,l.trips]),[
  ['春北线',470,70],['东东线',470,65],['塘董线',330,70],['其威线',470,40],['庆定线',890,40]
 ]);
 assert.deepEqual(lines.filter(l=>l.long).map(l=>l.name),['沪淞线']);
 assert.equal(book.search('其秦线')[0].label,'威赛公共码头');
 assert.equal(book.search('市轮渡').length,17);
 for(const label of ['浦东南路','浦东大道']){
  const at=book.search(label)[0];
  assert.equal(at.e.name,'浦东路');
  assert.equal(address(net,at).now,label);
  assert.equal(at.z> -1954,label==='浦东南路');
 }
});

test('landings are accessible from the curb and isolated from traffic and lots',()=>{
 const space=periodSpace(net,plots);
 for(const q of docks){
  const {destination:d,label}=q;
  assert.equal(book.search(label)[0],d);
  for(const a of ferryBoxes(q))for(const o of plots.slots.near(a.x,a.z,a.d+25)){
   if(!o.landing)assert.ok(!overlaps(a,o),label);
  }
  for(let i=0;i<=80;i++){
   const f=i/80;
   assert.ok(net.support(d.x+(q.entry.x-d.x)*f,d.z+(q.entry.z-d.z)*f,true)>=.2,label);
  }
  for(let v=-q.lane;v<=24;v+=.083){
   const {x,z}=local(q,0,v);
   assert.ok(net.support(x,z,true)>.2,label+' '+v);
   if(v< -6)continue;
   const at=space.surfaces.at(x,z,0,1,.28,1.8,true);
   assert.ok(Math.abs(at.floor-ramp(v))<1e-6,label);
   if(v>16)assert.ok(net.wet(x,z)&&net.support(x,z)<0,label);
  }
  const booth=local(q,4.11,-11);
  assert.ok(net.support(booth.x,booth.z,true)<.2,label);
  const edge=local(q,2.6,11);
  assert.ok(net.support(edge.x,edge.z,true)<.2,label);
 }
});

test('full hull clears both shorelines and all other landings, including the bend at Dinghai',()=>{
 for(const line of lines)for(let i=0;i<=(line.long?18000:800);i++){
  const {x,z,heading}=vesselAt(line,i/(line.long?18000:800));
  const frame={x,z,a:Math.sin(heading),b:Math.cos(heading)};
  for(const s of [-1,1])for(const j of [-1,0,1]){
   const p=local(frame,s*line.beam/2,j*(line.long?19:12.6));
   assert.ok(net.wet(p.x,p.z)&&!(net.pier(p.x,p.z)?.clearance>0),line.name+' '+i);
  }
 }
});

test('routing changes banks by passenger service only and resumes on the far bank',()=>{
 for(const line of lines)for(const q of line.stops){
  const a=q.destination,b=line.stops[q.east?0:1].destination;
  assert.equal(directions(b)(a),null);
  const path=passageGuide(net,b);
  const route=path(a);
  assert.equal(route.line.name,line.name);
  assert.equal(route.change.label,q.label);
  assert.equal(route.points.at(-1),a);
  assert.equal(path(b).distance,0);
 }
});

test('board at all seventeen aprons, move on deck, land and return on the next service',()=>{
 for(const line of lines){
  const p={...line.stops[0].destination.stroll},foot={};
  let whistles=0;
  const ferry=riverPassage(net,p,foot,{depart(){whistles++;}},()=>{});
  assert.equal(ferry.use(0),false);
  p.foot=true;
  assert.ok(ferry.use(0));
  ferry.step(.041,{walkForward:1},0,0);
  assert.ok(!ferry.approach);
  for(const q of line.stops){
   const side=q.side,to=line.stops[q.east?0:1];
   assert.ok(ferry.choose(q,to));
   Object.assign(p,q.destination.stroll);
   let t=0;
   assert.ok(ferry.use(t));
   while(ferry.approach&&t<18){
    const dt=[.016,.049,.095][Math.floor(t*79)%3];
    ferry.step(dt,{},0,t);t+=dt;
    if(!ferry.ride)assert.ok(net.support(p.x,p.z,true)>.19);
   }
   assert.ok(ferry.ride,q.label);
   assert.equal(ferry.ride.side,side);
   for(let i=0;i<60;i++){
    ferry.step(.09,{walkX:1,walkForward:-1,run:true},-ferry.ride.ship.heading,t+=.09);
    assert.ok(Math.abs(ferry.ride.u)<line.beam/2-1);
    assert.ok(ferry.ride.v<=(line.long?7.92:4.86));
    assert.ok(Math.abs(p.y-3.628)<.05);
   }
   if(side)assert.ok(ferry.use(t));
   for(let i=0;i<(side?25:2600)&&ferry.ride;i++)ferry.step(.09,{},0,t+=.09);
   assert.equal(ferry.berth()?.q.label,to.label);
   assert.ok(p.foot&&p.y===.84&&p.speed===0);
  }
  assert.equal(whistles,line.stops.length*2);
 }
});

test('historic lilong names point to different fitted gates and streets remain clear',()=>{
 const sites=new Set();
 for(const name of ['仁记里','东长里','昌兴里','东昌里','浦东里','市范里']){
  const o=book.search(name)[0];
  assert.equal(o.label,name);
  assert.equal(o.name,'东昌路');
  assert.equal(o.riverLot.type,'shikumen');
  assert.ok(net.support(o.x,o.z)>1);
  assert.ok(directions(o)(book.search('东昌路码头')[0]));
  sites.add(o.riverLot);
 }
 assert.equal(sites.size,6);
 const west=book.search('其昌西栈')[0],east=book.search('其昌东栈')[0],pier=book.search('其昌栈码头')[0];
 assert.ok(west.riverLot.x<pier.x&&pier.x<east.riverLot.x);
 assert.ok(plots.waterside.stalls.some(a=>a.street==='横街'));
 for(const q of plots.waterside.stalls){
  const d=q.d*.5+.59;
  assert.ok(net.support(q.x-q.b*d,q.z+q.a*d)<-1.2,q.street);
 }
});

test('on-board camera clears the funnel and wheelhouse without affecting an unobstructed orbit',()=>{
 const camera=new PerspectiveCamera();
 for(const line of lines)for(const angle of [0,1.12,-2.38]){
  const a=Math.sin(angle),b=Math.cos(angle),p={x:-166,z:34,y:3.628};
  const ride={ship:{line,heading:angle},u:0,v:1.28};
  const set=(u,v)=>camera.position.set(p.x+a*v+b*u,p.y+1.45,p.z+b*v-a*u);
  for(const [z,min,max] of [[-8,2.9,3.55],[12,3.35,line.long?6.94:3.94]]){
   set(0,z);limitFerryCamera(camera,p,ride);
   const dist=Math.hypot(camera.position.x-p.x,camera.position.z-p.z);
   assert.ok(dist>min&&dist<max);
  }
  set(9,0);const prev=camera.position.clone();
  limitFerryCamera(camera,p,ride);
  assert.ok(camera.position.equals(prev));
 }
});

test('a passing junk slows before entering the crossing and proceeds when it clears',()=>{
 const ship=ferryTraffic(lines)[0];
 advanceShip(ship,ship.line.legs[0].leave+ship.line.legs[0].duration*.5-11);
 const mid=vesselAt(ship.line,.5);
 const pos={x:mid.x,z:mid.z-40},dir={x:0,z:1};
 const pace=riverPace(pos,dir,[ship]);
 assert.ok(pace>=0&&pace<1);
 advanceShip(ship,ship.line.legs[0].duration*.5+11.5);
 assert.equal(riverPace(pos,dir,[ship]),2.72);
});

test('all 42 long-ferry itineraries call in the published order in both directions',()=>{
 const line=lines.find(l=>l.long),stops=line.stops;
 assert.deepEqual(stops.map(q=>q.label),['北京路长渡','西渡码头','庆宁寺长渡','东沟码头','高桥码头','光华码头','吴淞码头']);
 assert.ok(line.length>23000&&line.length<24700);
 const p={foot:true},ferry=riverPassage(net,p,{},{depart(){}},()=>{});
 for(const q of stops)for(const to of stops){
  Object.assign(p,local(q,0,20));
  if(q===to){assert.equal(ferry.choose(q,to),false);continue;}
  const d=Math.sign(to.side-q.side);
  assert.ok(ferry.choose(q,to));
  assert.ok(ferry.use(0));
  const via=[];
  for(let t=0;t<760&&ferry.ride;t+=.48){
   const {ship}=ferry.ride;
   assert.equal(ship.line,line);
   const prev=ship.progress;
   ferry.step(.48,{},0,t);
   assert.ok((ship.progress-prev)*d>=-1e-7);
   const k=ferry.calling();
   if(k&&via.at(-1)!==k.side)via.push(k.side);
   if(k)assert.ok(Math.hypot(ship.x-k.x,ship.z-k.z)<29);
  }
  assert.deepEqual(via,Array.from({length:Math.abs(to.side-q.side)-1},(_,i)=>q.side+d*(i+1)));
  assert.equal(ferry.berth()?.q.label,to.label);
 }
});

test('passengers can get off at a port of call, stay aboard or change destination on shore',()=>{
 const l=lines.find(l=>l.long),p={foot:true,...local(l.stops[0],0,20)};
 const ferry=riverPassage(net,p,{},{depart(){}},()=>{});
 assert.ok(ferry.use(0));
 assert.equal(ferry.stepOff(),false);
 assert.equal(ferry.choose(l.stops[0],l.stops[2]),false);
 for(let t=0;t<200&&!ferry.calling();t+=.5)ferry.step(.5,{},0,t);
 assert.equal(ferry.calling()?.label,'西渡码头');
 assert.ok(ferry.stepOff());
 assert.equal(ferry.berth().q.label,'西渡码头');
 assert.equal(ferry.targetFor(ferry.berth().q).label,'北京路长渡');
 assert.ok(ferry.choose(l.stops[1],l.stops.at(-1)));
});

test('both Beijing Road services share one hall, stairs and a return to the original gate',()=>{
 const gates=docks.filter(q=>q.hall);
 assert.equal(gates.length,2);
 const [a,b]=gates.map(q=>local(q,-q.hall.offset,20.65));
 assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<1e-7);
 const {x,z}=book.search('水上饭店')[0].stroll;
 assert.equal(net.pier(x,z).q.label,'北京路长渡');
 for(const q of gates){
  const p={...local(q,0,20.65),foot:true,heading:q.angle,y:firstFloor};
  const ferry=riverPassage(net,p,{},{depart(){}},()=>{});
  for(const up of [true,false]){
   if(!up)Object.assign(p,local(q,33-q.hall.offset,22.45));
   assert.equal(ferry.restaurant(),true);
   for(let i=0;i<2400&&ferry.stairs;i++){
    const last={...p};
    assert.ok(!ferry.berth());
    ferry.step(1/60,{walkX:1},0,i/60);
    assert.ok(Math.hypot(last.x-p.x,last.z-p.z,last.y-p.y)<.064);
    assert.ok((p.y-last.y)*(up?1:-1)>=-1e-7);
    const k=net.pier(p.x,p.z);
    assert.ok(k?.q.hall);
    if(k.v>20)assert.ok((p.y>2?upperSupport(k):k.clearance)>.18);
   }
   assert.equal(p.upstairs,up);
   assert.equal(p.y,up?upperFloor:firstFloor);
  }
  assert.equal(ferry.berth()?.q,q);
  assert.ok(ferry.use(0)&&ferry.ride);
  assert.equal(ferry.ride.ship.line,lines[q.index]);
  ferry.reset();assert.equal(p.upstairs,false);
 }
});

test('restaurant aisle routes avoid the tables, ticket queues and office corners',()=>{
 for(const [u,v,up] of [[-32,24,true],[-35,23,true],[31,24,true],[22,22.5,true],[13,17.45,false],[7,24.1,false]]){
  let x=u,z=v;
  const path=toAisle(u,v,up);
  assert.ok(path);
  for(const [a,b]of path){
   for(let i=0;i<=130;i++)assert.ok(pierSpace(x+(a-x)*i/130,z+(b-z)*i/130,up)>.18);
   x=a;z=b;
  }
  assert.equal(z,20.65);
 }
});

test('river-town lots, buildings and walking aprons fit both maps, without blocking roads',()=>{
 const river=plots.waterside.ports;
 assert.equal(river.length,bankLots.length);
 for(const d of river){
  const q=d.harbour;
  assert.equal(book.search(d.label)[0],d);
  assert.equal(d.e.name,q.road);
  assert.ok(net.support(d.x,d.z)>1);
  for(const a of plots.slots.near(q.x,q.z,Math.hypot(q.w,q.d)))if(a!==q)assert.equal(overlaps(a,q),false,d.label);
  for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
   const x=q.x+(q.a*q.w*i-q.b*q.d*j)/16,z=q.z+(q.b*q.w*i+q.a*q.d*j)/16;
   assert.ok(!net.wet(x,z)&&net.support(x,z)<-2,d.label);
  }
  for(let i=0;i<=95;i++){
   const x=d.x+(d.facade.x-d.x)*i/100,z=d.z+(d.facade.z-d.z)*i/100;
   assert.ok(net.support(x,z,true)>.19&&!net.wet(x,z),d.label+' apron '+i);
  }
  for(const night of [false,true]){
   let count=0,tanks=0;
   const h={};
   for(const op of ['box','rod','quad','cyl','ball','sign'])h[op]=(...args)=>{
    count++;
    for(const k of args.flat())if(typeof k==='number')assert.ok(Number.isFinite(k),d.label);
    if(op==='cyl'&&args[3]>4&&args[4]>5)tanks++;
    const pts=Array.isArray(args[0])?args.filter(Array.isArray):[args];
    for(const [x,y,z] of pts)assert.ok(Math.abs(x)<=q.w/2+.6&&Math.abs(z)<=q.d/2+.6&&y<q.h+1,d.label+' '+op);
   };
   buildTown(h,q,night);
   assert.ok(count>120&&count<2000,d.label+' '+count);
   if(q.kind==='dong')assert.equal(tanks,14);
  }
 }
 for(const q of plots.docks.filter(a=>a.name.startsWith('其昌')))assert.deepEqual([q.w,q.d,q.angle],[74,33,Math.PI]);
});

test('creek crossings have their own decks, and the riverside towns connect to the appropriate bank',()=>{
 const west=directions(net.visits[0]),east=directions(net.visits.find(o=>o.label==='浦东渡口'));
 for(const d of plots.waterside.ports){
  assert.equal(!!west(d),d.label.startsWith('吴淞'));
  assert.equal(!!east(d),!d.label.startsWith('吴淞'));
 }
 for(const e of net.edges){
  if(Math.min(e.z,e.Z)<-6100)assert.ok(west({e,d:0})||east({e,d:0}),e.name);
  if(e.bridge)continue;
  let water=0;
  for(let d=0;d<e.len;d+=1)if(net.wet(e.x+e.u*d,e.z+e.v*d))water++;
  assert.ok(water<=2,e.name+' '+e.x+' '+e.z+' '+water);
 }
 assert.ok(net.wet(-446,-16705));
 assert.equal(net.edges.some(e=>e.name==='淞滨路'),false);
});

test('changing vehicles near the fish market can use spare road width but never shifts into a neighbouring street',()=>{
 const place=book.search('吴淞鱼市')[0];
 const x2=cars.find(c=>c.id==='xpeng-x2');
 assert.ok(net.support(place.x,place.z)<x2.width/2);
 const at=fitVehicle(net,place,x2);
 assert.ok(at&&net.support(at.x,at.z)>x2.width/2);
 assert.equal(net.nearest(at.x,at.z).e,place.e);
 assert.ok(Math.hypot(at.x-place.x,at.z-place.z)<1);
 assert.deepEqual(fitVehicle(net,place,cars.find(c=>c.id==='su7')),{x:place.x,z:place.z});
 assert.equal(fitVehicle(net,book.search('唐家桥茶肆')[0],x2),null);
 assert.equal(fitVehicle(net,place.harbour,x2),null);
});
