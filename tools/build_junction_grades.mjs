// Run after rebuilding the local network or race junctions. Keep the expensive
// network traversal out of the game and independent of the tile loading order.
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {loadNetwork} from './audit_local_street_network.mjs';
import {StreetPlan} from '../src/street-plan.js';

const assets='dist/assets';
const {main,graph}=loadNetwork(assets);
const patches=[];
for(const [id,road] of main.roads){
  // Some surface streets terminate at the pavement edge without a
  // routing port. Continue the level apron across those mouths as well.
  const intervals=({
    'yanan-stonegate':[[104,143]],
    'zhejiang-bridge':[[345,381],[1463,1489]],
    'north-suzhou':[[1723,1748]],
  })[id]??[];
  const file=assets+'/routes/'+id+'/junctions.json';
  const plan=existsSync(file) ? new StreetPlan(road,JSON.parse(readFileSync(file))) : null;
  for(const [a,b] of plan?.data.openings??[])intervals.push([a-6,b+6]);
  for(const refs of graph.portRefs.values())for(const port of refs){
    if(port.road!==id)continue;
    // On shallow merges the two pavements can overlap for considerably
    // longer than the width of the crossing. Stop before a climbing ramp.
    const limit=dir=>{
      const y=road.at(port.s).y;
      let distance=0;
      // Follow a shallow approach until all of its live lanes have left
      // the main surface. Do not project the deck over a parallel street.
      let extent=16;
      for(const index of graph.incident[port.node]){
        const arc=graph.arcs[index],forward=arc.a===port.node;
        const branch=graph.road('local-'+arc.road);
        for(let d=12;d<Math.min(60,arc.to-arc.from);d+=3){
          const s=forward ? arc.from+d : arc.to-d;
          const p=branch.at(s);
          let station=port.s;
          for(let k=0;k<3;k++){
            const q=road.at(station);
            station=Math.max(0,Math.min(road.length,station+(p.x-q.x)*q.tx+(p.z-q.z)*q.tz));
          }
          if((station-port.s)*dir<=0)break;
          const q=road.at(station),[l,r]=road.roadEdges(station);
          const u=(p.z-q.z)*q.tx-(p.x-q.x)*q.tz;
          if(u<l-branch.width/2 || u>r+branch.width/2)break;
          extent=Math.max(extent,Math.abs(station-port.s)+5);
        }
      }
      while(distance<extent){
        const level=road.at(port.s+dir*(distance+2)).y;
        if(level<.04 || level>1.08 || distance>=16 && Math.abs(level-y)>.48)break;
        distance+=2;
      }
      return port.s+dir*Math.max(5,distance);
    };
    intervals.push([limit(-1),limit(1)]);
  }
  const runs=[];
  for(const [a,b] of intervals.sort((a,b)=>a[0]-b[0])){
    if(runs.length && a<=runs.at(-1)[1])runs.at(-1)[1]=Math.max(runs.at(-1)[1],b);
    else runs.push([a,b]);
  }
  function segment(a,b){
    const s=(a+b)/2,p=road.at(s),start=road.at(a),end=road.at(b);
    if(b-a>2.5 && (b-a>22 || Math.hypot((start.x+end.x)/2-p.x,(start.z+end.z)/2-p.z)>.42 ||
        Math.abs((start.y+end.y)/2-p.y)>.003)){
      segment(a,s);segment(s,b);
      return;
    }
    if(p.y<.04 || p.y>1.12)return;
    let [l,r]=plan?.width(s)??road.roadEdges(s);
    const bank=road.parallelSection(s);
    if(bank && Math.abs((bank.level??p.y)-p.y)<.025){
      l=Math.min(l,bank.left);r=Math.max(r,bank.right);
    }
    const slope=(end.y-start.y)/(b-a);
    // Pad by the diagonal of one terrain cell, so even the knots on the
    // far side of a kerb belong to the junction. Positions in dm, y in mm.
    patches.push([p.x*10,p.z*10,p.tx*10000,p.tz*10000,(b-a)*5,
      (l-6)*10,(r+6)*10,p.y*1000,slope*10000].map(Math.round));
  }
  for(const [a,b] of runs)segment(a,b);
}
writeFileSync('tools/surveys/junction-grades.json',JSON.stringify(patches)+'\n');
console.log(patches.length,'junction cross sections');
