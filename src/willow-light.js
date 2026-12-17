import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RGBAFormat} from 'three';
import {edges,frame} from './pujiang-detail.js';
import {willow,willowTrees} from './willow-site.js';
import {gardenFields,gardenSampling as sampling,x0,z0,spanX,spanZ} from './willow-light-field.js';

// Local, linear light field. The same texel describes a deck, the grass
// next to it and the water below. No additional scene lights/shadow maps.
const scale=4;
const w=spanX*scale,h=spanZ*scale;

// R path lights, G uplights, B contact at the ground, A distance to the
// irregular edge of the pond. Keep this off the city's shared lawn shader.
export function willowLight(){
  const bytes=new Uint8Array(w*h*4);
  function stamp([x,z],channel,r,peak,linear=false){
    const u=(x-x0)*scale-.5,v=(z-z0)*scale-.5,d=r*scale,k=1/(d*d);
    const a=Math.max(0,Math.ceil(u-d)),b=Math.min(w-1,Math.floor(u+d));
    const c=Math.max(0,Math.ceil(v-d)),e=Math.min(h-1,Math.floor(v+d));
    for(let j=c;j<=e;j++)for(let i=a;i<=b;i++){
      const q=((i-u)**2+(j-v)**2)*k;
      if(q>=1)continue;
      const amount=linear?1-Math.sqrt(q):(1-q)**2/(1+3.5*q);
      const index=4*(j*w+i)+channel;
      bytes[index]=Math.max(bytes[index],Math.round(255*peak*amount));
    }
  }
  function stem(p,diameter){
    stamp(p,2,Math.min(5,diameter*.66),.49);
    stamp(p,2,.81,.94);
  }
  for(const p of willowTrees)stem(p,p[3]);
  edges(willow.pond,(a,b)=>{
    const f=frame(a,b),n=Math.ceil(f.lengthM*3);
    for(let i=0;i<n;i++){
      const p=f(i*f.lengthM/n);
      stamp(p,3,4.3,1,true);
      stamp(p,2,.89,.81);
    }
  });
  const texture=new DataTexture(bytes,w,h,RGBAFormat);
  texture.magFilter=LinearFilter;
  texture.minFilter=LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  texture.name='柳园 · 步道灯、树下投光、接触阴影与池岸';
  const field={value:texture},night={value:0};
  function shade(mat){
    if(!mat?.isMeshLambertMaterial&&!mat?.isMeshStandardMaterial)return;
    gardenFields.set(mat,texture);
    const previous=mat.onBeforeCompile;
    const key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'/willow-light';
    mat.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer);
      shader.uniforms.willowDark=night;
      shader.uniforms.willowField=field;
      shader.fragmentShader=sampling+'uniform float willowDark;\n'+shader.fragmentShader
        .replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          vec3 gardenP=cameraPosition-vViewPosition*mat3(viewMatrix);
          vec4 garden=gardenLight(gardenP.xz);
          float above=max(0.,gardenP.y-.15);
          diffuseColor.rgb*=1.-.65*garden.b*(1.-smoothstep(.12,.68,above));
          if(willowDark>.001)
            totalEmissiveRadiance+=willowDark*parkFlux(garden,above)*diffuseColor.rgb;
        `);
    };
  }
  return {sampling,field,
    marker(p){stamp(p,0,2.47,.6);stamp(p,2,.52,.86);},
    bench(p){stamp(p,0,5.78,.85);stamp(p,2,.75,.66);},
    washer(p){stamp(p,1,8.65,.96);stem(p,6.7);},
    shade(model){
      const {release}=model;
      for(const o of model.group.children)if(o.userData.walkSurface!=='barrier')shade(o.material);
      model.release=()=>{texture.dispose();release();};
      return value=>{night.value=+!!value;};
    },
  };
}
