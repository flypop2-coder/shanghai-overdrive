import * as T from 'three';
import {lobbyLevel,mallLevel} from './magnolia-site.js';

// Viewed from inside the car. Mirror the ceiling into the side and end
// panels analytically so the ride needs no extra cameras or render targets.
export function liftCar(model){
  const tint=new T.Color();
  const color=hex=>new T.Color(hex);
  const crimson=color(0xff183d),blue=color(0x2355ff),green=color(0x36fc7b),white=color(0xf1fcff);
  const mat=new T.ShaderMaterial({
    side:T.BackSide,transparent:true,depthWrite:false,depthTest:false,
    uniforms:{tint:{value:tint},progress:{value:0}},
    vertexShader:`
      varying vec3 eyeRay;
      void main(){
        eyeRay=position-vec3(0.,.065,-.31);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 eyeRay;
      uniform vec3 tint;
      uniform float progress;
      void main(){
        vec3 ray=normalize(eyeRay);
        vec2 hit=ray.xz*(1.485/max(.01,ray.y))+vec2(0.,-.31);
        vec2 grid=hit/vec2(3.3,3.28)+.5;
        vec2 panel=abs(fract(grid)-.5);
        float depth=length(floor(grid));
        float fade=exp(-depth*.27)*smoothstep(.06,.31,ray.y);
        vec2 tile=abs(fract(grid*vec2(12.,10.))-.5);
        float border=max(max(tile.x,tile.y),.707*(tile.x+tile.y)+.042);
        float span=abs(border-.387);
        float aa=min(.12,max(.009,.55*fwidth(border)));
        float tube=1.-smoothstep(.01,.02+aa,span);
        float frame=step(.012,panel.x)*step(.02,panel.y)*
          (1.-smoothstep(.485,.497,max(panel.x,panel.y)));
        float glow=exp(-span*19.)*.49+exp(-span*5.)*.11;
        float line=abs(fract(grid.x*2.)-.5);
        float bounce=.68+.32*cos(6.283*(progress*1.2-depth*.17));
        float lamp=fade*frame*(tube+.12+glow)*bounce;
        vec2 screen=ray.xy/max(.01,-ray.z);
        float seam=abs(fract(screen.x*1.3+.5)-.5);
        float rim=.8*exp(-seam*170.)+.16*exp(-seam*28.);
        float reflection=(.19+.43*abs(sin(screen.x*12.)))*exp(-abs(ray.y)*6.)*(.08+rim);
        vec3 c=tint*(lamp+reflection+.011+fade*.018)+vec3(.0018,.002,.0033);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const car=new T.Mesh(new T.BoxGeometry(3.3,3.1,3.28),mat);
  car.name='白玉兰 · 换乘电梯灯顶';car.visible=false;car.renderOrder=800;
  car.userData.excludeFromRiverReflection=true;
  model.group.add(car);
  model.group.userData.magnoliaCabin={
    present(link,y,p){
      const [x,z]=link.cabin;
      car.position.set(x,y+1.55,z);
      car.rotation.y=-link.direction;
      car.updateMatrix();car.visible=true;
      mat.uniforms.progress.value=p;
      if(link.court)tint.copy(white).lerp(blue,.36+.15*Math.cos(p*Math.PI*2));
      else if(link.from===mallLevel)tint.copy(crimson).lerp(blue,T.MathUtils.smoothstep(p,.25,.85));
      else if(link.to===lobbyLevel)tint.copy(blue);
      else if(link.to===mallLevel)tint.copy(green).lerp(white,T.MathUtils.smoothstep(p,.74,1));
      else tint.copy(green);
    },
    hide(){car.visible=false;},
  };
  const release=model.release;
  model.release=()=>{delete model.group.userData.magnoliaCabin;mat.dispose();release();};
}
