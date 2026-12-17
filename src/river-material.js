import { DoubleSide, LinearFilter, LinearMipmapLinearFilter, Matrix4, NearestFilter, RepeatWrapping, ShaderMaterial, TextureLoader, UniformsLib, UniformsUtils, Vector4 } from 'three';
import { stillWaterY } from './huangpu-tide.js';
import { streetSunDirection } from './race-atmosphere.js';
import { bindRiverReflection, paddockLake } from './river-reflection.js';

import shoreSurvey from './bund-shoreline.json' with {type:'json'};

const {imageOrigin:[left,top],imageSize:[width,height],pixelMetres} = shoreSurvey;
const maps = new Map();
function riverTexture(file) {
  if (typeof document === 'undefined') return null;
  if (!maps.has(file)) {
    const surveyTexture = new TextureLoader().load('assets/shanghai/'+file);
    surveyTexture.flipY = false;
    if (file === 'river-ripples.png' || file === 'huangpu-wave-field.png') {
      surveyTexture.wrapS = surveyTexture.wrapT = RepeatWrapping;
      surveyTexture.minFilter = LinearMipmapLinearFilter;
      surveyTexture.anisotropy = 2;
    } else {
      surveyTexture.generateMipmaps = false;
      surveyTexture.minFilter = file === 'huangpu-wave-chart.png' ? NearestFilter : LinearFilter;
      if (file === 'huangpu-wave-chart.png') surveyTexture.magFilter = NearestFilter;
    }
    maps.set(file,surveyTexture);
  }
  return maps.get(file);
}

// Historic banks use the same metre frame, tide transport and slope fields.
// Their stone edges, moorings and pond levels belong to the period plan.
export function waterMaterial(night = false, periodReflection = null) {
  const historic = !!periodReflection;
  const material = new ShaderMaterial({
    name: '上海河流 · 岸线与倒影', side: DoubleSide,
    defines: historic ? {PERIOD_WATER:1} : {}, fog:historic,
    uniforms: {
      ...(historic ? {...UniformsUtils.clone(UniformsLib.fog),periodBank:{value:new Vector4(0,0,1,0)}} : {}),
      clock: {value:0}, tideLevel:{value:stillWaterY}, tidalCurrent:{value:0}, night: {value:Number(night)}, channel: {value:riverTexture('river-flow.png')},
      tideTravel:{value:0}, waveField:{value:riverTexture('huangpu-wave-field.png')}, waveChart:{value:riverTexture('huangpu-wave-chart.png')},
      ripples: {value:riverTexture('river-ripples.png')}, bank: {value:historic ? null : riverTexture('bund-bank-field.png')},
      hasReflection: {value:0}, riverProjection: {value:new Matrix4()}, reflectedScene: {value:null},
      sunDirection: {value:streetSunDirection}, daySkyMap: {value:null}, daySkyStrength: {value:0},
    },
    vertexShader: `
      #include <fog_pars_vertex>
      uniform mat4 riverProjection;
      uniform float tideLevel;
      attribute vec3 riverProfile;
      varying vec3 hydro;
      varying vec3 wp;
      varying vec4 reflected;
      void main(){
        vec4 world = modelMatrix * vec4(position,1.);
        hydro = riverProfile;
        #ifndef PERIOD_WATER
          world.y += riverProfile.x*(tideLevel-(-0.23));
        #endif
        wp = world.xyz;
        reflected = riverProjection * world;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float clock, night, hasReflection, tidalCurrent, tideTravel;
      varying vec3 hydro;
      #ifdef PERIOD_WATER
        uniform vec4 periodBank;
      #endif
      uniform vec3 sunDirection;
      uniform samplerCube daySkyMap;
      uniform float daySkyStrength;
      uniform sampler2D channel, bank, ripples, reflectedScene, waveChart, waveField;
      varying vec3 wp;
      varying vec4 reflected;

      // At a creek mouth blend sampled slopes, not unrelated UV origins:
      // interpolating kilometres of station into world X would compress the ripples.
      vec3 rippleField(vec2 inlandUV,vec2 riverUV,float weight){
        if(weight<=.001) return texture2D(ripples,inlandUV).rgb*2.-1.;
        if(weight>=.999) return texture2D(ripples,riverUV).rgb*2.-1.;
        return mix(texture2D(ripples,inlandUV).rgb,texture2D(ripples,riverUV).rgb,weight)*2.-1.;
      }
      // Decode before interpolation: filtering the two bytes of station as
      // colours introduces steps as the lower byte rolls over.
      vec2 chartPoint(ivec2 cell) {
        vec3 code=texelFetch(waveChart,clamp(cell,ivec2(0),textureSize(waveChart,0)-1),0).rgb;
        return vec2(dot(code.rg,vec2(256.,1.))*382.5, (code.b*255.-128.)*10.);
      }
      vec2 riverCoordinates(vec2 world, inout vec2 downstream){
        vec2 grid=(world-vec2(-27648.,-23552.))/64.;
        ivec2 cell=ivec2(floor(grid)); vec2 f=fract(grid);
        vec2 a=chartPoint(cell), b=chartPoint(cell+ivec2(1,0));
        vec2 c=chartPoint(cell+ivec2(0,1)), d=chartPoint(cell+ivec2(1,1));
        vec2 gradient=vec2(mix(b.x-a.x,d.x-c.x,f.y),mix(c.x-a.x,d.x-b.x,f.x))/64.;
        if(dot(gradient,gradient)>.025) downstream=normalize(gradient);
        return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
      }

      void main(){
        vec2 uv = (wp.xz-vec2(-6656.,-4096.))/vec2(9216.,6912.);
        vec4 field = texture2D(channel,clamp(uv,0.,1.));
        float mapped = step(0.,min(uv.x,uv.y))*step(max(uv.x,uv.y),1.)*step(.25,field.a);
        vec2 flow = mix(vec2(.4,-.91),field.rg*2.-1.,mapped);
        float mainChannel = smoothstep(.18,.8,length(hydro.yz));
        flow = normalize(mix(flow,hydro.yz,mainChannel)+vec2(.0001));
        float tidal = clamp(hydro.x,0.,1.);
        float current = tidalCurrent*tidal;
        float creek = smoothstep(.52,.96,field.a)*mapped;
        #ifdef PERIOD_WATER
          creek = 1.-tidal;
        #endif
        float shore = (1.-smoothstep(.02,.32,field.b))*mapped;
        // Sample slopes before normalizing. Mip filtering then averages tiny
        // ripples to a flat normal as their projected size drops below a pixel.
        vec2 p = wp.xz;
        vec3 v = normalize(cameraPosition-wp);
        float footprint = max(fwidth(wp.x),fwidth(wp.z));
        // q.x increases towards Wusongkou. All scales share one transported
        // river coordinate, independent of the water mesh or camera position.
        vec2 q=p;
        if(tidal>.001) {
          vec2 chart=riverCoordinates(p,flow);
          q=vec2(chart.x-tideTravel, chart.y);
        }
        vec2 crossFlow=vec2(-flow.y,flow.x);
        vec3 wind=rippleField(p/619.+clock*vec2(-.0016,.0009),q/419.,tidal);
        mat2 swellAxes=mat2(.8,.6,-.6,.8), chopAxes=mat2(.28,-.96,.96,.28);
        vec3 swell=rippleField(swellAxes*p/113.+clock*vec2(-.014,.003)+.17*wind.rg,
                               vec2(q.x/124.,q.y/179.)+.12*wind.rg,tidal);
        float strength=smoothstep(.04,1.15,abs(current));
        // Sample long and short wave packets at different headings and speeds.
        // The atlas stores coherent height and derivatives of short-crested
        // packets. Different headings, scales and slip let crests merge and
        // split while their common transport still follows the surveyed river.
        const vec2 broadTile=vec2(131.,109.), shortTile=vec2(57.,64.);
        const mat2 oblique=mat2(.866,.5,-.5,.866);
        const float waveNumber=62.83185; // 2*pi*10 cycles per atlas
        vec2 broadUV=(q+vec2(6.4*wind.b+1.8*swell.g,4.8*wind.r+.16*clock))/broadTile;
        float seam=0., relief=0., crest=0., broadHeight=0.;
        vec2 gravitySlope=vec2(0.);
        if(tidal>.001){
          vec4 broad=texture2D(waveField,broadUV);
          vec2 shortUV=oblique*(q+vec2(-.19*tideTravel+.19*clock,-.48*clock)
                                  +3.7*swell.gr)/shortTile+vec2(.39,.73);
          vec4 shortWave=texture2D(waveField,shortUV);
          // The upper half of alpha stores exposure to local chop.
          float exposure=smoothstep(.555,.952,.72*broad.a+.28*shortWave.a);
          float roughPatch=.40+.87*exposure;
          seam=exposure*strength*tidal;
          broadHeight=tidal*(.34+.21*strength)*roughPatch;
          float shortHeight=tidal*(.15+.12*strength)*(.48+.88*exposure);
          vec3 h=broad.rgb*2.-1., s=shortWave.rgb*2.-1.;
          vec2 localSlope=waveNumber*(broadHeight*h.rg/broadTile+
                                       shortHeight*(s.rg/shortTile)*oblique);
          gravitySlope=-(flow*localSlope.x+crossFlow*localSlope.y);
          relief=broadHeight*h.b+shortHeight*s.b;
          crest=.6*h.b+.4*s.b;
        }
        vec2 parallax=v.xz*relief/max(.25,abs(v.y))*(1.-smoothstep(.3,1.8,footprint));
        p+=parallax;
        q+=vec2(dot(parallax,flow),dot(parallax,crossFlow));
        vec3 chop=vec3(0.);
        if(tidal<.999){
          vec2 inlandChop=chopAxes*p/23.7+clock*vec2(.032,-.009)+.10*swell.rg;
          chop=texture2D(ripples,inlandChop).rgb*2.-1.;
        }
        if(tidal>.001){
          const mat2 chopTurn=mat2(.940,-.342,.342,.940);
          vec2 chopUV=chopTurn*(q+vec2(-.08*tideTravel,-.22*clock))/29.+.07*swell.rg+vec2(.17,.53);
          vec3 packet=texture2D(waveField,chopUV).rgb*2.-1.;
          chop=mix(chop,vec3(-packet.rg*chopTurn,packet.b),tidal);
        }
        float gust=smoothstep(-.86,.78,swell.b+.34*wind.b+.28*chop.b+.34*seam);
        vec2 fine=vec2(0.);
        if(tidal<.999){
          vec2 inland=p/3.9+.14*chop.rg+clock*vec2(-.048,.013);
          float cycle=fract(clock*.16+.17*wind.b);
          vec2 dx=dFdx(inland),dy=dFdy(inland);
          vec2 a=textureGrad(ripples,inland-flow*.66*(cycle-.5),dx,dy).rg;
          vec2 b=textureGrad(ripples,inland+vec2(.39,.73)-flow*.66*(fract(cycle+.5)-.5),dx,dy).rg;
          fine=mix(a,b,smoothstep(0.,1.,abs(2.*cycle-1.)))*2.-1.;
        }
        if(tidal>.001){
          const mat2 fineTurn=mat2(.780,.626,-.626,.780);
          vec2 fineUV=fineTurn*(q+vec2(.09*tideTravel,.12*clock))/6.8+.055*chop.rg+vec2(.62,.23);
          vec2 rippleSlope=texture2D(waveField,fineUV).rg*2.-1.;
          fine=mix(fine,-rippleSlope*fineTurn,tidal);
        }
        vec2 ordinary=(.115+.040*wind.b)*(swell.rg*swellAxes)+(.095+.135*gust)*(chop.rg*chopAxes)
                      +(.055+.155*gust)*fine;
        vec2 shortSlope=(.08+.09*gust)*swell.rg+(.08+.14*gust+.045*seam)*chop.rg+(.06+.12*gust)*fine;
        vec2 slope=mix(ordinary,flow*shortSlope.x+crossFlow*shortSlope.y,tidal)+gravitySlope;
        vec4 lakeBounds = vec4(${paddockLake.map(v => v.toFixed(1)).join(',')});
        float lake = step(lakeBounds.x,wp.x)*step(wp.x,lakeBounds.z)*step(lakeBounds.y,wp.z)*step(wp.z,lakeBounds.w);
        #ifdef PERIOD_WATER
          lake=step(hydro.x,-.5);
          shore=0.;
        #else
          // Sheltered pools inside the walls of Yu Garden and the Lotus Pond.
          float yuPool=step(-845.,wp.x)*step(wp.x,-720.)*step(-411.,wp.z)*step(wp.z,-254.);
          // Central Green is an enclosed ornamental lake, away from the tide.
          float centralGreen=step(484.,wp.x)*step(wp.x,628.)*step(-1700.,wp.z)*step(wp.z,-1569.);
          lake=max(lake,max(yuPool,centralGreen));
          slope*=1.-.55*yuPool;
        #endif
        slope *= (1.-.32*creek)*(1.-.21*shore)*(1.-.48*lake);
        float lapping = 0., wash = 0.;
        #ifdef PERIOD_WATER
        vec2 buv=(wp.xz-periodBank.xy)*periodBank.z;
        // Fade before a tile edge can enter the useful area, even on a
        // diagonal camera move. Sheltered ponds have no returning train.
        float reach=periodBank.w*(1.-lake)*(1.-smoothstep(82.,123.,distance(cameraPosition.xz,wp.xz)))
                    *(1.-smoothstep(55.,105.,cameraPosition.y));
        #else
        // Returning wave trains on the masonry quay. Their phase follows the
        // signed distance to the actual wall, even around corners and pier heads.
        vec2 buv = (wp.xz-vec2(${left}.,${top}.))/vec2(${width*pixelMetres}.,${height*pixelMetres}.);
        float reach=1.;
        #endif
        vec3 coast = texture2D(bank,clamp(buv,0.,1.)).rgb;
        float bankDistance = coast.r*63.75-8.;
        float spread = 1.-smoothstep(.32,2.8,fwidth(bankDistance)*2.6);
        vec2 broadDx=dFdx(broadUV), broadDy=dFdy(broadUV);
        vec2 distanceGradient=vec2(dFdx(bankDistance),dFdy(bankDistance));
        spread*=reach;
        if(reach>.001 && bankDistance < 21. && all(greaterThan(buv,vec2(.001))) && all(lessThan(buv,vec2(.999)))){
          vec2 normal = coast.gb*2.-1.;
          float envelope = smoothstep(-1.6,.1,bankDistance)*(1.-smoothstep(1.,21.,bankDistance));
          float packet=mix(.5+.5*sin(clock*.91+wp.x*.082+wp.z*.045+1.45*swell.b),
                           smoothstep(-.40,.47,crest+.28*chop.b+.18*swell.b),tidal);
          if(tidal<.999){
            float phase=bankDistance*1.72+.9*chop.b;
            slope+=normal*(.055*(1.-tidal)*(sin(phase+clock*2.84)+.47*sin(.73*phase-clock*2.36))
                           *envelope*(.29+.71*packet)*spread);
          }
          if(tidal>.001){
            // Reflect the incoming packet about the local quay, so adjacent
            // pieces of shoreline don't pulse in step. Filter at reflected UV scale.
            vec2 wallDirection=normalize(vec2(dot(normal,flow),dot(normal,crossFlow))+vec2(.0001));
            vec2 mirrorStep=2.*wallDirection/broadTile;
            vec2 bounced=textureGrad(waveField,broadUV-bankDistance*mirrorStep,
                                     broadDx-distanceGradient.x*mirrorStep,broadDy-distanceGradient.y*mirrorStep).rg*2.-1.;
            bounced=reflect(waveNumber*broadHeight*bounced/broadTile,wallDirection);
            slope-=.42*envelope*spread*(flow*bounced.x+crossFlow*bounced.y);
          }
          lapping = envelope*packet*spread;
          float broken = .50+.42*chop.b+.40*fine.x;
          float contact = bankDistance-(.27+.59*packet+mix(.19*sin(clock*1.75+wp.x*.27),.19*chop.b,tidal)+1.55*relief);
          wash = exp(-contact*contact*4.)*smoothstep(.48,.90,packet)*smoothstep(.32,.78,broken)*spread;
        }
        vec3 n = normalize(vec3(slope.x,1.,slope.y));
        float grazing = 1.-clamp(dot(v,n),0.,1.);
        float fresnel = .058+mix(.61-.105*tidal,.88,night)*pow(grazing,3.3);
        vec3 body = mix(vec3(.155,.143,.102),vec3(.092,.128,.102),creek);
        vec3 estuary = mix(vec3(.128,.115,.070),vec3(.172,.143,.084),.5+.5*wind.b);
        body = mix(body,estuary,tidal*(1.-lake));
        body = mix(body, vec3(.052,.104,.091), lake);
        body *= (1.+.062*seam)*(1.-.13*shore)*(1.+.040*swell.b+.055*wind.b);
        #ifdef PERIOD_WATER
          // Garden ponds and the tiled municipal swimming baths.
          body=mix(body,vec3(.035,.093,.067),lake);
          body=mix(body,vec3(.055,.205,.208),step(hydro.x,-1.5));
        #else
          body=mix(body,vec3(.064,.113,.047),yuPool);
          body=mix(body,vec3(.028,.105,.097),centralGreen);
          fresnel+=.076*centralGreen;
          fresnel+=mix(-.025,.082,night)*yuPool;
        #endif
        body = mix(body, vec3(.009,.015,.018),night);
        float rough = smoothstep(.06,.85,footprint)*(.40+.60*gust);
        float chopCover = tidal*(.30+.70*strength)*(.27+.48*gust+.25*seam);
        fresnel*=1.-chopCover*(.24-.13*grazing);
        float skyHeight = clamp(reflect(-v,n).y,0.,1.);
        vec3 sky = mix(mix(vec3(.50,.62,.70),vec3(.24,.43,.64),skyHeight),
                       mix(vec3(.042,.058,.075),vec3(.016,.031,.059),skyHeight), night);
        if(daySkyStrength>0.0){
          vec3 skyRay = reflect(-v,n);
          skyRay.y = max(.003,skyRay.y);
          // Unresolved waves broaden reflections. The sharp direct sun glint
          // is integrated below, so cap its contribution in the sky lookup.
          sky = min(textureCube(daySkyMap, skyRay, 2.0+rough).rgb,vec3(3.0))*daySkyStrength;
        }
        vec3 reflectedLight = sky;
        if(hasReflection>.001 && reflected.w>.02){
          vec2 screen = reflected.xy/reflected.w;
          vec2 screenSlope = (viewMatrix*vec4(slope.x,0.,slope.y,0.)).xy;
          vec2 warp = vec2(screenSlope.x*.12, dot(slope,v.xz)*.21);
          warp *= mix(.92,.36,smoothstep(.35,5.,footprint));
          vec2 pos = clamp(screen+warp,.002,.998);
          vec2 spread = vec2(.0014,.0038)*(1.+3.2*grazing+1.8*rough+3.6*chopCover);
          vec3 image = .56*texture2D(reflectedScene,pos).rgb
                     + .22*texture2D(reflectedScene,clamp(pos+spread,.002,.998)).rgb
                     + .22*texture2D(reflectedScene,clamp(pos-spread,.002,.998)).rgb;
          vec2 edge = min(screen,1.-screen);
          float coverage = smoothstep(0.,.025,min(edge.x,edge.y));
          #ifdef PERIOD_WATER
            // Fade warped samples too, so a ripple crossing the edge of
            // the mirror cannot stretch a bright last texel into a stripe.
            vec2 reflectedEdge=min(pos,1.-pos);
            coverage*=hasReflection*smoothstep(.003,.044,min(reflectedEdge.x,reflectedEdge.y));
            fresnel+=lake*.10*coverage;
          #endif
          reflectedLight = mix(sky,image,coverage);
        }
        // Unresolved ripples mix adjacent sky directions on the turbid daylight surface.
        float luminance = dot(reflectedLight,vec3(.2126,.7152,.0722));
        vec3 daylightReflection = mix(vec3(luminance),reflectedLight,.76-.11*tidal)*vec3(1.02,.99,.89);
        reflectedLight = mix(daylightReflection,reflectedLight,night);
        vec3 color = mix(body,reflectedLight,fresnel)*(1.-lapping*.055);
        vec3 aerated = mix(vec3(.48,.48,.39), .20*reflectedLight+vec3(.052,.068,.071),night);
        color = mix(color,aerated,.47*wash);
        // Subpixel waves still spread the sunlight into a wider, dimmer lobe.
        float gloss = mix(145.,66.,rough);
        float glint = (gloss/145.)*pow(max(dot(reflect(-sunDirection,n),v),0.),gloss);
        color += vec3(1.27,1.14,.92)*glint*(1.-night);
        // Diffuse skylight distinguishes windward slopes even when the
        // reflected skyline is nearly black or the sun is outside the shot.
        color *= 1. + tidal*dot(slope,vec2(.42,-.48))*(1.-.58*night);
        // Patchy scattering on the shoulders of steep short waves, without
        // drawing continuous white stripes on the main channel.
        float flecks=smoothstep(.51,.88,chop.b+.31*fine.x)*smoothstep(.18,.55,crest);
        color=mix(color, aerated, .12*chopCover*flecks*(1.-smoothstep(.15,.9,footprint)));
        gl_FragColor = vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  material.userData.riverWater = true;
  material.onBeforeRender = (renderer, scene, camera, geometry, object) => {
    const tide=scene.userData.huangpuTide;
    if(tide) {
      material.uniforms.tideLevel.value=tide.level;
      material.uniforms.tidalCurrent.value=tide.current;
      material.uniforms.tideTravel.value=tide.travel;
      material.uniforms.clock.value=tide.waveTime;
    }
    const sky = scene.background?.isCubeTexture && !material.uniforms.night.value ? scene.background : null;
    material.uniforms.daySkyMap.value = sky;
    material.uniforms.daySkyStrength.value = sky ? scene.backgroundIntensity : 0;
    (periodReflection || bindRiverReflection)(renderer, scene, camera, material.uniforms, object);
  };
  return material;
}
