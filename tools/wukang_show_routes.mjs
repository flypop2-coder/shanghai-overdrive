// Export only full, legally directed public-road legs from the same graph used
// for free-drive navigation. Consumed by build_wukang_show_layout.py.
import { readFileSync } from 'node:fs';
import { loadNetwork } from './audit_local_street_network.mjs';

const { graph } = loadNetwork('dist/assets');
if (process.argv.includes('--bind')) {
  const marks=JSON.parse(readFileSync(0,'utf8'));
  const parts=new Map();
  for(let i=0;i<graph.data.edges.length;i++){
    const way=graph.data.ways[graph.data.edges[i][2]][0];
    if(!parts.has(way))parts.set(way,[]);
    parts.get(way).push(i);
  }
  const result=marks.map(mark=>{
    const [x,z]=mark.point??[mark.x,mark.z];
    let best, section;
    for(const i of parts.get(mark.way)??[]){
      const road=graph.road('local-'+i),hit=road.closest(x,z,0,road.length);
      if(!best||hit.cost<best.cost){best=hit;section=road;}
    }
    if(!best||best.cost>(mark.maximumDistance??4)**2)throw Error('Main show bay missing from navigation: '+mark.way+' at '+x+','+z);
    return {road:section.id,s:Math.round(best.s*100)/100};
  });
  console.log(JSON.stringify(result));
  process.exit(0);
}
const spine = [3020,3163,3164,5083,5084].map(i=>graph.road('local-'+i));
// A parade follows its booked streets even after more public through streets
// become routable. These are full directed ingress/return legs in the city graph.
const east = [[5085,-1],[5086,-1],[3162,-1],[3161,-1],[3160,1]];
const fuxing = [...east,[868,-1],[3158,1]];
const returns = {huashan:[...fuxing,[3165,1],[3166,1],[2309,1],[2310,1],[2311,1]],
  fuxing, hunan:[...east,[923,1],[924,1]]};
const roads = {}, circuits = {};
for (const [index,name] of [[0,'huashan'],[3,'fuxing'],[4,'hunan']]) {
  const legs = [...spine.slice(index).map(r=>[r.id,1]),...returns[name].map(([i,dir])=>['local-'+i,dir])];
  for (const [id,direction] of legs) {
    const road = graph.road(id);
    if (!(road.flags & (direction===1?1:2))) throw Error('Illegal direction on '+id);
    if (roads[id]) continue;
    // Crossing cuts are indexed along the original OSM axis. Local records
    // retain the original bends, even where a long way was split by navigation.
    const xy = Array.from(road.distances, s => {
      const {x,z}=road.point(s);
      return [x,z];
    });
    const middle = road.length/2;
    const lanesAt = s => [false,true].map(reverse=>road.trafficLane(s,reverse,road.title==='淮海中路'?1:0));
    roads[id]={name:road.name(),way:road.data.osmWays[0],xy,lane:lanesAt(middle),width:road.width,y:road.height(middle)};
    if(road.clearances){
      const stations=new Set([...road.distances,...road.clearances.map(row=>Math.min(road.length,row[0]))]);
      roads[id].laneProfile=[...stations].sort((a,b)=>a-b).map(s=>[s,...lanesAt(s)]);
    }
  }
  circuits[name]=legs;
}
console.log(JSON.stringify({roads,circuits,spine:spine.map(r=>r.id)}));
