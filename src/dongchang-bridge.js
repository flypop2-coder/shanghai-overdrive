import {pt,mix,len} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {track,trackY,trackSection,southernRun,southRunY,quay,aboveFerry,landingY} from './dongchang-layout.js';
import {samples,join,band,wall,trackPaint,red,black,stripe,concrete,steel} from './dongchang-deck.js';

const between=(s,a,b)=>s>=a&&s<=b;
const openings=[[164.5,168.1],[169.8,179.9],[182.5,188.3]];
const gardens=[[71,76.7],[79.2,88.9],[90.4,95.9],[98.2,103.5],[105.7,111.2],[114,117]];
const cuts=[-144,-112,-96,-82,-62,-34,-19,-2,1,12,35,39,46,66,116,142.06,148.55,
  147,159,193,212,234,255,265,270,272,...openings.flat(),...gardens.flat()];
const stone=0xc3c1b9;

// Locate every strip on a single cross-section. The circular north ramp
// has one continuous deck. At the square a series of skylights separates
// the two girders, allowing light to reach the boarding hall below.
function cross(s){
  const row=trackSection(s),at=u=>track(s,u);
  return {...row,at,y:trackY(s),x:at(row.inner),A:at(row.divider),B:at(row.runner),z:at(row.outer)};
}
function promenade({k,plants,bridge:{fence,top}}){
  const rows=samples(track.start,track.end,1.42,[...track.knots,...cuts]);
  join(rows,(s,t,m)=>{
    const a=cross(s),b=cross(t),y=a.y,Y=b.y;
    const girder=m> -141&&m<338;
    const bit=(l,r,u,v,c,q=.0)=>band(top,l,r,u,v,y+q,Y+q,c);
    bit(a.x,b.x,b.A,a.A,black);
    const stairs=between(m,142.06,148.55);
    if(girder)fence(a.x,b.x,y,Y,-1,.84,!stairs);
    if(m>272){
      if(girder)fence(a.A,b.A,y,Y,1,.84,m>286&&m<330);
      band(k.solid,a.x,b.x,b.A,a.A,y-.818,Y-.818,steel);
      return;
    }
    bit(a.B,b.B,b.z,a.z,red);
    bit(a.at(a.runner-.051),b.at(b.runner-.051),b.at(b.runner+.051),a.at(a.runner+.051),stripe,.014);
    const open=between(m,1,46)||between(m,255,272);
    if(girder)fence(a.z,b.z,y,Y,1,.84,!open);
    const cut=!!openings.find(([u,v])=>between(m,u,v));
    const gap=(a.gap+b.gap)/2;
    if(cut){
      for(const [l,r,d] of [[a.A,b.A,1],[a.B,b.B,-1]])fence(l,r,y,Y,d);
      for(const [u,v] of openings){
        if(s===u)fence(a.A,a.B,y,y,-1);
        if(t===v)fence(b.A,b.B,Y,Y,1);
      }
    }else if(gap>.001){
      band(k.deck,a.A,b.A,b.B,a.B,y,Y,stone);
      const garden=gardens.find(([u,v])=>between(m,u,v));
      if(garden){
        const [u,v]=garden;
        const blade=(f,r,t)=>f.at(f.divider+f.gap*(.5+r*Math.sin(Math.PI*(t-u)/(v-u))**.64));
        const l=blade(a,-.372,s),r=blade(b,-.372,t),U=blade(b,.372,t),V=blade(a,.372,s);
        wall(k.solid,l,r,y,Y,.015,.39,concrete);
        wall(k.solid,V,U,y,Y,.015,.39,concrete);
        band(k.foliage,l,r,U,V,y+.36,Y+.36,0x75804c);
        for(let d=s;d<t;d+=.69){
          const q=mix(mix(l,V,.5),mix(r,U,.5),(d-s)/(t-s));
          plants.leaf(q,(y+Y)/2+.48,Math.min(.61,.2+.19*gap),.357,0x647d45);
        }
      }
    }
    if(girder){
      if(cut){
        band(k.solid,a.x,b.x,b.A,a.A,y-.819,Y-.819,steel);
        band(k.solid,a.B,b.B,b.z,a.z,y-.819,Y-.819,steel);
      }else band(k.solid,a.x,b.x,b.z,a.z,y-.819,Y-.819,steel);
    }
  });
  for(let s=track.start+1;s<track.end-.61;s+=1.118){
    const p=trackSection(s).centre;
    trackPaint(top,track,s,s+.338,p-.041,p+.041,trackY(s)+.013,trackY(s+.338)+.013,stripe);
  }
  // The raised recess between two windows has a short seat facing the river.
  for(const [s,t] of [[159,163],[189,192.3],[76.94,78.93],[95.99,97.85]]){
    const seat=d=>{
      const {divider,gap}=trackSection(d);return track(d,divider+gap*.5);
    };
    k.bench(seat(s),seat(t),trackY(s));
  }
}
function runRamp({k,bridge:{fence,top}}){
  const r=southernRun;
  const knots=samples(0,r.end,1.19,[...r.knots,8,18,63,72]);
  join(knots,(s,t,m)=>{
    const y=southRunY(s),Y=southRunY(t);
    trackPaint(top,r,s,t,-1.81,1.81,y,Y,red);
    trackPaint(k.solid,r,s,t,-1.81,1.81,y-.722,Y-.722,steel);
    if(m>7&&m<r.end-3)for(const d of [-1,1])
      fence(r(s,d*1.81),r(t,d*1.81),y,Y,d,.74,d>0||m>18&&m<72);
  });
}

function column(k,a,b,y,Y,rad,r2){
  const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
  const ring=(p,w)=>[-1,1].flatMap(j=>(j>0?[1,-1]:[-1,1]).map(i=>
    [p[0]+w*(j*Math.cos(angle)-i*Math.sin(angle)),p[1]+w*(i*Math.cos(angle)+j*Math.sin(angle))]));
  const r=ring(a,rad),s=ring(b,r2);
  for(let j=0;j<4;j++){
    const i=(j+1)%4;
    k.solid.quad(pt(r[j],y),pt(r[i],y),pt(s[i],Y),pt(s[j],Y),linear(j%2?0x99a2a5:0x899398));
  }
  if(y<1)k.block(r,y,Math.min(2,Y-y),0xffffff,k.walls);
}
function supports(k){
  // Keep the last leg before the turn on the straight girder. Below
  // the bend the same path enters the spiral at the lower level.
  for(const s of [-111,-89,-65,-46,-12,51,74,97,120,137,154,199,222,241,264,281,302,322]){
    const {inner,outer,divider}=trackSection(s);
    const d=s>272?0:(inner+outer)/2;
    const p=track(s,d),Y=trackY(s)-.81;
    const mid=Y*.43;
    column(k,p,p,.025,mid+.32,.293,.346);
    for(const side of [-1,1]){
      const v=s>272?divider-1:outer-.83;
      const target=track(s+(s<0?1.78:2.72)*side,side===1?v:inner+.86);
      column(k,p,target,mid,Y+.12,.265,.195);
    }
  }
  // A cluster of three adjoining Y-columns carries the enlarged span.
  // Their branches reach the two independent boxes beside the lightwell.
  const foot=quay(196.52,22.91);
  for(const [a,b,s,d] of [[-1.14,.14,171.4,-.32],[.07,-.43,176.74,9.76],[.97,.69,181.48,.06]]){
    const p=quay(196.52+a,22.91+b);
    column(k,p,p,.14,2.37,.414,.454);
    for(const sign of [-1,1])column(k,p,track(s+sign*4.02,d+sign*.69),1.93,aboveFerry-.73,.384,.304);
  }
  const island=quay.rect(193.26,20.7,199.96,25.93);
  k.block(island,.042,.267,concrete);
  k.floor(island,.318,0x607842,k.foliage);
  for(let i=0;i<4;i++){
    const a=island[i],b=island[(i+1)%4],n=Math.ceil(len(a,b)/1.34);
    for(let j=0;j<n;j++){
      const p=mix(a,b,j/n);
      k.beam(p,mix(p,foot,.018),.24,.069,.65,0x788476);
    }
    for(const h of [.52,.77])k.beam(a,b,h,.044,.048,0x858e86);
    k.face(k.walls,a,b,.08,1.1,concrete);
  }
  for(const s of [23,39,54,68]){
    const p=southernRun(s),Y=southRunY(s)-.66;
    if(Y>landingY)column(k,p,p,.09,Y,.308,.32);
  }
}

export function dongchangBridge(ctx){
  promenade(ctx);
  runRamp(ctx);
  supports(ctx.k);
}
