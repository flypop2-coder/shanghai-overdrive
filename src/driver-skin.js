import { Color } from 'three';
import { headLandmarks, portraitSkinReferences, withFacePigment } from './driver-head-landmarks.js';

// sRGB medians sampled at the hand UVs of each packaged scan. A separately
// tailored forearm or midriff can use the same reference as its scanned hand.
const scans={
  'male-tee':0xb4726a, 'male-vest':0xb47060,
  'tied-knit':0xbf755c, 'cropped-trousers':0xad695e,
};
const tones={porcelain:0xd9b1a8,ivory:0xdfb89e,honey:0xbf906c,bronze:0xa46f51,deep:0x79503f};
export function skinColor(scan,tone='original') {
  return new Color(Number.isInteger(tone)?tone:tones[tone] ?? scans[scan] ?? scans['male-tee']);
}
const portraitTones=new Map();
export function appearanceSkinTone(scan,tone,profile){
  if(tone!=='original'||profile==='scan')return tone;
  const key=profile+'-'+scan;
  if(!portraitTones.has(key)){
    const medians=portraitSkinReferences(scan,profile), photo=new Color(medians.photo), cheek=new Color(medians.scan);
    const hand=skinColor(scan);
    // Balance the whole character towards the photographed complexion. The
    // fraction retains some scan lighting separation between cheek, neck and hand.
    for(const c of ['r','g','b'])hand[c]*=(photo[c]/cheek[c])**.72;
    portraitTones.set(key,hand.getHex());
  }
  return portraitTones.get(key);
}

// The original single-atlas male models use the same material on their shoes,
// shirt and face. Use the scan's garment channel, bind-space head/foot bounds,
// and skin chroma together. Wrappers share the renderer program but keep
// per-actor uniforms, including between two differently toned opponents.
export function createDriverSkin(scan) {
  const materials=new Map();
  const [cx,cy,z]=headLandmarks[scan];
  const base=skinColor(scan);
  const chosen={value:base.clone()};
  const ankle=scan==='cropped-trousers' ? [.025,.050] : scan==='tied-knit' ? [.092,.119] : [.086,.112];
  const glsl=n=>n.toFixed(5);
  function tint(material) {
    if (!material) return material;
    const old=materials.get(material);
    if(old) return old.local;
    const local=material.clone(), key=material.customProgramCacheKey();
    const prior=material.onBeforeCompile;
    local.onBeforeCompile=(shader,...args)=>{
      prior.call(local,shader,...args);
      const garment=shader.vertexShader.includes('attribute float _garment;')?'':'attribute float _garment;\n';
      const rest=shader.vertexShader.includes('attribute vec3 _driverRest;')?'':'attribute vec3 _driverRest;\n';
      shader.vertexShader=garment+rest+'varying vec4 skinSurvey;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n skinSurvey=vec4(_driverRest,1.-smoothstep(.18,.60,_garment));');
      shader.uniforms.driverSkinBase={value:base};
      shader.uniforms.driverSkinTarget=chosen;
      const wear=shader.fragmentShader.includes('varying vec3 wearZone;');
      const racing=shader.fragmentShader.includes('A full team suit covers');
      const portrait=shader.fragmentShader.includes('registeredPortrait');
      // Keep the original UV albedo before an outfit or portrait shader
      // balances it. Clothing, stockings and shoes must retain their own dye.
      shader.fragmentShader='varying vec4 skinSurvey; uniform vec3 driverSkinBase,driverSkinTarget;\n'+withFacePigment(shader.fragmentShader,scan)
        .replace('#include <map_fragment>','#include <map_fragment>\n vec3 photographedSkin=diffuseColor.rgb;')
        .replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
        {
          float skinArea=skinSurvey.w*smoothstep(${glsl(ankle[0])},${glsl(ankle[1])},skinSurvey.y);
          vec3 sampled=photographedSkin, sourceReference=driverSkinBase;
          ${wear?`float sleeve=smoothstep(.34,.66,wearZone.b);
          skinArea=max(skinArea,sleeve)*(1.-smoothstep(.28,.70,max(wearZone.r,wearZone.g)));
          sampled=mix(sampled,diffuseColor.rgb,sleeve);
          sourceReference=mix(sourceReference,vec3(.31,.158,.111),sleeve);`:''}
          ${racing?'skinArea*=1.-cloth;':''}
          ${portrait?'skinArea*=1.-registeredHair; sampled=mix(sampled,diffuseColor.rgb,registeredCoverage);':''}
          vec2 facePlane=skinSurvey.xy-vec2(${glsl(cx)},${glsl(cy)});
          float faceLayer=(1.-smoothstep(.76,.99,length(facePlane/vec2(.087,.103))))*smoothstep(${glsl(z-.106)},${glsl(z-.055)},skinSurvey.z);
          ${portrait?'faceLayer=max(faceLayer,registeredCoverage);':''}
          float light=dot(sampled,vec3(.2126,.7152,.0722));
          float sumRGB=dot(sampled,vec3(1.))+.001;
          float warmth=smoothstep(.018,.108,(sampled.r-sampled.b)/sumRGB);
          // Dark hair, inlays, eyebrows and the pupils remain legible.
          float pigment=warmth*smoothstep(.020,.091,light);
          pigment=skinArea*mix(pigment,driverFacePigment(skinSurvey.xy,sampled),faceLayer);
          vec3 adapted=sampled*(driverSkinTarget/max(sourceReference,vec3(.014)));
          diffuseColor.rgb=mix(diffuseColor.rgb,adapted,clamp(pigment,0.,1.));
        }`);
    };
    local.customProgramCacheKey=()=>key+'|driver-skin-v3|'+scan;
    function release() {
      material.removeEventListener('dispose',release);
      local.dispose();
      materials.delete(material);
    }
    material.addEventListener('dispose',release);
    materials.set(material,{local,release});
    return local;
  }
  return {
    apply(original,tone) {
      const color=Number.isInteger(tone)?tone:tones[tone];
      if (color===undefined) return original;
      chosen.value.setHex(color);
      return Array.isArray(original)?original.map(tint):tint(original);
    },
    dispose() {
      for (const {release} of materials.values()) release();
    },
  };
}
