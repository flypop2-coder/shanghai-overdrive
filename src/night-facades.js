import * as T from 'three';
import { Batch } from './city-geometry.js';
import { daylightGlazing } from './daylight-glazing.js';
import { lampSpectrum } from './shanghai-night-use.js';

const uses = {home:1,office:2,hotel:3,retail:4,industrial:5,civic:6};
const storeyHeight = [3.35,3.05,3.85,3.35,3.65,4.6,3.6];
const bayWidth = [3.2,2.9,2.15,3.05,3.55,4.5,3.35];
// Source canvas geometry for each ordinary 32-pixel facade module.
export const dayWindowPads = [6,1,6,7];
export const dayWindowHeights = [18,28,18,18];

// Face positions are batched. Each vertex carries coordinates in bays and
// storeys plus the building's stable identity and use; lights need no meshes.
export class FacadeBatch extends Batch {
  constructor() {
    super();
    this.rooms = [];
  }
  wall(a,b,c,d,color,uv,profile,x0,x1,y0,y1,use=profile.use) {
    this.quad(a,b,c,d,color,uv);
    const seed=profile.seed+(profile.casement?65536:0);
    this.rooms.push(x0,y0,seed,use, x1,y0,seed,use, x1,y1,seed,use,
      x0,y0,seed,use, x1,y1,seed,use, x0,y1,seed,use);
  }
  mesh(material) {
    const mesh = super.mesh(material);
    if (mesh) mesh.geometry.setAttribute('facadeRoom',new T.Float32BufferAttribute(this.rooms,4));
    return mesh;
  }
}

export function facadeProfile(known, id, ring, height, base, style, tag) {
  let use = uses[known?.use] ?? uses[tag];
  if (!use) {
    if (['residential','apartments','house','terrace','detached'].includes(tag)) use=uses.home;
    else if (tag==='commercial' || style===1) use=uses.office;
    else if (style===3) use=uses.industrial;
    else use=0;
  }
  // Geometry-only legacy buildings have no OSM id. Use a footprint anchor
  // that is independent of streaming order, time of day or camera position.
  const identity = id || (Math.imul(Math.round(ring[0][0]*10),73856093) ^ Math.imul(Math.round(ring[0][1]*10),19349663));
  let bits=Math.imul(identity ^ (identity>>>16),0x45d9f3b);
  bits=Math.imul(bits ^ (bits>>>16),0x45d9f3b);
  const seed=(bits ^ (bits>>>16)) & 65535;
  const guessed=Math.max(1,Math.round((height-base)/storeyHeight[use]));
  // On raised building parts the tagged level count can include the floors
  // below the part. Only fit the whole count on a ground-based facade.
  const floors=base<1 && known?.levels ? known.levels : guessed;
  return {seed,use,bay:bayWidth[use],storey:Math.max(.2,height-base)/Math.max(1,floors)};
}

const columns=256, floorsPerUse=64, rows=512;
const tenants = [
  [1,4,.29], [1,3,.12], [3,11,.56], [1,2,.19], [2,6,.38], [3,8,.44], [2,6,.48],
];
export function roomSchedules() {
  const data=new Uint8Array(columns*rows*4);
  let state=0x29cd8e27;
  const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  for (let kind=0;kind<tenants.length;kind++) {
    const [min,max,shared]=tenants[kind];
    for (let floor=0;floor<floorsPerUse;floor++) {
      const wholeFloor=random(), floorWhite=random(), floorLevel=random();
      for (let bay=0;bay<columns;) {
        const end=Math.min(columns,bay+min+Math.floor(random()*(max-min+1)));
        const activity=wholeFloor*shared+random()*(1-shared);
        const lamp=.27+.55*(kind===2 ? .62*floorLevel+.38*random() : random());
        const white=kind===2 ? .55+.41*(.65*floorWhite+.35*random()) :
          kind===3 ? .13+.46*random() : .1+.79*random();
        const curtain=random();
        for (;bay<end;bay++) {
          const j=((kind*floorsPerUse+floor)*columns+bay)*4;
          data[j]=Math.round(255*activity);
          data[j+1]=Math.round(255*lamp);
          data[j+2]=Math.round(255*white);
          data[j+3]=Math.round(255*(curtain*.72+.28*random()));
        }
      }
    }
  }
  return data;
}

let schedules;
function occupancyTexture() {
  if (!schedules) {
    schedules=new T.DataTexture(roomSchedules(),columns,rows,T.RGBAFormat);
    schedules.magFilter=schedules.minFilter=T.NearestFilter;
    schedules.name='上海夜间 · 楼层与房间';
    schedules.needsUpdate=true;
  }
  return schedules;
}

function windowMask(layout) {
  if (layout>=4) {
    // The four photographed walls have offset, irregular openings. The atlas
    // matches the original UVs, including the deep reveal under the awning.
    const slot=layout-4, ox=slot%2, oy=1-Math.floor(slot/2);
    return `
      vec2 scanUV=(vec2(${ox}.,${oy}.)+(fract(vMapUv)*254.+1.)/256.)*.5;
      float aperture=textureGrad(facadeOpenings,scanUV,dFdx(vMapUv)*.4961,dFdy(vMapUv)*.4961).r;
      vec2 pane=fract(vFacadeRoom.xy);
      ${layout===5 ? 'aperture*=mix(1.,smoothstep(.08,.17,pane.y)*(1.-smoothstep(.86,.96,pane.y)),detail);' : ''}
    `;
  }
  // Match the rectangles painted by dayFacade, including CanvasTexture's
  // flipped Y axis. The same physical pane must occupy the same wall at night.
  const glass = layout === 1;
  const pad = dayWindowPads[layout]/32;
  const sill = Math.max(.026,(32-5-dayWindowHeights[layout])/32);
  return `
    vec2 loc=fract(vMapUv*8.);
    vec2 edge=max(min(fwidth(vMapUv*8.)*.52,vec2(.14)),vec2(.004));
    float aperture=smoothstep(${pad}-edge.x,${pad}+edge.x,loc.x)*
      (1.-smoothstep(${1-pad}-edge.x,${1-pad}+edge.x,loc.x))*
      smoothstep(${sill}-edge.y,${sill}+edge.y,loc.y)*
      (1.-smoothstep(.84375-edge.y,.84375+edge.y,loc.y));
    float frame=1.-smoothstep(.014,.024+edge.x,abs(loc.x-.4906));
    aperture*=1.-frame*detail*.97;
    aperture=mix(${glass ? .72 : .33},aperture,detail);
    vec2 pane=clamp((loc-vec2(${pad},${sill}))/vec2(${1-2*pad},${.84375-sill}),0.,1.);
  `;
}

export function nightFacadeMaterial(dayMap, layout, apertures, night, lighting) {
  const material = new T.MeshStandardMaterial({map:dayMap,roughness:.93,metalness:0,vertexColors:true,side:T.DoubleSide});
  let dark = !!night;
  material.name='上海街坊 · '+['粉刷外墙','玻璃幕墙','砖石','金属外墙','高窗','实拍幕墙','雨篷窗','店面'][layout];
  material.userData.setNight = value => {
    if (dark === !!value) return;
    dark = !!value;
    material.needsUpdate = true;
  };
  material.onBeforeCompile=shader=>{
    // Three keeps the latest uniform set when a cached day/night program is reused.
    shader.uniforms.facadeSchedules={value:occupancyTexture()};
    if(layout>=4)shader.uniforms.facadeOpenings={value:apertures};
    shader.vertexShader='attribute vec4 facadeRoom; varying vec4 vFacadeRoom;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvFacadeRoom=facadeRoom;');
    shader.fragmentShader='varying vec4 vFacadeRoom;\n'+(layout>=4?'uniform sampler2D facadeOpenings;\n':'')+shader.fragmentShader;
    if (!dark) {
      shader.fragmentShader='uniform sampler2D facadeSchedules;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 span=fwidth(vFacadeRoom.xy);
        float detail=1.-smoothstep(.25,1.10,max(span.x,span.y));
        ${windowMask(layout)}
        float property=mod(floor(vFacadeRoom.z+.5),65536.);
        float finish=mod(property,19.)/18.;
        // Stone soffits, window returns and the bottom few metres are
        // sheltered from sky fill. Keep the surveyed brick/stone colour.
        float canyon=smoothstep(.04,3.7,vFacadeRoom.y);
        diffuseColor.rgb*=mix(.77,1.,canyon);
        ${layout < 4 ? `
          vec3 renderTint=mix(vec3(.73,.765,.80),vec3(1.02,.94,.81),finish);
          diffuseColor.rgb*=mix(renderTint,vec3(1.),aperture);
          float belowSill=1.-smoothstep(.01,.10+edge.y,abs(loc.y-${Math.max(.026,(32-5-dayWindowHeights[layout])/32)}+.07));
          diffuseColor.rgb*=1.-.18*belowSill*detail;
        ` : ''}
        // One blind setting per real tenant group. Curtains share the
        // same registration and opening mask as their night counterparts.
        vec2 room=floor(vFacadeRoom.xy);
        vec2 suite=vec2(mod(room.x+mod(property,256.)+37.*floor(room.y/64.),256.),
          floor(vFacadeRoom.w+.5)*64.+mod(room.y+floor(property/256.),64.));
        float blind=texture2D(facadeSchedules,(suite+.5)/vec2(256.,512.)).a;
        float halfWidth=.018+min(span.y,.30)*.5;
        float fold=smoothstep(blind-.01-halfWidth,blind+.01+halfWidth,pane.y);
        float lowered=smoothstep(.42,.75,1.-blind)*fold;
        vec3 inside=diffuseColor.rgb*(.65+.24*finish)+vec3(.022,.031,.037);
        inside=mix(inside,vec3(.36,.342,.293),lowered*.55);
        float reveal=smoothstep(.0,.16,min(pane.x,1.-pane.x))*smoothstep(.0,.24,1.-pane.y);
        ${layout < 4 ? 'inside*=.63+.37*reveal;' : ''}
        diffuseColor.rgb=mix(diffuseColor.rgb,inside,aperture*detail);
      `).replace('#include <lights_fragment_maps>',`
        #include <lights_fragment_maps>
        irradiance*=mix(.51,.86,canyon);
        iblIrradiance*=mix(.29,.64,canyon);
      `);
      // The upper bit marks traditional, subdivided apartment windows.
      // Retain the photographed shop colour and soften the sky reflection
      // in small steel casements without changing adjacent office towers.
      if(layout===1)shader.fragmentShader=shader.fragmentShader.replace(
        'totalDiffuse + totalSpecular + totalEmissiveRadiance',
        'totalDiffuse + totalSpecular*mix(vec3(1.),vec3(.46,.41,.33),step(65535.5,vFacadeRoom.z)) + totalEmissiveRadiance');
      daylightGlazing(shader,'aperture',layout===1 ? 'mix(.155,.356,step(65535.5,vFacadeRoom.z))' : layout===5 ? '.155' : '.21');
      return;
    }
    // The original night wall used only Lambertian scene illumination before
    // adding the registered window lights. Omit IBL and GGX from this variant.
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_maps>','')
      .replace('totalDiffuse + totalSpecular + totalEmissiveRadiance','totalDiffuse + totalEmissiveRadiance');
    shader.fragmentShader=lampSpectrum+'uniform sampler2D facadeSchedules;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        {
          vec2 span=fwidth(vFacadeRoom.xy);
          float detail=1.-smoothstep(.25,1.10,max(span.x,span.y));
          float seed=mod(floor(vFacadeRoom.z+.5),65536.), kind=floor(vFacadeRoom.w+.5);
          vec2 room=floor(vFacadeRoom.xy);
          float row=mod(room.y+floor(seed/256.),64.);
          float col=mod(room.x+mod(seed,256.)+37.*floor(room.y/64.),256.);
          vec4 tenant=texture2D(facadeSchedules,(vec2(col,kind*64.+row)+.5)/vec2(256.,512.));
          float occupancy=.65+mod(seed,17.)*.009;
          if(kind==2.)occupancy-=.012;
          if(kind==3.)occupancy-=.059;
          if(kind>=5.)occupancy+=.085;
          if(kind==4. && vFacadeRoom.y<1.)occupancy-=.23;
          float lit=smoothstep(occupancy-.032,occupancy+.032,tenant.r);
          ${windowMask(layout)}
          float luma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
          vec3 paint=mix(vec3(luma),diffuseColor.rgb,.50);
          vec3 wall=min(outgoingLight*.54,paint*.30)+paint*.037;
          vec3 eye=normalize(vViewPosition);
          float grazing=1.-clamp(abs(dot(eye,normal)),0.,1.);
          float sky=.52+.48*clamp(vFacadeRoom.y*.06,0.,1.);
          vec3 reflection=vec3(.008,.011,.014)+vec3(.013,.017,.020)*sky*(.18+.82*grazing*grazing);
          reflection+=vec3(.016,.015,.013)*min(luma,.5);
          float interior=.48;
          if(aperture>.015 && detail>0.) {
            // Project the rear wall and ceiling behind the glass. At an oblique
            // street-level angle the reveal hides part of the illuminated room.
            vec3 up=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));
            vec3 tangent=normalize(cross(up,normal));
            vec2 back=pane+vec2(dot(eye,tangent)*.19,dot(eye,up)*.14)/max(.38,1.-grazing);
            float reveal=smoothstep(-.12,.12,back.x)*(1.-smoothstep(.88,1.12,back.x));
            float top=smoothstep(.48,.94,back.y);
            float shade=mix(.49,1.,smoothstep(tenant.a*.70-.03,tenant.a*.70+.03,back.y));
            if(kind==2. || kind==4. || kind>=5.) {
              // Ceiling returns and a recessed linear fixture, seen across a
              // tenant bay. The lower wall is substantially dimmer.
              float stripY=.73+.09*tenant.a+.055*(back.x-.5);
              float strip=1.-smoothstep(.017,.047+min(span.y,.09),abs(back.y-stripY));
              float jamb=1.-.42*(1.-smoothstep(.02,.10+min(span.x,.12),abs(back.x-.19-tenant.a*.20)));
              interior=(.22+.51*top+.36*strip)*jamb;
            } else {
              float opening=.12+tenant.a*.47;
              float curtain=mix(.42,1.,smoothstep(opening-.05,opening+.06,back.x));
              float folds=.94+.06*cos(back.x*47.+tenant.a*5.)*detail;
              interior=(.43+.42*top)*shade*curtain*folds;
            }
            interior=mix(.20,interior,reveal);
          }
          // The schedule stores a separate lamp level and white point for
          // each tenant. Keep daylight blinds and existing floor groups.
          float level=clamp((tenant.g-.27)/.55,0.,1.);
          float warmth=kind==3.?1.04-.79*tenant.b:kind==1.?.99-.78*tenant.b:
                       kind==2.?1.23-1.09*tenant.b:kind==4.?.95-.68*tenant.b:1.-tenant.b;
          vec3 white=roomWhite(warmth,fract(tenant.g*13.2+tenant.b*5.7));
          vec3 inside=white*roomPower(level)*interior*lit*(kind==4.?.62:.44);
          // Preserve a subdued building-specific average across the river.
          float meanWarm=kind==3.?.77:kind==2.?.39:kind==1.?.62:.51;
          vec3 distant=roomWhite(meanWarm,.5)*max(0.,1.-occupancy)*(kind==2.?.035:.049);
          inside=mix(distant,inside,detail)*(1.-.48*grazing*grazing);
          outgoingLight=mix(wall,reflection+inside,aperture);
          diffuseColor.rgb=mix(paint*.60,vec3(.012),aperture);
        }
        #include <opaque_fragment>
      `);
  };
  material.customProgramCacheKey=()=> 'shanghai-facade-'+layout+(dark ? '/night' : '/day');
  lighting?.bindSurface(material,'wall');
  return material;
}
