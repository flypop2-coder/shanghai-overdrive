import {Float32BufferAttribute} from 'three';
import {starFrame} from './star-of-pu.js';
import {quay} from './dongchang-layout.js';

// The shore kit shares one glass batch. Attribute each pair of triangles
// to its bay before uploading, so mullions and switched-off windows stay
// dark without splitting hundreds of panes into separate draw calls.
export function riverWindows(model){
  const {geometry,material}=model.group.getObjectByName('窗框内玻璃');
  const p=geometry.attributes.position,shade=new Float32Array(p.count*3);
  const varying='varying vec3 riverBay; varying vec2 riverUV;\n';
  const hash=(a,b)=>{const v=Math.sin(a*23.975+b*61.897)*12473.479;return v-Math.floor(v);};
  for(let i=0;i<p.count;i+=6){
    const j=Math.min(p.count-1,i+2),x=(p.getX(i)+p.getX(j))*.5,z=(p.getZ(i)+p.getZ(j))*.5;
    const y=(p.getY(i)+p.getY(j))*.5,[a,b]=starFrame.local(x,z);
    const ship=a>1&&a<94&&b>1&&b<26;
    const [s,d]=quay.local(x,z),marina=s>81&&s<177&&d>34&&d<57;
    const bar=s>238&&s<272&&y>17;
    const pane=hash(x+z,y),zone=hash(Math.floor((ship?a:s)/7.43),Math.floor(y/4)+3*(ship?1:0));
    const intensity=bar?.045:marina?.037+.25*(zone>.64)+.16*pane:
      ship?(zone>.24?.254+.57*pane:.047+.096*pane):.17+.61*pane;
    const cool=marina||bar||zone<.24;
    for(let k=i;k<i+6&&k<p.count;k++)shade.set([intensity,marina?2:cool?1:0,pane],k*3);
  }
  geometry.setAttribute('bayLight',new Float32BufferAttribute(shade,3));
  material.onBeforeCompile=shader=>{
    shader.vertexShader=varying+'attribute vec3 bayLight;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nriverBay=bayLight;riverUV=uv;');
    shader.fragmentShader=varying+shader.fragmentShader.replace('#include <map_fragment>',
      `if (riverBay.g>1.5) {
         float rim=smoothstep(.0,.038,min(riverUV.x,1.-riverUV.x));
         float sky=smoothstep(.19,.90,riverUV.y+.116*riverBay.b);
         vec3 pane=mix(vec3(.34,.45,.53),vec3(1.51,1.72,1.93),sky);
         float shade=.83+.38*riverBay.b;
         diffuseColor.rgb*=mix(vec3(.23),shade*pane,rim);
       } else {
         #include <map_fragment>
       }`).replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float trim=smoothstep(0.035,.064,riverUV.x)*(1.-smoothstep(.92,.97,riverUV.x));
      float shade=1.-.47*step(.66+.24*riverBay.b,riverUV.y);
      float glint=.16+.84*smoothstep(.0,.52,riverUV.y);
      vec3 warm=mix(vec3(.46,.43,.41),vec3(.86,.74,.54),riverBay.b);
      vec3 tint=mix(warm,vec3(.32,.76,1.47),min(1.,riverBay.g));
      totalEmissiveRadiance*=tint*riverBay.r*trim*shade*glint;`);
  };
  material.customProgramCacheKey=()=>'dongchang-windows-v2';
}
