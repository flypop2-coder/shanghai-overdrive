import {gongpingRoad as p,gongpingTrees} from './river-culture-sites.js';
import {linear} from './city-geometry.js';
import {pt} from './pujiang-detail.js';

// Pavement returns stop before the carriageway. In particular Haiping
// reaches Gongping on the west, not on the axis of the eastern driveway.
export function gongpingPavement(k,plants){
  const kerb=0x999a96,iron=0x3e4646;
  // The south-west corner fans out towards East Daming Road. Its
  // pavement connects the pedestrian crossing to the narrow side street.
  k.floor(p.path([[-3.04,8],[-1.08,5.8],[6,4.18],[9,3.76],[10.42,6.24],
    [22,7.66],[19,17.1],[13.3,26.2],[-3.72,26.2]]),.136,0xc1bcb0);
  k.floor(p.path([[235,3.79],[244,3.83],[245,8],[235,7.74]]),.122,0xb3afa2);
  const segments=[[-1,9,108],[-1,116,201.6],[-1,210.2,236.5],[1,9,128],[1,138,236.5]];
  for(const [side,a,b] of segments){
    const Y=s=>.068+.116*Math.min(1,(s-a)/1.85,(b-s)/1.85);
    const l=side<0?-4.17:3.68,r=7.76*side;
    const stops=[a,a+1.85,b-1.85,b];
    for(let j=1;j<stops.length;j++){
      const s=stops[j-1],t=stops[j],y=Y(s),h=Y(t);
      const band=(i,o,c,dy=0)=>{
        k.deck.quad(pt(p(s,i),y+dy),pt(p(t,i),h+dy),pt(p(t,o),h+dy),pt(p(s,o),y+dy),linear(c),
          [[s/4,i/4],[t/4,i/4],[t/4,o/4],[s/4,o/4]]);
      };
      band(l,r,0xb5b1a7);
      band(l,l+.25*side,kerb,.007);
      band(side*6.69,side*7.02,0xd6ba7e,.009);
      k.solid.quad(pt(p(s,l),-.11),pt(p(t,l),-.11),pt(p(t,l),h),pt(p(s,l),y),linear(kerb));
      k.solid.quad(pt(p(s,r),-.11),pt(p(t,r),-.11),pt(p(t,r),h),pt(p(s,r),y),linear(kerb));
    }
    for(let u=a+2;u<b-1.8;u+=3.2)k.beam(p(u,6.73*side),p(Math.min(b-1.82,u+3.15),6.73*side),.195,.04,.008,0xb09b66);
    for(let u=a+5;u<b-2;u+=14)k.beam(p(u,side*3.74),p(u+.77,side*3.74),.191,.146,.024,iron);
  }
  // Aprons stop at the curved hotel ramp and the two service drives.
  // The frontages were read from the municipal 2026 orthophoto.
  for(const ring of [
    [[9,-7.6],[9,-40],[62,-40],[95,-27],[110,-27],[107.6,-7.6]],
    [[21,7.6],[128,7.6],[126,57],[96,57],[91,33],[32,33]],
    [[138,7.6],[138,58],[162,56],[179,49],[194,34],[221,34],[232,23],[233,7.6]],
    [[116,-7.6],[121,-37],[162,-32],[182,-41],[211,-36],[204,-7.6]],
    [[211,-7.6],[218,-26],[232,-46],[237,-33],[237,-7.6]]
  ])k.floor(p.path(ring),.129,0xaca9a1);
  for(const [a,b,d,w] of [[18,54,-9,1.68],[63,103,-12,1.48],[120,156,-9.2,2.12],[161,196,-10.2,2.4],
    [17,38,13,1.62],[50,84,18,2.12],[99,119,10,1.24],[143,170,11,1.6],[177,201,17,2.8],[204,224,11,2.08]]){
    k.block(p.rect(a,d-w/2,b,d+w/2),.109,.29,0x898881,k.stone);
    k.floor(p.rect(a+.12,d-w/2+.1,b-.12,d+w/2-.1),.406,0x405638,k.solid);
    for(let s=a+.57;s<b;s+=.84){
      const q=p(s,d+(plants.rand()-.5)*.42);
      plants.leaf(q,.57,w*.53,.47+plants.rand()*.32,plants.rand()<.65?0x3e5b31:0x617842);
    }
  }
  for(const [u,v] of [[41,11],[77,-9.9],[118,14.2],[141,8.88],[178,-8.8],[211,9.1]]){
    k.bench(p(u,v),p(u+2.48,v),.136);
    k.beam(p(u-.91,v),p(u-.23,v),.13,.52,.88,0x414d4c);
    k.beam(p(u-.96,v),p(u-.19,v),1.05,.57,.096,0x9c9486);
  }
  for(const [x,z] of gongpingTrees){
    const [s,d]=p.local(x,z);
    k.floor(p.rect(s-.74,d-.68,s+.74,d+.68),.192,0x665749,k.solid);
    for(const v of [d-.73,d+.73])k.beam(p(s-.74,v),p(s+.74,v),.19,.084,.06,kerb);
  }
  for(const s of [16,55,94,142,184,221]){
    const a=p(s,4.16),b=p(s,1.46);
    k.tube(a,a,.18,7.99,.093,iron);
    k.tube(a,b,7.66,8.41,.073,iron);
    k.beam(b,p(s,.19),8.31,.36,.14,iron);
    k.face(k.lights,b,p(s,.23),8.24,.069,0xffeed7);
    if(s===142||s===16){
      const x=s===142?13:11;
      for(const side of [-1,1]){
        const v=side===1?1:-1;
        k.beam(p(s,3.93),p(s,7.4),3.6,.123,1.05,0x214677);
        k.sign(p(s+.07*v,5.67+1.51*v),p(s+.07*v,5.67-1.51*v),3.93,.57,x);
        k.sign(p(s+.07*v,5.67+1.38*v),p(s+.07*v,5.67-1.38*v),3.68,.186,x+1);
      }
    }
  }
}
