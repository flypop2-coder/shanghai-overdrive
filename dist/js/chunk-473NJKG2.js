import{a as m}from"./chunk-4SOP2GMA.js";import{c as v}from"./chunk-RJOL2D2S.js";import"./chunk-AEFC2W4K.js";import"./chunk-VSZBU7DA.js";import"./chunk-BGYYL42N.js";import"./chunk-5IPHNLNB.js";import{b as l}from"./chunk-CELDZS5Z.js";import{ua as c}from"./chunk-E2XNRFP5.js";import"./chunk-CFB34U72.js";var g="assets/routes/pudong-airport/terminals.glb";function d(a,n){let o=a.name==="PVG_bridge_glass";a.onBeforeCompile=e=>{e.uniforms.pvgDusk=n,e.vertexShader=`varying vec3 vPvgWorld;
`+e.vertexShader.replace("#include <project_vertex>",`#include <project_vertex>
 vPvgWorld=(modelMatrix*vec4(transformed,1.)).xyz;`),e.fragmentShader=`uniform float pvgDusk;
varying vec3 vPvgWorld;
`+e.fragmentShader.replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
      vec2 apronAxis=vec2(dot(vPvgWorld.xz,vec2(.948,.318)),dot(vPvgWorld.xz,vec2(-.318,.948)));
      float along=apronAxis.x+apronAxis.y;
      vec2 uv=vec2(along/${o?"2.3":"6.8"},vPvgWorld.y/${o?"2.9":"4.2"});
      vec2 cell=floor(uv);
      vec2 edge=min(fract(uv),1.-fract(uv));
      vec2 aa=clamp(fwidth(uv),vec2(.001),vec2(.15));
      vec2 pane=smoothstep(vec2(.02)-aa,vec2(.057)+aa,edge);
      float windows=pane.x*pane.y;
      float bay=fract(sin(dot(floor(cell*vec2(.25,1.)),vec2(17.3,47.7)))*4375.87);
      totalEmissiveRadiance+=vec3(.31,.225,.143)*pvgDusk*mix(.17,1.,smoothstep(.18,.84,bay))*windows;
      ${o?"diffuseColor.rgb=mix(vec3(.37,.40,.41),diffuseColor.rgb,windows);":""}`),a.name.startsWith("PVG_")&&m(e,"windows*(1.-pvgDusk)",".19")},a.customProgramCacheKey=()=>"pvg-terminal/"+a.name}async function w({night:a=!1}={}){let n=new l,{scene:o}=await n.loadAsync(v(g)),e=new c,s=new Set,i={value:a?1:0};return e.name="浦东机场航站区",e.position.set(29300,.115,9050),e.add(o),o.traverse(r=>{if(r.isMesh){r.receiveShadow=!0;for(let t of[].concat(r.material))s.has(t)||(s.add(t),["FG_terminal_3","PVG_gallery_glass","PVG_bridge_glass","PVG_cab_glass","FG_tower_4"].includes(t.name)&&d(t,i))}}),e.userData.setNight=r=>{i.value=r?1:0},e}export{w as createPvgTerminals};
