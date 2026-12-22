import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { MeshStandardMaterial, Vector3 } from 'three';
import { createDriverAvatar } from '../src/driver-avatar.js';
import { APPEARANCE_OPTIONS, applyDriverPreset, fitBuild, selectedBuild, normalizeAppearance, restoreDriverAppearance } from '../src/driver-appearance.js';
import { maleDesigns } from '../src/driver-male-studio.js';
import { createPeriodDriver } from '../src/shanghai1936/period-driver.js';
import { pedalSupport } from '../src/driver-passage.js';
import {preloadDriverHair} from '../src/driver-hair.js';
import { preloadFootwear } from '../src/driver-shoes.js';
import { createDriverSkin, skinColor } from '../src/driver-skin.js';
import { portraitSkinReferences } from '../src/driver-head-landmarks.js';

// Parse the shipped skin, skeleton and gait capture in Three. Image decoding
// is irrelevant to the metric tests; the unmodified GLB atlas UVs are retained.
const previous=new Map();
before(()=>{
  const originalRequest=globalThis.Request, originalFetch=globalThis.fetch;
  const props={ self:globalThis, createImageBitmap:async()=>({width:1,height:1,close(){}}),
    ProgressEvent:class {constructor(type,data){Object.assign(this,{type},data);}},
    Request:class extends originalRequest {
      constructor(input,init){super(typeof input==='string'?new URL(input,'https://driver.test/'):input,init);}
    },
    fetch:async input=>{
      const url=new URL(typeof input==='string'?input:input.url,'https://driver.test/');
      return url.hostname==='driver.test'? new Response(await readFile(new URL('../dist'+url.pathname,import.meta.url))) : originalFetch(input);
    },
  };
  for(const [key,value] of Object.entries(props)){previous.set(key,globalThis[key]);globalThis[key]=value;}
});
after(()=>{for(const [key,value] of previous) {if(value===undefined)delete globalThis[key];else globalThis[key]=value;}});

test('the period fitting room, street and wheel share the sculpted face and independent wardrobe',async()=>{
  for(const gender of ['male','female'])for(const outfit of ['sport','street']){
    const initial={gender,outfit};
    const visitor=await createPeriodDriver(initial);
    const walker=visitor.root.children[0];
    const portrait=visitor.root.getObjectByName('车手面容');
    assert.ok(portrait,gender+' '+outfit);
    const face=portrait.children[0],g=face.geometry;
    const points=g.attributes.position,neutral=points.array.slice();
    assert.ok(g.index.count>900);
    for(const i of g.index.array)assert.equal(g.attributes._garment.getX(i),0);
    for(const key of ['temples','cheekRise','jawAngle','chinSide','browInner','eyeCorner','eyeBalance','nasion','tipWidth','lipBow','smileBalance']){
      assert.equal(visitor.setAppearance({...initial,[key]:.72}),true);
      assert.equal(visitor.root.children[0],walker,'keep the clothes when only the face changes');
      assert.ok(g.index.array.some(i=>[0,1,2].some(j=>Math.abs(points.getComponent(i,j)-neutral[3*i+j])>.00012)),key);
      assert.ok(points.array.every(Number.isFinite));
    }
    const styles=gender==='female'?['cheongsam','blouse','cheongsam']:['suit','changshan','suit'];
    for(const [i,[periodOutfit]] of APPEARANCE_OPTIONS.periodOutfit.entries()){
      visitor.setAppearance({...initial,periodOutfit,legLength:.65,shoulders:.4,abdomen:.35,armLength:-.44});
      assert.equal(visitor.root.children[0].userData.style,styles[i]);
      assert.equal(visitor.root.getObjectByName('车手面容'),portrait);
      const seated=visitor.seated();
      assert.equal(seated.getObjectByName('车手面容').children[0].geometry,g);
      assert.equal(seated.children.filter(n=>n.name==='arm').length,2);
      assert.ok(!seated.getObjectByName('leg'));
      seated.getObjectByName('body').geometry.dispose();
    }
    visitor.setAppearance(initial);
    assert.deepEqual(points.array,neutral);
    visitor.dispose();
  }
});

function dimensions(actor) {
  actor.root.updateMatrixWorld(true);
  const mesh=actor.root.getObjectByProperty('isSkinnedMesh',true);
  const joint=name=>mesh.skeleton.getBoneByName(name).getWorldPosition(new Vector3());
  const thigh=joint('LeftUpperLeg'), knee=joint('LeftLowerLeg'), foot=joint('LeftFoot');
  const shoulder=joint('LeftUpperArm'),elbow=joint('LeftLowerArm'),wrist=joint('LeftHand');
  const bands=[
    {name:'UpperLeg',y:(thigh.y+knee.y)/2}, {name:'UpperArm',y:(shoulder.y+elbow.y)/2},
    {name:'LowerArm',y:(elbow.y+wrist.y)/2},
  ].map(item=>({...item,left:[Infinity,-Infinity],right:[Infinity,-Infinity]}));
  const p=new Vector3(), geometry=mesh.geometry, slots=geometry.attributes.skinIndex;
  let minY=Infinity,maxY=-Infinity;
  for(let i=0;i<slots.count;i++) {
    mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld);
    minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);
    const name=mesh.skeleton.bones[slots.getX(i)].name;
    for(const band of bands)if(name.endsWith(band.name) && Math.abs(p.y-band.y)<.022) {
      const interval=name.startsWith('Left')?band.left:band.right;
      interval[0]=Math.min(interval[0],p.x);interval[1]=Math.max(interval[1],p.x);
    }
  }
  return {minY,maxY,foot,knee,hip:thigh,leg:thigh.distanceTo(knee)+knee.distanceTo(foot),
    arm:shoulder.distanceTo(elbow)+elbow.distanceTo(wrist),handOut:Math.abs(wrist.x-shoulder.x),gap:bands[0].right[0]-bands[0].left[1],
    widths:bands.map(b=>b.left[1]-b.left[0])};
}

test('all four scan rigs move the knee plane, stance, real limb lengths and girths independently',async()=>{
  for(const [gender,outfit] of [['male','sport'],['male','street'],['female','sport'],['female','tee']]){
    const look={gender,outfit}, actor=await createDriverAvatar(look);
    try {
      const read=shape=>{assert.ok(actor.setAppearance({...look,...shape}));actor.pose();return dimensions(actor);};
      const relaxed=read({}),expanded=read({hips:1,thigh:1,forearm:1,upperArm:1,legGap:.3});
      assert.ok(expanded.handOut-relaxed.handOut>.035,gender+'/'+outfit+' free forearms must clear wider hips');
      const narrow=read({legGap:-1}),wide=read({legGap:1});
      assert.ok(wide.gap-narrow.gap>.021);
      assert.ok(narrow.foot.x-wide.foot.x>.047);
      const inward=read({legShape:-1}),outward=read({legShape:1});
      assert.ok(inward.knee.x-outward.knee.x>.035,gender+'/'+outfit+' knee bend');
      assert.ok(inward.foot.distanceTo(outward.foot)<.002);
      const short=read({legLength:-1,armLength:-1}),tall=read({legLength:1,armLength:1});
      assert.ok(tall.leg-short.leg>.125 && tall.arm-short.arm>.06);
      for (const pose of [short,tall]) {
        assert.ok(Math.abs(pose.maxY-1.8)<.008);
        assert.ok(Math.abs(pose.minY)<.006);
      }
      const slender=read({thigh:-1,upperArm:-1,forearm:-1}),strong=read({thigh:1,upperArm:1,forearm:1});
      for(const [i,width] of strong.widths.entries())assert.ok(width-slender.widths[i]>.021);
      assert.ok(read({legGap:-1,thigh:1,legShape:-1,hips:-1}).gap>-.010);
      read({legLength:1,armLength:1,legGap:1});
      actor.pose({seat:1,hipAboveOrigin:.40,wheel:[0,.71,-.34],headroom:1.19,floorHeight:.12});
      const seated=dimensions(actor);
      assert.ok(seated.minY>=.117 && seated.maxY<1.20);
      const initial=read({}), untouched=await createDriverAvatar(look);
      try {
        read({legShape:1,legLength:1,legGap:-1,armLength:-1});
        const independent=dimensions(untouched);
        assert.ok(Math.abs(independent.leg-initial.leg)<1e-9 && Math.abs(independent.maxY-initial.maxY)<1e-8);
        assert.ok(read({}).knee.distanceTo(initial.knee)<1e-10);
      } finally {untouched.dispose();}
    } finally {actor.dispose();}
  }
});

test('skin tone keeps the source material and other drivers independent, and shares a reference with exposed panels',()=>{
  const scan='cropped-trousers', material=new MeshStandardMaterial();
  const one=createDriverSkin(scan),two=createDriverSkin(scan);
  const uniforms=(m)=>{const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>\n#include <alphamap_fragment>'};m.onBeforeCompile(shader);return shader.uniforms;};
  try {
    assert.equal(one.apply(material,'original'),material);
    const first=one.apply(material,'bronze'),second=two.apply(material,'ivory');
    assert.notEqual(first,second);
    const a=uniforms(first),b=uniforms(second);
    assert.deepEqual(a.driverSkinTarget.value.toArray(),skinColor(scan,'bronze').toArray());
    one.apply(material,'deep','karina');
    assert.deepEqual(a.driverSkinTarget.value.toArray(),skinColor(scan,'deep').toArray());
    assert.deepEqual(b.driverSkinTarget.value.toArray(),skinColor(scan,'ivory').toArray());
    assert.deepEqual(portraitSkinReferences(scan,'karina'),{scan:0xb4705a,photo:0xb69088});
    assert.equal(a.driverSkinBase.value.getHex(),0xad695e);
  } finally{one.dispose();two.dispose();material.dispose();}
});

// Measure the visible replacement shoe, including both its custom sole and
// ankle collar. The cropped-off scan triangles still exist in its vertex buffer.
function attachedSole(actor,side) {
  const group=actor.root.getObjectByName('车手鞋 · '+side+'Foot');
  assert.ok(group,'the replacement must be parented to its animated foot');
  const point=new Vector3();
  let lowest=Infinity;
  group.traverse(piece=>{
    if (!piece.isMesh) return;
    const vertices=piece.geometry.attributes.position;
    for (let i=0;i<vertices.count;i++) {
      point.fromBufferAttribute(vertices,i).applyMatrix4(piece.matrixWorld);
      lowest=Math.min(lowest,point.y);
    }
  });
  return lowest;
}

test('replacement shoes stay on the asphalt and pitched pedals at combined extreme body settings',async()=>{
  await preloadFootwear('runner');
  const floor=.12;
  const shape={legLength:1,legGap:-1,hips:-1,thigh:1,legShape:-1,armLength:-1};
  const sides=['Left','Right'];
  const expected=sides.map((_,i)=>pedalSupport(new Vector3(),i,floor).y);
  for(const [gender,outfit] of [['male','sport'],['male','street'],['female','sport'],['female','tee']]) {
    const actor=await createDriverAvatar({gender,outfit});
    try {
      for (const [shoes] of APPEARANCE_OPTIONS.shoes.filter(([id])=>id!=='original')) {
        assert.ok(actor.setAppearance({gender,outfit,shoes,...shape}));
        actor.pose();
        actor.root.updateMatrixWorld(true);
        const label=[gender,outfit,shoes].join('/');
        for (const side of sides) assert.ok(Math.abs(attachedSole(actor,side))<.001,label+' on ground');
        actor.pose({seat:1,hipAboveOrigin:.40,wheel:[0,.71,-.34],headroom:1.19,floorHeight:floor});
        actor.root.updateMatrixWorld(true);
        for (const [i,side] of sides.entries()) {
          assert.ok(Math.abs(attachedSole(actor,side)-expected[i])<.001,label+' on pedal');
        }
      }
    } finally {actor.dispose();}
  }
});

test('heels raise the eyes and pelvis by their effective lift, with no accumulated height on removal',async()=>{
  for(const [gender,outfit] of [['male','sport'],['male','street'],['female','sport'],['female','mini']]){
    const look={gender,outfit,legLength:.4,legGap:.2};
    const actor=await createDriverAvatar(look);
    try{
      const height=shoes=>{
        actor.setAppearance({...look,shoes});
        // The editor does not tick a simulation after every change.
        actor.root.updateMatrixWorld(true);
        const head=actor.root.getObjectByName('Head').getWorldPosition(new Vector3());
        const eye=actor.getEyePoint(new Vector3());
        for(const side of ['Left','Right'])assert.ok(Math.abs(attachedSole(actor,side))<.001);
        return [head.y,eye.y,actor.standingHip,actor.root.userData.height];
      };
      const flat=height('loafer'),raised=height('highHeel');
      for(let i=0;i<flat.length;i++)assert.ok(Math.abs(raised[i]-flat[i]-.066)<.001);
      assert.deepEqual(height('loafer'),flat);
      assert.deepEqual(height('highHeel'),raised);
      const p=new Vector3();
      for(let step=0;step<10;step++){
        actor.pose({speed:1.7,time:step*.08,stride:step*.136});
        actor.root.updateMatrixWorld(true);
        for(const side of ['Left','Right']){
          const y=attachedSole(actor,side);
          assert.ok(y>-.004 && y<.35,gender+' '+outfit+' '+side+' '+y);
          assert.ok(actor.getFootPoint(side.toLowerCase(),p).y>y+.015);
        }
      }
    }finally{actor.dispose();}
  }
});

test('five independent male studio looks persist across scans and allow a separate body change',async()=>{
  assert.equal(maleDesigns.length,5);
  for(const outfit of ['street','leather']){
    const base={gender:'male',outfit,shoes:'loafer'};
    const actor=await createDriverAvatar(base);
    try{
      const unique=new Set();
      for(const [id] of maleDesigns){
        const look=fitBuild(base,id,true),saved=normalizeAppearance(JSON.parse(JSON.stringify(look)));
        assert.deepEqual(saved,look);
        assert.equal(look.faceProfile,id);
        assert.equal(selectedBuild(look),id);
        assert.equal(look.shoes,base.shoes);
        assert.equal(look.gender,'male');
        assert.ok(actor.setAppearance(look));
        const p=actor.root.getObjectByProperty('isSkinnedMesh',true).geometry.attributes.position;
        assert.ok(p.array.every(Number.isFinite));
        let rear=1;
        for(let i=0;i<p.count;i++)if(p.getY(i)>1.61)rear=Math.min(rear,p.getZ(i));
        unique.add(rear.toFixed(4));
        const custom=fitBuild({...look,earAngle:.22},'neutral');
        assert.equal(custom.faceProfile,id);assert.equal(custom.earAngle,.22);
        assert.equal(custom.profileDepth,look.profileDepth);
        assert.equal(custom.shoulders,0);
      }
      assert.ok(unique.size>=4);
    }finally{actor.dispose();}
  }
});

test('head and nape controls deform the actual head on both male rigs and do not touch the feet',async()=>{
  for(const outfit of ['sport','street']){
    const look={gender:'male',outfit},actor=await createDriverAvatar(look);
    try{
      const mesh=actor.root.getObjectByProperty('isSkinnedMesh',true);
      const p=mesh.geometry.attributes.position,rest=p.array.slice();
      for(const key of ['profileDepth','earAngle','mandible','napeWidth','crownSweep','templeVolume']){
        actor.setAppearance({...look,[key]:1});
        let max=0;
        for(let i=0;i<p.array.length;i++){
          const change=Math.abs(p.array[i]-rest[i]);
          if(rest[3*Math.floor(i/3)+1]<1.44)assert.equal(change,0);
          max=Math.max(max,change);
        }
        assert.ok(max>.001,key);
      }
      actor.setAppearance(look);
      assert.deepEqual(p.array,rest);
    }finally{actor.dispose();}
  }
});

test('changing stature remeasures the skeleton while the road and pedal targets stay in metres',async()=>{
  const a=await createDriverAvatar({gender:'male',outfit:'leather'});
  try{
    for(const stature of [-1,1,0]){
      for(const shoes of ['loafer','highHeel']){
        a.setAppearance({gender:'male',outfit:'leather',stature,shoes});
        a.pose();a.root.updateMatrixWorld(true);
        const expected=1.8+stature*.12+(shoes==='highHeel'?.066:0);
        const m=a.root.getObjectByProperty('isSkinnedMesh',true),p=new Vector3();
        let top=0;
        for(const i of m.geometry.index.array)top=Math.max(top,m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld).y);
        assert.ok(Math.abs(top-expected)<.002);
        assert.ok(Math.abs(a.root.userData.height-expected)<.0001);
        for(const side of ['Left','Right'])assert.ok(Math.abs(attachedSole(a,side))<.001);
        const options={seat:1,hipAboveOrigin:.40,wheel:[0,.71,-.34],headroom:1.19,floorHeight:.12};
        a.pose(options);a.root.updateMatrixWorld(true);
        for(const [i,side] of ['Left','Right'].entries()){
          const target=pedalSupport(new Vector3(),i,options.floorHeight);
          assert.ok(Math.abs(attachedSole(a,side)-target.y)<.001);
          const hand=a.getGripPoint(side.toLowerCase(),new Vector3());
          const rim=new Vector3((i===0?-1:1)*.163*Math.sin(1.23),.71+.155*Math.cos(1.23),-.34-.045*Math.cos(1.23));
          assert.ok(hand.distanceTo(rim)<.01,hand.toArray().join(','));
        }
      }
    }
  }finally{a.dispose();}
});

test('adult female scans have a distinct neutral silhouette without shifting hands, head or feet in bind space',async()=>{
  for (const gender of ['female','male']) for (const outfit of ['street','sport']) {
    const value={gender,outfit},actor=await createDriverAvatar(value);
    try {
      const mesh=actor.root.getObjectByProperty('isSkinnedMesh',true),g=mesh.geometry;
      const rest=g.attributes._driverRest,now=g.attributes.position;
      if(gender==='male'){assert.deepEqual(now.array,rest.array);continue;}
      const joints=mesh.skeleton.bones.map((b,i)=>new Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert()));
      const bone=n=>joints[mesh.skeleton.bones.findIndex(b=>b.name===n)];
      const hip=bone('Hips').y,rise=bone('Neck').y-hip;
      function section(p,height) {
        let left=Infinity,right=-Infinity,front=-Infinity,back=Infinity;
        for(let i=0;i<p.count;i++) {
          const name=mesh.skeleton.bones[g.attributes.skinIndex.getX(i)].name;
          if(/Arm|Hand|Head/.test(name) || Math.abs(p.getY(i)-height)>.012)continue;
          const x=p.getX(i),z=p.getZ(i);
          left=Math.min(left,x);right=Math.max(right,x);front=Math.max(front,z);back=Math.min(back,z);
        }
        return {width:right-left,front,back};
      }
      const gain=(fraction,key)=>section(now,hip+rise*fraction)[key]-section(rest,hip+rise*fraction)[key];
      assert.ok(gain(.64,'width')>.016 && gain(.64,'front')>.032);
      assert.ok(gain(.36,'width')<-.018);
      assert.ok(gain(-.10,'width')>.03 && gain(-.10,'back')<-.022);
      assert.ok(gain(-.33,'back')<-.009,'glute projection should round into the proximal thigh');
      let fixed=0;
      for(let i=0;i<rest.count;i++) {
        const name=mesh.skeleton.bones[g.attributes.skinIndex.getX(i)].name;
        if (!/Head|Hand|Foot|LowerLeg/.test(name) || g.attributes.skinWeight.getX(i)<.99999)continue;
        for(let j=0;j<3;j++)assert.equal(now.getComponent(i,j),rest.getComponent(i,j));
        fixed++;
      }
      assert.ok(fixed>100);
      const initial=now.array.slice();
      actor.setAppearance({...value,waist:-.7,hipDepth:.45,hips:.25,chestDepth:.4});
      assert.ok(gain(.64,'front')>.040);
      actor.setAppearance(value);assert.deepEqual(now.array,initial);
    }finally{actor.dispose();}
  }
});

function handToHipGap(actor) {
  actor.pose();actor.root.updateMatrixWorld(true);
  const mesh=actor.root.getObjectByProperty('isSkinnedMesh',true);
  const hip=mesh.skeleton.getBoneByName('Hips').getWorldPosition(new Vector3());
  const hands=[],shell=[];
  actor.root.traverse(piece=>{
    if(!piece.isSkinnedMesh || !piece.visible)return;
    const geometry=piece.geometry, indices=geometry.index.array;
    const {skinIndex,skinWeight}=geometry.attributes, points=[],torso=[];
    for(const i of new Set(indices)) {
      const p=piece.getVertexPosition(i,new Vector3()).applyMatrix4(piece.matrixWorld);
      let arm=0,wrist=0;
      for(let k=0;k<4;k++) {
        const name=piece.skeleton.bones[skinIndex.getComponent(i,k)].name, w=skinWeight.getComponent(i,k);
        if(/Arm|Hand/.test(name))arm+=w;
        if(/LowerArm|Hand/.test(name))wrist+=w;
      }
      if(wrist>.72 && p.y>hip.y-.32 && p.y<hip.y+.14)hands.push(p);
      points[i]=p;torso[i]=arm<.3;
    }
    for(let j=0;j<indices.length;j+=3) {
      const a=indices[j],b=indices[j+1],c=indices[j+2];
      if(torso[a] && torso[b] && torso[c])shell.push([points[a],points[b],points[c]]);
    }
  });
  // Intersect a horizontal ray at each hand vertex's actual depth and
  // elevation, so a finger reaching forward doesn't count against the hip.
  let gap=Infinity;
  for(const p of hands)for(const [a,b,c] of shell){
    if(p.y<Math.min(a.y,b.y,c.y)||p.y>Math.max(a.y,b.y,c.y)||
       p.z<Math.min(a.z,b.z,c.z)||p.z>Math.max(a.z,b.z,c.z))continue;
    const dy=b.y-a.y,dz=b.z-a.z,ey=c.y-a.y,ez=c.z-a.z,det=dy*ez-dz*ey;
    if(Math.abs(det)<1e-10)continue;
    const y=p.y-a.y,z=p.z-a.z,u=(y*ez-z*ey)/det,v=(dy*z-dz*y)/det;
    if(u<0 || v<0 || u+v>1)continue;
    const shellX=a.x+u*(b.x-a.x)+v*(c.x-a.x);
    gap=Math.min(gap,Math.sign(p.x-hip.x)*(p.x-shellX));
  }
  return gap;
}
test('standing wrists and fingers clear the actual female hip and skirt on both sides',async()=>{
  const actor=await createDriverAvatar({gender:'female',outfit:'yoga'});
  try{
    for(const outfit of ['yoga','mini'])for(const shape of [{},{hips:1},{hips:1,thigh:1,forearm:1,upperArm:1}]){
      actor.setAppearance({gender:'female',outfit,...shape});
      const gap=handToHipGap(actor);
      assert.ok(gap>.002 && gap<.12,'lateral clearance '+outfit+' '+JSON.stringify(shape)+': '+gap);
    }
  }finally{actor.dispose();}
});

test('each preset keeps identical proportions in flats, original shoes and heels',async()=>{
  await Promise.all([preloadFootwear('runner'),preloadDriverHair()]);
  const landmarks=['Head','Neck','Chest','Hips','LeftUpperLeg','LeftLowerLeg','LeftFoot','RightUpperLeg','RightLowerLeg','RightFoot'];
  for(const [id] of APPEARANCE_OPTIONS.faceProfile){
    const preset=applyDriverPreset({outfit:'mini',skirtTop:'redLeather',hosiery:'black'},id);
    const actor=await createDriverAvatar(preset);
    try{
      function sample(shoes){
        actor.setAppearance({...preset,shoes});
        actor.root.updateMatrixWorld(true);
        const points=landmarks.map(name=>actor.root.getObjectByName(name).getWorldPosition(new Vector3()));
        const skirt=actor.root.getObjectByName('百褶裙与腰带');
        const p=skirt.geometry.attributes.position;
        for(let i=0;i<p.count;i+=71)points.push(skirt.getVertexPosition(i,new Vector3()).applyMatrix4(skirt.matrixWorld));
        return points;
      }
      const flat=sample('loafer');
      for(const shoes of ['highHeel','runner','original','highHeel','loafer']){
        const elevated=sample(shoes);
        const offset=shoes==='highHeel'?.066:shoes==='original'&&preset.gender==='female'?.018:0;
        elevated.forEach((p,i)=>assert.ok(p.clone().setY(p.y-offset).distanceTo(flat[i])<.0001,
          id+' '+shoes+' '+(landmarks[i]??'skirt')+' moved relative to the body'));
        if(shoes!=='original')for(const side of ['Left','Right'])assert.ok(Math.abs(attachedSole(actor,side))<.001);
      }
      // The six builds share a camera and a ground plane. Sample both
      // knees in the standing pose, relative to the original unlifted rig.
      const ratios={scan:[.510,.272],sehun:[.522,.280],wonyoung:[.552,.283],
        irene:[.532,.274],yifei:[.539,.278],karina:[.545,.281]};
      const rest=sample('original'),height=actor.root.userData.height;
      for(const [joint,ratio] of [[3,ratios[id][0]],[5,ratios[id][1]],[8,ratios[id][1]]])
        assert.ok(Math.abs(rest[joint].y/height-ratio)<.004,id+' '+landmarks[joint]);
      if(id==='wonyoung'){
        const base=sample('original');
        assert.ok(base[3].y>.945&&base[3].y<.965);
        assert.ok(base[5].y>.483&&base[5].y<.497);
        actor.setAppearance({...preset,kneeHeight:.5});actor.root.updateMatrixWorld(true);
        const at=i=>actor.root.getObjectByName(landmarks[i]).getWorldPosition(new Vector3());
        assert.ok(at(5).y>base[5].y+.025);
        assert.ok(at(3).distanceTo(base[3])<.0001&&at(6).distanceTo(base[6])<.0001);
      }
    }finally{actor.dispose();}
  }
});

test('Blender head coordinates arrive on the skinned GLB and remain independent of wardrobe and face sliders',async()=>{
  const data=JSON.parse(await readFile(new URL('../src/driver-blender-heads.json',import.meta.url),'utf8'));
  const indices=Buffer.from(data.indices,'base64');
  const actor=await createDriverAvatar({gender:'female',outfit:'tee'});
  try{
    const mesh=actor.root.getObjectByProperty('isSkinnedMesh',true);
    const base=mesh.geometry.attributes.position.array.slice();
    assert.equal(base.length,3*data.count);
    const seen=[];
    for(const faceProfile of ['wonyoung','karina','irene','yifei']){
      const look={gender:'female',faceProfile,outfit:'tee'};
      const vec=Buffer.from(data.heads[faceProfile],'base64');
      assert.equal(vec.length,indices.length*3);
      actor.setAppearance(look);
      const pos=mesh.geometry.attributes.position.array;
      let changed=0;
      for(let i=0;i<indices.length/2;i++){
        const k=3*indices.readUInt16LE(i*2);
        assert.ok(base[k+1]>1.46);
        for(let a=0;a<3;a++){
          const d=vec.readInt16LE((i*3+a)*2)/data.scale;
          assert.ok(Math.abs(pos[k+a]-base[k+a]-d)<1e-6,faceProfile+' vertex '+k);
          if(Math.abs(d)>.001)changed++;
        }
      }
      assert.ok(changed>1000);
      for(const prior of seen)assert.ok(prior.some((n,i)=>Math.abs(n-pos[i])>.002));
      const snapshot=pos.slice();seen.push(snapshot);
      actor.setAppearance({...look,eyeOpen:.6,chinDepth:-.4});
      assert.ok(pos.some((n,i)=>Math.abs(n-snapshot[i])>.001));
      actor.setAppearance({...look,outfit:'redLeather'});
      assert.deepEqual(pos,snapshot);
    }
  } finally{actor.dispose();}
});

test('hairstyles follow the head, keep the body fixed and hide cleanly inside the cockpit and helmet',async()=>{
  await preloadDriverHair();
  const initial=applyDriverPreset({outfit:'sport'},'wonyoung');
  const actor=await createDriverAvatar(initial);
  try{
    const body=actor.root.getObjectByProperty('isSkinnedMesh',true);
    const carrier=actor.root.getObjectByName('驾驶员衣片').children[0].geometry.attributes.position;
    const saved=carrier.array.slice(),hairMeshes=()=>body.parent.children.filter(n=>n.userData.style&&n.visible);
    for(const hair of ['straight','bangs','bob','long','scan','straight']){
      const look={...initial,hair};
      actor.setAppearance(look);
      assert.equal(hairMeshes().length,hair==='scan'?0:1);
      assert.deepEqual(carrier.array,saved);
      if(hair==='scan')continue;
      const mesh=hairMeshes()[0];
      assert.equal(mesh.skeleton,body.skeleton);
      assert.equal(mesh.userData.style,hair);
      const {position,skinWeight}=mesh.geometry.attributes;
      assert.ok(position.array.every(Number.isFinite));
      mesh.geometry.computeBoundingBox();
      if(hair==='bob')assert.ok(mesh.geometry.boundingBox.min.y>1.424);
      if(hair==='straight')assert.ok(mesh.geometry.boundingBox.min.y<1.15);
      for(let i=0;i<position.count;i+=13){
        let sum=0;
        for(let a=0;a<4;a++)sum+=skinWeight.getComponent(i,a);
        assert.ok(Math.abs(sum-1)<1e-5);
      }
      actor.setAppearance({...look,helmet:'carbon'});
      assert.equal(hairMeshes().length,0);
      actor.setAppearance(look);actor.setCockpit(true);
      assert.equal(hairMeshes().length,0);
      actor.setCockpit(false);
      assert.equal(hairMeshes().length,1);
      assert.equal(applyDriverPreset(look,'irene',true).hair,hair);
    }
  }finally{actor.dispose();}
});

test('only unedited, complete old builds receive the recalibrated proportions on load',()=>{
  const preset=applyDriverPreset({outfit:'mini',shoes:'highHeel'},'wonyoung');
  const old={...preset,hair:'long',legLength:.32,kneeHeight:-.4,armLength:.16,chinWidth:.18};
  for(const key of ['abdomenTone','thighTone','gluteTone'])delete old[key];
  const restored=restoreDriverAppearance(old);
  assert.deepEqual(restored,{...preset,hair:'long',chinWidth:.18});
  assert.deepEqual(restoreDriverAppearance(restored),restored);
  for(const change of [{waist:0},{kneeHeight:0},{stature:0},{thighTone:0}]){
    const custom={...old,...change};
    assert.deepEqual(restoreDriverAppearance(custom),normalizeAppearance(custom));
  }
  assert.deepEqual(restoreDriverAppearance(null),normalizeAppearance({}));
});

test('each muscle control reshapes just its own surface without retargeting the feet or skeleton',async()=>{
  for(const gender of ['female','male']){
    const base={gender,outfit:'leather'}, actor=await createDriverAvatar(base);
    try{
      const mesh=actor.root.getObjectByName('驾驶员衣片').children[0];
      const {position:p,_fitRest:rest}=mesh.geometry.attributes;
      const neutral=p.array.slice(),bones=()=>mesh.skeleton.boneInverses.flatMap(b=>b.elements);
      const reference=bones();
      for(const [key,lo,hi] of [['thighTone',.44,.975],['gluteTone',.63,1.145],['abdomenTone',.91,1.24]]){
        actor.setAppearance({...base,[key]:1});
        assert.deepEqual(bones(),reference);
        let changed=0,peak=0;
        for(let i=0;i<p.count;i++){
          const diff=Math.hypot(...[0,1,2].map(j=>p.array[3*i+j]-neutral[3*i+j]));
          if(diff<.0005)continue;
          assert.ok(rest.getY(i)>lo&&rest.getY(i)<hi,gender+' '+key+' near '+rest.getY(i));
          peak=Math.max(peak,diff);changed++;
        }
        assert.ok(changed>70&&peak>.005&&peak<.016,key);
        actor.setAppearance(base);
        assert.deepEqual(p.array,neutral);
      }
    }finally{actor.dispose();}
  }
});
