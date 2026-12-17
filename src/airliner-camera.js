import {PerspectiveCamera,Vector3} from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

// Orbit a stationary proxy in the aircraft's local frame. No events are bound
// here unless the player actually selects the manual camera.
export function airlinerCamera(camera,canvas,stand){
  const eye=new PerspectiveCamera(),target=new Vector3(),look=new Vector3(),offset=new Vector3(),lastTarget=new Vector3(),translation=new Vector3();
  const {length,span}=stand;
  let orbit,mode,cut=true;
  function detach(){orbit?.dispose();orbit=null}
  return {
    setMode(next){
      if(mode===next)return;
      detach();mode=next;cut=true;
      if(mode==='manual'){
        eye.position.set(-length*.75,length*.48,length*1.2);
        orbit=new OrbitControls(eye,canvas);orbit.enablePan=false;
        orbit.minDistance=length*.32;orbit.maxDistance=length*4;orbit.maxPolarAngle=Math.PI*.53;
        orbit.update();
      }
    },
    update(f,dt){
      const alongX=Math.sin(f.heading),alongZ=-Math.cos(f.heading);
      target.set(f.x-alongX*length*.37,f.y+length*.088,f.z-alongZ*length*.37);
      if(mode==='cockpit'){
        camera.position.set(f.x+alongX*3.4,f.y+length*.09+1.05,f.z+alongZ*3.4);
        camera.rotation.set(f.pitch-.026,-f.heading,f.roll*.88,'YXZ');
      }else{
        if(mode==='manual'){
          orbit?.update();
          offset.copy(eye.position).applyAxisAngle(worldUp,-f.heading);
        }else{
          const back=length*.8+span/(Math.max(.45,camera.aspect)*1.1);
          offset.set(-alongX*back,back*.31,-alongZ*back);
        }
        look.copy(target).add(offset);
        if(!cut)camera.position.add(translation.subVectors(target,lastTarget));
        camera.position.lerp(look,cut?1:-Math.expm1(-6*dt));
        camera.position.y=Math.max(camera.position.y,f.floor+1.25);
        camera.lookAt(target);
      }
      const fov=mode==='cockpit'?67:58;
      if(camera.fov!==fov||cut){camera.fov=fov;camera.updateProjectionMatrix()}
      lastTarget.copy(target);cut=false;
    },
    pause(){detach();mode=null},
    dispose:detach
  };
}
const worldUp=new Vector3(0,1,0);
