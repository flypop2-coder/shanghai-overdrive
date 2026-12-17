import {MeshStandardMaterial,DoubleSide} from 'three';
import {Batch,meshInto,linear} from './city-geometry.js';
import {pt} from './pujiang-detail.js';
import {lester as at} from './lester-site.js';

// Sixteen light modules on four reflective supports, in the vertical
// arrangement seen in the daytime garden photos. The night colours are
// an original slow gradient, independent of any specific festival show.
export function lesterLight({r,walls}){
  const light=new Batch();
  const s0=.238,d0=30.228;
  for(let i=0;i<4;i++){
    const x=s0+(i-1.5)*1.031;
    const f=(s,v=0)=>at(x+s,d0+v+.047*(1.5-i));
    const metal=(a,b,y,h,color)=>r.mirror.quad(pt(a,y),pt(b,y),pt(b,y+h),pt(a,y+h),linear(color));
    metal(f(-.113,.071),f(.113,.071),.131,5.734,0x61706b);
    metal(f(-.113,-.091),f(.113,-.091),.131,5.734,0x81857c);
    for(const t of [-1,1])metal(f(t*.113,-.091),f(t*.113,.071),.131,5.734,0xb9babb);
    for(let j=0;j<4;j++){
      const y=1.44+j*1.142,h=1.114,w=[.307,.292,.235,.17][j];
      const u=i+j*4,a=f(-w,.117),b=f(w,.117);
      light.quad(pt(a,y),pt(b,y),pt(b,y+h),pt(a,y+h),linear(0x7c878e),[[u,0],[u+1,0],[u+1,1],[u,1]]);
      metal(f(-w,-.146),f(w,-.146),y,h,0xc7cdd2);
      for(const t of [-1,1])metal(f(w*t,-.146),f(w*t,.113),y,h,0x9da7a9);
      for(const H of [y,y+h])r.mirror.quad(pt(a,H),pt(b,H),pt(f(w,-.147),H),pt(f(-w,-.147),H),linear(0xdad6ce));
    }
  }
  walls.push({ring:at.rect(s0-1.876,d0-.194,s0+1.876,d0+.194),base:.15,height:6.069});
  return model=>{
    const mat=new MeshStandardMaterial({side:DoubleSide,metalness:.43,roughness:.26,vertexColors:true});
    const mesh=meshInto(model.group,light,mat);
    mesh.name='雷士德花园 · 16 个灯光模块';
    const night={value:0},phase={value:0};
    mat.customProgramCacheKey=()=>'lester-garden-display';
    mat.onBeforeCompile=shader=>{
      shader.uniforms.lightEvening=night;shader.uniforms.lightTime=phase;
      shader.vertexShader='varying vec2 displayUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ndisplayUV=uv;');
      shader.fragmentShader='uniform float lightEvening,lightTime;varying vec2 displayUV;\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float n=floor(displayUV.x);
        vec2 p=fract(displayUV);
        vec2 q=vec2(mod(n,4.),floor(n/4.))+p;
        vec3 ray=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
        vec3 surface=inverseTransformDirection(normal,viewMatrix);
        vec3 reflection=reflect(-ray,surface);
        float sky=smoothstep(-.29,.33,reflection.y-.18*sin(reflection.x*27.));
        diffuseColor.rgb*=mix(vec3(.16,.21,.16),vec3(.56,.66,.72),sky);
        vec3 bands=vec3(.5)+.5*cos(vec3(1.,-1.1,2.1)*lightTime+
          vec3(q.x*1.35+q.y*2.561,q.y*.93-q.x*2.05+1.75,q.x*1.77+q.y*.97-1.65));
        float fade=smoothstep(.0,.034,min(min(p.x,1.-p.x),min(p.y,1.-p.y)));
        float alpha=.4+.6*sin(q.x-q.y+lightTime*.616)*sin(q.x-q.y+lightTime*.616);
        totalEmissiveRadiance+=lightEvening*fade*(vec3(.12,.025,.085)+bands*bands*alpha*1.32);`);
    };
    mesh.onBeforeRender=()=>{if(night.value)phase.value=(performance.now()*.000369)%10000;};
    const change=model.setNight,dispose=model.release;
    model.setNight=value=>{change(value);night.value=Number(!!value);};
    model.release=()=>{mat.dispose();dispose();};
  };
}
