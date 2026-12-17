import {kit,finish} from './nanking-street.js';
import {barge} from './creek-life.js';
import {world} from './nanking-plan.js';

const tar=0x262a28,russet=0x7b301c,rust=0x9f3e28,iron=0x495858,teal=0x18574e,wood=0x906641,
 rail=0x5d402a,buff=0xd5a261,cream=0xe9dbc0,white=0xffefce,ink=0x19272b,pi=Math.PI,sides=[-1,1];
export const pontoonName='十六铺 · 大达栈桥';
// Local to the office. Reference line of the granite revetment meets the
// gangway at z = -99.90. Keep a clear approach over the quay coping.
export const deckHeight=z=>1.32-.085*Math.max(0,z+102);
export function gangway(h,night){
 const b=h.box,at=(x,y,z)=>[x,deckHeight(z)+y,z];
 b(0,.475,-117.2,34,1.452,9.9,tar);
 b(0,1.174,-117.2,34.18,.11,10.052,cream);
 for(let i=-17;i<=17;i++)b(0,1.274,-117.207+i*.281,33.966,.092,.27,(i+17)%3?wood:0x976e49);
 for(let i=0;i<65;i++){
  const z=-93.09-i*.3;
  b(0,deckHeight(z)-.09,z,3.41,.18,.298,i%2?0x90613e:wood);
 }
 for(const s of sides){
  const x=1.622*s;
  for(let j=0;j<=8;j++){
   const z=-93-j*2.412;
   h.rod(at(x,-.426,z),at(x,1.119,z),.082,tar);
   if(j===8)break;
   for(const y of [.552,1.037])h.rod(at(x,y,z),at(x,y,z-2.412),.047,iron);
   h.rod(at(x,.094,z),at(x,.947,z-2.412),.033,tar);
  }
  for(let j=0;j<=7;j++){
   const X=s*(1.634+j*2.146);
   b(X,.615,-122.182,.31,2.023,.33,tar);
   b(X,1.779,-112.37,.117,1.047,.12,tar);
   if(j<7)for(const y of [1.871,2.242])b(X+s*1.077,y,-112.37,2.168,.088,.085,rail);
  }
  for(const z of [-116.55,-120.733]){
   const X=s*15.329;
   h.cyl(X,1.62,z,.25,.637,tar);
   h.cyl(X,1.945,z,.316,.085,iron);
   h.cyl(X,2.099,z,.36,.224,buff);
  }
  for(const z of [-97.275,-111.722]){
   h.cyl(x,deckHeight(z)+1.36,z,.091,2.774,iron);
   h.ball(x,deckHeight(z)+2.826,z,.174,.228,.174,white,night?'glow':'paint');
  }
  h.rod([s*15.322,1.94,-120.732],[s*20.613,2.92,-126.11],.052,buff);
 }
 h.box(0,4.82,-111.692,4.948,.947,.187,teal);
 h.sign(0,4.812,-111.568,4.623,.856,'頭 碼 達 大',cream,teal);
 for(const s of sides)b(1.621*s,3.034,-111.722,.16,3.399,.185,rail);
}
function steamer(h,night){
 // Representative Shanghai–Tianshenggang river steamer. Each section
 // describes station, half beam and bulwark height; taper in both axes.
 const b=h.box;
 const sections=[[-31,.44,3.54],[-29,3.53,3.21],[-25,5.07,2.977],[-17,5.413,2.919],
  [13,5.413,2.919],[21,4.764,2.969],[26,3.31,3.211],[30,1.416,3.594],[32,.038,4.026]];
 for(let j=1;j<sections.length;j++){
  const [x,w,y]=sections[j-1],[X,W,Y]=sections[j];
  h.quad([x,y,-w],[X,Y,-W],[X,Y,W],[x,y,w],wood);
  for(const s of sides){
   const at=(t,k)=>[x+(X-x)*t,y+(Y-y)*t+k,s*(w+(W-w)*t)];
   for(const [k,l,c]of [[-.84,.368,russet],[.368,2.361,tar],[2.361,2.487,buff]]){
    h.quad([x,k,s*w],[X,k,s*W],[X,l,s*W],[x,l,s*w],c);
   }
   h.quad([x,2.487,s*w],[X,2.487,s*W],at(1,0),at(0,0),tar);
   for(const H of [.013,.531,.995])h.rod(at(0,H),at(1,H),H?.042:.103,H?cream:rail);
   const n=Math.ceil((X-x)/1.973);
   for(let k=0;k<n;k++)h.rod(at(k/n,0),at(k/n,1),.04,cream);
  }
 }
 for(const [x,w,y]of [sections[0],sections.at(-1)])b(x,(y-.586)/2,0,.075,y+.586,2*w,tar);
 b(-1.541,4.401,0,43.273,3.006,7.486,cream);
 b(-1.832,5.987,0,45.54,.274,10.389,white);
 b(-1.819,7.26,0,37.914,2.568,6.372,cream);
 b(-1.919,8.613,0,39.213,.208,9.328,white);
 for(const s of sides){
  for(let j=-12;j<=10;j++){
   const x=j*1.81;
   if(j<10)b(x,4.473,3.817*s,1.232,1.201,.145,night&&j%3===0?0xe7bb79:ink,night&&j%3===0?'glow':'paint');
   if(j>=-11&&j<=8)b(x,7.389,3.217*s,1.346,1.237,.116,night&&j%5===0?0xffdb97:iron,night&&j%5===0?'glow':'paint');
   b(x,4.462,s*5.07,.127,2.979,.125,cream);
   b(x,6.665,s*5.07,.066,1.171,.065,cream);
   if(j>=-11&&j<=8)b(x,7.26,s*4.351,.096,2.568,.096,cream);
  }
  for(const H of [6.63,7.096])b(-1.853,H,s*5.07,43.215,.058,.066,rail);
  for(let j=-12;j<=11;j++){
   const x=j*1.611;
   h.rod([x,1.576,s*5.323],[x,1.576,s*5.49],.251,buff,'paint',12);
   h.rod([x,1.576,s*5.49],[x,1.576,s*5.504],.171,ink,'paint',12);
  }
  b(1,5.666,s*5.221,7.686,1.12,.149,teal);
  h.sign(1,5.666,s*5.324,7.274,.953,'司 公 步 輪 達 大',white,teal,s<0?pi:0);
  for(const x of [-13.74,5.18]){
   h.ball(x,9.223,s*3.559,3.494,.56,.984,buff);
   h.ball(x,9.445,s*3.554,3.251,.394,.834,rail);
   for(const k of sides){
    const u=x+k*1.849;
    h.rod([u,8.673,s*4.37],[u,10.542,s*4.342],.064,iron);
    h.rod([u,10.542,s*4.342],[u,10.433,s*3.315],.071,iron);
    h.rod([u,10.475,s*3.66],[u,9.179,s*3.66],.029,tar);
   }
  }
 }
 b(13,9.967,0,5.771,2.55,6.55,cream);
 b(13,11.362,0,6.171,.204,7.551,rail);
 for(const s of sides)for(let j=-2;j<=2;j++){
  b(13+j*1.041,10.296,s*3.29,.943,1.133,.061,ink);
  b(13+s*2.922,10.296,j*1.171,.109,1.133,1.017,ink);
 }
 for(const [y,H,c]of [[10.394,3.549,buff],[12.573,.842,russet],[13.701,1.425,tar],[14.483,.181,iron]]){
  h.cyl(-4.674,y,0,1.554,H,c,'paint',24);
 }
 for(const x of [-25.17,22.771]){
  const H=x>0?17.122:14.947;
  h.rod([x,3.02,0],[x,H,0],.146,wood,'paint',8,.069);
  h.rod([x,H-2.54,-3.626],[x,H-2.54,3.626],.068,rail);
  for(const s of sides){
   h.rod([x,H-.85,0],[x*.811,3.818,s*5.06],.03,tar);
   h.rod([x,H-.113,0],[x*1.222,3.838,0],.033,rail);
  }
  h.ball(x,H,0,.141,.141,.141,cream,'glow');
 }
 h.rod([-25.17,14.872,0],[22.771,17.021,0],.023,tar);
}

// Derive berths from the same water polygon that the surface and ferries
// use. The east-gate and Dongjiadu ferries keep their turning circles.
export function moorings(net,q){
 const coast=net.plan.water.find(r=>r.some((x,i)=>x===-810&&r[i+1]===-1094));
 if(!coast)return [];
 const groups=[];
 for(let i=coast.indexOf(-1094)-1;i+3<coast.length&&coast[i+1]<1837;i+=2){
  const [x,z,X,Z]=coast.slice(i,i+4);
  const L=Math.hypot(X-x,Z-z),u=(X-x)/L,v=(Z-z)/L;
  const group=[];
  for(let d=31;d<L-17;d+=31){
   const a=x+u*d,b=z+v*d;
   if(Math.hypot(a-q.x,b-q.z)<127||net.ferries.docks.some(o=>Math.hypot(a-o.x,b-o.z)<97))continue;
   if(net.support(a,b)>-4||net.pier(a,b))continue;
   const count=group.length%3===0?2:1;
   for(let k=0;k<count;k++){
    const r=6.194+((i+d+17*k)%7)*.629;
    const D=k?13.5:5.28,dx=a+v*D,dz=b-u*D;
    if(!net.wet(dx,dz))continue;
    group.push({x:dx,z:dz,yaw:Math.atan2(v,u)+(k?pi:0),r,
     tie:[a-u*r*.719,.61,b-v*r*.719],type:(d+i+k)%4,mast:(i+d*2+k)%5<2});
   }
  }
  if(group.length)groups.push(group);
 }
 return groups;
}
export function southPort(scene,net,plots,night){
 const q=plots.quay.lots.find(o=>o.key==='dada');
 const docks=moorings(net,q).map(boats=>({...boats[boats.length>>1],boats,
  radius:Math.max(...boats.map(a=>Math.hypot(a.x-boats[boats.length>>1].x,a.z-boats[boats.length>>1].z)))+389}));
 const pos=world(q,0,-129.22);
 let pier,vessel;
 return (x,z,t)=>{
  const near=(pos.x-x)**2+(pos.z-z)**2<548**2;
  if(near&&!pier){
   const h=kit();gangway(h,night);
   pier=finish(h,pontoonName);
   pier.position.set(q.x,0,q.z);pier.rotation.y=q.angle;
   const k=kit();steamer(k,night);
   vessel=finish(k,'十六铺 · 沪通江轮');
   vessel.position.set(pos.x,0,pos.z);vessel.rotation.y=q.angle;
   scene.add(pier,vessel);
  }
  if(pier){
   pier.visible=vessel.visible=near;
   if(near){
    vessel.position.y=.069*Math.sin(t*.677)+.031*Math.cos(t*1.196);
    vessel.rotation.x=.008*Math.sin(t*.582);
   }
  }
  for(const g of docks){
   const visible=(g.x-x)**2+(g.z-z)**2<g.radius**2;
   if(visible&&!g.root){
    const h=kit();
    for(const v of g.boats)barge(h,v.x,v.z,v.yaw,v.r,v.type,v.tie,v.mast);
    g.root=finish(h,'南市 · 沿江货船');scene.add(g.root);
   }
   if(g.root){
    g.root.visible=visible;
    if(visible)g.root.position.y=.059*Math.cos(t*.965+g.x);
   }
  }
 };
}
