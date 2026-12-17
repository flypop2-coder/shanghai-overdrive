// Run after build_renmin.py. All distances are along the driving splines,
// including the short connector that joins two different box sections.
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadNetwork} from './audit_local_street_network.mjs';

const {main}=loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
const E='renmin-pudong',W='renmin-puxi',C='renmin-pucheng',R='renmin-ring';
const N='lujiazui-ring-north';
const joints={};
const part=id=>joints[id]??={open:[],ends:[]};
const mm=x=>Math.round(x*1000)/1000;

function edge(r,s,d){
  const p=r.at(s,d*(r.roadEdges(s)[1]+(r.id===N?.186:.138)));
  return [p.x,p.z];
}

// Find the crossing of each ramp wall with its corresponding through
// wall, then refine against the interpolated curves. Derive each opening
// independently since the start of the gore can be over 40 m downstream.
function intersect(a,b,side,t,near,leaves){
  const start=leaves?0:b.length-68;
  function segments(i,j,h){
    const [x,z]=edge(a,i,side),[X,Z]=edge(a,i+h,side),u=X-x,v=Z-z;
    const [r,k]=edge(b,j,t),[R,K]=edge(b,j+h,t),m=R-r,n=K-k;
    const det=u*n-v*m;
    if(Math.abs(det)<1e-10)return;
    const p=((r-x)*n-(k-z)*m)/det,q=((r-x)*v-(k-z)*u)/det;
    if(p>=0&&p<=1&&q>=0&&q<=1)return [i+p*h,j+q*h];
  }
  for(let i=Math.floor(near)-68;i<near+68;i++)for(let j=start;j<start+68;j++){
    let hit=segments(i,j,1);
    if(!hit)continue;
    for(const h of [.2,.02,.002])hit=segments(hit[0]-h/2,hit[1]-h/2,h)??hit;
    const [p,q]=hit,[x,z]=edge(a,p,side),[r,k]=edge(b,q,t);
    if(Math.hypot(r-x,k-z)>.002||Math.abs(a.at(p).y-b.at(q).y)>.09)
      throw Error('Mismatched tunnel walls '+[a.id,b.id,p,q]);
    return {p,q,t};
  }
  throw Error('No tunnel crossing '+[a.id,b.id,t]);
}

function profile(road,s,d){
  const p=road.at(s,d*road.roadEdges(s)[1]);
  return [p.x,p.y,p.z,-p.tz*d,p.tx*d,road.id===N?1:0].map(mm);
}

for(const [id,key,side] of [[E,'renmin-henan-in',1],[W,'renmin-henan-out',1],
  [E,C,1],[C,R,-1],[N,R,1]]){
  const a=main.road(id),b=main.road(key),leaves=b.data.from.route===id;
  const near=(leaves?b.data.from:b.data.to).s;
  const pair=[-1,1].map(t=>intersect(a,b,side,t,near,leaves)).sort((x,y)=>x.p-y.p);
  const bounds=[];
  for(const [i,{p,q,t}] of pair.entries()){
    const tip=side!==t;
    const inset=tip?.42:.15;
    const u=mm(p+(i?inset:-inset)),v=mm(q+(leaves?inset:-inset));
    bounds.push(u);
    part(key).open.push(leaves?[0,v,t]:[v,mm(b.length),t]);
    part(key).ends.push([v,tip,profile(a,u,side),profile(b,v,t)]);
  }
  part(id).open.push([...bounds,side]);
}
writeFileSync(new URL('surveys/renmin-joins.json',import.meta.url),JSON.stringify(joints)+'\n');
