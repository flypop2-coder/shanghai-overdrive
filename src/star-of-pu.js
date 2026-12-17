import {axis} from './river-culture-sites.js';
import {bankRing,bankWays} from './dongchang-layout.js';
import {edges,frame,len,mix,pt} from './pujiang-detail.js';
import {linear} from './city-geometry.js';

// The old Sea Dragon restaurant was refitted. Use the four glass decks,
// inset balconies and dark end wall seen on the reopened Star of Pu.
// The hull, not the 100 m shore lease, fixes the principal dimensions.
export const starHull=bankRing(165245202);
const [origin,,aft,front]=starHull;
export const starFrame=axis(...origin,front[0]-origin[0],front[1]-origin[1]);
export const starLength=len(origin,front),starWidth=len(aft,front);
export const starAccess=[165245201,165245204,165245208];
export const starLevel=.724;
const bronze=0x94745d,rail=0xb39878,shell=0x27343c,white=0xd8d4c8,
  screen=0x25313b,fascia=0xb6b3b8,led=0xafa3e6;
const L=starLength,W=starWidth,f=starFrame;
const levels=[starLevel,5.11,9.26,13.41,17.63];
const light=(i,j)=>Math.cos(i*73.19+j*39.39)>-.34;
function ribbonEdge(k,a,b,y,walk=false){
  const n=Math.ceil(len(a,b)/1.61);
  k.beam(a,b,y+1.037,.052,.064,rail);
  k.beam(a,b,y+.126,.049,.062,bronze);
  if(walk)k.face(k.walls,a,b,y-.14,1.24,bronze);
  for(let i=0;i<n;i++){
    const p=mix(a,b,i/n),q=mix(a,b,(i+.057)/n);
    k.face(k.solid,p,q,y,1.05,0x817564);
    if(i%2===0)k.face(k.lights,p,q,y+.89,.069,0xe4b46e);
  }
}
function salon(k,index){
  const y=levels[index],height=levels[index+1]-y-.44;
  const start=index===3?6.7:2.27;
  const end=index===3?L-6.86:L-2.43;
  const walk=index===0;
  const sash=f.rect(start,2.53,end,W-2.33);
  edges(sash,(a,b,i)=>{
    const g=frame(a,b),n=Math.round(g.lengthM/1.928);
    const d=g.lengthM/n;
    if(walk)k.face(k.walls,a,b,y-.02,height+.31,shell);
    for(let j=0;j<n;j++){
      const p=g(j*d),q=g((j+1)*d);
      const bright=light(index*7+i,j);
      k.face(k.glass,p,q,y,height,bright?0x648491:0x354e61);
      k.face(k.solid,g(j*d,-.061),g(j*d+.089,-.061),y,height,screen);
      k.face(k.solid,g(j*d,-.071),g((j+1)*d,-.071),y+.16,.11,shell);
      if(bright&&index>0){
        const p=g(j*d+.17,-.092),q=g((j+1)*d-.18,-.092);
        k.face(k.lights,p,q,y+height-.27,.044,0xe3bb80);
      }
      if(j%4===0){
        k.beam(g(j*d-.06,-.041),g(j*d+.08,-.041),y,.231,height+.11,bronze);
        if(!walk){
          const s=g(j*d,-.96);
          k.box(s,y,.63,.61,.44,0x564d42);
          k.tuft(s,y+.392,.413,.63,0x4a6138,5);
        }
      }
    }
    k.beam(a,b,y+height-.037,.19,.17,screen);
  });
  // The projecting roof floats over the last storey, with a recessed
  // quarter at the inland end where it meets the two stair cores.
  const recess=index===3?.42:1.03;
  const deck=f.rect(recess,.52,L-recess,W-.45);
  k.block(deck,y+height,.44,fascia);
  k.floor(deck,y+height+.447,0x666263,k.solid);
  k.floor(deck,y+height-.006,0x837469,k.solid);
  edges(deck,(a,b)=>{
    const g=frame(a,b);
    const x=g(0,-.031),z=g(g.lengthM,-.031);
    k.face(k.solid,x,z,y+height+.257,.17,bronze);
    k.face(k.lights,x,z,y+height+.028,.11,led);
    ribbonEdge(k,g(0,.121),g(g.lengthM,.121),y+height+.434);
  });
}
function gangway({k},id,i){
  const [a,b]=bankWays[id],depth=i===1?2.255:1.28;
  const g=frame(a,b),L=g.lengthM;
  const y=x=>.244+(starLevel-.244)*Math.max(0,Math.min(1,x/L));
  const at=(s,d,h)=>pt(g(s,d),y(s)+h);
  const spans=[-.26,0,L,L+.24];
  for(let j=1;j<spans.length;j++){
    const x=spans[j-1],z=spans[j];
    k.deck.quad(at(x,-depth,0),at(z,-depth,0),at(z,depth,0),at(x,depth,0),linear(0x978575),
      [[x/3,0],[z/3,0],[z/3,1],[x/3,1]]);
  }
  for(let t=.37;t<L-.15;t+=.47)k.beam(g(t,-depth),g(t,depth),y(t),.026,.007,0x807264);
  for(const side of [-1,1]){
    const d=side*depth;
    const p=g(0,d),q=g(L,d);
    k.solid.quad(at(0,d,-.39),at(L,d,-.39),at(L,d,.08),at(0,d,.08),linear(0x737c82));
    k.walls.quad(at(0,d,-.14),at(L,d,-.14),at(L,d,1.19),at(0,d,1.19),linear(shell));
    k.tube(p,q,y(0)+1.05,y(L)+1.05,.051,rail);
    for(let n=1;n<=3;n++)k.tube(p,q,y(0)+n*.235,y(L)+n*.235,.017,shell);
    for(let t=.09;t<L;t+=1.96){
      const P=g(t,d);
      k.box(P,y(t)-.09,.072,.072,1.15,0x505860);
      if(i===1)k.box(P,y(t)+.41,.143,.14,.21,white);
    }
  }
}
export function starOfPu(ctx){
  const {k,walls}=ctx;
  k.block(starHull,-3.17,starLevel+3.15,0x202c36);
  k.floor(starHull,starLevel,0xb4a08c);
  edges(starHull,(a,b)=>{
    const g=frame(a,b);
    k.face(k.lights,g(0,-.017),g(g.lengthM,-.017),starLevel-.18,.097,led);
  });
  for(const [u,v]of [[.07,13.03],[16.33,54.39],[59.67,86.12],[89.52,L-.07]])
    ribbonEdge(k,f(u,.135),f(v,.135),starLevel,true);
  for(const u of [.17,L-.17])ribbonEdge(k,f(u,.135),f(u,W-.13),starLevel,true);
  ribbonEdge(k,f(.17,W-.13),f(L-.17,W-.13),starLevel,true);
  walls.push({ring:f.rect(2.27,2.53,L-2.43,W-2.33),base:starLevel,height:levels[4]});
  for(let n=0;n<4;n++)salon(k,n);
  // An L-shaped service core with the two stacked illuminated legends
  // wraps the south corner. Preserve the continuous walk on the river side.
  const core=f.rect(L-6.94,8.12,L-.04,17.88);
  k.block(core,starLevel,16.94,white);
  walls.push({ring:core,base:starLevel,height:17.66});
  k.face(k.solid,f(L,8.11),f(L,17.9),starLevel,16.91,0x292c37);
  k.sign(f(L+.028,16.43),f(L+.028,9.56),13.1,2.027,22,0xffdea1);
  k.sign(f(L+.029,16),f(L+.029,10.01),11.82,.61,23,0xf2ce97);
  k.block(f.rect(10.93,6.4,81.62,17.18),17.716,.448,0x8e9293);
  for(const u of [13.1,77.9]){
    k.block(f.rect(u,13.39,u+2.83,16.36),17.8,2.47,0x4c5054);
    for(let s=0;s<8;s++)k.beam(f(u,16.45),f(u+2.84,16.45),18.4+s*.19,.21,.096,0x202932);
  }
  for(const s of [14.72,57.06,87.91]){
    k.beam(f(s-1.6,2.66),f(s+1.6,2.66),starLevel,.28,3.32,shell);
    k.beam(f(s-2.03,1.31),f(s+2.03,1.31),3.73,3.19,.185,bronze);
    k.face(k.lights,f(s-.96,-.278),f(s+.96,-.278),3.736,.052,0xffcb7a);
    for(const u of [-.81,.81]){
      k.face(k.glass,f(s+u-.75,2.48),f(s+u+.75,2.48),starLevel,2.97,0x507383);
      k.beam(f(s+u*.2,2.37),f(s+u*.2+.055,2.37),1.48,.089,1.13,rail);
    }
  }

  k.face(k.solid,f(61.66,-.403),f(52.34,-.403),4.016,1.09,screen);
  k.sign(f(58.63,-.424),f(55.37,-.424),4.14,.829,22,0xffdfb2);
  starAccess.forEach((id,i)=>gangway(ctx,id,i));
}
