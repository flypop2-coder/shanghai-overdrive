import {hotel as f} from './w-drive.js';
import {mix,len,pt} from './pujiang-detail.js';
import {linear} from './city-geometry.js';

const bronze=0x6e5037,edge=0xb59a78,core=0x50463e,light=0xffe6b0;
// The wall follows three different envelopes around the elbow. Swivel
// the ribs from the hotel tower to the bridge, then out to the long
// podium. A parallel offset would fold the soffit through the entrance.
// Inside and outside control points in the forecourt frame, in metres.
const ribs=[
  [26.21,29.87,23.4,34.3],[28.83,33.64,24.75,36.29],[32.09,36.41,26.54,38.48],
  [36.17,39.01,29.08,40.37],[40.37,40.8,31.97,42.17],[43.628,42.449,34.403,43.95],
  [46.335,45.018,36.618,46.781],[48.37,48.484,37.425,49.596],
  [49.94,51.92,37.81,52.37],[47.61,54.836,37.29,55.382],
  [44.749,57.327,36.141,58.859],[42.633,60.84,34.67,62.363],
  [40.983,64.79,33.124,66.844],[39.379,69.182,32.033,71.264],
  [38.67,73.782,31.355,75.614],[38.193,78.71,30.843,80.296],
  [37.609,85.193,30.352,85.664],[37.101,91.026,29.896,90.721],
  [36.535,97.385,29.336,97.303],[35.848,105.339,28.737,103.843]
];
function curve(t){
  const i=Math.floor(t),a=t-i;
  const key=(i,j)=>ribs[Math.min(ribs.length-1,Math.max(0,i))][j];
  const at=j=>{
    const x=key(i-1,j),y=key(i,j),z=key(i+1,j),w=key(i+2,j);
    return y+a*.5*(z-x+a*(2*x-5*y+4*z-w+a*(3*(y-z)+w-x)));
  };
  const p=f(at(0),at(1)),q=f(at(2),at(3));
  const rib=u=>mix(p,q,u);
  return rib;
}

export function bronzeCanopy({k,retail,paint,lamp}){
  const soffit=4.703,sections=[curve(0)];
  for(let i=0;i<ribs.length-1;i++){
    const a=sections.at(-1),b=curve(i+1);
    const n=Math.ceil(Math.max(len(a(1),b(1)),len(a(0),b(0)))/2.786);
    for(let j=1;j<=n;j++)sections.push(curve(i+j/n));
  }
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i];
    const strip=(l,r,y,tone,batch=k.solid)=>{
      batch.quad(pt(a(l),y),pt(b(l),y),pt(b(r),y),pt(a(r),y),linear(tone));
    };
    strip(0,1,soffit,0xc6ab84,paint);
    strip(0,1,soffit+.539,0x797168);
    strip(.874,1.015,soffit-.176,0xb59d78,paint);
    for(const u of [0,.292,.591,.878]){
      k.beam(a(u),b(u),soffit-.247,.219,.249,core);
      k.beam(a(u),b(u),soffit-.257,.175,.026,edge);
    }
    const p=a(1),q=b(1);
    retail.panel(retail.metal,p,q,soffit-.174,soffit+.563,i-1,i,bronze);
    for(let j=0;j<4;j++){
      const y=soffit-.136+j*.191;
      const lip=1+[.011,.031,.028,.019][j];
      strip(1,lip,y,bronze);
      strip(1,lip,y+.105,0xb2a68e);
      retail.panel(retail.metal,a(lip),b(lip),y,y+.105,i-1,i,edge);
      if(j<3)k.face(k.lights,a(lip-.004),b(lip-.004),y+.116,.049,j===1?0xef522f:0x962d29);
    }
    k.beam(a(0),a(.88),soffit-.25,.159,.24,core);
    k.beam(a(0),a(.88),soffit-.261,.086,.029,edge);
    const d=mix(a(.932),b(.932),.5);
    k.tube(d,d,soffit-.216,soffit-.175,.089,0x554838,k.solid,8);
    k.tube(d,d,soffit-.222,soffit-.181,.065,light,lamp,9);
    for(const u of [.145,.441,.738]){
      const l=mix(a(u-.116),b(u-.116),.5),r=mix(a(u+.116),b(u+.116),.5);
      k.tube(l,r,soffit-.009,soffit-.009,.027,0xffefbf,lamp,5);
    }
  }
  for(const rib of [sections[0],sections.at(-1)]){
    k.face(k.solid,rib(0),rib(1),soffit-.243,.775,bronze);
    for(let i=0;i<4;i++)k.beam(rib(0),rib(1.018),soffit-.153+.19*i,.096,.104,edge);
  }
}
