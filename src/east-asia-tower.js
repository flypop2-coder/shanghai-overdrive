import {linear} from './city-geometry.js';
import {frame,edges,mix,pt} from './pujiang-detail.js';
import {bankWest as w,bankEast as e,bankPodium,bankRetailTop,bankTop,bankEastTop} from './x3-site.js';
import {steel,slate,silver,ink,white,loop} from './plaza-details.js';
import {canopyGrid,glassWall,lobby,centered,insideScale} from './x3-facades.js';

// The aerial photograph looks across the east wing towards the river.
// Split the OSM compound part along its two internal return vertices,
// preserving the H-shaped lobby recesses on both ends.
const west=[w[1],w[2],w[3],w[4],w[5],w[6]];
const core=[w[0],w[1],w[6],w[7]];
const fin=0x334855;

function blade({k,r},a,b,y,l,h){
  const f=frame(a,b),n=Math.round(f.lengthM/1.47);
  const tint=linear(0x89b2c0);
  for(let i=0;i<n;i++){
    const q=i/n,v=(i+1)/n;
    const A=mix(a,b,q),B=mix(a,b,v),u=l+(h-l)*q,t=l+(h-l)*v;
    r.panes.quad(pt(A,y),pt(B,y),pt(B,t),pt(A,u),tint);
    k.tube(A,A,y,u,.093,fin);
    k.tube(A,B,u,t,.099,steel);
    // Horizontal joints stop at the sloping parapet.
    for(let j=y+3.36;j<Math.max(u,t);j+=3.36){
      const x=(j-u)/(t-u);
      k.beam(u>=j?A:mix(A,B,x),t>=j?B:mix(A,B,x),j,.067,.062,slate);
    }
  }
  k.tube(b,b,y,h,.091,steel);
  k.beam(a,b,y+.14,.23,.39,fin);
  k.face(k.lights,a,b,y+.62,.112,0xf3c67d);
}

function wing(ctx,ring,y,floors,kind){
  const {k,r}=ctx,east=kind==='east',shaft=kind==='core';
  const first=11.62;
  let u=east?0:shaft?93:140;
  edges(ring,(a,b,i)=>{
    // Do not leave two coincident opaque sheets at the internal planes.
    if((east&&i===7)||(shaft&&i===1)||(!east&&!shaft&&i===5))return;
    const f=frame(a,b),L=f.lengthM,n=Math.max(1,Math.round(L/1.48));
    const shared=shaft&&i===3,low=shared?bankEastTop:first;
    if(!shared)glassWall(r,f,0,L,.05,first,n,2,0x446170,u,0);
    glassWall(r,f,0,L,low,y,n,Math.round((y-low)/(y-first)*floors),
      shaft?0x466477:east?0x62879e:0x537891,u,2);
    u+=n;
    k.beam(a,b,y-.47,.28,.52,0x344958);
    k.beam(a,b,y-.125,.326,.182,silver);
    if(!shared){
      k.beam(a,b,first-.214,.221,.315,slate);
      k.beam(a,b,first-.284,.27,.067,steel);
    }
    if(shaft){
      for(let j=0;j<floors;j++){
        const H=first+j*(y-first)/floors;
        if(H<low)continue;
        k.beam(f(0,.061),f(L,.061),H,.21,.385,j%8===0?ink:fin);
        if(H>145&&i===0)k.face(k.lights,f(.22,.185),f(L-.22,.185),H+.42,.144,0xffd38e);
      }
    }
    // Tall fins extend beyond the transparent corner bays. Their open
    // lower edge exposes the two-storey lobby and bronze round columns.
    const flutes=(east&&i===6)||(!shaft&&!east&&i===0);
    const pitch=flutes?L/6:L/n;
    for(let j=0;j<=(flutes?6:n);j++){
      const s=j*pitch;
      const deep=flutes?.61:j%4===0?.22:.123;
      const h=flutes?.33:.112;
      k.beam(f(s,.011),f(s,deep),flutes?first:low,h,y-(flutes?first:low),flutes?0xaca999:0x415568);
      if(flutes)k.beam(f(s,deep),f(s,deep+.088),first,.35,y-first,0xe2d7bd);
      if(j%2===0&&!shared){
        k.tube(f(s,.1),f(s,.1),.07,first,.065,steel);
        k.beam(f(s,.015),f(s,.316),1.34,.086,9.52,fin);
      }
    }
    if(flutes){
      for(let j=0;j<5;j++){
        const s=j*.59;
        k.face(r.panes,f(L,.08+s),f(L-2.78+s,.08+s),first, y-first-j*.54,0x6098ac);
        const p=f(L-2.78+s,.08+s);
        k.tube(p,p,first,y-j*.54,.082,fin);
        k.beam(f(L,.08+s),p,first-.092,.13,.1,slate);
      }
    }
  });
  k.floor(ring,y,0x778082,k.solid);
}

function crown(ctx){
  const {k,r}=ctx;
  const deck=177.48,service=182.6;
  // Sloping glass vanes on the high wing and on the inner service core.
  blade(ctx,w[3],w[4],deck,bankTop,182.8);
  blade(ctx,w[6],w[1],deck,183.48,196.44);
  blade(ctx,w[7],w[0],service,184.03,194.66);
  blade(ctx,e[2],e[5],bankEastTop-4.88,bankEastTop,bankEastTop+4.7);
  const well=insideScale(core,.795);
  k.block(well,service,2.51,0x627079);
  loop(k,well,service+2.51,.13,.215,silver);
  const westRoof=insideScale([w[2],w[3],w[4],w[5]],.76);
  k.block(westRoof,deck,.78,0x6a757f);
  for(let i=0;i<4;i++){
    const a=mix(westRoof[1],westRoof[2],(i+.7)/5),b=mix(westRoof[0],westRoof[3],(i+.7)/5);
    k.beam(a,b,deck+.76,4.38,1.64,0x535d65);
    for(let j of [.27,.73]){
      const p=mix(a,b,j);
      k.tube(p,p,deck+2.39,deck+2.52,1.72,steel,k.solid,16);
      k.tube(p,p,deck+2.41,deck+2.55,1.44,ink,k.solid,16);
    }
  }
  const high=frame(w[7],w[0]);
  // A shallow illuminated backing keeps the red letters legible against
  // the window reflections. Small vents beneath the upper caps are visible
  // from the Shanghai Tower side.
  for(let j=0;j<8;j++)k.beam(high(.31,.108),high(high.lengthM-.31,.108),171.83+j*.196,.31,.081,fin);
  const letters=centered(w[7],w[0]);
  k.sign(letters(-12.7,.39),letters(12.7,.39),175.04,5.35,0,0xf22c39);
  k.sign(letters(-9.6,.39),letters(9.6,.39),173.65,1.14,1,0xffd1c5);
  for(const [a,b] of [[w[1],w[2]],[w[3],w[4]],[w[4],w[5]]]){
    const f=frame(a,b);
    for(let i=0;i<3;i++)k.face(r.wood,f(.35,.021),f(f.lengthM-.35,.021),deck-5.7+i*1.72,.137,0xd1ba86);
  }
}

function podium(ctx){
  const {k,r,walls}=ctx,y=bankRetailTop;
  const ring=bankPodium;
  edges(ring,(a,b,i)=>{
    if(i===1)return;
    const f=frame(a,b),L=f.lengthM,n=Math.max(1,Math.round(L/1.76));
    glassWall(r,f,0,L,.06,6.34,n,1,0x577584,74,0);
    glassWall(r,f,0,L,6.34,y-.56,n,4,0x5c7482,74,1);
    for(let j=0;j<=n;j++){
      const s=L*j/n;
      k.beam(f(s,.03),f(s,.217),.13,.105,y-.49,0x504745);
    }
    for(let v=0;v<5;v++){
      const h=6.27+4.4*v;
      k.beam(a,b,h-.311,.47,.78,v===4?0xb8a883:0x876b56);
      k.face(k.lights,f(.08,.251),f(L-.08,.251),h-.41,.077,0xfad792);
    }
  });
  k.floor(ring,y,0x565f69,k.solid);
  loop(k,ring,y-.28,.37,.39,white);
  const panel=insideScale(ring,.895);
  k.floor(panel,y+.067,0x344759,k.solid);
  const entrance=centered(ring[0],ring[1],15.15);
  lobby(ctx,entrance,11.04,5.64,.24);
  canopyGrid(ctx,entrance,-6.26,6.26,7.51,5.28,true);
  walls.push({ring,height:y,base:.06});
}

export function eastAsiaTower(ctx){
  const {k,walls}=ctx;
  wing(ctx,west,177.48,38,'west');
  wing(ctx,core,182.6,39,'core');
  wing(ctx,e,bankEastTop-4.88,30,'east');
  crown(ctx);podium(ctx);
  const entrance=centered(w[0],w[1]);
  lobby(ctx,entrance,14.97,11.14,.15,0x6f7371);
  canopyGrid(ctx,entrance,-7.45,7.45,6.37,5.86,true);
  for(const side of [-1,1]){
    const p=entrance(side*7.05,1.32);
    k.tube(p,p,.097,11.61,.657,0x6b5d51,k.solid,18);
    k.tube(p,p,10.97,11.62,.712,0x393f42,k.solid,18);
  }
  k.sign(entrance(-6.13,.436),entrance(6.13,.436),6.83,1.26,2,white);
  k.beam(entrance(-7.47,6.39),entrance(7.47,6.39),5.59,.22,.537,0x494944);
  k.sign(entrance(-3.72,6.518),entrance(3.72,6.518),5.654,.416,2,white);
  const back=centered(w[6],w[7]);
  lobby(ctx,back,8.11,8.47,.158);
  canopyGrid(ctx,back,-4.27,4.27,7.43,5.42,true);
  for(const [ring,height] of [[west,bankTop],[core,194.66],[e,bankEastTop+4.7]])walls.push({ring,height,base:0});
}
