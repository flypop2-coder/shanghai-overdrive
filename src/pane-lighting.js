import { Uint8BufferAttribute } from 'three';

// For individually modelled panes without a tower grid. A shared room
// controls several adjacent panels. Keep the original opening texture,
// window borders and day/night switch. No per-window materials or lights.
export function paneLighting(mesh, lanterns = false) {
  const {geometry,material} = mesh;
  const p = geometry.attributes.position;
  const colour = new Uint8Array(p.count*3);
  for (let i=0;i<p.count;i+=6) {
    const j=Math.min(p.count-1,i+2);
    const x=Math.floor((p.getX(i)+p.getX(j))/10);
    const y=Math.floor((p.getY(i)+p.getY(j))/7.2);
    const z=Math.floor((p.getZ(i)+p.getZ(j))/10);
    const key=Math.imul(x,73856093)^Math.imul(z,19349663)^Math.imul(y,83492791);
    const bits=Math.imul(key^(key>>>16),0x45d9f3b);
    const power=(bits&255)/255;
    const warmth=((bits>>>12)&255)/255;
    const level=lanterns ? .32+.55*power*power : .055+.77*power*power;
    const lamp=lanterns ? [1,.61+.36*warmth,.39+.54*warmth]
                        : [.61+.39*warmth,.84,1-.67*warmth];
    for (let k=i;k<Math.min(p.count,i+6);k++)
      for (let c=0;c<3;c++) colour[3*k+c]=Math.round(255*level*lamp[c]);
  }
  geometry.setAttribute('paneLamp',new Uint8BufferAttribute(colour,3,true));
  material.onBeforeCompile=shader=>{
    const varying='varying vec3 paneLight;\n';
    shader.vertexShader=varying+'attribute vec3 paneLamp;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\npaneLight=paneLamp;');
    shader.fragmentShader=varying+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=paneLight;');
  };
  material.customProgramCacheKey=()=>'shanghai-modelled-panes';
}
