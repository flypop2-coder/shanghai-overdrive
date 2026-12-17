import { Batch, meshInto, linear, flat } from './city-geometry.js';
import { walkSurface } from './walk-surfaces.js';
import { laneWhite } from './road-paint.js';
import forecourts from './wukang-forecourts.json' with {type:'json'};

// Source Point plaza at Tianping Rd. Street plan and beds follow the curb
// survey and street views. The rope runs, canopies and sign lettering are
// approximations. https://www.xuhui.gov.cn/zfjg_jdz_tpjd_bmdt/20260129/568903.html
const pi=Math.PI, tau=pi*2;
const basins=[[-5986.3,2280.5,3.24,13.9,13.7],[-5975.5,2282.6,2.12,12.6,11.1]];
const lamps=[
  [-5972.5,2272.9,.12,-1],[-5978.4,2242.6,.77,.61],
  [-5946.1,2242.5,-.79,-.61],[-5947.9,2261,-.86,.48],[-5995.9,2276.2,-.57,-.82],
  [-5982.6,2205,.94,-.31],[-5927.2,2229.2,-.61,-.79],
  [-5983.3,2270.6,-.57,-.82],[-5953.42,2222.48,-.75,.65]
];

// Register the physical lamp heads once per scene, not whenever a tile
// comes back. The shared illumination field handles off-camera spill.
export function registerPlaza(lighting,walls) {
  for(const [x,z,ux,uz] of lamps)
    lighting.add(null,x+2.45*ux,7.54,z+2.45*uz,0xffe3bd,242,false,
      {surfaceY:.08,height:7.46,ux,uz,width:13,tier:1});
  for(const [x,z] of basins){
    const rim=Array.from({length:12},(_,i)=>[x+.345*Math.cos(tau*i/12),z+.345*Math.sin(tau*i/12)]);
    walls.add(rim,.16,4);
  }
}
export const plazaTrees=[
  // Offset crowns above the modelled trunks. A second component fills the
  // longer bough that shades the path without adding a second trunk.
  ...basins.flatMap(([x,z,r,h,w])=>[
    [x,z,h,w,{limb:true}],[x-2.7,z+.38,h*.865,w*.73,{limb:true}],
  ]),
  [-6003.85,2283.75,10.7,7.9],[-6013.7,2292.4,11.7,8.4],
  [-5972.4,2298.1,9.8,6.7],[-5958.1,2288,10.7,7.5],
  [-5942.9,2241.8,11.8,7.4],[-5933.4,2234.7,12.3,8.5],
  [-5924.8,2228.8,12.5,9.5],[-5913.9,2223.2,12,8.5],
  [-5944.2,2267.4,10.4,6.4],[-5937,2281.2,12.5,9.4],
  [-5964.6,2203.2,11.4,8.3],[-5967.4,2196,13.6,10.1],[-5960.45,2197.2,12.1,9.5],
  [-5955.2,2190,12.8,9.6],[-5963.8,2188.6,13,10.3],
  [-5997.3,2256.25,10.7,6.8],[-6015.4,2273.9,10.6,8.4],[-6024,2279,11.3,7.2],
  [-5983.9,2200.2,10.3,7.2],[-5986.8,2191.2,11.8,7.9]
];
const stone=linear(0x777777),trim=linear(0x999993),graphite=linear(0x292d2d);
const edgeYellow=linear(0xe2ae40),edgeShade=linear(0xb17b2c);
const turf=[0x394a2b,0x3b4c2b,0x3b502e,0x40542e,0x405530].map(linear);
const soil=linear(0x392f22), brass=linear(0xba9760), wood=linear(0x594330), cord=linear(0x907451);
const canopyTones=[0x28391d,0x3b532c,0x4a5e31].map(linear);
function post(mesh,a,b,r,R,color,n=8){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
  const m=Math.hypot(x,z),len=Math.hypot(m,y);
  const u=m?-z/m:1,v=m?x/m:0;
  function point(p,i,r){
    const c=Math.cos(i*tau/n)*r,s=Math.sin(i*tau/n)*r/len;
    return [p[0]+u*c+v*y*s,p[1]+(u*z-v*x)*s,p[2]+v*c-u*y*s];
  }
  for(let i=0;i<n;i++)mesh.quad(point(a,i,r),point(a,i+1,r),point(b,i+1,R),point(b,i,R),color);
}
function planting(ground,objects,[x,z,r],phase) {
  const at=(a,h,d=r)=>[x+Math.cos(a)*d,h,z+Math.sin(a)*d];
  const n=44, base=.159;
  for(let i=0;i<n;i++){
    const a=i*tau/n,b=(i+1)*tau/n;
    ground.quad(at(a,base),at(b,base),at(b,.318),at(a,.318),stone);
    ground.quad(at(a,.318),at(b,.318),at(b,.322,r-.14),at(a,.322,r-.14),trim);
    ground.quad(at(a,.322,r-.14),at(b,.322,r-.14),at(b,.34,r-.18),at(a,.34,r-.18),turf[0]);
    for(let k=0;k<6;k++){
      const p=(a,k)=>at(a,.34+.11*Math.sin(k*pi/7),r-.18-(r-.95)*k/6);
      ground.quad(p(a,k),p(b,k),p(b,k+1),p(a,k+1),turf[(i*i+phase+k)%5]);
    }
    ground.tri([x,.34,z],at(a,.388,.77),at(b,.388,.77),soil);
  }
  // Two low rope loops with catenary sag; leave a broad, clear walk on
  // the shop side, and a sight line between the trees towards the mansion.
  const m=Math.round(tau*r/1.44);
  for(let i=0;i<m;i++){
    const a=i*tau/m;
    post(objects,at(a,.28,r-.1),at(a,.91,r-.1),.038,.032,wood);
    for(const h of [.59,.843,.903])post(objects,at(a,h,r-.1),at(a,h+.034,r-.1),.043,.042,brass);
    for(const h of [.61,.858]){
      const q=f=>at(a+f*tau/m,h-.31*f*(1-f),r-.1);
      for(let k=0;k<5;k++)post(objects,q(k/5),q((k+1)/5),.008,.008,cord,4);
    }
  }
  // Buttress roots and forked limbs around the scan's narrow central trunk.
  const bark=linear(0x554b3f),dark=linear(0x413933);
  const fork=at(.1,3.87,.19);
  for(let i=0;i<10;i++){
    const a=i*tau/10;
    post(objects,at(a,.39,.58),at(a,1.07,.255),.093,.092,i%2?bark:dark,5);
  }
  // Fluted, subtly twisting trunk. The colour variation follows the growth
  // axis rather than a sliced photographic billboard.
  function trunk(k,j) {
    const a=k*tau/56+.055*Math.sin(j*.64+k*.46);
    const r=.273+.118*(1-j/10)**3+.013*Math.sin(k*1.71+j*.2)+.014*(k%2);
    return [x+.19*j/10+.054*Math.sin(.64*j)+Math.cos(a)*r,.33+.354*j,
      z+.036*Math.sin(j*.82)+Math.sin(a)*r];
  }
  for(let i=0;i<56;i++)for(let j=0;j<10;j++)
    objects.quad(trunk(i,j),trunk((i+1)%56,j),trunk((i+1)%56,j+1),trunk(i,j+1),i%2?bark:dark);
  function bough(A,B,r,R,tilt) {
    let p=A;
    for(let j=1;j<=6;j++){
      const t=j/6,v=Math.sin(t*pi);
      const q=B.map((x,k)=>A[k]*(1-t)+x*t+v*(k===1?-.21:k===0?.23*tilt:.12));
      post(objects,p,q,r+(R-r)*(t-1/6),r+(R-r)*t,j%3?bark:dark,8);
      p=q;
    }
  }
  for(let i=0;i<5;i++){
    const a=i*tau/5+phase;
    const l=at(a,4.93+.45*i,1.25),k=at(a-.36,6.37+.5*i,2.94);
    bough(fork,l,.20,.154,i%2?1:-1);
    bough(l,k,.156,.092,i%2?-1:1);
    for(const j of [-1,1])bough(k,at(a-.33+j*.31,7.56+.48*i,4.15),.095,.035,j);
  }
}
function edge(batch,points,side,lo=.096,hi=.16){
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[X,Z]=points[i],L=Math.hypot(X-x,Z-z);
    const pos=(s,y,d=0)=>[x+((X-x)*s-(Z-z)*side*d)/L,y,z+((Z-z)*s+(X-x)*side*d)/L];
    const pieces=Math.ceil(L/1.06);
    for(let j=0;j<pieces;j++){
      const a=L*j/pieces,b=L*(j+1)/pieces-.008;
      batch.quad(pos(a,lo,-.008),pos(b,lo,-.008),pos(b,hi,-.008),pos(a,hi,-.008),edgeShade);
      batch.quad(pos(a,hi,-.008),pos(b,hi,-.008),pos(b,hi,.152),pos(a,hi,.152),edgeYellow);
    }
  }
}
function ironLamp(batch,x,z,dx,dz){
  const pt=(t,h)=>[x+t*dx,h,z+t*dz];
  post(batch,pt(0,.1),pt(0,.58),.159,.13,graphite);
  post(batch,pt(0,.56),pt(0,8.14),.097,.051,graphite,10);
  post(batch,pt(0,6.65),pt(.72,7.42),.049,.05,graphite);
  post(batch,pt(.72,7.42),pt(2.25,7.65),.05,.042,graphite);
  post(batch,pt(2.15,7.659),pt(2.76,7.657),.146,.114,graphite);
  post(batch,pt(2.21,7.56),pt(2.73,7.556),.087,.078,trim);
  for(const h of [.49,.68,6.6,7.9])post(batch,pt(0,h),pt(0,h+.092),.115,.115,graphite,10);
}

function hedge(mesh,points,h) {
  for(let i=1;i<points.length;i++) {
    const [x,z]=points[i-1],[X,Z]=points[i],n=Math.ceil(Math.hypot(X-x,Z-z)/.45);
    const pt=(j,y,w)=>[x+((X-x)*j-(Z-z)*w)/n,y,z+((Z-z)*j+(X-x)*w)/n];
    for(let k=0;k<n;k++){
      const y=h+Math.sin(k*1.76)*.031;
      for(const w of [1,-1]){
        mesh.quad(pt(k,.08,w),pt(k+1,.08,w),pt(k+1,.42,w),pt(k,.42,w),stone);
        mesh.quad(pt(k,.42,w),pt(k+1,.42,w),pt(k+1,y,w),pt(k,y,w),canopyTones[k%2]);
      }
      mesh.quad(pt(k,y,1),pt(k+1,y,1),pt(k+1,y,-1),pt(k,y,-1),canopyTones[2]);
    }
  }
}

// Keep the five road arms, opposite crossings and curb ramps intact.
export function wukangSquare(group,mats,paths,kerbs,paint,surface){
  for(const rings of forecourts)surface(paths,rings.map(r=>r.map(([x,z])=>[x,.156,z])),[.63,.68,.745]);
  const beds=new Batch(),items=new Batch();
  basins.forEach((row,i)=>planting(beds,items,row,i));
  hedge(items,[[-5968.5,2194],[-5964.5,2205],[-5961.1,2205.6],[-5952.1,2187.8]],1.13);
  hedge(items,[[-5910,2220.2],[-5895.3,2209.5],[-5880,2198.3]],1.51);
  for(const [x,z,dx,dz] of lamps)ironLamp(items,x,z,dx,dz);
  for(const [line,side] of [
    [[[-6006.8,2282.1],[-5985.3,2266.5]],1],
    [[[-5981.8,2267.45],[-5980.3,2268.29],[-5976.11,2269.44],[-5972.7,2271.4],[-5971.3,2272.2],[-5970.5,2272.3]],1],
    [[[-5969.3,2276.2],[-5969.3,2282.6],[-5970.8,2304]],1],
    [[[-6000.8,2260.5],[-5994.7,2256.03]],-1],
    [[[-5991,2253.32],[-5979.1,2244.6],[-5978.5,2243.8],[-5977,2239.9]],-1],
    [[[-5975.7,2233.7],[-5975.4,2231.2],[-5975.4,2225.5],[-5977.3,2218.1]],-1],
    [[[-5953.5,2225.1],[-5954.2,2223.9],[-5954.4,2223.2],[-5954.4,2222.4],[-5953.6,2220],[-5950.2,2213.1]],1],
    [[[-5949.8,2227.5],[-5947.2,2227.9],[-5946.1,2227.7],[-5944.9,2227.1],[-5925.1,2212.4]],-1],
    [[[-5944.6,2237],[-5941.8,2236.4],[-5939.3,2235.3],[-5934.2,2232.4],[-5918.6,2221.6]],1],
    [[[-5950.5,2253.5],[-5950.6,2258.4],[-5949.4,2262.1],[-5940.9,2278]],-1]
  ])edge(kerbs,line,side);
  // The southwest zebra is registered once on the Wukang junction.
  const a=[-5994.89,.101,2256.24],b=[-5990.86,.101,2261.79];
  paint.quad(a,b,[b[0]+.29,b[1],b[2]-.21],[a[0]+.29,a[1],a[2]-.21],linear(laneWhite));
  const top=meshInto(group,beds,mats.roadDetail);
  top.name='源点广场 · 圆形树池';top.receiveShadow=true;
  walkSurface(top,'grass');
  const details=meshInto(group,items,mats.roadDetail);
  details.name='天平路 · 木桩绳栏、行道树与挑臂路灯';
  details.castShadow=details.receiveShadow=true;
}

