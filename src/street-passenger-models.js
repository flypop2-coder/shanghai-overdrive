import * as T from 'three';
import {shadowPlane} from './models.js';
import {GameModelLoader} from './game-model-loader.js';

// Dimensions are in metres. Use body width for clearance and the wheel
// centres measured on the converted meshes for steering and animation.
export const passengerVehicles = [
  {id:'mercedes-amg-eqe',label:'奔驰 AMG EQE',kind:'passenger',length:4.964,width:1.91,widthWithMirrors:2.20,height:1.53,wheelbase:3.095,massKg:2540,radius:.379},
  {id:'bmw-m5-cs',label:'宝马 M5 CS',kind:'passenger',length:5,width:1.90,widthWithMirrors:2.08,height:1.47,wheelbase:2.982,massKg:1900,radius:.343},
  {id:'audi-e-tron-gt',label:'奥迪 e-tron GT',kind:'passenger',length:4.989,width:1.96,widthWithMirrors:2.16,height:1.38,wheelbase:2.903,massKg:2420,radius:.366},
];
const palette={
  'mercedes-amg-eqe':[0xd3d7dc,0x202532,0xeeeae1,0x475364,0x33423e,0xac9993],
  'bmw-m5-cs':[0x385449,0x333b54,0xd0d3d6,0x883331,0x202329,0xe7e7e8],
  'audi-e-tron-gt':[0x667180,0xa12b28,0xdee1e4,0x1e2330,0x587793,0xebe6d9],
};
const surfaces={Paint:1,Glass:2,Chrome:3,Headlamp:4,Taillamp:5,Alloy:3,Lens:2,Disk:6,Registration:7};
const template=new Map();
let sharedShadow;
const plateSites={
  'mercedes-amg-eqe':[[.439,-2.49],[.478,2.479]],
  'bmw-m5-cs':[[.45,-2.48],[.769,2.411]],
  'audi-e-tron-gt':[[.478,-2.496],[.704,2.412]],
};
let atlas;
function registrationAtlas(){
  if(atlas)return atlas;
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=2048;
  const ctx=canvas.getContext('2d');
  ctx.font='bold 46px "PingFang SC",sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<32;i++){
    const y=i*64,ev=i<16;
    ctx.fillStyle=ev?'#afeac6':'#164697';ctx.fillRect(0,y,256,64);
    ctx.fillStyle=ctx.strokeStyle=ev?'#0b2922':'#f4f9ff';ctx.lineWidth=2;
    ctx.strokeRect(4,y+3,248,58);
    ctx.fillText('沪A·'+(ev?'D':'')+(23543+i*1277),128,y+32,233);
  }
  atlas=new T.CanvasTexture(canvas);atlas.colorSpace=T.SRGBColorSpace;
  atlas.flipY=false;
  return atlas;
}

// Consolidate the five GLB parts once. Body colour, wheel pivots and lights
// stay independent while each vehicle costs one draw in the main pass.
function mergeVehicle(scene,id){
  for(const [y,z] of plateSites[id]){
    const board=new T.Mesh(new T.BoxGeometry(.55,.151,.011),new T.MeshBasicMaterial());
    board.position.set(0,y,z);
    board.material.name='Registration';
    scene.add(board);
  }
  scene.updateMatrixWorld(true);
  const pieces=[];
  let vertices=0,triangles=0;
  scene.traverse(node=>{
    if(!node.isMesh)return;
    const g=node.geometry;
    let parent=node;
    while(parent.parent && !parent.name.startsWith('wheel_'))parent=parent.parent;
    const wheel=parent.name.startsWith('wheel_');
    const hub=wheel ? parent.getWorldPosition(new T.Vector3()) : new T.Vector3();
    pieces.push({g,m:node.material,matrix:node.matrixWorld,hub,axle:wheel?(parent.name.startsWith('wheel_F')?2:1):0});
    vertices+=g.attributes.position.count;
    triangles+=g.index.count/3;
  });
  const geometry=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(vertices*3),3);
  const normal=new T.BufferAttribute(new Float32Array(vertices*3),3);
  const colors=new T.BufferAttribute(new Float32Array(vertices*3),3);
  const finish=new T.BufferAttribute(new Uint8Array(vertices),1);
  const hubs=new T.BufferAttribute(new Float32Array(vertices*4),4);
  const indices=new (vertices>65535?Uint32Array:Uint16Array)(triangles*3);
  let index=0,base=0;
  const v=new T.Vector3(),white=new T.Color(0xffffff);
  for(const {g,m,matrix,hub,axle} of pieces){
    const nm=new T.Matrix3().getNormalMatrix(matrix),surface=surfaces[m.name]??0;
    const color=surface===1 ? white : m.color;
    for(let i=0;i<g.attributes.position.count;i++){
      const j=base+i;
      v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(matrix);
      pos.setXYZ(j,v.x,v.y,v.z);
      v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(nm);
      normal.setXYZ(j,v.x,v.y,v.z);
      colors.setXYZ(j,color.r,color.g,color.b);
      finish.setX(j,surface);
      hubs.setXYZW(j,hub.x,hub.y,hub.z,axle);
    }
    for(let i=0;i<g.index.count;i++)indices[index++]=base+g.index.getX(i);
    base+=g.attributes.position.count;
    g.dispose();m.dispose();
  }
  for(const [name,attr] of Object.entries({position:pos,normal,color:colors,finish,hub:hubs}))geometry.setAttribute(name,attr);
  geometry.setIndex(new T.BufferAttribute(indices,1));
  geometry.computeBoundingSphere();
  return geometry;
}

function loadGeometry(id){
  if(!template.has(id)){
    const request=new GameModelLoader().loadAsync('assets/city-passenger/'+id+'.glb')
      .then(({scene})=>mergeVehicle(scene,id))
      .catch(error=>{template.delete(id);throw error});
    template.set(id,request);
  }
  return template.get(id);
}

export async function createPassengerVehicle(id,variant=0){
  const car=passengerVehicles.find(candidate=>candidate.id===id);
  if(!car)throw new RangeError('未知乘用车 '+id);
  const geometry=await loadGeometry(id);
  const colors=palette[id];
  const tint=colors[T.MathUtils.euclideanModulo(Math.trunc(variant),colors.length)];
  const state={value:new T.Vector4(0,0,0,0)};
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.17,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.uniforms.carFinish={value:new T.Color(tint)};
    shader.uniforms.streetWheel=state;
    shader.uniforms.plateMap={value:registrationAtlas()};
    const [front,back]=plateSites[id];
    const row=T.MathUtils.euclideanModulo(variant,16)+(id==='bmw-m5-cs'?16:0);
    shader.uniforms.plateOffset={value:new T.Vector3(front[0],back[0],row)};
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      attribute float finish; attribute vec4 hub; varying float vFinish;
      uniform vec4 streetWheel; uniform vec3 carFinish; varying vec3 vCabinPoint;
      vec3 poseWheel(vec3 p){
        p.yz=mat2(cos(streetWheel.x),sin(streetWheel.x),-sin(streetWheel.x),cos(streetWheel.x))*p.yz;
        if(hub.w>1.5)p.xz=mat2(cos(streetWheel.y),-sin(streetWheel.y),sin(streetWheel.y),cos(streetWheel.y))*p.xz;
        return p;
      }`).replace('#include <color_vertex>',`#include <color_vertex>
        vFinish=finish; vCabinPoint=position; if(finish==1.)vColor.xyz*=carFinish;`)
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        if(hub.w>.5)objectNormal=poseWheel(objectNormal);`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        if(hub.w>.5)transformed=hub.xyz+poseWheel(transformed-hub.xyz);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying float vFinish; varying vec3 vCabinPoint; uniform vec4 streetWheel;
      uniform sampler2D plateMap; uniform vec3 plateOffset;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        if(vFinish==7.){
          float height=vCabinPoint.z<0.?plateOffset.x:plateOffset.y;
          vec2 p=vec2(.5+sign(vCabinPoint.z)*vCabinPoint.x/.55,.5-(vCabinPoint.y-height)/.151);
          p.y=(plateOffset.z+clamp(p.y,.018,.982))/32.;
          diffuseColor.rgb=texture2D(plateMap,p).rgb;
        }
        if(vFinish==2. && abs(vCabinPoint.x)<.84 && vCabinPoint.z<-.26 && vCabinPoint.y>.96){
          // Two headrests are visible beneath the continuous sky reflection.
          vec2 seat=vec2((abs(vCabinPoint.x)-.405)/.135,(vCabinPoint.y-1.14)/.065);
          float shadow=1.-smoothstep(.63,1.12,length(seat));
          vec2 back=vec2((abs(vCabinPoint.x)-.405)/.25,(vCabinPoint.y-.98)/.12);
          shadow=max(shadow,1.-smoothstep(.65,1.15,length(back)));
          diffuseColor.rgb*=1.-.16*shadow;
        }`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=vFinish==1.? .24:vFinish==2.? .14:vFinish==3.? .22:vFinish==6.? .38:.58;`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor=vFinish==1.? .46:vFinish==3.? .72:vFinish==2.? .36:vFinish==6.? .62:.06;`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        if(vFinish==4.)totalEmissiveRadiance+=vec3(.96,1.,1.08)*(.35+1.25*streetWheel.z);
        if(vFinish==5.)totalEmissiveRadiance+=vec3(1.,.024,.01)*(.1+.54*streetWheel.z+1.65*streetWheel.w);`);
  };
  const root=new T.Mesh(geometry,material);
  root.name=car.label;root.castShadow=true;root.receiveShadow=true;
  if(globalThis.document){
    sharedShadow??=shadowPlane(3.6,6.6);
    root.add(sharedShadow.clone());
  }
  return {root,update(dt,{speed=0,steer=0,night=false,braking=false}={}){
    const angle=(state.value.x-speed*dt/car.radius)%(Math.PI*2);
    state.value.set(angle,steer,Number(night),Number(braking));
  },dispose(){root.removeFromParent();material.dispose();}};
}
