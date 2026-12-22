import{a as Qe,b as et}from"./chunk-XRSXPHRQ.js";import{c as fe}from"./chunk-RJOL2D2S.js";import{d as he}from"./chunk-5IPHNLNB.js";import{A as we,Ab as Ke,Db as Xe,Ea as be,Eb as Ze,L as Ne,N as X,Nb as Je,Pb as pe,Q as B,R as Se,Y as He,da as I,e as K,ea as Ie,f as Ae,fa as We,ga as Z,hb as Me,ka as J,l as Be,la as Ve,m as Ue,ma as $,na as Oe,oa as $e,pa as V,sa as Q,t as O,ta as ee,v as de,va as qe,w as ue,wa as Ye,x as me,y as A,yb as je,z as Ge}from"./chunk-E2XNRFP5.js";var ve=class extends je{constructor(t){super(t),this.type=A}parse(t){let r=function(s,g){switch(s){case 1:throw new Error("THREE.HDRLoader: Read Error: "+(g||""));case 2:throw new Error("THREE.HDRLoader: Write Error: "+(g||""));case 3:throw new Error("THREE.HDRLoader: Bad File Format: "+(g||""));default:case 4:throw new Error("THREE.HDRLoader: Memory Error: "+(g||""))}},y=function(s,g,f){g=g||1024;let w=s.pos,S=-1,i=0,x="",d=String.fromCharCode.apply(null,new Uint16Array(s.subarray(w,w+128)));for(;0>(S=d.indexOf(`
`))&&i<g&&w<s.byteLength;)x+=d,i+=d.length,w+=128,d+=String.fromCharCode.apply(null,new Uint16Array(s.subarray(w,w+128)));return-1<S?(f!==!1&&(s.pos+=i+S+1),x+d.slice(0,S)):!1},M=function(s){let g=/^#\?(\S+)/,f=/^\s*GAMMA\s*=\s*(\d+(\.\d+)?)\s*$/,p=/^\s*EXPOSURE\s*=\s*(\d+(\.\d+)?)\s*$/,w=/^\s*FORMAT=(\S+)\s*$/,S=/^\s*\-Y\s+(\d+)\s+\+X\s+(\d+)\s*$/,i={valid:0,string:"",comments:"",programtype:"RGBE",format:"",gamma:1,exposure:1,width:0,height:0},x,d;for((s.pos>=s.byteLength||!(x=y(s)))&&r(1,"no header found"),(d=x.match(g))||r(3,"bad initial token"),i.valid|=1,i.programtype=d[1],i.string+=x+`
`;x=y(s),x!==!1;){if(i.string+=x+`
`,x.charAt(0)==="#"){i.comments+=x+`
`;continue}if((d=x.match(f))&&(i.gamma=parseFloat(d[1])),(d=x.match(p))&&(i.exposure=parseFloat(d[1])),(d=x.match(w))&&(i.valid|=2,i.format=d[1]),(d=x.match(S))&&(i.valid|=4,i.height=parseInt(d[1],10),i.width=parseInt(d[2],10)),i.valid&2&&i.valid&4)break}return i.valid&2||r(3,"missing format specifier"),i.valid&4||r(3,"missing image size specifier"),i},D=function(s,g,f){let p=g;if(p<8||p>32767||s[0]!==2||s[1]!==2||s[2]&128)return new Uint8Array(s);p!==(s[2]<<8|s[3])&&r(3,"wrong scanline width");let w=new Uint8Array(4*g*f);w.length||r(4,"unable to allocate buffer space");let S=0,i=0,x=4*p,d=new Uint8Array(4),R=new Uint8Array(x),Y=f;for(;Y>0&&i<s.byteLength;){i+4>s.byteLength&&r(1),d[0]=s[i++],d[1]=s[i++],d[2]=s[i++],d[3]=s[i++],(d[0]!=2||d[1]!=2||(d[2]<<8|d[3])!=p)&&r(3,"bad rgbe scanline format");let z=0,G;for(;z<x&&i<s.byteLength;){G=s[i++];let N=G>128;if(N&&(G-=128),(G===0||z+G>x)&&r(3,"bad scanline data"),N){let H=s[i++];for(let ze=0;ze<G;ze++)R[z++]=H}else R.set(s.subarray(i,i+G),z),z+=G,i+=G}let St=p;for(let N=0;N<St;N++){let H=0;w[S]=R[N+H],H+=p,w[S+1]=R[N+H],H+=p,w[S+2]=R[N+H],H+=p,w[S+3]=R[N+H],S+=4}Y--}return w},F=function(s,g,f,p){let w=s[g+3],S=Math.pow(2,w-128)/255;f[p+0]=s[g+0]*S,f[p+1]=s[g+1]*S,f[p+2]=s[g+2]*S,f[p+3]=1},b=function(s,g,f,p){let w=s[g+3],S=Math.pow(2,w-128)/255;f[p+0]=Z.toHalfFloat(Math.min(s[g+0]*S,65504)),f[p+1]=Z.toHalfFloat(Math.min(s[g+1]*S,65504)),f[p+2]=Z.toHalfFloat(Math.min(s[g+2]*S,65504)),f[p+3]=Z.toHalfFloat(1)},T=new Uint8Array(t);T.pos=0;let m=M(T),_=m.width,P=m.height,C=D(T.subarray(T.pos),_,P),W,E,L;switch(this.type){case me:L=C.length/4;let s=new Float32Array(L*4);for(let f=0;f<L;f++)F(C,f*4,s,f*4);W=s,E=me;break;case A:L=C.length/4;let g=new Uint16Array(L*4);for(let f=0;f<L;f++)b(C,f*4,g,f*4);W=g,E=A;break;default:throw new Error("THREE.HDRLoader: Unsupported type: "+this.type)}return{width:_,height:P,data:W,header:m.string,gamma:m.gamma,exposure:m.exposure,type:E}}setDataType(t){return this.type=t,this}load(t,a,l,n){function h(r,o){switch(r.type){case me:case A:r.colorSpace=Ne,r.minFilter=O,r.magFilter=O,r.generateMipmaps=!1,r.flipY=!0;break}a&&a(r,o)}return super.load(t,h,l,n)}};var tt=new WeakMap,bt=608,Mt=-1400,Dt=192,Tt=128,ot=`
  uniform sampler2D willowField;
  vec4 gardenLight(vec2 xz){
    vec2 uv=(xz-vec2(${bt}.,${Mt}.))/vec2(${Dt}.,${Tt}.);
    float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
    return texture2D(willowField,uv)*smoothstep(.001,.018,edge);
  }
  vec3 parkFlux(vec4 garden,float above){
    float low=1.-smoothstep(.70,2.18,above);
    float up=(.17+.83*smoothstep(.0,2.77,above))*(1.-smoothstep(4.8,9.8,above));
    vec3 amber=vec3(1.,.618,.307)*garden.r*low;
    vec3 foliage=vec3(1.,.921,.653)*garden.g*up;
    return amber*.94+foliage*1.64;
  }
`;var De=1;function _t(e,t=!1){if(!e.visible||e.userData.excludeFromRiverReflection)return;let a=e.userData,l=t||a.riverSilhouette||a.flightStructure||a.vesselType||a.cityLandmark&&a.cityLandmark!=="bund-pedestrian-streets";e.isMesh&&l&&!e.material?.userData?.riverWater&&e.layers.enable(De);for(let n of e.children)_t(n,l)}function at(){let e=new V({side:Ae,toneMapped:!1,uniforms:{tint:{value:new I},glow:{value:new I},basePhoto:{value:null},glowPhoto:{value:null},baseUv:{value:new Se},glowUv:{value:new Se},willowField:{value:null},gardenLit:{value:!1},hasBase:{value:!1},hasGlow:{value:!1},useTint:{value:!1},illumination:{value:1},sunlit:{value:0},cutout:{value:0}},vertexShader:`
      attribute vec3 color;
      uniform bool useTint;
      varying vec3 shade;
      varying vec3 parkPoint;
      varying vec2 coord;
      varying float sunlight;
      void main() {
        vec4 p = vec4(position,1.);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          n = mat3(instanceMatrix) * n;
        #endif
        shade = useTint ? color : vec3(1.);
        #ifdef USE_INSTANCING_COLOR
          shade *= instanceColor;
        #endif
        vec3 worldNormal = mat3(modelMatrix) * n;
        parkPoint=(modelMatrix*p).xyz;
        sunlight = max(0.,dot(worldNormal,normalize(vec3(-89.,146.,85.)))/max(length(worldNormal),.0001));
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,fragmentShader:ot+`
      varying vec3 parkPoint;
      uniform bool gardenLit;
      uniform vec3 tint, glow;
      uniform mat3 baseUv, glowUv;
      uniform sampler2D basePhoto, glowPhoto;
      uniform bool hasBase, hasGlow;
      uniform float illumination, sunlit, cutout;
      varying float sunlight;
      varying vec3 shade;
      varying vec2 coord;
      void main() {
        vec3 base = tint * shade;
        if (hasBase) {
          vec4 paint = texture2D(basePhoto,(baseUv*vec3(coord,1.)).xy);
          if (paint.a < cutout) discard;
          base *= paint.rgb;
        }
        vec3 emission = glow;
        if (hasGlow) emission *= texture2D(glowPhoto,(glowUv*vec3(coord,1.)).xy).rgb;
        if(gardenLit)
          emission+=parkFlux(gardenLight(parkPoint.xz),max(0.,parkPoint.y-.15))*base;
        gl_FragColor = vec4(base*(illumination + sunlit*sunlight) + emission,1.);
      }`});return e.onBeforeRender=(t,a,l,n,h,r)=>{let o=r&&Array.isArray(h.material)?h.material[r.materialIndex]:h.material,c=e.uniforms;c.willowField.value=a.userData.night?tt.get(o)??null:null,c.gardenLit.value=!!c.willowField.value;let v=o.userData.riverWater;c.tint.value.set(o.color??(v?5662571:8883600)),c.glow.value.set(o.emissive??0).multiplyScalar(o.emissiveIntensity??1),c.useTint.value=!!o.vertexColors&&!!n.attributes.color;let u=o.isMeshBasicMaterial||v;c.illumination.value=u?1:a.userData.night?.14:.63,c.sunlit.value=u||a.userData.night?0:.64,c.cutout.value=o.alphaTest||(o.transparent?.16:0),c.hasBase.value=!!o.map,c.hasGlow.value=!!o.emissiveMap,c.basePhoto.value=o.map??null,c.glowPhoto.value=o.emissiveMap??null,o.map&&(o.map.matrixAutoUpdate&&o.map.updateMatrix(),c.baseUv.value.copy(o.map.matrix)),o.emissiveMap&&(o.emissiveMap.matrixAutoUpdate&&o.emissiveMap.updateMatrix(),c.glowUv.value.copy(o.emissiveMap.matrix)),e.uniformsNeedUpdate=!0},e}var Et=new Xe(-1,1,1,-1,0,1),Te=class extends Ve{constructor(){super(),this.setAttribute("position",new J([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new J([0,2,0,0,2,0],2))}},Rt=new Te,ge=class{constructor(t){this._mesh=new $(Rt,t)}dispose(){this._mesh.geometry.dispose()}render(t){t.render(this._mesh,Et)}get material(){return this._mesh.material}set material(t){this._mesh.material=t}};function it(e,t,a){let l=window.matchMedia("(pointer: coarse)").matches,n=l?64:128,h=at(),r=new B,o=new B(1/0,1/0,1/0),c,v,u,y,M,D,F,b,T,m=-1,_=0,P=0,C=!1,W=()=>{y=new V({uniforms:{first:{value:null},second:{value:null},amount:{value:0}},vertexShader:"varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}",fragmentShader:`varying vec2 coord;uniform sampler2D first,second;uniform float amount;
        void main(){gl_FragColor=mix(texture2D(first,coord),texture2D(second,coord),amount);}`,depthTest:!1,depthWrite:!1,toneMapped:!1}),M=new ge(y)};function E(f){let p=Math.min(1,(f-P)/850);if(p<1){M||W(),D||(D=b.clone(),D.texture.name="街区之间的日光反射"),y.uniforms.first.value=T,y.uniforms.second.value=b.texture,y.uniforms.amount.value=X.smoothstep(p,0,1);let w=e.getRenderTarget();try{e.setRenderTarget(D),M.render(e)}finally{e.setRenderTarget(w)}a(D.texture),_=f+95;return}a(b.texture),F?.dispose(),F=b,b=null,T=null}function L(){let f=e.getRenderTarget(),p=e.getActiveCubeFace(),w=e.getActiveMipmapLevel(),S=t.overrideMaterial,i=e.shadowMap.autoUpdate,x=e.shadowMap.needsUpdate,d=t.getObjectByName("racer-0")?.parent,R=d?.visible;try{d&&(d.visible=!1),t.overrideMaterial=h,e.shadowMap.autoUpdate=!1,e.shadowMap.needsUpdate=!1,e.setRenderTarget(c,m),e.render(t,v.children[m])}finally{e.setRenderTarget(f,p,w),d&&(d.visible=R),t.overrideMaterial=S,e.shadowMap.autoUpdate=i,e.shadowMap.needsUpdate=x}}function s(f){let p=performance.now();if(C||p<_||e.getRenderTarget())return;if(t.userData.night){m=-1;return}if(b){E(p);return}let w=(f.y??0)+1.65;if(m>=0&&Math.hypot(f.x-r.x,w-r.y,f.z-r.z)>250&&(m=-1),m<0){let S=Math.max(w,o.y)>70,i=S?l?420:310:l?275:155;if(Math.hypot(f.x-o.x,f.z-o.z)<i&&Math.abs(w-o.y)<(S?70:9)||t.userData.walkReady&&!t.userData.walkReady(f.x,f.z))return;c||(c=new ee(n,{type:A}),v=new Q(.4,6500,c),v.coordinateSystem=e.coordinateSystem,v.updateCoordinateSystem(),u=new pe(e)),r.set(f.x,w,f.z),v.position.copy(r),v.updateMatrixWorld(!0),m=0}try{if(m<6){L(),m++,_=p+(l?170:105);return}b=u.fromCubemap(c.texture),b.texture.name="上海街区日间反射",o.copy(r),m=-1,T=t.environment,P=T?.mapping===Ue&&T.image.width===b.width&&T.image.height===b.height?p:p-850,E(p)}catch(S){console.warn("街区反射采样暂不可用，沿用当前日光环境",S),C=!0}}function g(){m=-1,b&&(P=-1/0,E(performance.now()))}return{update:s,pause:g,prime(f){!c&&!t.userData.night&&s(f),o.copy(f),m=-1},close(){c?.dispose(),F?.dispose(),b?.dispose(),D?.dispose(),h.dispose(),u?.dispose(),y?.dispose(),M?.dispose()}}}var te=class e extends ${constructor(){let t=e.SkyShader,a=new V({name:t.name,uniforms:$e.clone(t.uniforms),vertexShader:t.vertexShader,fragmentShader:t.fragmentShader,side:K,depthWrite:!1});super(new Oe(1,1,1),a),this.isSky=!0}};te.SkyShader={name:"SkyShader",uniforms:{turbidity:{value:2},rayleigh:{value:1},mieCoefficient:{value:.005},mieDirectionalG:{value:.8},sunPosition:{value:new B},up:{value:new B(0,1,0)}},vertexShader:`
		uniform vec3 sunPosition;
		uniform float rayleigh;
		uniform float turbidity;
		uniform float mieCoefficient;
		uniform vec3 up;

		varying vec3 vWorldPosition;
		varying vec3 vSunDirection;
		varying float vSunfade;
		varying vec3 vBetaR;
		varying vec3 vBetaM;
		varying float vSunE;

		// constants for atmospheric scattering
		const float e = 2.71828182845904523536028747135266249775724709369995957;
		const float pi = 3.141592653589793238462643383279502884197169;

		// wavelength of used primaries, according to preetham
		const vec3 lambda = vec3( 680E-9, 550E-9, 450E-9 );
		// this pre-calculation replaces older TotalRayleigh(vec3 lambda) function:
		// (8.0 * pow(pi, 3.0) * pow(pow(n, 2.0) - 1.0, 2.0) * (6.0 + 3.0 * pn)) / (3.0 * N * pow(lambda, vec3(4.0)) * (6.0 - 7.0 * pn))
		const vec3 totalRayleigh = vec3( 5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5 );

		// mie stuff
		// K coefficient for the primaries
		const float v = 4.0;
		const vec3 K = vec3( 0.686, 0.678, 0.666 );
		// MieConst = pi * pow( ( 2.0 * pi ) / lambda, vec3( v - 2.0 ) ) * K
		const vec3 MieConst = vec3( 1.8399918514433978E14, 2.7798023919660528E14, 4.0790479543861094E14 );

		// earth shadow hack
		// cutoffAngle = pi / 1.95;
		const float cutoffAngle = 1.6110731556870734;
		const float steepness = 1.5;
		const float EE = 1000.0;

		float sunIntensity( float zenithAngleCos ) {
			zenithAngleCos = clamp( zenithAngleCos, -1.0, 1.0 );
			return EE * max( 0.0, 1.0 - pow( e, -( ( cutoffAngle - acos( zenithAngleCos ) ) / steepness ) ) );
		}

		vec3 totalMie( float T ) {
			float c = ( 0.2 * T ) * 10E-18;
			return 0.434 * c * MieConst;
		}

		void main() {

			vec4 worldPosition = modelMatrix * vec4( position, 1.0 );
			vWorldPosition = worldPosition.xyz;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			gl_Position.z = gl_Position.w; // set z to camera.far

			vSunDirection = normalize( sunPosition );

			vSunE = sunIntensity( dot( vSunDirection, up ) );

			vSunfade = 1.0 - clamp( 1.0 - exp( ( sunPosition.y / 450000.0 ) ), 0.0, 1.0 );

			float rayleighCoefficient = rayleigh - ( 1.0 * ( 1.0 - vSunfade ) );

			// extinction (absorption + out scattering)
			// rayleigh coefficients
			vBetaR = totalRayleigh * rayleighCoefficient;

			// mie coefficients
			vBetaM = totalMie( turbidity ) * mieCoefficient;

		}`,fragmentShader:`
		varying vec3 vWorldPosition;
		varying vec3 vSunDirection;
		varying float vSunfade;
		varying vec3 vBetaR;
		varying vec3 vBetaM;
		varying float vSunE;

		uniform float mieDirectionalG;
		uniform vec3 up;

		// constants for atmospheric scattering
		const float pi = 3.141592653589793238462643383279502884197169;

		const float n = 1.0003; // refractive index of air
		const float N = 2.545E25; // number of molecules per unit volume for air at 288.15K and 1013mb (sea level -45 celsius)

		// optical length at zenith for molecules
		const float rayleighZenithLength = 8.4E3;
		const float mieZenithLength = 1.25E3;
		// 66 arc seconds -> degrees, and the cosine of that
		const float sunAngularDiameterCos = 0.999956676946448443553574619906976478926848692873900859324;

		// 3.0 / ( 16.0 * pi )
		const float THREE_OVER_SIXTEENPI = 0.05968310365946075;
		// 1.0 / ( 4.0 * pi )
		const float ONE_OVER_FOURPI = 0.07957747154594767;

		float rayleighPhase( float cosTheta ) {
			return THREE_OVER_SIXTEENPI * ( 1.0 + pow( cosTheta, 2.0 ) );
		}

		float hgPhase( float cosTheta, float g ) {
			float g2 = pow( g, 2.0 );
			float inverse = 1.0 / pow( 1.0 - 2.0 * g * cosTheta + g2, 1.5 );
			return ONE_OVER_FOURPI * ( ( 1.0 - g2 ) * inverse );
		}

		void main() {

			vec3 direction = normalize( vWorldPosition - cameraPosition );

			// optical length
			// cutoff angle at 90 to avoid singularity in next formula.
			float zenithAngle = acos( max( 0.0, dot( up, direction ) ) );
			float inverse = 1.0 / ( cos( zenithAngle ) + 0.15 * pow( 93.885 - ( ( zenithAngle * 180.0 ) / pi ), -1.253 ) );
			float sR = rayleighZenithLength * inverse;
			float sM = mieZenithLength * inverse;

			// combined extinction factor
			vec3 Fex = exp( -( vBetaR * sR + vBetaM * sM ) );

			// in scattering
			float cosTheta = dot( direction, vSunDirection );

			float rPhase = rayleighPhase( cosTheta * 0.5 + 0.5 );
			vec3 betaRTheta = vBetaR * rPhase;

			float mPhase = hgPhase( cosTheta, mieDirectionalG );
			vec3 betaMTheta = vBetaM * mPhase;

			vec3 Lin = pow( vSunE * ( ( betaRTheta + betaMTheta ) / ( vBetaR + vBetaM ) ) * ( 1.0 - Fex ), vec3( 1.5 ) );
			Lin *= mix( vec3( 1.0 ), pow( vSunE * ( ( betaRTheta + betaMTheta ) / ( vBetaR + vBetaM ) ) * Fex, vec3( 1.0 / 2.0 ) ), clamp( pow( 1.0 - dot( up, vSunDirection ), 5.0 ), 0.0, 1.0 ) );

			// nightsky
			float theta = acos( direction.y ); // elevation --> y-axis, [-pi/2, pi/2]
			float phi = atan( direction.z, direction.x ); // azimuth --> x-axis [-pi/2, pi/2]
			vec2 uv = vec2( phi, theta ) / vec2( 2.0 * pi, pi ) + vec2( 0.5, 0.0 );
			vec3 L0 = vec3( 0.1 ) * Fex;

			// composition + solar disc
			float sundisk = smoothstep( sunAngularDiameterCos, sunAngularDiameterCos + 0.00002, cosTheta );
			L0 += ( vSunE * 19000.0 * Fex ) * sundisk;

			vec3 texColor = ( Lin + L0 ) * 0.04 + vec3( 0.0, 0.0003, 0.00075 );

			vec3 retColor = pow( texColor, vec3( 1.0 / ( 1.2 + ( 1.2 * vSunfade ) ) ) );

			gl_FragColor = vec4( retColor, 1.0 );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>

		}`};var j=[-89,146,85],rt=[j[0]/j[1],j[2]/j[1]],nt=[-1736,-3512,4096],st=676;var oe={lower:[-160,0,-1800],size:[1280,656,1280],maximum:96};function lt(e){return oe.size.map(t=>t/e)}var ae="/* Shanghai street lighting */";function ct(e){return e.replace("#include <lights_fragment_begin>",ae+`
`+Je.lights_fragment_begin)}var ye={value:null},ie={value:null},ht=e=>"vec3("+e.map(t=>t.toFixed(1)).join(",")+")",Lt=`
uniform samplerCube shClouds;
float towerSeam(float uv,float width,float fw){
  float nearest=abs(fract(uv+.5)-.5);
  float blur=max(.001,fw*.5);
  return mix(1.-smoothstep(width-blur,width+blur,nearest),
    min(1.,2.*width),smoothstep(.18,.69,fw));
}
// World-space sphere tracing against buildings, including overhangs and
// through-holes. The closest fractional cone overlap softens a glancing
// hit instead of popping from sky to wall as the viewpoint moves.
uniform highp sampler3D shDistance3D;
const vec3 shGridBase=${ht(oe.lower)};
const vec3 shGridSize=${ht(oe.size)};
float towerDistance(vec3 uvw){
  return textureLod(shDistance3D,uvw,0.).r*${oe.maximum.toFixed(1)};
}
vec3 towerMirror(vec3 origin,vec3 ray,vec3 base,float roughness){
  float floorLight=smoothstep(-.36,.083,ray.y);
  vec3 sky=min(textureLod(shClouds,ray,.7+roughness*5.3).rgb,vec3(2.24));
  vec3 openAir=mix(base,mix(vec3(.464,.581,.678),sky,.83),floorLight*.954);
  int resolution=textureSize(shDistance3D,0).x;
  if(resolution<32)return openAir;
  float pitch=shGridSize.x/float(resolution);
  float cone=.013+roughness*.052;
  float nearest=1.,depth=0.,t=1.65*pitch+2.5;
  vec3 hit=vec3(0.);
  for(int k=0;k<24;k++){
    vec3 p=origin+ray*t;
    vec3 uvw=(p-shGridBase)/shGridSize;
    if(any(lessThan(uvw,vec3(0.)))||any(greaterThan(uvw,vec3(1.))))break;
    float d=towerDistance(uvw);
    float radius=pitch*.57+t*cone;
    float partialHit=max(0.,d-pitch*.39)/radius;
    if(partialHit<nearest){
      nearest=partialHit;
      hit=p;depth=t;
      if(nearest<.04)break;
    }
    t+=max(d*.84,pitch*.61);
    if(t>785.||k>16&&resolution<230)break;
  }
  if(nearest>=1.)return openAir;
  // Estimate the wall orientation from the air side of the intersection.
  vec3 q=(hit-ray*pitch*1.13-shGridBase)/shGridSize;
  vec3 delta=pitch/shGridSize;
  float d0=towerDistance(q);
  vec3 gradient=vec3(towerDistance(q+vec3(delta.x,0.,0.)),
                     towerDistance(q+vec3(0.,delta.y,0.)),
                     towerDistance(q+vec3(0.,0.,delta.z)))-d0;
  vec3 faceN=normalize(gradient-ray*.36);
  vec3 location=hit-faceN*pitch;
  vec4 row=textureLod(shCityGrid,shPlan(location.xz),0.);
  float top=max(hit.y+3.,shSurfaceHeight(row.r));
  float vertical=clamp(hit.y/top,.0,1.);
  float curtain=smoothstep(.33,.86,row.a+smoothstep(24.,67.,hit.y)*.28);
  vec3 sun=normalize(vec3(shSunStep.x,1.,shSunStep.y));
  float facing=max(0.,dot(faceN,sun));
  vec3 wall=mix(vec3(.289,.272,.246),vec3(.084,.149,.201),curtain);
  float decks=smoothstep(.64,.997,cos(hit.y*1.47));
  float fins=smoothstep(.69,.998,cos(dot(hit.xz,vec2(1.95,1.49))));
  wall*=.72+.31*vertical+.89*facing+(.169*decks+.149*fins)*(1.-smoothstep(185.,430.,depth));
  wall+=vec3(.105,.136,.158)*smoothstep(.71,1.,vertical);
  wall=mix(wall,vec3(.472,.585,.677),.42*smoothstep(90.,945.,depth));
  float mask=(1.-smoothstep(.02,1.,nearest))*smoothstep(3.,13.,depth);
  return mix(openAir,wall,mask*(1.-smoothstep(505.,782.,depth)));
}
// A pair of parallel interfaces restores the original ray direction.
// Snell's law gives the displacement inside the laminated panel and the
// path length for absorption. The remaining cavity is air.
vec3 towerRefractedOffset(vec3 ray,vec3 N,float thickness,out vec3 pass){
  vec3 glassRay=refract(ray,N,1./1.52);
  float travelled=thickness/max(.15,-dot(glassRay,N));
  pass=exp(-vec3(4.8,2.22,1.27)*travelled);
  return glassRay*travelled;
}
float towerFresnel(float cosI){
  float transmitted=sqrt(max(.0001,1.-(1.-cosI*cosI)/(1.52*1.52)));
  float r1=(cosI-1.52*transmitted)/(cosI+1.52*transmitted);
  float r2=(1.52*cosI-transmitted)/(1.52*cosI+transmitted);
  return .5*(r1*r1+r2*r2);
}
`,kt=Qe.map(([e,t,a,l],n)=>`${n?"else ":""}if(shWorld.y<${t.toFixed(2)}){
     paneHeight=(shWorld.y-${e.toFixed(2)})*${(l/(t-e)).toFixed(8)};
     coreRadius=${a.toFixed(2)};
   }`).join(`
`),Ft=`
  float paneHeight=shWorld.y/4.54,coreRadius=18.2;
  ${kt}
  vec2 cell=vec2(vMapUv.x*${(et/36).toFixed(6)},paneHeight);
  vec2 fw=fwidth(cell);
  float glassEdge=towerSeam(cell.x,.016,fw.x);
  float horizontal=towerSeam(cell.y,.0095,fw.y);
  float resolved=1.-smoothstep(.16,.85,max(fw.x,fw.y));
  float front=max(glassEdge,horizontal);
  float row=1.-fract(paneHeight);
  float fretWidth=mix(.132,.25,step(.5,fract(floor(paneHeight)*.238)));
  float band=1.-smoothstep(fretWidth-.027,fretWidth+.027+min(.19,fw.y),row);
  // Ceramic dots merge into a low-contrast band beyond the near field.
  float dots=.18+.26*step(.73,cos(cell.x*301.593)*cos(cell.y*728.85));
  float frit=band*mix(.22,dots,1.-smoothstep(.0012,.004,fw.x))*resolved;
  vec3 panelNormal=normalize((vec4(nonPerturbedNormal,0.)*viewMatrix).xyz);
  vec3 normalFlat=normalize(mix(panelNormal,shN,.175));
  if(dot(normalFlat,shEye)>.0)normalFlat=shN;
  vec3 vPass;
  vec3 disp=towerRefractedOffset(shEye,normalFlat,.02552,vPass);
  vec2 site=shWorld.xz-vec2(500.99,-1062.33)+disp.xz;
  float b=dot(shEye.xz,site),a=dot(shEye.xz,shEye.xz);
  float discr=b*b-a*(dot(site,site)-coreRadius*coreRadius);
  float through=max(0.,(-b-sqrt(max(.0,discr)))/max(.0001,a));
  vec2 core=site+through*shEye.xz;
  float y=shWorld.y+disp.y+through*shEye.y;
  vec2 behind=vec2(atan(-core.y,core.x)*.159154943,1.-y/632.);
  vec2 shadowUv=behind*vec2(152.,132.);
  float mullions=towerSeam(shadowUv.x,.043,fw.x)+towerSeam(shadowUv.y,.059,fw.y);
  vec3 interior=mix(vec3(.044,.071,.088),vec3(.172,.215,.232),saturate(mullions));
  float sitsBehind=smoothstep(1.,17.,discr)*step(0.,-b)*step(y,588.)*step(.1,y);
  float incidence=saturate(-dot(normalFlat,shEye));
  float lamination=towerFresnel(incidence);
  vec3 skyRay=reflect(shEye,normalFlat);
  vec3 mirror=towerMirror(shWorld+normalFlat*5.8,skyRay,vec3(.17,.204,.21),.17);
  float reflection=mix(.264,.844,lamination);
  vec3 surface=outgoingLight-reflectedLight.indirectSpecular*.77;
  surface+=mirror*reflection*vec3(.82,.975,1.04);
  surface+=vPass*interior*.59*sitsBehind*resolved*(1.-reflection);
  surface=mix(surface,vec3(.376,.416,.423)*(.48+.52*shSun),frit);
  vec3 edgeTint=mix(vec3(.053,.077,.089),vec3(.325,.379,.402),horizontal);
  surface=mix(surface,edgeTint*(.66+.34*shSun),front*.86);
  diffuseColor.a=mix(diffuseColor.a,saturate(.493+.54*lamination+.33*frit+
     .48*front+.083*(1.-sitsBehind)),shLight);
  outgoingLight=mix(outgoingLight,max(surface,vec3(.002)),shLight);
`;function Pt(e){return`
  vec2 cell=vMapUv*4.;
  vec2 fw=fwidth(cell);
  float localDetail=1.-smoothstep(.12,.70,max(fw.x,fw.y));
  float sill=towerSeam(cell.y,.025,fw.y);
  float gasket=towerSeam(cell.x,.019,fw.x);
  float transom=max(sill,gasket);
  vec3 vPass;
  vec3 inside=towerRefractedOffset(shEye,shN,.024,vPass);
  float incidence=saturate(-dot(shEye,shN));
  float fresnel=towerFresnel(incidence);
  vec3 texRay=inside+shEye*(.48/max(incidence,.22));
  vec3 tangent=normalize(vec3(shN.z+.0001,0.,-shN.x));
  vec2 rear=fract(cell)+vec2(dot(texRay,tangent)*.64,-texRay.y*.245);
  float shade=fract(sin(dot(floor(cell*vec2(.34,1.)),vec2(23.1,17.9)))*952.11);
  float blind=step(.66,shade)*smoothstep(.51-shade*.36,.54-shade*.36,rear.y);
  float reveal=smoothstep(-.12,.14,min(rear.x,1.-rear.x))*
      smoothstep(-.23,.24,min(rear.y,1.-rear.y));
  float glassMask=clamp(texelRoughness.r+.08,.0,1.)*(1.-transom*.86);
  vec3 transmitted=vec3(.052,.07,.082)*(.41+.59*reveal);
  transmitted+=blind*vec3(.111,.099,.082)*reveal;
  vec3 mirrorN=normalize(mix((vec4(nonPerturbedNormal,0.)*viewMatrix).xyz,shN,.23));
  vec3 mirror=towerMirror(shWorld+mirrorN*5.8,reflect(shEye,mirrorN),
    vec3(.141,.189,.231),${e?".22":".15"});
  vec3 tint=${e?"vec3(.83,.919,.944)":"vec3(.669,.919,1.15)"};
  float angle=mix(${e?".151":".235"},.785,fresnel);
  vec3 colour=outgoingLight-.71*reflectedLight.indirectSpecular;
  colour+=mirror*tint*angle+transmitted*vPass*localDetail*.51;
  vec3 finish=mix(outgoingLight,colour,glassMask);
  finish=mix(finish,vec3(.076,.099,.108),transom*.61);
  ${e?`
  // Raised champagne-coloured fins keep narrow lit returns facing the
  // sun and a dark flank on the other side of the same vertical rib.
  vec3 rail=vec3(.465,.422,.334)*(.438+.648*shSun);
  float rib=towerSeam(cell.x*.5,.031,fw.x*.5);
  float flange=towerSeam(cell.x*.5-.019,.009,fw.x*.5);
  finish=mix(finish,rail*(.51+flange*1.63),rib*.84);
  finish=mix(finish,vec3(.204,.21,.209)*(.55+.52*shSun),sill*.58);
  `:`
  finish+=vec3(.045,.054,.067)*sill*shSun;
  `}
  outgoingLight=mix(outgoingLight,max(vec3(.002),finish),shLight);
  `}function ft(e){let t=e?.userData?.lujiazui;return!t||!e.map?"":t.landmark==="shanghai-tower"&&t.role==="outer-glass"?"outer":t.role!=="curtain-glass"||!e.roughnessMap?"":t.landmark==="jin-mao"?"jin":t.landmark==="world-financial-center"?"swfc":""}function dt(e,t){t&&(e.uniforms.shClouds=ye,e.uniforms.shDistance3D=ie,e.fragmentShader=Lt+e.fragmentShader.replace("#include <opaque_fragment>",`
    #ifdef USE_MAP
    if(shCityPower>.001){
      vec3 shEye=normalize(shToWorld);
      ${t==="outer"?Ft:Pt(t==="jin")}
    }
    #endif
    #include <opaque_fragment>`))}var re=[-294,-2080,1728],ne={value:null},zt=`
#ifdef USE_MAP
  if(shAtmosphere>.001){
    vec2 roadPlan=(shWorld.xz-vec2(${re[0]}.,${re[1]}.))/${re[2]}.;
    vec2 margin=min(roadPlan,1.-roadPlan);
    float coverage=smoothstep(0.,.018,min(margin.x,margin.y));
    float streetLevel=1.-smoothstep(.87,3.8,abs(shWorld.y));
    float wheel=0.;
    if(textureSize(shWheelTrack,0).x>1&&coverage>.001){
      wheel=(texture2D(shWheelTrack,roadPlan).r-.50196)*coverage*streetLevel;
    }
    vec2 asphaltPoint=shWorld.xz;
    float streetDistance=length(shToWorld);
    vec2 drift=mat2(.76,.65,-.65,.76)*asphaltPoint;
    vec3 binder=texture2D(map,drift*.0331).rgb;
    vec3 gravel=texture2D(map,asphaltPoint*.1263+vec2(.51,.28)).rgb;
    vec3 ground=texture2D(map,drift*.00983+gravel.xy*.014).rgb;
    float low=clamp((ground.g-binder.r)*2.44,-.111,.106);
    float mid=clamp((gravel.r-ground.b)*1.94,-.094,.094);
    float vibrance=1.-smoothstep(59.,196.,streetDistance);
    float surface=1.+(low+mid)*(.29+.71*vibrance);
    float polished=saturate(-wheel*2.48);
    float chips=clamp((gravel.r-gravel.b)*3.6,-.024,.029);
    vec3 matrix=vec3(1.+chips,1.,1.-chips);
    // The worn binder is darker face-on. At low grazing angles a rough
    // lobe returns some of the sky, strongest on the running strips.
    float fresnel=pow(1.-saturate(abs(dot(normal,geometryViewDir))),4.);
    vec3 topFilm=reflectedLight.indirectDiffuse*vec3(.71,.864,1.);
    float open=mix(.47,1.,shSun);
    vec3 adjusted=outgoingLight*matrix*surface*(1.+wheel*.83);
    adjusted+=topFilm*open*(.014+(.17+polished*.38)*fresnel);
    #if NUM_DIR_LIGHTS > 0
      float forwardLobe=saturate(dot(reflect(-geometryViewDir,normal),directionalLights[0].direction));
      adjusted+=reflectedLight.directDiffuse*(.058+polished*.18)*pow(forwardLobe,6.);
    #endif
    outgoingLight=mix(outgoingLight,adjusted,shAtmosphere*mix(.47,1.,shDay)*(.74+.26*vibrance));
  }
#endif
`;function ut(e){e.uniforms.shWheelTrack=ne,e.fragmentShader=`uniform sampler2D shWheelTrack;
`+e.fragmentShader.replace("#include <opaque_fragment>",zt+`
#include <opaque_fragment>`)}var[Ee,Re,Ce]=nt,mt=new WeakSet,Pe={value:null},se={value:0},le,Le,ke,Fe,ce=0,U=0;function At(e,t){if(Fe||typeof document>"u")return;let a=e||t?.capabilities?.maxTextureSize<4096?2048:4096,l=U;Fe=he(fe("assets/shanghai/avenue-wear-"+a+".bin.gz")).then(n=>{if(!ce||l!==U)return;if(n.byteLength!==a*a)throw Error("路面纹理尺寸不符");let h=new be(new Uint8Array(n),a,a,we,ue);h.magFilter=O,h.minFilter=de,h.anisotropy=e?2:4,h.generateMipmaps=!0,h.name="陆家嘴 · 车道磨耗与路肩",h.needsUpdate=!0,ne.value=h}).catch(n=>{l===U&&console.warn("车道磨耗未载入，沿用路面扫描",n.message)})}function Bt(e,t){if(ke||typeof document>"u")return;let a=t?.getContext?.(),l=e||a&&a.getParameter(a.MAX_3D_TEXTURE_SIZE)<320?8:4,n=lt(l),h=U;ke=he(fe("assets/shanghai/curtain-rays-"+l+".bin.gz")).then(r=>{if(!ce||h!==U)return;if(r.byteLength!==n[0]*n[1]*n[2])throw Error("幕墙距离体积尺寸不符");let o=new He(new Uint8Array(r),...n);o.type=ue,o.format=we,o.magFilter=o.minFilter=O,o.name="陆家嘴 · 三座塔楼周围的三维表面距离",o.needsUpdate=!0,ie.value=o}).catch(r=>{h===U&&console.warn("幕墙三维距离未载入，沿用环境反射",r.message)})}function Ut(e){if(le||Le||typeof document>"u")return;let t=e?1024:2048,a=U,l="assets/shanghai/daylight-"+t+".bin.gz";Le=he(fe(l)).then(n=>{if(!ce||a!==U)return;if(n.byteLength!==4*t*t)throw Error("街区光照尺寸不符");let h=new be(new Uint8Array(n),t,t,Ge,ue);h.magFilter=h.minFilter=O,h.name="陆家嘴 · 建筑高度、投影、天空可见率和饰面",h.needsUpdate=!0,le=Pe.value=h}).catch(n=>{a===U&&console.warn("街区预计算光照未载入，保留近景动态阴影",n.message)})}var Gt=`
uniform sampler2D shCityGrid;
uniform float shCityPower;
const vec2 shCityOrigin=vec2(${Ee}.,${Re}.);
const float shCitySpan=${Ce}.;
const vec2 shSunStep=vec2(${rt.join(",")});
float shSurfaceHeight(float h){return h*h*${st}.;}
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
`,Nt=`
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
`,Ht=`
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
`,pt="getDirectionalLightInfo( directionalLight, directLight );";function It(e,t="",a=!1){let l=ct(e.fragmentShader);!l.includes(ae)||!l.includes("#include <opaque_fragment>")||(e.fragmentShader=l,e.uniforms.shCityGrid=Pe,e.uniforms.shCityPower=se,dt(e,t),a&&ut(e),e.fragmentShader=Gt+e.fragmentShader.replace(ae,ae+Ht).replace(pt,pt+`
 directLight.color *= shSun;`).replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      reflectedLight.indirectDiffuse*=shFill;
    `).replace("#include <opaque_fragment>",Nt+`
#include <opaque_fragment>`).replace("#include <fog_fragment>",`
      #ifdef USE_FOG
        vec3 shBeforeFog=gl_FragColor.rgb;
        #include <fog_fragment>
        // Preserve the regional terrain fade beyond the modelled shore.
        gl_FragColor.rgb=mix(gl_FragColor.rgb,shBeforeFog,shAtmosphere*
          (1.-smoothstep(1480.,4050.,length(vViewPosition))));
      #endif
    `))}function vt(e){if(!e||mt.has(e)||!(e.isMeshStandardMaterial||e.isMeshLambertMaterial)||e.isShadowMaterial)return;mt.add(e);let t=e.onBeforeCompile,a=e.onBeforeRender,l=ft(e),n=e.userData.cityAsphalt===!0,h=e.customProgramCacheKey===Ie.prototype.customProgramCacheKey?()=>t.toString():e.customProgramCacheKey.bind(e);e.onBeforeCompile=function(r,o){t.call(this,r,o),It(r,l,n)},e.onBeforeRender=function(r,o,c,v,u,y){o?.userData?.prepareDaylight||(se.value=0),a.call(this,r,o,c,v,u,y)},e.customProgramCacheKey=()=>h()+"/shanghai-daylight-4/"+(n?"street":l),e.needsUpdate=!0}function _e(e){e.traverse(t=>{!t.isMesh||t.isSkinnedMesh||t.isSprite||(Array.isArray(t.material)?t.material.forEach(vt):vt(t.material))})}function gt(e,t,a){ce++;let l=e.onBeforeRender,n=o=>_e(o.child);e.addEventListener("childadded",n),e.userData.prepareDaylight=_e,_e(e);let h=0,r=!1;return e.onBeforeRender=function(...o){if(l?.apply(this,o),ye.value=e.background?.isCubeTexture?e.background:null,!le){se.value=0;return}h||(h=performance.now());let c=Math.min(1,(performance.now()-h)/420);se.value=(e.userData.night?-1:1)*c},{update({x:o,z:c,y:v=0}){if(r)return;let[u,y,M]=re;v<320&&o>u-540&&o<u+M+540&&c>y-540&&c<y+M+540&&At(t,a),!e.userData.night&&Math.hypot(o-558,c+1166)<2460&&Bt(t,a),o>Ee-1250&&o<Ee+Ce+1250&&c>Re-1250&&c<Re+Ce+1250&&Ut(t)},close(){r||(r=!0,e.removeEventListener("childadded",n),delete e.userData.prepareDaylight,e.onBeforeRender=l,--ce===0&&(U++,ne.value?.dispose(),Fe=ne.value=null,ie.value?.dispose(),ke=ie.value=null,le?.dispose(),le=Pe.value=ye.value=Le=null,se.value=0))}}}var yt;function Wt(){return yt??(yt=new ve().loadAsync("assets/shanghai-bund.hdr").then(e=>(e.mapping=Be,e)).catch(()=>(yt=null,null)))}var q=new B(...j),No=q.clone().normalize();function Vt(e){let t=new te;t.scale.setScalar(40);let a=t.material.uniforms;a.sunPosition.value.copy(q),a.turbidity.value=1.9,a.rayleigh.value=1.15,a.mieCoefficient.value=.0023,a.mieDirectionalG.value=.8,t.material.fragmentShader=t.material.fragmentShader.replace("void main() {",`
    float cloudHash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * .1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float cloudNoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f*f*(3.0-2.0*f);
      return mix(mix(cloudHash(i), cloudHash(i+vec2(1,0)), f.x),
                 mix(cloudHash(i+vec2(0,1)), cloudHash(i+1.0), f.x), f.y);
    }
    float cloudField(vec2 p) {
      mat2 twist = mat2(1.67,1.17,-1.17,1.67);
      float value = 0.0, weight = .53;
      for (int i=0; i<5; i++) {
        value += weight*cloudNoise(p);
        p = twist*p+vec2(3.1,7.4);
        weight *= .49;
      }
      return value;
    }
    void main() {`).replace("gl_FragColor = vec4( retColor, 1.0 );",`
      float clearSky = smoothstep(-.04, .32, direction.y);
      vec3 skyTint = mix(vec3(.64,.84,1.075), vec3(.142,.405,1.28), clearSky);
      float solarGlare = smoothstep(.91,.9996,cosTheta);
      retColor *= mix(skyTint, vec3(1.0), solarGlare);
      // Separate wind-sheared high cloud from smaller, uneven cumulus banks.
      // All noise is evaluated only in this once-per-renderer bake.
      vec2 plane = 2.45*direction.xz / (max(direction.y,0.0)+.115) + vec2(18.4,13.1);
      vec2 warp = vec2(cloudNoise(plane*.46),cloudNoise(plane*.41+13.7));
      vec2 p = plane*vec2(.85,1.12) + (warp-.5)*1.15;
      float density = cloudField(p) + .105*(warp.x-.55);
      float coverage = smoothstep(.535,.71,density) * smoothstep(.02,.16,direction.y);
      float sunEdge = clamp(.40+3.8*(density-cloudField(p+.25*vSunDirection.xz)),0.,1.);
      vec3 cloudLight = mix(vec3(.51,.63,.85),vec3(2.5,2.46,2.36),sunEdge);
      float highCloud = smoothstep(.49,.74,cloudField(plane*vec2(.71,1.48)+warp));
      float veil = .085*highCloud*smoothstep(.015,.21,direction.y);
      retColor = mix(retColor,vec3(.98,1.18,1.59),veil*(1.-solarGlare));
      retColor = mix(retColor, cloudLight, coverage*.94*(1.-sundisk));
      // Below the skyline, an outdoor probe sees pavement and reflected
      // ground light. This also supplies the fallback before a city tile loads.
      retColor = mix(vec3(.085,.09,.082),retColor,smoothstep(-.09,.008,direction.y));
      gl_FragColor = vec4(retColor, 1.0);
    `);let l=new Ye;l.add(t);let n=new ee(window.matchMedia("(pointer: coarse)").matches?256:512,{type:A,generateMipmaps:!0,minFilter:de});return new Q(.1,80,n).update(e,l),t.geometry.dispose(),t.material.dispose(),n}function Ot(e,t){if(e){let v=new V({side:K,depthWrite:!1,uniforms:{skyMap:{value:e}},vertexShader:"varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",defines:t?{HUANGPU_SKY:1}:{},fragmentShader:`varying vec3 dir;
      uniform sampler2D skyMap;
      void main(){
        vec3 d=normalize(dir);
        float phi=atan(d.z,d.x);
        vec3 photo=texture2D(skyMap,vec2(.5+phi/6.2831853,.785+.205*max(0.,d.y))).rgb;
        float f=smoothstep(-.09,.65,d.y);
        vec3 c=mix(vec3(.054,.058,.091),vec3(.009,.015,.031),f)+min(photo,vec3(.16))*(.16+.38*f);
        #ifdef HUANGPU_SKY
          // The light dome sits over the business district, not at the
          // centre of the screen. Leave the existing inland sky intact.
          vec2 toCity=vec2(164.,-1440.)-cameraPosition.xz;
          float rangeM=length(toCity);
          float localSky=1.-smoothstep(1850.,4750.,rangeM);
          float haze=1.-smoothstep(.015,.54,d.y);
          float bearing=dot(d.xz,toCity)/max(rangeM,250.);
          float district=smoothstep(.68,1.,bearing)*haze;
          vec3 river=mix(vec3(.0105,.011,.0128),vec3(.039,.037,.041),haze);
          river+=min(photo,vec3(.135))*(.105+.10*haze);
          river+=vec3(.014,.012,.026)*district;
          c=mix(c,river,localSky);
        #endif
        gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}),u=new $(new Me(8e3,44,25),v);return u.renderOrder=-5,u}let a=new Me(8200,44,25),l=a.getAttribute("position"),n=[],h=new I("#172e57"),r=new I("#465064"),o=new I("#303b4e");for(let v=0;v<l.count;v++){let u=l.getY(v)/8200,y=u>=0?r.clone().lerp(h,Math.pow(u,.46)):r.clone().lerp(o,Math.min(1,-u*4));n.push(y.r,y.g,y.b)}a.setAttribute("color",new J(n,3));let c=new $(a,new We({vertexColors:!0,side:K,fog:!1,depthWrite:!1}));return c.renderOrder=-5,c}var xe=new WeakMap,xt=e=>26e-5+18e-6*e,wt=37e-5;function $t(e){let t=xe.get(e);return t||(t={target:Vt(e),users:0},xe.set(e,t)),t.users++,t.target.texture}function qt(e){let t=xe.get(e);--t.users===0&&(t.target.dispose(),xe.delete(e))}function Ho(e,t,{night:a=!1,panorama:l,environment:n,cityWide:h=!1,aerial:r=!1,bund:o=!1,bundArea:c=null}){let v=new Ke,u=new Ze;u.position.copy(q),e.add(v,u,u.target);let y=!1,M=-1/0,D=()=>{y=!0};e.addEventListener("childadded",D),e.addEventListener("childremoved",D);let F=new I(3490391);e.fog=new qe;let b,T,m,_=l,P,C=!1;function W(i){T=i,e.userData.night||(e.environment=i,e.environmentIntensity=1.04)}let E=it(t,e,W),L=(h||o||c)&&typeof window<"u"?gt(e,window.matchMedia("(pointer: coarse)").matches,t):null;function s(){m||(m=Ot(_,h||o),m.layers.enable(De),m.material.allowOverride=!1,e.add(m)),m.visible=!0,e.userData.sky=m,e.background=F,e.backgroundIntensity=1,e.environment=_??n,e.environmentIntensity=_?.32:.38,!_&&!P&&(P=Wt().then(i=>{if(C||!i)return;_=i;let x=m.position.clone();m.removeFromParent(),m.geometry.dispose(),m.material.dispose(),m=null,e.userData.night&&(s(),m.position.copy(x))}).finally(()=>{P=null}))}let g=o?0:1,f=new I;function p(){let i=e.userData.night,x=h?g:0,d=(R,Y,z)=>R.setHex(Y).lerp(f.setHex(z),x);i?(e.fog.color.setHex(3490391),e.fog.density=wt,v.color.setHex(11913708),v.groundColor.setHex(5130835),u.color.setHex(11320276),u.intensity=o?0:.18*g):(d(e.fog.color,12440293,12965862),e.fog.density=xt(x),d(v.color,13032701,13426684),d(v.groundColor,11246734,11575955),d(u.color,16775663,16775406),u.intensity=6.26-.16*x),u.visible=u.intensity>0||!o&&!!c}function w(i){L?.update(i);let x=performance.now();if(y&&!e.userData.night&&x-M>=220&&(u.shadow.needsUpdate=!0,M=x,y=!1),E.update(i),c&&!o){let z=X.smoothstep(c.distanceFromBounds(i.x,i.z),30,240);Math.abs(z-g)>=.001&&(g=z,p())}let d=e.userData.flightEyeHeight??(r?i.y:0),R=X.smoothstep(d??0,45,300),Y=e.userData.night?wt:xt(h?g:0);e.fog.density=Y*(1-.53*R)}function S(i){return C||e.userData.night===i?!1:(e.userData.night=i,i&&E.pause(),p(),v.intensity=i?.34:1.91,u.castShadow=!i,i?s():(t.shadowMap.enabled=!0,m&&(m.visible=!1),e.userData.sky=null,b??(b=$t(t)),e.background=b,e.backgroundIntensity=.66,e.environment=T??b,e.environmentIntensity=T?1.04:.66,u.shadow.needsUpdate=!0),!0)}return S(a),{sun:u,setNight:S,lightAt:w,setDayReflection(i,x){W(i),E.prime(x)},close(){C=!0,e.removeEventListener("childadded",D),e.removeEventListener("childremoved",D),E.close(),L?.close(),b&&qt(t),m&&(m.removeFromParent(),m.geometry.dispose(),m.material.dispose())}}}function Io(e,t,a,l=128,n){let h=new ee(l,{type:A}),r=new Q(.3,5500,h),o=new pe(t),c=n?.visible,v=e.userData.raceWater,u=v?.visible;try{return n&&(n.visible=!1),v&&(v.visible=!0),r.position.copy(a),r.update(t,e),o.fromCubemap(h.texture)}finally{n&&(n.visible=c),v&&(v.visible=u),h.dispose(),o.dispose()}}function Wo(e,t,{wide:a=!1}={}){let l=a?66:80,n=window.matchMedia("(pointer: coarse)").matches?1024:a?1536:2048;e.shadowMap.enabled=!0,t.shadow.mapSize.set(n,n),t.shadow.radius=1.12,Object.assign(t.shadow.camera,{left:-l,right:l,top:l,bottom:-l,near:a?2:1,far:a?290:355}),t.shadow.camera.updateProjectionMatrix(),t.shadow.bias=-35e-5,t.shadow.normalBias=a?.14:.17,t.shadow.autoUpdate=!1;let h=new B(q.z,0,-q.x).normalize(),r=new B().crossVectors(q,h).normalize(),o=2*l/n,c=1/0,v=1/0,u=1/0;return y=>{if(!t.castShadow||Math.hypot(y.x-c,(y.y??0)-v,y.z-u)<(a?9:15))return;let M=t.target.position.set(y.x,y.y??0,y.z);for(let D of[h,r]){let F=M.dot(D);M.addScaledVector(D,Math.round(F/o)*o-F)}t.position.copy(M).add(q),t.shadow.needsUpdate=!0,c=y.x,v=y.y??0,u=y.z}}export{tt as a,bt as b,Mt as c,Dt as d,Tt as e,ot as f,De as g,_t as h,at as i,ct as j,Wt as k,No as l,$t as m,qt as n,Ho as o,Io as p,Wo as q};
