import { Matrix3, Matrix4, Vector3, MathUtils } from 'three';

const rigKeys = ['stature','legLength','kneeHeight','legShape','legGap','armLength','hips'];
const smooth = (x,a,b) => MathUtils.smoothstep(x,a,b);
const cache = new WeakMap();

// All four scanned actors use metre-scale bind coordinates, but their pelvis,
// knees, shoulders and shoe heights differ. Keep this pristine survey shared;
// the retargeted bones and inverse bind matrices below belong to one actor.
export function createDriverAnatomy(skeleton) {
  if (cache.has(skeleton)) return cache.get(skeleton);
  const points = skeleton.boneInverses.map(m => new Vector3().setFromMatrixPosition(m.clone().invert()));
  const names = skeleton.bones.map(b=>b.name);
  const point = name => points[names.indexOf(name)];
  const sides = ['Left','Right'].map((side,i)=>({
    sign:i===0 ? 1 : -1,
    hip:point(side+'UpperLeg'), knee:point(side+'LowerLeg'), foot:point(side+'Foot'),
    shoulder:point(side+'UpperArm'), elbow:point(side+'LowerArm'), wrist:point(side+'Hand'),
  }));
  for (const s of sides) {
    s.humerus = s.elbow.clone().sub(s.shoulder);
    s.radius = s.wrist.clone().sub(s.elbow);
  }
  const pelvis = point('Hips'), chest = point('Chest');
  const ankleY = (sides[0].foot.y+sides[1].foot.y)/2;
  const lengthChange = (pelvis.y-ankleY)*.087;
  const kinds = names.map(name=>({
    arm:/Arm|Hand/.test(name), leg:/Leg|Foot/.test(name), foot:name.endsWith('Foot'),
    side:name.startsWith('Left') ? sides[0] : name.startsWith('Right') ? sides[1] : null,
  }));

  // Per-joint blends keep a hanging hand independent from the hip at the same
  // height. The shoe and wrist each move as one rigid endpoint of an IK chain.
  function influences(index,x,y,z,write,w=1) {
    const k=kinds[index], s=k.side;
    if (!k.arm && !k.foot) {
      const ankle=s?.foot.y ?? ankleY, hip=s?.hip.y ?? pelvis.y;
      const rise=MathUtils.clamp((y-ankle-.042)/(hip-ankle-.042),0,1);
      const compensate=1-smooth(y,hip,chest.y);
      write('legLength',0,lengthChange*rise*compensate*w,0);
    }
    if (k.leg) {
      const rise=k.foot ? 0 : smooth(y,s.foot.y+.055,s.hip.y);
      const fromAnkle=smooth(y,s.foot.y+.065,s.knee.y);
      const fromHip=1-smooth(y,s.knee.y,s.hip.y);
      write('legGap',s.sign*(.027-.014*rise)*w,0,0);
      if (!k.foot) {
        // Redistribute length between femur and shin. The same field
        // moves the knee joint and both sides of the cloth at the knee,
        // and is zero at the hip and ankle, regardless of shoe lift.
        write('kneeHeight',0,.036*fromAnkle*fromHip*w,0);
        write('legShape',s.sign*.024*fromAnkle*fromHip*w,0,0);
        write('hips',s.sign*Math.abs(s.hip.x-pelvis.x)*.17*smooth(y,s.knee.y-.04,s.hip.y)*w,0,0);
      }
    }
    if (k.arm) {
      let upper=1, lower=0;
      if (names[index].endsWith('UpperArm')) {
        upper=MathUtils.clamp(((x-s.shoulder.x)*s.humerus.x+(y-s.shoulder.y)*s.humerus.y+
          (z-s.shoulder.z)*s.humerus.z)/s.humerus.lengthSq(),0,1);
      } else if (names[index].endsWith('LowerArm')) {
        lower=MathUtils.clamp(((x-s.elbow.x)*s.radius.x+(y-s.elbow.y)*s.radius.y+
          (z-s.elbow.z)*s.radius.z)/s.radius.lengthSq(),0,1);
      } else lower=1;
      write('armLength',.075*w*(upper*s.humerus.x+lower*s.radius.x),
        .075*w*(upper*s.humerus.y+lower*s.radius.y),.075*w*(upper*s.humerus.z+lower*s.radius.z));
    }
  }
  const result={points,names,pelvis,sides,influences};
  cache.set(skeleton,result);
  return result;
}

// At positive thigh circumference and a narrow stance the medial soft tissue
// can meet. Compress only this extra inward travel near the sagittal plane;
// the lateral silhouette and the original trouser crotch stay continuous.
export function medialLegContacts(source,anatomy) {
  if (!anatomy) return [];
  const p=source.attributes.position, joints=source.attributes.skinIndex, w=source.attributes.skinWeight;
  const select=anatomy.names.map(name=>/Leg$/.test(name)?(name.startsWith('Left')?1:-1):0);
  const [left,right]=anatomy.sides;
  const middleY=(left.knee.y+right.knee.y)/2, rootY=(left.hip.y+right.hip.y)/2;
  const ankleY=(left.foot.y+right.foot.y)/2;
  const ankleX=(left.foot.x+right.foot.x)/2, kneeX=(left.knee.x+right.knee.x)/2;
  const rootX=(left.hip.x+right.hip.x)/2, out=[];
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i);
    if (Math.abs(x)>.131 || y<ankleY+.047 || y>rootY-.075) continue;
    let sum=0;
    for (let k=0;k<4;k++) sum+=select[joints.getComponent(i,k)]*w.getComponent(i,k);
    const weight=smooth(Math.abs(sum),.34,.86)*smooth(y,ankleY+.047,ankleY+.105)*(1-smooth(y,rootY-.154,rootY-.075));
    if (!weight) continue;
    const mid=y>middleY?MathUtils.lerp(kneeX,rootX,smooth(y,middleY,rootY)):MathUtils.lerp(ankleX,kneeX,smooth(y,ankleY,middleY));
    out.push({i:i*3,side:Math.sign(sum),mid,weight,rest:Math.sign(sum)*(x-mid)});
  }
  return out;
}

export function resolveMedialLegs(array,contacts,value) {
  if (!(value.thigh>0 || value.calf>0 || value.legGap<0 || value.hips<0 || value.legShape<0)) return;
  for (const {i,side,mid,weight,rest} of contacts) {
    const signed=(array[i]-mid)*side;
    if (signed>=rest || signed>.025) continue;
    // Smooth contact across about one centimetre. Blending by travel avoids a
    // discontinuity at zero even where fabric already touched in the scan.
    const floor=Math.min(.0015,rest);
    const contact=floor+.006*Math.log1p(Math.exp((signed-floor)/.006));
    const blend=weight*smooth(rest-signed,0,.009);
    array[i]+=(contact-signed)*side*blend;
  }
}

// The IK solver measures each femur/shin/upper/lower-arm link from these new
// rest joints. Editing proportions therefore keeps the knees at the bend, the
// soles on the ground, and the hands free to meet a real wheel, pedal or latch.
export function bindBodyProportions(skeleton,anatomy,joints,limbs,scale,soleCenters,scan) {
  const {points,names}=anatomy, source=skeleton.boneInverses;
  const iByName=new Map(names.map((n,i)=>[n,i]));
  const records=names.map((name,i)=>{
    const j=joints[name];
    const parent=iByName.get(skeleton.bones[i].parent?.name);
    return {j,local:j.position.clone(),rest:j.point.clone(),parent,
      parentInverse:parent===undefined?null:new Matrix3().setFromMatrix4(source[parent])};
  });
  skeleton.boneInverses=source.map(m=>m.clone());
  const footIds=['LeftFoot','RightFoot'].map(n=>iByName.get(n));
  const delta=points.map(()=>new Vector3());
  const move=new Vector3(), translation=new Matrix4();
  const kneePlanes=limbs.map(()=>new Vector3());
  const chord=new Vector3();
  const feet=soleCenters.map(p=>[-p.x,0,-p.z]);
  const ankles=limbs.map(l=>[-l.foot.point.x,0,-l.foot.point.z]);
  let last=rigKeys.map(()=>0);
  function measure() {
    let length=0;
    for (const [i,l] of limbs.entries()) {
      for (const [link,child] of [[l.thigh,l.shin.joint],[l.shin,l.foot],[l.arm,l.forearm.joint],[l.forearm,l.hand]]) {
        link.direction.subVectors(child.point,link.joint.point);
        link.length=link.direction.length();
        link.direction.multiplyScalar(1/link.length);
      }
      length+=(l.thigh.length+l.shin.length)/limbs.length;
      chord.subVectors(l.foot.point,l.thigh.joint.point).normalize();
      const plane=kneePlanes[i].subVectors(l.shin.joint.point,l.thigh.joint.point);
      plane.addScaledVector(chord,-plane.dot(chord));
      plane.z=Math.max(.002,plane.z);
      plane.normalize();
    }
    return length;
  }
  const [leftSide,rightSide]=anatomy.sides;
  const neutralArm=leftSide.humerus.length()+leftSide.radius.length();
  const shoulderWidth=leftSide.shoulder.x-rightSide.shoulder.x, hipWidth=leftSide.hip.x-rightSide.hip.x;
  const freeAtRest=Math.max(0,(shoulderWidth-hipWidth)*.5-.047);
  let shapeBlend=0, armAbduction=0;
  const rig={leg:measure(),feet,ankles,set,clearArms(upper,lower,side) {
    if (!armAbduction) return;
    // Add abduction to the captured direction, not to the hand in world space.
    // This clears a wider hip without stretching either of the two arm bones.
    upper.x+=side*armAbduction;
    lower.x+=side*armAbduction*.92;
    upper.normalize();lower.normalize();
  },bend(i,pole,seatWeight,gait) {
    // Restore the neutral anatomical knee plane for a standing actor. A
    // weight-bearing stride tracks mostly forwards; pedals keep their own pole.
    return shapeBlend ? pole.lerp(kneePlanes[i],shapeBlend*(1-seatWeight)*(1-.75*gait)) : pole;
  }};
  function set(value,ratio=1) {
    const positive=key=>Math.max(0,value[key]||0);
    // Required horizontal excursion divided by this scan's shoulder-to-wrist
    // length. These are horizontal clearances of the edited pelvis, upper
    // thigh, sleeves and torso at hand and elbow height, in bind-space metres.
    // The neutral female hip and the relaxed palm have separate widths. Use
    // their scan-measured clearance at zero so a hanging hand clears the hip
    // and skirt before adding any user-selected girth.
    const pelvisRoom=value.gender==='female'
      ? (scan==='tied-knit'?.048:.094)+.036*positive('hips')+.018*positive('thigh')
      : .068*positive('hips')+.031*positive('thigh');
    const freeRoom=pelvisRoom+.016*positive('legGap')
      +.019*positive('build')+.018*positive('waist')+.012*positive('forearm')
      +.010*positive('upperArm')+.010*positive('chestWidth');
    const abduction=Math.max(0,freeRoom-freeAtRest)/neutralArm;
    const changedClearance=abduction!==armAbduction;
    armAbduction=abduction;
    const weights=rigKeys.map(key=>value[key]||0);
    if (weights.every((w,i)=>w===last[i])) return changedClearance;
    last=weights;
    shapeBlend=smooth(Math.abs(value.legShape||0),0,.7);
    for (let i=0;i<points.length;i++) {
      const p=points[i], d=delta[i].set(0,0,0);
      anatomy.influences(i,p.x,p.y,p.z,(key,x,y,z)=>{
        const weight=value[key]||0;
        d.x+=weight*x;d.y+=weight*y;d.z+=weight*z;
      });
    }
    for (let i=0;i<points.length;i++) {
      const d=delta[i], {j,local,rest,parent,parentInverse}=records[i];
      move.copy(d);
      if (parent!==undefined) move.sub(delta[parent]).applyMatrix3(parentInverse);
      j.position.copy(local).add(move);
      j.bone.position.copy(j.position);
      j.point.copy(rest).addScaledVector(d,scale).multiplyScalar(ratio);
      skeleton.boneInverses[i].copy(source[i]).multiply(translation.makeTranslation(-d.x,-d.y,-d.z));
    }
    for (const [i,id] of footIds.entries()) {
      feet[i][0]=(-soleCenters[i].x-delta[id].x*scale)*ratio;
      feet[i][2]=(-soleCenters[i].z-delta[id].z*scale)*ratio;
      ankles[i][0]=-records[id].j.point.x;
      ankles[i][2]=-records[id].j.point.z;
    }
    rig.leg=measure();
    return true;
  }
  return rig;
}
