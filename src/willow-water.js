import {BufferAttribute,DoubleSide,Matrix4,ShaderMaterial} from 'three';
import {Batch,flat,WHITE} from './city-geometry.js';
import {bindRiverReflection} from './river-reflection.js';

// A small, sheltered ornamental pond. Its modelled bed does not use the
// Huangpu's current, tide chart, wake texture or sediment colour.
export function willowWater(model,bank,light){
  const y=.036;
  const bowl=new Batch();
  flat(bowl,bank,y,WHITE);
  const uniforms={
    night:{value:0},phase:{value:0},reflectedScene:{value:null},willowField:light.field,
    hasReflection:{value:0},riverProjection:{value:new Matrix4()},
  };
  const mat=new ShaderMaterial({
    side:DoubleSide,uniforms,
    vertexShader:`
      varying vec3 waterPoint;
      void main(){
        waterPoint=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(waterPoint,1.);
      }
    `,
    fragmentShader:light.sampling+`
      varying vec3 waterPoint;
      uniform float phase,night,hasReflection;
      uniform sampler2D reflectedScene;
      uniform mat4 riverProjection;
      float cell(vec2 p){
        vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
        v+=dot(v,v.yzx+19.19);
        return fract((v.x+v.y)*v.z);
      }
      float noise2D(vec2 p){
        vec2 i=floor(p),v=fract(p);
        v=v*v*(3.-2.*v);
        return mix(mix(cell(i),cell(i+vec2(1.,0.)),v.x),
          mix(cell(i+vec2(0.,1.)),cell(i+1.),v.x),v.y);
      }
      void main(){
        vec3 eye=normalize(waterPoint-cameraPosition);
        vec2 u=waterPoint.xz-vec2(654.,-1341.7);
        float time=phase;
        float nearField=1.-smoothstep(17.,69.,length(waterPoint-cameraPosition));
        // Small crossing wave trains. Attenuate frequencies whose
        // projected wavelengths are smaller than a screen pixel.
        vec2 n=vec2(.59,.79)*sin(dot(u,vec2(2.61,3.5))+time*2.05)
              +vec2(.48,-.59)*sin(dot(u,vec2(5.59,-6.88))-time*2.76);
        n+=nearField*(vec2(.71,.24)*sin(dot(u,vec2(16.2,5.3))+1.92*time+n.y)
             +vec2(.11,.58)*cos(dot(u,vec2(5.76,29.2))-3.52*time+n.x));
        vec3 N=normalize(vec3(n.x*.0105,1.,n.y*.0105));
        float mu=clamp(dot(-eye,N),.0,1.);
        vec3 ray=reflect(eye,N);
        float f=.02037+.97963*pow(1.-mu,5.);
        vec3 sky=mix(vec3(.31,.49,.73),vec3(.91,.93,.89),pow(1.-clamp(ray.y,0.,1.),3.));
        vec3 view=mix(vec3(.048,.086,.046),sky,smoothstep(.04,.62,ray.y))*(1.-night*.965);
        if(hasReflection>.5){
          vec4 clip=riverProjection*vec4(waterPoint,1.);
          vec2 uv=clip.xy/max(.0001,clip.w);
          uv+=vec2(.83,1.)*n*.0093;
          float border=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
          vec3 image=texture2D(reflectedScene,clamp(uv,.002,.998)).rgb;
          view=mix(view,image,smoothstep(0.,.032,border));
        }
        // Snell refraction into water (n=1.333), then an intersection
        // with a shallow sloping bed. The optical path varies with angle.
        vec3 refracted=refract(eye,N,1./1.333);
        vec4 bank=gardenLight(waterPoint.xz);
        float shore=(1.-bank.a)*4.3;
        float depth=.26+.53*smoothstep(.0,4.8,shore);
        float distanceUnder=depth/max(.34,-refracted.y);
        vec2 bottom=u+refracted.xz*distanceUnder;
        float mottling=noise2D(bottom*.91);
        float grit=noise2D(bottom*14.32);
        float glimmer=sin(dot(bottom,vec2(6.9,-1.68))+n.x+time*.72)
              +cos(dot(bottom,vec2(2.81,7.55))+n.y-.58*time);
        float caustic=smoothstep(1.54,1.97,glimmer);
        vec3 stone=mix(vec3(.102,.108,.076),vec3(.19,.17,.131),mottling);
        stone*=.52+.38*grit+.21*caustic;
        vec3 attenuation=exp(-vec3(2.44,1.56,1.33)*distanceUnder);
        vec3 water=mix(vec3(.022,.072,.066),stone,attenuation);
        water*=.68+.32*smoothstep(.1,2.,shore);
        water*=1.-.82*night;
        water+=night*(vec3(.071,.047,.022)*bank.r+vec3(.018,.039,.022)*bank.g);
        vec3 sun=normalize(vec3(-89.,146.,85.));
        float sparkle=pow(max(0.,dot(ray,sun)),540.)*(1.-night);
        vec3 colour=mix(water,view*vec3(.82,.94,.98),.062+.91*f);
        colour+=vec3(1.,.91,.74)*sparkle*.75;
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  mat.userData.riverWater=true;
  const mesh=bowl.mesh(mat);
  // The visibility query shares the tidal mask program. Supply a zero
  // profile so it samples this surface at the exact, fixed garden level.
  mesh.geometry.setAttribute('riverProfile',new BufferAttribute(
    new Float32Array(mesh.geometry.attributes.position.count*3),3));
  mesh.name='世纪大道柳园 · 浅水倒影与折射池底';
  mesh.userData.poolLevel=y;
  mesh.userData.excludeFromRiverReflection=true;
  mesh.renderOrder=-1.8;
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    uniforms.phase.value=(performance.now()*.001)%3600;
    if(!renderer.getRenderTarget()&&camera.position.y<99&&
      Math.hypot(camera.position.x-706,camera.position.z+1332)<169)
      bindRiverReflection(renderer,scene,camera,uniforms,mesh);
    else uniforms.hasReflection.value=0;
  };
  model.group.add(mesh);
  const release=model.release;
  model.release=()=>{mat.dispose();release();};
  return v=>{uniforms.night.value=+!!v;};
}
