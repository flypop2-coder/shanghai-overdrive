import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {Vector3} from 'three';
import {createDriverAvatar} from '../src/driver-avatar.js';
import {preloadFootwear} from '../src/driver-shoes.js';
import {APPEARANCE_OPTIONS} from '../src/driver-appearance.js';

// Measure the actual meshes on the animated bones. The two lasts are exported
// from different feet, so opposite signs on the two scales alone prove nothing.
function measureShoe(shoe, ankle, other) {
  const forward=new Vector3(0,0,1).transformDirection(shoe.matrixWorld);
  const inside=other.clone().sub(ankle);
  const up=new Vector3(0,1,0).transformDirection(shoe.matrixWorld);
  inside.addScaledVector(up,-inside.dot(up));
  inside.addScaledVector(forward,-inside.dot(forward)).normalize();
  const point=new Vector3(),vertices=[];
  let heel=Infinity,toe=-Infinity;
  shoe.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const position=mesh.geometry.attributes.position;
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld).sub(ankle);
      const z=point.dot(forward);heel=Math.min(heel,z);toe=Math.max(toe,z);
      vertices.push([z,point.dot(inside)]);
    }
  });
  const center=(lo,hi)=>{
    let outer=Infinity,inner=-Infinity;
    for(const [z,x] of vertices){
      const t=(z-heel)/(toe-heel);
      if(t<lo||t>hi)continue;
      outer=Math.min(outer,x);inner=Math.max(inner,x);
    }
    return (inner+outer)/2;
  };
  return {forward,heel,toe,tipOffset:center(.981,1)-center(.67,.77),
    waistOffset:center(.47,.53)-center(.67,.77)};
}

test('the big toe and medial arch face the other foot on all four scans, including the three imported runners',async t=>{
  const originalFetch=globalThis.fetch,originalRequest=globalThis.Request;
  t.mock.method(globalThis,'fetch',async input=>{
    const url=new URL(typeof input==='string'?input:input.url,'https://shoe.test/');
    return url.hostname==='shoe.test'?new Response(await readFile(new URL('../dist'+url.pathname,import.meta.url))):originalFetch(input);
  });
  const old={};
  for(const [key,value] of Object.entries({
    self:globalThis,createImageBitmap:async()=>({width:1,height:1,close(){}}),
    ProgressEvent:class {constructor(type,data){Object.assign(this,{type},data);}},
    Request:class extends originalRequest {constructor(input,init){super(typeof input==='string'?new URL(input,'https://shoe.test/'):input,init);}},
  })){old[key]=globalThis[key];globalThis[key]=value;}
  t.after(()=>{for(const [key,value] of Object.entries(old)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}});
  await preloadFootwear('runner');
  for(const [gender,outfit] of [['male','sport'],['male','street'],['female','sport'],['female','tee']]){
    const actor=await createDriverAvatar({gender,outfit});
    try{
      for(const [style] of APPEARANCE_OPTIONS.shoes.filter(([k])=>k!=='original')){
        actor.setAppearance({gender,outfit,shoes:style,legLength:1,legGap:-.6,legShape:.7,hips:1});
        actor.pose();actor.root.updateMatrixWorld(true);
        const left=actor.root.getObjectByName('LeftFoot'),right=actor.root.getObjectByName('RightFoot');
        for(const [foot,other] of [[left,right],[right,left]]){
          const shoe=foot.getObjectByName(style),label=[gender,outfit,style,foot.name].join('/');
          assert.ok(shoe,label);
          const fit=measureShoe(shoe,foot.getWorldPosition(new Vector3()),other.getWorldPosition(new Vector3()));
          assert.ok(fit.toe>.12 && fit.heel<-.02 && fit.forward.z<-.80,label+' facing along driver');
          assert.ok(fit.tipOffset>.003,label+' big toe '+fit.tipOffset);
          assert.ok(fit.waistOffset<-.001,label+' inside waist '+fit.waistOffset);
        }
      }
    }finally{actor.dispose();}
  }
});
