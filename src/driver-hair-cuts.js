import {BufferGeometry,DoubleSide,Float32BufferAttribute,MathUtils,MeshStandardMaterial,Uint16BufferAttribute} from 'three';

const {smoothstep:step,lerp,clamp}=MathUtils;
const {sin,cos,PI,abs}=Math;
const cuts=new Map();

// Metre-space guides on the cropped-trousers bind skull. One half shell
// runs from a sagittal part to the ear. Below the ear the front and back
// sheets split so neither has to run through the shoulder.
export function hairCut(style){
  if(cuts.has(style))return cuts.get(style);
  const bob=style==='bob', bangs=style==='bangs';
  const xyz=[],st=[],bones=[],weights=[],indices=[];
  function patch(cols,rows,side,point){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const [x,y,z,u,v]=point(i/cols,j/rows), k=xyz.length/3;
      xyz.push(x,y,z);
      st.push(u,v);
      // Keep fringe rigid to the skull. Short cuts swing with the head,
      // long tips settle progressively on the upper and lower torso.
      const head=step(y,bob?1.405:1.455,bob?1.51:1.56);
      const neck=(1-head)*step(y,1.36,1.50);
      const low=(1-head-neck)*(1-step(y,1.09,1.30));
      bones.push(4,3,2,1);
      weights.push(head,neck,1-head-neck-low,low);
      if(!i||!j)continue;
      const a=k-cols-2,b=a+1,c=k-1;
      if(side>0)indices.push(a,c,k,a,k,b);
      else indices.push(a,k,c,a,b,k);
    }
  }
  const split=.316, seam=bob?.010:-.004;
  for(const side of [-1,1]){
    function surface(s,t,front,ridge=0,extension=0){
      const phi=lerp(bob?.642:.654,PI,s);
      const angle=lerp(-.91,1.10,s);
      const u=Math.min(t,1), v=Math.max(0,t-1);
      // Normalize an arc between the part and the temple on an ellipsoid.
      const arc=sin(u*PI/2);
      const mx=sin(phi)*arc, my=cos(u*PI/2)*cos(angle), mz=cos(phi)*arc-(1-arc)*sin(angle);
      const r=1/Math.hypot(mx,my,mz);
      const wave=(sin(47*s+3*t+side)+.31*sin(132*s-7*t))*(1-step(s,.925,1));
      const relief=(.0014*wave+ridge)*step(t,0,.56);
      const part=seam*(1-step(s,.08,.72))*(1-step(t,0,.94));
      let x=part+side*mx*r*(.103+relief+.004*sin(PI*u));
      let z=.013+mz*r*(.107+relief+.017*sin(PI*u));
      let y=1.61+my*r*(.133+relief-.0023*(1-step(t,0,.125)));
      const hairline=(1-step(s,0,.205));
      y+=.009*sin(u*PI)*hairline;
      const curlIn=(1-step(s,.01,.185))*step(t,.51,1.14);
      z+=.006*sin(PI*u)*step(s,.015,.175)-.008*curlIn;
      x-=side*.003*curlIn;
      if(v>0){
        const f=clamp(s/split,0,1), b=clamp((s-split)/(1-split),0,1);
        if(bob){
          const curl=step(v,.32,1);
          x*=1+.086*sin(v*3.8)-.13*curl;
          z+=.023*curl*(.3-cos(phi))+.004*sin(4*v)*cos(phi);
          y-=(.125+.015*cos(4*s)+extension+.002*wave)*v;
        }else{
          const reach=bangs?.34:.465;
          y-=v*(reach+(front?-.024+.017*sin(f*PI):.019-.03*cos(b*PI))+.004*wave+extension);
          const fall=step(1.61-y,.006,.237);
          // The outer edge leaves the collar at a shallow angle. Tips
          // taper independently of the body or the selected shoe height.
          const bend=(bangs?.009:.004)*sin(v*8+side*.64+4*s)*step(v,0,.5)*(1-b);
          const tx=front?.052+.074*f+.006*v+.004*sin(v*6):.128*cos(b*PI/2);
          const tz=front?.111-.042*f+.016*sin(f*PI)-.019*v:-.083-.03*sin(b*PI/2)+.028*v;
          x=lerp(x,side*(tx+bend+.5*relief*(1-b)),fall);
          z=lerp(z,tz+(front?1:-1)*relief,fall);
        }
      }
      // Sweep above the ear then turn inward beneath the cheek. Keep
      // the outer canthus and the nose silhouette clear in profile.
      const ear=step(y,1.48,1.57)*(1-step(y,1.612,1.675))*(1-step(s,.04,.27));
      const chin=step(y,1.4,1.511)*(1-step(y,1.51,1.595))*(1-step(s,.015,.15));
      const drape=step(y,1.01,1.17)*(1-step(y,1.28,1.55));
      z-=(bob?.027:.023)*ear+.012*chin;
      x+=side*(.005*ear-.004*chin);
      if(!bob){
        const frontLock=1-step(s,.045,split);
        const end=step(v,.45,1);
        x+=drape*((bangs?.009:-.006)+side*(.005*sin(5*v+side)+.023*frontLock*end));
        y+=.028*frontLock*end*(.62+.35*cos(54*s+side))-.013*end*sin(s*16+side);
      }
      // Keep both sides of the back sheet coincident at the spine.
      x*=1-step(s,.985,1);
      return [x,y,z,side*(s*2.8+.038*sin(2.2*t+6*s)),t*.5];
    }
    for(const front of [true,false]){
      const start=front?0:split,end=front?split:1;
      const locks=front?10:16;
      patch(locks*2,42,side,(u,v)=>surface(lerp(start,end,u),v*2,front));
      // Overlapping tapered outer locks break up the hem and catch light
      // in separate bands. Keep the scalp closed under their roots.
      for(let k=0;k<locks;k++){
        const phase=k*8.68+side*2.78;
        const reach=(bob?.005:.021)*(.92+.58*sin(phase)+.35*cos(3.3*phase));
        patch(4,31,side,(u,v)=>{
          const t=.07+v*1.93;
          const width=(1.32+.31*sin(phase))*(1-.98*step(v,.72,1));
          const sweep=.28*sin(phase+v*5.7)*step(v,.4,1);
          const s=lerp(start,end,clamp((k+.5+sweep+(u-.5)*width)/locks,0,1));
          const raised=(.0002+.0015*sin(PI*u)+.0005*sin(phase))*step(v,.23,.63);
          return surface(s,t,front,raised,reach);
        });
      }
    }
    // Return the hairline into the temple to avoid seeing a cut paper edge.
    patch(4,30,side,(u,t)=>{
      const p=surface(0,1.7*t,true);
      const edge=u*(1-step(t,.53,.85));
      p[0]+=side*.012*edge*step(t,0,.43);
      p[1]-=.006*edge;
      p[2]-=.025*edge;
      p[3]-=.12*side*u;
      return p;
    });
    if(!bob){
      // A layer tucked at the nape fills the space between the parted
      // front lengths and the back curtain as they meet the shoulders.
      patch(18,16,side,(u,v)=>{
        const a=1.19+u*1.27;
        const radius=.094-.026*v;
        return [side*radius*sin(a),1.621-v*(.181+.033*u),.012+radius*cos(a),side*(.9+u),.4+.4*v];
      });
    }
    // Sweep finer strands from the part over the temple and around the ear.
    for(let k=0;k<8;k++)patch(4,34,side,(u,v)=>{
      const phase=1.81*k+side;
      const t=.24+v*(bob?1.66:1.33)+.032*v*sin(phase);
      const s=.009*k;
      const [x,y,z]=surface(s,t,true);
      const blend=step(t,.36,.92);
      const end=step(t,1,1.52);
      const w=(.005+.002*cos(phase))*(1-.96*step(v,.61,1));
      const bow=.005*sin(7*v+.41*k+side*.62);
      const px=x+side*blend*(bow+.003+.001*k-.016*end+w*(u*2-1));
      const pz=z-.012*(1-blend)+blend*(.0015*sin(PI*u)+.00085*k-.003+.005*end);
      return [px,y,pz,side*(.023*k+.062*u),.18+.54*v];
    });
    if(bangs){
      // Tuck a soft underlayer from the outer fringe into the temples.
      // The loose corner locks otherwise float in front of the ear in profile.
      patch(10,16,side,(u,v)=>{
        const x=(.031+.047*u)*(.78+.22*v);
        const y=lerp(1.693,1.646-.007*u-.051*step(u,.31,1),v);
        const z=.104+.025*step(v,0,.56)-x*x*7.15-.022*step(u,.57,1)*v;
        return [side*x,y,z,side*(.63+.29*u),v*.28];
      });
      // The layers of scalloped fringe follow the forehead. Separate
      // wisps grow from the same part but end above each eyelid.
      for(let k=0;k<35;k++){
        const f=(k+.34)/35,phase=k*8.11+side*4.3;
        const endY=1.635+.0021*sin(phase)+.0014*sin(phase*3.1)-.031*step(f,.68,1);
        patch(4,16,side,(u,v)=>{
          const width=(.0025+.0008*cos(phase))*(1-.86*step(v,.81,1));
          const x=side*(.064*f*(.60+.40*v)+.0016*sin(PI*v+phase)*v+.003*sin(f*11+2.5*v+side)+width*(u*2-1));
          const y=lerp(1.72-.012*f,endY,v);
          const z=.062+.063*sin(v*2.06)-x*x*6.55-.016*step(f,.67,1)*v+.0013*sin(phase)+.0015*sin(u*PI);
          return [x,y,z,side*(k+u*1.6)*.034,v*.29];
        });
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new Float32BufferAttribute(st,2));
  g.setAttribute('skinIndex',new Uint16BufferAttribute(bones,4));
  g.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
  g.setIndex(indices);
  g.computeVertexNormals();
  cuts.set(style,g);
  return g;
}

// UVs follow the comb direction. Project the strand tangent from its
// screen derivatives so both highlights travel when the head turns.
export function cutMaterial(strands){
  const m=new MeshStandardMaterial({color:0x19181a,roughness:.79,side:DoubleSide});
  if(!strands)return m;
  m.onBeforeCompile=shader=>{
    shader.uniforms.fibres={value:strands};
    shader.vertexShader='varying vec2 combUV;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n combUV=uv;');
    shader.fragmentShader='varying vec2 combUV; uniform sampler2D fibres;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      float s=combUV.x;
      float threads=(.17*cos(892.*s+.74*sin(s*165.))+.10*sin(s*483.))*clamp(1.-fwidth(s)*112.,0.,1.);
      float fibre=texture2D(fibres,vec2(s,1.-combUV.y)).r;
      float band=clamp(1.+threads+.12*sin(s*108.)+.12*sin(s*32.)+4.*(fibre-.04),.41,1.84);
      diffuseColor.rgb*=band;`).replace('#include <opaque_fragment>',`
      vec3 tangent=dFdx(vViewPosition)*dFdy(s)-dFdy(vViewPosition)*dFdx(s);
      tangent*=inversesqrt(max(dot(tangent,tangent),1e-18));
      vec3 ray=normalize(vViewPosition);
      vec3 windowLight=normalize(ray+vec3(-.56,.92,.48));
      float tilt=dot(tangent,windowLight);
      float facing=smoothstep(-.05,.87,dot(normal,windowLight));
      float spec=exp(-30.*tilt*tilt)*.013+exp(-6.*tilt*tilt)*.009;
      outgoingLight*=.77;
      outgoingLight+=spec*band*facing*vec3(.85,.9,1.);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=> 'driver-strand-flow-v1';
  return m;
}
