import {CubeCamera,DoubleSide,Mesh,ShaderMaterial,WebGLCubeRenderTarget,Vector3} from 'three';

// Build a local view from the game itself. A streamed plaza needs a fresh
// environment only when first visited, after settling or on a day/night change.
// Draw at most one face per game frame. Never recurse into a river reflection.
const pending=new WeakMap();
export function refreshPlazaView(renderer,scene){
  const draw=pending.get(scene);
  if(!draw||renderer.getRenderTarget())return;
  pending.delete(scene);
  draw(renderer,scene);
}

export function reflectiveSurface(model,geometry,origin,glass=false,{ground=.022,hide,name,radius=175,below=Infinity}={}){
  const tone={value:0},known={value:0},env={value:null};
  const material=new ShaderMaterial({
    transparent:glass,depthWrite:!glass,side:DoubleSide,uniforms:{tone,known,env,groundY:{value:ground},probe:{value:new Vector3(...origin)}},
    vertexShader:`
      varying vec3 world,n;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        n=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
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
        ${glass?'':`
        // For downward rays project the hit on the lawn back to the probe.
        // Otherwise all three surfaces repeat the same dark patch of grass.
        if(ray.y<-.01){
          vec3 ground=world-ray*max(0.,world.y-groundY)/ray.y;
          vec3 local=normalize(ground-probe);
          lookup=normalize(mix(ray,local,smoothstep(.01,.23,-ray.y)));
        }`}
        vec3 image=mix(fallback,textureCube(env,lookup).rgb,known);
        ${glass?`
        vec3 c=mix(vec3(.126,.257,.29),image*vec3(.79,.96,1.),.86);
        c+=vec3(.05,.11,.13)*f;
        gl_FragColor=vec4(c,.134+.48*f);`:`
        vec3 c=image*vec3(.91,.962,1.)+.048*sky*(1.-.89*tone);
        float edge=.044+.10*f;
        gl_FragColor=vec4(c+edge*vec3(.31,.39,.47)*(1.-tone*.83),1.);`}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh=geometry.isBufferGeometry?new Mesh(geometry,material):geometry.mesh(material);
  const occluder=hide??mesh;
  mesh.name=name??(glass?'浦东 · 弧面玻璃与竖肋':'滴水园 · 镜面不锈钢');
  mesh.userData.excludeFromRiverReflection=true;
  if(glass)mesh.renderOrder=3;
  model.group.add(mesh);
  let rig,target,index=0,next=0,disposed=false;
  function draw(renderer,scene){
    if(disposed||index>=12||performance.now()<next)return;
    if(!target){
      const small=typeof window!=='undefined'&&window.matchMedia('(pointer: coarse)').matches;
      target=new WebGLCubeRenderTarget(radius<50?144:small?192:320);
      rig=new CubeCamera(.13,12000,target);
      rig.position.set(...origin);
      rig.coordinateSystem=renderer.coordinateSystem;
      rig.updateCoordinateSystem();rig.updateMatrixWorld();
    }
    const oldAuto=scene.matrixWorldAutoUpdate,shadows=renderer.shadowMap;
    const oldShadow=shadows.autoUpdate,oldXR=renderer.xr.enabled;
    const oldVis=occluder.visible;
    try{
      shadows.autoUpdate=false;renderer.xr.enabled=false;
      scene.matrixWorldAutoUpdate=false;
      occluder.visible=false;
      const face=index%6;
      renderer.setRenderTarget(target,face);
      renderer.render(scene,rig.children[face]);
      if(++index%6===0){
        env.value=target.texture;known.value=1;next=performance.now()+2500;
      }
    }finally{
      renderer.setRenderTarget(null);
      occluder.visible=oldVis;scene.matrixWorldAutoUpdate=oldAuto;
      shadows.autoUpdate=oldShadow;renderer.xr.enabled=oldXR;
    }
  }
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    if(index>=12||renderer.getRenderTarget()||performance.now()<next)return;
    const p=camera.position;
    if(p.y<below&&Math.hypot(p.x-origin[0],p.y-origin[1],p.z-origin[2])<radius)pending.set(scene,draw);
  };
  const {release,setNight}=model;
  model.setNight=value=>{
    if(+!!value!==tone.value){
      index=0;next=0;known.value=0;tone.value=+!!value;
    }
    setNight(value);
  };
  model.release=()=>{
    disposed=true;
    env.value=null;target?.dispose();material.dispose();
    release();
  };
  return mesh;
}
