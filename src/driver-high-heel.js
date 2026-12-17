import * as T from 'three';
import { leftLastOffset } from './driver-season-shoes.js';

// A left ankle boot. Metric heel height is independent of foot length.
// At the ball the outsole touches the road; the arch is unsupported.
export function buildHighHeel({patch,vec,add,curve,cord}){
  const tau=2*Math.PI,lerp=T.MathUtils.lerp,step=T.MathUtils.smoothstep;
  const palette={
    patent:new T.MeshPhysicalMaterial({color:0x201e24,roughness:.34,clearcoat:.47,clearcoatRoughness:.23}),
    welt:new T.MeshStandardMaterial({color:0x3f2422,roughness:.56}),
    metal:new T.MeshStandardMaterial({color:0xd2ae7c,roughness:.31,metalness:.75}),
    sole:new T.MeshStandardMaterial({color:0x171617,roughness:.73}),
    liner:new T.MeshStandardMaterial({color:0x281f22,roughness:.95}),
  };
  for(const m of Object.values(palette))m.side=T.DoubleSide;
  const widths=[[0,0],[.025,.45],[.09,.68],[.2,.74],[.34,.69],[.47,.8],[.62,1],[.71,.96],[.81,.74],[.96,.29],[1,0]];
  function outline(u){
    const t=.5+.5*Math.sin(u*tau),side=Math.cos(u*tau)>=0?1:-1;
    const width=curve(widths,t);
    const arch=.006*Math.max(0,1-((t-.495)/.149)**2)**2;
    const x=.047*(width*side+leftLastOffset(t,side)*step(t,0,.12))+arch;
    const rise=.085*(1-step(t,.155,.656))+.011*step(t,.784,1);
    return vec(x,rise,.252*t);
  }
  function shaft(u,t){
    const a=tau*u;
    return vec((.036+.004*t+.002*Math.cos(t*6.28))*Math.cos(a),
      lerp(.151-.015*Math.sin(a),.246-.005*Math.sin(a),t),
      .054+(.046-.005*t)*Math.sin(a)-.004*t);
  }
  function upper(u,v){
    const p=outline(u),t=p.z/.252;
    const rows=[p.clone().add(vec(0,.007,0)),
      vec(p.x*1.005,p.y+lerp(.025,.013,step(t,.77,1)),p.z*.985+.001),
      vec(p.x*.96,p.y+.043-.022*step(t,.59,1),p.z*.90+.005),
      vec(p.x*.85,lerp(.142,.055,step(t,.17,1)),p.z*.68+.008),
      shaft(u,0),shaft(u,.28),shaft(u,.68),shaft(u,1)];
    return new T.CatmullRomCurve3(rows).getPoint(v);
  }
  add('patent',patch(25,48,upper));
  add('sole',patch(2,48,(u,v)=>outline(u).add(vec(0,.007*v,0))));
  add('sole',patch(1,48,(u,v)=>{const p=outline(u);p.x*=v;return p;}));
  const edge=(f,n=48)=>Array.from({length:n+1},(_,i)=>f(i/n));
  cord('welt',edge(u=>outline(u).add(vec(0,.006,0))),.0013);
  add('liner',patch(5,48,(u,v)=>{
    const p=shaft(u,1);p.x*=1-.24*v;p.z=lerp(p.z,.05,.24*v);p.y-=.018*v;return p;
  }));
  cord('patent',edge(u=>shaft(u,1)),.0016);
  // An inset collar, rear seam and medial zip follow the same last.
  cord('welt',edge(t=>shaft(.75,t),15),.0012);
  cord('metal',edge(t=>shaft(.516,t*.96).add(vec(-.001,0,0)),18),.0009);
  const tab=shaft(.516,.95);
  cord('metal',[tab,tab.clone().add(vec(-.004,-.004,0)),tab.clone().add(vec(-.005,-.022,-.003))],.0018);
  // Flared heel seat tapering down to the contact pad.
  const heel=(u,v)=>{
    const r=.0065+.018*v**4+.002*step(v,.5,1);
    return vec(r*Math.cos(u*tau),.085*v,.04-.009*v+.93*r*Math.sin(u*tau));
  };
  add('patent',patch(14,24,heel));
  add('sole',patch(1,24,(u,v)=>heel(u,0).lerp(vec(0,0,.04),v)));
  cord('metal',edge(u=>heel(u,.079),24),.0009);
  return palette;
}
