import {linear} from './city-geometry.js';
import {edges,frame,mix,pt} from './pujiang-detail.js';
import {ifcMetro,southRoof} from './ifc-precinct.js';
import {loop,slate,steel,white,ink} from './plaza-details.js';

// No. 7 sits under the east shopfront. No. 10 has a separate flat canopy
// facing the pavement between the waterworks and the residence driveway.
// Model the exterior landings only, as at the six Line 2 entrances.
export function metroFront({k,r},f,index,width,depth,level=.16,attached=false){
  const w=width/2,h=level+3.98,back=-depth;
  const rect=(l,u,a,b)=>[f(l,a),f(u,a),f(u,b),f(l,b)];
  const ground=rect(-w-.44,w+.44,back,1.72);
  k.floor(ground,level,0xb4b4ae);
  edges(ground,(a,b)=>k.face(k.solid,a,b,level-.26,.26,0x9d9d96));
  const roof=rect(-w-.49,w+.49,back-.08,attached?.37:1.33);
  k.floor(roof,h,0x777e80,k.solid);
  k.block(roof,h,attached?.23:.44,0xb9bbb6);
  loop(k,roof,h,.088,.12,0x777978);
  for(let j=-w;j<w;j+=.45)k.beam(f(j,back),f(j,attached?.33:1.32),h-.062,.024,.058,steel);
  k.beam(f(-w,back),f(w,back),level,.24,h-level,ink);
  k.face(k.walls,f(-w,back+.21),f(w,back+.21),level-.4,4.4,slate);
  for(const side of [-1,1]){
    const s=(w-.13)*side;
    k.face(k.walls,f(s,back),f(s,.17),level-.4,4.4,slate);
    k.beam(f(s,back),f(s,.17),level,.43,.83,slate);
    k.beam(f(s,back),f(s,.18),level+.83,.48,.092,steel);
    k.face(k.glass,f(s,back),f(s,0),level+.9,3.06,0x5e7f82);
    for(let d=-.28;d>back;d-=1.32)k.beam(f(s,d-.09),f(s,d+.09),level,.15,h-level,steel);
    k.beam(f(s,-.44),f(s,.12),level,.64,3.96,0xb0b2b1);
    const t=side*(w-.77);
    k.beam(f(t,back),f(t,-.05),level+.78,.064,.09,steel);
    k.beam(f(t,back),f(t,0),h-.18,.23,.167,0x4d504f);
    for(let d=-.46;d>back+.28;d-=1.19){
      const p=f(t,d);
      k.tube(p,p,h-.23,h-.17,.093,0xfff3d3,k.lights,10);
    }
  }
  // Stainless queue rails and a warning strip across the tiled threshold.
  const n=Math.floor((width-1)/1.06);
  for(let j=0;j<=n;j++){
    const s=(j/n-.5)*(width-1.5);
    const a=f(s,.76),b=f(s,Math.max(back+.5,-1.42));
    k.tube(a,b,level+.95,level+.95,.043,steel);
    for(let t=0;t<=4;t++){
      const p=mix(a,b,t/4);
      k.tube(p,p,level,level+.95,.028,steel);
    }
  }
  for(let s=-w+.55;s<w-.48;s+=.167){
    k.beam(f(s,1.12),f(s,1.44),level+.002,.103,.013,0xe1bd57);
  }
  if(depth>3.2){
    // Recessed downlights, trim and tiled return behind the escalators.
    for(let j=0;j<9;j++){
      const l=-w+j*width/9,t=l+width/9;
      k.face(k.stone,f(l,back+.172),f(t-.023,back+.172),level,.98,0x8d8e88);
      k.face(k.stone,f(l,back+.172),f(t-.023,back+.172),level+1,2.98,0xc9c7b8);
    }
    k.face(k.lights,f(-w,back+.209),f(w,back+.209),h-.42,.068,0xffe7c6);
    k.beam(f(-w,back+.214),f(w,back+.214),level+1.1,.096,.14,0x525943);
    for(let d=-1.62;d>back+.4;d-=1.81){
      const s=rect(-1.47,1.47,d,d+.12);
      k.floor(s,h-.089,0xffeeca,k.lights);
    }
    for(const d of [-.43,.43,-1.95,1.95]){
      k.beam(f(d,-1.62),f(d,-2.73),level,.09,.94,steel);
      k.tube(f(d,-1.56),f(d,-2.72),level+.94,level+.94,.059,ink);
      k.tube(f(d,-2.72),f(d,-4),level+.94,level+.02,.059,ink);
    }
    for(let d=-1.79;d>=-4.4;d-=.24)
      k.beam(f(-1.86,d),f(1.86,d),level,.201,.02,0x606560);
    k.face(k.walls,f(-w,-1.71),f(w,-1.71),level-.17,3.18,slate);
  }else{
    r.screen(f(-w,back+.22),f(w,back+.22),level,level+2.94,6);
  }
  const low=level+2.89;
  k.beam(f(-w,.04),f(w,.04),low,.29,1.085,ink);
  k.sign(f(-2.48,.204),f(2.48,.204),low+.06,.96,index,0xffffff);
  // Backlit red roundel on the fascia facing the footway.
  const u=w-.55,v=low+.54;
  const p=(a,b)=>pt(f(u+a,.244),v+b);
  for(let j=0;j<32;j++){
    const at=(j,r)=>p(Math.sin(j*Math.PI/16)*r,Math.cos(j*Math.PI/16)*r);
    k.lights.tri(p(0,0),at(j,.365),at(j+1,.365),linear(0xcf2630));
    k.lights.quad(at(j,.365),at(j+1,.365),at(j+1,.397),at(j,.397),linear(white));
  }
  const m=[[-.34,0],[-.22,0],[-.14,.14],[0,-.115],[.14,.14],[.22,0],[.34,0]];
  for(let j=1;j<m.length;j++){
    const [s,y]=m[j-1],[t,Y]=m[j];
    k.tube(f(u+s,.26),f(u+t,.26),v+y,v+Y,.037,white,k.lights);
  }
}

export function southStation(ctx,firstLabel){
  const {k,walls,plants}=ctx;
  const border=[[171.24,-1249.7],[199.31,-1250.11],[201.26,-1204.37],[172.64,-1198.84]];
  k.floor(border,.137,0x959990);
  // The low-rise roof is visible on multiple vintages. The elevations
  // and the detail of the white perimeter panels are estimates.
  const H=5.77;
  k.block(southRoof,-.12,H+.12,0xb7bab8);
  walls.push({ring:southRoof,height:H+.32});
  loop(k,southRoof,H,.219,.32,white);
  edges(southRoof,(a,b)=>{
    const f=frame(b,a),L=f.lengthM,n=Math.ceil(L/1.49);
    k.beam(f(0,.09),f(L,.09),.04,.26,.65,slate);
    k.beam(f(0,.08),f(L,.08),4.67,.24,1.04,0x5f6664);
    for(let j=0;j<6;j++)k.beam(f(0,.22),f(L,.22),4.77+.15*j,.158,.047,steel);
    for(let j=0;j<=n;j++){
      const s=L*j/n;
      k.beam(f(s,.063),f(s+.043,.063),.66,.174,4.21,0x898e8b);
    }
  });
  const left=frame(southRoof[0],southRoof[3]);
  for(let s=1.82;s<left.lengthM;s+=1.82)k.beam(left(s),left(s,-17.53),H,.035,.019,0x8e9496);
  for(let s of [1.96,4.56,29.16]){
    k.box(left(s,-3.39),H,1.22,2.04,.56,steel);
    k.box(left(s,-3.39),H+.55,.81,1.6,.09,slate);
  }
  const south=frame([171,-1199.41],[199.67,-1205.73]);
  for(let j=.8;j<29;j+=.87)plants.leaf(south(j,-.52),.56,.63,.62,0x445f32);
  k.beam(south(.52),south(28.73),.087,.52,.32,0x9c998d);
  for(const [i,{id,center:[x,z],axis:[dx,dz]}] of ifcMetro.entries()){
    const f=frame([x,z],[x+dx,z+dz]),inset=id===7;
    metroFront(ctx,(s,d=0)=>f(s,d+(inset?1.67:0)),firstLabel+i,
      inset?7.84:8.39,inset?1.22:7.82,.164,inset);
  }
}
