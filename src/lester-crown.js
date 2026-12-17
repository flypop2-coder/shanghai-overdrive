import {linear} from './city-geometry.js';
import {circle,frame,edges,pt} from './pujiang-detail.js';
import {lester as at} from './lester-site.js';
import {pointed} from './lester-arcade.js';

const ivory=0xe4d6bb,sand=0xd6c5a8,shade=0x968773;
const count=16,angle=Math.PI*2/count,tambour=22.21;
const cx=6.35;
const polar=(a,r)=>at(Math.sin(a)*r,cx+Math.cos(a)*r);
const drum=(d=0)=>Array.from({length:8},(_,i)=>polar((i-.5)*Math.PI/4,(5.81+d)/Math.cos(Math.PI/8)));

function lantern(ctx){
  const {k,ls}=ctx,ring=drum();
  k.block(ring,5.132,tambour-5.132,sand,ls.stone);
  k.block(drum(.082),21.817,.166,ivory,ls.stone);
  for(const [i,p]of ring.entries()){
    const f=frame(p,ring[(i+1)%8]),L=f.lengthM;
    // Use an outward normal on all eight faces of the octagon.
    const face=(s,d=0)=>f(L/2+s,d);
    const hall=i===0||i===1||i===7;
    for(let j=hall?0:3;j<=3;j++){
      const y=5.591+j*4.239,h=j===3?3.06:2.272;
      for(let l=-1;l<=1;l++){
        const x=l*.947;
        ls.window(face(x-.424,.066),face(x+.424,.066),y,h,2,j===3?6:5);
        if(j<3){
          k.beam(face(x-.482,.079),face(x+.482,.079),y-.073,.274,.092,shade);
          k.beam(face(x-.04,.059),face(x+.04,.059),y+h+.217,.105,1.4,ivory);
          k.beam(face(x-.19,.059),face(x+.19,.059),y+h+.217,.106,.064,ivory);
        }
      }
      if(j===3){
        pointed(ctx,(x,d)=>face(x,d+.19),1.386,y,y+1.536,y+2.946,y+3.294,.18,.123,6);
        // Paired tracery fits inside the pointed head.
        for(const t of [-1,1]){
          k.beam(face(t*.45,.099),face(t*.5,.099),y,.13,2.51,ivory);
          k.tube(face(t*.477,.157),face(0,.157),y+2.084,y+2.849,.042,ivory,ls.stone,5);
          k.tube(face(t*.48,.157),face(t*.922,.157),y+1.816,y+2.346,.036,ivory,ls.stone,5);
        }
      }
    }
    for(const s of [-1,1]){
      const a=s*1.48;
      k.beam(face(a-.074,.069),face(a+.074,.069),hall?5.24:17.682,.185,hall?16.361:3.9,ivory);
    }
    for(let j=0;j<6;j++){
      const a=(j-2.5)*.793;
      k.beam(face(a-.181,.011),face(a+.181,.011),22.009,.389,.636,ivory);
    }
    k.tube(p,p,hall?5.15:17.691,23.364,.224,ivory,ls.stone,8);
    k.tube(p,p,22.383,22.48,.259,shade,ls.stone,8);
    k.tube(p,p,22.447,23.493,.198,ivory,ls.stone,8);
  }
}

// Sixteen recessed lancets continue into the ribs of the cupola. Build
// the profile in rings so the upper silhouette survives a flyover.
function cupola(ctx){
  const {k,ls}=ctx,stone=ls.stone;
  const sections=[[4.708,22.18],[4.676,24.656],[4.59,25.772],[4.413,26.53],
    [3.972,27.32],[3.28,27.97],[2.43,28.366],[1.681,28.495]];
  const apex=at(0,cx);
  const arc=(i,a,d=0)=>pt(polar(a,sections[i][0]+d),sections[i][1]);
  k.floor(circle(apex,4.68,32),22.32,0x746f67,stone);
  for(let i=0;i<count;i++){
    const a=angle*i;
    const atSlot=(s,d)=>polar(a+s/4.812,4.918+d);
    // The dark backing is visible through the head of each lancet.
    ls.window(atSlot(-.531,-.079),atSlot(.531,-.079),22.561,2.934);
    pointed(ctx,atSlot,.52,22.563,24.766,25.427,25.8,.177,.061,5);
    for(const t of [-1,1]){
      const l=polar(a+t*angle*.5,4.822),r=atSlot(t*.494,-.004);
      k.face(stone,l,r,22.18,3.631,sand);
      k.face(stone,atSlot(0,-.031),atSlot(t*.54,-.031),22.18,.42,sand);
      const b=a+t*angle/2;
      for(let n=2;n<sections.length;n++){
        stone.quad(arc(n-1,a),arc(n-1,b),arc(n,b),arc(n,a),linear(i%2?0xd7bf99:0xd0b796));
      }
    }
    const b=a+angle/2;
    for(let n=1;n<sections.length;n++){
      const [r,h]=sections[n-1],[R,H]=sections[n];
      k.tube(polar(b,r+.16),polar(b,R+.16),h,H,.147,ivory,stone,6);
    }
    k.tube(polar(a,4.817),polar(a,4.817),22.581,25.15,.034,0x514f44,stone,4);
    k.tube(polar(b,1.647),polar(b,1.647),28.397,28.837,.049,0x897f70,k.solid,5);
  }
  const rim=circle(apex,1.63,32);
  k.block(rim,28.409,.263,0x575553);
  edges(rim,(a,b)=>k.tube(a,b,28.809,28.809,.04,0x857966,k.solid,4));
  for(let i=-4;i<=4;i++){
    const u=i*.324,v=Math.sqrt(1.603**2-u*u);
    k.beam(at(u,cx-v),at(u,cx+v),28.665,.062,.054,shade);
  }
  k.tube(apex,apex,28.66,30.14,.022,0x635e55);
}
export function lesterTower(ctx){
  lantern(ctx);cupola(ctx);
}
