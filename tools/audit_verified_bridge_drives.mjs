// Exercise the public route planner, wheel surface and road ownership in both
// legal directions. Use a candidate graph before applying it to dist/assets.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {CityDriveCourse} from '../src/city-network.js';
import {elevatedWaySection,elevatedWayStation} from '../src/elevated-road-sections.js';
import {loadNetwork} from './audit_local_street_network.mjs';
import decks from './surveys/district-bridge-decks.json' with {type:'json'};
import survey from './surveys/district-bridge-approaches.json' with {type:'json'};

const assets=fileURLToPath(new URL('../dist/assets',import.meta.url));
const data=JSON.parse(readFileSync(resolve(process.argv[2] ?? assets+'/local-streets/network.json')));
const {main,graph}=loadNetwork(assets,data);
main.local=graph;

function axisEnds(way){
  const a=decks.ways[way][1];
  const start=[a[0]/5,a[1]/5],end=[...start];
  let length=0;
  for(let i=2;i<a.length;i+=2){
    end[0]+=a[i]/5;end[1]+=a[i+1]/5;length+=Math.hypot(a[i],a[i+1])/5;
  }
  return {start,end,length};
}

function endNode(nodes,pt){
  let distance=Infinity,best;
  for(const n of nodes){
    const [x,z]=data.nodes[n],d=Math.hypot(x/10-pt[0],z/10-pt[1]);
    if(d<distance){best=n;distance=d;}
  }
  if(distance>.35)throw Error('source abutment missing from graph (distance '+distance.toFixed(1)+'m)');
  return best;
}

function neighbors(node,target,arriving){
  const options=[];
  for(const id of graph.incident[node]){
    const arc=graph.arcs[id],way=data.ways[arc.way],atStart=arc.a===node;
    if(way[0]===target)continue;
    const forward=arriving?!atStart:atStart;
    if(!(way[2]&(forward?1:2)))continue;
    const reach=Math.min(24,(arc.to-arc.from)*.45);
    if(reach<1)continue;
    options.push({road:'local-'+arc.road,s:atStart?arc.from+reach:arc.to-reach});
  }
  return options;
}

function through(way,length,from,to){
  const drive=new CityDriveCourse(main,from,to),legs=drive.plan?.legs ?? [];
  let lo=Infinity,hi=-Infinity;
  for(const leg of legs){
    const road=graph.road(leg.road);
    if(road?.data.osmWays?.[0]!==way)continue;
    for(const s of [leg.from,leg.to]){
      const p=road.point(s),u=elevatedWayStation(way,p.x,p.z);
      lo=Math.min(lo,u);hi=Math.max(hi,u);
    }
  }
  return lo<.7 && hi>length-.7 ? drive : null;
}

function driveOver(way,drive){
  let previous,crest=-Infinity,maxStep=0,wheelError=0;
  const {length}=axisEnds(way);
  for(const leg of drive.plan.legs){
    const road=graph.road(leg.road),steps=Math.ceil(Math.abs(leg.to-leg.from)/.85);
    for(let i=0;i<=steps;i++){
      const p=road.point(leg.from+(leg.to-leg.from)*i/Math.max(1,steps));
      drive.project(p.x,p.z,drive.location.s);
      const wheel=drive.at(drive.location.s);
      if(Math.hypot(wheel.x-p.x,wheel.z-p.z)>.95)throw Error('lost horizontal wheel registration');
      wheelError=Math.max(wheelError,Math.abs(wheel.y-p.y));
      if(previous!==undefined)maxStep=Math.max(maxStep,Math.abs(wheel.y-previous));
      if(road.data.osmWays[0]===way){
        crest=Math.max(crest,wheel.y);
        if(survey.crossSections[way]) {
          const s=leg.from+(leg.to-leg.from)*i/Math.max(1,steps), cross=road.carriageway(s);
          const observed=elevatedWaySection(way,elevatedWayStation(way,p.x,p.z));
          const [l,r]=road.roadEdges(s);
          if(Math.abs(l-observed.left)+Math.abs(r-observed.right)>.02 ||
              cross.forward!==observed.forward || cross.opposing!==observed.opposing)
            throw Error('steering boundary or lane count differs from bridge mesh');
          const drivingLane=road.trafficLane(s,leg.to<leg.from);
          if(drivingLane<l+cross.leftMargin || drivingLane>r-cross.rightMargin)
            throw Error('traffic lane leaves registered marked pavement');
        }
        const owner=drive.active.data.osmWays[0],station=elevatedWayStation(way,p.x,p.z);
        // At a shared endpoint either adjoining way can own the exact same wheel surface.
        if(p.y>2.5 && owner!==way && Math.min(station,length-station)>1.2)
          throw Error('wheel projection left upper way at '+station.toFixed(1)+'m for '+owner+' (Y '+wheel.y.toFixed(2)+'m)');
      }
      previous=wheel.y;
    }
  }
  if(maxStep>.105 || wheelError>.095)throw Error('vertical handoff '+maxStep.toFixed(3)+'m, wheel error '+wheelError.toFixed(3)+'m');
  return {metres:Math.round(drive.plan.length),crestM:+crest.toFixed(2),largestStepM:+maxStep.toFixed(3),
    maxWheelErrorM:+wheelError.toFixed(3)};
}

function checkTrafficLane(way,drive) {
  // Put the vehicle in the actual signed traffic lane, including the lane
  // offset on Lechang Bridge. Crossings below must never acquire this car.
  let samples=0;
  for(const leg of drive.plan.legs) {
    const road=graph.road(leg.road), reverse=leg.to<leg.from;
    const steps=Math.ceil(Math.abs(leg.to-leg.from)/.85);
    for(let i=0;i<=steps;i++) {
      const s=leg.from+(leg.to-leg.from)*i/Math.max(1,steps);
      const lane=road.trafficLane(s,reverse),p=road.at(s,lane);
      const hit=drive.project(p.x,p.z,drive.location.s);
      const station=road.data.osmWays[0]===way?elevatedWayStation(way,p.x,p.z):null;
      if(station==null || Math.min(station,road.length-station)<2)continue;
      if(drive.active.data.osmWays[0]!==way || Math.abs(hit.y-p.y)>.1 || drive.roadGap>.05)
        throw Error('lost signed traffic lane at '+station.toFixed(1)+'m');
      samples++;
    }
  }
  return samples;
}

const report=[], failures=[];
for(const [key,site] of Object.entries(survey.bridges)){
  const way=Number(key);
  if(decks.navigationExcluded.includes(way))continue;
  try{
    const index=data.ways.findIndex(row=>row[0]===way);
    if(index<0)throw Error('missing public road');
    const nodes=new Set(data.edges.filter(edge=>edge[2]===index).flatMap(edge=>edge.slice(0,2)));
    const {start,end,length}=axisEnds(way),a=endNode(nodes,start),b=endNode(nodes,end);
    for(const [fl,n,m] of [[1,a,b],[2,b,a]]){
      if(!(data.ways[index][2]&fl))continue;
      let chosen,trafficDrive;
      for(const from of neighbors(n,way,true)){
        for(const to of neighbors(m,way,false)){
          try{chosen=through(way,length,from,to);}catch{}
          if(chosen) {
            if(survey.crossSections[way])trafficDrive=new CityDriveCourse(main,from,to);
            break;
          }
        }
        if(chosen)break;
      }
      if(!chosen)throw Error('no valid bank-to-bank drive in direction '+fl);
      report.push({way,place:site.place,direction:fl,...driveOver(way,chosen),
        ...(trafficDrive && {offsetLaneSamples:checkTrafficLane(way,trafficDrive)})});
    }
  }catch(error){failures.push({way,place:site.place,error:error.message});}
}
console.log(JSON.stringify({drives:report,failures},null,2));
if(failures.length)process.exitCode=1;
