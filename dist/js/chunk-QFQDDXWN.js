import{a as le}from"./chunk-XHXKOZ5P.js";import{g as ne,h as se,i as ce,l as de}from"./chunk-MMIOR5ON.js";import{b as ae,c as re,l as ie,n as E}from"./chunk-FIBD22LF.js";import{O as Q,Ob as oe,P as N,Q as z,V as $,aa as U,f as T,la as X,ma as C,n as I,oa as J,pa as M,q as V,sa as K,t as H,ta as Z,v as O,w as Y,wa as ee,zb as te}from"./chunk-E2XNRFP5.js";var pe=127572192e-2,be=Date.UTC(2025,0,1)/1e3,ve=2*Math.PI,q=(o,e)=>o-e*Math.floor(o/e);function ue(o){let e=o-be,r=q(e,44714.16),a=r<18e3,l=a?r/18e3:(r-18e3)/(44714.16-18e3),t=.5+.5*Math.cos(ve*q(e,pe)/pe),i=.065*Math.sin(ve*q(e,86164)/86164+.43),p=.915*(.82+.36*t),w=-1.43+i+p*Math.cos((a?1+l:l)*Math.PI),s=(a?-1.02:.81)*(.76+.42*t)*Math.sin(Math.PI*l);return{level:w,current:s,flood:a}}function Me(o=Date.now()/1e3){let e=o,r=0,a={...ue(e),fast:!1,waveTime:r,travel:0};return a.advance=l=>{r+=l,e+=l*(a.fast?180:1);let t=ue(e);a.travel+=.5*(a.current+t.current)*l,Object.assign(a,t,{waveTime:r})},a}var B=new WeakMap;function fe(o,e){let r=B.get(e);!r||o.getRenderTarget()||(B.delete(e),r(o,e))}function Ue(o,e,r,a=!1,{ground:l=.022,hide:t,name:i,radius:p=175,below:w=1/0}={}){let s={value:0},v={value:0},h={value:null},x=new M({transparent:a,depthWrite:!a,side:T,uniforms:{tone:s,known:v,env:h,groundY:{value:l},probe:{value:new z(...r)}},vertexShader:`
      varying vec3 world,n;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        n=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,fragmentShader:`
      varying vec3 world,n;
      uniform samplerCube env;uniform vec3 probe;
      uniform float tone,known,groundY;
      void main(){
        vec3 v=normalize(world-cameraPosition);
        vec3 normal=normalize(n);
        vec3 ray=reflect(v,normal);
        float f=pow(1.-abs(dot(v,normal)),3.);
        vec3 sky=mix(vec3(.74,.85,.96),vec3(.18,.42,.81),smoothstep(.02,.86,ray.y));
        vec3 low=mix(vec3(.064,.11,.041),vec3(.32,.32,.30),smoothstep(-.46,.02,ray.y));
        vec3 fallback=mix(low,sky,smoothstep(-.05,.07,ray.y))*mix(1.,.055,tone);
        vec3 lookup=ray;
        ${a?"":`
        // For downward rays project the hit on the lawn back to the probe.
        // Otherwise all three surfaces repeat the same dark patch of grass.
        if(ray.y<-.01){
          vec3 ground=world-ray*max(0.,world.y-groundY)/ray.y;
          vec3 local=normalize(ground-probe);
          lookup=normalize(mix(ray,local,smoothstep(.01,.23,-ray.y)));
        }`}
        vec3 image=mix(fallback,textureCube(env,lookup).rgb,known);
        ${a?`
        vec3 c=mix(vec3(.126,.257,.29),image*vec3(.79,.96,1.),.86);
        c+=vec3(.05,.11,.13)*f;
        gl_FragColor=vec4(c,.134+.48*f);`:`
        vec3 c=image*vec3(.91,.962,1.)+.048*sky*(1.-.89*tone);
        float edge=.044+.10*f;
        gl_FragColor=vec4(c+edge*vec3(.31,.39,.47)*(1.-tone*.83),1.);`}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}),d=e.isBufferGeometry?new C(e,x):e.mesh(x),y=t??d;d.name=i??(a?"浦东 · 弧面玻璃与竖肋":"滴水园 · 镜面不锈钢"),d.userData.excludeFromRiverReflection=!0,a&&(d.renderOrder=3),o.group.add(d);let c,u,g=0,k=0,m=!1;function f(n,D){if(m||g>=12||performance.now()<k)return;if(!u){let P=typeof window<"u"&&window.matchMedia("(pointer: coarse)").matches;u=new Z(p<50?144:P?192:320),c=new K(.13,12e3,u),c.position.set(...r),c.coordinateSystem=n.coordinateSystem,c.updateCoordinateSystem(),c.updateMatrixWorld()}let L=D.matrixWorldAutoUpdate,S=n.shadowMap,we=S.autoUpdate,xe=n.xr.enabled,ye=y.visible;try{S.autoUpdate=!1,n.xr.enabled=!1,D.matrixWorldAutoUpdate=!1,y.visible=!1;let P=g%6;n.setRenderTarget(u,P),n.render(D,c.children[P]),++g%6===0&&(h.value=u.texture,v.value=1,k=performance.now()+2500)}finally{n.setRenderTarget(null),y.visible=ye,D.matrixWorldAutoUpdate=L,S.autoUpdate=we,n.xr.enabled=xe}}d.onBeforeRender=(n,D,L)=>{if(g>=12||n.getRenderTarget()||performance.now()<k)return;let S=L.position;S.y<w&&Math.hypot(S.x-r[0],S.y-r[1],S.z-r[2])<p&&B.set(D,f)};let{release:_,setNight:A}=o;return o.setNight=n=>{+!!n!==s.value&&(g=0,k=0,v.value=0,s.value=+!!n),A(n)},o.release=()=>{m=!0,h.value=null,u?.dispose(),x.dispose(),_()},d}function he(o){let e=o.getContext();if(!e.createQuery)return null;let r=new M({side:T,colorWrite:!1,depthWrite:!1,toneMapped:!1,uniforms:{tideLevel:{value:-.23},spacing:{value:1}},vertexShader:`
      attribute vec3 riverProfile;
      uniform float tideLevel;
      void main() {
        vec4 world = modelMatrix * vec4(position,1.);
        world.y += riverProfile.x * (tideLevel + .23);
        gl_Position = projectionMatrix * viewMatrix * world;
        gl_Position.z -= .000001 * gl_Position.w;
      }`,fragmentShader:`
      uniform float spacing;
      void main() {
        // A sliver between two guardrail posts doesn't need a full city capture.
        if (any(greaterThan(mod(gl_FragCoord.xy, spacing), vec2(1.)))) discard;
        gl_FragColor = vec4(1.);
      }`}),a=new ee,l=new Q,t=[],i=new Set,p=e.createQuery();if(!p)return r.dispose(),null;let w=e.ANY_SAMPLES_PASSED,s=!1,v=!1,h=!1,x=0,d,y;return{begin(c){if(d!==c&&(d=c,v=!1,x=0),s&&e.getQueryParameter(p,e.QUERY_RESULT_AVAILABLE)){let u=e.getQueryParameter(p,e.QUERY_RESULT);d===y&&(v=u),s=!1}h=!s&&performance.now()>=x,i.clear()},record(c){h&&i.add(c)},get visible(){return v},end(c,u){if(!h)return;if(h=!1,x=performance.now()+150,!i.size){v=!1;return}let g=0;for(let m of i){let f=t[g++];f||(f=new C(m.geometry,r),f.matrixAutoUpdate=!1,f.frustumCulled=!1,t.push(f)),f.geometry=m.geometry,f.matrix.copy(m.matrixWorld),f.matrixWorldNeedsUpdate=!0,a.add(f)}o.getDrawingBufferSize(l),r.uniforms.spacing.value=Math.max(1,Math.floor(Math.min(l.x,l.y)/64)),r.uniforms.tideLevel.value=c.userData.huangpuTide?.level??-.23;let k=o.autoClear;o.autoClear=!1,e.beginQuery(w,p);try{o.render(a,u)}finally{e.endQuery(w),s=!0,y=c,o.autoClear=k,a.clear();for(let m=0;m<g;m++)t[m].geometry=null;i.clear()}},dispose(){e.deleteQuery(p),r.dispose()}}}var W=new WeakMap,j=[-26347,-12586,-26064,-12445];function Oe(o){let e=window.matchMedia("(pointer: coarse)").matches,r=new le(new X,{textureWidth:e?384:640,textureHeight:e?256:384,multisample:0,clipBias:5e-5});r.camera.layers.set(ne),r.rotation.x=-Math.PI/2,r.position.y=-.23,r.updateMatrixWorld(),o.extensions.has("EXT_color_buffer_float")||(r.getRenderTarget().texture.type=Y);let a=r.matrixWorld.clone().invert(),l={plane:r,inverse:a,project:new U,eye:new z,rotation:new N,interval:e?150:95,last:-1/0,scene:null,night:null,surface:ce(),visibility:he(o),view:0,captured:-1,cost:0};return W.set(o,l),()=>{W.delete(o),l.visibility?.dispose(),l.surface.dispose(),r.geometry.dispose(),r.dispose()}}function Ye(o,e,r){let a=W.get(o);a&&a.view++,a?.visibility?.begin(e),o.render(e,r),a?.visibility?.end(e,r),fe(o,e)}function me(o,e,r,a,l){let t=W.get(o),i=r.position;a.hasReflection.value=0;let[p,w,s,v]=j,h=i.x>=p-65&&i.x<=s+65&&i.z>=w-65&&i.z<=v+65,x=i.x>=-6800&&i.x<=2800&&i.z>=-4400&&i.z<=2900;if(!t||t.failed||o.getRenderTarget()||!r.isPerspectiveCamera||!x&&!h||t.visibility&&(t.visibility.record(l),!t.visibility.visible))return;let d=performance.now(),y=a.night.value,c=t.eye.distanceToSquared(i)>1600||t.rotation.angleTo(r.quaternion)>.21,u=Math.max(t.interval*(h?2:1),Math.min(1e3,t.cost*12));if(t.captured!==t.view&&(t.scene!==e||t.night!==y||d-t.last>=(c?u*.65:u))){t.captured=t.view;let g=0;if(!h&&e.userData.huangpuTide){let n=re(i);g=ie(i.x,i.z)||n?.river==="huangpu"?1:n?E(n.x,n.z):E(i.x,i.z)}if(t.plane.position.y=l?.userData?.poolLevel??-.23+g*((e.userData.huangpuTide?.level??-.23)- -.23),i.y<t.plane.position.y+.025)return;t.plane.updateMatrixWorld(),t.inverse.copy(t.plane.matrixWorld).invert(),se(e);let k=e.overrideMaterial;e.overrideMaterial=t.surface;let m=o.xr.enabled,f=o.shadowMap.autoUpdate,_=o.shadowMap.needsUpdate,A=e.matrixWorldAutoUpdate;try{e.matrixWorldAutoUpdate=!1,o.shadowMap.needsUpdate=!1,t.plane.onBeforeRender(o,e,r)}catch(n){t.failed=!0,o.setRenderTarget(null),o.xr.enabled=m,o.shadowMap.autoUpdate=f,console.warn("当前设备改用天空和波面反射",n);return}finally{e.matrixWorldAutoUpdate=A,o.shadowMap.needsUpdate=_,e.overrideMaterial=k}t.project.multiplyMatrices(t.plane.material.uniforms.textureMatrix.value,t.inverse),t.last=performance.now(),t.cost=Math.max(t.last-d,t.cost*.7),t.scene=e,t.night=y,t.eye.copy(i),t.rotation.copy(r.quaternion)}a.reflectedScene.value=t.plane.getRenderTarget().texture,a.riverProjection.value.copy(t.project),a.hasReflection.value=1}var{imageOrigin:[ke,Se],imageSize:[De,Te],pixelMetres:ge}=ae,G=new Map;function R(o){if(typeof document>"u")return null;if(!G.has(o)){let e=new te().load("assets/shanghai/"+o);e.flipY=!1,o==="river-ripples.png"||o==="huangpu-wave-field.png"?(e.wrapS=e.wrapT=I,e.minFilter=O,e.anisotropy=2):(e.generateMipmaps=!1,e.minFilter=o==="huangpu-wave-chart.png"?V:H,o==="huangpu-wave-chart.png"&&(e.magFilter=V)),G.set(o,e)}return G.get(o)}function et(o=!1,e=null){let r=!!e,a=new M({name:"上海河流 · 岸线与倒影",side:T,defines:r?{PERIOD_WATER:1}:{},fog:r,uniforms:{...r?{...J.clone(oe.fog),periodBank:{value:new $(0,0,1,0)}}:{},clock:{value:0},tideLevel:{value:-.23},tidalCurrent:{value:0},night:{value:Number(o)},channel:{value:R("river-flow.png")},tideTravel:{value:0},waveField:{value:R("huangpu-wave-field.png")},waveChart:{value:R("huangpu-wave-chart.png")},ripples:{value:R("river-ripples.png")},bank:{value:r?null:R("bund-bank-field.png")},hasReflection:{value:0},riverProjection:{value:new U},reflectedScene:{value:null},sunDirection:{value:de},daySkyMap:{value:null},daySkyStrength:{value:0}},vertexShader:`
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
      }`,fragmentShader:`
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
        vec4 lakeBounds = vec4(${j.map(l=>l.toFixed(1)).join(",")});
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
        vec2 buv = (wp.xz-vec2(${ke}.,${Se}.))/vec2(${De*ge}.,${Te*ge}.);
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
      }`});return a.userData.riverWater=!0,a.onBeforeRender=(l,t,i,p,w)=>{let s=t.userData.huangpuTide;s&&(a.uniforms.tideLevel.value=s.level,a.uniforms.tidalCurrent.value=s.current,a.uniforms.tideTravel.value=s.travel,a.uniforms.clock.value=s.waveTime);let v=t.background?.isCubeTexture&&!a.uniforms.night.value?t.background:null;a.uniforms.daySkyMap.value=v,a.uniforms.daySkyStrength.value=v?t.backgroundIntensity:0,(e||me)(l,t,i,a.uniforms,w)},a}export{Me as a,Ue as b,Oe as c,Ye as d,me as e,et as f};
