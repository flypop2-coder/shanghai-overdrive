import { Group } from 'three';
import { daylightGlazing } from './daylight-glazing.js';
import { GameModelLoader } from './game-model-loader.js';
import { mapAsset } from './course.js';

const asset = 'assets/routes/pudong-airport/terminals.glb';

// The four glazed skins occupy different real surfaces. Restrict interior
// light to occupied bays; the roof, bridge bellows and mast stay unlit.
function terminalLighting(material, dusk) {
  const bridge = material.name === 'PVG_bridge_glass';
  material.onBeforeCompile = shader => {
    shader.uniforms.pvgDusk = dusk;
    shader.vertexShader = 'varying vec3 vPvgWorld;\n'+shader.vertexShader
      .replace('#include <project_vertex>', '#include <project_vertex>\n vPvgWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader = 'uniform float pvgDusk;\nvarying vec3 vPvgWorld;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 apronAxis=vec2(dot(vPvgWorld.xz,vec2(.948,.318)),dot(vPvgWorld.xz,vec2(-.318,.948)));
      float along=apronAxis.x+apronAxis.y;
      vec2 uv=vec2(along/${bridge?'2.3':'6.8'},vPvgWorld.y/${bridge?'2.9':'4.2'});
      vec2 cell=floor(uv);
      vec2 edge=min(fract(uv),1.-fract(uv));
      vec2 aa=clamp(fwidth(uv),vec2(.001),vec2(.15));
      vec2 pane=smoothstep(vec2(.02)-aa,vec2(.057)+aa,edge);
      float windows=pane.x*pane.y;
      float bay=fract(sin(dot(floor(cell*vec2(.25,1.)),vec2(17.3,47.7)))*4375.87);
      totalEmissiveRadiance+=vec3(.31,.225,.143)*pvgDusk*mix(.17,1.,smoothstep(.18,.84,bay))*windows;
      ${bridge?'diffuseColor.rgb=mix(vec3(.37,.40,.41),diffuseColor.rgb,windows);':''}`);
    // The gallery, bridge and control cab each have a separate glass primitive.
    // Terminal/tower photographs combine glass with opaque cladding.
    if (material.name.startsWith('PVG_')) daylightGlazing(shader,'windows*(1.-pvgDusk)', '.19');
  };
  material.customProgramCacheKey = () => 'pvg-terminal/'+material.name;
}

export async function createPvgTerminals({night = false} = {}) {
  const loader=new GameModelLoader();
  const { scene }=await loader.loadAsync(mapAsset(asset));
  const root=new Group(), materials=new Set(), dusk={value:night?1:0};
  root.name='浦东机场航站区';
  root.position.set(29300,.115,9050);
  root.add(scene);
  scene.traverse(node=>{
    if (!node.isMesh) return;
    node.receiveShadow=true;
    for (const mat of [].concat(node.material)) {
      if (materials.has(mat)) continue;
      materials.add(mat);
      if (['FG_terminal_3','PVG_gallery_glass','PVG_bridge_glass','PVG_cab_glass','FG_tower_4'].includes(mat.name))
        terminalLighting(mat,dusk);
    }
  });
  root.userData.setNight = value=>{dusk.value=value?1:0;};
  return root;
}
