import * as T from 'three';
import {streetSunDirection} from './race-atmosphere.js';

// Bake a seamless 5.6 m strip once. The red and green channels hold
// bracts and foliage, blue is a filtered mineral grain for the concrete.
// No animated noise, additional scenery objects or transparent draw calls.
let atlas;
function roadsideAtlas() {
  if (atlas) return atlas;
  const w=512,h=64, bytes=new Uint8Array(w*h*4);
  let state=6781;
  const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  for (let i=0; i<bytes.length; i+=4)
    bytes[i+2]=Math.round(255*(.70*random()+.30*random()));
  // Small overlapping elliptical blades, partially hidden lower leaves, and
  // clusters of pale-tipped bracts near the sun-facing top of each plant.
  const crown=x=>44+6*Math.sin(x*Math.PI/32)+4*Math.cos(x*Math.PI/16)+3*Math.sin(x*Math.PI*15/256);
  function leaf(x,y,r,bloom) {
    const angle=random()*Math.PI, c=Math.cos(angle), s=Math.sin(angle);
    const green=Math.min(255,(.35+.63*y/h)*(.38+random()*.8)*255);
    const petal=bloom ? 92+random()*159 : 0;
    for (let j=Math.max(0,Math.floor(y-r));j<=Math.min(h-1,y+r);j++) {
      for (let i=Math.floor(x-r);i<=x+r;i++) {
        const a=(i-x)*c-(j-y)*s, b=(i-x)*s+(j-y)*c;
        if(a*a+2.7*b*b>r*r)continue;
        const k=4*(j*w+((i+w)%w));
        bytes[k]=petal;
        bytes[k+1]=Math.min(255,green*(b>0 ? 1.12:.81));
        bytes[k+3]=255;
      }
    }
  }
  for(let i=0;i<3600;i++) {
    const x=random()*w;
    leaf(x,random()*crown(x),1.6+random()*3.5,false);
  }
  for (let i=0;i<45;i++) {
    const x=random()*w, y=crown(x)-2-random()*22;
    for(let j=0;j<9;j++) leaf(x+random()*12-6,y+random()*10-5,1.5+random()*2.2,true);
  }
  atlas = new T.DataTexture(bytes,w,h);
  atlas.wrapS=T.RepeatWrapping;
  atlas.wrapT=T.ClampToEdgeWrapping;
  atlas.magFilter=T.LinearFilter;
  atlas.minFilter=T.LinearMipmapLinearFilter;
  atlas.generateMipmaps=true;
  atlas.needsUpdate=true;
  atlas.name='延安高架 · 沿口绿化与混凝土';
  return atlas;
}

export function roadStructureMaterial() {
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.viaductAtlas={value:roadsideAtlas()};
    shader.uniforms.bridgeSun={value:streetSunDirection};
    // Ordinary structure triangles keep their unit UV square. Strips in
    // [2,3] use the planted crown, [4,5] the concrete wall, [6,7] privet.
    // The two faces of median barriers use the same winding. With a
    // double-sided material the rendered normal flips per fragment but the
    // shadow lookup normally biases one face *into* its own concrete.
    const bias=T.ShaderChunk.shadowmap_vertex.replace('vec4 shadowWorldPosition;',`
      vec4 shadowWorldPosition;
      shadowWorldNormal *= dot(shadowWorldNormal,bridgeSun)<0. ? -1.38 : 1.38;`);
    shader.vertexShader='uniform vec3 bridgeSun; varying vec2 edgeFinish;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nedgeFinish=uv;')
      .replace('#include <shadowmap_vertex>',bias);
    shader.fragmentShader='varying vec2 edgeFinish; uniform sampler2D viaductAtlas;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(edgeFinish.y>1.5) {
        float strip=floor(edgeFinish.y*.5)*2.;
        float heightOnStrip=edgeFinish.y-strip;
        vec4 field=texture2D(viaductAtlas,vec2(edgeFinish.x,heightOnStrip));
        if (strip==4.) {
          float stain=smoothstep(.65,1.,heightOnStrip);
          float lower=smoothstep(.0,.26,heightOnStrip);
          diffuseColor.rgb*=(.86+.18*lower-.17*stain)*(1.+(field.b-.5)*.24);
        } else {
          if (field.a<.36 && heightOnStrip>.28) discard;
          diffuseColor.rgb*=.53+1.40*field.g;
          if (strip==2.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.025,.084),field.r);
        }
      }`);
  };
  mat.customProgramCacheKey=()=>'street-structure-stone-planting';
  return mat;
}

