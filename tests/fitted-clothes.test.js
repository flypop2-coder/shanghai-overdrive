import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Vector3 } from 'three';
import { createDriverAvatar } from '../src/driver-avatar.js';
import { APPEARANCE_OPTIONS, applyDriverPreset, applyReferenceBuild, appearanceScan, driverHeight, fitBuild, normalizeAppearance, selectedBuild } from '../src/driver-appearance.js';
import { skinColor } from '../src/driver-skin.js';

// Exercise the production, skinned GLBs and the public wardrobe entry point in
// Node. Embedded photos don't need to be decoded for a geometric regression.
async function loadDriver(gender) {
  const keys=['self','createImageBitmap','ProgressEvent','Request','fetch'];
  const before=keys.map(key=>globalThis[key]);
  const origin='https://fitted-clothing.test/';
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
  globalThis.ProgressEvent=class {constructor(type,options){Object.assign(this,{type},options);}};
  globalThis.Request=class extends Request {
    constructor(input,options){super(typeof input==='string'?new URL(input,origin):input,options);}
  };
  globalThis.fetch=async input=>{
    const url=new URL(typeof input==='string'?input:input.url,origin);
    return url.origin===new URL(origin).origin
      ? new Response(await readFile(new URL('../dist'+url.pathname,import.meta.url))) : before[4](input);
  };
  try {return await createDriverAvatar({gender,outfit:'leather'});}
  finally {
    keys.forEach((key,index)=>{
      if(before[index]===undefined)delete globalThis[key];else globalThis[key]=before[index];
    });
  }
}

const outfits=['leather','yoga','crop','stockings'];

test('an original driver saves a complete editable build, and a build alone keeps the selected face',()=>{
  const before=normalizeAppearance({gender:'male',outfit:'mini',shoes:'loafer',skinTone:'honey'});
  const a=fitBuild(before,'long',true),b=fitBuild(before,'athletic',true);
  assert.notEqual(a.faceProfile,b.faceProfile);
  assert.notEqual(a.chinWidth,b.chinWidth);
  assert.ok(a.legLength>b.legLength && a.shoulders<b.shoulders);
  for(const v of [a,b]){
    const saved=normalizeAppearance(JSON.parse(JSON.stringify(v)));
    assert.deepEqual(saved,v);
    assert.equal(saved.gender,'female');
    const next=fitBuild({...saved,chinWidth:.61,occiput:.45},'neutral');
    assert.equal(next.faceProfile,saved.faceProfile);
    assert.equal(next.chinWidth,.61);assert.equal(next.occiput,.45);
    for(const key of ['outfit','skinTone','shoes'])assert.equal(next[key],before[key]);
    assert.equal(selectedBuild(next),'neutral');
    assert.equal(selectedBuild({...next,achilles:-.7}),undefined);
  }
});

// Use a correspondence in the uncut body surface. Different seam and
// cuff positions have different indices, but share the same skin points.
function legPoints(geometry){
  const {position,_fitRest:r}=geometry.attributes,points=new Map();
  for(const i of new Set(geometry.index.array)){
    if(r.getY(i)<.202||r.getY(i)>.695)continue;
    points.set([r.getX(i),r.getY(i),r.getZ(i)].join(','),new Vector3().fromBufferAttribute(position,i));
  }
  return points;
}

test('trousers, leather and skirt legs differ only by cloth allowance at matched points',async()=>{
  const actor=await loadDriver('female'),group=actor.root.getObjectByName('驾驶员衣片');
  try{
    for(const id of ['neutral','long','athletic']){
      const look=fitBuild({gender:'female',outfit:'mini'},id);
      actor.setAppearance(look);
      const bare=legPoints(group.children[0].geometry);
      for(const [outfit,ease] of [['street',.019],['leather',.00321],['jk',.00001]]){
        actor.setAppearance({...look,outfit});
        const cloth=legPoints(group.children[0].geometry);
        const distances=[...bare].filter(([k])=>cloth.has(k)).map(([k,p])=>p.distanceTo(cloth.get(k)));
        assert.ok(distances.length>480);
        assert.ok(Math.max(...distances)<ease,id+'/'+outfit);
      }
    }
  }finally{actor.dispose();}
});

test('each head, back and leg control moves its own surface and returns to rest',async()=>{
  const actor=await loadDriver('female'),outfit={gender:'female',outfit:'leather'};
  const carrier=actor.root.getObjectByName('驾驶员衣片').children[0];
  const head=actor.root.getObjectByProperty('isSkinnedMesh',true);
  try{
    for(const [mesh,keys] of [
      [head,['crown','foreheadSlope','skullWidth','occiput']],
      [carrier,['lumbar','scapula','pelvicTilt','achilles','calfHeight','calfDepth','ankleWidth','kneeContour']],
    ]){
      const p=mesh.geometry.attributes.position,rest=p.array.slice();
      for(const key of keys){
        actor.setAppearance({...outfit,[key]:.84});
        assert.ok(maxDifference(rest,p.array)>.001,key);
        for(let i=0;i<p.count;i++)if(rest[3*i+1]<.10){
          assert.ok(Math.abs(p.getY(i)-rest[i*3+1])<.0001,key+' moved the shoe');
        }
        actor.setAppearance(outfit);
        assert.ok(maxDifference(rest,p.array)<.00001);
      }
    }
  }finally{actor.dispose();}
});

test('the refitted liner encloses both thighs during edits and keeps the animated rig',async()=>{
  const actor=await loadDriver('female'),group=actor.root.getObjectByName('驾驶员衣片');
  try{
    for(const outfit of ['mini','jk'])for(const shoes of ['original','runner','raceBoot']){
      const look={gender:'female',outfit,shoes,hips:.25,legLength:.33,legGap:.22,pelvicTilt:.28,thigh:.45};
      actor.setAppearance(look);
      const [legs,skirt]=group.children;
      assert.equal(legs.skeleton,skirt.skeleton);
      const p=legs.geometry.attributes.position;
      let checked=0;
      for(let i=0;i<p.count;i++){
        const y=p.getY(i);
        if(y<(outfit==='mini'?.778:.684))continue;
        assert.ok(frontDepth(skirt.geometry,p.getX(i),y)>p.getZ(i),'thigh crosses lining');
        checked++;
      }
      assert.ok(checked>12);
      for(const pose of [{speed:3.5,stride:.7},{speed:7,stride:2.3},{seat:1,hipAboveOrigin:.38}]){
        actor.pose(pose);actor.root.updateMatrixWorld(true);
        for(const m of [legs,skirt]){
          const bounds=new Box3().setFromObject(m,true);
          assert.ok(bounds.max.distanceTo(bounds.min)<1.6);
        }
      }
    }
  }finally{actor.dispose();}
});
const shaped={legGap:.62,legLength:.73,legShape:-.42,thigh:.66,calf:.4,hips:.37,
  waist:-.42,armLength:.48,upperArm:.56,forearm:-.19,skinTone:'deep'};
function maxDifference(a,b) {
  let max=0;
  for(let i=0;i<a.length;i++)max=Math.max(max,Math.abs(a[i]-b[i]));
  return max;
}

function frontDepth(geometry,x,y) {
  const p=geometry.attributes.position,idx=geometry.index.array;
  let z=-Infinity;
  for(let i=0;i<idx.length;i+=3) {
    const [a,b,c]=idx.subarray(i,i+3);
    const ax=p.getX(a),ay=p.getY(a),bx=p.getX(b)-ax,by=p.getY(b)-ay,cx=p.getX(c)-ax,cy=p.getY(c)-ay;
    const cross=bx*cy-by*cx;
    if(cross<1.e-9)continue;
    const u=((x-ax)*cy-(y-ay)*cx)/cross,v=(bx*(y-ay)-by*(x-ax))/cross;
    if(u>=0&&v>=0&&u+v<=1)z=Math.max(z,(1-u-v)*p.getZ(a)+u*p.getZ(b)+v*p.getZ(c));
  }
  return z;
}

test('fitted patterns follow each real driver in the editor, gait, seat and cockpit',async()=>{
  for(const gender of ['female','male']) {
    const actor=await loadDriver(gender),main=actor.root.getObjectByProperty('isSkinnedMesh',true);
    const wardrobe=actor.root.getObjectByName('驾驶员衣片');
    for(const outfit of outfits) {
      const value={gender,outfit};
      actor.setAppearance(value);
      const piece=wardrobe.children[0],geom=piece.geometry,index=geom.index.array;
      assert.equal(wardrobe.children.length,1);
      assert.equal(piece.skeleton,main.skeleton);
      assert.ok(index.length>14000);
      const p=geom.attributes.position,bind=geom.attributes._fitRest;
      const regions=new Set(),sw=geom.attributes.skinWeight;
      for(let i=0;i<p.count;i++) {
        regions.add(geom.attributes._fitRegion.getX(i));
        assert.ok(Math.abs(sw.getX(i)+sw.getY(i)+sw.getZ(i)+sw.getW(i)-1)<.00001);
      }
      assert.deepEqual([...regions].sort(),outfit==='stockings'?[0,1,2,3]:[0,1,2]);
      for(const x of [-.011,0,.011])assert.ok(frontDepth(geom,x,gender==='female'?1.491:1.498)>.025,
        'the open neckline exposed the back face of the throat');
      const marker=name=>{
        const i=main.skeleton.bones.findIndex(b=>b.name===name);
        return new Vector3().setFromMatrixPosition(main.skeleton.boneInverses[i].clone().invert());
      };
      for(const side of ['Left','Right']) {
        const hand=marker(side+'Hand'),axis=hand.clone().sub(marker(side+'LowerArm')).normalize();
        const vertex=new Vector3();let end=-Infinity;
        for(let i=0;i<bind.count;i++)if(geom.attributes._fitPattern.getY(i)>.75 && bind.getX(i)*hand.x>0) {
          end=Math.max(end,vertex.fromBufferAttribute(bind,i).sub(hand).dot(axis));
        }
        assert.ok(Math.abs(end-(gender==='female'?.032:-.045))<.001,'bare forearm protrudes over the photographed hand');
      }
      // Each pant leg/stocking is a separate closed surface below mid-thigh.
      for(let i=0;i<index.length;i+=3) {
        const tri=[index[i],index[i+1],index[i+2]];
        if(tri.some(k=>bind.getY(k)>.64))continue;
        const x=tri.map(k=>bind.getX(k));
        assert.ok(Math.min(...x)>-.014 || Math.max(...x)<.014,'a triangle spans both lower legs');
      }
      const count=main.geometry.index.count;
      for(const v of main.geometry.index.array) {
        const vtx=main.geometry.attributes.position,y=vtx.getY(v);
        assert.ok(y<.23||y>1.42||Math.abs(vtx.getX(v))>.149,'original scan torso leaks through');
      }
      actor.setCockpit(true);assert.ok(main.geometry.index.count<count);
      actor.setCockpit(false);assert.equal(main.geometry.index.count,count);
      const average=new Float32Array(p.array);
      actor.setAppearance({...value,...shaped});
      assert.ok(maxDifference(p.array,average)>.019);
      const edited=new Float32Array(p.array);
      const shader={uniforms:{},vertexShader:'',fragmentShader:''};
      piece.material.onBeforeCompile(shader);
      assert.equal(shader.uniforms.suitSkin.value.getHex(),skinColor('',shaped.skinTone).getHex());
      for(const pose of [{speed:3.5,stride:.35,time:.7},{speed:8,stride:1.1,time:.4},
        {seat:.65,hipAboveOrigin:.43},{seat:1,hipAboveOrigin:.38}]) {
        actor.pose(pose);actor.root.updateMatrixWorld(true);
        const box=new Box3(),vtx=new Vector3();
        for(let i=0;i<index.length;i+=11)box.expandByPoint(piece.getVertexPosition(index[i],vtx).applyMatrix4(piece.matrixWorld));
        assert.ok([...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));
        assert.ok(box.max.distanceTo(box.min)<2.5);
      }
      actor.setAppearance({...value,...shaped,outfit:outfit==='crop'?'yoga':'crop'});
      actor.setAppearance({...value,...shaped});
      assert.ok(maxDifference(wardrobe.children[0].geometry.attributes.position.array,edited)<.0002,
        'changing clothes after adjusting limbs applied the shape a second time');
    }
    for(const shoes of ['loafer','raceBoot','original']) {
      actor.setAppearance({gender,outfit:'yoga',shoes});
      const feet=wardrobe.children[0].geometry;feet.computeBoundingBox();
      const photographed=main.geometry.index.array.some(i=>main.geometry.attributes.position.getY(i)<.07);
      assert.equal(photographed,shoes==='original','old shoe polygons survive under a replacement shoe');
      assert.ok(shoes==='original' && gender==='female'?feet.boundingBox.min.y>.125:feet.boundingBox.min.y<.036,
        'the ankle ends above the mouth of a flat shoe or crosses a photographed heel');
    }
    for(const outfit of ['mini','jk']) {
      actor.setAppearance({gender,outfit});
      const original=wardrobe.children[0].geometry.attributes.color.array.slice();
      actor.setAppearance({gender,outfit,skinTone:'deep'});
      const colour=wardrobe.children[0].geometry.attributes.color.array;
      assert.ok(maxDifference(original,colour)>.018);
      if(outfit==='jk')assert.deepEqual(original.subarray(0,24*7*3),colour.subarray(0,24*7*3),'opaque socks were recoloured');
    }
    actor.dispose();
  }
});

test('shirt, trousers and socks use the dimensions of their own limbs and torso',async()=>{
  for (const gender of ['female','male']) {
    const actor=await loadDriver(gender);
    try {
      for (const outfit of outfits) {
        const wear={gender,outfit};
        actor.setAppearance(wear);
        const piece=actor.root.getObjectByName('驾驶员衣片').children[0], geom=piece.geometry;
        const rest=geom.attributes._fitRest, pos=geom.attributes.position;
        const slots=geom.attributes.skinIndex, bones=piece.skeleton.bones;
        const jointY=name=>new Vector3().setFromMatrixPosition(
          piece.skeleton.boneInverses[bones.findIndex(b=>b.name===name)].clone().invert()).y;
        const thighY=(jointY('LeftUpperLeg')+jointY('LeftLowerLeg'))/2;
        const expected=[
          ['waist',1.05,'X',null,.070],
          ['chestDepth',1.29,'Z',null,.060],
          ['upperArm',(jointY('LeftUpperArm')+jointY('LeftLowerArm'))/2,'X','LeftUpperArm',.034],
          ['thigh',thighY,'X','LeftUpperLeg',.045],
          ['calf',(jointY('RightLowerLeg')+jointY('RightFoot'))/2,'X','RightLowerLeg',.033],
        ];
        for (const [slider,y,axis,part,minChange] of expected) {
          const indices=[];
          for(let i=0;i<rest.count;i++) {
            const bone=bones[slots.getX(i)].name;
            if(Math.abs(rest.getY(i)-y)>.022 || (part?bone!==part:/Arm|Hand/.test(bone)))continue;
            indices.push(i);
          }
          const width=()=>{
            const values=indices.map(i=>axis==='X'?pos.getX(i):pos.getZ(i));
            return Math.max(...values)-Math.min(...values);
          };
          actor.setAppearance({...wear,[slider]:-1});const a=width();
          actor.setAppearance({...wear,[slider]:1});const b=width();
          assert.ok(b-a>minChange,gender+' '+outfit+' '+slider+' change '+(b-a));
        }
        actor.setAppearance({...wear,legGap:-1,legShape:-1,hips:-1,thigh:1});
        let left=Infinity,right=-Infinity;
        for(let i=0;i<rest.count;i++) {
          if(Math.abs(rest.getY(i)-thighY)>.055)continue;
          const limb=bones[slots.getX(i)].name;
          if(limb==='LeftUpperLeg')left=Math.min(left,pos.getX(i));
          if(limb==='RightUpperLeg')right=Math.max(right,pos.getX(i));
        }
        assert.ok(left-right>-.001,gender+' '+outfit+' overlapping cloth across inner thighs: '+(left-right));
      }
    } finally {actor.dispose();}
  }
});

test('the shirt, waistband and stockings refit in place during a continuous body edit', async()=>{
  for(const gender of ['female','male']){
    const actor=await loadDriver(gender);
    try{
      for(const outfit of ['jk','mini']){
        const look={gender,outfit};
        actor.setAppearance(look);
        const wardrobe=actor.root.getObjectByName('驾驶员衣片');
        const belt=wardrobe.getObjectByName('百褶裙与腰带').geometry;
        const blouse=wardrobe.getObjectByName(outfit==='jk'?'水手领制服衬衣':'针织修身上衣').geometry;
        const positions=belt.attributes.position, shirt=blouse.attributes.position;
        const top=Math.max(...Array.from({length:positions.count},(_,i)=>positions.getY(i)));
        const band=Array.from({length:positions.count},(_,i)=>i).filter(i=>positions.getY(i)>top-.012);
        const width=()=>Math.max(...band.map(i=>positions.getX(i)))-Math.min(...band.map(i=>positions.getX(i)));
        actor.setAppearance({...look,waist:-.85,armLength:-.7});
        const narrow=width(),short=shirt.array.slice();
        actor.setAppearance({...look,waist:.85,armLength:.7});
        assert.ok(width()>narrow+.045);
        assert.ok(maxDifference(short,shirt.array)>.040);
        actor.setAppearance({...look,waist:-.85,armLength:-.7});
        assert.ok(Math.abs(narrow-width())<.0001 && maxDifference(short,shirt.array)<.0001);
        assert.equal(wardrobe.getObjectByName('百褶裙与腰带').geometry,belt);
      }
      for(const outfit of ['tee','chrome','jacket','puffer','denim']){
        const look={gender,outfit};
        actor.setAppearance(look);
        const mesh=actor.root.getObjectByProperty('isSkinnedMesh',true),shell=mesh.geometry;
        actor.setAppearance({...look,chestDepth:-.8,legLength:-.7});
        const small=shell.attributes.position.array.slice();
        actor.setAppearance({...look,chestDepth:.8,legLength:.7});
        assert.equal(mesh.geometry,shell);
        assert.ok(maxDifference(small,shell.attributes.position.array)>.04);
      }
    } finally {actor.dispose();}
  }
});

test('the six reference drivers save independent proportions and allow face-only edits',()=>{
  const profiles=new Set();
  for(const [id] of APPEARANCE_OPTIONS.faceProfile){
    const initial=normalizeAppearance({outfit:'mini',hosiery:'black',skirtTop:'redLeather',shoes:'runner',waist:.32,legLength:-.5});
    const face=applyDriverPreset(initial,id,true);
    assert.equal(face.waist,initial.waist);
    assert.equal(face.legLength,initial.legLength);
    const look=applyDriverPreset(initial,id);
    assert.equal(look.faceProfile,id);
    assert.deepEqual(look,applyReferenceBuild(face));
    for(const key of ['outfit','hosiery','skirtTop','shoes'])assert.equal(look[key],initial[key]);
    profiles.add([look.legLength,look.shoulders,look.armLength,look.hips].join('/'));
    const custom={...look,waist:0,legLength:.42,cheekDepth:-.31};
    for(const [outfit] of APPEARANCE_OPTIONS.outfit){
      const saved=normalizeAppearance(JSON.parse(JSON.stringify({...custom,outfit})));
      assert.deepEqual(saved,{...custom,outfit});
      assert.equal(appearanceScan(saved),appearanceScan(look));
    }
    assert.deepEqual(applyReferenceBuild(custom),{...look,cheekDepth:-.31});
  }
  assert.equal(profiles.size,6);
  const w=applyDriverPreset({},'wonyoung'),i=applyDriverPreset({},'irene');
  assert.ok(w.legLength>i.legLength&&driverHeight(w)>driverHeight(i));
});

test('all modern clothes share the edited rig and the skirt layers keep their leg and waist positions',async()=>{
  for(const gender of ['female','male']){
    const actor=await loadDriver(gender);
    try{
      const look={...applyDriverPreset({},gender==='female'?'wonyoung':'sehun'),hair:'scan'};
      const group=actor.root.getObjectByName('驾驶员衣片');
      const body=actor.root.getObjectByProperty('isSkinnedMesh',true);
      actor.setAppearance(look);
      const markers=()=>[actor.standingHip,actor.root.userData.height,...actor.getEyePoint(new Vector3()).toArray(),
        ...body.skeleton.boneInverses.flatMap(matrix=>matrix.elements)];
      const original=markers();
      const cuts={};
      for(const [outfit] of APPEARANCE_OPTIONS.outfit){
        assert.ok(actor.setAppearance({...look,outfit}),gender+'/'+outfit);
        assert.deepEqual(markers(),original);
        const garment=group.children.find(m=>m.geometry.attributes._fitRegion);
        assert.equal(garment.skeleton,body.skeleton);
        const finish=garment.material;
        assert.ok(finish.isMeshPhysicalMaterial);
        const leather=['blackLeather','redLeather','leather','leatherPants'].includes(outfit);
        assert.equal(finish.clearcoat>0,leather);
        assert.equal(finish.sheen>0,!leather||outfit==='leatherPants');
        const shader={uniforms:{},vertexShader:'',fragmentShader:'#include <color_fragment>\n#include <lights_physical_fragment>'};
        finish.onBeforeCompile(shader);
        assert.match(shader.fragmentShader,/material.sheenColor/);
        if(outfit==='leatherPants'){
          assert.notEqual(shader.uniforms.suitJersey,shader.uniforms.suitTextile);
          assert.match(shader.fragmentShader,/float leatherArea=low;/);
        }
        const {position:p,_fitRegion:r,_fitPattern:uv}=garment.geometry.attributes;
        assert.ok(p.array.every(Number.isFinite));
        if(outfit==='tights'){
          for(let i=0;i<p.count;i++)if(p.getY(i)>.18&&p.getY(i)<.72)assert.equal(r.getX(i),3);
        }
        if(outfit==='redLeather'||outfit==='blackLeather'){
          const chest=[];
          for(let i=0;i<p.count;i++)if(r.getX(i)===1&&uv.getY(i)<.12&&uv.getX(i)>.49&&uv.getX(i)<.73)chest.push(p.getZ(i));
          cuts[outfit]=Math.max(...chest);
        }
      }
      const ease=cuts.redLeather-cuts.blackLeather;
      assert.ok(ease>.004&&ease<.024,'jacket allowance '+ease);
      for(const outfit of ['mini','jk']){
        actor.setAppearance({...look,outfit});
        const positions=()=>group.children.slice(0,2).map(m=>m.geometry.attributes.position.array.slice());
        const [legs,skirt]=positions();
        for(const skirtTop of ['blackLeather','redLeather','default']){
          actor.setAppearance({...look,outfit,skirtTop,hosiery:'black'});
          assert.deepEqual(positions(),[legs,skirt]);
          assert.deepEqual(markers(),original);
          assert.equal(group.children[0].material.customProgramCacheKey(),'driver-black-hosiery');
        }
      }
    }finally{actor.dispose();}
  }
});
