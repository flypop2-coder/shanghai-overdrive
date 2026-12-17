import {
  AnimationMixer, BufferGeometry, DoubleSide, Euler, Float32BufferAttribute,
  MathUtils, Mesh, Quaternion, ShaderMaterial, Vector3,
} from 'three';

import { createArmorTraversalPose } from './armor-traversal-pose.js';

const tau = Math.PI * 2;
// FlightState.roll is rotation about vehicle +Z. A left bank lowers local -X.
const rollAxis = new Vector3(0,0,1);
const damp = (from,to,rate,dt) => from+(to-from)*-Math.expm1(-rate*dt);

// One small revolved plume is shared by both boots and palms. The sockets
// are authored on the wrist/ankle bones, with local -Y pointing outwards.
function repulsors(model) {
  const geometry = new BufferGeometry();
  const positions = [], uvs = [], indices = [];
  const rings = [[0,0],[.002,.70],[.10,.99],[.32,.68],[.55,.43],[.79,.23],[1,0]];
  const sides = 12;
  for (const [i,[length,radius]] of rings.entries()) {
    for (let j=0; j<=sides; j++) {
      const angle = tau*j/sides;
      positions.push(radius*Math.cos(angle),-length,radius*Math.sin(angle));
      uvs.push(j/sides,length);
      if (i && j) {
        const d=i*(sides+1)+j, a=d-sides-2;
        indices.push(a,d-1,d,a,d,a+1);
      }
    }
  }
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  const material = new ShaderMaterial({
    uniforms:{clock:{value:0},thrust:{value:0},afterburner:{value:0}},
    transparent:true, depthWrite:false, side:DoubleSide,
    vertexShader:`varying vec2 nozzleUv; varying float facing; uniform float afterburner;
      void main(){
        nozzleUv=uv;
        vec3 plume=position;
        float throat=sin(uv.y*38.0)*sin(3.14159*uv.y)*.12*afterburner;
        plume.xz*=1.0+throat;
        vec4 view=modelViewMatrix*vec4(plume,1.0);
        vec3 radial=vec3(cos(uv.x*6.28318),0.0,sin(uv.x*6.28318));
        facing=abs(dot(normalize(normalMatrix*radial),normalize(-view.xyz)));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`varying vec2 nozzleUv; varying float facing; uniform float clock; uniform float thrust; uniform float afterburner;
      void main(){
        float t=nozzleUv.y;
        float stream=.94+.06*sin(22.0*t-clock*9.0+sin(nozzleUv.x*12.566));
        float cells=pow(.5+.5*cos(38.0*t),3.0)*exp(-2.4*t)*afterburner;
        float core=(1.0-smoothstep(.02,.38,t))+.63*cells;
        vec3 color=mix(vec3(.035,.36,1.0),vec3(1.0,.94,.78),clamp(core,0.0,1.0));
        float edge=mix(.10,1.0,smoothstep(.03,.88,facing));
        float opacity=(1.0-smoothstep(.13,1.0,t))*edge*stream*thrust;
        gl_FragColor=vec4(color*(1.25+.94*core+.55*afterburner),min(1.0,opacity*(.84+.16*cells)+core*.54*thrust));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const jets = [];
  for (const side of ['Left','Right']) for (const joint of ['Palm','Boot']) {
    const socket = model.getObjectByName(side+joint+'Jet');
    const mesh = new Mesh(geometry,material);
    mesh.name = side+joint+'Exhaust';
    mesh.visible = false;
    mesh.renderOrder = 2;
    socket.add(mesh);
    jets.push({mesh,boot:joint==='Boot'});
  }
  return {
    update(dt,air,speed,vertical,boost) {
      const load = MathUtils.clamp(.38+Math.abs(speed)/175+vertical/52,.23,1);
      material.uniforms.clock.value = (material.uniforms.clock.value+dt)%320;
      material.uniforms.thrust.value = air*(.62+.38*load);
      const burn = material.uniforms.afterburner;
      burn.value = damp(burn.value,boost ? 1 : 0,boost ? 5.5 : 4,dt);
      for (const {mesh,boot} of jets) {
        mesh.visible = air>.008;
        const radius = (boot ? .055 : .040)*(.78+.22*air)*(1+.50*burn.value);
        const length = boot ? .30+.72*load+1.65*burn.value : .22+.48*load+.99*burn.value;
        mesh.scale.set(radius,air*length,radius);
      }
    },
    dispose() {
      for (const {mesh} of jets) mesh.removeFromParent();
      geometry.dispose(); material.dispose();
    },
  };
}

// The downloaded suit retains its Biped skin weights. Its ground clips are
// sampled heel-strike to heel-strike from CMU subject 35 and fitted to these
// boots. The controller and footstep audio share a two-step phase in radians.
export function createIronArmor(model,meta) {
  const eyes = model.getObjectByName('HelmetEyes'), helmet = model.getObjectByName('HelmetShell');
  const hips = model.getObjectByName('Hips');
  const feet = ['Left','Right'].map(s=>model.getObjectByName(s+'BootJet'));
  const soles = ['Left','Right'].map(s=>({
    bone:model.getObjectByName(s+'Foot'), points:meta.bootSupport[s.toLowerCase()],
  }));
  const skeletons = new Set();
  model.traverse(part => { if (part.isSkinnedMesh) skeletons.add(part.skeleton); });
  const mixer = new AnimationMixer(model);
  const actions = new Map(model.animations.map(clip => {
    const action = mixer.clipAction(clip);
    action.play(); action.paused = true;
    return [clip.name,action];
  }));
  const traversalPose=createArmorTraversalPose(model,hips);
  const jets = repulsors(model), bank = new Quaternion(), baseHip = hips.quaternion.clone();
  const planeRotation = new Euler(0,0,0,'YXZ'), normal = new Vector3(), floorOrigin = new Vector3();
  let baseHipY = hips.position.y;
  let air=0, cruise=0, move=0, run=0, backwards=0, banking=0;
  function clearGround(flight) {
    const mount = model.parent;
    mount.getWorldPosition(floorOrigin);
    normal.set(0,1,0).applyEuler(planeRotation.set(
      flight.groundPitch ?? 0,mount.rotation.y,flight.groundRoll ?? 0,'YXZ'));
    let low = Infinity;
    for (const [i,{bone,points}] of soles.entries()) {
      bone.updateWorldMatrix(true,false);
      const e=bone.matrixWorld.elements, {x,y,z}=normal;
      const a=x*e[0]+y*e[1]+z*e[2], b=x*e[4]+y*e[5]+z*e[6], c=x*e[8]+y*e[9]+z*e[10];
      const d=x*(e[12]-floorOrigin.x)+y*(e[13]-floorOrigin.y)+z*(e[14]-floorOrigin.z)-traversalPose.baseFoot[i];
      for (const p of points) low=Math.min(low,a*p[0]+b*p[1]+c*p[2]+d);
    }
    // Interpolated joint rotations follow arcs, even when both key poses
    // touch the floor. Lift the whole rig by any penetration. A running
    // stride with two airborne boots keeps its measured flight interval.
    if (low < 0) {
      const e=hips.parent.matrixWorld.elements;
      const projection=normal.x*e[4]+normal.y*e[5]+normal.z*e[6];
      if (projection>.2) hips.position.y-=low/projection;
    }
  }
  function pose(name,weight,phase) {
    const action = actions.get(name);
    action.enabled = weight>.00001;
    action.setEffectiveWeight(weight);
    action.time = phase*action.getClip().duration;
  }
  function update(dt,flight,speed=0,soleAt) {
    const ground = flight?.groundSpeed ?? 0, vertical = flight?.vy ?? 0;
    const airborne = !!flight && !flight.landed;
    // Start standing upright before the soles meet the landing surface.
    const targetAir = airborne ? MathUtils.smoothstep(flight.height ?? 0,.015,.65) : 0;
    const horizontal = flight?.forwardSpeed ?? speed;
    const targetCruise = airborne ? MathUtils.smoothstep(horizontal,4,38)*
      MathUtils.smoothstep(flight.height,.12,.72) : 0;
    const blend = (value,target,rate) => (!flight || dt<=0) ? target : damp(value,target,rate,dt);
    air = blend(air,targetAir,airborne ? 7 : 18);
    cruise = blend(cruise,targetCruise,5.5);
    move = blend(move,flight?.landed ? MathUtils.smoothstep(Math.abs(ground),.04,.9) : 0,14);
    run = blend(run,MathUtils.clamp(flight?.runMix ?? 0,0,1),8);
    backwards = blend(backwards,ground<-.03 ? 1 : 0,15);
    banking = blend(banking,airborne ? MathUtils.clamp(flight.roll ?? 0,-.95,.95)*air*.68 : 0,8);
    const cycle = MathUtils.euclideanModulo(flight?.stridePhase ?? 0,tau)/tau;
    const step = (1-air)*move, ahead = step*(1-backwards);
    traversalPose.restore();
    hips.position.y = baseHipY;
    hips.quaternion.copy(baseHip);
    pose('ArmorWalk',ahead*(1-run),cycle);
    pose('ArmorRun',ahead*run,cycle);
    pose('ArmorBackstep',step*backwards,cycle);
    pose('ArmorHover',air*(1-cruise),0);
    pose('ArmorCruise',air*cruise,0);
    mixer.update(0);
    baseHipY = hips.position.y;
    baseHip.copy(hips.quaternion);
    hips.quaternion.premultiply(bank.setFromAxisAngle(rollAxis,banking));
    if (flight?.landed) {
      traversalPose.update(flight,soleAt,dt);
      clearGround(flight);
    }
    jets.update(dt,airborne ? Math.max(.12,air) : 0,horizontal,vertical,flight?.supersonicDrive);
  }
  update(0,null);
  return {
    update,
    getEye(out) { return eyes.getWorldPosition(out); },
    getFootPoint(side,out) { return feet[side==='right' ? 1 : 0].getWorldPosition(out); },
    setFirstPerson(value) { helmet.visible = !value; },
    dispose() {
      mixer.stopAllAction(); mixer.uncacheRoot(model); jets.dispose();
      for (const skeleton of skeletons) skeleton.dispose();
    },
  };
}
