import * as T from 'three';
import {detailKit} from './pujiang-detail.js';

// Upright step-through city bicycle, in metres. Use one source mesh per
// paint colour, then instance it across all of the parking bays on a block.
const tyre=0x242624,steel=0x949995,rubber=0x373937;
const blue=0x1fabc5;
function frameMesh(paint){
  const k=detailKit(),b=k.solid;
  const line=([x,h,z=0],[X,H,Z=0],r,tone)=>k.tube([x,z],[X,Z],h,H,r,tone,b,5);
  const yy=.319;
  for(const x of [-.522,.522]){
    const rim=(i,r,z=0)=>[x+r*Math.cos(i*Math.PI/9),yy+r*Math.sin(i*Math.PI/9),z];
    for(let i=0;i<18;i++){
      line(rim(i,.298),rim(i+1,.298),.024,tyre);
      if(i%2===0)line([x,yy],rim(i,.293),.004,steel);
      if(i>=1&&i<=7)line(rim(i,.346),rim(i+1,.346),.023,paint);
    }
    line([x,yy,-.077],[x,yy,.077],.046,steel);
  }
  const rail=(a,b,r=.025,tone=paint)=>line(a,b,r,tone);
  for(const side of [-1,1]){
    rail([-.522,yy,.068*side],[-.061,.297],.017);
    rail([-.522,yy,.068*side],[-.186,.664],.017);
    rail([.522,yy,.065*side],[.397,.727],.019);
    rail([-.065,.297,.083*side],[-.065+side*.125,.263,.096*side],.014,steel);
    rail([-.065+side*.125,.263,.096*side],[-.065+side*.125,.263,.214*side],.029,tyre);
  }
  rail([-.063,.263],[-.207,.743],.039);
  rail([-.208,.74],[-.247,.892],.026,steel);
  rail([-.08,.335],[.038,.382],.042);
  rail([.035,.377],[.409,.705],.042);
  rail([.432,.582],[.364,.923],.034);
  rail([.363,.87],[.346,1.069],.022,steel);
  rail([.351,1.067,-.313],[.351,1.067,.313],.022,steel);
  for(const v of [-1,1])rail([.35,1.063,v*.213],[.301,1.05,v*.352],.024,rubber);
  k.block([[-.356,-.087],[-.356,.087],[-.136,.041],[-.136,-.041]],.869,.057,rubber);
  k.block([[-.576,-.088],[-.576,.088],[-.25,.088],[-.25,-.088]],.678,.061,paint);
  // Open wire basket and front reflector.
  const box=[.487,.769,.84,.493],uv=[-.158,-.158,.158,.158];
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    const corner=(n,y)=>[.635+(box[n]-.635)*(y>.85?1:.87),y,uv[n]*(y>.85?1:.83)];
    for(const h of [.762,.854,.971])rail(corner(i,h),corner(j,h),.01,rubber);
    rail(corner(i,.762),corner(i,.971),.012,rubber);
  }
  rail([.808,.91,-.05],[.808,.91,.05],.021,0xffdda6);
  return b;
}

export function sharedBicycles(model,rows){
  return parkedCycles(model,rows,frameMesh,[blue,0xf6b83a,0x6cadd0],'共享单车 · 低跨车架与前篮');
}

export function parkedCycles(model,rows,build,colors,name){
  const group=new T.Group(),mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  group.name=name+' · 街边停放点';
  for(const [index,tone]of colors.entries()){
    const samples=rows.filter(r=>r[4]===index);
    if(!samples.length)continue;
    const geo=build(tone).mesh(mat).geometry;
    const mesh=new T.InstancedMesh(geo,mat,samples.length),pose=new T.Object3D();
    mesh.name=name;
    for(const [i,[x,z,heading,y]]of samples.entries()){
      pose.position.set(x,y,z);
      pose.rotation.set(.084,-heading,0,'YXZ');
      pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
    }
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  model.group.add(group);
  const release=model.release,change=model.setNight;
  model.release=()=>{
    group.removeFromParent();
    for(const mesh of group.children){mesh.geometry.dispose();mesh.dispose();}
    mat.dispose();release();
  };
  model.setNight=value=>{
    change(value);mat.emissive.setHex(value?0x181512:0);
  };
  return group;
}
