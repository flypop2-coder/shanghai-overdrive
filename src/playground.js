import {roofGarden} from './playground-garden.js';
import {playersLounge} from './playground-lounge.js';
import {riverSlide} from './playground-slide.js';
import {play as f,gardenLevel as y,indoor,roofRing,courtDoor as door} from './playground-site.js';
import {courtHall} from './playground-hall.js';
import {courtFloors} from './playground-floor.js';
import {courtFrames} from './playground-frames.js';
import {loungeDeck} from './playground-terrace.js';
import {edges,mix,len} from './pujiang-detail.js';

const stone=0xb9b4a8,steel=0x606867,white=0xe2e3df,blue=0x142551;

// The perimeter follows the curved edge of the actual eastern podium.
// Keep the roof at its previous datum under the raised outdoor pitch.
function garden({k,wall,guard}){
  const {f:hall,w,l}=indoor;
  k.floor(roofRing,y-.009,stone,k.deck,[hall.rect(-w/2+.02,-l/2+.02,w/2-.02,l/2-.02)]);
  edges(roofRing,(a,b)=>{
    k.face(guard,a,b,y+.44,1.02,0xc0cdce);
    k.beam(a,b,y+.483,.144,.066,steel);
    k.tube(a,b,y+1.43,y+1.43,.044,steel);
    wall(a,b,y-.15,1.62);
    const n=Math.ceil(len(a,b)/1.774);
    for(let j=0;j<n;j++){
      const p=mix(a,b,j/n);
      k.tube(p,p,y+.51,y+1.427,.021,steel,k.solid,4);
    }
  });
  // The original air handling equipment on the north part of the roof
  // is screened from the public terrace.
  const lip=f.rect(-33.101,31.907,14.51,33.111);
  k.block(lip,y-.02,.479,0x9a9489);
  edges(lip,(a,b)=>wall(a,b,y-.1,1.405));
  for(let i=0;i<46;i++){
    const p=f(i*1.009-32.36,32.491);
    k.tuft(p,y+.364,.826,.821+.196*Math.sin(i*6.61),[0x3a6538,0x556536,0x657834][i%3],7);
  }
  const closing=[f(-33.1,32.49),f(-38.935,34.125)];
  k.railing(closing,y,1.312);
  k.railing([f(14.51,32.49),f(15.125,32.49)],y,1.312);
}
function courtLift({k,lamp,wall,paint,sportStart}){
  const box=door.rect(-2.388,-1.67,2.388,1.67);
  k.block(box,.117,y+3.708,0x313844);
  edges(box,(a,b)=>wall(a,b,.117,y+3.708));
  for(const upper of [false,true]){
    const sign=upper?1:-1,h=upper?y:.15;
    const p=(x,u=0)=>door(x*sign,(1.702+u)*sign);
    const band=(l,r,v,H,tone,u,b=paint)=>k.face(b,p(l,u),p(r,u),h+v,H,tone);
    band(-2.364,2.364,0,3.721,blue,0);
    for(const t of [-1,1]){
      band(t*.006,t*.952,.025,2.456,0x64768a,.042);
      band(t*.093,t*.627,.087,2.387,0x7c8a98,.05);
      band(t*.968,t*1.011,0,2.53,0xffce65,.055,lamp);
      band(t*1.031,t*1.186,0,2.553,0x28354a,.06);
      band(t*1.282,t*1.422,.96,.298,0x9099a1,.059);
      band(t*1.326,t*1.392,1.125,.078,0xffd459,.062,lamp);
      k.sign(p(t*1.832-.336,.074),p(t*1.832+.336,.074),1.623+h,.233,sportStart+(upper?7:5));
    }
    band(-1.186,1.186,2.501,.037,0xffe7b3,.071,lamp);
    k.sign(p(-1.597,.088),p(1.597,.088),h+2.817,.467,sportStart+(upper?6:4));
    k.beam(p(-2.41,.53),p(2.41,.53),h+3.528,1.3,.179,white);
    k.tube(p(-2.312,.893),p(2.312,.893),h+3.502,h+3.502,.037,0xffe0af,lamp,5);
    for(const t of [-1,1]){
      const s=3.193*t;
      k.beam(p(s-.223),p(s+.226),h+.014,.21,.72,steel);
    }
    if(!upper){
      k.floor(door.rect(-4.114,-6.025,4.114,-1.632),h,0xbbb6ae);
      k.sign(p(-1.98,.118),p(1.98,.118),h+4.613,.846,sportStart+2);
      for(let j=0;j<9;j++)band(-2.389,2.388,6.021+2.01*j,.065,steel,.034);
      for(const t of [-1,1])band(2.201*t,2.262*t,3.684,21.714,0xaebacc,.057);
    }
  }
}

export function playground(ctx){
  garden(ctx);courtLift(ctx);loungeDeck(ctx);riverSlide(ctx);playersLounge(ctx);roofGarden(ctx);
  const install=[courtFloors(ctx),courtFrames(ctx),courtHall(ctx)];
  return model=>{for(const f of install)f(model);};
}
