import{Ea as p,O as u,n as i,t as n,v as c,z as f}from"./chunk-E2XNRFP5.js";var t;function v(){if(t)return t;let e=64,l=new Uint8Array(e*e*4),o=5417;for(let a=0;a<l.length;a++)o=Math.imul(o,1664525)+1013904223>>>0,l[a]=o>>>24;return t=new p(l,e,e,f),t.wrapS=t.wrapT=i,t.magFilter=n,t.minFilter=c,t.generateMipmaps=!0,t.needsUpdate=!0,t}var h={lawn:[26,7.5],strip:[9,2.8],field:[72,16]};function y(e,l,o="lawn"){let a={value:!l},d=new u(...h[o]),s=e.onBeforeCompile,m=Object.hasOwn(e,"customProgramCacheKey")?e.customProgramCacheKey.bind(e):()=>s.toString();return e.customProgramCacheKey=()=>m()+"|sunlit-turf-soil",e.onBeforeCompile=function(r,g){s.call(this,r,g),r.uniforms.grassField={value:v()},r.uniforms.grassMetres={value:d},r.uniforms.dayGrass=a,r.vertexShader=`varying vec2 turfWorld;
`+r.vertexShader.replace("#include <project_vertex>",`#include <project_vertex>
        vec4 turfVertex = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          turfVertex = instanceMatrix * turfVertex;
        #endif
        turfWorld = (modelMatrix * turfVertex).xz;`),r.fragmentShader=`
      uniform sampler2D grassField;
      uniform vec2 grassMetres;
      uniform bool dayGrass;
      varying vec2 turfWorld;
      vec2 grassUV(vec2 cell) {
        vec2 f = fract(cell);
        return (floor(cell) + f*f*(3.-2.*f) + .5) / 64.;
      }
      vec4 grassSample(vec2 cell) {
        return texture2D(grassField,grassUV(cell));
      }
    `+r.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      if (dayGrass) {
        vec2 p = mat2(.91,.41,-.41,.91) * turfWorld;
        vec2 fine = mat2(.68,-.73,.73,.68) * p / grassMetres.y;
        vec4 clump = grassSample(fine);
        vec4 bed = grassSample(p/grassMetres.x + (clump.rg-.5)*.44);
        float moisture = smoothstep(.24,.77, mix(bed.r,clump.b,.29));
        float dry = smoothstep(.59,.87, mix(bed.g,clump.r,.32)) * (1.-.42*moisture);
        vec3 green = mix(vec3(.84,1.02,.82),vec3(.40,.57,.77),moisture);
        vec3 olive = vec3(1.12,.95,.59);
        vec3 leaves = diffuseColor.rgb * mix(green,olive,dry) * (.73 + .16*clump.g);

        // The soil under a lawn occupies a larger fraction where the sward
        // is thin. Resolve narrow gaps between blades up close and integrate their area when
        // the pixel footprint exceeds them instead of letting them sparkle.
        float bare = .065 + .095*(1.-moisture) + .135*dry;
        vec2 gapCells = mat2(.94,-.34,.34,.94) * turfWorld * vec2(116.,46.);
        float footprint = max(length(dFdx(gapCells)),length(dFdy(gapCells)));
        float cover = bare;
        if (footprint < 1.2) {
          float gap = textureLod(grassField,grassUV(gapCells + clump.rg*1.6),0.).a;
          // Quantile of the bilinearly filtered field at the desired bare area.
          float threshold = .901 - 1.166*bare + .85*bare*bare;
          float aa = .045 + .085*min(1.,footprint);
          float exposed = smoothstep(threshold-aa,threshold+aa,gap);
          // Even over exposed soil, adjacent blades partly cover the pixel.
          // A lawn shows fine dark seams, with broad bare patches only if mapped.
          cover += (exposed-bare) * .34 * (1.-smoothstep(.20,1.2,footprint));
        }
        vec3 soil = mix(vec3(.034,.022,.013),vec3(.015,.012,.009),moisture);
        diffuseColor.rgb = mix(leaves,soil,cover);
      }`),e.isMeshStandardMaterial&&(r.fragmentShader=r.fragmentShader.replace("#include <lights_physical_fragment>",`
        #include <lights_physical_fragment>
        if (dayGrass) {
          material.roughness = max(material.roughness,.94);
          material.specularColor *= .38;
          material.specularF90 *= .28;
        }`))},r=>{a.value=!r}}function w(e){return e==="Mown course turf"?"field":e==="草砖草缝"?"strip":/^(草坪|Raffles lawn|Tomson garden grass|下层树阵 · 林下草坪|上展花园 · 短草与模纹灌木|花坛黄杨及草坪)$/.test(e)?"lawn":null}export{y as a,w as b};
