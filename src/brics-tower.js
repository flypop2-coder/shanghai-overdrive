import {frame,edges,mix} from './pujiang-detail.js';
import {brics,bricsTop,annex,annexTop} from './x3-site.js';
import {silver,white,steel,slate,ink,loop} from './plaza-details.js';
import {insideScale,glassWall,lobby,centered} from './x3-facades.js';

// Oriental Financial Center (金砖大厦). The broad dark horizontal strips
// turn into two recessed vertical shadow joints. A projecting square frame
// at the top surrounds the open light well visible from above.
const charcoal=0x313e4b,zinc=0x84949c,soffit=0x697884;
const foot=insideScale(brics,.898);
const band1=15.43,cut=89.85,band2=94.81,glassTop=173.64;
function ribbons(ctx,f,lo,hi,from,to,levels,d,u,v){
  const {k,r}=ctx,L=hi-lo,n=Math.round(L/1.59);
  const pitch=(to-from)/levels;
  glassWall(r,f,lo,hi,from,to,n,levels,0x4c6f85,u,v,d);
  for(let j=0;j<levels;j++){
    const y=from+j*pitch;
    k.beam(f(lo,d+.066),f(hi,d+.066),y,.31,1.08,j%7===0?0x6b7d87:zinc);
    k.beam(f(lo,d+.12),f(hi,d+.12),y+1.08,.469,.122,0xb2c0c3);
    k.beam(f(lo,d+.183),f(hi,d+.183),y+.023,.197,.113,ink);
    k.beam(f(lo,d+.045),f(hi,d+.045),y+pitch-.64,.218,.322,charcoal);
    if(j%5===0)k.face(k.lights,f(lo+.13,d+.237),f(hi-.13,d+.237),y+.21,.047,0x8bb6ce);
  }
  for(let j=1;j<n;j++){
    const s=lo+L*j/n;
    k.beam(f(s-.023,d+.038),f(s+.023,d+.038),from,.12,to-from,0x4b6874);
  }
}
function topFrame({k,r}){
  const roof=insideScale(brics,1.023),well=insideScale(brics,.476);
  const lintel=188.15,parapet=bricsTop-.43;
  for(const level of [glassTop,lintel,parapet])k.floor(roof,level,soffit,k.solid,[well]);
  loop(k,roof,parapet,.296,.43,silver);
  loop(k,well,parapet,.296,.43,zinc);
  edges(roof,(a,b,i)=>{
    const f=frame(a,b),L=f.lengthM,n=Math.round(L/1.55);
    // High-level windows behind a deeply overhanging silver lintel.
    glassWall(r,f,0,L,glassTop,lintel,n,2,0x344757,512+i*45,30,-7.47);
    glassWall(r,f,0,L,lintel,parapet,n,2,0x4d7186,512+i*45,32);
    const legs=i%2?[0,L-16.1]:[0,L-8.8];
    for(const p of legs){
      const length=i%2?16.1:8.8;
      const outer=[f(p,0),f(p+length,0),f(p+length,-8),f(p,-8)];
      k.block(outer,glassTop,lintel-glassTop,0x596e7c);
      glassWall(r,f,p,p+length,glassTop,lintel,Math.floor(length/1.45),2,0x54798e,560,28,.034);
      k.beam(f(p,.04),f(p+length,.04),lintel-1.17,.18,1.22,zinc);
    }
    for(let j=0;j<=n;j++){
      const s=j*L/n;
      k.beam(f(s,-.116),f(s,.112),lintel,.063,parapet-lintel,silver);
    }
    for(const h of [lintel,lintel+4.89,parapet-.49]){
      k.beam(a,b,h,.362,.394,silver);
      k.face(k.lights,f(.03,.199),f(L-.03,.199),h+.41,.129,0xaad4ea);
    }
    for(let d=-1;d> -7;d-=1.06)
      k.beam(f(4,d),f(L-4,d),lintel-.11,.128,.115,d> -2?white:steel);
    k.face(k.lights,f(5,-7.13),f(L-5,-7.13),lintel-1.65,.352,0xffd395);
    const m=frame(well[(i+1)%4],well[i]);
    glassWall(r,m,0,m.lengthM,16,parapet,Math.round(m.lengthM/1.54),31,0x30505e,550,3);
    for(let h=21;h<199;h+=5.55)
      k.beam(m(0),m(m.lengthM),h,.32,.343,zinc);
    for(let j=0;j<9;j++){
      const v=(j+.5)/9;
      k.beam(mix(a,b,v),mix(well[i],well[(i+1)%4],v),parapet+.027,.09,.079,steel);
    }
  });
  k.floor(well,15.99,0x263e42,k.solid);
}
function entry(ctx){
  const {k,r}=ctx;
  edges(foot,(a,b,i)=>{
    const f=frame(a,b),L=f.lengthM,n=Math.round(L/1.79);
    glassWall(r,f,0,L,.049,band1,n,3,0x4b6772,512+i*41,0);
    for(let j=0;j<n;j++){
      const s=j*L/n;
      k.beam(f(s,.06),f(s+.079,.06),.053,.154,band1,0x6e8589);
    }
    const count=i===2?6:8;
    for(let j=1;j<=count;j++){
      const v=(j-.52)*L/count,p=f(v,1.93);
      k.beam(f(v-.744,1.93),f(v+.744,1.93),.06,1.41,band1,0xb3bfc2);
      k.beam(f(v-.69,2.673),f(v+.69,2.673),.08,.081,band1,0xd1d6d5);
      for(let dy=1.214;dy<band1;dy+=1.324)
        k.beam(f(v-.704,2.711),f(v+.704,2.711),dy,.034,.017,zinc);
      k.tube(p,p,band1-.29,band1,.87,slate);
    }
    for(const h of [3.8,7.65,11.6])k.beam(a,b,h,.18,.15,steel);
  });
  k.floor(brics,band1,0x859194,k.solid);
  loop(k,brics,band1-.5,.35,.6,charcoal);
  const f=centered(foot[2],foot[3]);
  lobby(ctx,f,23.85,12.72,.159,silver);
  k.floor([f(-23.2,0),f(23.2,0),f(23.2,5.85),f(-23.2,5.85)],5.47,0xb5cbd2,r.panes);
  k.beam(f(-23.2,5.88),f(23.2,5.88),5.41,.23,.4,silver);
  for(let s=-23;s<=23;s+=1.44){
    k.beam(f(s,0),f(s,5.86),5.29,.106,.29,silver);
    for(const d of [2.65,5.19]){
      const p=f(s,d);
      k.tube(p,p,5.25,5.36,.099,0xffebc6,k.lights,8);
    }
  }
  for(const side of [-1,1]){
    const end=side*23.04;
    for(const y of [0,5.39,9.41])k.beam(f(end,0),f(end,4.88),y,.27,.26,silver);
    for(const d of [.54,1.93,3.32,4.71]){
      const p=f(end,d);
      k.tube(p,p,.14,9.52,.1,silver,k.solid,8);
    }
    k.face(r.panes,f(end,0),f(end,4.84),.19,9.27,0x849ca3);
    k.beam(f(end,4.85),f(end-side*3.16,4.85),9.41,.23,.26,white);
    k.beam(f(end-side*3.16,4.85),f(end-side*3.16,0),9.41,.27,.23,white);
    k.face(r.panes,f(end,4.84),f(end-side*3.16,4.84),5.5,3.95,0x9ab8bd);
  }
  k.sign(f(-4.57,6.011),f(4.57,6.011),5.425,.36,6,0x283239);
}

export function bricsTower(ctx){
  const {k,walls}=ctx;
  entry(ctx);
  edges(brics,(a,b,i)=>{
    const f=frame(a,b),L=f.lengthM;
    const seam=(i%2?.325:.681)*L;
    // Each projecting bay steps back independently into the dark slot.
    for(const [lo,hi,depth] of [[0,seam-1.14,0],[seam+1.14,L,0],[seam-1.14,seam+1.14,-1.88]]){
      const u=512+i*52+Math.round(lo/1.59);
      ribbons(ctx,f,lo,hi,band1,cut,14,depth,u,3);
      ribbons(ctx,f,lo,hi,band2,glassTop,15,depth,u,17);
      k.beam(f(lo,depth-.61),f(hi,depth-.61),cut,1.27,band2-cut,charcoal);
    }
    for(const side of [-1,1]){
      const s=seam+side*1.14;
      k.face(k.solid,f(s,-2.11),f(s,.02),band1,glassTop-band1,0x2e424e);
      k.beam(f(s,-.13),f(s,.2),band1,.137,glassTop-band1,0x9aabaf);
    }
    for(const h of [cut,band2-.25,glassTop-.4]){
      k.beam(a,b,h,.47,.264,slate);
      k.face(k.lights,f(0,.257),f(L,.257),h+.26,.086,0xbce8ff);
    }
  });
  topFrame(ctx);
  walls.push({ring:foot,base:0,height:band1},{ring:brics,base:band1,height:bricsTop});
}

// Separate street block by the rear vehicle access. The shallow recess on
// its north-west face is part of the mapped footprint.
export function gardenAnnex({k,walls}){
  edges(annex,(a,b)=>{
    const f=frame(a,b),L=f.lengthM,n=Math.max(1,Math.round(L/1.8));
    k.face(k.stone,a,b,.02,annexTop-.02,0xb0a996);
    for(let level=0;level<3;level++){
      const y=1.09+level*4.21;
      for(let j=0;j<n;j++){
        const x=L*(j+.5)/n,w=L*.301/n;
        k.face(k.glass,f(x-w,.04),f(x+w,.04),y,2.72,0x384751);
        k.beam(f(x-w,.11),f(x+w,.11),y+.73,.188,.097,0x817f7a);
      }
      k.beam(a,b,y+3.44,.47,.21,0xcac8bb);
    }
    for(let i=0;i<4;i++)
      k.beam(f(0,.15),f(L,.15),13.48+i*.28,.39,.132,0xa59d92);
  });
  k.floor(annex,annexTop,0x47545a,k.solid);
  const door=centered(annex[0],annex[1]);
  k.beam(door(-3.36,.28),door(3.36,.28),3.76,.74,1.36,0x25537a);
  k.sign(door(-2.52,.676),door(2.52,.676),4.03,.83,28);
  k.beam(door(-2.82,.16),door(2.82,.16),.066,.41,3.74,0x353b42);
  k.face(k.glass,door(-2.65,.382),door(2.65,.382),.18,3.39,0x778e9d);
  for(const s of [-2.58,-1.28,0,1.28,2.58])
    k.beam(door(s-.044,.389),door(s+.044,.389),.154,.167,3.54,silver);
  k.beam(door(3.63,.16),door(5.87,.16),2,.23,.639,0x204574);
  k.sign(door(3.73,.292),door(5.76,.292),2.168,.308,29);
  const f=frame(annex[1],annex[2]);
  for(let i=1.8;i<f.lengthM-1;i+=1.7)
    k.beam(f(i,-1.4),f(i,-14.7),annexTop,.127,.12,steel);
  for(let i=2;i<15;i+=1.71)
    k.beam(f(.9,-i),f(f.lengthM-1,-i),annexTop,.112,.1,steel);
  walls.push({ring:annex,base:0,height:annexTop});
}
