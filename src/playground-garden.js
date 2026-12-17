import {edges,frame,len,mix,circle} from './pujiang-detail.js';
import {play as f,gardenLevel as y} from './playground-site.js';
import {cafeSet} from './playground-terrace.js';

const foliage=[0x39603a,0x557234,0x507042,0x73833f];
export function roofGarden(ctx){
  const {k,wall,lamp}=ctx;
  function planted(x,z,w,d,tall,h=.433){
    const ring=f.rect(x,z,x+w,z+d);
    k.block(ring,y-.034,h,0xb4a89b);
    edges(ring,(a,b)=>wall(a,b,y-.028,.894));
    const A=f(x+w*.5,z+d*.5),B=f(x+w,z+d);
    const n=Math.ceil(Math.max(w,d)/.97),r=Math.min(w,d)*.49;
    for(let j=0;j<n;j++){
      const u=(j+.5)/n;
      const p=f(x+w*(w>d?u:.5),z+d*(d>=w?u:.5));
      k.tuft(p,y+h-.051,Math.min(1.33,r+.146),.424+.309*Math.sin(n*u*6.943)**2,foliage[j%4],6);
    }
    if(tall){
      const q=mix(A,B,.124);
      const H=1.947+tall*.12;
      k.tube(A,q,y+.316,y+H,.073,0x635443,k.solid,5);
      for(let j=0;j<4;j++){
        const p=circle(q,.579,4,n)[j],a=mix(q,p,.644);
        k.tube(q,a,y+H-.412,y+H+.253,.029,0x594535,k.solid,3);
        k.tuft(p,y+H-.241+.36*Math.cos(2.328*j),.854,1.492+j*.079,foliage[(j+n)%4],7);
      }
      k.tuft(q,y+H+.508,.957,1.381,0x768947);
    }
  }
  const seat=(x,z,length,turn=false)=>{
    const a=f(x,z),b=f(x+(turn?0:length),z+(turn?length:0));
    k.bench(a,b,y+.006);const p=frame(a,b);
    for(const dir of [-1,1])wall(p(0,.185*dir),p(len(a,b),.185*dir),y-.05,.802);
  };
  // The 2026 roof photo retains a planted pocket to the north and
  // several narrow, planted islands between the hall and river parapet.
  for(let i=0;i<4;i++)planted(-34.359+i*.594,36.121+4.143*i,2.322,3.49,3+i);
  for(let i=0;i<4;i++)planted(-28.831+i*5.259,35.103,4.683,2.417,4+i);
  for(let i=0;i<3;i++)planted(-7.26+5.426*i,34.456,4.046,2.322,i+1);
  planted(-23.371,39.851,2.465,6.367,6);
  planted(-11.833,40.89,3.36,2.623,5);
  planted(-30.245,50.338,10.403,2.473,3);
  planted(-24.862,53.543,3.61,1.417,5);
  planted(-18.376,53.518,1.244,2.596,3);
  planted(-13.183,54.018,1.101,4.621,2);
  planted(-9.081,47.586,1.891,6.476,6);
  planted(-8.213,54.918,1.149,4.937,0);
  planted(-7.499,73.729,1.088,3.678,3);
  planted(-25.914,63.755,1.924,1.099,0);
  planted(-28.096,61.182,1.489,5.838,0);
  for(let i=0;i<3;i++){
    planted(12.263,85.554+i*9.417,2.213,6.684,i+1);
    planted(6.412,86.577+i*9.417,1.587,4.921,i===1?0:3);
    seat(11.475,87.617+i*9.417,3.713,true);
  }
  for(const x of [-12.632,-7.115,-1.348])planted(x,119.316,4.685,.842,0);
  for(const x of [-27.027,-15.846]){
    cafeSet(ctx,x,42.082,y,4,true,.774);
    cafeSet(ctx,x-.491,46.46,y,3,true,.613);
  }
  seat(-21.081,38.595,4.826);
  seat(-7.532,38.331,4.749);
  seat(-9.793,49.13,2.829,true);
  seat(-12.756,64.964,2.571,true);
  seat(-13.815,69.818,2.272,true);
  for(const [s,v]of [[-24.127,36.789],[-13.472,36.884],[-17.187,52.014],[-30.501,51.203],
    [-9.153,54.962],[-11.393,57.648],[-11.513,69.926],[12.26,84.971],[12.263,95.772],
    [12.47,104.273],[-25.395,39.24],[-21.079,54.44]]){
    const p=f(s,v);
    k.tube(p,p,y,y+.903,.094,0x252a2c);
    k.tube(p,p,y+.835,y+.974,.098,0xffdc9e,lamp);
    k.tube(p,p,y+.971,y+1.012,.11,0x4e4c42);
  }
}
