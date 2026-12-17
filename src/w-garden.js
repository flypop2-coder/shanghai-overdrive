import {hotelGardens,hotelPlanters,hotel as f} from './w-drive.js';
import {edges,len,mix,circle,frame} from './pujiang-detail.js';

const silver=0xb6b5a9,bronze=0x61574d,amber=0xffcf7a;
export const hotelTrees=[[18.2,4.63,6.88,4.819],[25.14,8.44,7.43,4.773],[21.26,13.74,5.34,4.19],
  [17.2,29.83,6.89,4.74],[16.22,35.704,5.713,4.683],[15.38,61.729,6.66,4.45],
  [16.21,67.76,6.206,4.3],[15.129,79.1,6.18,4.269],[15.68,86.11,6.309,4.4],
  [16.207,92.821,6.641,4.578],[17.207,126.439,5.8,4.339],[16.875,136.919,7.92,5.803],
  [26.434,125.395,6.361,4.711],[29.838,141.746,7.765,5.989],[35.16,145.91,6.448,4.38]]
  .map(([x,z,h,d])=>[...f(x,z),h,d]);

function darkPlanter({k,plants,walls},ring,i){
  const [a,b,c,d]=ring;
  const h=.537,length=len(a,d),cols=[0x7a9236,0x536e2f,0x95a83d,0x49662a,0x719039];
  walls.push({ring,base:.088,height:h+.31});
  k.block(ring,.09,.071,amber,k.lights);
  k.block(ring,.158,h-.158,0x292f33);
  const centre=(v,s)=>mix(mix(a,d,s/length),mix(b,c,s/length),v);
  edges(ring,(p,q)=>{
    k.beam(p,q,h-.049,.083,.091,0x3a4143);
    k.tube(p,q,.364,.364,.009,0x535250,k.solid,4);
  });
  for(let s=.27;s<length-.321;s+=.263)
    k.beam(centre(.091,s),centre(.908,s),h,.038,.022,0x5f5951);
  const n=Math.round(length/2.97);
  for(let j=0;j<n;j++){
    const s=length*(j+.5)/n,m=length*.368/n;
    k.floor([centre(.103,s-m),centre(.893,s-m),centre(.893,s+m),centre(.103,s+m)],h+.029,0x6c6634,k.foliage);
    for(let x=-1;x<2;x++)for(let t=-1;t<2;t++){
      const p=centre(.5+.236*t,s+x*m*.605),rise=.144+.078*plants.rand();
      plants.leaf(p,h+.131,.456+plants.rand()*.125,rise,cols[(3*i+j*2+(t===0?1:0))%5]);
      if(plants.rand()<.24)plants.bloom(p,h+rise+.083,.067,0xd08760);
    }
  }
}

function raisedBed({k,plants,walls},ring,i){
  const h=.746;
  walls.push({ring,base:.149,height:h+.655});
  k.block(ring,.151,.596,0xb3b1ad);
  k.floor(ring,h+.004,0x435832,k.foliage);
  edges(ring,(a,b,j)=>{
    const span=len(a,b),n=Math.ceil(span/.667);
    k.beam(a,b,h-.095,.16,.116,silver);
    if(i===0)k.tube(a,b,.231,.231,.021,amber,k.lights,5);
    for(let q=0;q<n;q++){
      const u=(q+.5)/n;
      const pos=mix(a,b,u),p=frame(a,b)(span*u,.227);
      plants.leaf(p,h+.218,.434,.296+.053*plants.rand(),j%4?0x7c9235:0x5c7732);
      if(plants.rand()<.21)plants.bloom(p,h+.456,.069,0xf6b854);
      if(q%3===1)k.tube(pos,pos,.183,h-.1,.012,0x706d65,k.solid,4);
    }
  });
  const local=ring.map(p=>f.local(...p));
  const vs=local.map(q=>q[1]);
  for(let v=Math.min(...vs)+1.02;v<Math.max(...vs);v+=1.16){
    const xs=[];
    edges(local,([x,y],[X,Y])=>{if((y>v)!==(Y>v))xs.push(x+(v-y)/(Y-y)*(X-x));});
    xs.sort((a,b)=>a-b);
    for(let j=1;j<xs.length;j+=2){
      for(let x=xs[j-1]+1.09;x<xs[j]-.81;x+=1.238){
        const t=Math.sin(.253*v+.175*x),rise=.476+.15*t+.141*plants.rand();
        const color=t>.67?0x6c3833:t>0?0x455e2f:t>-.65?0x384c26:0x577635;
        plants.leaf(f(x,v),h+rise*.858,.873,rise,color);
      }
    }
  }
}
function standard({k},x,z){
  const p=f(x,z),h=3.928;
  k.tube(p,p,.748,h,.069,bronze);
  k.block(circle(p,.218,9),h-.196,.139,0x6c6e6e);
  k.block(circle(p,.491,14),h-.061,.163,0xfff6d9,k.lights);
  k.block(circle(p,.506,14),h+.1,.046,silver);
  k.floor(circle(p,.497,14),h-.063,0xffebbb,k.lights);
}

export function hotelGarden(ctx){
  hotelPlanters.forEach((ring,i)=>darkPlanter(ctx,ring,i));
  hotelGardens.forEach((ring,i)=>raisedBed(ctx,ring,i));
  for(let v=61.171;v<107;v+=9.772)standard(ctx,18.281,v);
  for(const p of [[15.086,34.75],[16.414,123.831],[25.14,123.619]])standard(ctx,...p);
  const {k}=ctx;
  // Braces on the young trees immediately behind the kerb.
  for(const [x,z]of hotelTrees){
    const center=[x,z];
    for(let j=0;j<3;j++){
      const a=j*Math.PI*2/3;
      const u=Math.cos(a),v=Math.sin(a);
      k.tube([x+.748*u,z+.748*v],[x+.121*u,z+.121*v],.751,2.098,.034,0x4b4739,k.solid,4);
    }
    k.block(circle(center,.146,8),2.011,.126,0x313d34);
  }
}
