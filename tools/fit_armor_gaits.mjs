// Bake corrections onto the original suit once. Meshes, skin weights, sockets
// and all unedited animation channels are copied byte for byte.
// node tools/fit_armor_gaits.mjs original-iron-man.glb fitted-iron-man.glb
import { readFile, writeFile } from 'node:fs/promises';
import { AnimationMixer, Euler, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const [source,destination]=process.argv.slice(2);
const file=await readFile(source);
const jsonEnd=20+file.readUInt32LE(12);
const doc=JSON.parse(file.toString('utf8',20,jsonEnd));
if(doc.asset.extras?.armorGaitFit) throw Error('Use the original suit as input');
const {scene,animations}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'');
const mixer=new AnimationMixer(scene);
const hips=scene.getObjectByName('Hips'),spine=scene.getObjectByName('Spine');
const legs=['Left','Right'].map((side,i)=>({
  side:i*2-1,thigh:scene.getObjectByName(side+'Thigh'),
  shin:scene.getObjectByName(side+'Shin'),foot:scene.getObjectByName(side+'Foot'),
}));
const position=bone=>bone.getWorldPosition(new Vector3());
const rotation=bone=>bone.getWorldQuaternion(new Quaternion());
const relative=(parent,child)=>parent.clone().invert().multiply(child);
function stabilize(q,roll,yaw){
  const e=new Euler().setFromQuaternion(q,'YXZ');
  e.z*=roll;e.y*=yaw;
  return new Quaternion().setFromEuler(e);
}
function aim(oldRotation,oldDirection,newDirection){
  const swing=new Quaternion().setFromUnitVectors(oldDirection.normalize(),newDirection.normalize());
  return swing.multiply(oldRotation);
}
function fitGround(running,put){
  const hip=hips.position.clone();
  hip.x*=running ? .59 : .37;
  const pelvis=stabilize(hips.quaternion,running ? .58 : .30,running ? .74 : .60);
  // Keep both recorded ankle heights and foot pitches. Slightly widen each
  // footprint and lengthen the running stride fore/aft. Find a reachable
  // pelvis height before solving either leg to prevent a lifted stance boot.
  const chains=legs.map(({thigh,shin,foot,side})=>{
    const socket=thigh.position.clone().applyQuaternion(pelvis);
    const a=position(thigh),b=position(shin),c=position(foot);
    const upper=b.clone().sub(a),lower=c.clone().sub(b);
    const end=c.clone();end.x+=side*.018;
    if(running)end.z=hip.z+(end.z-hip.z)*1.105;
    const reach=upper.length()+lower.length()-.00002;
    const dx=end.x-hip.x-socket.x,dz=end.z-hip.z-socket.z;
    hip.y=Math.min(hip.y,end.y+Math.sqrt(Math.max(.001,reach*reach-dx*dx-dz*dz))-socket.y);
    return {thigh,shin,foot,socket,upper,lower,end};
  });
  put(hips,'translation',hip);put(hips,'rotation',pelvis);
  put(spine,'rotation',relative(pelvis,stabilize(rotation(spine),.67,.86)));
  for(const {thigh,shin,foot,socket,upper,lower,end} of chains){
    const start=socket.add(hip),axis=end.clone().sub(start);
    const d=axis.length(),a=upper.length(),b=lower.length();
    axis.divideScalar(d);
    // Use the capture's knee plane so swing and support knees bend forward.
    const oldAxis=upper.clone().add(lower).normalize();
    const pole=upper.clone().addScaledVector(oldAxis,-upper.dot(oldAxis));
    if(pole.lengthSq()<1e-7)pole.set(0,0,-1);
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    const along=(a*a-b*b+d*d)/(2*d);
    const knee=start.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
    const femur=aim(rotation(thigh),upper,knee.clone().sub(start));
    const tibia=aim(rotation(shin),lower,end.clone().sub(knee));
    put(thigh,'rotation',relative(pelvis,femur));
    put(shin,'rotation',relative(femur,tibia));
    put(foot,'rotation',relative(tibia,rotation(foot)));
  }
}
function fitAir(cruise,put){
  for(const {side,thigh,shin,foot} of legs){
    // Local +Z is behind the suit. Positive roll opens the right leg.
    put(thigh,'rotation',new Quaternion().setFromEuler(new Euler(cruise ? -.027 : .028,0,side*(cruise ? .038 : .024),'ZXY')));
    put(shin,'rotation',new Quaternion().setFromEuler(new Euler(cruise ? -.066 : -.135,0,0)));
    put(foot,'rotation',new Quaternion().setFromEuler(new Euler(cruise ? -.14 : -.09,0,0)));
  }
}

const chunks=[file.subarray(jsonEnd+8,jsonEnd+8+doc.buffers[0].byteLength)];
let offset=chunks[0].length;
function accessor(values,type,size){
  const pad=(4-offset%4)%4;
  if(pad){chunks.push(Buffer.alloc(pad));offset+=pad;}
  const data=Buffer.from(new Float32Array(values).buffer);
  const view=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length})-1;
  chunks.push(data);offset+=data.length;
  const acc={bufferView:view,componentType:5126,count:values.length/size,type};
  if(size===1){acc.min=[values[0]];acc.max=[values.at(-1)];}
  return doc.accessors.push(acc)-1;
}
for(const clip of animations){
  const anim=doc.animations.find(a=>a.name===clip.name);
  const air=['ArmorCruise','ArmorHover'].includes(clip.name);
  const frames=air?1:Math.round(48*clip.duration), times=[],tracks=new Map();
  const action=mixer.clipAction(clip);action.play();
  function put(bone,path,value){
    const key=bone.name+'.'+path;
    if(!tracks.has(key))tracks.set(key,{node:doc.nodes.findIndex(n=>n.name===bone.name),path,values:[]});
    const out=tracks.get(key).values, sample=value.toArray();
    if(path==='rotation' && out.length && sample.reduce((sum,n,i)=>sum+n*out[out.length-4+i],0)<0){
      for(let i=0;i<4;i++)sample[i]=-sample[i];
    }
    out.push(...sample);
  }
  for(let i=0;i<=frames;i++){
    const time=clip.duration*i/frames;
    times.push(time);mixer.setTime(i===frames?0:time);scene.updateMatrixWorld(true);
    if(air)fitAir(clip.name==='ArmorCruise',put);else fitGround(clip.name==='ArmorRun',put);
  }
  action.stop();
  const input=accessor(times,'SCALAR',1);
  for(const {node,path,values} of tracks.values()){
    let ch=anim.channels.find(c=>c.target.node===node&&c.target.path===path);
    if(!ch){ch={target:{node,path},sampler:anim.samplers.length};anim.channels.push(ch);}
    const size=path==='rotation'?4:3;
    anim.samplers[ch.sampler]={input,output:accessor(values,'VEC'+size,size)};
  }
}
doc.buffers[0].byteLength=offset;doc.asset.extras={...doc.asset.extras,armorGaitFit:1};
const json=Buffer.from(JSON.stringify(doc)), jsonSize=(json.length+3)&~3, binSize=(offset+3)&~3;
const output=Buffer.alloc(28+jsonSize+binSize);file.copy(output,0,0,12);
output.writeUInt32LE(output.length,8);output.writeUInt32LE(jsonSize,12);output.write('JSON',16);
output.fill(32,20,20+jsonSize);json.copy(output,20);
output.writeUInt32LE(binSize,20+jsonSize);output.write('BIN\0',24+jsonSize);
Buffer.concat(chunks).copy(output,28+jsonSize);
await writeFile(destination,output);
