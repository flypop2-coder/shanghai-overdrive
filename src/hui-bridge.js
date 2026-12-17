import {CatmullRomCurve3,Vector3,DoubleSide,ShaderMaterial,MeshLambertMaterial} from 'three';
import {Batch,linear} from './city-geometry.js';
import {pt,frame,mix} from './pujiang-detail.js';
import {bridgeRuns} from './taigong-site.js';

// A path is parametrised by survey knots in plan, with piecewise elevations.
// Use a shared frame for the deck, bent aluminium fascia and guard collision.
export function bridgeCurve(rows){
  const path=new CatmullRomCurve3(rows.map(([x,z])=>new Vector3(x,0,z)));
  path.arcLengthDivisions=550;
  const s=path.getLengths(80*(rows.length-1));
  const length=s.at(-1);
  function at(d){
    const t=path.getUtoTmapping(Math.max(0,Math.min(1,d/length)));
    const p=path.getPoint(t),v=path.getTangent(t);
    const i=Math.min(rows.length-2,Math.floor(t*(rows.length-1)));
    let y=rows[i][2]+(rows[i+1][2]-rows[i][2])*(t*(rows.length-1)-i);
    if(rows===bridgeRuns[1]){
      // Match both cycle-lane elevations across the shared fork footprint.
      // A linear grade up to the final knot left a 31 cm step at the joint.
      const u=d/length;
      y=rows[0][2]+(rows.at(-1)[2]-rows[0][2])*u*u*(3-2*u);
    }
    return {f:a=>[p.x-a*v.z,p.z+a*v.x],y,d};
  }
  return {at,length};
}
const white=linear(0xedebe4),steel=linear(0x787d81);
function rail(k,batch,a,b,side,w){
  const u=a.f(w*side),v=b.f(w*side),h=a.y,H=b.y;
  const uv=[[a.d,0],[b.d,0],[b.d,1],[a.d,1]];
  k.walls.quad(pt(u,h-.23),pt(v,H-.23),pt(v,H+1.18),pt(u,h+1.18));
  k.solid.quad(pt(u,h-.44),pt(v,H-.44),pt(v,H+.12),pt(u,h+.12),white);
  batch.quad(pt(u,h+.11),pt(v,H+.11),pt(v,H+1.17),pt(u,h+1.17),white,uv);
  k.tube(u,v,h+1.175,H+1.175,.065,0xb6b7b1,k.solid,5);
  const A=a.f(side*(w-.08)),B=b.f(side*(w-.08));
  k.lights.quad(pt(A,h+.094),pt(B,H+.094),pt(B,H+.137),pt(A,h+.137),linear(0xffda97));
}
function leg(k,curve,d,west,buildings){
  const {f,y}=curve.at(d);
  if(y<1.19)return;
  const u=f(west?-1.44:1.47),v=f(west?.61:1.75);
  const P=frame(u,v),L=P.lengthM;
  const rect=(x,r,b)=>[[x-r,-b],[x-r,b],[x+r,b],[x+r,-b]].map(q=>P(...q));
  const foot=rect(0,.27,.44),head=rect(L,.5,.84);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    k.solid.quad(pt(foot[i],.02),pt(foot[j],.02),pt(head[j],y-.36),pt(head[i],y-.36),white);
  }
  const a=f(-1.97),b=f(1.97);
  k.beam(a,b,y-.59,1.36,.21,0x777b7f);
  k.tube(v,west?b:a,y-.91,y-.55,.17,0xcacaca);
  if(west){
    for(let j=0;j<5;j++)k.beam(P(-.77+j*.108,-1.65),P(-.77+j*.108,1.65),.48,.097,.083,0x9b6940);
    for(const s of [-1,1])k.beam(P(-.75,s*1.28),P(.2,s*1.28),.05,.14,.46,0x8e8b82);
  }
  buildings.push({ring:foot,base:0,height:y-.46});
}
// At each split the surveyed centrelines meet at one point. Offsetting
// them independently would lay two full widths of asphalt on top of one
// another. Loft the two halves from a shared edge to the separate ramps.
function transition(start,end,before,after){
  const length=Math.hypot(start[0]-end[0],start[1]-end[1]);
  const tangent=(a,b)=>mix(a,b,length/Math.hypot(a[0]-b[0],a[1]-b[1])/3);
  const p=tangent(start,before),q=tangent(end,mix(end,after,-1));
  return t=>{
    const mid=mix(p,q,t);
    return mix(mix(mix(start,p,t),mid,t),mix(mid,mix(q,end,t),t),t);
  };
}
export function bridgeSections(curves=bridgeRuns.map(bridgeCurve)){
  const cuts=[[6.4,4.05],[6.4,4.05],[0,0],[17.4,0],[17.4,0]];
  const runs=curves.map(({at,length},i)=>{
    const [a,b]=cuts[i],n=Math.ceil((length-a-b)/1.47);
    return Array.from({length:n+1},(_,j)=>at(a+(length-a-b)*j/n));
  });
  function fork(i,j,reverse,base){
    const end=reverse?-1:0;
    const a=runs[i].at(end),b=runs[j].at(end);
    const split=mix(a.f(-2),b.f(2),.5);
    const d=cuts[i][reverse?1:0],n=Math.ceil(d/.85);
    const next=r=>runs[r].at(reverse?-2:1);
    const seamAt=transition(base.mid,split,base.ahead,mix(next(i).f(-2),next(j).f(2),.5));
    for(const [run,side] of [[i,1],[j,-1]]){
      const q=runs[run].at(end),p=q.f(2*side);
      const origin=base.outer(side);
      const ahead=base.ahead.map((v,h)=>origin[h]+v-base.mid[h]);
      const edgeAt=transition(origin,p,ahead,next(run).f(2*side));
      const frames=Array.from({length:n+1},(_,k)=>{
        const u=k/n;
        const edge=edgeAt(u),seam=seamAt(u);
        return {f:r=>mix(seam,edge,.5+r*side/4),y:base.y+((a.y+b.y)/2-base.y)*u,
          d:q.d+(reverse?1:-1)*d*(1-u),shared:k<n};
      });
      runs[run]=reverse?runs[run].slice(0,-1).concat(frames.reverse()):frames.concat(runs[run].slice(1));
    }
  }
  const common=(f,g)=>({outer:side=>f.f(3*side),mid:f.f(-.11),
    ahead:mix(f.f(-.11),g.f(-.11),-1),y:f.y});
  const [x,z,y]=bridgeRuns[0][0];
  fork(0,1,false,{outer:s=>[x+.4*s,z+2.45*s],mid:[x,z],ahead:[x+1,z-.16],y});
  fork(0,1,true,common(runs[2][0],runs[2][1]));
  fork(3,4,false,common(runs[2].at(-1),runs[2].at(-2)));
  return runs;
}
export function huiBridge(k,buildings){
  const guard=new Batch(),asphalt=new Batch();
  const curves=bridgeRuns.map(bridgeCurve);
  for(const [index,sections] of bridgeSections(curves).entries()){
    const curve=curves[index],L=curve.length;
    const common=index===2,cycle=index===0||index===3,w=common?3:2;
    const lane=(a,b,left,right,y,col,batch=asphalt)=>{
      batch.quad(pt(a.f(left),a.y+y),pt(b.f(left),b.y+y),pt(b.f(right),b.y+y),pt(a.f(right),a.y+y),col);
    };
    for(let j=0;j<sections.length-1;j++){
      const a=sections[j],b=sections[j+1];
      lane(a,b,-w,w,0,white,k.deck);
      lane(a,b,-w,w,-.42,steel,k.solid);
      if(common&&j%9===3){
        const q=a.f(0),f=frame(q,b.f(0));
        for(const d of [1.1,-1.35]){
          for(const s of [-1,1])k.beam(f(.27,d),f(.68,d+s*.25),a.y+.063,.083,.012,0xece9d0);
        }
      }
      if(common){
        lane(a,b,-w,-.11,.022,linear(0xb9433c));
        lane(a,b,-.11,w,.022,linear(0x525960));
      }else lane(a,b,-w,w,.022,linear(cycle?0x565d64:0xb9433c));
      if((common||cycle)&&j%3===1)lane(a,b,common?1.38:-.04,common?1.46:.04,.034,white);
      for(const side of [-1,1]){
        // The two crotches are open. Rails on the inner faces start only
        // once the lanes have physically separated.
        const inside=side===(cycle?-1:1);
        if(!common&&inside&&(a.shared||b.shared))continue;
        rail(k,guard,a,b,side,w);
      }
    }
    const stations=[[17,30,45,56],[10,21],[32,49,66],[13,24],[12,25]][index];
    for(const s of stations)if(s<L)leg(k,curve,s,index<2,buildings);
  }
  // Holes change diameter over the height of the panel. Fade below pixel
  // resolution to avoid moiré against the river in a distant view.
  return model=>{
    const night={value:0};
    const material=new ShaderMaterial({side:DoubleSide,uniforms:{night},
      vertexShader:`varying vec2 panel;
        void main(){panel=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 panel;uniform float night;
        void main(){
          vec2 cell=panel*vec2(14.,15.);
          float detail=1.-smoothstep(.22,.96,length(fwidth(cell)));
          cell.x+=.5*mod(floor(cell.y),2.);
          float hole=1.-smoothstep(.11+.22*panel.y,.17+.22*panel.y,length(fract(cell)-.5));
          if(detail*hole>.5&&night<.5)discard;
          float shine=.64-.23*panel.y+.27*hole*detail;
          vec3 color=mix(vec3(.79,.804,.82)*(1.-.16*panel.y),vec3(1.,.74,.46)*shine,night);
          gl_FragColor=vec4(color,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});
    const pathMaterial=new MeshLambertMaterial({side:DoubleSide,vertexColors:true});
    const deck=asphalt.mesh(pathMaterial);
    deck.receiveShadow=true;deck.name='汇之桥 · 跑步与骑行道';model.group.add(deck);
    const mesh=guard.mesh(material);
    mesh.name='汇之桥 · 渐变穿孔铝板';model.group.add(mesh);
    const release=model.release,change=model.setNight;
    model.release=()=>{pathMaterial.dispose();material.dispose();release();};
    model.setNight=v=>{change(v);pathMaterial.emissive.setHex(v?0x372825:0);night.value=Number(!!v);};
  };
}
