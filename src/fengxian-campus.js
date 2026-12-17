import * as T from 'three';
import { Batch, flat, linear } from './city-geometry.js';

// Structure geometry uses campus metres. Only the parent transform contains
// the city coordinates, including when the same layout is drawn on the map.
const colour = {
  limestone:linear(0xd9d7ca), plaster:linear(0xcac8c0), warm:linear(0xcaba9f),
  white:linear(0xe6e4dc), silver:linear(0xb8bec1), plinth:linear(0x808581),
  roof:linear(0x505856), tile:linear(0x474e52), roofLight:linear(0xaeb6b3),
  grey:linear(0x78848a), glass:linear(0x40575e), glassLight:linear(0x63757c),
  hall:linear(0x6798a2), wood:linear(0xa8a193), lamp:linear(0xb7ada0),
  stripe:linear(0xdedbd0), line:linear(0xe8e4cc),
  lawn:linear(0x50683f), infield:linear(0x4f713f), football:linear(0x507c47),
  track:linear(0xa05649), courts:linear(0x966459), court:linear(0x54745d),
  plaza:linear(0xbeb9ab), paving:linear(0xb4afa3), forecourt:linear(0xb0aba1),
};

function strip(batch,path,height,width,color) {
  for(let i=1;i<path.length;i++) {
    const [x,z]=path[i-1], [xx,zz]=path[i];
    const dx=xx-x, dz=zz-z, len=Math.hypot(dx,dz);
    if(!len)continue;
    const ox=-dz*width/(2*len), oz=dx*width/(2*len);
    batch.quad([x+ox,height,z+oz],[xx+ox,height,zz+oz],[xx-ox,height,zz-oz],[x-ox,height,z-oz],color);
  }
}

function signedArea(ring) {
  return ring.reduce((area,a,i)=>{const b=ring[(i+1)%ring.length];return area+a[0]*b[1]-a[1]*b[0];},0)/2;
}

function axis(ring) {
  let len=0, ux=0, uz=1;
  for(let i=0;i<ring.length;i++) {
    const a=ring[i], b=ring[(i+1)%ring.length], dx=b[0]-a[0], dz=b[1]-a[1], l=Math.hypot(dx,dz);
    if(l>len){len=l;ux=dx/l;uz=dz/l;}
  }
  const u=ring.map(([x,z])=>x*ux+z*uz), v=ring.map(([x,z])=>-x*uz+z*ux);
  const u0=Math.min(...u),u1=Math.max(...u),v0=Math.min(...v),v1=Math.max(...v);
  return {width:v1-v0,length:u1-u0,along:([x,z])=>x*ux+z*uz-u0,at:(a,b)=>[(u0+a)*ux-(v0+b)*uz,(u0+a)*uz+(v0+b)*ux]};
}

function elevation(batch, row, outer, courtyard=false) {
  const h=row.height, kind=row.kind;
  const sign=Math.sign(signedArea(outer))*(courtyard ? -1 : 1);
  const modern=kind==='tower'||kind==='laboratory';
  const lab=kind==='laboratory';
  const wall=modern ? colour.white : kind==='residence' ? colour.warm : kind==='gym' ? colour.silver : colour.plaster;
  const floors=row.floors, storey=h/floors;
  for(let i=0;i<outer.length;i++) {
    const [x,z]=outer[i], [bx,bz]=outer[(i+1)%outer.length], len=Math.hypot(bx-x,bz-z);
    if(len<.05) continue;
    const ux=(bx-x)/len,uz=(bz-z)/len,nx=sign*uz,nz=-sign*ux;
    const at=(u,y,off=0)=>[x+u*ux+off*nx,y,z+u*uz+off*nz];
    const face=(target,a,b,y,yy,offset,col)=>target.quad(at(a,y,offset),at(b,y,offset),at(b,yy,offset),at(a,yy,offset),col);
    face(batch.struct,0,len,0,h,0,wall);
    face(batch.trim,0,len,0,Math.min(.69,h*.15),.036,colour.plinth);
    if(kind==='stand' || len<2.7) continue;
    const narrow = kind==='tower' && len<26;
    const bays=Math.max(1,Math.round(len/(lab?3.15:kind==='residence'?4:kind==='gym'?5.6:4.4)));
    const step=len/bays;
    for(let floor=0;floor<floors;floor++) {
      const sill=floor*storey+(lab?.35:storey*.28), head=floor*storey+storey*.86;
      const isGlass=lab || kind==='gym'||kind==='training';
      if(!narrow) {
        for(let j=0;j<bays;j++) {
          const a=step*(j+(isGlass?.07:.15)),b=step*(j+1-(isGlass?.07:.15));
          const lit=((floor*17+j*11+i*13+outer.length)%29)<(kind==='residence'?5:2);
          face(lit?batch.lit:batch.glass,a,b,sill,head,.060,lit?colour.glassLight:colour.glass);
          face(batch.trim,(a+b)*.5-.038,(a+b)*.5+.038,sill,head,.074,colour.silver);
          if(lab)face(batch.trim,b-.11,b+.15,sill-.3,head+.35,.22,colour.silver);
        }
      } else if(floor && len>6) {
        for(const t of [.2,.65])face(batch.glass,t*len,t*len+1,floor*storey+.7,head,.08,colour.glass);
      }
      if(floor || kind==='residence'){
        const y=floor*storey+.07;
        const belt=modern && floor%3===0 ? colour.grey : colour.limestone;
        face(batch.trim,0,len,y,y+(modern&&floor%3===0?.39:.16),.12,belt);
        if((kind==='tower' || kind==='residence') && !narrow && len>23){
          batch.trim.quad(at(0,y,.11),at(len,y,.11),at(len,y,.54),at(0,y,.54),colour.plinth);
          face(batch.trim,0,len,y,y+.22,.54,colour.limestone);
        }
      }
    }
    if (len>18 && (kind==='workshop'||kind==='gym'||kind==='classroom')) {
      const a=len*.46,b=len*.54;
      face(batch.glass,a,b,0,3,.13,colour.glass);
      batch.trim.quad(at(a-.45,3.05,.01),at(b+.45,3.05,.01),at(b+.45,3.05,1.2),at(a-.45,3.05,1.2),colour.roofLight);
    }
    face(batch.trim,0,len,h-.22,h,.1,colour.white);
  }
}

function addBuilding(batch,row,local,roofHex) {
  if(row.external)return;
  const ring=row.ring.map(local),holes=(row.holes??[]).map(h=>h.map(local));
  elevation(batch,row,ring);
  for(const hole of holes)elevation(batch,row,hole,true);
  const frame=axis(ring);
  const isPitched=!holes.length && Math.abs(signedArea(ring))>.91*frame.width*frame.length &&
    ['residence','workshop','classroom'].includes(row.kind);
  const sampled = roofHex == null ? null : linear(roofHex);
  if(isPitched) {
    const eave=row.height, rise=Math.min(1.8,frame.width*.115), half=frame.width/2;
    const ridge=p=>frame.at(Math.max(half*.65,Math.min(frame.length-half*.65,frame.along(p))),half);
    const at=(p,y)=>[p[0],y,p[1]];
    for(let i=0;i<ring.length;i++){
      const a=ring[i], b=ring[(i+1)%ring.length], ra=ridge(a), rb=ridge(b);
      batch.roof.tri(at(a,eave),at(b,eave),at(ra,eave+rise),sampled ?? colour.tile);
      if(Math.hypot(ra[0]-rb[0],ra[1]-rb[1])>.001)
        batch.roof.tri(at(b,eave),at(rb,eave+rise),at(ra,eave+rise),sampled ?? colour.tile);
    }
  } else {
    const roofColor=row.kind==='gym'?colour.roofLight:row.kind==='hall'?colour.hall:row.kind==='tower'||row.kind==='laboratory'?colour.silver:colour.roof;
    flat(batch.roof,ring,row.height,sampled ?? roofColor,holes);
    for(const r of [ring,...holes])strip(batch.roof,[...r,r[0]],row.height+.045,.33,colour.limestone);
    if(row.kind==='gym'||row.kind==='tower'){
      for(let i=3;i<frame.length-3;i+=row.kind==='gym'?3:8){
        strip(batch.trim,[frame.at(i,2),frame.at(i,frame.width-2)],row.height+.08,.14,colour.grey);
      }
    }
  }
}

function oval(track,radius,local) {
  const [x,z]=local(track.center),[ux,uz]=track.axis;
  const p=[];
  for(const [sign,start] of [[1,0],[-1,Math.PI]])for(let i=0;i<=24;i++){
    const a=start+i*Math.PI/24, along=sign*track.straight/2+Math.sin(a)*radius, across=Math.cos(a)*radius;
    p.push([x+ux*along+uz*across,z+uz*along-ux*across]);
  }
  return [...p,p[0]];
}

function inRing([x,z],ring){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
  }
  return inside;
}

function addSports(batch,item,ring) {
  const f=axis(ring),at=f.at;
  const marking=colour.stripe;
  const line=(pts,y=.098)=>strip(batch.marks,pts,y,.13,marking);
  if(item.kind==='football'){
    const w=f.width/2, len=Math.min(100,f.length-3), half=len/2, v=Math.min(60,f.width-2)/2;
    const mid=f.length/2;
    const pt=(x,z)=>at(mid+x,w+z);
    const chain=coords=>line(coords.map(([x,z])=>pt(x,z)));
    chain([[-half,-v],[half,-v],[half,v],[-half,v],[-half,-v]]);
    chain([[0,-v],[0,v]]);
    const circle=[];for(let i=0;i<=40;i++)circle.push(pt(Math.cos(i*Math.PI/20)*9.15,Math.sin(i*Math.PI/20)*9.15));line(circle);
    for(const s of [-1,1]) {
      for(const [length,side] of [[16.5,20.15],[5.5,9.15]])chain([[s*half,-side],[s*(half-length),-side],[s*(half-length),side],[s*half,side]]);
      const a=pt(s*half,-3.66),b=pt(s*half,3.66);
      for(const p of [a,b]){
        const base=pt(s*(half+1.4),p===a?-3.66:3.66);
        strip(batch.trim,[p,base],.12,.12,marking);
        const width=.07;
        batch.trim.quad([p[0]-width,.08,p[1]],[p[0]+width,.08,p[1]],[p[0]+width,2.5,p[1]],[p[0]-width,2.5,p[1]],marking);
      }
      strip(batch.trim,[a,b],2.5,.15,marking);
    }
  } else if(item.kind==='courts'){
    const count=Math.floor(f.width/15.8),rows=Math.floor(f.length/29);
    for(let r=0;r<rows;r++)for(let col=0;col<count;col++){
      const u=(f.length-rows*29)/2+29*r+.5,v=(f.width-count*15.8)/2+15.8*col+.4;
      const field=[[u,v],[u+28,v],[u+28,v+15],[u,v+15]].map(([a,b])=>at(a,b));
      if(!field.every(p=>inRing(p,ring)))continue;
      flat(batch.fields,field,.075,colour.court);
      line([...field,field[0]]);line([at(u+14,v),at(u+14,v+15)]);
      const arc=[];
      for(let i=0;i<=24;i++)arc.push(at(u+14+1.8*Math.cos(i*Math.PI/12),v+7.5+1.8*Math.sin(i*Math.PI/12)));
      line(arc);
      for(const sign of [-1,1]){
        const start=sign<0?u:u+28,end=start-sign*5.8;
        line([at(start,v+5),at(end,v+5),at(end,v+10),at(start,v+10)]);
        const a=at(start-sign*.6,v+6.6),b=at(start-sign*.6,v+8.4);
        batch.trim.quad([a[0],3.02,a[1]],[b[0],3.02,b[1]],[b[0],4.02,b[1]],[a[0],4.02,a[1]],colour.white);
        const [mx,mz]=at(start-sign*.45,v+7.5);
        batch.trim.quad([mx,.08,mz],[mx+.12,.08,mz],[mx+.12,3.16,mz],[mx,3.16,mz],colour.grey);
      }
    }
  }
}

export function createFengxianCampus(data,night=false,landscape,materials) {
  const group=new T.Group();
  group.name='上海电子信息职业技术学院 · 奉贤校区';
  group.position.set(data.origin[0],0,data.origin[1]);
  const local=([x,z])=>[x-group.position.x,z-group.position.z];
  const batches=Object.fromEntries(['struct','trim','glass','lit','roof','fields','pitch','marks','paving','grass'].map(key=>[key,new Batch()]));
  for(const b of data.buildings)addBuilding(batches,b,local,landscape?.roofs[b.id]);
  for(const [outer,...holes] of landscape?.lawns ?? [])
    flat(batches.grass,outer.map(local),-.24,colour.lawn,holes.map(h=>h.map(local)));
  for(const item of data.surfaces) {
    if(item.mapped)continue;
    const {kind}=item,ring=item.ring.map(local),holes=(item.holes??[]).map(h=>h.map(local));
    const sport=['football','courts','track','infield'].includes(kind),grass=kind==='lawn'||kind==='infield';
    const y=kind==='track'?.068:kind==='football'?.076:sport?.058:grass?-.13:.038;
    const surface=kind==='football' ? batches.pitch : grass ? batches.grass : sport ? batches.fields : batches.paving;
    flat(surface,ring,y,colour[kind]??colour.paving,holes);
    addSports(batches,item,ring);
  }
  for(const track of data.tracks){
    for(let i=0;i<=track.lanes;i++)strip(batches.marks,oval(track,track.radius-i*track.laneWidth,local),.088,.085,colour.stripe);
  }
  for(const path of data.paths){
    if(!path.mappedWay)strip(batches.paving,path.points.map(local),.042,path.width,colour.paving);
  }
  const solid=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const glass=new T.MeshStandardMaterial({vertexColors:true,metalness:.28,roughness:.35,side:T.DoubleSide});
  const lit=glass.clone();
  const marks=solid.clone();
  marks.polygonOffset=true;
  marks.polygonOffsetFactor=-1;
  marks.polygonOffsetUnits=-2;
  const surfaces={lit,glass,marks,grass:materials?.grass,pitch:materials?.grass,paving:materials?.paving};
  for(const [key,batch] of Object.entries(batches)){
    const m=batch.mesh(surfaces[key] ?? solid);
    if(!m)continue;
    m.name='campus-'+key;
    if(key==='roof')m.userData.walkSurface='roof';
    if(key==='roof'||key==='struct')m.userData.flightStructure=true;
    if(key==='grass'||key==='pitch')m.userData.walkSurface='grass';
    if(key==='paving'||key==='fields')m.userData.walkSurface='paving';
    m.receiveShadow=true;
    m.castShadow=key==='roof'||key==='struct';
    group.add(m);
  }
  group.userData.setNight=(value)=>{lit.emissive.setHex(value?0x8a7455:0x000000);lit.emissiveIntensity=value?.72:0;};
  group.userData.setNight(night);
  group.userData.dispose=()=>{for(const m of group.children)m.geometry.dispose();solid.dispose();glass.dispose();lit.dispose();marks.dispose();};
  return group;
}
