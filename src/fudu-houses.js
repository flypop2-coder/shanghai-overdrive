import {axis} from './river-culture-sites.js';
import {bankRing} from './dongchang-layout.js';
import {dockHeights} from './fucheng-site.js';
import {pt,mix,edges,frame,len} from './pujiang-detail.js';
import {linear} from './city-geometry.js';

const lintel=0xd9d0be,slate=0x4a5052,green=0x52663e;
function roof(k,g,x,z,u,v,base,rise,hip,red){
  const ring=g.rect(x,z,u,v),wide=u-x>v-z;
  const a=wide?g(x+hip,(z+v)/2):g((x+u)/2,z+hip);
  const b=wide?g(u-hip,(z+v)/2):g((x+u)/2,v-hip);
  const ridge=wide?[a,b,b,a]:[a,a,b,b];
  const tone=red?0xad5436:slate;
  k.floor(ring,base-.036,0x78665b,k.solid);
  edges(ring,(p,q,i)=>{
    const c=ridge[i],d=ridge[(i+1)%4],high=base+rise;
    // Break up the pitched facets into horizontal courses of clay tile.
    const n=red?17:8;
    for(let j=0;j<n;j++){
      const t=j/n,s=(j+1)/n,y=base+rise*t,Y=base+rise*s;
      const tint=red?[0x914535,0xa14c35,0xa2503b,0x974831,0x9d4b34][(2*j+i)%5]:j%2?0x545854:0x505651;
      const left=pt(mix(p,c,t),y),right=pt(mix(q,d,t),y),upper=pt(mix(q,d,s),Y);
      if(c===d&&j===n-1)k.solid.tri(left,right,upper,linear(tint));
      else k.solid.quad(left,right,upper,pt(mix(p,c,s),Y),linear(tint));
    }
    k.beam(p,q,base-.17,.16,.177,lintel);
    k.tube(p,c,base,high,.106,tone);
  });
  k.tube(a,b,base+rise,base+rise,.128,tone);
}

function vineHouse({k,walls,plants}){
  const ring=bankRing(964420074),g=axis(...ring[0],23.724,23.529);
  const eaves=7.12;
  walls.push({ring,base:0,height:dockHeights[964420074]});
  k.block(ring,.03,.556,0x756954);
  edges(ring,(a,b,i)=>{
    const r=frame(a,b),w=len(a,b);
    k.face(k.brick,a,b,.566,eaves-.566,0xb2957a);
    for(const h of [3.98,6.79])k.beam(a,b,h,.223,.128,lintel);
    const n=Math.round(w/2.92);
    for(let j=0;j<n;j++){
      const x=w*(j+.5)/n;
      for(let floor=0;floor<2;floor++){
        const y=1.11+3.21*floor;
        const l=x-.683,h=x+.683;
        k.face(k.solid,r(l-.103,.046),r(h+.103,.046),y-.08,2.126,lintel);
        k.face(k.glass,r(l,.079),r(h,.079),y,1.966,0x506573);
        for(const u of [l,x,h])k.beam(r(u-.023,.107),r(u+.023,.107),y,.068,1.98,lintel);
        k.beam(r(l,.107),r(h,.107),y+1.36,.062,.075,lintel);
        k.beam(r(l-.192,.068),r(h+.192,.068),y-.128,.314,.092,lintel);
      }
      // The wing seen over the handrail is substantially covered by ivy.
      if(i===1||i===2||i===3||i===4){
        for(let z=.62;z<6.8;z+=.61){
          const p=r(w*j/n+.116*Math.sin(z*1.8+i),.176);
          plants.leaf(p,z,.452,.677,plants.rand()>.53?0x385939:green);
        }
      }
    }
  });
  roof(k,g,-.43,-11.5,25.42,.41,eaves,2.98,4.2,true);
  roof(k,g,-.33,-17.23,6.19,-6.73,eaves+.015,2.44,2.67,true);
  roof(k,g,24.12,-19.74,33.86,.45,eaves+.019,3.16,4.35,true);
  // A square chimney on the south ridge, with a smaller paired flue.
  for(const [x,z,r,h]of [[28.92,-4.78,.815,13.6],[4.17,-6.73,.47,11.16]]){
    const cap=d=>g.rect(x-d,z-d,x+d,z+d);
    k.block(cap(r),8.11,h-8.11,0x99533c);
    for(const Y of [h-.64,h-.36])k.block(cap(r+.13),Y,.17,0xbc846b);
    k.block(cap(r+.19),h-.105,.16,0x796862);
    for(const side of [-1,1]){
      const p=g(x+.47*r*side,z);
      k.tube(p,p,h,h+.57,r*.3,0x6b4b3b);
    }
  }
  for(let n=0;n<15;n++){
    const p=g(32.81,-.2-n*1.29);
    plants.leaf(p,7.01,.58,.317,0x446739);
  }
}
function serviceHouse({k,walls}){
  const ring=bankRing(964420073),f=axis(...ring[0],7.55,7.572);
  walls.push({ring,base:0,height:dockHeights[964420073]});
  k.block(ring,.071,.54,0x776e60);
  edges(ring,(a,b)=>{
    const r=frame(a,b),w=r.lengthM;
    k.face(k.stone,a,b,.61,3.03,0x989c90);
    for(let x=1.74;x<w-1;x+=2.75){
      k.face(k.glass,r(x-.9,.067),r(x+.9,.067),1.08,1.81,0x516770);
      k.beam(r(x-.02,.088),r(x+.02,.088),1.08,.07,1.81,0x475353);
    }
    k.beam(a,b,3.47,.36,.23,lintel);
  });
  roof(k,f,-.28,-11,11.09,.28,3.68,1.568,3.81,false);
  roof(k,f,8.22,-10.91,21.61,-5.46,3.7,1.24,1.66,false);
}
export function fuduHouses(ctx){vineHouse(ctx);serviceHouse(ctx);}
