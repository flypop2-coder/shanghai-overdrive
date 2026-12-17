import {frame,pt,len,circle} from './pujiang-detail.js';
import {linear} from './city-geometry.js';

// Moorings are set out relative to the two shorelines. The craft are
// representative marina traffic, so no vessel names or registrations.
const teak=0x956b4a,gunmetal=0x343d42,cream=0xe8e7df;
function pontoon(k,a,b,w=2.2){
  const f=frame(a,b),l=f.lengthM;
  k.beam(a,b,-.42,w,.59,gunmetal);
  k.beam(a,b,.17,w-.12,.06,teak);
  for(let s=.1;s<l;s+=1.31)k.beam(f(s,-w*.46),f(s,w*.46),.231,.023,.008,0x583e2c);
  for(let s=.39;s<l;s+=10.46){
    const p=f(s,-w*.38);
    k.box(p,.228,.14,.14,.55,0x514d43);
    k.box(p,.78,.15,.15,.09,0xe1dcd4);
  }
}

function yacht(k,a,b,blue=false){
  const axis=frame(a,b),l=axis.lengthM,w=l*.134,h=Math.min(1.5,l/14);
  const p=(s,d)=>axis(l*s,w*d),v=(s,d,y)=>pt(p(s,d),y*h);
  const hull=blue?0x2a4257:cream,glass=linear(0x1c343e);
  const frames=[[0,.82,.82],[.085,.98,.91],[.38,1,.98],[.67,.95,1.07],[.84,.72,1.16],[.95,.33,1.27],[1,.017,1.31]];
  for(let i=1;i<frames.length;i++){
    const [s,d,y]=frames[i-1],[t,e,Y]=frames[i];
    k.solid.quad(v(s,-d,y),v(s,d,y),v(t,e,Y),v(t,-e,Y),linear(cream));
    for(const side of [-1,1]){
      const u=side*d,r=side*e;
      k.solid.quad(v(s,u*.79,-.88),v(t,r*.79,-.88),v(t,r,Y-.09),v(s,u,y-.09),linear(hull));
      k.solid.quad(v(s,u,y-.09),v(t,r,Y-.09),v(t,r,Y),v(s,u,y),linear(0xaaa9a0));
      if(i===2||i===3)k.solid.quad(v(s,u,.51),v(t,r,.57),v(t,r,.73),v(s,u,.68),glass);
      if(i>2){
        const q=p(s,u),z=p(t,r);
        k.tube(q,z,y*h+.59,Y*h+.59,.029,cream);
        k.tube(q,q,y*h,y*h+.59,.022,cream);
      }
    }
  }
  k.face(k.solid,p(0,-.82),p(0,.82),-.59,.59+.82*h,hull);
  k.beam(p(-.026,0),p(.078,0),.34*h,w*1.45,.115*h,teak);
  function cabin(s,t,y,top,d,slant){
    const corners=(front,rear,r,z)=>[v(rear,r,z),v(front,r,z),v(front,-r,z),v(rear,-r,z)];
    const base=corners(t,s,d,y),trim=corners(t-.022,s,d,y+.28),roof=corners(t-slant,s+.032,d*.82,top);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      k.solid.quad(base[i],base[j],trim[j],trim[i],linear(cream));
      k.solid.quad(trim[i],trim[j],roof[j],roof[i],glass);
    }
    k.beam(p(s-.035,0),p(t-slant+.024,0),top*h-.02,d*1.86*w,.13*h,cream);
    for(const side of [-1,1]){
      for(const fraction of [0,.31,.64,1]){
        const bottom=p(s+fraction*(t-.022-s),d*side*1.01),up=p(s+.032+fraction*(t-slant-s-.032),side*d*.84);
        k.tube(bottom,up,(y+.27)*h,top*h,.058,cream);
      }
      k.face(k.lights,p(s+.04,side*d*.98),p(s+.09,side*d*.98),(y+.58)*h,.083*h,0xeac88e);
    }
  }
  cabin(.146,.822,.93,2.26,.81,.176);
  if(l>18)cabin(.273,.608,2.37,3.32,.64,.095);
  const top=(l>18?3.45:2.39)*h;
  k.tube(p(.372,0),p(.34,0),top,top+1.03,.081,cream);
  k.beam(p(.34,-.35),p(.34,.35),top+.9,.23,.15,cream);
  k.block(circle(p(.44,0),.21,8),top,.43,cream);
}

export function marina(k){
  // The long berth parallels the Zhiyang viewing platform.
  const berth=frame([414,-2728.2],[674.8,-2781.1]);
  pontoon(k,berth(14,2.1),berth(247,2.1),2.3);
  for(const [s,l,blue] of [[18,13],[36,16],[69,22,1],[96,16],[119,23],[152,16,1],[176,17],[201,14],[221,22]]){
    const d=4.65+l*.13;
    yacht(k,berth(s,d),berth(s+l,d),blue);
    for(const j of [s+.5,s+l-.5])k.tube(berth(j,2.6),berth(j,d-.82),.34,.8,.042,0x57534b);
  }
  // Finger pontoons tucked into the western excavated marina.
  pontoon(k,[794,-2914],[810,-2916]);
  pontoon(k,[821,-2908],[859,-2913]);
  for(const [x,z] of [[795,-2914],[809,-2915],[824,-2909],[841,-2911],[857,-2913]])
    pontoon(k,[x,z],[x+3.4,z+21],1.28);
  for(const [x,z,l] of [[801,-2912,14],[815,-2909,15],[832,-2907,16],[849,-2908,18]]){
    yacht(k,[x,z],[x+l*.18,z+l],x===815);
  }
}
