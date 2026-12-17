import {expandStreetLights,beforeStreetLights} from './street-light-chunk.js';
import {Data3DTexture,RedFormat,DataTexture,LinearFilter,LinearMipmapLinearFilter,Material,RGBAFormat,UnsignedByteType} from 'three';
import {mapAsset} from './course.js';
import {fetchSurveyBuffer} from './map-tile-json.js';
import {lightExtent,heightRange,sunSlope,mirrorGrid} from './shanghai-daylight-grid.js';
import {mirrorDistance,cloudProbe,towerFinish,towerOptics} from './tower-optics.js';
import {pavementExtent,laneWear,applyRoadFilm} from './avenue-wear.js';

const [west,north,span]=lightExtent;
const litMaterials=new WeakSet();
const grid={value:null},power={value:0};
let current,loading,volumeLoad,streetLoad,clients=0,generation=0;
function acquireStreet(mobile,renderer){
  if(streetLoad||typeof document==='undefined')return;
  const n=mobile||renderer?.capabilities?.maxTextureSize<4096?2048:4096;
  const token=generation;
  streetLoad=fetchSurveyBuffer(mapAsset('assets/shanghai/avenue-wear-'+n+'.bin.gz')).then(bytes=>{
    if(!clients||token!==generation)return;
    if(bytes.byteLength!==n*n)throw Error('路面纹理尺寸不符');
    const tex=new DataTexture(new Uint8Array(bytes),n,n,RedFormat,UnsignedByteType);
    tex.magFilter=LinearFilter;
    tex.minFilter=LinearMipmapLinearFilter;
    tex.anisotropy=mobile?2:4;
    tex.generateMipmaps=true;
    tex.name='陆家嘴 · 车道磨耗与路肩';
    tex.needsUpdate=true;
    laneWear.value=tex;
  }).catch(e=>{
    if(token!==generation)return;
    console.warn('车道磨耗未载入，沿用路面扫描',e.message);
  });
}
function acquireVolume(mobile,renderer){
  if(volumeLoad||typeof document==='undefined')return;
  const gl=renderer?.getContext?.();
  const step=mobile||gl&&gl.getParameter(gl.MAX_3D_TEXTURE_SIZE)<320?8:4;
  const size=mirrorGrid(step),token=generation;
  volumeLoad=fetchSurveyBuffer(mapAsset('assets/shanghai/curtain-rays-'+step+'.bin.gz')).then(bytes=>{
    if(!clients||token!==generation)return;
    if(bytes.byteLength!==size[0]*size[1]*size[2])throw Error('幕墙距离体积尺寸不符');
    const tex=new Data3DTexture(new Uint8Array(bytes),...size);
    tex.type=UnsignedByteType;
    tex.format=RedFormat;
    tex.magFilter=tex.minFilter=LinearFilter;
    tex.name='陆家嘴 · 三座塔楼周围的三维表面距离';
    tex.needsUpdate=true;
    mirrorDistance.value=tex;
  }).catch(e=>{
    if(token!==generation)return;
    console.warn('幕墙三维距离未载入，沿用环境反射',e.message);
  });
}
function acquire(mobile){
  if(current||loading||typeof document==='undefined')return;
  const n=mobile?1024:2048,token=generation;
  const file='assets/shanghai/daylight-'+n+'.bin.gz';
  loading=fetchSurveyBuffer(mapAsset(file)).then(bytes=>{
    if(!clients||token!==generation)return;
    if(bytes.byteLength!==4*n*n)throw Error('街区光照尺寸不符');
    const tex=new DataTexture(new Uint8Array(bytes),n,n,RGBAFormat,UnsignedByteType);
    tex.magFilter=tex.minFilter=LinearFilter;
    tex.name='陆家嘴 · 建筑高度、投影、天空可见率和饰面';
    tex.needsUpdate=true;
    current=grid.value=tex;
  }).catch(e=>{
    if(token!==generation)return;
    console.warn('街区预计算光照未载入，保留近景动态阴影',e.message);
  });
}

// The first two channels use square-root coding for higher precision
// near traffic level. The second is a directional light-space depth map,
// not a dark patch painted on the road. Height comparison also works on
// a bus, a tower wall, a bridge or the roof of a podium.
const fieldGLSL=`
uniform sampler2D shCityGrid;
uniform float shCityPower;
const vec2 shCityOrigin=vec2(${west}.,${north}.);
const float shCitySpan=${span}.;
const vec2 shSunStep=vec2(${sunSlope.join(',')});
float shSurfaceHeight(float h){return h*h*${heightRange}.;}
vec2 shPlan(vec2 p){return (p-shCityOrigin)/shCitySpan;}
float shWeight(vec2 uv){
  vec2 edge=min(uv,1.-uv);
  return smoothstep(.012,.074,min(edge.x,edge.y));
}
float shBlocker(ivec2 coord,float h,float bias){
  float y=shSurfaceHeight(texelFetch(shCityGrid,coord,0).g);
  return smoothstep(bias,2.*bias,y-h);
}
float shOcclusion(vec2 uv,float h){
  // Compare before filtering. Linear interpolation of two different
  // roof heights would cast a false sloping wall into the adjoining street.
  vec2 size=vec2(textureSize(shCityGrid,0));
  vec2 loc=uv*size-.5;
  ivec2 p=ivec2(floor(loc));
  vec2 t=fract(loc);
  float d=1.25+max(h,0.)*.012;
  return mix(mix(shBlocker(p,h,d),shBlocker(p+ivec2(1,0),h,d),t.x),
             mix(shBlocker(p+ivec2(0,1),h,d),shBlocker(p+ivec2(1,1),h,d),t.x),t.y);
}
`;

// Evaluate relative air mass along the view ray, not at a single endpoint.
// Height decay separates a high skyline from the denser air above the river.
// Colours are linear until the camera's usual tone and display transforms.
const airGLSL=`
  #if defined(USE_FOG) && defined(FOG_EXP2)
    float shDistance=length(vViewPosition);
    vec3 shRay=shToWorld/max(shDistance,.01);
    float shNear=exp(-max(0.,cameraPosition.y)*.0024);
    float shFar=exp(-max(0.,shWorld.y)*.0024);
    float shAverage=(shNear+shFar+4.*sqrt(shNear*shFar))/6.;
    float shOpticalPath=max(0.,shDistance-22.)*(.28+.72*shAverage)
      *mix(.21,.92,smoothstep(60.,2380.,shDistance));
    float shSunCos=dot(shRay,normalize(vec3(shSunStep.x,1.,shSunStep.y)));
    float shHalo=pow(max(0.,shSunCos),8.);
    float shGloom=smoothstep(-3.6,1.3,shWorld.y+max(0.,cameraPosition.y-6.));
    float shAirDay=shDay*shGloom;
    vec3 shAirColour=mix(vec3(.021,.032,.058),mix(vec3(.48,.635,.828),
      vec3(.85,.859,.855),shHalo),shAirDay);
    vec3 shBeta=mix(vec3(.00022,.00025,.00029),vec3(.000164,.000186,.000209),
       shAirDay)*(1.+.19*shHalo);
    vec3 shTr=exp(-shBeta*shOpticalPath);
    outgoingLight=mix(outgoingLight,outgoingLight*shTr+shAirColour*(1.-shTr),shAtmosphere);
  #endif
`;
const localLight=`
  vec3 shToWorld=(vec4(-vViewPosition,0.)*viewMatrix).xyz;
  vec3 shWorld=cameraPosition+shToWorld;
  vec3 shN=(vec4(normal,0.)*viewMatrix).xyz;
  vec2 shUv=shPlan(shWorld.xz);
  float shWeightHere=shWeight(shUv);
  float shAtmosphere=abs(shCityPower)*max(shWeightHere,shWeight(shPlan(cameraPosition.xz)));
  float shDay=step(.01,shCityPower);
  float shLight=shDay*shCityPower*shWeightHere;
  float shSun=1.;
  vec3 shFill=vec3(1.);
  if(shLight>.001){
    float shY=max(0.,shWorld.y);
    vec2 shShadowUV=shPlan(shWorld.xz-shY*shSunStep);
    float shCover=0.;
    if(shWeight(shShadowUV)>0.)
      shCover=shOcclusion(shShadowUV,shY)*shWeight(shShadowUV);
    // Sample the open side of the wall, clear of its own parapet.
    vec2 shOutside=shPlan(shWorld.xz+shN.xz*3.58);
    vec4 shStreet=texture2D(shCityGrid,shOutside);
    float shSky=shStreet.b;
    float shOverhead=shSurfaceHeight(shStreet.r);
    float shCanyon=mix(shSky,1.,smoothstep(3.,137.,shY));
    float shUnderground=1.-smoothstep(-4.2,-.7,shWorld.y);
    float shPorch=smoothstep(2.82,9.,shOverhead-shY)*smoothstep(.33,.91,shN.y);
    float shShade=1.-(1.-shCover)*(1.-shUnderground);
    shSun=1.-shLight*shShade*.979;
    float shHemi=mix(.54,1.,shCanyon)*(1.-.23*shPorch);
    shHemi=mix(shHemi,.415,shUnderground);
    vec3 shCool=mix(vec3(1.),vec3(.85,.956,1.093),shShade*(1.-shUnderground));
    shFill=mix(vec3(1.),shCool*shHemi,shLight);
  }
`;
// Leave headlights, illuminated signs and the street-lamp field independent
// of the sun, including while crossing an illuminated tunnel threshold.
const direction='getDirectionalLightInfo( directionalLight, directLight );';

export function shanghaiLightShader(shader,finish='',asphalt=false){
  const source=expandStreetLights(shader.fragmentShader);
  if(!source.includes(beforeStreetLights)||
    !source.includes('#include <opaque_fragment>'))return;
  shader.fragmentShader=source;
  shader.uniforms.shCityGrid=grid;
  shader.uniforms.shCityPower=power;
  towerOptics(shader,finish);
  if(asphalt)applyRoadFilm(shader);
  shader.fragmentShader=fieldGLSL+shader.fragmentShader
    .replace(beforeStreetLights,beforeStreetLights+localLight)
    .replace(direction,direction+'\n directLight.color *= shSun;')
    .replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      reflectedLight.indirectDiffuse*=shFill;
    `)
    .replace('#include <opaque_fragment>',airGLSL+'\n#include <opaque_fragment>')
    .replace('#include <fog_fragment>',`
      #ifdef USE_FOG
        vec3 shBeforeFog=gl_FragColor.rgb;
        #include <fog_fragment>
        // Preserve the regional terrain fade beyond the modelled shore.
        gl_FragColor.rgb=mix(gl_FragColor.rgb,shBeforeFog,shAtmosphere*
          (1.-smoothstep(1480.,4050.,length(vViewPosition))));
      #endif
    `);
}
function decorate(material){
  if(!material||litMaterials.has(material)||
    !(material.isMeshStandardMaterial||material.isMeshLambertMaterial)||material.isShadowMaterial)return;
  litMaterials.add(material);
  const old=material.onBeforeCompile;
  const render=material.onBeforeRender;
  const finish=towerFinish(material);
  const street=material.userData.cityAsphalt===true;
  const key=material.customProgramCacheKey===Material.prototype.customProgramCacheKey?
    ()=>old.toString():material.customProgramCacheKey.bind(material);
  material.onBeforeCompile=function(shader,renderer){
    old.call(this,shader,renderer);
    shanghaiLightShader(shader,finish,street);
  };
  // A showroom or a historic course can reuse an imported material.
  // Such a scene has no district pass and cannot inherit its uniforms.
  material.onBeforeRender=function(renderer,scene,camera,geometry,object,group){
    if(!scene?.userData?.prepareDaylight)power.value=0;
    render.call(this,renderer,scene,camera,geometry,object,group);
  };
  material.customProgramCacheKey=()=>key()+'/shanghai-daylight-4/'+(street?'street':finish);
  material.needsUpdate=true;
}
function apply(root){
  root.traverse(object=>{
    if(!object.isMesh||object.isSkinnedMesh||object.isSprite)return;
    if(Array.isArray(object.material))object.material.forEach(decorate);
    else decorate(object.material);
  });
}

// One data texture is shared by the race and its streamed free-roam scene.
// A scene can be retained while another one is drawn in a different mode.
// Select the current lighting at render time, including mirror passes.
export function cityDaylight(scene,mobile,renderer){
  clients++;
  const before=scene.onBeforeRender;
  const install=event=>apply(event.child);
  scene.addEventListener('childadded',install);
  scene.userData.prepareDaylight=apply;
  apply(scene);
  let readyAt=0,closed=false;
  scene.onBeforeRender=function(...args){
    before?.apply(this,args);
    cloudProbe.value=scene.background?.isCubeTexture?scene.background:null;
    if(!current){power.value=0;return;}
    if(!readyAt)readyAt=performance.now();
    const fade=Math.min(1,(performance.now()-readyAt)/420);
    power.value=(scene.userData.night?-1:1)*fade;
  };
  return {
    update({x,z,y=0}){
      if(closed)return;
      const [l,t,w]=pavementExtent;
      if(y<320&&x>l-540&&x<l+w+540&&z>t-540&&z<t+w+540)acquireStreet(mobile,renderer);
      if(!scene.userData.night&&Math.hypot(x-558,z+1166)<2460)acquireVolume(mobile,renderer);
      if(x>west-1250&&x<west+span+1250&&z>north-1250&&z<north+span+1250)acquire(mobile);
    },
    close(){
      if(closed)return;
      closed=true;
      scene.removeEventListener('childadded',install);
      delete scene.userData.prepareDaylight;
      scene.onBeforeRender=before;
      if(--clients===0){
        generation++;
        laneWear.value?.dispose();
        streetLoad=laneWear.value=null;
        mirrorDistance.value?.dispose();
        volumeLoad=mirrorDistance.value=null;
        current?.dispose();
        current=grid.value=cloudProbe.value=loading=null;power.value=0;
      }
    },
  };
}
