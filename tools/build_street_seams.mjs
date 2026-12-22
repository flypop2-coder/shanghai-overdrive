// Rebuild from the complete set of tiles, before the game clips a road to a
// race or a camera window. Coincident projections of crossing lines do not
// establish connectivity. Only shared source vertices can own a join.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {wukangPavementIndex} from '../src/wukang-pavements.js';
import {joinedGroundStreet} from '../src/ground-road-joins.js';
import {districtStreetSection,surveyedRoadPoints,streetWidthAt} from '../src/district-road-sections.js';
import {registeredDeckWay} from '../src/connected-junctions.js';
import {elevatedDeck} from '../src/elevated-road-paint.js';
import {isDistrictCreekBridge} from '../src/route-scene.js';
import {surveyedApproach} from '../src/suzhou-bridgehead.js';
import {streetDatum} from '../src/street-elevation.js';

const read=file=>JSON.parse(readFileSync('dist/assets/'+file+'.json'));
const save=(name,data)=>writeFileSync('tools/surveys/'+name+'.json',JSON.stringify(data)+'\n');
const paving=wukangPavementIndex(JSON.parse(gunzipSync(readFileSync('dist/assets/streets/hengfu/pavements.json.gz'))));
const streets=read('local-streets/network');
const nodes=new Set(streets.nodes.map(([x,z])=>[x/10,z/10].join()));
const drivable=new Set(streets.ways.map(a=>a[0]));
const abutments=new Map(),interiors=new Set(),ends=new Map(),elevated=[],ground=new Set();
const tiles='city-world/tiles/';
for(const [x,z] of read(tiles+'index').tiles){
  for(const row of read(tiles+x+'_'+z).r){
    const [,width,line,layer,style,way,measured]=paving.measuredRoad(row);
    if(style || layer<0 || line.length<2 || registeredDeckWay(way,line,layer) || surveyedApproach(way))continue;
    const deck=elevatedDeck(way,line);
    if(!deck && layer===1 && !isDistrictCreekBridge(way)){
      if(!drivable.has(way))elevated.push({way,line});
      continue;
    }
    if(layer===1 && deck?.length){
      for(const edge of [deck[0],deck.at(-1)])abutments.set(edge.p.join(),edge.y);
    }
    if(layer===0 && !deck)for(const p of line)ground.add(p.join());
    if(drivable.has(way))for(let i=1;i+1<line.length;i++)interiors.add(line[i].join());
    if(!nodes.has(line[0].join())&&!nodes.has(line.at(-1).join()))continue;
    const w=measured ? width : districtStreetSection(way)?.width ?? width;
    const points=surveyedRoadPoints(way,line);
    const edges=deck??joinedGroundStreet(way,points||line,points ? p=>streetWidthAt(way,p,w) : w);
    if(edges.length<2)continue;
    for(const [edge,left,right] of [[edges[0],'left','right'],[edges.at(-1),'right','left']]){
      const key=edge.p.join();
      if(!nodes.has(key))continue;
      if(!ends.has(key))ends.set(key,[]);
      const offset=p=>[p[0]-edge.p[0],p[1]-edge.p[1]];
      const a=offset(edge[left]),b=offset(edge[right]);
      ends.get(key).push({way,a,b,angle:Math.atan2(-a[0],a[1]),y:edge.y});
    }
  }
}

// Where the outward tangents leave more than half a turn uncovered, join
// the two outer kerb tips to their common node. Never bridge a median or
// construct a square pad across the whole junction.
const corners={};
for(const [point,arms] of ends){
  if(arms.length<2||interiors.has(point))continue;
  arms.sort((a,b)=>a.angle-b.angle);
  for(let i=0;i<arms.length;i++){
    const a=arms[i],b=arms[(i+1)%arms.length];
    const gap=b.angle-a.angle+(i===arms.length-1 ? 2*Math.PI : 0)-Math.PI;
    if(gap<.001 || gap>Math.PI*.85 || !drivable.has(a.way) && !drivable.has(b.way))continue;
    if(Math.abs((a.y??streetDatum)-(b.y??streetDatum))>.035)continue;
    if(gap*Math.max(Math.hypot(...a.a),Math.hypot(...b.b))<.02)continue;
    const [x,z]=point.split(',').map(v=>Math.round(Number(v)*10));
    const owner=drivable.has(a.way) ? a.way : b.way;
    (corners[owner]??=[]).push([x,z,...[...a.a,...b.b].map(v=>Math.round(v*1000))]);
  }
}
save('street-corners',corners);

// An unprofiled layer-one bridge is not a constant 5.5 m vertical wall.
// Propagate distance from actual abutments along each connected span,
// including intermediate tile cuts. Known graded bridges remain separate.
const graph=new Map();
function vertex(p){
  const key=p.join();
  if(!graph.has(key))graph.set(key,{links:[],distance:ground.has(key)?0:Infinity});
  return graph.get(key);
}
for(const {line} of elevated)for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],u=vertex(a),v=vertex(b),d=Math.hypot(a[0]-b[0],a[1]-b[1]);
  u.links.push([v,d]);v.links.push([u,d]);
}
const queue=[...graph.values()].filter(v=>!v.distance);
for(const v of queue)for(const [u,d] of v.links){
  const s=v.distance+d;
  if(s<u.distance&&s<140){u.distance=s;queue.push(u);}
}
// Where an unprofiled span continues into a surveyed upper deck, honour
// both boundaries. Propagate the upper constraint across tile cuts too.
const upper={};
for(const [key,y] of abutments){
  const tip=graph.get(key);
  if(!tip || tip.distance===0 || y<=streetDatum)continue;
  const reach=Math.min(140,tip.distance);
  const slope=(y-streetDatum)/reach;
  const distances=new Map([[tip,0]]),pending=[tip];
  for(const node of pending)for(const [next,d] of node.links){
    const along=distances.get(node)+d;
    if(along<reach && along<(distances.get(next)??Infinity)){
      distances.set(next,along);
      pending.push(next);
    }
  }
  for(const [v,d] of distances){
    v.upper??=[];
    v.upper.push([y-d*slope,slope]);
  }
}
const ramps={};
for(const {line,way} of elevated){
  // Only vertices within the runout affect the surface. Distances are
  // measured along the polyline so neighbouring bends do not get joined.
  for(const p of line)for(const [y,slope] of vertex(p).upper??[])
    (upper[way]??=[]).push([p[0],p[1],+y.toFixed(4),+slope.toFixed(6)]);
  const anchors=line.filter(p=>vertex(p).distance<140);
  if(!anchors.length)continue;
  const rows=ramps[way]??=[];
  for(const p of anchors)rows.push(Math.round(p[0]*10),Math.round(p[1]*10),Math.round(vertex(p).distance*10));
}
save('street-ramps',{ramps,upper});
console.log(Object.keys(corners).length,'corner owners,',Object.keys(ramps).length,'unprofiled bridge approaches');
