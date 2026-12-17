import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import survey from '../src/traffic-stop-survey.json' with {type:'json'};
import district from '../tools/surveys/district-junction-index.json' with {type:'json'};
import {Course} from '../src/course.js';
import {signalStops} from '../src/traffic-signal-stops.js';
import {farSideSignal} from '../src/traffic-signal-mesh.js';
import {prepareRouteStopPaint,drawNativeStop} from '../src/route-stop-paint.js';

const asset=file=>JSON.parse(readFileSync(new URL('../dist/assets/'+file,import.meta.url)));
const graph=asset('local-streets/network.json');

test('local stop lines stay on their road edge and face a legal incoming vehicle movement',()=>{
  for(const [id,rows] of Object.entries(survey.local)){
    const edge=graph.edges[id],a=graph.nodes[edge[0]],b=graph.nodes[edge[1]];
    const flags=graph.ways[edge[2]][2];
    let x=a[0],z=a[1],length=0;
    for(let i=4;i<edge.length;i+=2){
      const dx=edge[i],dz=edge[i+1];length+=Math.hypot(dx,dz);x+=dx;z+=dz;
    }
    length=(length+Math.hypot(b[0]-x,b[1]-z))/10;
    let previous=-Infinity;
    for(const [s,sign,phase,scramble] of rows){
      assert.ok(s>=previous && s>=0 && s<=length+.051,id);
      assert.ok(sign===1 || sign===-1);
      assert.ok(flags & (sign===1?1:2),id);
      assert.ok((phase%34)<=8 && phase<=42 && (scramble===0||scramble===1));
      previous=s;
    }
  }
});

test('surface street lights remain separate from the runway, racing circuit and outer ring deck',()=>{
  for(const name of ['pudong-airport','shanghai-circuit','circuit-pitlane','outer-ring'])assert.equal(survey.routes[name],undefined);
  for(const [route,stations] of Object.entries(survey.routes)){
    const link=asset('city-world/network.json').links.find(r=>r.id===route);
    const data=link ?? asset(route==='bund-lujiazui'?'track.json':'routes/'+route+'/track.json');
    for(const [s] of stations){
      const section=data.sections?.findLast(row=>row[0]<=s);
      assert.ok(!['highway','elevated','tunnel','circuit'].includes(section?.[1]),route+' '+s);
      assert.ok(!data.underpasses?.some(pass=>s>=pass.start && s<=pass.end));
    }
  }
});

test('supplementary stop lines sit upstream of the connected OSM signal and have a unit approach axis',()=>{
  const nodes=new Set(survey.signalNodes.map(p=>p.join(',')));
  for(const [x,z,dx,dz,width,phase,scramble,nx,nz] of survey.heads){
    assert.ok(nodes.has([nx,nz].join(',')));
    assert.ok(Math.abs(Math.hypot(dx,dz)-1)<.00002);
    const ahead=(nx-x)*dx+(nz-z)*dz;
    assert.ok(ahead>.20 && ahead<42,JSON.stringify([x,z,ahead]));
    assert.ok(width>=2 && width<60);
  }
});

test('surface-street signals remain on their own carriageway beside the tunnel and divided boulevard',()=>{
  const road=new Course(asset('track.json'));
  const stations=signalStops(road).filter(m=>m.sign===1).map(m=>m.s);
  for(const s of [2476,10650.4])assert.ok(!stations.some(v=>Math.abs(v-s)<.2));
  for(const s of [2314.3,10547.9,10598.96])assert.ok(stations.includes(s));
  // Both original northbound stamps were on the zebra itself or the
  // outgoing arm. The new approach has one bar, before the skew crossing.
  for(const s of [10608.5,10716.9]){
    assert.ok(survey.routes[road.id].some(([station])=>station===s));
    assert.ok(!stations.includes(s));
  }
  assert.ok(signalStops(road).some(m=>m.s===10717.16&&m.sign===-1));
  // The surveyed OSM surface street still owns its bar and phase; its
  // centreline is 10.7 m to the right of a tunnel approach only 4.2 m wide on that side.
  assert.ok(district.roads['1254633092'][3].some(([d,sign,phase])=>d===1398 && sign===1 && phase===40));
  assert.ok(road.roadEdges(2476)[1]<4.3);
  assert.ok(survey.heads.some(head=>head[0]===1250.94 && head[1]===-1113.17 && head[5]===7));
});

test('far-side heads face approaching vehicles at their measured junction, clear of tunnels and bridge decks',()=>{
  const road=new Course(asset('track.json')),marks=signalStops(road);
  for(const s of [1656.2,2314.3,7903.2,8813.6,9379,10164.7,11741.04,11862.52,12095.64]){
    const mark=marks.find(m=>m.sign===1 && Math.abs(m.s-s)<.05),head=farSideSignal(road,mark,marks);
    assert.ok(head);
    assert.equal(head.phase,mark.phase);
    assert.equal(head.plan,mark.plan);
    for(const gap of [13,28]){
      const eye=road.at(s-gap),vx=head.x-eye.x,vz=head.z-eye.z;
      const forward=vx*eye.tx+vz*eye.tz,side=-vx*eye.tz+vz*eye.tx;
      assert.ok(forward>15 && Math.abs(side)<forward*.7,s+' camera frustum');
      assert.ok(head.dx*eye.tx+head.dz*eye.tz>.70,s+' orientation');
    }
  }
  for(const s of [2476,2800,5400,9800])
    assert.equal(farSideSignal(road,{s,sign:1,plan:0,phase:0},[]),null);
});

test('the actual road owns its stop stripe while paint on a neighbouring surface street stays visible',()=>{
  const road=new Course(asset('track.json')),p=road.at(1656.2);
  const bars=prepareRouteStopPaint({roads:new Map([[road.id,road]])});
  const bar=bars.find(b=>Math.abs((b.x-p.x)*p.tx+(b.z-p.z)*p.tz)<.1 &&
    Math.hypot(b.x-p.x,b.z-p.z)<9 && b.dx*p.tx+b.dz*p.tz>.95);
  assert.ok(bar && bar.width>9);
  const half=bar.width*.5,at=(u,h,d)=>[bar.x-p.tz*u+p.tx*d,p.y+h,bar.z+p.tx*u+p.tz*d];
  const quads=[],paint={quad:(...v)=>quads.push(v)};
  drawNativeStop(paint,at,-half,half,1,.026,.19,0);
  assert.equal(quads.length,0);
  drawNativeStop(paint,at,-half-4,half+4,1,.026,.19,0);
  assert.equal(quads.length,2);
  quads.length=0;
  drawNativeStop(paint,at,half+4,half+10,1,.026,.19,0);
  assert.equal(quads.length,1);
});
