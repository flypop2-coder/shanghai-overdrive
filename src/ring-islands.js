import {flat,linear,WHITE} from './city-geometry.js';
import {atStreetGrade} from './street-elevation.js';
import {paintLaneArrow} from './bund-road-markings.js';

const kerb=linear(0xbdbdb5),chalk=linear(0xdbdad1),grass=linear(0x668340),leaf=linear(0x456133);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function line(batch,a,b,w){
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);
  const p=(v,f)=>[v[0]-f*dz/len,v[1]+.024,v[2]+f*dx/len];
  batch.quad(p(a,-w),p(a,w),p(b,w),p(b,-w),chalk);
}
function bed(shell,ring,h){
  flat(shell,ring,h,grass);
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[X,Z]=ring[(i+1)%ring.length];
    shell.quad([x,.006,z],[X,.006,Z],[X,h,Z],[x,h,z],kerb);
    line(shell,[x,h,z],[X,h,Z],.093);
  }
}
function lowHedge(shell,points){
  for(let j=1;j<points.length;j++){
    const [x,z]=points[j-1],[u,v]=points[j],d=Math.hypot(x-u,z-v);
    const p=(s,k,h)=>[x+(u-x)*s-k*(v-z)/d,h,z+(v-z)*s+k*(u-x)/d];
    const n=Math.ceil(d/1.28);
    for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n;
      const top=s=>.81+.071*Math.cos(s*24);
      for(let k of [-.48,.48]){
        shell.quad(p(a,k,.19),p(b,k,.19),p(b,k,top(b)),p(a,k,top(a)),leaf);
        shell.quad(p(a,k,top(a)),p(b,k,top(b)),p(b,0,top(b)+.12),p(a,0,top(a)+.12),i%2?leaf:grass);
      }
    }
  }
}

// The striped nose is upstream of the triangular island. Its west edge
// climbs onto the higher Bund pavement. The east lane stays at street level.
export function puchengSplit(shell,paint,deck){
  const tip=[827.36,.096,-1074.8],west=[821.33,.451,-1056],east=[831.51,.098,-1056];
  const strip=(f,g)=>{
    const a=mix(tip,west,f),b=mix(tip,east,f),c=mix(tip,east,g),d=mix(tip,west,g);
    deck.quad(a,b,c,d,WHITE);
    line(paint,a,d,.089);line(paint,b,c,.089);
  };
  for(let i=0;i<8;i++)strip(i/8,(i+1)/8);
  for(let i=1;i<=7;i++){
    const f=.09+i*.129;
    const c=mix(tip,mix(west,east,.52),f-.106);
    line(paint,mix(tip,west,f),c,.18);line(paint,mix(tip,east,f),c,.18);
  }
  bed(shell,[[822.3,-1055.98],[830.88,-1055.98],[835.27,-1043.1],[843.9,-1018.63],
    [849.91,-1005.3],[832.5,-1016.45],[819,-1020.58],[805.73,-1020.09],
    [798.69,-1019.44],[795.25,-1027.04],[806.48,-1032.8],[816.4,-1043.8]],.32);
  lowHedge(shell,[[822.68,-1053.93],[817.1,-1041.83],[809.74,-1034.63],[797.67,-1026.87]]);
  lowHedge(shell,[[830.07,-1054.21],[835.01,-1039.86],[842.92,-1018.66],[846.69,-1010.7]]);
  lowHedge(shell,[[806.31,-1024.33],[819,-1025.98],[834,-1021.58]]);
  bed(shell,[[834.36,-1149.56],[839.47,-1149.49],[842.2,-1087.62],[843.8,-1069],
    [850.4,-1041.2],[866.51,-1002.66],[861.4,-1006.69],[842.06,-1049.4],[836.96,-1075.23]],.265);
  lowHedge(shell,[[836.64,-1148.7],[837.22,-1119.7],[839.5,-1085],[842.6,-1063.5],
     [848.85,-1041.3],[863.01,-1008.75]]);
  // Close the tolerance seam between w40784418 and the end cap of
  // the registered opposing deck. Match its first two lane markings.
  for(const [x,z,X,Z] of [[847.92,-1076.02,846.66,-1088.81],[846.66,-1088.81,846.21,-1095.8]]){
    const path=(t,k,h=0)=>{
      const a=x+t*(X-x)+k,b=z+t*(Z-z)-k*.095;
      return [a,atStreetGrade(a,b)+h,b];
    };
    for(let j=0;j<8;j++){
      const a=j/8,b=(j+1)/8;
      deck.quad(path(a,-3.3,-.012),path(a,3.3,-.012),path(b,3.3,-.012),path(b,-3.3,-.012),WHITE);
      if(j<3)line(paint,path(a,0),path(b,0),.07);
    }
  }
}
export function splitArrows(road,s,paint,north){
  for(const lane of [-1.59,1.59])paintLaneArrow(paint,(u,v)=>{
    const p=road.at(s+v,lane+.9*u);
    return [p.x,p.y+.031,p.z];
  },north?lane<0?'left':'straight':lane>0?'right':'straight');
}
