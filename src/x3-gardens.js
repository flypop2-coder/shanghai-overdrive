import {frame,pt,edges,circle,len} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {x3Ground,paving} from './x3-paving.js';
import {bricsIsland,capsule,eastTree,flowerIsland,gardenBeds,roadsideBeds,roundSeat} from './x3-lawns.js';
import {pocketPaths,southFootpaths,southDrive} from './x3-walks.js';
import {ninthWalk,throughWalk,x3Stops,southPlatforms,x3Ways} from './x3-site.js';
import {x3Trees} from './x3-trees.js';

// Partition only the short lengths of hedge beside a walk. Low flowers
// and edging can cross the grade cells, but leave the paving itself open.
const clearances=new Map();
function key(x,z){return Math.floor(x/16)*2048+Math.floor(z/16);}
function channel(line,radius){
  for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1],[u,v]=line[i];
    const d=u-x,e=v-z,L=d*d+e*e;
    if(!L)continue;
    const gap=(a,b)=>{
      const t=Math.min(1,Math.max(0,((a-x)*d+(b-z)*e)/L));
      return Math.hypot(a-x-d*t,b-z-e*t)-radius;
    };
    const margin=radius+1.48;
    for(let a=Math.floor((Math.min(x,u)-margin)/16);a<=Math.floor((Math.max(x,u)+margin)/16);a++)
      for(let b=Math.floor((Math.min(z,v)-margin)/16);b<=Math.floor((Math.max(z,v)+margin)/16);b++){
        const k=a*2048+b;
        if(!clearances.has(k))clearances.set(k,[]);
        clearances.get(k).push(gap);
      }
  }
}
for(const [i,line]of pocketPaths.entries())channel(line,i<3?1.43:1.05);
for(const line of [throughWalk,ninthWalk,...southFootpaths,x3Ways[965004710]])channel(line,1.24);
for(const stop of southPlatforms)channel([stop.at(-6,0),stop.at(7,0)],.92);
channel(southDrive,2.86);
function margin(p){
  let r=2;
  for(const gap of clearances.get(key(...p))??[])r=Math.min(r,gap(...p));
  for(const {center}of x3Stops)r=Math.min(r,len(p,center)-2.87);
  return r;
}
function shrubEdge({plants},a,b,back,code){
  const f=frame(a,b),n=Math.max(1,Math.floor(f.lengthM/.87));
  for(let i=0;i<n;i++){
    const p=f(f.lengthM*(i+.45)/n,back*(.34+plants.rand()*.16));
    const r=Math.min(margin(p)+.073,.56+plants.rand()*.17);
    if(r<.312)continue;
    const t=plants.rand(),y=x3Ground(...p);
    const high=.206+.18*t;
    const tint=code===0?0x8a4241:code===1?0x758633:t<.38?0x547237:0x3b612f;
    plants.leaf(p,y+high*.85,r,high,tint);
    if(code===1||i%11===1){
      for(let j=0;j<3;j++){
        const spot=[p[0]+plants.rand()*.59-.32,p[1]+plants.rand()*.46-.24];
        plants.bloom(spot,y+high*1.76+plants.rand()*.09,.103,[0xe78f9f,0xefb95a,0xf0e5cb,0xa27bbe][(code+i)%4]);
      }
    }
  }
}
function bed(ctx,ring,n){
  const {k}=ctx;
  const level=(x,z)=>x3Ground(x,z)+.042;
  paving(k,ring,0x688543,level,k.foliage);
  let area=0;
  edges(ring,([x,z],[u,v])=>{area+=x*v-z*u;});
  const inside=Math.sign(area),rust=linear(n%3===1?0x958c76:0x92604a);
  edges(ring,(a,b,j)=>{
    const row=frame(a,b),N=Math.ceil(row.lengthM/2.16);
    for(let i=0;i<N;i++){
      const start=i*row.lengthM/N,end=(i+1)*row.lengthM/N;
      const at=(t,d=0,h=0)=>{const p=row(t,d);return pt(p,level(...p)+h);};
      k.solid.quad(at(start,0,-.064),at(end,0,-.064),at(end),at(start),rust);
      k.solid.quad(at(start),at(end),at(end,inside*.082),at(start,inside*.082),rust);
    }
    if((n+j)%4!==1&&row.lengthM>1.5)shrubEdge(ctx,a,b,inside,(n*7+j)%9);
  });
}
function circleSeat({k,plants}){
  const y=x3Ground(...eastTree),point=(t,R,Y)=>[eastTree[0]+R*Math.cos(t),y+Y,eastTree[1]+R*Math.sin(t)];
  // Round limestone seat, turned edge and cylindrical weathering-steel pot.
  const profile=[[1.59,.029],[2.03,.06],[2.17,.17],[2.217,.31],[2.106,.438],
    [1.94,.506],[1.48,.506],[1.46,.924],[1.392,.924],[1.392,.819]];
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18,b=(i+1)*Math.PI/18;
    for(let j=1;j<profile.length;j++){
      const p=profile[j-1],q=profile[j];
      k.solid.quad(point(a,...p),point(b,...p),point(b,...q),point(a,...q),linear(j>6?0x985132:0xbdb198));
    }
  }
  const inner=circle(eastTree,1.42,32);
  k.floor(inner,y+.837,0x445731,k.solid);
  edges(inner,(a,b)=>k.face(k.walls,a,b,y,.88,0x8d4931));
  for(const p of circle(eastTree,1.04,13))plants.leaf(p,y+.902,.365,.153,0x537338);
}
function centralIsland({k,plants}){
  const f=bricsIsland;
  const pad=(ring,offset,col,batch=k.solid)=>paving(k,ring,col,(x,z)=>x3Ground(x,z)+offset,batch);
  const gravel=capsule(f,11.83,3.29),band=capsule(f,10.07,1.12);
  pad(gravel,.217,0x99927e);
  edges(gravel,(a,b)=>{
    k.solid.quad(pt(a,x3Ground(...a)),pt(b,x3Ground(...b)),pt(b,x3Ground(...b)+.216),pt(a,x3Ground(...a)+.216),linear(0x999386));
  });
  pad(flowerIsland,.245,0x939d40,k.foliage);
  pad(band,.269,0x8b3336,k.foliage);
  for(let d=-2;d<=2;d++)for(let s=-13.7;s<=13.9;s+=.86){
    if(Math.hypot(Math.max(0,Math.abs(s)-11.83),d*1.11)>2.62)continue;
    const p=f(s+.13*plants.rand(),d*1.11),y=x3Ground(...p);
    const red=!d&&Math.abs(s)<11;
    plants.leaf(p,y+.386,.66,.243,red?0x923934:0xa2af49);
    if(red||Math.abs(d)===2)for(let j=0;j<2;j++)
      plants.bloom(f(s+j*.4,d*1.1+plants.rand()*.34-.18),y+.652,.126,red?0xf65343:0xf2d85b);
  }
  // Slim freestanding lettering on the planted island, visible from
  // the road and both ends of the drop-off loop.
  for(let s=-5.43;s<=5.63;s+=2.69){
    const p=f(s,2.6);
    k.tube(p,p,.65,1.77,.046,0x49463b);
  }
  k.sign(f(-5.96,2.64),f(5.96,2.64),1.05,.88,6,0xe6d5a4);
  k.sign(f(-5.36,2.65),f(5.36,2.65),.804,.216,7,0xf2edda);
}
function treePits(k){
  const dark=0x684739;
  for(const [i,[x,z,h]]of x3Trees.entries()){
    if(x>360||len([x,z],eastTree)<1)continue;
    const p=[x,z],y=x3Ground(x,z);
    if(z< -1132&&x<308||z> -968){
      // Slatted grates set flush with the tactile paving at the north kerb.
      const w=.57;
      k.box(p,y+.029,1.21,1.21,.035,dark);
      for(let j=-5;j<=5;j++){
        const v=z+j*.104;
        k.beam([x-w,v],[x+w,v],y+.064,.053,.017,0x896050);
      }
    }
    if((i%3===1||h<6.01)&&margin(p)>.84){
      for(let a=0;a<3;a++){
        const t=Math.PI*2*a/3+.36;
        const q=[x+.84*Math.cos(t),z+.84*Math.sin(t)];
        k.tube(q,p,x3Ground(...q)+.029,y+1.87,.048,0x755741);
      }
      k.tube(p,p,y+.22,y+1.63,.118,0x305850,k.solid,9);
    }
  }
}
export function x3Planting(ctx){
  const list=[...gardenBeds,...roadsideBeds];
  list.forEach((ring,i)=>{if(ring!==flowerIsland&&ring!==roundSeat)bed(ctx,ring,i);});
  treePits(ctx.k);
  centralIsland(ctx);circleSeat(ctx);
}
