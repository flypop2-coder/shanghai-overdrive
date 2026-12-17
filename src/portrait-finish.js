import {Vector3,Vector4} from 'three';
import {headLandmarks} from './driver-head-landmarks.js';

// Pupil centres and visible lid heights measured in the textured bind pose.
// The two scans with a fitted face have the iris in the skin atlas. The
// other two have recessed eyes, so they get the same finish on their corneas.
const iris={
  'cropped-trousers':[-.0315,1.6146,.0314,1.6137,.0056,.0032],
  'tied-knit':[-.0292,1.6023,.0293,1.6030,.0052,.0048],
  'male-tee':[-.0299,1.6338,.0301,1.6334,.0052,.0031],
  'male-vest':[-.0457,1.6542,.0101,1.6567,.0051,.0032],
};
const glint=`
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
`;

export function finishCornea(material){
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 irisXY;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n irisXY=position.xy;');
    shader.fragmentShader='varying vec2 irisXY;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
       vec2 eyeUV=irisXY/.0051;
       float exposed=1.;
       ${glint}`);
  };
  material.customProgramCacheKey=()=>'cornea-v2';
  return material;
}

// Apply in linear light after tinting. Bind coordinates never swim when the
// face is sculpted or the animated head turns. The shader is also used on
// period heads, cut from the same meshes.
export function finishFace(shader,scan,rest='position',registered=false){
  if(!iris[scan])return;
  const [x,y,z]=headLandmarks[scan], [lx,ly,rx,ry,rad,h]=iris[scan];
  const baked=!registered;
  shader.uniforms.cheekOrigin={value:new Vector3(x,y,z)};
  shader.uniforms.pupilCenters={value:new Vector4(lx,ly,rx,ry)};
  shader.uniforms.lidDimensions={value:new Vector3(rad,h,headLandmarks[scan][5])};
  const binding=rest==='position'||shader.vertexShader.includes('attribute vec3 _driverRest;')?'':'attribute vec3 _driverRest;\n';
  shader.vertexShader=binding+'varying vec3 portraitBind;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nportraitBind='+rest+';');
  shader.fragmentShader='varying vec3 portraitBind; uniform vec3 cheekOrigin,lidDimensions; uniform vec4 pupilCenters;\n'+
    shader.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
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
      ${baked?`vec2 eyeUV=socket/lidDimensions.x;
        float exposed=softSkin*(1.-smoothstep(.63,1.06,length(socket/vec2(.014,lidDimensions.y))));
        ${glint}`:''}
    }`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor,.62,softSkin*.76);
    roughnessFactor=mix(roughnessFactor,.41,lipSheen*.84);`)
    .replace('#include <opaque_fragment>',`
      // Soft indirect bounce in concave areas, proportional to scene light.
      outgoingLight+=softSkin*diffuseColor.rgb*min(vec3(.12),reflectedLight.indirectDiffuse*.5)*vec3(.85,.58,.48);
      #include <opaque_fragment>`);
}

const done=new WeakMap();
export function finishPortrait(input,scan,registered){
  if(Array.isArray(input))return input.map(m=>finishPortrait(m,scan,registered));
  if(!/photographed_clothes_skin|Skin_Hair_Shoes|Fitted_Chinese_Portrait/.test(input.name))return input;
  if(done.has(input))return done.get(input);
  const out=input.clone(),key=input.customProgramCacheKey();
  out.onBeforeCompile=(shader,...args)=>{
    input.onBeforeCompile.call(out,shader,...args);
    finishFace(shader,scan,'_driverRest',registered);
  };
  out.customProgramCacheKey=()=>key+'|portrait-finish-2|'+scan+Number(registered);
  const release=()=>{
    input.removeEventListener('dispose',release);
    done.delete(input);
    out.dispose();
  };
  input.addEventListener('dispose',release);done.set(input,out);
  return out;
}
