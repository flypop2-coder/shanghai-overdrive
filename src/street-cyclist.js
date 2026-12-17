import * as T from 'three';
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js';
import {GameModelLoader} from './game-model-loader.js';

const folder='assets/city-cyclist/';
const twoPi=2*Math.PI, wheelRadius=.336;
const kitColors=[0,0xdd503b,0x4d997a], frameColors=[0,0xb4cfcc,0x9b392b];
let assets;
function load() {
  if (!assets) {
    const loader=new GameModelLoader();
    assets=Promise.all(['road-bike','rider'].map(id=>loader.loadAsync(folder+id+'.glb')))
      .catch(error=>{assets=null;throw error;});
  }
  return assets;
}

// Recolour only the blue dye in the texture. The white graphics, skin,
// bib shorts, tyre sidewalls and metal retain the source PBR response.
function jerseyColour(mesh,hex,owned) {
  if (!hex) return;
  const material=mesh.material.clone(), dye=new T.Color(hex);
  material.onBeforeCompile=shader=>{
    shader.uniforms.cycleDye={value:dye};
    shader.fragmentShader='uniform vec3 cycleDye;\n'+shader.fragmentShader.replace('#include <map_fragment>',
      `#include <map_fragment>
      float painted=smoothstep(.02,.08,diffuseColor.b-max(diffuseColor.r,diffuseColor.g)*1.5);
      diffuseColor.rgb=mix(diffuseColor.rgb,cycleDye*clamp(diffuseColor.b*1.9,.20,1.32),painted);`);
  };
  material.customProgramCacheKey=()=>'street-cyclist-dye';
  mesh.material=material;
  owned.push(material);
}

export async function createStreetCyclist({variant=0}={}) {
  const [frame,person]=await load();
  const root=new T.Group(), assembly=new T.Group(), bike=frame.scene.clone(), rider=cloneRig(person.scene);
  root.name='公路骑手';assembly.rotation.y=Math.PI;
  assembly.add(bike,rider);root.add(assembly);
  const style=((Math.trunc(variant)%3)+3)%3, owned=[];
  bike.traverse(n=>{if(n.isMesh && n.material.name.startsWith('road-bicycle_body'))jerseyColour(n,frameColors[style],owned);});
  rider.traverse(n=>{if(n.isSkinnedMesh){n.frustumCulled=false;jerseyColour(n,kitColors[style],owned);}});
  const wheels=['wheel_F','wheel_R'].map(name=>bike.getObjectByName(name));
  const pedals=['pedal_L','pedal_R'].map(name=>bike.getObjectByName(name));
  const cranks=bike.getObjectByName('cranks'),bar=bike.getObjectByName('handlebar');
  const wheelRest=wheels.map(w=>w.quaternion.clone()), barRest=bar.quaternion.clone();
  const x=new T.Vector3(1,0,0), y=new T.Vector3(0,1,0), rotation=new T.Quaternion();
  const mixer=new T.AnimationMixer(rider);
  function clip(name) {
    const action=mixer.clipAction(T.AnimationClip.findByName(person.animations,name));
    action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();action.paused=true;
    return action;
  }
  const pedalPose=clip('Pedal'), steeringPose=clip('Steer');
  let wheelPhase=0, crankPhase=style/3, steering=0;
  function update(dt,{speed=0,steer=0}={}) {
    const travelled=Math.max(0,speed)*Math.max(0,dt);
    wheelPhase=(wheelPhase+travelled/wheelRadius)%twoPi;
    // Use a shorter gear at low speed. At cruising speed cadence is capped
    // independently of wheel rotation so the rider can freewheel downhill.
    const cadence=Math.min(1.65,Math.max(0,speed)/3.9);
    crankPhase=(crankPhase+cadence*Math.max(0,dt))%1;
    steering+=(T.MathUtils.clamp(steer,-.35,.35)-steering)*-Math.expm1(-12*Math.max(0,dt));
    // The source front fork has a raked axis and the wheel's own bind tilt.
    bar.quaternion.copy(barRest).multiply(rotation.setFromAxisAngle(y,steering));
    for(let i=0;i<wheels.length;i++)wheels[i].quaternion.copy(wheelRest[i]).multiply(rotation.setFromAxisAngle(x,wheelPhase));
    cranks.rotation.x=twoPi*crankPhase;
    for(const pedal of pedals)pedal.rotation.x=-cranks.rotation.x;
    pedalPose.time=crankPhase;steeringPose.time=.5+steering/.7;mixer.update(0);
    assembly.rotation.z=-T.MathUtils.clamp(steering*speed*.16,-.23,.23);
  }
  update(0,{});
  return {root,update,dispose(){
    root.removeFromParent();mixer.stopAllAction();mixer.uncacheRoot(rider);
    rider.traverse(n=>{if(n.isSkinnedMesh)n.skeleton.dispose();});
    owned.forEach(material=>material.dispose());
  }};
}
