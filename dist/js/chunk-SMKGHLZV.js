import{a as p}from"./chunk-MANICBGY.js";import{Q as d,V as f}from"./chunk-E2XNRFP5.js";var a={"male-tee":[.001,1.602,.138,1.6337,1.6525,1.5673,1.5257,.03],"male-vest":[-.017,1.626,.138,1.6554,1.6745,1.5914,1.5511,.0285],"tied-knit":[0,1.571,.066,1.602,1.6219,1.5356,1.4977,.0289],"cropped-trousers":[0,1.585,.125,1.6145,1.6388,1.549,1.5085,.0315]},S={"male-tee":11695203,"male-vest":12681054,"tied-knit":12876636,"cropped-trousers":11825242},_={studioLong:[14199965,14199965],studioSport:[13146756,13146756],wonyoung:[13743278,13743278],irene:[12620420,12554627],sehun:[13480105,13546154],yifei:[14003101,14003102],karina:[11964552,11832967]};function B(e,o){let t=e==="tied-knit"||e==="male-vest"?1:0;return{scan:S[e],photo:p[o]?.cheek??_[o][t]}}function V(e,o){if(e.includes("float driverFacePigment("))return e;let[t,,,i,,s,,r]=a[o];return`float driverFacePigment(vec2 bindXY,vec3 albedo) {
    vec2 face=vec2(bindXY.x-(${t.toFixed(5)}),bindXY.y);
    float eyeDist=length(vec2((abs(face.x)-${r.toFixed(5)})/.0150,(face.y-${i.toFixed(5)})/.0042));
    float lipDist=length(vec2(face.x/.0260,(face.y-${s.toFixed(5)})/.0092));
    float eye=1.-smoothstep(.71,1.21,eyeDist);
    float mouth=1.-smoothstep(.63,1.33,lipDist);
    float sumRGB=dot(albedo,vec3(1.))+.001;
    float light=dot(albedo,vec3(.2126,.7152,.0722));
    float sclera=1.-smoothstep(.10,.39,(albedo.r-min(albedo.g,albedo.b))/max(.03,albedo.r));
    float lipstick=smoothstep(.18,.48,(albedo.r-albedo.g)/sumRGB)*smoothstep(-.082,.020,(albedo.b-albedo.g)/sumRGB);
    return smoothstep(.010,.046,light)*(1.-.85*eye*(.29+.71*sclera))*(1.-.68*mouth*lipstick);
  }
`+e}var h={"cropped-trousers":[-.0315,1.6146,.0314,1.6137,.0056,.0032],"tied-knit":[-.0292,1.6023,.0293,1.603,.0052,.0048],"male-tee":[-.0299,1.6338,.0301,1.6334,.0052,.0031],"male-vest":[-.0457,1.6542,.0101,1.6567,.0051,.0032]},m=`
  // The iris is behind the glint. Vary radial fibres with viewing distance
  // and attenuate the window reflection under the shadow of the upper lid.
  float r=length(eyeUV);
  float fibre=atan(eyeUV.y,eyeUV.x+.00001)*39.;
  float detail=clamp(1.-fwidth(r)*3.,0.,1.);
  vec3 irisColour=mix(vec3(.022,.012,.009),vec3(.127,.060,.024),
    (.52-.41*eyeUV.y)*(.93+.14*detail*sin(fibre+sin(fibre*.56))));
  irisColour*=1.-.65*smoothstep(.75,.96,r);
  irisColour=mix(vec3(.004,.003,.003),irisColour,smoothstep(.34,.48,r));
  float pupil=exposed*(1.-smoothstep(.84,1.07,r));
  diffuseColor.rgb=mix(diffuseColor.rgb,irisColour,pupil*.76);
  float gleam=length((eyeUV-vec2(-.32,.21))*vec2(.84,1.19));
  float pin=length(eyeUV-vec2(.42,-.29));
  float spec=detail*exposed*(.62*(1.-smoothstep(.067,.209,gleam))+.20*(1.-smoothstep(.021,.108,pin)));
  diffuseColor.rgb+=spec*vec3(.97,.994,1.);
`;function X(e){return e.onBeforeCompile=o=>{o.vertexShader=`varying vec2 irisXY;
`+o.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
 irisXY=position.xy;`),o.fragmentShader=`varying vec2 irisXY;
`+o.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
       vec2 eyeUV=irisXY/.0051;
       float exposed=1.;
       ${m}`)},e.customProgramCacheKey=()=>"cornea-v2",e}function L(e,o,t="position",i=!1){if(!h[o])return;let[s,r,n]=a[o],[l,u,v,g,x,b]=h[o],y=!i;e.uniforms.cheekOrigin={value:new d(s,r,n)},e.uniforms.pupilCenters={value:new f(l,u,v,g)},e.uniforms.lidDimensions={value:new d(x,b,a[o][5])};let k=t==="position"||e.vertexShader.includes("attribute vec3 _driverRest;")?"":`attribute vec3 _driverRest;
`;e.vertexShader=k+`varying vec3 portraitBind;
`+e.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
portraitBind=`+t+";"),e.fragmentShader=`varying vec3 portraitBind; uniform vec3 cheekOrigin,lidDimensions; uniform vec4 pupilCenters;
`+e.fragmentShader.replace("#include <alphatest_fragment>",`#include <alphatest_fragment>
    vec3 skinLocal=portraitBind-cheekOrigin;
    float softSkin=(1.-smoothstep(.72,1.0,length(skinLocal.xy/vec2(.082,.10))))*smoothstep(-.080,-.038,skinLocal.z);
    float lipSheen=0.;
    if(softSkin>.002){
      vec2 pos=vec2(abs(skinLocal.x),skinLocal.y);
      vec2 socket=(portraitBind.xy-(skinLocal.x<0.?pupilCenters.xy:pupilCenters.zw));
      vec2 lip=vec2(pos.x,portraitBind.y-lidDimensions.z)/vec2(.025,.0085);
      lipSheen=softSkin*(1.-smoothstep(.58,1.17,length(lip)));
      float value=dot(diffuseColor.rgb,vec3(.21,.72,.07));
      float hue=smoothstep(.012,.095,diffuseColor.r-diffuseColor.b);
      float flesh=softSkin*smoothstep(.017,.10,value)*hue;
      float cheek=1.-smoothstep(.1,1.,length((pos-vec2(.043,.005))/vec2(.029,.024)));
      float shade=1.-smoothstep(.2,1.,length(socket/vec2(.023,.013)));
      float underLip=1.-smoothstep(.1,1.,length((lip+vec2(0.,1.38))*vec2(1.23,1.8)));
      diffuseColor.rgb*=1.+flesh*(cheek*vec3(.048,-.029,-.012)-vec3(.095*shade+.105*underLip));
      diffuseColor.rgb*=1.+lipSheen*vec3(.025,-.042,-.035);
      ${y?`vec2 eyeUV=socket/lidDimensions.x;
        float exposed=softSkin*(1.-smoothstep(.63,1.06,length(socket/vec2(.014,lidDimensions.y))));
        ${m}`:""}
    }`).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor,.62,softSkin*.76);
    roughnessFactor=mix(roughnessFactor,.41,lipSheen*.84);`).replace("#include <opaque_fragment>",`
      // Soft indirect bounce in concave areas, proportional to scene light.
      outgoingLight+=softSkin*diffuseColor.rgb*min(vec3(.12),reflectedLight.indirectDiffuse*.5)*vec3(.85,.58,.48);
      #include <opaque_fragment>`)}var c=new WeakMap;function w(e,o,t){if(Array.isArray(e))return e.map(n=>w(n,o,t));if(!/photographed_clothes_skin|Skin_Hair_Shoes|Fitted_Chinese_Portrait/.test(e.name))return e;if(c.has(e))return c.get(e);let i=e.clone(),s=e.customProgramCacheKey();i.onBeforeCompile=(n,...l)=>{e.onBeforeCompile.call(i,n,...l),L(n,o,"_driverRest",t)},i.customProgramCacheKey=()=>s+"|portrait-finish-2|"+o+Number(t);let r=()=>{e.removeEventListener("dispose",r),c.delete(e),i.dispose()};return e.addEventListener("dispose",r),c.set(e,i),i}export{a,B as b,V as c,X as d,L as e,w as f};
