import {frame,len,edges} from './pujiang-detail.js';
import {steel,white,ink,silver,slate,glass,loop,sliding,bollards} from './plaza-details.js';
import {southTower,northTower,eastPavilion,residence} from './ifc-precinct.js';

const brown=0x695043,brass=0xbf9f68,slab=0xe3dace;
export function canopy({k,r},f,left,right,projection,h){
  const at=(x,d)=>f(x,d);
  const rim=[at(left,.13),at(right,.13),at(right,projection),at(left,projection)];
  k.floor(rim,h,0xa4c9c0,r.panes);
  loop(k,rim,h-.055,.165,.25,steel);
  const n=Math.round((right-left)/1.58);
  for(let i=0;i<=n;i++){
    const x=left+i*(right-left)/n;
    k.beam(at(x,0),at(x,projection),h-.14,.094,.248,0x7d9393);
    if(i%2===1)k.tube(at(x,.04),at(x,projection-.33),h+1.91,h+.06,.033,steel);
    if(i>0){
      const p=at(x-(right-left)/n*.5,projection-.72);
      k.tube(p,p,h-.198,h-.134,.106,0xffe5af,k.lights,8);
    }
  }
  for(let d=1.14;d<projection;d+=1.14)k.beam(at(left,d),at(right,d),h-.06,.06,.07,steel);
}

function residenceDoor(ctx){
  const {k,r,plants}=ctx;
  const a=frame(residence[7],residence[6]),f=(s,d=0)=>a(31.42+s,d);
  k.face(k.stone,f(-15,.22),f(11.45,.22),.08,5.52,0xfff6e2);
  for(const x of [-13.9,-10.4,-6.9,-3.4,.19,3.74,7.3,10.86]){
    k.beam(f(x,.26),f(x+.022,.26),.14,.053,5.43,0xa59781);
  }
  canopy(ctx,f,-14.91,11.5,2.41,5.19);
  canopy(ctx,f,-12.03,1.7,5.74,5.39);
  k.face(k.lights,f(-14.6,.29),f(11.08,.29),4.83,.056,0xffdf98);
  for(const c of [-8.4,-2.32]){
    k.beam(f(c-2.71,.38),f(c+2.71,.38),.18,.46,4.49,brown);
    for(let j=-2;j<2;j++){
      k.face(k.glass,f(c+j*1.18,.62),f(c+(j+1)*1.18,.62),.19,4.22,0x574335);
      k.box(f(c+j*1.18,.69),.18,.088,.089,4.34,brass);
      const v=c+(j+.5)*1.18;
      k.face(k.lights,f(v-.128,.66),f(v+.128,.66),3.35,.16,0xffdd9e);
    }
    for(const side of [-1,1]){
      const p=f(c+side*.124,.79);
      k.tube(p,p,1.04,2.41,.041,brass);
      k.box(f(c+side*2.39,.64),.17,.13,.13,4.31,brown);
    }
    k.beam(f(c-2.4,.65),f(c+2.4,.65),4.4,.18,.15,brass);
    k.beam(f(c-2.35,.65),f(c+2.35,.65),.16,.16,.34,brown);
  }
  for(const s of [-12.12,-5.34,1.36]){
    const p=f(s,.96);
    k.beam(f(s-.17,.57),f(s+.17,.57),1.58,.39,1.38,brown);
    k.face(k.lights,f(s-.115,.78),f(s+.115,.78),1.71,1.07,0xffd897);
    k.tube(p,p,.15,.88,.26,brown,k.solid,10);
    plants.leaf(p,1.03,.362,.43,0x4a6a38);
  }
  // Light limestone panel, recessed reveal and two engraved lines.
  const l=2.39,u=11.01;
  k.beam(f(l,.335),f(u,.335),.28,.19,4.375,0xd5c6b2);
  for(let j=0;j<22;j++){
    const h=.31+j*.194;
    k.face(k.solid,f(l+.04,.446),f(u-.04,.446),h,.196,[0xd7cabc,0xcabbac,0xd9cabc,0xd5c6b8,0xccc1b3][j%5]);
  }
  for(const h of [.42,4.48])k.face(k.lights,f(l,.46),f(u,.46),h,.052,0xffdf9d);
  for(const s of [l,u])k.face(k.lights,f(s-.027,.466),f(s+.027,.466),.42,4.12,0xffdf9d);
  for(const [s,t,h,H,id]of [[3.54,9.98,2.21,.744,6],[5.92,8.04,1.71,.4,7]]){
    k.sign(f(s-.043,.48),f(t+.043,.48),h-.063,H+.094,id,0x473422);
    k.sign(f(s,.51),f(t,.51),h,H,id,0xffcd6b);
  }
  bollards(k,f(-10.1,3.55),f(-1.44,3.55),4);
}

export function ifcResidence(ctx){
  const {k,r,walls}=ctx;
  const sill=5.4,cornice=81.84,pitch=(cornice-sill)/24;
  let u=0;
  edges(residence,(a,b,i)=>{
    const f=frame(b,a),L=f.lengthM,N=Math.max(2,Math.round(L/1.67));
    glass(r,a,b,sill,cornice,N,24,0x799eb6,u,10);
    glass(r,a,b,.06,sill,N,1,0x658999,u,9);
    u+=N;
    for(let j=0;j<=24;j++){
      const h=sill+j*pitch;
      k.beam(f(0,.056),f(L,.056),h-.082,.27,j===24?.43:.26,0xe3e1d9);
    }
    for(let j=0;j<N;j+=2){
      const s=j*L/N;
      k.beam(f(s-.092,.074),f(s+.092,.074),.12,.25,cornice,0xc5c9c5);
    }
    for(let j=0;j<=N;j++){
      const s=j*L/N;
      k.box(f(s,.04),cornice,.064,.079,2.21,white);
    }
    k.face(r.panes,a,b,cornice,2.16,0xabc5cc);
    k.beam(a,b,cornice+2.15,.15,.11,silver);
    if(i===1){
      k.beam(f(2.73,.24),f(16.95,.24),74.32,.35,5.99,0x622413);
      k.sign(f(3.77,.46),f(15.86,.46),76.4,1.71,6);
    }
  });
  k.floor(residence,82.14,0xb5b7b6,k.solid);
  for(const i of [0,1]){
    const f=frame(residence[i],residence[i+1]),L=f.lengthM;
    const rim=[f(3,3.22),f(L-4,3.22),f(L-4,11.4),f(3,11.4)];
    k.block(rim,82.13,2.87,0x889198);
    loop(k,rim,84.81,.19,.19,silver);
    for(let s=4.9;s<L-4;s+=3.71)k.beam(f(s,3.35),f(s,11.29),84.92,.092,.08,steel);
    for(let j=0;j<8;j++)k.beam(f(3,3.13),f(L-4,3.13),82.23+j*.31,.129,.107,slate);
  }
  walls.push({ring:residence,height:85});
  residenceDoor(ctx);
  // The garden wing sits below the east windows. Do not bridge the
  // service drive to the narrow glazed pavilion on Middle Yincheng.
  const f=frame(residence[1],residence[3]);
  const wing=[f(3,0),f(42,0),f(42,-6.51),f(3,-6.51)];
  edges(wing,(a,b)=>glass(r,a,b,.07,14.7,Math.max(3,Math.ceil(len(a,b)/1.6)),3,0x7694a0));
  k.floor(wing,14.72,0x8c775a,k.solid);
  loop(k,wing,14.58,.38,.33,slab);
  loop(k,wing,15.56,.079,.081,slate);
  for(let s=3;s<42;s+=2.12)k.box(f(s,-6.5),.18,.19,.17,15.47,steel);
  walls.push({ring:wing,height:14.8});
  edges(eastPavilion,(a,b)=>{
    glass(r,a,b,.18,4.46,Math.max(1,Math.round(len(a,b)/1.75)),1,0x92bbc1);
    k.box(a,.18,.14,.14,4.36,white);
  });
  k.floor(eastPavilion,4.49,0xb3d0cf,k.solid);
  loop(k,eastPavilion,4.35,.23,.29,white);
  const p=frame(eastPavilion[0],eastPavilion[1]);
  for(let s=.79;s<p.lengthM;s+=1.56)k.beam(p(s),p(s,-8.18),4.5,.08,.061,0xdbe5dd);
  walls.push({ring:eastPavilion,height:4.64});
}

export function ifcTowers(ctx){
  const {k,r}=ctx;
  // Keep the towers in the shared reflective skyline pass. Their
  // cooler plant floors sit behind projecting horizontal louvres.
  for(const [ring,belts]of [[southTower,[79.8,159.8]],[northTower,[86.7,171.3]]]){
    edges(ring,(a,b)=>{
      const f=frame(a,b),L=f.lengthM;
      for(const h of belts){
        k.face(k.solid,f(0,.126),f(L,.126),h,5.66,0x27343b);
        for(let j=0;j<=11;j++)k.beam(f(0,.22),f(L,.22),h+j*.505,.21,j%11?.112:.36,j%11?0x758389:steel);
        for(let j=0;j<L;j+=3.36)k.box(f(j,.23),h,.088,.082,5.69,0xa1acae);
      }
      k.beam(f(0,.14),f(L,.14),11.1,.48,.44,silver);
      for(let s=1.52;s<L;s+=5.69){
        k.tube(f(s,.28),f(s,.28),.16,11.24,.266,slab,k.solid,10);
        k.tube(f(s,.28),f(s,.28),.22,.42,.32,steel);
      }
    });
  }
  for(const [ring,i,id]of [[southTower,5,9],[southTower,7,8],[northTower,4,10],[northTower,6,11]]){
    const f=frame(ring[i],ring[(i+1)%ring.length]),m=f.lengthM*.5;
    const at=(s,v=0)=>f(m+s,v+.82);
    const w=Math.min(m-.26,8.54);
    sliding(k,r,at,Math.min(12,w*1.38),5.22);
    canopy(ctx,at,-w,w,id===8?8.9:3.73,5.87);
    k.beam(at(-w,.23),at(w,.23),5.05,.53,.93,ink);
    k.sign(at(-w*.84,.55),at(w*.84,.55),5.22,.6,id);
  }
  const f=frame(southTower[5],southTower[6]);
  k.sign(f(6,.44),f(27,.44),232.18,3.41,9);
  const g=frame(northTower[4],northTower[5]);
  k.sign(g(2,.51),g(15.3,.51),245,2.7,10);
}
