// Rebuild from the packaged local OSM network. Keep graph vertices even
// where the more aggressively simplified background tile omits them.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {loadNetwork} from './audit_local_street_network.mjs';
import {surveyAxis} from '../src/survey-axis.js';

const assets=new URL('../dist/assets/',import.meta.url);
const ways=[35422924,39688861,39688890,53672154,71521593,145007013,145007015,168993867,
  177714722,1068447144,1068447145,1068447146,1533388566,1533388567,
  1323408309,1323408310];
const {graph}=loadNetwork(fileURLToPath(assets));
const data=JSON.parse(gunzipSync(readFileSync(new URL('city-world/junctions/-1_-1.json.gz',assets))));
const axes=new Map(ways.map(id=>[id,surveyAxis(id,data[id][0])]));
const rows=new Map(ways.map(id=>[id,new Map()]));
for(const [i,[,,w]]of graph.data.edges.entries()){
  const id=graph.data.ways[w][0],a=axes.get(id);
  if(!a)continue;
  const xy=graph.coordinates(i);
  for(let n=0;n<xy.length;n+=2){
    const x=xy[n],z=xy[n+1],q=a.closest(x,z);
    if(q.dist>1)throw Error('Unexpected offset on way '+id);
    rows.get(id).set(q.s,[Math.round(x*10),Math.round(z*10)]);
  }
}
const output=[];
for(const [id,points]of rows){
  const a=axes.get(id);
  for(const s of a.knots){
    const [x,z]=a.at(s);
    if(!Array.from(points.keys()).some(u=>Math.abs(s-u)<.1))points.set(s,[Math.round(x*10),Math.round(z*10)]);
  }
  const row=[...points].sort(([s],[t])=>s-t).flatMap(([,p])=>p);
  for(let i=row.length-1;i>=2;i--)row[i]-=row[i-2];
  output.push('  "'+id+'":'+JSON.stringify(row));
}
writeFileSync(new URL('surveys/changzhi-axes.json',import.meta.url),'{\n'+output.join(',\n')+'\n}\n');
