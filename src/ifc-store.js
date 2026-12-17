import {Batch} from './city-geometry.js';
import {circle,edges,frame} from './pujiang-detail.js';
import {shopY as floor,courtY,plazaCenter} from './ifc-site.js';

// The street stair is oblique to the store. Keep the four interior columns
// and display rows aligned with the rectangular lower-level floor plan.
export function salesFloor(k){
  const [cx,cz]=plazaCenter;
  const at=(x,z)=>[cx+x,cz+z];
  const rect=(x,z,w,d)=>[at(x-w,z-d),at(x+w,z-d),at(x+w,z+d),at(x-w,z+d)];
  const outline=rect(0,0,12.7,13.34),top=courtY-.61;
  const wall=0x999892,pearl=0xdfdfd9,oak=0xc89257,trim=0xb8b5a8;
  const lit=new Batch();
  k.floor(outline,floor,0xd5d2c9);
  k.floor(outline,top,0xe6e1d6,k.solid,[circle(plazaCenter,3.82,96)]);
  for(let i=0;i<96;i++){
    const p=t=>at(3.82*Math.cos(t*Math.PI/48),3.82*Math.sin(t*Math.PI/48));
    k.face(k.solid,p(i),p(i+1),top,.61,trim);
    k.face(lit,p(i),p(i+1),top+.042,.075,0xffefc7);
  }
  edges(outline,(a,b)=>{
    k.face(k.solid,a,b,floor,top-floor,wall);k.face(k.walls,a,b,floor,top-floor,wall);
    k.beam(a,b,floor,.1,.18,0x565650);
    k.beam(a,b,top-.18,.17,.167,0x716e69);
    const f=frame(a,b);
    for(let i=1;i<13;i++)k.beam(f(i*2-.009),f(i*2+.009),floor,.031,3.99,0x807d78);
    for(let i=0;i<4;i++){
      const left=1.63+i*6;
      const j=(s,d)=>f(left+s,d);
      k.beam(j(0,.38),j(4.25,.38),floor+.06,.65,.71,0xbfbcb4);
      for(const h of [.81,1.47,2.13,2.79,3.45]){
        k.beam(j(0,.21),j(4.25,.21),floor+h,.39,.048,0xccc9c1);
        k.face(lit,j(0,.365),j(4.25,.365),floor+h-.047,.04,0xffedcc);
        if(h<3.1)for(let s=0;s<12;s++){
          const u=.2+.333*s;
          k.beam(j(u,.18),j(u+.212,.18),floor+h+.049,.218,.38, [0xddd9d2,0xeceae4,0x4f5d64,0xaca596][(s+i)%4]);
        }
      }
    }
  });
  // Parallel recessed luminaires stop short of the circular skylight.
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
    const x=i*2.23,z=j*2.38;
    if(Math.hypot(Math.max(0,Math.abs(x)-.66),Math.max(0,Math.abs(z)-1.15))<3.88)continue;
    k.floor(rect(x,z,.665,1.16),top-.017,0x868882,k.solid);
    k.floor(rect(x,z,.64,1.13),top-.033,0xfff6eb,lit);
  }
  function barrier(points,h){
    edges(points,(a,b)=>k.face(k.walls,a,b,floor,h,wall));
  }
  for(const x of [-5.1,5.1])for(const z of [-5.2,5.2]){
    const p=at(x,z);
    k.tube(p,p,floor,top,.426,0xbbbdbb,k.solid,32);
    k.tube(p,p,floor,floor+.085,.455,0x6c6760);
    barrier(circle(p,.43,16),4.4);
  }
  const colors=[0x597da1,0xc78d6a,0xb6bf71,0x8495c6];
  let index=0;
  for(const u of [-8.2,-2.8,2.8,8.2])for(const z of [-10.5,-7.65,-2.5,1.34,5.3,8.9]){
    if(Math.abs(u)<5&&z>-6&&z<6)continue;
    const table=rect(u,z,1.94,.69);
    barrier(table,1.01);
    k.box(at(u,z),floor+.775,3.88,1.38,.094,oak);
    for(const side of [-1,1]){
      k.box(at(u+side*1.822,z),floor,.083,1.38,.79,oak);
      for(const off of [-1.32,-.44,.44,1.32]){
        const x=u+off,Z=z+side*.374,base=floor+.87;
        k.box(at(x,Z),base,.42,.291,.024,trim);
        const a=at(x-.196,Z-side*.125),b=at(x+.196,Z-side*.125);
        k.beam(a,b,base+.027,.024,.26,0x26282a);
        const panel=[a,b].map(([x,z])=>[x,z+side*.014]);
        k.face(lit,...panel,base+.04,.226,colors[index++%4]);
      }
    }
  }
  return lit;
}
