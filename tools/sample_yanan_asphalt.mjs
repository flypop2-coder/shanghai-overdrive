// From the project root: node path/to/sample_yanan_asphalt.mjs /tmp/yanan-faces.json
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {Batch} from '../src/city-geometry.js';
import {sideStreet,drawRoad} from '../src/route-scene.js';
import {connectedPlan} from '../src/connected-junctions.js';
import {loadNetwork} from './audit_local_street_network.mjs';
import {MeshBasicMaterial} from 'three';
import {elevatedDeck} from '../src/elevated-road-paint.js';
import {pierStations,clearPierPoint} from '../src/pier-clearance.js';
const read=path=>JSON.parse(readFileSync('dist/assets/'+path,'utf8'));
const track=read('routes/yanan-central/track.json');
const marks=track.landmarks.filter(m=>m.kind==='interchange');
const index=read('city-world/tiles/index.json'),tiles=new Set(index.tiles.map(t=>t.join('_')));
const close=(x,z,pad)=>marks.some(m=>Math.abs(x-m.x)<pad && Math.abs(z-m.z)<pad);
const {main}=loadNetwork(resolve('dist/assets'));
const registered=new Set();
for(const road of main.roads.values())
  for(const id of [...road.data.sourceWayIds??[],...road.data.osmWays??[],...road.data.opposingWayIds??[]])registered.add(id);
const out=[],edges=[],deckPiers=[];
function save(positions,tag){
  for(let i=0;i<positions.length;i+=9){
    if(!close(positions[i],positions[i+2],560))continue;
    out.push([tag,...Array.from(positions.slice(i,i+9),n=>Math.round(n*1000)/1000)]);
  }
}
for(const key of tiles){
 const [x,z]=key.split('_').map(Number);
 if(!close((x+.5)*index.size,(z+.5)*index.size,index.size*.5+565))continue;
 for(const [rank,width,line,layer,style,way,registeredWidth] of read('city-world/tiles/'+key+'.json').r){
   if(style>1 || layer<0 || !line.some(([x,z])=>close(x,z,565)))continue;
   const asphalt=new Batch(); sideStreet(new Batch(),asphalt,[rank,line,width,layer,style,way,registeredWidth]);
   save(asphalt.p,way);
   const mark=marks.find(m=>m.mappedBridgeWays.includes(way));
   if(!mark || registered.has(way) || style!==0 || layer<1)continue;
   const deck=elevatedDeck(way,line);
   if(!deck)continue;
   function point(edge,key){
     const [x,z]=edge[key],dx=x-edge.p[0],dz=z-edge.p[1],len=Math.hypot(dx,dz);
     return [x,edge.y,z,dx/len,dz/len];
   }
   for(let i=1;i<deck.length;i++)for(const side of ['left','right']){
     const a=deck[i-1],b=deck[i];
     if(!Number.isFinite(a.y) || !Number.isFinite(b.y) || a.section.verifiedBed || b.section.verifiedBed)continue;
     edges.push([mark.name,way,point(a,side),point(b,side)]);
   }
 }
}
// Also validate the race basemap after restoring that route's original OSM ways.
// Its centreline is rounded differently from a tile edge in the free-drive map.
for(const row of read('routes/yanan-central/city.json').roads){
  const [rank,line,width,layer,style,way]=row;
  if(style>1 || layer<0 || !line.some(([x,z])=>close(x,z,565)))continue;
  const asphalt=new Batch();sideStreet(new Batch(),asphalt,row);save(asphalt.p,way);
}
const mat=new MeshBasicMaterial(),mats={road:mat,streetRoad:mat,solid:mat,districtPaint:mat};
for(const road of main.roads.values()){
 const plan=connectedPlan(main,road);
 for(let from=0;from<road.length;from+=240){
  const to=Math.min(road.length,from+240),p=road.at((from+to)/2);
  if(!close(p.x,p.z,680))continue;
  for(const s of pierStations(from,to)){
    const a=road.at(s),raw=road.section(s)[1],kind=plan.kindAt?.(s,raw)??raw;
    if(!['elevated','highway','street'].includes(kind)||a.y<=2.5)continue;
    const pier=clearPierPoint(road,s,a);
    if(pier)deckPiers.push([pier.x,pier.y,pier.z]);
  }
  drawRoad(road,from,to,mats,plan,false,false).traverse(m=>{
   if(m.userData.asphaltOwner)save(m.geometry.attributes.position.array,road.id);
   m.geometry?.dispose();
  });
 }
}
writeFileSync(process.argv[2],JSON.stringify({triangles:out,edges,deckPiers}));
