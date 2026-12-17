// Preserve all the working turning points when the projected city vector
// tile has simplified the foreground road more than the navigation mesh.
import {readFileSync,writeFileSync} from 'node:fs';

const path=new URL('../dist/assets/local-streets/network.json',import.meta.url);
const data=JSON.parse(readFileSync(path));
const selected=new Set([165591945,40779706,40784645,964451985,1211152324,964451993,
  47279978,8792644,1192417702,40784445,1211152323,964451987,1255166894,1123874558,
  666886089,1196008695,1217052984,1262057001,49233715,1262056995,1217052985,
  ...data.source.centuryAvenue.east,...data.source.centuryAvenue.west]);
const spans=new Map();
for(const [a,b,w,,...steps] of data.edges){
  const id=data.ways[w][0];
  if(!selected.has(id))continue;
  const p=data.nodes[a].slice(0,2);
  const points=[p.slice()];
  for(let j=0;j<steps.length;j+=2){
    p[0]+=steps[j];p[1]+=steps[j+1];points.push(p.slice());
  }
  points.push(data.nodes[b].slice(0,2));
  if(!spans.has(id))spans.set(id,[]);
  spans.get(id).push({a,b,points});
}
const axes={};
for(const id of selected){
  const lines=spans.get(id);
  let current=lines.find(first=>!lines.some(t=>t.b===first.a));
  const axis=current.points.slice();
  for(let i=1;i<lines.length;i++){
    current=lines.find(l=>l.a===current.b);
    if(!current)throw Error('discontinuous axis '+id);
    axis.push(...current.points.slice(1));
  }
  axes[id]=axis.map(([x,z])=>[x/10,z/10]);
}
writeFileSync(new URL('./surveys/century-axes.json',import.meta.url),JSON.stringify(axes)+'\n');
