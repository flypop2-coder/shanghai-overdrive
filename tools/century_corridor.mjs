// Export the drivable extents, including the opposite side of the original
// Bund circuit. build_century_corridor.py uses these as planted-bed cutouts.
import {fileURLToPath} from 'node:url';
import {loadNetwork} from './audit_local_street_network.mjs';
import {centuryJunctions,serviceMouth,centuryLandings} from '../src/century-junctions.js';

const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
main.local=graph;
const lines=[];
function sample(r,start,end,bank=false){
  let prev=null;
  const n=Math.ceil((end-start)/1.2);
  for(let i=0;i<=n;i++){
    const s=start+(end-start)*i/n,p=r.at(s);
    const c=bank?r.parallelSection(s):null;
    if(p.x<716||p.x>1380||p.z< -1400||p.z> -927||p.y< -1.1||p.y>1.3||bank&&!c){
      prev=null;
      continue;
    }
    const offset=d=>[p.x-d*p.tz,p.z+d*p.tx];
    const [l,u]=c?[c.left,c.right]:r.roadEdges(s);
    const row={left:offset(l),right:offset(u)};
    if(!prev)lines.push({key:r.id,left:[],right:[],bank});
    lines.at(-1).left.push(row.left);
    lines.at(-1).right.push(row.right);
    prev=row;
  }
}
const route=main.road('bund-lujiazui');
for(const bank of [false,true])sample(route,10400,11355,bank);
for(const [i,[a,b]]of graph.data.edges.entries()){
  if(![a,b].some(index=>{
    const [x,z]=graph.data.nodes[index];
    return x>=6820&&x<=15500&&z>=-15400&&z<=-8100;
  }))continue;
  const r=graph.road('local-'+i);
  if(r)sample(r,0,r.length);
}
process.stdout.write(JSON.stringify({lines,junctions:centuryJunctions,serviceMouth,landings:centuryLandings}));
