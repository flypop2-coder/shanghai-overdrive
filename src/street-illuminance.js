import {expandStreetLights} from './street-light-chunk.js';
import * as T from 'three';

// Six-metre samples are anchored to Shanghai coordinates. Only tiles reached by
// a lamp allocate texels. One extra sample per side keeps bilinear filtering
// continuous across non-adjacent atlas slots.
const metres=6, pixels=64, span=pixels*metres, stride=pixels+2, deckStep=5.5;
const key=(x,z)=>x+','+z;

function texture(bytes,w,h,format=T.RGBAFormat,filter=T.LinearFilter) {
  const map=new T.DataTexture(bytes,w,h,format);
  map.minFilter=map.magFilter=filter;
  map.generateMipmaps=false;
  map.unpackAlignment=1;
  map.needsUpdate=true;
  return map;
}

function optic(x,z,{surfaceY,height,ux,uz,width,tier,subgrade=false,openCut=false}) {
  const aim=Math.min(width*.28,height*.7);
  const across=Math.max(height*1.12,Math.min(height*1.8,width*.72+2),subgrade ? width*.53 : 0);
  const along=Math.max(subgrade ? 16 : 0,height*2.95);
  return {x:x+ux*aim,z:z+uz*aim,y:surfaceY,ux,uz,across,along,
    peak:openCut ? 15 : subgrade ? 26 : [13.5,20,25][tier],subgrade};
}

function stamp(s, page, tile, side, channels) {
  const x0=tile.x*span-metres,z0=tile.z*span-metres;
  const radius=Math.max(s.along,s.across);
  const level=channels===1 ? 0 : T.MathUtils.clamp(s.y/deckStep,0,3);
  const low=Math.floor(level),high=Math.ceil(level);
  const f=T.MathUtils.smoothstep(level-low,.13,.87);
  const gain0=1-T.MathUtils.smoothstep(f,.42,1),gain1=T.MathUtils.smoothstep(f,0,.58);
  const first=Math.max(0,Math.floor((s.x-radius-x0)/metres)),last=Math.min(stride-1,Math.floor((s.x+radius-x0)/metres));
  const top=Math.max(0,Math.floor((s.z-radius-z0)/metres)),bottom=Math.min(stride-1,Math.floor((s.z+radius-z0)/metres));
  for(let j=top;j<=bottom;j++) {
    const dz=z0+(j+.5)*metres-s.z;
    for(let i=first;i<=last;i++) {
      const dx=x0+(i+.5)*metres-s.x;
      const across=(dx*s.ux+dz*s.uz)/s.across,along=(dz*s.ux-dx*s.uz)/s.along;
      const k=1-across*across-along*along;
      if(k<=0) continue;
      const strength=4*s.peak*k*k, index=channels*((tile.v*stride+j)*side+tile.u*stride+i);
      page[index+low]=Math.min(255,page[index+low]+Math.round(strength*gain0));
      if(high!==low)page[index+high]=Math.min(255,page[index+high]+Math.round(strength*gain1));
    }
  }
}

function worldAtlas(sources) {
  const tiles=new Map();
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity,subgrade=false;
  for(const s of sources) {
    const r=Math.max(s.across,s.along)+metres;
    for(let x=Math.floor((s.x-r)/span);x<=Math.floor((s.x+r)/span);x++)
      for(let z=Math.floor((s.z-r)/span);z<=Math.floor((s.z+r)/span);z++) {
        const id=key(x,z);
        let tile=tiles.get(id);
        if(!tile) {tile={x,z,sources:[]};tiles.set(id,tile);}
        tile.sources.push(s);
        minX=Math.min(minX,x);maxX=Math.max(maxX,x);
        minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
      }
    subgrade ||= s.subgrade;
  }
  if(!tiles.size)return null;
  const columns=Math.ceil(Math.sqrt(tiles.size)),w=columns*stride,h=Math.ceil(tiles.size/columns)*stride;
  const width=maxX-minX+1,height=maxZ-minZ+1,index=new Uint8Array(width*height*2);
  const surface=new Uint8Array(w*h*4),tunnel=subgrade ? new Uint8Array(w*h) : null;
  let n=0;
  for(const tile of tiles.values()) {
    tile.u=n%columns;tile.v=Math.floor(n/columns);n++;
    const i=2*((tile.z-minZ)*width+tile.x-minX);
    index[i]=tile.u+1;index[i+1]=tile.v+1;
    for(const s of tile.sources) stamp(s,s.subgrade?tunnel:surface,tile,w,s.subgrade?1:4);
  }
  const road=texture(surface,w,h),table=texture(index,width,height,T.RGFormat,T.NearestFilter);
  const tube=tunnel && texture(tunnel,w,h,T.RedFormat);
  road.name='上海道路常亮照度';table.name='上海路灯地理索引';
  return {road,table,tube,bounds:new T.Vector4(minX,minZ,width,height),size:new T.Vector2(1/w,1/h),
    dispose() {road.dispose();table.dispose();tube?.dispose();}};
}

const surveySources=new WeakMap();
function surveyedOptics(survey) {
  if(!survey)return [];
  if(!surveySources.has(survey)) {
    const sources=[];
    for(const posts of survey.cells.values()) for(const p of posts) {
      const reach=p.underDeck ? .45 : 2.06*p.height/10;
      sources.push(optic(p.x+p.ux*reach,p.z+p.uz*reach,{...p,surfaceY:p.y}));
    }
    surveySources.set(survey,sources);
  }
  return surveySources.get(survey);
}

const lookup=`
  uniform sampler2D streetLuxMap,streetLuxTiles,streetLuxTunnel;
  uniform vec4 streetLuxBounds;
  uniform vec2 streetLuxTexel;
  uniform float streetLuxEnabled,streetTunnelActive;
  varying vec3 vStreetLuxPosition;
  vec2 streetUV(vec2 world) {
    vec2 p=world/${span}., cell=floor(p)-streetLuxBounds.xy;
    if(any(lessThan(cell,vec2(0.))) || any(greaterThanEqual(cell,streetLuxBounds.zw)))return vec2(-1.);
    vec2 slot=floor(texture2D(streetLuxTiles,(cell+.5)/streetLuxBounds.zw).rg*255.+.5)-1.;
    if(slot.x<0.)return vec2(-1.);
    return (slot*${stride}.+1.+fract(p)*${pixels}.)*streetLuxTexel;
  }
`;

// The four nearby point lights are for moving cars and people. Static road
// receivers already integrate every pole, including these same four; adding a
// second direct term made a pool brighten whenever the player approached it.
const pointLightCall='getPointLightInfo( pointLight, geometryPosition, directLight );';
const staticLights=pointLightCall+
  '\nif (abs(pointLight.distance-34.)<.001 && (streetLuxEnabled>.5 || (streetTunnelActive>.5 && vStreetLuxPosition.y<-.7))) directLight.color=vec3(0.);';

export function streetIlluminance(survey) {
  const extras=new Set(),bound=new WeakSet(),base=surveyedOptics(survey);
  const uniforms={streetLuxMap:{value:null},streetLuxTiles:{value:null},streetLuxTunnel:{value:null},
    streetLuxBounds:{value:new T.Vector4()},streetLuxTexel:{value:new T.Vector2()},
    streetLuxEnabled:{value:0},streetTunnelActive:{value:0}};
  let atlas,dirty=true,tunnels=0;
  return {
    add(x,z,profile) {
      if(profile.inInventory)return;
      const source=optic(x,z,profile);extras.add(source);dirty=true;
      if(source.subgrade)tunnels++;
      return ()=>{if(extras.delete(source)){dirty=true;if(source.subgrade)tunnels--;}};
    },
    update(position,night) {
      if(dirty && (night || tunnels)) {
        atlas?.dispose();atlas=worldAtlas([...base,...extras]);dirty=false;
        uniforms.streetLuxMap.value=atlas?.road??null;uniforms.streetLuxTiles.value=atlas?.table??null;
        uniforms.streetLuxTunnel.value=atlas?.tube??null;
        if(atlas){uniforms.streetLuxBounds.value.copy(atlas.bounds);uniforms.streetLuxTexel.value.copy(atlas.size);}
      }
      uniforms.streetLuxEnabled.value=Number(!!atlas && night);
      uniforms.streetTunnelActive.value=Number(!!atlas?.tube && tunnels>0);
    },
    bindSurface(material,receiver='road') {
      if(!material || bound.has(material))return;
      bound.add(material);
      const original=material.onBeforeCompile;
      const cache=Object.hasOwn(material,'customProgramCacheKey') ? material.customProgramCacheKey.bind(material) : ()=>original.toString();
      material.onBeforeCompile=function(shader,renderer) {
        original.call(this,shader,renderer);
        Object.assign(shader.uniforms,uniforms);
        shader.vertexShader='varying vec3 vStreetLuxPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\nvStreetLuxPosition=(modelMatrix*vec4(transformed,1.)).xyz;');
        shader.fragmentShader=lookup+expandStreetLights(shader.fragmentShader).replace(pointLightCall,staticLights)
          .replace('#include <opaque_fragment>',`
            if (streetLuxEnabled>.5 || streetTunnelActive>.5) {
              vec2 uv=streetUV(vStreetLuxPosition.xz);
              if(uv.x>=0.) {
                float y=vStreetLuxPosition.y;
                float groundWeight=${receiver==='terrain'?'1.':'smoothstep(-1.65,-.16,y)'};
                if (groundWeight<1. && streetTunnelActive>.5) {
                  float lux=texture2D(streetLuxTunnel,uv).r;
                  vec3 ceiling=diffuseColor.rgb*vec3(2.05,1.89,1.65)*lux;
                  if(streetLuxEnabled<.5)outgoingLight=mix(outgoingLight,min(outgoingLight,diffuseColor.rgb*.42)+ceiling,(1.-groundWeight)*smoothstep(0.,.1,lux));
                  else outgoingLight+=ceiling*(1.-groundWeight);
                }
                if(streetLuxEnabled>.5 && groundWeight>0.) {
                  vec4 levels=texture2D(streetLuxMap,uv);
                  float deck=clamp(y/${deckStep},0.,3.);
                  deck=floor(deck)+smoothstep(.13,.87,fract(deck));
                  float lux=deck<1. ? mix(levels.r,levels.g,deck) : deck<2. ? mix(levels.g,levels.b,deck-1.) : mix(levels.b,levels.a,deck-2.);
                  ${receiver==='terrain'?'lux=max(max(levels.r,levels.g),max(levels.b,levels.a));':''}
                  ${receiver==='wall'?'lux=levels.r*.48*(1.-smoothstep(1.5,13.,y));':''}
                  outgoingLight+=diffuseColor.rgb*vec3(2.06,1.81,1.53)*lux*groundWeight;
                }
              }
            }
            #include <opaque_fragment>
          `);
      };
      material.customProgramCacheKey=()=>cache()+'-world-street-illuminance-'+receiver;
      material.needsUpdate=true;
    },
    dispose(){atlas?.dispose();extras.clear();},
  };
}
