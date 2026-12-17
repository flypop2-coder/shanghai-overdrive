import * as T from 'three';
import {floorY,hotelLocation} from './peace-hotel-plan.js';

// Keep the lobby light independent of the exterior sun and the night probe.
// Position is measured on the architect's plan, so the veining and inlays
// continue across every triangle and across the five thresholds.
const stoneNoise=`
  float phRandom(vec2 p){
    vec3 a=fract(vec3(p.xyx)*.1031);
    a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
  }
  float phNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(phRandom(i),phRandom(i+vec2(1,0)),f.x),
      mix(phRandom(i+vec2(0,1)),phRandom(i+vec2(1)),f.x),f.y);
  }
  float marble(vec2 p){
    float v=phNoise(p*1.23);
    float c=phNoise(p*3.3+v*.87);
    float line=abs(fract(p.x*.41+p.y*.27+.52*v+.13*c)-.5);
    return .94+.078*v+.063*c-.11*(1.-smoothstep(.0,.051,line));
  }
`;
export function hotelMaterial(type) {
  const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
  m.name='和平饭店 · '+type;
  m.customProgramCacheKey=()=>'peace-hotel-'+type;
  if(type==='灯饰')return m;
  m.onBeforeCompile = shader=>{
    shader.vertexShader='varying vec3 lobbyPos,lobbyNormal,lobbyEye;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      lobbyPos=position;
      lobbyNormal=mat3(modelMatrix)*normal;
      lobbyEye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;`);
    shader.fragmentShader='varying vec3 lobbyPos,lobbyNormal,lobbyEye;\n'+stoneNoise+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 p=lobbyPos;
      float height=p.y-.72;
      float atrium=1.-smoothstep(7.,12.,distance(p.xz,vec2(0.,-25.)));
      float pool=.5+.5*cos(p.z*1.65+p.x*.36);
      float roomLight=smoothstep(.05,1.,abs(dot(lobbyNormal,vec3(.41,.62,.67))));
      float lowLight=.56+.23*roomLight+.18*pool;
      float cornice=exp(-pow(abs(height-5.26)*1.45,2.));
      float chin=1.-.4*smoothstep(6.,7.5,height);
      vec3 field=mix(vec3(1.09,.83,.60),vec3(1.19,.99,.8),atrium);
      float shade=mix(.54,1.,smoothstep(0.,1.15,height))*(1.-.26*smoothstep(6.8,8.1,height));
      ${type==='铜饰' ? `
      vec3 n=normalize(lobbyNormal);
      vec3 v=normalize(lobbyEye);
      vec3 r=reflect(-v,n);
      float bands=pow(abs(cos(r.x*8.+r.z*4.3+r.y*2.)),12.);
      outgoingLight=outgoingLight*(.34+1.3*bands+max(0.,r.y)*.77)
        +vec3(.61,.45,.26)*pow(max(0.,r.y),9.);
      ` : `
      vec2 uv=vec2(p.x+p.z,p.y);
      float vein=marble(uv);
      outgoingLight*=field*shade*vein*(lowLight*chin+.15*atrium+.22*cornice);
      float rim=pow(1.-abs(dot(normalize(lobbyNormal),normalize(lobbyEye))),4.);
      outgoingLight+=rim*.046*field;
      `}
      #include <opaque_fragment>`);
  };
  return m;
}

// Reflection pass includes only the indoor batches. The reflected scene
// uses shared buffers and a mirrored world transform, no second city render.
export function marbleFloor(room) {
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false});
  const mirror={value:null}, amount={value:0};
  mat.name='和平饭店 · 水磨大理石地坪';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{polish:mirror,polishStrength:amount});
    shader.vertexShader='varying vec2 plan; varying vec4 projected;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`#include <project_vertex>
      plan=vec2(position.x,-position.z); projected=gl_Position;`);
    shader.fragmentShader='varying vec2 plan; varying vec4 projected; uniform sampler2D polish; uniform float polishStrength;\n'+stoneNoise+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 p=plan-vec2(0.,25.);
        vec2 d=abs(p);
        float edge=max(max(d.x,d.y),(d.x+d.y)*.70710678);
        float theta=atan(p.y,p.x);
        float spoke=length(p)*abs(sin(mod(theta,.78539816)-.39269908));
        float pitch=clamp(length(fwidth(p)),.003,.10);
        float atrium=1.-smoothstep(7.31,7.41,edge);
        float lanes=min(min(abs(plan.x),abs(plan.x-22.3)),abs(plan.x+23.));
        float inset=min(lanes,abs(p.y+p.x*.196));
        float border=mix(abs(inset-2.42),min(abs(edge-6.93),min(abs(edge-1.7),spoke)),atrium);
        float black=(1.-smoothstep(.035,.048+pitch,border))+
          (1.-smoothstep(.009,.015+pitch,abs(border-.115)));
        float brass=1.-smoothstep(.012,.018+pitch,abs(border-.071));
        vec2 cell=(p+.34)/1.12;
        vec2 joinLine=abs(fract(cell+.5)-.5);
        float joint=(1.-smoothstep(0.,.004+pitch,min(joinLine.x,joinLine.y)))*.14*max(.1,1.-pitch*18.);
        vec3 slab=vec3(.78,.681,.558)*(.96+.08*phRandom(floor(cell)))*marble(p*.88);
        slab*=1.-joint;
        vec3 base=mix(slab,vec3(.094,.048,.031),min(1.,black));
        base=mix(base,vec3(.555,.337,.142),brass*.78);
        vec3 reflection=texture2D(polish,.5+.5*projected.xy/projected.w).rgb;
        float occlusion=mix(.74+.14*cos(plan.y*1.64),1.,atrium)*mix(.36,1.,smoothstep(1.16,2.36,length(p)));
        float edgeShadow=smoothstep(2.12,3.12,inset)*(1.-atrium);
        if (lanes<3.22) occlusion*=1.-.21*edgeShadow;
        float carpet=1.-smoothstep(4.13,4.24,length((plan-vec2(-12.5,12.75))*vec2(1.04,1.29)));
        float rugRadius=length((plan-vec2(-12.5,12.75))*vec2(1.04,1.29));
        float stitch=smoothstep(.63,.82,cos(34.*rugRadius));
        vec3 wool=mix(vec3(.128,.026,.017),vec3(.52,.278,.084),stitch*.42);
        base=mix(base,wool,carpet);
        outgoingLight=mix(base*occlusion,reflection,polishStrength*(.25+.15*atrium)*(1.-.94*carpet));
        #include <opaque_fragment>`);
  };
  let target,reflection;
  mat.onBeforeRender=(renderer,scene,camera)=>{
    amount.value=0;
    const {x,y,z}=camera.position;
    if(y<floorY || y>10 || renderer.getRenderTarget() || !hotelLocation(x,z))return;
    if(!target){
      const small=window.matchMedia('(pointer: coarse)').matches;
      target=new T.WebGLRenderTarget(small?256:448,small?160:272,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
      mirror.value=target.texture;
      reflection=new T.Scene();
      reflection.background=new T.Color(0x957754);
      const ghost=new T.Group();
      ghost.position.set(room.position.x,2*floorY,room.position.z);
      ghost.rotation.copy(room.rotation);ghost.scale.y=-1;
      for(const mesh of room.children)if(mesh.userData.polishedImage)
        ghost.add(new T.Mesh(mesh.geometry,mesh.material));
      reflection.add(ghost);
    }
    const auto=renderer.shadowMap.autoUpdate, pending=renderer.shadowMap.needsUpdate;
    try {
      renderer.shadowMap.autoUpdate=renderer.shadowMap.needsUpdate=false;
      renderer.setRenderTarget(target);
      renderer.render(reflection,camera);
      amount.value=.83;
    } finally {
      renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=pending;
    }
  };
  mat.addEventListener('dispose',()=>target?.dispose());
  return mat;
}

