// Bridge cards, Hongkou District. Retain the original street graph, including
// dry aprons, but measure the concrete structure about the wet span. A bridge
// has three consecutive edges in this survey. Never restart the grade at a pier.
// https://www.shhk.gov.cn/zjhk/001003/001003002/20140902/531261f0-e8d2-4737-84c4-4a7b7fff147f.html
// https://www.shhk.gov.cn/zjhk/001003/001003002/20140902/6a89ca76-265b-4e8d-9479-abb8e60b8412.html
import {upstream,timberDeck,chekiangDeck,trussHeight,outer} from './suzhou-spans.js';
export const designs={
 ...upstream,
 '乍浦路桥':{width:12.9,walk:2.6,length:72,span:36.6,middle:58.66,rise:3.514},
 '四川路桥':{width:12.8,walk:2.7,length:70.97,span:36.6,middle:65.82,rise:3.726}
};
function course(edges,type){
 const segments=edges.filter(e=>e.name===type);
 if(!segments.length)return;
 const first=segments[0],last=segments.at(-1);
 const q={...designs[type],type,segments,len:0,
  x:(first.x+last.X)/2,z:(first.z+last.Z)/2};
 q.edge=q.width*.5+q.walk;
 q.range=Math.max(...segments.flatMap(e=>[Math.abs(e.x-q.x),Math.abs(e.X-q.x)]))+q.edge+1;
 for(const [i,e] of segments.entries()){
  e.canal=q;e.chain=q.len;q.len+=e.len;
  const left=segments[i-1]||e,right=segments[i+1]||e;
  e.section={u:(e.u+left.u)/2,v:(e.v+left.v)/2,du:(right.u-left.u)/(2*e.len),dv:(right.v-left.v)/(2*e.len)};
 }
 q.start=q.middle-q.length/2;q.end=q.middle+q.length/2;
 // Deck elevations are relative to the game's common water plane. A smooth
 // curve leaves both quay junctions at grade. These aren't surveyed levels.
 q.bed=d=>{
  const u=(d-7)/(q.len-14);
  if(u<=0||u>=1)return {y:0,grade:0};
  return {y:q.rise*Math.sin(Math.PI*u)**2,grade:q.rise*Math.PI*Math.sin(2*Math.PI*u)/(q.len-14)};
 };
 return q;
}
export function creekSurvey(edges,other){
 const sites=Object.keys(designs).map(name=>course(edges,name)).filter(Boolean);
 function sample(x,z){
  for(const q of sites){
   if(Math.abs(x-q.x)>q.range||Math.abs(z-q.z)>q.len*.5+q.edge)continue;
   let best=null,side=q.edge+(q.skew||0)+.002;
   for(const e of q.segments){
    const a=x-e.x,b=z-e.z,{u,v,du,dv}=e.section;
    let l=a*e.u+b*e.v;
    if(l<-.6||l>e.len+.6)continue;
    // Invert the same blended cross-section used by the mesh. A nearest
    // edge projection causes a step at the outside kerb of a bend.
    for(let j=0;j<3;j++){
     const U=u+l*du,V=v+l*dv;
     l=(a*U+b*V)/(e.u*U+e.v*V);
    }
    if(l<-.002||l>e.len+.002)continue;
    const d=Math.max(0,Math.min(e.len,l)),U=u+d*du,V=v+d*dv;
    const k=(a*e.v-b*e.u)/(e.u*U+e.v*V);
    if(Math.abs(k)>side||Math.abs(k+(q.skew||0))>q.edge+.002)continue;
    side=Math.abs(k);
    const road=e.chain+d,{y,grade}=q.bed(road);
    const slope=grade/((e.u+k*dv)*U+(e.v-k*du)*V);
    best={side,d:road,grade,y,sx:slope*U,sz:slope*V,roof:y+trussHeight(q,road),rib:q.truss,creek:true};
   }
   if(best)return best;
  }
  return other(x,z);
 }
 return {sites,sample};
}
export function onBridge(q,d,k=0,h=0){
 const e=q.segments.find(a=>a.chain+a.len>=d)||q.segments.at(-1);
 const s=d-e.chain,{u,v,du,dv}=e.section;
 return [e.x+e.u*s+k*(v+dv*s),q.bed(d).y+h,e.z+e.v*s-k*(u+du*s)];
}
const stone=0xb7aa96,lit=0xdbc9ab,concrete=0x978c7a,dark=0x574f44,bronze=0x4a4539;
export function drawCreekBridge(q,draw){
 const {road,mark,steel,light}=draw;
 const P=(...args)=>onBridge(q,...args);
 if(q.timber)return timberDeck(q,P,draw);
 if(q.truss)return chekiangDeck(q,P,draw);
 const rail=(a,b,r,tint)=>steel(P(...a),P(...b),r,tint);
 const half=q.width*.5,rim=q.edge-.178,western=q.type==='四川路桥'||q.type==='西藏路桥';
 const pad=7.71,ends=[q.start,q.middle-q.span/2,q.middle+q.span/2,q.end];
 const n=Math.ceil(q.len/1.131);
 const steps=[0,q.len,...q.segments.map(e=>e.chain),...ends,...Array.from({length:n-1},(_,k)=>(k+1)*q.len/n)].sort((a,b)=>a-b);
 for(let j=1;j<steps.length;j++){
  const d=steps[j-1],D=steps[j];
  if(D-d<1e-5)continue;
  const quad=(a,b,y,color)=>road(P(d,a,y),P(d,b,y),P(D,b,y),P(D,a,y),color);
  quad(-half,half,0,western?0x4c4845:0x4a4641);
  const panel=(l,r,y,Y,tint)=>road(P(d,l,y),P(d,r,Y),P(D,r,Y),P(D,l,y),tint);
  const thick=s=>{
   // Long central haunch, two smaller flanking openings with a slighter camber.
   const i=s<ends[1]?0:s>ends[2]?2:1;
   const t=(s-ends[i])/(ends[i+1]-ends[i]);
   return Math.max(-q.bed(s).y-.29,-.649-(i===1?1.128:.846)*(1-2*t)**2);
  };
  for(const s of [-1,1]){
   const k=outer(q,s);
   quad(s*half,k,-.025,stone);
   quad(s*half,s*(half+.182),.035,lit);
   panel(s*half,s*half,-.11,.035,concrete);
   panel(s*(half+.182),s*(half+.182),-.031,.035,stone);
   if(d>=q.start-.001&&D<=q.end+.001){
    const y=thick(d),Y=thick(D);
    for(const [a,b,color]of [[0,.25,stone],[.25,.35,lit],[.35,.58,concrete]])
     panel(k,k,-a,-b,color);
    road(P(d,k,-.58),P(d,k,y),P(D,k,Y),P(D,k,-.58),stone);
    for(const side of [0,.316]){
     const y0=side?-.311:y,Y0=side?-.311:Y;
     rail([d,k,y0],[D,k,Y0],.057,side?dark:lit);
    }
    road(P(d,0,y),P(d,k,y),P(D,k,Y),P(D,0,Y),concrete);
   }else panel(k,k,0,-4.1,concrete);
  }
 }
 // Parallel piers and the tapered lamp standards seen in the 1937 view
 // from the post office. No temporary tracks or modern lane markings.
 for(const d of ends.slice(1,3)){
  for(let j=-1;j<=1;j++){
   const x=d+j*.526;
   road(P(x,-rim,-.817),P(x,rim,-.817),P(x,rim,-5.69),P(x,-rim,-5.69),concrete);
  }
  for(const s of [-1,1]){
   const k=s*rim-(q.skew||0);
   rail([d,k,-5.6],[d,k,-.526],1.059,concrete);
   rail([d,k,-.711],[d,k,-.28],1.251,lit);
   rail([d,k,-.341],[d,k,.81],.678,stone);
   for(let i=0;i<4;i++)rail([d,k,.8+i*.747],[d,k,1.561+i*.747],.477-.063*i,lit);
   for(const j of [-1,1])rail([d+j*.23,k,1],[d+j*.13,k,3.702],.04,dark);
   rail([d,k,3.76],[d,k,3.994],.34,bronze);
   light(P(d,k,3.98),P(d,k,4.668),.205);
   rail([d,k,4.67],[d,k,4.79],.28,bronze);
   rail([d,k,4.71],[d,k,5.062],.092,bronze);
  }
 }
 for(const s of [-1,1]){
  const k=s*rim-(q.skew||0),count=Math.round((q.len-pad*2)/2.743);
  for(let j=0;j<=count;j++){
   const d=pad+j*(q.len-pad*2)/count;
   rail([d,k,-.03],[d,k,1.07],j%4?.113:.192,concrete);
   if(j===count)break;
   const D=pad+(j+1)*(q.len-pad*2)/count;
   for(const y of [.118,.291,.89,1.04])rail([d,k,y],[D,k,y],y===1.04?.094:.052,y===1.04?lit:stone);
   for(let i=1;i<8;i++){
    const a=d+(D-d)*i/8;
    rail([a,k,.118],[a,k,.956],western?.04:.063,western?bronze:stone);
   }
   if(western&&j%3===1){
    for(const dir of [-1,1])rail([d+.209,k,.55-dir*.309],[D-.209,k,.55+dir*.309],.034,bronze);
   }
   if(j%2===0)mark(P(d,s*(half+.216),-.013),P(d+.022,s*(half+.216),-.013),P(d+.022,k,-.013),P(d,k,-.013),concrete);
  }
 }
}
