import {bridgeheadHeight} from './suzhou-bridgehead.js';
import * as T from 'three';
import { Batch, WHITE, linear, meshInto } from './city-geometry.js';
import { huangpuAxis, huangpuEdges, northBundRoad } from './north-bund-road.js';
import { walkSurface } from './walk-surfaces.js';

const frontage=northBundRoad.huangpuFrontage;
const stone=linear('#b3ada1'), dark=linear('#4b4c48'), yellow=linear('#c5a74e'), white=linear('#c4c1b8');
const point=(s,u,y)=>{
  const p=huangpuAxis.point(s,u);
  return [p.x,y+bridgeheadHeight(p.x,p.z,.052)-.052,p.z];
};

function graniteMaterial() {
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=256;
  const ctx=canvas.getContext('2d'), pixels=ctx.createImageData(256,256);
  let seed=397;
  for(let y=0;y<256;y++) for(let x=0;x<256;x++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const row=Math.floor(y/64),col=Math.floor((x+row%2*64)/128);
    const joint=y%64===0 || (x+row%2*64)%128===0;
    const grain=joint?82:102+((row*3+col*5)%4)*2+(seed>>>26)*.40;
    const i=(y*256+x)*4;
    pixels.data.set([grain,grain,grain-1,255],i);
  }
  ctx.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=6;
  return new T.MeshLambertMaterial({map,side:T.DoubleSide});
}

export function hotelStreetLights() {
  return frontage.lamps.map(([s,side])=>{
    const edges=huangpuEdges(s),u=edges[side<0?0:1]+.87*side;
    return {kind:'hotel-street',s,side,p:huangpuAxis.point(s,u)};
  });
}

// This 2022 renewal is a flush street. The granite band, drain and asphalt meet
// at one height, including at the Hyatt porte-cochère and the World Laureates Hall.
export function buildHuangpuRoad(root,asphalt,lighting) {
  const group=new T.Group();group.name='黄浦路 · 世界会客厅与茂悦酒店';
  const paving=graniteMaterial(),trim=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  lighting?.bindSurface?.(paving);
  const len=huangpuAxis.stations.at(-1), cuts=new Set([0,len,...huangpuAxis.stations]);
  for(let s=3;s<len;s+=3)cuts.add(s);
  for(const [a,b] of frontage.openings)for(const v of [a,b])if(v<len)cuts.add(v);
  const stations=[...cuts].sort((a,b)=>a-b),sections=new Map();
  function batches(s) {
    const key=Math.floor(s/145);
    if(!sections.has(key))sections.set(key,{road:new Batch(),paving:new Batch(),lines:new Batch()});
    return sections.get(key);
  }
  const band=(b,a,end,l,r,ll,rr,h,color)=>{
    b.quad(point(a,l,h),point(end,ll,h),point(end,rr,h),point(a,r,h),color,
      [[a/1.24,l/1.24],[end/1.24,ll/1.24],[end/1.24,rr/1.24],[a/1.24,r/1.24]]);
  };
  for(let i=1;i<stations.length;i++) {
    const a=stations[i-1],b=stations[i],s=(a+b)/2,parts=batches(s);
    const [l,r]=huangpuEdges(a),[ll,rr]=huangpuEdges(b);
    band(parts.road,a,b,l,r,ll,rr,.052,WHITE);
    for(const side of [-1,1]){
      if(frontage.openings.some(([lo,hi,n])=>n===side && lo<s && s<hi))continue;
      const u=side<0?l:r,v=side<0?ll:rr, width=side<0?2.85:2.45;
      band(parts.paving,a,b,u,u+side*width,v,v+side*width,.055,WHITE);
      band(parts.lines,a,b,u,u+side*.29,v,v+side*.29,.060,stone);
      // The single slot seen at the stone/asphalt joint is a continuous line drain.
      band(parts.lines,a,b,u+side*.143,u+side*.171,v+side*.143,v+side*.171,.064,dark);
    }
    if (s<15 || s>len-11 || frontage.crossings.some(([at,w])=>Math.abs(at-s)<w/2+1.4)) continue;
    const solid=frontage.crossings.some(([at])=>Math.abs(at-s)<18);
    if (solid || Math.floor(s/3)%3!==0)band(parts.lines,a,b,-.07,.07,-.07,.07,.073,yellow);
  }
  for(const [s,w,k] of frontage.crossings) {
    const [l,r]=huangpuEdges(s),b=batches(s).lines;
    for(let u=l+.24;u+.42<r-.12;u+=.94) {
      const p=(v,z)=>point(s+v+k*z,z,.077);
      b.quad(p(-w/2,u),p(w/2,u),p(w/2,u+.43),p(-w/2,u+.43),white);
    }
  }
  for(const p of sections.values()){
    for(const [batch,material] of [[p.road,asphalt],[p.paving,paving],[p.lines,trim]]){
      const mesh=meshInto(group,batch,material);
      if(mesh){mesh.receiveShadow=true;if(batch!==p.lines)walkSurface(mesh,batch===p.road?'asphalt':'paving');}
    }
  }
  root.add(group);
  return {setNight(night) {paving.emissive.setHex(night?0x0f1010:0);},
    dispose(){paving.map.dispose();paving.dispose();trim.dispose();}};
}
