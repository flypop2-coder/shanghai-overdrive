import {pt,frame,edges,mix,circle,extendPath} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {bankWays,bankRing,quay as f,landingY,bankApproach,fuduAccess,southLanding} from './dongchang-layout.js';
import {black,red,stripe} from './dongchang-deck.js';
import {starOfPu} from './star-of-pu.js';
import {quayLamps} from './dongchang-lighting.js';

const paving=0xbdb9ae,edge=0x828684,navy=0x285372;
function bollard(k,p,y){
  k.tube(p,p,y,y+.81,.101,0x8c9292,k.solid,8);
  k.tube(p,p,y+.56,y+.657,.11,0xb74835,k.solid,8);
  k.tube(p,p,y+.69,y+.831,.108,0xbec3bf,k.solid,8);
}
function curbRun(k,a,b,count,y){
  for(let i=0;i<count;i++)bollard(k,mix(a,b,i/(count-1)),y);
}
function plaza(k){
  const right=f.path([[21,8.22],[54,7.42],[65,7.33],[80,10.18],[172.22,10.18],
    [184.55,8.5],[203.84,7.3],[215.76,6.98],[226.56,7.11],[235,15.8],
    [275,28.81],[282.3,42.55],[273.11,56.94],[217,58.29],[177.6,58.4],
    [134.8,59.21],[76,61.8],[65,67.82],[-19,69.31],[-25,55.23],[15.72,51.11]]);
  k.floor(right,landingY-.008,paving);
  k.floor(f.rect(183,13.42,226,57.8),landingY,0xd1ccc1);
  for(let j=0;j<12;j++){
    const d=14.73+j*1.84;
    k.beam(f(184,d),f(225,d),landingY,.051,.012,0x999991);
  }
  for(let j=0;j<13;j++){
    const s=185.2+j*3.16;
    k.beam(f(s,13.76),f(s,36.13),landingY,.041,.011,0xa8a397);
  }
  for(const [s,d] of [[198.33,27.83],[217.3,29.86]]){
    k.floor(f.rect(s-1.6,d-1.6,s+1.6,d+1.6),landingY+.011,0x939693);
    for(let j=0;j<7;j++)k.beam(f(s-1.4,d-1.2+.4*j),f(s+1.4,d-1.2+.4*j),
      landingY+.018,.19,.009,0xc7c9c4);
  }
  // Keep the staircase, pavement and passenger approaches separate.
  k.ribbon(bankWays[914661626].slice(0,-1),3.89,landingY+.01,0xb1b4b0);
  k.ribbon(bankWays[964420102],4.35,landingY+.003,paving);
  k.ribbon(southLanding,2.32,.171,0xb7b7af);
  curbRun(k,f(192,8.32),f(212,8.08),14,.166);
  curbRun(k,f(218,9.81),f(231,14.49),11,.166);
  for(const d of [15.6,23.57,32.25]){
    for(const s of [186.23,d===32.25?226.16:222.73]){
      k.bench(f(s,d-1.41),f(s,d+1.41),landingY);
      k.face(k.walls,f(s,d-1.38),f(s,d+1.38),.18,.7,edge);
    }
  }
  for(let j=0;j<5;j++){
    const s=97.41+j*13.6;
    k.floor(f.rect(s,22.28,s+11.81,34.46),.182,0x757978);
    for(let i=0;i<=4;i++){
      const a=s+i*2.94;
      for(const d of [22.48,29.15])k.beam(f(a,d),f(a,d+4.93),.184,.09,.019,0xc1bfae);
    }
  }
  k.floor(f.rect(80,34.56,177,36.27),.199,0xb8b6ac);
}
function eastBank(k,bridge){
  const stone=0xc4c2b7;
  k.floor(bankRing(964420093),.137,stone);
  k.floor(bankRing(964420080),.163,stone);
  k.ribbon(fuduAccess,2.88,.189,stone);
  k.ribbon(bankWays[964420079],3.76,.181,0xa0a095);
  const trail=[...bankWays[964420083],...bankWays[964420092].slice(1)];
  const shore=k.ribbon(extendPath(trail,.45),4.77,.157,0xc9c6bc);
  for(const [i,v] of shore.entries()){
    if(!i)continue;
    for(const side of ['left','right'])k.face(k.solid,shore[i-1][side],v[side],-.91,1.065,0x8d8d86);
  }
  k.ribbon(bankWays[964420087],2.1,.167,stone);
  k.ribbon(bankWays[964420081],3.02,.169,stone);
  for(const id of [964420094,964420095,964420096])
    k.ribbon(bankWays[id],id===964420096?2.76:1.86,.165,0xc3c0b2);
  const ends=k.ribbon(bankApproach,5.79,landingY-.012,black,bridge.top);
  // Separate southbound running traffic from the two-way cycle path.
  for(let i=1;i<ends.length;i++){
    const row=ends[i-1],q=ends[i];
    const a=mix(row.right,row.left,.559),b=mix(q.right,q.left,.559);
    bridge.top.quad(pt(a,.181),pt(b,.181),pt(q.left,.181),pt(row.left,.181),linear(red));
    k.beam(a,b,.182,.082,.017,stripe);
    const c=mix(row.right,row.left,.278),d=mix(q.right,q.left,.278),r=frame(c,d);
    for(let s=.62;s<r.lengthM-.4;s+=1.33)k.beam(r(s),r(s+.41),.175,.061,.019,stripe);
  }
  // The cycle path passes above the space between the second and third
  // piers. The lower walk has a separate set of openings to the gangways.
  for(const [a,b] of [[1,2],[7,8],[8,14]])
    k.railing(shore.slice(a,b+1).map(row=>row.left),.16,1.07);
  for(const [s,d] of quayLamps){
    const p=f(s,d);
    k.tube(p,p,.16,4.48,.071,edge);
    k.tube(p,p,4.46,4.65,.34,0x705842);
    k.tube(p,p,4.35,4.48,.25,0xf4dbaf,k.lights,10);
  }
}
function roofSkin(k,a,b,radius,y,color){
  const r=frame(a,b);
  const curve=(x,j)=>pt(r(x,radius*Math.cos(j*Math.PI/14)),y+.84*Math.sin(j*Math.PI/14));
  for(let j=1;j<=14;j++)k.solid.quad(curve(0,j-1),curve(0,j),curve(r.lengthM,j),
    curve(r.lengthM,j-1),linear(j%3===0?0x6489a1:color));
}
// The passenger paths have a fixed local datum. Carry their foundations
// below the lowest simulated tide, keeping the mapped gangways unobstructed.
function quayWall(k){
  const shore=bankRing(964420080);
  for(let i=0;i<9;i++){
    const a=shore[i],b=shore[i+1],r=frame(a,b),l=r.lengthM;
    k.face(k.solid,a,b,-3.08,3.24,0x787b78);
    k.beam(a,b,-.2,.17,.33,0xb0b1a7);
    const gaps={4:1.55,5:2.51,6:1.64},u=gaps[i]??0,v=l-(gaps[i+1]??0);
    if(v-u>.35)k.railing([r(u),r(v)],.16,1.11,false);
    const n=Math.ceil(l/5.57);
    for(let j=0;j<n;j++){
      const p=r(l*j/n,.13);
      k.tube(p,p,-3.31,.12,.232,0x626e70,k.solid,8);
      k.tube(p,p,-.64,-.14,.259,0x353f43,k.solid,8);
    }
  }
  for(const [s,d] of [[-19,74.64],[-23.57,73.72],[-27.6,72.87],[-32.55,71.23],[-36.81,68.29]]){
    const p=f(s,d);
    k.tube(p,p,-3.16,.67,.211,0x796b56);
    k.tube(p,p,.36,.67,.218,0xb8b9aa);
    k.floor(circle(p,.218,6),.669,0x847e73,k.solid);
  }
}
function shoreGarden({k,plants}){
  // Uncovered drive, parking roof and narrow planting strip just
  // behind the ship. Leave a continuous route along the three landings.
  k.floor(f.path([[13.31,13.93],[75.43,16.86],[77.13,51.51],[72.55,58.51],
    [11.73,58.76],[10.15,52.32],[14.13,42.64]]),.178,0x797c7b);
  k.floor(f.path([[13.61,50.49],[68.59,51.76],[71.2,57.93],[10.68,57.93]]),.179,0x898c87);
  for(const [s,d,l] of [[-13.1,61.28,14.36],[4.87,61.48,8.76],[20.28,61.25,12.64],
      [45.51,61.05,15.53],[73.04,26.19,11.03],[158.49,31.68,15.34]]){
    const plaza=s<70;
    const width=plaza?1.41:2.05;
    const ring=f.rect(s,d-width,s+l,d+width);
    k.block(ring,.11,.257,0xbbb8ac,k.deck);
    k.floor(f.rect(s+.18,d-width+.19,s+l-.18,d+width-.19),.373,0x596a3e,k.foliage);
    for(let j=.6;j<l-.28;j+=.64){
      for(const side of [-1,1]){
        const p=f(s+j,d+side*(width-.68));
        plants.leaf(p,.51,.54,.26+plants.rand()*.21,j<3?0x79874c:0x506d43);
        if(j%4.79<2.18)plants.bloom(p,.815,.135,side===1?0xdeb357:0xd6d9b8);
      }
    }
  }
  const verge=f.path([[68.54,16.6],[85.7,18.45],[93.1,25.8],[89.58,33.2],
    [81,35.4],[70.32,33.92]]);
  k.floor(verge,.212,0x566f43,k.foliage);
  for(let i=0;i<82;i++){
    const s=72+plants.rand()*15,d=22+plants.rand()*10.73;
    plants.leaf(f(s,d),.53,1.24,.49+plants.rand()*.72,i%2?0x42613c:0x53763d);
  }
  // A paved apron and planted seats at the upstream end of the quay.
  k.floor(f.path([[-17,53.81],[-9.3,54],[.46,53.7],[6.51,51.83],[14.58,57.18],
    [11.93,65.21],[-17,64.02]]),.158,0xb8b7ae);
  for(const [u,v] of [[-11.33,-7.81],[6.1,9.4],[27.16,30.21],[53.09,56.91]]){
    k.bench(f(u,63.41),f(v,63.41),.175);
    k.face(k.walls,f(u,63.42),f(v,63.42),.16,.758,edge);
  }
}
function ferryMooring(k){
  // Two distinct covered bridges lead out from the passenger hall.
  const apron=bankRing(165246084);
  k.block(apron,-3.16,3.42,navy);
  k.floor(apron,.27,0xa9aca9);
  edges(apron,(a,b)=>k.beam(a,b,.028,.16,.189,0xe2cc66));
  for(const [i,id] of [165246081,165246085].entries()){
    const ring=bankRing(id),s=i?227.96:197.29;
    k.block(ring,-.46,.694,edge);
    k.floor(ring,.25,0x9fa4a8);
    k.ribbon(bankWays[i?914661625:964420101].slice(i?0:2),3.38,.272,0x7c898b);
    roofSkin(k,f(s,57.5),f(s,73.3),2.51,3.09,0x527e9c);
    for(const side of [-1,1]){
      const a=f(s+side*2.103,57.8),b=f(s+side*2.103,72.92);
      k.railing([a,b],.255,1.008);
      for(let j=0;j<=4;j++){
        const p=mix(a,b,j/4);
        if(j%2===0)k.tube(p,p,-3.08,.19,.22,0x64696b,k.solid,8);
        k.tube(p,p,.18,3.23,.061,0x7d8993);
      }
      k.beam(a,b,2.89,.089,.112,0x8395a7);
    }
    k.beam(f(s-2.4,57.33),f(s+2.4,57.33),2.326,.161,.773,navy);
    k.sign(f(s+2.15,57.222),f(s-2.15,57.222),2.455,.514,16+i);
    k.floor(f.rect(s-1.9,72.36,s+1.9,73.61),.267,0x868f8b);
  }
  for(const [u,v] of [[185.5,195.47],[201.04,225.45],[231.51,241.2]]){
    k.railing([f(u,82.13),f(v,82.13)],.27,1.15);
    k.railing([f(u,73.19),f(v,73.19)],.27,1.1);
  }
  for(const s of [185.7,241.31])k.railing([f(s,73.4),f(s,81.95)],.27,1.15);
  for(let s=186.3;s<242;s+=4.56){
    const p=f(s,81.8);
    k.tube(p,p,.264,3.94,.08,navy);
    k.beam(f(s,73.6),p,3.815,.117,.147,navy);
    k.floor(f.rect(s-.073,76.46,s+.073,78.46),3.805,0xf3d9aa,k.lights);
  }
  roofSkin(k,f(186,77.5),f(241.4,77.5),4.49,3.88,0x668a9b);
}
function fingerPiers(k){
  // Follow the break in the bank at the south edge of the yacht club.
  const rim=s=>64.94-s*.01942;
  const shore=f.path([[73.57,58.83],[175.1,52.58],[177.36,rim(177.36)],[73.57,rim(73.57)]]);
  k.floor(shore,.198,0xb2afa4);
  k.face(k.solid,shore[2],shore[3],-3.03,3.22,0x898985);
  k.face(k.solid,shore[1],shore[2],-3.03,3.22,0x898985);
  const end=(s,d=0)=>f(s,rim(s)+d);
  let start=74.06;
  for(const s of [99.72,111.04,122.34,134.06,144.97,156.28,167.58,178.1]){
    const gap=s===134.06?1.48:.92;
    k.railing([end(start,-.19),end(s-gap,-.19)],.197,1.079);
    start=s+gap;
  }
  const pontoon=bankRing(165245207);
  k.block(pontoon,-3.11,3.355,0x45647b);
  k.floor(pontoon,.249,0xada897);
  k.block(f.rect(132.71,57.86,135.46,63.08),-1.32,1.54,0x747e7e);
  k.floor(f.rect(132.71,57.86,135.46,63.08),.23,0x827b70);
  const ledges=k.ribbon(extendPath(bankWays[165245205],.26),2.56,.255,0xb5a390);
  for(const side of ['left','right'])k.railing(ledges.map(v=>v[side]),.256,1.027);
  for(let i=0;i<7;i++){
    const a=end(99.72+i*11.31,-.76),b=f(100+i*11.31,78.89-i*.405);
    k.beam(a,b,-.21,1.32,.499,0x556e77);
    k.ribbon([a,b],1.34,.295,i%2?0x4b8299:0xc08259);
    for(const t of [.23,.56,.85]){
      const p=mix(a,b,t);
      k.tube(p,p,-3.18,.13,.182,0x485461);
      k.tube(p,p,.286,.647,.069,0x8d9b9f);
      k.tube(p,p,.59,.682,.098,0xb0b8b9);
    }
  }
  const edge=frame(pontoon[1],pontoon[2]);
  for(let s=1.13;s<edge.lengthM;s+=5.29){
    const p=edge(s,.096);
    k.tube(p,p,-2.67,.21,.214,0x29333d,k.solid,8);
    k.beam(edge(s-.78,-.088),edge(s+.78,-.088),.17,.25,.11,0xd29b38);
  }
}
export function landing(ctx){
  plaza(ctx.k);
  eastBank(ctx.k,ctx.bridge);
  quayWall(ctx.k);
  shoreGarden(ctx);
  ferryMooring(ctx.k);
  starOfPu(ctx);
  fingerPiers(ctx.k);
}
