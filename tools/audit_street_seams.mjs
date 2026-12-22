// Exercise the actual vector asphalt, before decorative corner fills, on
// both sides of every graph junction. Run after build_street_seams.mjs.
// --repair writes short approach quads only for uncovered ground branches.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {loadNetwork} from './audit_local_street_network.mjs';
import {Batch} from '../src/city-geometry.js';
import {sideStreet} from '../src/route-scene.js';
import {wukangPavementIndex} from '../src/wukang-pavements.js';
import aprons from './surveys/street-aprons.json' with {type:'json'};

const repair=process.argv.includes('--repair');
// Discard previously generated corrections in this offline process so
// successive rebuilds are independent of the previous audit.
if(repair)for(const key of Object.keys(aprons))delete aprons[key];
const {graph}=loadNetwork('dist/assets');
const bins=new Map(),points=[],ways=new Set(),anchors=new Map();
const key=(x,z)=>Math.floor(x/10)*65536+Math.floor(z/10);
for(const [node,ids] of graph.incident.entries()){
  if(ids.length<2 && !graph.portRefs.has(node))continue;
  for(const id of ids){
    const arc=graph.arcs[id],road=graph.road('local-'+arc.road),way=graph.data.ways[arc.way][0];
    const dir=arc.a===node?1:-1,start=dir>0?arc.from:arc.to;
    for(const d of [.05,1,3]){
      if(d>arc.to-arc.from)continue;
      const s=start+dir*d,[l,h]=road.roadEdges(s);
      for(const u of [0,l*.63,h*.63]){
        const {x,y,z}=road.at(s,u),k=key(x,z);
        const p={x,y,z,node,id,way,error:Infinity};
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k).push(p);
        points.push(p);
      }
    }
  }
}
function triangle(x,y,z,a,b,c,d,e,f){
  const l=Math.floor(Math.min(x,a,d)/10),h=Math.floor(Math.max(x,a,d)/10);
  const top=Math.floor(Math.min(z,c,f)/10),bottom=Math.floor(Math.max(z,c,f)/10);
  a-=x;b-=y;c-=z;d-=x;e-=y;f-=z;
  const det=a*f-c*d;
  if(Math.abs(det)<1e-8)return;
  for(let m=l;m<=h;m++)for(let n=top;n<=bottom;n++)for(const p of bins.get(m*65536+n)??[]){
    const t=((p.x-x)*f-(p.z-z)*d)/det,u=((p.z-z)*a-(p.x-x)*c)/det;
    if(t< -1e-5||u< -1e-5||t+u>1.00001)continue;
    p.error=Math.min(p.error,Math.abs(y+b*t+e*u-p.y));
  }
}
const paving=wukangPavementIndex(JSON.parse(gunzipSync(readFileSync('dist/assets/streets/hengfu/pavements.json.gz'))));
const tile=name=>JSON.parse(readFileSync('dist/assets/city-world/tiles/'+name+'.json'));
const batch=new Batch(),solid=new Batch();
for(const [ix,iz] of tile('index').tiles){
  for(const row of tile(ix+'_'+iz).r){
    const [rank,width,line,layer,style,way,measured]=paving.measuredRoad(row);
    if(layer<0 || style)continue;
    for(const b of [batch,solid])b.p.length=b.c.length=b.uv.length=0;
    sideStreet(solid,batch,[rank,line,width,layer,style,way,measured]);
    if(!batch.p.length)continue;
    ways.add(way);
    if(repair){
      if(!anchors.has(way))anchors.set(way,new Set());
      for(const p of line)anchors.get(way).add(p.join());
    }
    for(let i=0;i<batch.p.length;i+=9)triangle(...batch.p.slice(i,i+9));
  }
}
const samples=points.filter(p=>ways.has(p.way));
const misses=samples.filter(p=>p.error>.025);
console.log({samples:samples.length,otherSurfaceOwners:points.length-samples.length,
  uncovered:misses.filter(p=>!Number.isFinite(p.error)).length,nodes:new Set(misses.map(p=>p.node)).size,
  over25mm:samples.filter(p=>p.error>.025).length});
if(repair){
  const patches={},seen=new Set();
  for(const {way,node,id} of misses){
    const arc=graph.arcs[id],road=graph.road('local-'+arc.road);
    if(road.deckWay || road.bridgeApproach || road.bridgeBed || seen.has(id+'/'+node))continue;
    const [x,z]=graph.data.nodes[node].map(v=>v/10);
    // Tile and graph coordinates are rounded independently to decimetres.
    const exact=anchors.get(way);
    const anchor=exact.has([x,z].join()) ? [x,z] : [...exact].map(k=>k.split(',').map(Number))
      .find(p=>Math.hypot(p[0]-x,p[1]-z)<.15);
    if(!anchor)continue;
    const dir=arc.a===node?1:-1,start=dir>0?arc.from:arc.to;
    const end=start+dir*Math.min(4,arc.to-arc.from);
    const section=s=>road.roadEdges(s).map(lane=>{
      const p=road.at(s,lane*.86);
      return [+p.x.toFixed(3),+p.z.toFixed(3)];
    });
    const [a,b]=section(Math.min(start,end)),[c,d]=section(Math.max(start,end));
    (patches[way]??=[]).push([...anchor,[b,d,c,a]]);
    seen.add(id+'/'+node);
  }
  writeFileSync('tools/surveys/street-aprons.json',JSON.stringify(patches)+'\n');
  console.log(seen.size,'approach fills');
}else if(misses.length){
  console.log(misses.slice(0,5));
  process.exitCode=1;
}
