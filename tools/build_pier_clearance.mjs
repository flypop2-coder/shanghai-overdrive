// Audit the actual dimensions of the procedural viaduct and surveyed bridge supports.
// Run from the game root after changing a road or a deck. OSM layers select
// the *lower* carriageway; an underpass below a pier's footing stays clear.
import {nanpuSupportsOwned} from '../src/nanpu-approaches.js';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {loadNetwork} from './audit_local_street_network.mjs';
import {surveyPierFrame,deckEdges} from '../src/survey-bridge-piers.js';
import {registeredDeckWay} from '../src/connected-junctions.js';
import {isEastDaming,northBundRoad} from '../src/north-bund-road.js';
import {StreetPlan,joinedEdges} from '../src/street-plan.js';
import {districtStreetSection} from '../src/district-road-sections.js';
import {elevatedDeck} from '../src/elevated-road-paint.js';

const {main,graph}=loadNetwork('dist/assets');
const json=p=>JSON.parse(readFileSync('dist/assets/'+p));
const cell=32, sites=new Map(), supports=[];
const key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
const plans=new Map(main.catalog.map(({id})=>[id,new StreetPlan(main.road(id),json('routes/'+id+'/junctions.json'))]));
const owned=new Map([...main.roads].map(([id,road])=>[id,new Set([...(road.data.osmWays??[]),...(road.data.sourceWayIds??[]),...(road.data.opposingWayIds??[])])]));
// Intersect the actual pier footprint with a strip of upper pavement. Offset
// the checked edges inward by 15 cm to allow for the renderer's 3 m chords.
function area(polygon) {
  if (polygon.length<3) return 0;
  const [x,z]=polygon[0];
  return Math.abs(polygon.reduce((sum,a,i)=>{
    const b=polygon[(i+1)%polygon.length];
    return sum+(a[0]-x)*(b[1]-z)-(b[0]-x)*(a[1]-z);
  },0))/2;
}
function intersection(subject,clip) {
  for(let i=0; i<4 && subject.length; i++){
    const a=clip[i],b=clip[(i+1)%4],c=clip[(i+2)%4];
    const side=p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
    const sign=Math.sign(side(c)),next=[];
    let p=subject.at(-1),dp=sign*side(p);
    for(const q of subject){
      const dq=sign*side(q);
      if((dp<0)!==(dq<0)){
        const f=dp/(dp-dq);
        next.push([p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1])]);
      }
      if(dq>=0)next.push(q);
      p=q;dp=dq;
    }
    subject=next;
  }
  return area(subject);
}
function slab(road,at) {
  const strips=[];
  let prev;
  const lo=Math.max(0,at-5), hi=Math.min(road.length,at+5);
  for(let j=0;j<=10 && lo<hi;j++){
    const t=lo+(hi-lo)*j/10, [l,r]=road.roadEdges(t), measured=plans.get(road.id)?.width(t)??[l,r];
    const a=road.at(t,Math.max(l,measured[0])+.15),b=road.at(t,Math.min(r,measured[1])-.15);
    const row=[[a.x,a.z],[b.x,b.z]];
    if(prev)strips.push([prev[0],prev[1],row[1],row[0]]);
    prev=row;
  }
  return strips;
}
function site(road,s,bund,lateral=false) {
  const p=road.at(s);
  if (p.y<=(bund?4:2.5) || nanpuSupportsOwned(road,s)) return;
  const source={road,s,bund,options:[]};
  const ownWays=owned.get(road.id);
  for(const delta of [0,-4,4,-8,8,-12,12]) {
    const at=s+delta, centre=delta?road.at(at):p;
    if(delta && (at<0 || at>road.length || road.section(at)[1]!==road.section(s)[1] ||
      centre.y<=(bund?4:2.5) || nanpuSupportsOwned(road,at) ||
      (road.id==='outer-ring' && at>50826 && at<51901))) continue;
    const [rx,rz]=bund?[1.2,1.05]:[.95,1.1], dir=bund?-centre.heading:0;
    const c=Math.cos(dir),t=Math.sin(dir),[left,right]=road.roadEdges(at);
    const sections=lateral || delta ? slab(road,at) : null;
    const offsets=lateral?[]:[0];
    if(lateral){
      for(let u=.5;u<=Math.min(12,Math.max(-left,right));u+=.5){
        if(-u>left)offsets.push(-u);
        if(u<right)offsets.push(u);
      }
    }
    for(const offset of offsets){
      const point=offset?road.at(at,offset):centre;
      const shape=[[-rx,-rz],[rx,-rz],[rx,rz],[-rx,rz]].map(([x,z])=>[point.x+c*x+t*z,point.z-t*x+c*z]);
      if(sections && sections.reduce((sum,quad)=>sum+intersection(shape,quad),0)<4*rx*rz-.00001)continue;
      const k=key(point.x,point.z);
      if(!sites.has(k))sites.set(k,[]);
      const candidate={road,s:at,offset,p:point,shape,bottom:bund?-1:-.45,top:point.y-(bund?1:.95),ownWays};
      sites.get(k).push(candidate);
      source.options.push(candidate);
    }
  }
  supports.push(source);
}
const surveyOnly = process.argv.includes('--survey-bridges');
if (!surveyOnly) for(const road of main.roads.values()){
  for(let s=-72;s<road.length+(road.closed?0:120);s+=36)
    if(road.id!=='outer-ring'||s<=50826||s>=51901)site(road,s,false);
  if(road.id==='bund-lujiazui')for(let s=-40;s<road.length+100;s+=78)
    site(road,s,true);
}
function overlaps(a,b){
  for(const poly of [a,b])for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length], dx=q[1]-p[1], dz=p[0]-q[0];
    if(!dx&&!dz)continue;
    const first=a.map(v=>dx*(v[0]-p[0])+dz*(v[1]-p[1]));
    const second=b.map(v=>dx*(v[0]-p[0])+dz*(v[1]-p[1]));
    if(Math.min(...first)>=Math.max(...second)||Math.min(...second)>=Math.max(...first))return false;
  }
  return true;
}

function check(a,b,id,way,station){
  const corners=[a.left,a.right,b.right,b.left], xs=corners.map(p=>p[0]),zs=corners.map(p=>p[1]);
  const l=Math.min(...xs)-1.65,r=Math.max(...xs)+1.65,t=Math.min(...zs)-1.65,u=Math.max(...zs)+1.65;
  for(let ix=Math.floor(l/cell);ix<=Math.floor(r/cell);ix++)for(let iz=Math.floor(t/cell);iz<=Math.floor(u/cell);iz++)
    for(const pier of sites.get(ix+','+iz)??[]){
      if(pier.hit || pier.p.x<l||pier.p.x>r||pier.p.z<t||pier.p.z>u)continue;
      if(id===pier.road.id && Math.abs(pier.s-station)<32 || way!=null && pier.ownWays.has(way))continue;
      if(pier.top <= Math.min(a.y,b.y)+.10 || pier.bottom>=Math.max(a.y,b.y)+2.15)continue;
      if(overlaps(pier.shape,corners))pier.hit=[id??way,station,a.y];
    }
}
function sample(road,plan){
  let previous,parallel;
  const n=Math.ceil(road.length/4);
  for(let j=0;j<=n;j++){
    const s=road.length*j/n,p=road.at(s);
    const edge=u=>[p.x-p.tz*u,p.z+p.tx*u];
    const [l,r]=plan?.width(s)??road.roadEdges(s), cross=road.carriageway?.(s);
    const v={left:edge(l+(cross?.leftMargin??0)),right:edge(r-(cross?.rightMargin??0)),y:p.y};
    if(previous)check(previous,v,road.id,undefined,s);
    previous=v;
    const bank=road.parallelSection?.(s);
    const w=bank && {left:edge(bank.left+(bank.leftMargin??0)),right:edge(bank.right-(bank.rightMargin??0)),y:p.y};
    if(parallel&&w)check(parallel,w,road.id,undefined,s);
    parallel=w;
  }
}
function audit(){
for(const road of main.roads.values())sample(road,plans.get(road.id));
for(let i=0;i<graph.data.edges.length;i++)sample(graph.road('local-'+i));
for(const filename of readdirSync('dist/assets/city-world/tiles')){
  if(filename==='index.json'||!filename.endsWith('.json'))continue;
  for(const [rank,width,line,layer,style,way] of json('city-world/tiles/'+filename).r??[]){
    if(style!==0 || layer<0 || line.length<2)continue;
    const deck=elevatedDeck(way,line),fallback=layer?layer*5.45+.05:.025+rank*.025;
    const edges=deck??joinedEdges(line,districtStreetSection(way)?.width??width);
    let prev;
    for(const e of edges){
      const nx=e.nx??0,nz=e.nz??0;
      const v={left:[e.left[0]-nx*(e.section?.leftMargin??0),e.left[1]-nz*(e.section?.leftMargin??0)],
        right:[e.right[0]+nx*(e.section?.rightMargin??0),e.right[1]+nz*(e.section?.rightMargin??0)],y:e.y??fallback};
      if(prev)check(prev,v,undefined,way);
      prev=v;
    }
  }
}
}
if (!surveyOnly) {
audit();
const firstPass=supports.splice(0), unplaced=[];
sites.clear();
for(const support of firstPass)
  if(support.options.every(c=>c.hit)){
    unplaced.push(support);
    site(support.road,support.s,support.bund,true);
  }
audit();
for(let i=0;i<unplaced.length;i++){
  const safe=supports[i].options.find(c=>!c.hit);
  if(safe)unplaced[i].options.push(safe);
}
const out={};
let moved=0, removed=0;
for(const support of firstPass){
  if(!support.options[0].hit)continue;
  const id=support.road.id+(support.bund?'@bund':'');
  const next=support.options.find(c=>!c.hit);
  (out[id]??={})[support.s]=next?.offset ? [next.s,next.offset] : next?.s??null;
  if(next)moved++;else removed++;
}
writeFileSync('src/pier-clearance.json',JSON.stringify(out)+'\n');
console.log({moved,removed},out['yanan-central'][4356],out['bund-lujiazui@bund'][6278]);

}

// The survey mesh owns its overpasses independently of the route viaducts.
// Match its exact slabs and endpoint heights, then move supports toward the
// nearest clear verge while keeping the full 0.72 x 0.88 m footprint inside.
sites.clear();
const streetSurvey=json('shanghai/districts.json').streets, nodeDeck=new Map(), footbridges=[];
const bridgeLines=streetSurvey.lines.filter(([kind,line,,bridge,id])=>
  bridge && (kind==='road'||kind==='walk') && !registeredDeckWay(id,line,bridge) &&
  !(kind==='road' && (isEastDaming(id)||id===northBundRoad.huangpuFrontage.way)));
for(const [kind,line,,,id] of bridgeLines) if(kind==='walk'){
  for(const p of line) nodeDeck.set(p.join(),Math.max(nodeDeck.get(p.join())??0,streetSurvey.heights[id]??6.48));
}
for(const [kind,source,width,,id] of bridgeLines){
  const express=kind==='road'?elevatedDeck(id,source):null;
  const line=express?.map(v=>v.p)??source, lengths=[0];
  for(let i=1;i<line.length;i++)lengths.push(lengths.at(-1)+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));
  const edges=express?.map(v=>[v.left,v.right])??deckEdges(line,id===48876367?9.7:kind==='road'?districtStreetSection(id)?.width??width:width);
  const quads=edges.slice(1).map((row,i)=>[...edges[i],row[1],row[0]]);
  const y=streetSurvey.heights[id]??(kind==='walk'?6.48:5.4);
  const height=i=>express?.[i].y??(kind==='walk'?nodeDeck.get(line[i].join())??y:y);
  for(let s=0;s<lengths.at(-1);s+=25){
    const options=[], ownWays=new Set([id]), road={id};
    for(let k=0;k<=22;k++)for(const delta of (k?[-k/2,k/2]:[0])){
      const station=s+delta, center=surveyPierFrame(line,lengths,height,station);
      if(!center)continue;
      const supportRow=edges[center.segment], reach=Math.ceil(Math.hypot(supportRow[1][0]-supportRow[0][0],supportRow[1][1]-supportRow[0][1])/2);
      const offsets=[0];
      for(let u=.5;u<=reach;u+=.5)offsets.push(-u,u);
      for(const offset of offsets){
        const p=offset?surveyPierFrame(line,lengths,height,station,offset):center;
        if(!p)continue;
        const shape=[[-.36,-.44],[.36,-.44],[.36,.44],[-.36,.44]].map(([x,z])=>[x+p.x,z+p.z]);
        if((delta||offset) && quads.reduce((sum,quad)=>sum+intersection(shape,quad),0)<.72*.88-1e-7)continue;
        const k=key(p.x,p.z);
        if(!sites.has(k))sites.set(k,[]);
        const candidate={road,s:station,offset,p,shape,ownWays,top:p.y-.62,bottom:0};
        sites.get(k).push(candidate);
        options.push(candidate);
      }
    }
    if(options.length)footbridges.push({id,s,options});
  }
}
audit();
// Also include the as-rendered district road ribbons, whose pavement edges
// may differ slightly from the lower-detail tile representation.
for(const [kind,line,width,bridge,id] of streetSurvey.lines){
  if(kind!=='road'||registeredDeckWay(id,line,bridge)||isEastDaming(id)||id===northBundRoad.huangpuFrontage.way)continue;
  const deck=elevatedDeck(id,line), edges=deck?.map(v=>[v.left,v.right])??deckEdges(line,id===48876367?9.7:districtStreetSection(id)?.width??width);
  const y=bridge?(streetSurvey.heights[id]??5.4):.013;
  let prev;
  for(let i=0;i<edges.length;i++){
    const [l,r]=edges[i],section=deck?.[i].section, nx=deck?.[i].nx??0,nz=deck?.[i].nz??0;
    const row={left:[l[0]-nx*(section?.leftMargin??0),l[1]-nz*(section?.leftMargin??0)],
      right:[r[0]+nx*(section?.rightMargin??0),r[1]+nz*(section?.rightMargin??0)],y:deck?.[i].y??y};
    if(prev)check(prev,row,undefined,id);
    prev=row;
  }
}
const surveyOverrides={};let adjusted=0,suppressed=0;
for(const {id,s,options} of footbridges){
  const first=options[0];
  if(!first.hit)continue;
  const target=options.filter(v=>!v.hit).sort((a,b)=>Math.hypot(a.s-s,a.offset)-Math.hypot(b.s-s,b.offset))[0];
  (surveyOverrides[id]??={})[s]=target?[target.s,target.offset]:null;
  if(target)adjusted++;else suppressed++;
  if(process.argv.includes('--verbose'))console.log(id,s,first.hit,'=>',surveyOverrides[id][s]);
}
console.log({surveyBridges:bridgeLines.length,pierCount:footbridges.length,adjusted,suppressed});
writeFileSync('src/survey-bridge-piers.json',JSON.stringify(surveyOverrides)+'\n');
