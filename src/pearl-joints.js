import {pearlCenter,pearlRadius,pearlWidth} from './pearl-site.js';

const mix=([x,z],[X,Z],t)=>[x+(X-x)*t,z+(Z-z)*t];

// For an oblique exit the two edges leave the circle at different stations.
// Keep the full width level until both have cleared the outside of the deck.
export function ringLanding(id,i,a,b){
  if(i!==1||id!==104439075)return 0;
  const fraction=side=>{
    let lo=0,hi=1;
    for(let n=0;n<16;n++){
      const t=(lo+hi)/2,[x,z]=mix(a[side],b[side],t);
      if(Math.hypot(x-pearlCenter[0],z-pearlCenter[1])<pearlRadius+pearlWidth/2+.075)lo=t;
      else hi=t;
    }
    return hi;
  };
  return Math.max(fraction(0),fraction(1));
}
