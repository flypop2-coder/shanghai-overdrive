import { MeshLambertMaterial, NoColorSpace, TextureLoader } from 'three';
import { mapAsset } from './course.js';
import { daylightGlazing, authoredPane, namedGlazing } from './daylight-glazing.js';
import { lampSpectrum, tenantInteriors } from './shanghai-night-use.js';

// Original Rob Li UV repeats: bays, storeys, probable office band. The glass
// colour mask was baked by build_jingan_authored_buildings.texture_variant.
const bands = [[9,3,0],[3,4,0],[4,3,0],[3,2,0],[3,3,0],[4,3,1]];
const worldbuild = 'FlightGear Worldbuild facade and roof photographs';
const huaihai = 'Historic elevational photography';
const textures = new Map();
function loadMask(file) {
  if (!textures.has(file)) textures.set(file,new TextureLoader().loadAsync(mapAsset('assets/streets/'+file)).then(texture => {
    texture.flipY=false; // source GLB image coordinates have their origin at the top
    texture.colorSpace=NoColorSpace;
    texture.anisotropy=4;
    texture.userData.streetLibrary=true;
    return texture;
  }).catch(error => { textures.delete(file); console.warn('建筑窗光遮罩暂未载入',file,error); return null; }));
  return textures.get(file);
}

function kind(material) {
  if (!material?.isMeshStandardMaterial || !material.map) return null;
  if (material.name === worldbuild) return 'worldbuild';
  if (material.name === huaihai) return 'huaihai';
  const band = /^Rob Li window band ([1-6])$/.exec(material.name);
  return band ? Number(band[1]) : null;
}

// These three photo families always use distinct Lambertian night variants.
// Their daytime PBR hook is immutable and may be shared between streamed cells.
const preparedPhotos = new WeakSet();
function prepareDayPhoto(material, type, mask) {
  if (preparedPhotos.has(material)) return;
  preparedPhotos.add(material);
  const previous=material.onBeforeCompile.bind(material);
  const key=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
    previous(shader,renderer);
    let maskSource;
    if (type==='huaihai') {
      if (!mask) return;
      shader.uniforms.photoWindowMask={value:mask};
      shader.fragmentShader='uniform sampler2D photoWindowMask;\n'+shader.fragmentShader;
      maskSource=`vec2 shop=texture2D(photoWindowMask,vMapUv).rg;
        float opening=max(shop.r,shop.g*.76);`;
    } else if (type==='worldbuild') {
      // Blue sky photographed through a pane, plus the artist's window mask.
      maskSource=`float luma=dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722));
        float opening=smoothstep(.10,.43,(min(sampledDiffuseColor.b,1.17*sampledDiffuseColor.g)-sampledDiffuseColor.r)/max(.08,luma));`;
      if (mask) {
        shader.uniforms.photoWindowMask={value:mask};
        shader.fragmentShader='uniform sampler2D photoWindowMask;\n'+shader.fragmentShader;
        maskSource+='opening=max(opening,texture2D(photoWindowMask,vMapUv).r);';
      }
    } else {
      maskSource=`vec3 src=sampledDiffuseColor.rgb;
        float opening=smoothstep(.009,.045,max(src.g,src.b)-src.r)
          *(1.-smoothstep(.38,.55,dot(src,vec3(.2126,.7152,.0722))));`;
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+maskSource);
    daylightGlazing(shader,'opening*(1.-smoothstep(.25,.77,abs(inverseTransformDirection(normal,viewMatrix).y)))','.195');
  };
  material.customProgramCacheKey=()=>key+'/day-photo/'+type+(mask?'/mask':'');
  material.needsUpdate=true;
}

function nightVariant(day, type, mask) {
  // These three asset families use a painted daytime image for the whole
  // surface. Keep direct scene irradiance, not garage/HDR image-based fill
  // on every photographed brick and closed window.
  const m=new MeshLambertMaterial({map:day.map,color:day.color,vertexColors:day.vertexColors,
    side:day.side,alphaTest:day.alphaTest,opacity:day.opacity,transparent:day.transparent});
  m.name=day.name+' · 夜间';
  m.onBeforeCompile=shader=>{
    const worldCoordinates = type === 'worldbuild' ? 'varying vec2 wallMetres;\n' : '';
    shader.vertexShader=worldCoordinates+'varying float wallPhase; varying float wallSide;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 wn = normalize(mat3(modelMatrix)*objectNormal);
      vec3 wp = (modelMatrix*vec4(transformed,1.)).xyz;
      // Constant on one flat wall, independent of the camera and chunk origin.
      vec2 bearing = wn.xz/max(.001,length(wn.xz));
      wallPhase = mod(floor(dot(bearing,wp.xz)*.23+.37)+dot(floor(bearing*33.+.5),vec2(17.,5.)),1021.);
      wallSide = 1.-smoothstep(.25,.77,abs(wn.y));
      ${type === 'worldbuild' ? 'wallMetres=vec2(dot(vec2(-bearing.y,bearing.x),wp.xz),wp.y);' : ''}
    `);
    shader.fragmentShader=worldCoordinates+'varying float wallPhase; varying float wallSide;\n'+shader.fragmentShader;
    let emission;
    if (typeof type==='number') {
      const [nx,ny,office]=bands[type-1];
      shader.fragmentShader=tenantInteriors+'\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 sampleRGB=sampledDiffuseColor.rgb;
        float aperture = smoothstep(.009,.045,max(sampleRGB.g,sampleRGB.b)-sampleRGB.r)
                       * (1.-smoothstep(.38,.55,dot(sampleRGB,vec3(.2126,.7152,.0722)))) * wallSide;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.032,.033)*(.72+min(.5,sampleRGB.g)),aperture);
      `);
      emission=`
        vec2 roomUV=vec2(vMapUv.x*${nx}., -vMapUv.y*${ny}.);
        totalEmissiveRadiance+=aperture*tenantLight(roomUV,round(wallPhase),${office?'0.,.20':'1.,.18'},vec3(1.));
      `;
    } else {
      shader.uniforms.importedWindowLight={value:mask};
      shader.fragmentShader=lampSpectrum+shader.fragmentShader;
      shader.fragmentShader='uniform sampler2D importedWindowLight;\n'+shader.fragmentShader;
      const sample=mask ? 'vec2 registeredLights = texture2D(importedWindowLight,vMapUv).rg * wallSide;'
                        : 'vec2 registeredLights=vec2(0.);';
      if (type==='worldbuild') {
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec3 src = sampledDiffuseColor.rgb;
          float luma = dot(src,vec3(.2126,.7152,.0722));
          float blueSky = smoothstep(.08,.46,(min(src.b,1.17*src.g)-src.r)/max(.08,luma))*wallSide;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.032,.035)*(.83+.32*luma),blueSky);
        `);
        emission=sample+`
          float phase=fract(round(wallPhase)*.61803399);
          // Preserve frames, curtains and texture inside the source window.
          // Light ceiling edges occupy less area than the darker rear wall.
          float transmission=clamp(luma/(luma+.07),.17,.91);
          vec2 cell=wallMetres/vec2(3.4,3.65)+phase;
          float width=max(fwidth(cell.x)*.5,fwidth(cell.y));
          float filtered=smoothstep(.3,1.1,width);
          float suite=fract(dot(floor(cell*vec2(.5,1.)),vec2(.38197,.75488))+phase);
          vec3 room=roomWhite(mix(.24+.67*suite,.58,filtered),phase);
          vec2 edge=abs(fract(cell)-.5);
          float shade=.41+.32*smoothstep(.09,.43,edge.y)+.14*(1.-smoothstep(.34,.49,edge.x));
          shade=mix(shade,.66,smoothstep(.25,.8,max(fwidth(cell.x),fwidth(cell.y))));
          totalEmissiveRadiance+=room*registeredLights.r*mix(.12,.34,phase)*transmission*shade;
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(.12,.083,.052)*registeredLights.g;
        `;
      } else {
        emission=sample+`
          // The photography already includes the visible shop interiors.
          // Preserve its real doors, displays and dark frame outlines.
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(.61,.58,.50)*registeredLights.g;
          float phase=fract(round(wallPhase)*.61803399);
          totalEmissiveRadiance+=roomWhite(.29+.58*phase,.56)*.22*registeredLights.r;
        `;
      }
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n'+emission);
  };
  m.customProgramCacheKey=()=>'shanghai-imported-night/'+type+(mask ? '/masked' : '');
  return m;
}

// Streamed clones share their source textures. Night materials belong to the
// instance; switching another scene to daytime cannot mutate a live night wall.
export async function importedFacadeLighting(groups, native = false) {
  const kinds=new Map(), meshes=[];
  for (const group of groups) group.traverse(mesh=>{
    if (!mesh.isMesh) return;
    const originals=[].concat(mesh.material);
    let selected=false;
    for (const mat of originals) {
      const type=kind(mat) ?? (native && namedGlazing(mat) ? 'pane' : null);
      if (type) {kinds.set(mat,type);selected=true;}
    }
    if (selected) meshes.push([mesh,mesh.material,originals]);
  });
  if (!meshes.length) return null;
  const types=new Set(kinds.values());
  const [fg,photo]=await Promise.all([
    types.has('worldbuild') ? loadMask('worldbuild-facade-light.webp') : null,
    types.has('huaihai') ? loadMask('huaihai-interior-mask.webp') : null,
  ]);
  const variants=new Map(), panes=new Map();
  for (const [day,type] of kinds) {
    if (type==='pane') {
      // Native route geometry can share its loaded GLB with a night scene.
      const coated=day.clone();
      coated.onBeforeCompile=shader=>daylightGlazing(shader, authoredPane(day));
      coated.customProgramCacheKey=()=>'native-glass/'+authoredPane(day);
      panes.set(day,coated);
    } else prepareDayPhoto(day,type,type==='worldbuild'?fg:photo);
  }
  let active;
  function apply(select) {
    for (const [mesh,original,materials] of meshes) {
      if (Array.isArray(original))
        mesh.material=materials.map((m,i)=>kinds.has(m)?select(m):mesh.material[i]);
      else mesh.material=select(original);
    }
  }
  function setNight(night) {
    if (active===night) return;
    active=night;
    if (night && !variants.size)
      for (const [day,type] of kinds)
        if (type!=='pane') variants.set(day,nightVariant(day,type,type==='worldbuild'?fg:photo));
    apply(m => (night ? variants : panes).get(m) ?? m);
  }
  return {setNight,dispose() {
    apply(m=>m);
    for (const material of panes.values()) material.dispose();
    for (const material of variants.values()) material.dispose();
    variants.clear();
  }};
}
