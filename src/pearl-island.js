import {linear} from './city-geometry.js';
import {frame,circle,pt} from './pujiang-detail.js';
import {islandCenter as origin,polar} from './pearl-site.js';

const green=0x365523,torch=0xffd681;
const point=(a,r)=>polar(origin,a,r);
// Approach bearings in the local east/south frame. The five doorways face
// the inbound streets, not the centre of the displaced pedestrian ring.
const angles=[-2.53,-.91,.38,1.52,2.61];
const petalColours=[0x99495b,0xaa594c,0xa45c63,0x924453,0xae655c];

function peony(k,floral,a,tint){
  const F=frame(point(a,6.14),point(a,7.14));
  // Outward-facing peonies with overlapping, turned-back margins.
  function pos(t,r,h,depth){
    const along=depth+.57*Math.sin(t)*r;
    return pt(F(along,Math.cos(t)*r),h+Math.sin(t)*r*.84);
  }
  const colors=[tint,0xb26565,0x98564d,0xc1786a,0x923d4d].map(linear);
  for(let tier=0;tier<4;tier++){
    const n=9-tier,span=1.45*Math.PI/n;
    const radius=3.12-tier*.64;
    for(let i=0;i<n;i++){
      const mid=2*Math.PI*i/n+tier*.45;
      function edge(j,f){
        const x=j/6-1;
        const t=mid+x*span*(.54+f*.46);
        const r=radius*(.23+.77*f)*(1-.26*x*x+.033*Math.cos(14*x+i));
        return pos(t,r,3.6,.68+tier*.34+.59*f*f-.32*x*x+.1*Math.cos(i+j));
      }
      for(let j=0;j<12;j++){
        for(let m=0;m<3;m++)k.foliage.quad(edge(j,m/3),edge(j+1,m/3),edge(j+1,(m+1)/3),edge(j,(m+1)/3),colors[(i+tier)%5]);
        const [x,y,z]=edge(j,1);
        floral.leaf([x,z],y,.137,.113,0xc08270);
      }
    }
  }
  for(let i=0;i<24;i++){
    const [x,y,z]=pos(i*2.4,.116*Math.sqrt(i),3.6,2.23);
    floral.bloom([x,z],y,.138,i%2?0xf5bb85:0xffdc91);
  }
}

function topiary(k,floral,a,index){
  const f=frame(origin,point(a,1));
  const {tube,block,face,lights,beam}=k;
  // The central shikumen composition has five doors below a common crown.
  const shade=0x536a2d;
  for(const side of [-1,1]){
    beam(f(4.31,side*1.93),f(5.42,side*1.93),.26,1.22,6.6,green);
    beam(f(4.05,side*1.93),f(5.66,side*1.93),6.68,1.49,.25,0x94725a);
  }
  face(k.foliage,f(4.32,-1.9),f(4.32,1.9),.28,6.73,0x263d26);
  for(let j=0;j<20;j++){
    const t=j*Math.PI/20,T=(j+1)*Math.PI/20;
    const from=f(4.69,2.06*Math.cos(t)),to=f(4.69,2.06*Math.cos(T));
    const h=u=>6.6+1.69*Math.sin(u);
    tube(from,to,h(t),h(T),.56,shade,k.foliage,7);
    tube(f(5.22,2.06*Math.cos(t)),f(5.22,2.06*Math.cos(T)),h(t),h(T),.032,torch,lights,4);
    floral.leaf(from,h(t)+.23,.44,.36,j%2?0x586f37:0x476126);
  }
  for(let j=0;j<45;j++){
    const p=f(4.35+floral.rand()*3,floral.rand()*5-2.5);
    floral.leaf(p,1+floral.rand()*3,.86,1.16,j%2?0x344e26:0x486a31);
  }
  peony(k,floral,a,petalColours[index]);
  // Twin interlaced green arches on the perimeter and the white ribs
  // crossing the planting belt. These are sculptures, not footpaths.
  for(let i=-2;i<=2;i++)for(let j=0;j<12;j++){
    const edge=m=>f(8.2+m*.54,i*.38);
    const high=m=>.53+1.45*Math.sin(m*Math.PI/12);
    tube(edge(j),edge(j+1),high(j),high(j+1),.087,0xefe9db,k.solid,5);
    if(Math.abs(i)===2)tube(edge(j),edge(j+1),high(j)+.088,high(j+1)+.088,.029,torch,lights,4);
  }
  for(const side of [-1,1]){
    const at=t=>f(15.16+side*(.48-1.24*Math.cos(t)),2.45*Math.cos(t)+.42*side);
    const h=t=>.4+2.97*Math.sin(t);
    for(let j=0;j<21;j++){
      const t=j*Math.PI/21,T=(j+1)*Math.PI/21;
      tube(at(t),at(T),h(t),h(T),.394,0x4d7337,k.foliage,6);
      floral.leaf(at(t),h(t),.47,.47,j%2?0x567931:0x426e33);
    }
  }
  for(const side of [-1,1]){
    const p=f(17,3.1*side);
    block(circle(p,.59,9),.38,.34,green,k.foliage);
    for(let j=0;j<4;j++)floral.leaf(p,.76+j*.36,.69-j*.136,.53,0x79a837);
  }
}

function paisley(k,floral,theta){
  const f=frame(origin,point(theta,1));
  const palette=[0xcd5233,0xe6a436,0xb72c4c,0xfac254,0xcc4971,0xb7413c];
  for(const side of [-1,1]){
    const p=[];
    for(let j=0;j<=32;j++){
      const t=j/32,a=1.58*Math.PI*t+1.1;
      const r=6.35-4.6*t;
      p.push(f(15.5+Math.sin(a)*r,side*(4.12+Math.cos(a)*r)));
    }
    k.ribbon(p,2.05,.34,side>0?0x76512a:0x73293a,k.foliage);
    for(let j=0;j<p.length-1;j++){
      const at=frame(p[j],p[j+1]);
      for(let m=0;m<5;m++){
        const q=at(.51*at.lengthM,(m-2)*.39);
        const col=palette[(m+(side>0?1:0))%6];
        floral.leaf(q,.37,.38,.26,col,.47);
        floral.bloom(q,.61,.144,m===0?0xf7db9d:col);
      }
      k.tube(at(0,-1),at(at.lengthM,-1),.46,.46,.029,0xffae61,k.lights,4);
    }
  }
}
export function pearlIsland(k,floral){
  const edge=circle(origin,24.91,144);
  k.block(edge,-.32,.57,0xadaca3);
  k.floor(circle(origin,24.6,144),.27,0x5b7834,k.foliage);
  k.block(circle(origin,5.04,10),.26,6.95,0x45672a,k.foliage);
  k.block(circle(origin,4.84,10),7.21,.22,0x774836,k.foliage);
  angles.forEach((a,i)=>{
    topiary(k,floral,a,i);
    const b=angles[(i+1)%5]+(i===4?Math.PI*2:0);
    paisley(k,floral,(a+b)/2);
  });
  for(let i=0;i<144;i++){
    const a=i*Math.PI/72,b=(i+1)*Math.PI/72;
    k.beam(point(a,24.78),point(b,24.78),.215,.34,.083,i%2?0xf1f1e9:0x7c7f76);
    k.tube(point(a,24.1),point(b,24.1),.294,.294,.038,0xffc777,k.lights,4);
    for(const r of [8.9,9.52]){
      const p=point(a,r+.11*Math.cos(75*a));
      floral.leaf(p,.56,.53,.42,i%2?0x896125:0x998431);
      floral.bloom(p,.94,.154,i%2?0xffbe5a:0xff6946);
    }
  }
}
