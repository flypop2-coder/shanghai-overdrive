import * as T from 'three';
import { fetchRoadSurvey, fetchSurveyBuffer } from './map-tile-json.js';
import { GameModelLoader } from './game-model-loader.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { normalizeAppearance, appearanceScan, driverHeight } from './driver-appearance.js';
import { combineScan, headlessGeometry, createShapeTargets, scanHands, racingFabric, createHelmet, createEyes } from './driver-fitting.js';
import { LEGACY_SHAPE_KEYS } from './driver-sculpt-controls.js';
import { createDriverSculpt, portraitMaterial } from './driver-sculpt.js';
import { createDriverShoes, preloadFootwear } from './driver-shoes.js';
import { createDriverAnatomy, bindBodyProportions } from './driver-anatomy.js';
import { appearanceSkinTone, createDriverSkin } from './driver-skin.js';
import { finishPortrait } from './portrait-finish.js';
import { fitScanClothing } from './driver-cloth-fit.js';
import { createDriverWardrobe } from './driver-wardrobe.js';
import { fittedStyles } from './driver-fitted-clothing.js';
import { createDriverHair, longHairBase } from './driver-hair.js';
import { helmetFaceGeometry, helmetKeepsTriangle } from './driver-helmet.js';
import { pedalSupport } from './driver-passage.js';
import { maxGripAngle, steeringTravel } from './cockpit-steering.js';
import { DriverTraversalPose, stairSwing } from './driver-traversal-pose.js';
import { createDriverBackpack } from './driver-backpack.js';

const height = 1.8;
const people = 'assets/routes/bund-lujiazui/people/';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const lerp = T.MathUtils.lerp;
const clamp = T.MathUtils.clamp;
const ease = (from, to, t) => T.MathUtils.smoothstep(t, from, to);
const baked = new Map();
const sources = new Map();
let motion, lod;
const versions = {
  'male-tee': 'c7cde9efd913', 'male-vest': 'e36476e90b9e',
  'tied-knit': 'd651ed216cd8', 'cropped-trousers': 'b89ae400e910',
};

function loadDriver(scan) {
  motion ??= fetchRoadSurvey('assets/models/driver-motion.json?v=driver-grip-2').catch(e => {motion=null;throw e;});
  if (scan !== 'male-tee') lod ??= Promise.all([
    fetchRoadSurvey(people+'models.json'), fetchSurveyBuffer(people+'lod-indices.bin'),
  ]).catch(e => {lod=null;throw e;});
  if (!sources.has(scan)) sources.set(scan,Promise.all([
    new GameModelLoader().loadAsync(people + scan + '.glb?v='+versions[scan]), motion, scan==='male-tee' ? null : lod,
  ]).then(([gltf, capture, levels]) => prepareDriver(gltf.scene,capture,scan,levels))
    .catch(e => {sources.delete(scan);throw e;}));
  return sources.get(scan);
}

function prepareDriver(scene, motionData, scan, levels) {
  const {mesh, offsets} = combineScan(scene);
  const actualHands = scan==='male-tee' ? motionData.hands : scanHands(mesh,scene);
  const capture = {...motionData, hands:actualHands};
  const geometry = mesh.geometry;
  fitScanClothing(geometry,scan);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox,
    scale = height / (box.max.y - box.min.y);
  const positions = geometry.attributes.position;
  const normalMorphs = [],
    positionMorphs = [];
  for (const hand of capture.hands) {
    if (hand.position) {
      positionMorphs.push(hand.position);
      normalMorphs.push(hand.normal);
      continue;
    }
    const data = Uint8Array.from(atob(hand.delta), (c) => c.charCodeAt(0));
    const view = new DataView(data.buffer);
    const p = new Float32Array(positions.count * 3),
      n = new Float32Array(p.length);
    for (let offset = 0; offset < data.length; offset += 14) {
      const id = view.getUint16(offset, true) * 3;
      for (let k = 0; k < 3; k++) {
        p[id + k] = view.getInt16(offset + 2 + 2 * k, true) / 100000;
        n[id + k] = view.getInt16(offset + 8 + 2 * k, true) / 10000;
      }
    }
    positionMorphs.push(new T.BufferAttribute(p, 3));
    normalMorphs.push(new T.BufferAttribute(n, 3));
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = positionMorphs;
  geometry.morphAttributes.normal = normalMorphs;
  createShapeTargets(geometry,scan,scene.getObjectByName('Hips').getWorldPosition(v()).z);
  mesh.updateMorphTargets();
  const neck = scene.getObjectByName('Neck').getWorldPosition(v());
  geometry.setAttribute('_driverRest',geometry.attributes.position);
  const cockpit = headlessGeometry(geometry,neck.y);
  // Calibrate heel/toe contact to the shape of these shoes as the ankle rolls.
  const soleCenters = [];
  const soles = ['Left', 'Right'].map((side) => {
    const foot = scene.getObjectByName(side + 'Foot').getWorldPosition(v());
    const section = [];
    const footprint = new T.Box3();
    for (let i = 0; i < positions.count; i++) {
      const y = positions.getY(i),
        x = positions.getX(i),
        z = positions.getZ(i);
      if (y < foot.y + 0.055 && Math.abs(x - foot.x) < 0.095 && Math.abs(z - foot.z) < 0.31) {
        section.push([(y - foot.y) * scale, (z - foot.z) * scale]);
        if (y < box.min.y + 0.014) footprint.expandByPoint(v(x, 0, z));
      }
    }
    soleCenters.push(footprint.getCenter(v()).multiplyScalar(scale));
    return Array.from({ length: 81 }, (_, i) => {
      const angle = (i - 40) * 0.04;
      let support = -Infinity;
      for (const [dy, dz] of section) support = Math.max(support, -dy * Math.cos(angle) + dz * Math.sin(angle));
      return support;
    });
  });
  let seatParts;
  if (levels) {
    const [manifest, buffer]=levels;
    const entry=manifest.find(m=>m.file===scan+'.glb');
    seatParts=offsets.map((base,i)=>{
      const [offset,count]=entry.lod['0/'+i].at(-1);
      return {base, index:new Uint16Array(buffer,offset,count), materialIndex:i};
    });
  } else {
    const bytes=Uint8Array.from(atob(capture.seatIndices), c=>c.charCodeAt(0));
    seatParts=[{base:0,index:new Uint16Array(bytes.buffer),materialIndex:0}];
  }
  return {scene, capture, scale, soles, soleCenters, cockpit, neckY:neck.y, geometry, seatParts, scan, material:mesh.material};
}

function soleHeight(curve, pitch) {
  const i = clamp(pitch / 0.04 + 40, 0, 79.999);
  const lo = Math.floor(i);
  return lerp(curve[lo], curve[lo + 1], i - lo);
}

// Along a straight bone the smaller of overlap into the riser and below
// the tread is piecewise linear. Its maximum is at an end or the corner.
function ledgeOverlap(p,q,lipY,lipZ,radius) {
  const a=p.z-lipZ+radius,b=lipY-p.y+radius;
  const c=q.z-lipZ+radius,d=lipY-q.y+radius;
  const t=(b-a)/(c-a-d+b);
  let depth=Math.max(0,Math.min(a,b),Math.min(c,d));
  if(t>0 && t<1) depth=Math.max(depth,lerp(a,c,t));
  return depth;
}

// CMU 35_01 and 35_17 are consecutive heel-strike-to-heel-strike cycles
// from the same performer. Channels 0–6 are pelvis travel and torso angles.
// Each leg then has ankle X/Z, sole clearance, shoe pitch, knee flex cosine
// and the two measured three-dimensional arm segment directions.
function sample(clip, phase, result) {
  const at = phase * clip.samples.length,
    k = Math.floor(at);
  const a = clip.samples[k],
    b = clip.samples[(k + 1) % clip.samples.length];
  for (let i = 0; i < a.length; i++) result[i] = lerp(a[i], b[i], at - k);
}

// Convert external coordinates (vehicle -Z forward) to the scan's +Z forward.
function actorPoint(out, value) {
  return out.set(-(value.x ?? value[0]), value.y ?? value[1], -(value.z ?? value[2]));
}

function buildActor(source, appearance, trafficLOD=false) {
  const root = new T.Group(),
    frame = new T.Group(),
    model = cloneRig(source.scene);
  root.name = '驾驶员';
  root.userData.height = height;
  root.add(frame);
  frame.rotation.y = Math.PI;
  model.scale.setScalar(source.scale);
  model.position.y = -source.geometry.boundingBox.min.y * source.scale;
  frame.add(model);
  const mesh = model.getObjectByProperty('isSkinnedMesh', true);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const headBone=model.getObjectByName('Head');
  const eyes=createEyes(source.scene.getObjectByName('Head'),source.scan);
  headBone.add(eyes.group);
  // Helmet anchor is defined in the scan's metre coordinate system before
  // the actor's world rotation and 1.80 m normalization are applied.
  const helmet=createHelmet(source.scene.getObjectByName('Head'),source.scan,source.geometry.boundingBox.max.y);
  headBone.add(helmet.group);
  const anatomy = createDriverAnatomy(source.scene.getObjectByProperty('isSkinnedMesh',true).skeleton);
  const sculpt = createDriverSculpt(source.geometry,source.cockpit,source.scan,anatomy);
  const skin = createDriverSkin(source.scan);
  const shoes = createDriverShoes(mesh,source,()=>{
    const before=shoes.lift;
    showOutfit();
    if(before!==shoes.lift && outsideVehicle)pose();
    globalThis.dispatchEvent?.(new Event('driver-appearance-texture'));
  });
  const wardrobe = createDriverWardrobe(mesh,source);
  const hair = createDriverHair(mesh,source.scan,showOutfit);
  let ratio=1,modelScale=source.scale;
  let cockpit=false, current, underHelmet, underHair, backpack;
  let wearingBackpack=false, outsideVehicle=false;
  function releaseBackpack() {
    if (!backpack) return;
    backpack.removeFromParent();
    backpack.geometry.dispose();
    backpack.material.dispose();
    backpack=null;
  }
  function setBackpackVisible(enabled) {
    wearingBackpack=!!enabled;
    if (wearingBackpack && !backpack)
      backpack=createDriverBackpack(source,sculpt.geometry,joints,current);
    if (backpack) backpack.visible=wearingBackpack && outsideVehicle;
  }
  function showOutfit() {
    const covered = current.helmet !== 'none';
    if (covered && !cockpit && !underHelmet) underHelmet = helmetFaceGeometry(sculpt.geometry,source.neckY,source.scan);
    const long = !cockpit && !covered && current.hair === 'long';
    hair.set(long,current);
    if (long && hair.ready) underHair ??= longHairBase(sculpt.geometry,source.scan);
    const base = cockpit ? sculpt.cockpit : covered ? underHelmet : long && underHair ? underHair : sculpt.geometry;
    const street=!trafficLOD && current.outfit==='street' && current.gender==='female';
    mesh.geometry = shoes.set(current.shoes,base,street || fittedStyles.has(current.outfit) || current.outfit==='jk' || current.outfit==='mini',ratio);
    for (const [i,limb] of limbs.entries()) limb.sole=shoes.soles[i];
    root.userData.height=height*ratio+shoes.lift;
    if (current.outfit === 'racing') source.raceFabric ??= racingFabric(source.material,source.scan);
    const material = current.outfit === 'racing' ? source.raceFabric : source.material;
    mesh.material = material;
    const tone=appearanceSkinTone(source.scan,current.skinTone,current.faceProfile);
    if(!trafficLOD)wardrobe.set(tone===current.skinTone?current:{...current,skinTone:tone});
    if (current.faceProfile !== 'scan') mesh.material = portraitMaterial(mesh.material,source.scan,current.faceProfile);
    mesh.material=finishPortrait(skin.apply(mesh.material,tone),source.scan,current.faceProfile!=='scan');
    helmet.set(current.helmet,current.visor);
    eyes.group.visible = !cockpit && (!covered || current.visor !== 'smoke');
    helmet.group.visible = !cockpit && covered;
  }
  function dress(input) {
    const value=normalizeAppearance(input);
    if(appearanceScan(value)!==source.scan) return false;
    const previous=current;
    // Resize the model inside the physical frame. Keep wheel, pedals,
    // stairs and door targets in world metres and remeasure all IK links.
    const nextRatio=driverHeight(value)/height;
    if(nextRatio!==ratio){
      ratio=nextRatio;
      modelScale=source.scale*ratio;
      model.scale.setScalar(modelScale);
      model.position.y=-source.geometry.boundingBox.min.y*modelScale;
      for(const [i,limb] of limbs.entries())limb.gripCenter.fromArray(source.capture.hands[i].centre).multiplyScalar(modelScale);
    }
    const reshaped=proportions.set(value,ratio);
    if(reshaped)lastHip=undefined;
    current=value;
    root.userData.appearance=value;
    for (const [i,key] of LEGACY_SHAPE_KEYS.entries()) mesh.morphTargetInfluences[i+2]=value[key];
    sculpt.set(value);
    eyes.set(value);
    showOutfit();
    if (backpack) {
      releaseBackpack();
      setBackpackVisible(wearingBackpack);
    }
    if (previous && (reshaped || previous.shoes!==value.shoes)) pose();
    return true;
  }
  root.updateMatrixWorld(true);
  const inverseFrame = frame.matrixWorld.clone().invert();
  const frameRotation = frame.getWorldQuaternion(new T.Quaternion());
  const relativeFrame = frameRotation.clone().invert();
  const joints = {};
  model.traverse((bone) => {
    if (!bone.isBone) return;
    joints[bone.name] = {
      bone,
      position: bone.position.clone(),
      local: bone.quaternion.clone(),
      rest: bone.getWorldQuaternion(new T.Quaternion()).premultiply(relativeFrame),
      point: bone.getWorldPosition(v()).applyMatrix4(inverseFrame),
    };
  });
  const hips = joints.Hips;
  Object.defineProperty(root.userData,'standingHip',{get:()=>hips.point.y+shoes.lift});
  const head = joints.Head,
    neck = joints.Neck;
  const eyeLocal = v(0, (height - 0.115 - head.point.y) / source.scale, 0.085 / source.scale);
  const earLocal = v(0, (height - 0.135 - head.point.y) / source.scale, 0);
  const jointAt = (j, out) => j.bone.getWorldPosition(out).applyMatrix4(inverseFrame);
  function link(start, end) {
    const from = joints[start],
      direction = joints[end].point.clone().sub(from.point);
    return { joint: from, length: direction.length(), direction: direction.normalize() };
  }
  const limbs = ['Left', 'Right'].map((name, i) => ({
    side: i === 0 ? 1 : -1,
    thigh: link(name + 'UpperLeg', name + 'LowerLeg'),
    shin: link(name + 'LowerLeg', name + 'Foot'),
    foot: joints[name + 'Foot'],
    arm: link(name + 'UpperArm', name + 'LowerArm'),
    forearm: link(name + 'LowerArm', name + 'Hand'),
    hand: joints[name + 'Hand'],
    ankle: v(),
    socket: v(),
    pole: v(),
    lastKnee: v(),
    climbPole:v(),
    sole: source.soles[i],
    fingers: v().fromArray(source.capture.hands[i].fingers),
    palm: v().fromArray(source.capture.hands[i].palm),
    gripCenter: v().fromArray(source.capture.hands[i].centre).multiplyScalar(source.scale),
  }));
  const proportions=bindBodyProportions(mesh.skeleton,anatomy,joints,limbs,source.scale,source.soleCenters,source.scan);
  const rotation = new T.Quaternion(),
    parent = new T.Quaternion();
  const axes = new T.Euler(0, 0, 0, 'YXZ');
  const unit = v(),
    normal = v(),
    middle = v(),
    direction = v(),
    start = v(),
    target = v();
  const kneeAxis = v(), bendTrial = v(), bestBend = v(), kneeTrial = v(), closest = v(), segment = v(), previousBend = v();
  const carFromRig = new T.Matrix4(), carHip = v(), carAnkle = v(), carKnee = v();
  const rimCenter = v(), rimAxis = v(), rimOffset = v();
  const rimToRig = new T.Quaternion(), carRotation = new T.Quaternion();
  let rocker;
  let poseDelta = 0, poseTime;
  const a = v(),
    b = v(),
    wheelAt = v(),
    wrist = v(),
    handAim = v(),
    palmAim = v();
  const forward = v(),
    inward = v(),
    width = v(),
    handMatrix = new T.Matrix4();
  const gripRot = new T.Quaternion(),
    freeRot = new T.Quaternion();
  function handBasis(fingers, palm, out) {
    forward.copy(fingers).normalize();
    inward.copy(palm).addScaledVector(forward, -palm.dot(forward)).normalize();
    width.crossVectors(forward, inward);
    return out.setFromRotationMatrix(handMatrix.makeBasis(forward, inward, width));
  }
  for (const l of limbs) l.inverseHand = handBasis(l.fingers, l.palm, new T.Quaternion()).invert();
  // The prop's own coordinates are metres, +Z forward. The scanned hand
  // bones have different rest rotations and inherit scan-specific scales.
  const rightHandMount = new T.Group();
  rightHandMount.name = '右掌道具挂点';
  rightHandMount.visible = false;
  frame.add(rightHandMount);
  const carryGrip = v(), supportOffset = v();
  let held = null, carryStyle = null, carryWeight = 0, handsFree = false;
  let punchStart = -Infinity, punchHand = 0;
  const punchSeconds = .53;
  function setStreetGrip(style, supportPoint) {
    held = style || null;
    if (!held) { rightHandMount.visible=false; return; }
    // Re-equipping during recovery gives the hands back to the carried item.
    punchStart=-Infinity;
    carryStyle=style;
    if (Array.isArray(supportPoint)) supportOffset.fromArray(supportPoint);
    else if (supportPoint?.isVector3) supportOffset.copy(supportPoint);
    else if (style==='pistol') supportOffset.set(.047,-.018,.015);
    else supportOffset.set(.026,style==='launcher'?.024:.05,style==='launcher'?.245:.23);
  }
  function punch() {
    const now=poseTime ?? 0;
    if (!handsFree || now-punchStart<punchSeconds) return false;
    setStreetGrip(null);
    punchHand=1-punchHand;
    punchStart=now;
    return true;
  }
  const poseWalk = new Float64Array(29),
    poseRun = new Float64Array(29),
    channels = new Float64Array(29);
  const gaitState = { phase: 0, footfall: null };
  const obstaclePose = new DriverTraversalPose();
  let lastStride,
    phase = 0;
  function absolute(j, delta) {
    j.bone.parent.getWorldQuaternion(parent).invert();
    j.bone.quaternion.copy(parent).multiply(frameRotation).multiply(delta).multiply(j.rest);
  }
  const doorAxis = v(), tuck = new T.Quaternion();
  function angles(j, pitch, yaw = 0, roll = 0, lean = 0) {
    rotation.setFromEuler(axes.set(pitch, yaw, roll, 'YXZ'));
    if (lean) rotation.premultiply(tuck.setFromAxisAngle(doorAxis, lean));
    absolute(j, rotation);
  }
  function aim(segment, dir) {
    absolute(segment.joint, rotation.setFromUnitVectors(segment.direction, dir.normalize()));
  }
  // The pole sets the knee or elbow bend. Solving both links preserves reach,
  // including at a low seat, with no bone scaling.
  function rimIntrusion(a, b, clearance) {
    segment.subVectors(b, a);
    const t = clamp(closest.subVectors(wheelAt, a).dot(segment) / Math.max(1e-8, segment.lengthSq()), 0, 1);
    const distance = closest.copy(a).addScaledVector(segment, t).distanceTo(wheelAt);
    return Math.max(0, clearance - distance);
  }
  function sillIntrusion(a, b, radius) {
    let depth = 0;
    for (let i = 0; i <= 4; i++) {
      const x = Math.abs(lerp(a.x, b.x, i / 4)), y = lerp(a.y, b.y, i / 4);
      depth = Math.max(depth, Math.min(x - rocker.inner + radius, rocker.outer + radius - x, rocker.sill + radius - y));
    }
    return depth;
  }
  function twoBone(top, lower, origin, end, bend, kneeMemory, transitioning, climbingLeg) {
    unit.subVectors(end, origin);
    const span = clamp(
      unit.length(),
      Math.abs(top.length - lower.length) + 0.0001,
      top.length + lower.length - 0.0001,
    );
    unit.normalize();
    normal.copy(bend).addScaledVector(unit, -bend.dot(unit)).normalize();
    const along = (top.length ** 2 - lower.length ** 2 + span ** 2) / (2 * span);
    const radius = Math.sqrt(Math.max(0, top.length ** 2 - along ** 2));
    middle.copy(origin).addScaledVector(unit, along);
    if (climbingLeg) {
      const {lipY,lipZ}=obstaclePose;
      const memory=climbingLeg.climbPole;
      const continuity=poseDelta>0 && poseDelta<.18 && memory.lengthSq()>.01;
      let best=Infinity;
      // Steer the knee outward around the lip, then lift it over the tread.
      // Swivelling around the hip/ankle axis preserves both link lengths.
      for(let i=0;i<=24;i++) {
        const angle=Math.ceil(i/2)*Math.PI/12*(i%2 ? 1 : -1);
        bendTrial.copy(normal).applyAxisAngle(unit,angle);
        kneeTrial.copy(middle).addScaledVector(bendTrial,radius);
        const overlap=Math.max(ledgeOverlap(origin,kneeTrial,lipY,lipZ,.080),
          ledgeOverlap(kneeTrial,end,lipY,lipZ,.052));
        const cross=Math.max(0,-climbingLeg.side*(kneeTrial.x-origin.x)-.03);
        const cost=25*overlap**2+6*cross**2+.0011*angle**2+
          (continuity?.014*(1-memory.dot(bendTrial)):0);
        if(cost<best){best=cost;bestBend.copy(bendTrial);}
      }
      normal.copy(bestBend);memory.copy(normal);
    }
    if (kneeMemory) {
      // The possible knee positions form a circle. Keep the same ankle
      // target and bone lengths while folding around the steering column.
      previousBend.copy(kneeMemory).addScaledVector(unit, -kneeMemory.dot(unit));
      const follow = transitioning && poseDelta > 0 && poseDelta < .2 && previousBend.lengthSq() > .01;
      previousBend.normalize();
      if (rocker) {
        carHip.copy(origin).applyMatrix4(carFromRig);
        carAnkle.copy(end).applyMatrix4(carFromRig);
      }
      const score = (candidate, angle, pole) => {
        const thigh = rimIntrusion(origin, candidate, .280), shin = rimIntrusion(candidate, end, .265);
        let sill = 0;
        if (rocker) {
          carKnee.copy(candidate).applyMatrix4(carFromRig);
          sill = Math.max(sillIntrusion(carHip, carKnee, .095), sillIntrusion(carKnee, carAnkle, .063));
        }
        const drop = Math.max(0, kneeAxis.y - .045 - candidate.y);
        return thigh*thigh + shin*shin + 3*sill*sill + .9*drop*drop + .00011*angle*angle +
          (follow ? .002 * (1 - previousBend.dot(pole)) : 0);
      };
      kneeAxis.copy(middle).addScaledVector(normal, radius);
      let best = score(kneeAxis, 0, normal);
      bestBend.copy(normal);
      if (best > .00001) {
        for (let i = 1; i <= 12; i++) {
          for (let sign = -1; sign <= 1; sign += 2) {
            const angle = sign * i * .14;
            bendTrial.copy(normal).applyAxisAngle(unit, angle);
            kneeTrial.copy(middle).addScaledVector(bendTrial, radius);
            const cost = score(kneeTrial, angle, bendTrial);
            if (cost < best) { best = cost; bestBend.copy(bendTrial); }
          }
        }
      }
      if (follow) {
        const angle = Math.atan2(segment.crossVectors(previousBend, bestBend).dot(unit), previousBend.dot(bestBend));
        normal.copy(previousBend).applyAxisAngle(unit, clamp(angle, -9*poseDelta, 9*poseDelta));
      } else normal.copy(bestBend);
      kneeMemory.copy(normal);
    }
    middle.addScaledVector(normal, radius);
    aim(top, direction.subVectors(middle, origin));
    aim(lower, direction.copy(origin).addScaledVector(unit, span).sub(middle));
  }
  function moveHip(x, y, z) {
    hips.bone.position
      .copy(hips.position)
      .add(a.set(x - hips.point.x, y - hips.point.y, z - hips.point.z).divideScalar(modelScale));
  }
  const seated = { hip: 0, spine: 0, chest: 0, neck: 0, head: 0 };
  let lastHip, lastCeiling, lastWheel;
  function fitBackrest(hipY, ceiling, wheelZ) {
    if (lastHip === hipY && lastCeiling === ceiling && lastWheel === wheelZ) return;
    lastHip = hipY;
    lastCeiling = ceiling;
    lastWheel = wheelZ;
    // A low driving posture distributes its curvature across the lumbar,
    // thoracic and cervical spine. The upper back rounds toward a distant rim.
    const lowRoof = 1 - ease(0.72, 0.92, ceiling - hipY);
    // Taller drivers in low cabins need a little more thoracic flexion
    // to reach the rim. Keep the hip anchored and solve roof clearance
    // again with the new angles instead of lengthening either forearm.
    const thoracic=ease(1,1.067,ratio)*Math.max(lowRoof,ease(.24,.39,wheelZ));
    const flex = 0.32 + 0.68 * Math.max(ease(0.22, 0.43, wheelZ), lowRoof)+.40*thoracic;
    let min = 0.23,
      max = 1.36;
    for (let i = 0; i < 9; i++) {
      const lean = (min + max) / 2;
      seated.hip = -lean - 0.41 * flex;
      seated.spine = -lean + 0.16 * flex;
      seated.chest = -lean + 0.66 * flex;
      seated.neck = -lean * 0.64 + 0.41 * flex;
      seated.head = -lean * 0.3 + 0.18 * flex;
      const top =
        hipY +
        (joints.Spine.point.y - hips.point.y) * Math.cos(seated.hip) +
        (joints.Chest.point.y - joints.Spine.point.y) * Math.cos(seated.spine) +
        (neck.point.y - joints.Chest.point.y) * Math.cos(seated.chest) +
        (head.point.y - neck.point.y) * Math.cos(seated.neck) +
        (height*ratio - head.point.y) * Math.cos(seated.head) +
        0.045 * Math.abs(Math.sin(seated.head));
      if (top > ceiling - 0.021) min = lean;
      else max = lean;
    }
  }

  function pose({
    seat = 0,
    hipAboveOrigin = 0.39,
    floorHeight = 0.16,
    leftPedal = -.132,
    passage,
    vehicle,
    liftHip = 0,
    headroom = 1.24,
    doorSide = -1,
    swivel = 0,
    reach = 0,
    stepOut,
    speed = 0,
    stride = 0,
    time = 0,
    turn = 0,
    wheel,
    wheelFit,
    handle,
    feet,
    grips,
    riderLean,
    brace,
    braceWeight = 0,
    traversal,
  } = {}) {
    poseDelta = time - (poseTime ?? time);
    poseTime = time;
    // Both ends of an IK chain must use the same chassis transform on this
    // tick, including the first pose after a teleport or a fast corner.
    frame.updateWorldMatrix(true, false);
    inverseFrame.copy(frame.matrixWorld).invert();
    rocker = passage;
    if (rocker) carFromRig.copy(vehicle.matrixWorld).invert().multiply(frame.matrixWorld);
    frame.getWorldQuaternion(frameRotation);
    const steering = clamp(turn, -1, 1);
    if (wheelFit) {
      // The rim stays with the car when the driver swivels to reach the door.
      if (vehicle) rimToRig.copy(frameRotation).invert().multiply(vehicle.getWorldQuaternion(carRotation));
      else rimToRig.copy(frame.quaternion).invert();
      rimAxis.fromArray(wheelFit.axis).applyQuaternion(rimToRig).normalize();
      rimCenter.fromArray(wheelFit.center);
    }
    const sitting = clamp(seat, 0, 1),
      exit = stepOut === undefined ? -1 : clamp(stepOut, 0, 1);
    outsideVehicle=!sitting && exit<0 && !cockpit;
    if (backpack) backpack.visible=wearingBackpack && outsideVehicle;
    const outward = -Math.sign(doorSide || -1);
    const running = ease(1.95, 3.65, speed);
    const move = !sitting && exit<0 ? traversal : null;
    const stairs = move?.kind==='stairs';
    handsFree=!sitting && exit<0 && !cockpit && !reach && (!move || stairs);
    if (!handsFree) { carryWeight=0; punchStart=-Infinity; }
    else {
      const demand=held ? 1 : 0;
      carryWeight+=(demand-carryWeight)*-Math.expm1(-Math.max(0,poseDelta)/.068);
    }
    rightHandMount.visible=handsFree && !!held;
    const swing=(time-punchStart)/punchSeconds;
    const guard=ease(0,.19,swing)*(1-ease(.70,1,swing));
    const extension=ease(.17,.43,swing)*(1-ease(.48,.83,swing));
    const windup=ease(0,.14,swing)*(1-ease(.14,.32,swing));
    const twist=-limbs[punchHand].side*(.23*extension-.085*windup);
    const stairHeight = stairs ? clamp(Math.abs(move.rise),0,.36) : 0;
    obstaclePose.sample(move,root.position.y);
    const gait = ease(0.04, 0.72, speed) * (1 - sitting) * (1-obstaclePose.weight);
    const walkClip = source.capture.walk,
      runClip = source.capture.run;
    const legScale = proportions.leg / lerp(walkClip.leg, runClip.leg, running);
    const capturedStride = lerp(walkClip.stride, runClip.stride, running) * legScale;
    const capturedPeriod = lerp(walkClip.duration,runClip.duration,running);
    // Faster locomotion lengthens the stride as well as increasing cadence.
    // Retarget longitudinal foot travel with the same scale as the phase so
    // the planted foot and its sound stay together as the body moves past.
    const strideScale = clamp(speed*capturedPeriod/capturedStride,.48,1.55)**.70;
    const cycleLength = capturedStride*strideScale;
    const previousPhase = phase;
    const distance = stride - (lastStride ?? stride);
    if (lastStride !== undefined && distance >= 0) phase = (phase + distance / cycleLength) % 1;
    else phase = 0;
    lastStride = stride;
    gaitState.phase = phase;
    gaitState.footfall = obstaclePose.contact;
    if ((!move || stairs) && exit < 0 && !sitting && gait > 0.2 && distance > 0 && distance < cycleLength * 0.5) {
      if (phase < previousPhase) gaitState.footfall = 'left';
      else if (previousPhase < 0.49 && phase >= 0.49) gaitState.footfall = 'right';
    }
    sample(walkClip, phase, poseWalk);
    sample(runClip, phase, poseRun);
    for (let i = 0; i < channels.length; i++) channels[i] = lerp(poseWalk[i], poseRun[i], running);
    const c = channels;
    const floorCorrection = Math.min(c[9], c[20]) * (1 - running);
    if (wheel) actorPoint(wheelAt, wheel);
    else wheelAt.set(0, hipAboveOrigin + 0.3, 0.4);
    if (lastHip === undefined || (sitting > 0.98 && (exit < 0.15 || exit > 0.97)))
      fitBackrest(hipAboveOrigin, headroom, wheelAt.z);
    if (riderLean !== undefined) {
      const pitch=clamp(riderLean,0,.9);
      seated.hip=pitch*.7; seated.spine=pitch; seated.chest=pitch;
      seated.neck=pitch*.38; seated.head=pitch*.11;
      lastCeiling=undefined;
    }
    const hipX = hips.point.x*(1-sitting) + c[0] * legScale * gait + obstaclePose.shift,
      hipZ = hips.point.z*(1-sitting) + c[1] * legScale * strideScale * gait-obstaclePose.back;
    const duck = exit < 0 ? 0 : ease(.19, .335, exit) * (1 - ease(.59, .77, exit));
    const hipPitch = seated.hip * sitting + (0.018 + 0.045 * running) * gait + obstaclePose.lean*.68;
    // Lean through the open door in the car's lateral direction even while
    // the pelvis turns. A roll in the rotating avatar frame leans aft instead.
    doorAxis.set(Math.sin(swivel), 0, -Math.cos(swivel));
    const openingHeight = headroom - (passage?.sill ?? hipAboveOrigin);
    const lean = outward * (1.13 - .37 * ease(.72, .98, openingHeight)) * duck;
    const leanSide = outward * .07 * reach;
    angles(hips, hipPitch, c[2] * gait, c[3] * gait - leanSide * .25, lean * .52);
    moveHip(hipX, hips.point.y, hipZ);

    // The captured knee angle and planted shoe jointly determine pelvis height.
    // In running both shoes can be airborne; optical heel/toe lift retains it.
    let pelvisLimit=Infinity, sumHeight = 0,
      support = 0;
    for (const [i, l] of limbs.entries()) {
      const k = 7 + i * 11;
      l.pitch = c[k + 3] * gait;
      if (stairs) l.pitch*=1-.65*ease(.035,.19,stairHeight);
      if (obstaclePose.weight) l.pitch=lerp(l.pitch,obstaclePose.legs[i].pitch,obstaclePose.weight);
      const sole = soleHeight(l.sole, l.pitch);
      l.ankle.set(
        lerp(l.foot.point.x, c[k] * legScale, gait),
        lerp(l.foot.point.y+shoes.lift, sole + (c[k + 2] - floorCorrection) * legScale, gait),
        lerp(l.foot.point.z, c[k + 1] * legScale * strideScale, gait),
      );
      if (stairs) {
        const swing=stairSwing(phase,i,running);
        const floor=move.groundFeet?.[i] ?? 0;
        // The stance foot holds its tread while the other foot clears the nose
        // of the next step. At rest the feet can remain on different treads.
        l.ankle.y+=floor+stairHeight*.96*swing*gait;
      } else if (obstaclePose.weight) {
        const leg=obstaclePose.legs[i];
        l.ankle.y=lerp(l.ankle.y,sole+leg.height,obstaclePose.weight);
        l.ankle.z=lerp(l.ankle.z,l.foot.point.z+leg.forward,obstaclePose.weight);
      }
      jointAt(l.thigh.joint, l.socket);
      const span2 = l.thigh.length ** 2 + l.shin.length ** 2 + 2 * l.thigh.length * l.shin.length * c[k + 4];
      const dx = l.ankle.x - l.socket.x,
        dz = l.ankle.z - l.socket.z;
      const weight = 1 / (0.014 + c[k + 2]);
      if (move) {
        const reach=(l.thigh.length+l.shin.length-.002)**2;
        pelvisLimit=Math.min(pelvisLimit,l.ankle.y+Math.sqrt(Math.max(.001,reach-dx*dx-dz*dz))+hips.point.y-l.socket.y);
      }
      sumHeight +=
        weight *
        (l.ankle.y + Math.sqrt(Math.max(0.002, span2 - dx * dx - dz * dz)) + hips.point.y - l.socket.y);
      support += weight;
    }
    let standHip = Math.min(pelvisLimit,lerp(hips.point.y+shoes.lift, sumHeight / support, gait)-obstaclePose.crouch);
    if (obstaclePose.brace) {
      // Keep enough elbow flexion to push up even while the character root
      // has cleared the box and both knees are gathered under the chest.
      const arm=limbs[0],shoulderHeight=arm.arm.joint.point.y-hips.point.y;
      const braceHip=obstaclePose.handY+.85*(arm.arm.length+arm.forearm.length)-shoulderHeight*Math.cos(obstaclePose.lean*.73);
      standHip=lerp(standHip,Math.min(standHip,Math.max(.20,braceHip)),obstaclePose.brace);
    }
    moveHip(hipX, lerp(standHip, hipAboveOrigin, sitting) + liftHip, hipZ);
    const torsoPitch =
      seated.chest * sitting + .10 * duck + (0.038 + (c[6] + 0.12 + 0.075 * running) * 0.65) * gait + obstaclePose.lean;
    const steeringTwist = -0.32 * steering * sitting;
    const torsoYaw = c[4] * gait + steeringTwist + outward * (reach * 0.25 + duck * 0.12) + twist;
    const torsoRoll = c[5] * gait - leanSide;
    angles(
      joints.Spine,
      seated.spine * sitting + 0.52 * (torsoPitch - seated.chest * sitting)+obstaclePose.lean*.25,
      lerp(c[2] * gait, torsoYaw, 0.48),
      torsoRoll * 0.55,
      lean * .85,
    );
    angles(joints.Chest, torsoPitch + 0.004 * Math.sin(time * 1.7), torsoYaw, torsoRoll, lean);
    angles(
      neck,
      seated.neck * sitting + .22 * duck + 0.048 * gait + obstaclePose.lean*.38,
      torsoYaw * 0.5 + outward * 0.39 * reach,
      torsoRoll * 0.5,
      lean,
    );
    angles(
      head,
      seated.head * sitting + .31 * duck + 0.026 * gait,
      torsoYaw * 0.24 + outward * 0.66 * reach - 0.08 * steering * sitting,
      torsoRoll * 0.2,
      lean * .92,
    );
    if (obstaclePose.brace) {
      // Re-evaluate actual reach on this avatar after the back has bent.
      // The four shoulders sit at different heights, and arm length is editable.
      let lowerBy=0;
      for(const l of limbs){
        jointAt(l.arm.joint,start);
        handBasis(handAim.set(0,0,1),palmAim.set(0,-1,0),gripRot).multiply(l.inverseHand);
        target.set(l.side*.245,obstaclePose.handY,obstaclePose.handZ)
          .sub(a.copy(l.gripCenter).applyQuaternion(gripRot));
        const lateral=(start.x-target.x)**2+(start.z-target.z)**2;
        const length=l.arm.length+l.forearm.length-.013;
        const supportedY=target.y+Math.sqrt(Math.max(.003,length*length-lateral));
        lowerBy=Math.max(lowerBy,start.y-supportedY);
      }
      let braceHeight=standHip-Math.min(.23,lowerBy)*obstaclePose.brace;
      const overLip=ease(-.18,.015,hipZ-obstaclePose.lipZ);
      braceHeight=lerp(braceHeight,Math.max(braceHeight,obstaclePose.lipY+.19),overLip);
      moveHip(hipX,braceHeight,hipZ);
    }
    if(carryWeight>.001){
      const arm=limbs[1],span=arm.arm.length+arm.forearm.length;
      jointAt(arm.arm.joint,carryGrip);
      carryGrip.x+= carryStyle==='pistol' ? .09 : .025;
      carryGrip.y-=span*(carryStyle==='launcher' ? .19 : .31);
      carryGrip.z+=span*(carryStyle==='pistol' ? .73 : .32);
    }
    for (const [i, l] of limbs.entries()) {
      const k = 7 + i * 11,
        sign = l.side,
        near = sign === outward;
      const footOut = exit < 0 ? 1 - sitting : ease(near ? .25 : .365, near ? .59 : .735, exit);
      const overSill = exit < 0 ? 0 : Math.sin(Math.PI * footOut);
      const legSeat = exit < 0 ? sitting : 1 - footOut;
      const pedal = 0.25;
      const footPitch = lerp(l.pitch, -pedal, legSeat) + overSill * 0.17;
      // Left foot on the footrest, right foot further forward on the accelerator.
      if (feet?.[i]) {
        actorPoint(target, feet[i]);
        target.y += soleHeight(l.sole, footPitch);
      } else {
        actorPoint(target, pedalSupport(b, i, floorHeight, leftPedal));
        target.y += soleHeight(l.sole, -pedal);
        target.lerp(l.ankle, 1 - legSeat);
      }
      jointAt(l.thigh.joint, start);
      const climb=obstaclePose.climbing && obstaclePose.weight>.02;
      if(!climb)l.climbPole.set(0,0,0);
      l.pole.set(sign*.065,.035+1.8*Math.max(legSeat,overSill),1-.45*overSill);
      if(climb){
        const fold=obstaclePose.brace;
        l.pole.x+=sign*.38*fold;
        l.pole.y+=.55*fold;
      }
      twoBone(
        l.thigh,
        l.shin,
        start,
        target,
        proportions.bend(i,l.pole,Math.max(legSeat,overSill),gait),
        sitting > 0 || overSill > 0 ? l.lastKnee : null, exit > 0 && exit < 1,
        climb ? l : undefined,
      );
      const footYaw = exit < 0 ? 0 : .65 * doorSide * footOut + outward * .32 * overSill - swivel;
      angles(l.foot, footPitch, footYaw, 0);

      l.arm.joint.bone.position.copy(l.arm.joint.position);
      jointAt(l.arm.joint, start);
      const idle = (1-gait)*(1-sitting)*(1-obstaclePose.weight);
      const settle = idle * (.018*sign + .012*Math.sin(time*1.7));
      const upper = a
        .set(sign * (0.105+.038*idle), -0.994, 0.042-.145*idle+settle)
        .lerp(b.fromArray(c, k + 5), gait)
        .normalize();
      const lower = b
        .set(sign * (.04-.032*idle), -0.978, .22+.103*idle+settle)
        .lerp(target.fromArray(c, k + 8), gait)
        .normalize();
      proportions.clearArms(upper,lower,sign);
      wrist.copy(start).addScaledVector(upper, l.arm.length).addScaledVector(lower, l.forearm.length);
      wrist.z+=obstaclePose.armSwing*.53;
      wrist.y+=Math.max(0,obstaclePose.armSwing)*.34;
      wrist.x+=sign*Math.abs(obstaclePose.armSwing)*.10;
      l.pole.copy(upper);
      handAim.copy(l.fingers).lerp(lower, gait+.32*idle).normalize();
      freeRot.setFromUnitVectors(l.fingers, handAim);
      if (grips?.[i]) {
        actorPoint(target,grips[i]);
        handAim.set(0,-.42,.91); palmAim.set(0,-.91,-.42);
      } else if (wheelFit) {
        rimOffset.fromArray(i === 0 ? wheelFit.left : wheelFit.right).sub(rimCenter)
          .applyQuaternion(rimToRig).applyAxisAngle(rimAxis, -steering * maxGripAngle);
        target.copy(wheelAt).add(rimOffset);
        palmAim.copy(rimOffset).negate().normalize();
        handAim.copy(rimAxis).negate().addScaledVector(palmAim, .12);
      } else {
        const angle = sign * 1.23 - steering * maxGripAngle;
        const s = Math.sin(angle), h = Math.cos(angle);
        target.copy(wheelAt).add(a.set(.163 * s, .155 * h, .045 * h));
        handAim.set(-sign * .1, .15 + .15 * h, .98);
        palmAim.set(-s, -h, -.1 * h);
      }
      handBasis(handAim, palmAim, gripRot).multiply(l.inverseHand);
      target.sub(a.copy(l.gripCenter).applyQuaternion(gripRot));
      const holding = sitting * (exit < 0 ? 1 : 1 - ease(near ? 0.12 : 0.34, near ? 0.34 : 0.62, exit));
      // Scapular protraction moves the shoulder forward on the rib cage when
      // reaching for the wheel, keeping the humerus and the forearm full size.
      const protract =
        Math.min(0.065, Math.max(0, start.distanceTo(target) - 0.91 * (l.arm.length + l.forearm.length))) *
        holding;
      if (protract > 0) {
        l.arm.joint.bone.parent.getWorldQuaternion(parent).invert();
        a.set(0, 0, protract / modelScale)
          .applyQuaternion(frameRotation)
          .applyQuaternion(parent);
        l.arm.joint.bone.position.add(a);
        jointAt(l.arm.joint, start);
      }
      wrist.lerp(target, holding);
      l.pole.lerp(a.set(sign * 0.48, -0.88, -0.32), holding);
      freeRot.slerp(gripRot, holding);
      let curl = lerp(0.08 + .23*idle + 0.5 * running * gait, 1, holding);
      if(carryWeight>.001){
        target.copy(carryGrip);
        if(i===0) target.add(supportOffset);
        handAim.set(-sign*.22,i===1 ? -.40 : .30,.91);
        palmAim.set(-sign,i===1 ? .05 : .72,0);
        handBasis(handAim,palmAim,gripRot).multiply(l.inverseHand);
        target.sub(a.copy(l.gripCenter).applyQuaternion(gripRot));
        wrist.lerp(target,carryWeight);
        freeRot.slerp(gripRot,carryWeight);
        l.pole.lerp(a.set(sign*.42,-.91,-.18),carryWeight);
        curl=lerp(curl,i===1 ? .86 : .68,carryWeight);
      }
      if(guard>0){
        const span=l.arm.length+l.forearm.length;
        const strike=i===punchHand ? extension : 0;
        target.set(-sign*(.068+.015*strike),span*(-.12+.11*strike),
          span*(.36+.59*strike-.09*(i===punchHand ? windup : 0))).add(start);
        handAim.set(-sign*.08,-.20,1);
        palmAim.set(-sign*(1-.70*strike),-.22-.7*strike,-.06);
        handBasis(handAim,palmAim,gripRot).multiply(l.inverseHand);
        wrist.lerp(target,guard);
        freeRot.slerp(gripRot,guard);
        l.pole.lerp(a.set(sign*.48,-.84,-.20),guard);
        curl=lerp(curl,1,guard);
      }
      if (near && reach > 0) {
        if (handle) actorPoint(target, handle);
        else target.set(outward * 0.48, hipAboveOrigin + 0.17, 0.13);
        direction.subVectors(target, start).normalize();
        // The target is the latch/grip; this joint pivots at the wrist.
        wrist.lerp(target.addScaledVector(direction, -0.073), reach);
        gripRot.setFromUnitVectors(l.fingers, direction);
        freeRot.slerp(gripRot, reach);
        curl = lerp(curl, 0.64, reach);
        l.pole.lerp(a.set(sign * 0.52, -0.75, -0.24), reach);
      }
      const handPlant=obstaclePose.brace || (near && brace ? braceWeight : 0);
      if (handPlant>0) {
        if (obstaclePose.brace) target.set(sign*.245,obstaclePose.handY,obstaclePose.handZ);
        else actorPoint(target, brace);
        if (obstaclePose.brace) handAim.set(0,0,1);
        else {
          handAim.subVectors(target, start);
          handAim.y = 0;
          handAim.normalize();
        }
        handBasis(handAim, palmAim.set(0, -1, 0), gripRot).multiply(l.inverseHand);
        if(obstaclePose.brace)target.sub(a.copy(l.gripCenter).applyQuaternion(gripRot));
        else target.addScaledVector(handAim, -0.062).add(a.set(0, 0.028, 0));
        wrist.lerp(target,handPlant);
        freeRot.slerp(gripRot, handPlant);
        l.pole.lerp(obstaclePose.brace ? a.set(sign*.40,-.82,-.48) : a.set(sign*.6,-.25,-.65), handPlant);
        curl = lerp(curl, 0.12, handPlant);
      }
      twoBone(l.arm, l.forearm, start, wrist, l.pole);
      absolute(l.hand, freeRot);
      mesh.morphTargetInfluences[i] = curl;
      if (i===1 && rightHandMount.visible) {
        l.hand.bone.localToWorld(rightHandMount.position.copy(l.gripCenter).divideScalar(modelScale));
        rightHandMount.position.applyMatrix4(inverseFrame);
      }
    }
    return gaitState;
  }

  dress(appearance);
  pose();
  return {
    root,
    pose,
    rightHandMount,
    setBackpackVisible,
    setStreetGrip,
    punch,
    get standingHip() { return hips.point.y+shoes.lift; },
    standingFeet: proportions.feet,
    standingAnkles: proportions.ankles,
    setAppearance: dress,
    setCockpit(enabled) {
      if (cockpit===enabled) return;
      cockpit=enabled;
      showOutfit();
    },
    getEyePoint(out) {
      return head.bone.localToWorld(out.copy(eyeLocal));
    },
    getEarPoint(out) {
      return head.bone.localToWorld(out.copy(earLocal));
    },
    getFootPoint(side, out) {
      return limbs[side === 'right' ? 1 : 0].foot.bone.getWorldPosition(out);
    },
    getGripPoint(side, out) {
      const l = limbs[side === 'right' ? 1 : 0];
      return l.hand.bone.localToWorld(out.copy(l.gripCenter).divideScalar(modelScale));
    },
    dispose() {
      root.removeFromParent();
      releaseBackpack();
      hair.dispose();
      wardrobe.dispose();
      shoes.dispose();
      skin.dispose();
      underHelmet?.dispose();
      underHair?.dispose();
      sculpt.dispose();
      mesh.skeleton.dispose();
    },
  };
}

export async function createDriverAvatar(input) {
  const value=normalizeAppearance(input);
  const [source]=await Promise.all([loadDriver(appearanceScan(value)),preloadFootwear(value.shoes)]);
  return buildActor(source,value);
}

function bakePose(source, options, appearance, seat) {
  const actor = buildActor(source,appearance,true);
  actor.pose({ ...options, seat });
  actor.root.updateMatrixWorld(true);
  const mesh = actor.root.getObjectByProperty('isSkinnedMesh', true);
  const original = mesh.geometry.attributes,
    positions = [],
    normals = [],
    uv = [],
    bindPositions = [],
    index = [];
  const groups = [];
  const remap = new Map(), p = v(), n = v(), end = v();
  const neckY = source.neckY;
  function sampleVertex(vertex) {
    p.fromBufferAttribute(original.position, vertex);
    n.fromBufferAttribute(original.normal, vertex);
    for (let i = 0; i < mesh.morphTargetInfluences.length; i++) {
      const weight = mesh.morphTargetInfluences[i];
      if (!weight) continue;
      p.addScaledVector(end.fromBufferAttribute(mesh.geometry.morphAttributes.position[i], vertex), weight);
      n.addScaledVector(end.fromBufferAttribute(mesh.geometry.morphAttributes.normal[i], vertex), weight);
    }
    end.copy(p).add(n);
    mesh.applyBoneTransform(vertex, p);
    mesh.applyBoneTransform(vertex, end);
    n.subVectors(end, p).transformDirection(mesh.matrixWorld);
    p.applyMatrix4(mesh.matrixWorld);
  }
  function bakeVertex(vertex) {
    if (remap.has(vertex)) return remap.get(vertex);
    const target = positions.length / 3;
    remap.set(vertex, target);
    const rest=original._driverRest??original.position;
    bindPositions.push(rest.getX(vertex), rest.getY(vertex), rest.getZ(vertex));
    sampleVertex(vertex);
    positions.push(p.x, p.y, p.z);
    normals.push(n.x, n.y, n.z);
    uv.push(original.uv.getX(vertex), original.uv.getY(vertex));
    return target;
  }
  for (const part of source.seatParts) {
    const start = index.length;
    for (let t = 0; t < part.index.length; t += 3) {
      const a = part.base + part.index[t], b = part.base + part.index[t+1], c = part.base + part.index[t+2];
      if (appearance.helmet !== 'none' && !helmetKeepsTriangle(original.position,a,b,c,neckY,source.scan)) continue;
      index.push(bakeVertex(a), bakeVertex(b), bakeVertex(c));
    }
    groups.push([start, index.length - start, part.materialIndex]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  if (bindPositions.length) geometry.setAttribute('_driverRest', new T.Float32BufferAttribute(bindPositions, 3));
  for(const group of groups) geometry.addGroup(...group);
  geometry.setIndex(index);
  const dressedHelmet=actor.root.getObjectByName('赛用全盔');
  let helmet;
  if (dressedHelmet.visible) {
    helmet=dressedHelmet.clone();
    dressedHelmet.matrixWorld.decompose(helmet.position,helmet.quaternion,helmet.scale);
    const eyes = actor.root.getObjectByName('车手双眼');
    if (eyes?.visible) {
      const pair = eyes.clone();
      const relative = dressedHelmet.matrixWorld.clone().invert().multiply(eyes.matrixWorld);
      relative.decompose(pair.position,pair.quaternion,pair.scale);
      helmet.add(pair);
    }
  }
  const helmetTurns = [];
  if (options.wheel) {
    geometry.morphAttributes.position = [];
    geometry.morphAttributes.normal = [];
    for (const turn of [-1, 1]) {
      actor.pose({...options, seat:1, turn});
      actor.root.updateMatrixWorld(true);
      const shape = [], shading = [];
      for (const vertex of remap.keys()) {
        sampleVertex(vertex);
        shape.push(p.x,p.y,p.z);
        shading.push(n.x,n.y,n.z);
      }
      geometry.morphAttributes.position.push(new T.Float32BufferAttribute(shape,3));
      geometry.morphAttributes.normal.push(new T.Float32BufferAttribute(shading,3));
      if (helmet) helmetTurns.push({position:dressedHelmet.getWorldPosition(v()),
        quaternion:dressedHelmet.getWorldQuaternion(new T.Quaternion())});
    }
  }
  geometry.computeBoundingSphere();
  actor.dispose();
  return { geometry, material: mesh.material, helmet, helmetTurns, users: 0 };
}

// Rivals share the same scan and texture. Bake the measured seat fit into its
// 2,366-triangle LOD once for matching cars; no per-frame skeleton is needed.
export function createSeatedDriver(options = {}, input) {
  return createBakedPerson(options, input, 1);
}

// Deck passengers can reuse the same photographed scan and low-detail geometry.
export async function createBakedPerson(options, input, seat) {
  const appearance=normalizeAppearance(input);
  const [source]=await Promise.all([loadDriver(appearanceScan(appearance)),preloadFootwear(appearance.shoes)]);
  // The small baked traffic LOD has no separate skinned clothing panels.
  // A specifically dressed participant uses the same rig as the player.
  if (appearance.stature || !['sport','street','racing'].includes(appearance.outfit) || appearance.faceProfile !== 'scan' || appearance.hair !== 'scan' ||
      appearance.shoes !== 'original' || appearance.skinTone !== 'original') {
    const actor = buildActor(source,appearance);
    const posed = {...options,seat};
    actor.pose(posed);
    return {root:actor.root, dispose:actor.dispose, setSteering(angle) {
      if (options.wheel) actor.pose({...posed,turn:steeringTravel(angle)});
    }};
  }
  const key = JSON.stringify([seat, options.hipAboveOrigin, options.headroom, options.wheel, options.wheelFit, options.floorHeight, options.leftPedal, options.feet, options.grips, options.riderLean, appearance]);
  let entry = baked.get(key);
  if (!entry) {
    entry = bakePose(source, options,appearance,seat);
    baked.set(key, entry);
  }
  entry.users++;
  const root = new T.Mesh(entry.geometry, entry.material);
  root.name = '对手驾驶员';
  root.userData.appearance=appearance;
  const helmet = entry.helmet?.clone();
  if (helmet) root.add(helmet);
  let closed = false;
  return {
    root,
    setSteering(frontAngle) {
      if (!root.morphTargetInfluences) return;
      const turn = steeringTravel(frontAngle);
      root.morphTargetInfluences[0] = Math.max(0, -turn);
      root.morphTargetInfluences[1] = Math.max(0, turn);
      if (helmet) {
        const pose = entry.helmetTurns[turn < 0 ? 0 : 1], weight = Math.abs(turn);
        helmet.position.lerpVectors(entry.helmet.position, pose.position, weight);
        helmet.quaternion.slerpQuaternions(entry.helmet.quaternion, pose.quaternion, weight);
      }
    },
    dispose() {
      if (closed) return;
      closed = true;
      root.removeFromParent();
      if (--entry.users === 0) {
        entry.geometry.dispose();
        baked.delete(key);
      }
    },
  };
}
