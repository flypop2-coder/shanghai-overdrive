import { MeshStandardMaterial, DoubleSide } from 'three';
import { daylightGlazing } from './daylight-glazing.js';
import { tenantInteriors } from './shanghai-night-use.js';

// Continuous curtain wall. Floor slabs mask the rooms behind the glass while
// narrow metal mullions interrupt the reflection from the scene's HDR probe.
export function yananGlazing(night, lighting) {
  const material = new MeshStandardMaterial({color:0xffffff, roughness:.26, metalness:.41,
    vertexColors:true,side:DoubleSide});
  material.name='延安高架 · 连续幕墙';
  const dark={value:!!night};
  material.userData.setNight=value=>{
    dark.value=!!value;
    material.envMapIntensity=value ? .22 : .82;
  };
  material.userData.setNight(night);
  material.onBeforeCompile=shader=>{
    shader.uniforms.yananNight=dark;
    shader.vertexShader='attribute vec4 facadeRoom; varying vec4 roomGrid;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nroomGrid=facadeRoom;');
    shader.fragmentShader='uniform bool yananNight; varying vec4 roomGrid;\n'+tenantInteriors+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 cell=fract(roomGrid.xy);
      vec2 aa=clamp(fwidth(roomGrid.xy),.002,2.);
      vec2 edge=min(cell,1.-cell);
      float frame=1.-smoothstep(.013-aa.x*.5,.027+aa.x*.5,edge.x);
      float floorSlab=1.-smoothstep(.072-aa.y*.5,.115+aa.y*.5,edge.y);
      frame=mix(frame,.041,smoothstep(.28,1.10,aa.x));
      floorSlab=mix(floorSlab,.19,smoothstep(.30,1.2,aa.y));
      float deep=1.-floorSlab;
      vec3 coating=yananNight ? vec3(.017,.024,.028) : vec3(.113,.167,.179);
      vec3 backing=yananNight ? vec3(.024,.028,.029) : vec3(.103,.127,.130);
      vec3 alloy=yananNight ? vec3(.055,.059,.056) : vec3(.30,.32,.30);
      diffuseColor.rgb*=mix(mix(backing,coating,deep),alloy,frame);
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      if (yananNight) {
        float kind=roomGrid.w==3. ? 2. : roomGrid.w==1. ? 1. : roomGrid.w==4. ? 3. : 0.;
        totalEmissiveRadiance+=(1.-frame)*deep*tenantLight(roomGrid.xy,roomGrid.z,kind,kind==0.?.22:.28,vec3(.96,.99,1.));
      }
    `);
    daylightGlazing(shader, 'yananNight ? 0. : (1.-frame)*deep', '.16');
  };
  material.customProgramCacheKey=()=> 'yanan-curtain-wall';
  lighting?.bindSurface(material,'wall');
  return material;
}
