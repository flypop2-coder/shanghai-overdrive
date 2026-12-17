// The small objects in the pocket parks are sketched from Xuanquan's
// completion photographs. The metalwork uses original branching curves,
// rendered in the existing sign atlas so the holes stay open to the trees.
import {axis} from './river-culture-sites.js';
import {pt,circle,frame,edges,len} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {x3Ground} from './x3-paving.js';
import {slate,steel,silver,white} from './plaza-details.js';
import {seatTrees} from './x3-trees.js';
const oxide=0x974425,russet=0x783c27;
const level=p=>x3Ground(...p);
function branch(g,x,y,a,l,w,n){
  const u=x+Math.cos(a)*l,v=y+Math.sin(a)*l;
  g.beginPath();g.lineWidth=w;g.moveTo(x,y);
  g.quadraticCurveTo(x+(u-x)*.33+w*.2,y+(v-y)*.54,u,v);g.stroke();
  if(!n)return;
  branch(g,u,v,a-.29+.12*Math.sin(y),l*.77,w*.71,n-1);
  branch(g,u,v,a+.68+.19*Math.sin(x),l*.66,w*.59,n-1);
}
export function cutSteel(g){
  const grad=g.createLinearGradient(0,0,0,256);
  grad.addColorStop(0,'#c47242');grad.addColorStop(.61,'#a3532e');grad.addColorStop(1,'#72391f');
  g.fillStyle=g.strokeStyle=grad;g.lineCap='round';
  for(let i=0;i<4;i++){
    const x=i*256;
    g.save();g.beginPath();g.rect(x+12,2,231,251);g.clip();
    branch(g,x+128,266,-1.59+(i%2?.06:-.11),104,26,5);
    for(let j=0;j<5;j++)branch(g,x+118,183-j*22,j%2?-2.49:-.86,58,12,3);
    for(let j=0;j<8;j++){
      const h=(j*31+i*41)%46+6,s=x+16+j*28;
      g.fillRect(s,252-h,27,h);g.fillRect(s+9,244-h,9,9);
    }
    g.lineWidth=12;g.strokeRect(x+14,4,226,246);
    g.restore();
  }
}
export function foliageEtching(g){
  g.strokeStyle='#fff';g.lineCap='round';
  for(let j=0;j<3;j++)for(let i=0;i<2;i++)
    branch(g,122+j*384+i*98,268,-1.19-i*.98,68,5.2,4);
}
function treePanel(k,p,q,offset){
  const f=frame(p,q),L=f.lengthM,y=Math.min(level(p),level(q))+.041;
  for(let i=0;i<4;i++){
    const low=L*(i+.046)/4,high=L*(i+.954)/4;
    for(const s of [low,high])k.beam(f(s-.028),f(s+.028),y,.107,2.23,russet);
    k.beam(f(low),f(high),y+2.19,.103,.061,oxide);
    k.beam(f(low),f(high),y,.16,.13,russet);
  }
  for(const side of [-1,1])k.sign(f(0,side*.032),f(L,side*.032),y,2.24,30,0xffffff);
  k.face(k.walls,p,q,y-.22,2.47,slate);
  stoneBench(k,f(.86,offset),f(L-.86,offset));
}
function stoneBench(k,p,q){
  const h=Math.max(level(p),level(q)),f=frame(p,q),L=f.lengthM;
  k.beam(f(.109),f(L-.109),h-.16,.46,.29,0x5e594f);
  k.beam(p,q,h+.081,.641,.415,0x757371);
  k.beam(f(.019),f(L-.019),h+.49,.6,.023,0x93918b);
  k.face(k.walls,p,q,h,.51,slate);
  for(const side of [1,-1])
    k.sign(f(.05,side*.326),f(L-.05,side*.326),h+.097,.377,31,0xcbc5af);
}
function pixelWall(k){
  const p=[336.05,-1004.96],q=[336.48,-999.85],f=frame(p,q);
  const y=level(p)+.043,m=f.lengthM/2;
  k.beam(f(.1),f(5.01),y,.25,2.02,russet);
  k.face(k.walls,p,q,y,2.03,russet);
  for(const side of [-1,1]){
    for(let i=0;i<15;i++){
      const s=m+side*(1.07+i*.093),h=Math.sqrt(Math.max(0,.387**2-(s-m-side*1.56)**2));
      const col=i%2?0x955032:oxide;
      k.beam(f(s-.026,.177),f(s+.026,.177),y,.29,.934-h,col);
      k.beam(f(s-.026,.177),f(s+.026,.177),y+.934+h,.29,1.086-h,col);
    }
    const s=m+side*1.56;
    const pos=t=>[f(s+.382*Math.cos(t),.341),y+.934+.382*Math.sin(t)];
    for(let j=0;j<20;j++){
      const [a,h]=pos(j*Math.PI/10),[b,v]=pos((j+1)*Math.PI/10);
      k.tube(a,b,h,v,.052,oxide);
    }
  }
  // Glazed coloured squares between the two patinated steel end panels.
  k.beam(f(m-1.023,.202),f(m+1.023,.202),y,.15,2.018,0x2e4773);
  for(let x=0;x<16;x++)for(let j=0;j<16;j++){
    const s=m-1.008+x*.126;
    const col=[0x336eb5,0x6392b6,0x84b5df,0xc5e2db,0xe9e9d7][Math.min(4,Math.floor((j+(3*x+j*7)%4)/4))];
    k.face(k.lights,f(s,.29),f(s+.118,.29),y+j*.126,.118,col);
  }
  stoneBench(k,[336.8,-998.29],[336.99,-995.86]);
}
function pot({k,plants},p,y,salt,r=.48){
  const heights=[0,.115,.38,.64,.81,.857,.861],radii=[.51,.72,1,.96,.73,.59,.54];
  const side=(j,i)=>pt(circleAt(i,r*radii[j]),y+heights[j]*r/.48);
  function circleAt(i,R){const t=i*Math.PI/7;return [p[0]+R*Math.cos(t),p[1]+R*Math.sin(t)];}
  for(let j=1;j<heights.length;j++)for(let i=0;i<14;i++)
    k.solid.quad(side(j-1,i),side(j-1,i+1),side(j,i+1),side(j,i),linear(j>4?0x343942:0x252834));
  plants.leaf(p,y+1.71*r,.76*r,.29*r,0x497036);
  for(let i=0;i<12;i++){
    const a=i*2.4,d=.174*Math.sqrt(i)*r;
    plants.bloom([p[0]+d*Math.cos(a),p[1]+d*Math.sin(a)],y+(2-.085*Math.sqrt(i))*r,
      .186*r,[0xed5149,0xc7336e,0xea9272,0x8050a1,0xf7eece][(salt+i)%5]);
  }
}
function gabion(k,p,q,y){
  const f=frame(p,q),L=f.lengthM;
  k.beam(p,q,y,.49,.613,0x696859);
  k.beam(p,q,y+.302,.51,.31,0xe5ded0);
  for(const h of [.12,.24,.36,.48,.6])k.beam(p,q,y+h,.528,.014,0x444639);
  for(let s=.038;s<L;s+=.19)
    k.beam(f(s),f(s+.012),y+.021,.532,.61,0x50544c);
  k.beam(p,q,y+.624,.55,.058,0xaba79b);
  k.face(k.walls,p,q,y,.68,slate);
}
function landing(k,f,w,d,y,steps,rise,trim){
  for(let j=0;j<steps;j++){
    const W=w+(steps-1-j)*.342,D=d+(steps-1-j)*.342;
    const h=y+(j+1)*rise,pad=f.rect(-W,-D,W,D);
    k.floor(pad,h,trim);
    edges(pad,(a,b)=>k.face(k.solid,a,b,h-rise-.023,rise+.021,j%2?0xb0a799:0x948a7c));
  }
  return y+steps*rise;
}
function teaTerrace(ctx){
  const {k}=ctx;
  const f=axis(266.51,-1161.37,.999,-.029);
  const h=landing(k,f,12.52,3.15,.168,3,.126,0xbfbeb4);
  // The flower bowls sit on both ends of the open stairs. Light gravel
  // channels follow the two short faces of the stone terrace.
  for(const side of [-1,1]){
    k.beam(f(side*12.01,-3.12),f(side*12.01,3.07),h,.72,.047,0xe0d7c8);
    for(let d of [-.38,.38])k.beam(f(side*12.01+d,-3.12),f(side*12.01+d,3.14),h,.059,.13,oxide);
    pot(ctx,f(side*11.2,2.47),h,1);
    pot(ctx,f(side*11.2,-2.47),h,3);
    pot(ctx,f(side*4.27,-2.63),h,2,.425);
  }
  for(const u of [-6.64,-.74,6.07]){
    const p=f(u,.71);
    k.tube(p,p,h,h+.72,.074,russet);
    k.tube(p,p,h+.691,h+.768,.612,0xa93c30,k.solid,16);
    k.floor(circle(p,.616,16),h+.769,0xb23d31,k.solid);
    for(const side of [-1,1]){
      const a=f(u+side*.94,.7);
      k.tube(a,a,h+.399,h+.472,.277,0xd04833,k.solid,10);
      k.floor(circle(a,.279,10),h+.477,0xd04b34,k.solid);
      for(const z of [.54,.86]){
        const p=f(u+side*1.03,z);
        k.tube(p,p,h,h+.859,.034,0xa44030);
      }
      k.beam(f(u+side*1.06,.49),f(u+side*1.06,.92),h+.69,.073,.185,0xbe3b26);
    }
  }
  for(const [x,z]of seatTrees){
    const p=[x,z],y=len(p,f(0,0))<12?h:level(p);
    k.tube(p,p,y-.034,y+.241,1.36,russet,k.solid,24);
    k.floor(circle(p,1.346,24),y+.238,0x545735,k.solid);
    k.tube(p,p,y+.221,y+.28,1.373,0xc27248,k.solid,24);
  }
  const sign=axis(306.83,-1145.39,.22,-1);
  k.beam(sign(-2.81,0),sign(2.81,0),.154,.41,1.48,0xd3cdc2);
  k.sign(sign(-2.29,.217),sign(2.29,.217),.864,.49,5,0x243645);
  k.sign(sign(-2.13,.217),sign(2.13,.217),.53,.25,4,0x294058);
  k.face(k.walls,sign(-2.8,0),sign(2.8,0),.1,1.46,slate);
}
function woodDeck({k},f,a,b,lo,hi,y){
  const rim=f.rect(a,lo,b,hi);
  k.floor(rim,y-.007,0x715241);
  edges(rim,(p,q)=>k.face(k.solid,p,q,y-.31,.31,0x9d9483));
  const n=Math.ceil((b-a)/.173);
  for(let i=0;i<n;i++){
    const p=f(a+(b-a)*(i+.5)/n,lo),q=f(a+(b-a)*(i+.5)/n,hi);
    k.beam(p,q,y-.007,(b-a)/n-.014,.039,[0x855848,0x8a614e,0x805447,0x895746][i%4]);
  }
}
function rearDecks(ctx){
  const {k,r}=ctx;
  const f=axis(166.572,-1086.976,31.483,-23.729);
  // Two offset timber platforms and a pebble run beside the cafe glazing.
  woodDeck(ctx,f,.38,13.72,.43,5.14,.316);
  woodDeck(ctx,f,24.84,37.95,.28,5.86,.294);
  const pots=[[1.63,4.48],[12.91,4.35],[25.58,5.02],[36.8,5.02]];
  for(const [s,d]of pots)pot(ctx,f(s,d),s<14?.349:.327,1,.354);
  for(const s of [2.94,5.77,8.61,11.43]){
    k.beam(f(s-.97,.9),f(s+.97,.9),.385,.82,.072,0xe5ddd1);
    const p=f(s,.926);
    k.tube(p,p,.455,.99,.27,0x767b73,k.solid,9);
    k.floor(circle(p,.272,9),.99,0x908b83,k.solid);
  }
  gabion(k,f(25.47,5.84),f(35.71,5.84),.29);
  gabion(k,f(35.71,5.84),f(35.71,4.74),.289);
  k.floor(f.rect(.15,.052,14.47,2.19),4.23,0x95abb2,r.panes);
  for(let u=0;u<14.5;u+=1.13)k.beam(f(u,0),f(u,2.2),4.11,.087,.138,silver);
  k.beam(f(.04,2.19),f(14.51,2.19),4.09,.175,.201,steel);
  // The smaller pocket against the east facade of the BRICS tower.
  const a=axis(320.76,-1007.69,-.117,-1);
  woodDeck(ctx,a,-6.12,4.31,-1.09,1.11,.327);
  woodDeck(ctx,a,-5.99,-.11,1.11,2.34,.321);
  gabion(k,a(-5.87,2.51),a(-.36,2.51),.283);
  gabion(k,a(-.36,1.18),a(4.13,1.18),.283);
  for(const u of [-5.11,3.58])pot(ctx,a(u,.41),.361,3,.305);
}
function bricsMarker(k){
  // Tall freestanding light stone panel beside the eastern return of
  // the loop. The base, outer reveal and posts are separate in elevation.
  const f=axis(321.84,-984.83,.985,-.173),y=level(f(0,0));
  k.beam(f(-2.65,0),f(2.65,0),y,.944,.49,0x666764);
  k.beam(f(-2.4,0),f(2.4,0),y+.43,.49,5.15,0x6c777d);
  k.beam(f(-2.22,.074),f(2.22,.074),y+.57,.573,4.8,0xd1ccc1);
  for(const u of [-1.807,1.807]){
    k.beam(f(u-.072,.423),f(u+.072,.423),y+.44,.14,4.54,steel);
    k.beam(f(u-.032,.516),f(u+.032,.516),y+1.07,.029,3.71,0xe3d8c0);
  }
  k.beam(f(-1.84,.429),f(1.84,.429),y+4.953,.161,.128,steel);
  k.sign(f(-1.58,.556),f(1.58,.556),y+3.61,.885,6,0x333539);
  k.sign(f(-1.53,.555),f(1.53,.555),y+3.12,.235,7,0x4c5252);
  k.face(k.walls,f(-2.46,0),f(2.46,0),y,5.52,0x625d55);
  for(let j=0;j<4;j++){
    const p=f(-2.16+j*1.413,.63);
    k.tube(p,p,y,y+.24,.126,slate);
    k.tube(p,p,y+.241,y+.277,.117,0xf7d390,k.lights);
  }
}
function nameWall(k){
  const f=axis(301.74,-1080.95,-.991,.132);
  k.beam(f(-3.01,0),f(3.01,0),.16,.52,1.62,0x9a5838);
  k.sign(f(-2.59,.283),f(2.59,.283),.883,.594,26,0xf7e2c6);
  k.sign(f(-2.01,.283),f(2.01,.283),.497,.261,27,0xe2dace);
  k.face(k.walls,f(-3.04,0),f(3.04,0),.15,1.69,oxide);
}
export function pocketFurniture(ctx){
  const {k}=ctx;
  treePanel(k,[154.48,-1086.99],[157.78,-1082.54],-1.22);
  treePanel(k,[248.51,-1120.64],[247.73,-1126.26],-1.51);
  treePanel(k,[268.06,-1073.49],[273.45,-1073.94],1.1);
  pixelWall(k);
  teaTerrace(ctx);rearDecks(ctx);bricsMarker(k);nameWall(k);
}
