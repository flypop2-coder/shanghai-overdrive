import {centralMedian,frontageIsland,forkFootprint} from './century-fork.js';
import {edges,mix,frame,len} from './pujiang-detail.js';

// Jointed stone coping, a narrow gutter band, and small grates below the
// verge. The rhythm is illustrative. No simulated drain is a collision mesh.
export function vergeEdge(k,a,b,inner,phase,drains=true){
  const f=frame(a,b);
  if(f.lengthM<.04)return;
  const steps=Math.max(1,Math.round(f.lengthM/1.18)),ds=f.lengthM/steps;
  const base=0x777771;
  k.beam(a,b,-.128,.221,.304,base);
  const lip=(s,u)=>f(s,u*inner);
  for(let i=0;i<steps;i++){
    const start=i*ds+.011,end=(i+1)*ds-.011;
    if(end<=start)continue;
    const stone=[0xafa99e,0xb4b2a8,0xaca99f,0xb8b7ad,0xa9a79d][(phase+i*3)%5];
    k.beam(lip(start,0),lip(end,0),.161,.236,.118,stone);
    k.beam(lip(start,-.105),lip(end,-.105),.268,.025,.017,0xc8c6ba);
  }
  if(!drains)return;
  k.ribbon([lip(0,-.205),lip(f.lengthM,-.205)],.19,.094,0x777365,k.solid);
  if(f.lengthM<8||phase%3!==1)return;
  const s=.63*f.lengthM;
  k.beam(lip(s-.4,-.306),lip(s+.4,-.306),.092,.373,.015,0x494d4d);
  for(let j=0;j<10;j++){
    const p=s-.343+.076*j;
    k.beam(lip(p,-.454),lip(p,-.158),.107,.036,.008,0x70736f);
  }
}

function median(k,plants,turf,rows,wide){
  const {rand,leaf,bloom}=plants;
  const ring=forkFootprint(rows);
  const top=wide?.223:.218;
  k.floor(ring,top,wide?0x748f45:0x758a3e,turf);
  edges(ring,(a,b,i)=>vergeEdge(k,a,b,1,i));
  // Keep the broad green centre open. A clipped low mixed border with
  // gaps alternates between the two edges near the ventilation structure.
  for(let j=1;j<rows.length;j++){
    const a=rows[j-1],b=rows[j];
    const locate=(t,u)=>mix([a[0],a[1]+(a[2]-a[1])*u],[b[0],b[1]+(b[2]-b[1])*u],t);
    const span=len(locate(0,.5),locate(1,.5));
    const w=Math.min(a[2]-a[1],b[2]-b[1]);
    if(w<1.2)continue;
    const du=Math.min(.5,.73/w);
    const sides=wide&&w>4.6?[du,1.-du]:[.5];
    for(const d of sides){
      const at=t=>locate(t,d);
      const margin=wide&&w>4.6?.54:.395;
      k.ribbon([at(0),at(1)],margin*1.93,top+.015,0x42652e,k.foliage);
      for(let s=.58;s<span-.09;s+=.82+rand()*.17){
        const p=at(s/span);
        const variegated=(j+(d>.5?1:0))%5<2;
        const h=.22+rand()*.107;
        leaf(p,top+.144,margin+rand()*.142,h,variegated?0x68813e:0x375d28);
        if(!wide||rand()>.43||w<3.1)continue;
        const col=j%4===0?0xf5dbb3:j%3?0xd88670:0xd7b841;
        for(let m=0;m<3;m++)bloom([p[0]+.32*(rand()-.5),p[1]+.44*(rand()-.5)],
          top+.12+h,.116+rand()*.061,col);
      }
    }
  }
}

// Low concentric planting at the nose. The SHYX images show changes of
// flower pattern between seasons, so colours and infill stay approximate.
function roundel(k,plants,center,r){
  const {rand,leaf,bloom}=plants;
  const count=Math.ceil(r*5.9);
  for(let j=0;j<count;j++){
    const a=j/count*2*Math.PI,co=Math.cos(a),si=Math.sin(a);
    for(let i=0;i<2;i++){
      const reach=r*(i===0?.79:.49+.065*Math.sin(5*a));
      const pos=[center[0]+co*reach,center[1]+si*reach];
      const h=.239+.065*rand();
      leaf(pos,.315,.62,h,i?0x425c39:0x607e34);
      for(let s=0;s<3;s++){
        const col=i?0xca687f:0xf0d5b5;
        bloom([pos[0]+(.5-rand())*.63,pos[1]+(.5-rand())*.63],.304+h,.142+.09*rand(),col);
      }
    }
  }
  leaf(center,.54,r*.257,.585,0x33582d);
}
export function avenueBorders(k,plants,turf){
  median(k,plants,turf,centralMedian,true);
  median(k,plants,turf,frontageIsland,false);
  roundel(k,plants,[546.25,-1364.18],2.37);
  roundel(k,plants,[558.44,-1362.56],3.76);
  roundel(k,plants,[574.12,-1359.53],3.38);
  roundel(k,plants,[568.92,-1355.21],2.07);
}
