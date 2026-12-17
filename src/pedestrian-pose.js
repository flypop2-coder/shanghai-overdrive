import * as T from 'three';
import { createGait } from './pedestrian-gait.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clamp = T.MathUtils.clamp;
const smoothGrip = (t) => t * t * (3 - 2 * t);

// The glTFs retain their bind poses. Aim each measured upper/lower limb from
// its own bind direction, so differing shoulder angles or leg lengths are safe.
export function createPose(root, phone, clips) {
  root.updateWorldMatrix(true, true);
  root.updateMatrixWorld(true);
  const names = new Map();
  root.traverse((n) => {
    if (n.isBone) names.set(n.name, n);
  });
  const get = (name) => {
    const bone = names.get(name);
    if (!bone) throw new Error('行人骨骼缺少 ' + name);
    return bone;
  };
  const rest = new Map(),
    axes = new T.Euler(0, 0, 0, 'YXZ'),
    rotation = new T.Quaternion();
  const parentWorld = new T.Quaternion(),
    bodyWorld = new T.Quaternion(),
    modelInv = new T.Matrix4();
  const a = v(),
    b = v(),
    direction = v(),
    unit = v(),
    pole = v(),
    shoulder = v(),
    elbow = v(),
    target = v();
  const leftPalm = v(),
    rightPalm = v(),
    handset = v(),
    neutral = v();
  const localPos = (bone, out) => bone.getWorldPosition(out).applyMatrix4(modelInv);
  modelInv.copy(root.matrixWorld).invert();
  const inverseActor = root.getWorldQuaternion(new T.Quaternion()).invert();
  function joint(name) {
    const bone = get(name);
    if (!rest.has(bone)) {
      const parent = bone.parent.getWorldQuaternion(new T.Quaternion()).premultiply(inverseActor);
      rest.set(bone, {
        bone,
        rotation: bone.quaternion.clone(),
        position: bone.position.clone(),
        parent,
        inverse: parent.clone().invert(),
        point: localPos(bone, v()),
      });
    }
    return rest.get(bone);
  }
  const hips = joint('Hips'),
    chest = joint('Chest'),
    spine = joint('Spine'),
    neck = joint('Neck'),
    head = joint('Head');
  function segment(start, end) {
    const from = joint(start),
      to = joint(end);
    const delta = to.point.clone().sub(from.point);
    return {
      ...from,
      length: delta.length(),
      restDir: delta.normalize().applyQuaternion(from.inverse),
    };
  }
  const limbs = ['Left', 'Right'].map((prefix, i) => ({
    side: i === 0 ? 1 : -1,
    thigh: segment(prefix + 'UpperLeg', prefix + 'LowerLeg'),
    shin: segment(prefix + 'LowerLeg', prefix + 'Foot'),
    shoe: joint(prefix + 'Foot'),
    arm: segment(prefix + 'UpperArm', prefix + 'LowerArm'),
    forearm: segment(prefix + 'LowerArm', prefix + 'Hand'),
    hand: joint(prefix + 'Hand'),
    palmDirection: v(i === 0 ? -0.09 : 0.09, -1, 0.35).normalize(),
  }));
  const eyeY = head.point.y + 0.055;
  const upInPelvisParent = v(0, 1, 0).applyQuaternion(hips.inverse);
  const localHipTransform = new T.Matrix3().setFromMatrix4(
    new T.Matrix4().multiplyMatrices(modelInv, hips.bone.parent.matrixWorld).invert(),
  );
  const gait = createGait(root, limbs, clips),
    capturedBend = v(),
    hipMove = v();
  const sockets = [v(), v()];
  const reachSquared = [0, 0];
  // A street walk stays upright even when a turn or a missed contact sample
  // leaves an outdated footprint. Its height range scales with this rig.
  const legLength = Math.min(...limbs.map((l) => l.thigh.length + l.shin.length));
  const lowestPelvis = -0.13 * legLength;
  let previousGround = 0,
    pelvisY = 0,
    transfer = 0,
    previousTime = -Infinity,
    previousWalker;
  const upper = v(),
    lower = v();
  function positionHip(x, y, z) {
    hips.bone.position
      .copy(hips.position)
      .add(hipMove.set(x, y, z).applyMatrix3(localHipTransform));
  }
  function rotate(j, pitch, yaw, roll) {
    rotation.setFromEuler(axes.set(pitch, yaw, roll, 'YXZ'));
    j.bone.quaternion.copy(j.inverse).multiply(rotation).multiply(j.parent).multiply(j.rotation);
  }
  function aim(j, dir) {
    j.bone.parent.getWorldQuaternion(parentWorld).invert();
    a.copy(dir).normalize().applyQuaternion(bodyWorld).applyQuaternion(parentWorld);
    j.bone.quaternion.setFromUnitVectors(j.restDir, a).multiply(j.rotation);
  }
  function solve(top, bottom, start, end, bend) {
    unit.subVectors(end, start);
    const span = clamp(
      unit.length(),
      Math.abs(top.length - bottom.length) + 0.001,
      top.length + bottom.length - 0.0001,
    );
    unit.normalize();
    pole.copy(bend).addScaledVector(unit, -bend.dot(unit)).normalize();
    const along = (top.length ** 2 - bottom.length ** 2 + span ** 2) / (2 * span);
    elbow
      .copy(start)
      .addScaledVector(unit, along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, top.length ** 2 - along ** 2)));
    aim(top, direction.subVectors(elbow, start));
    aim(bottom, direction.copy(start).addScaledVector(unit, span).sub(elbow));
  }
  // Cancel the lower leg's pitch at each foot. Its sole follows the ground,
  // lifting at toe-off and landing heel first.
  function absoluteRotation(j, pitch, yaw, roll) {
    rotation.setFromEuler(axes.set(pitch, yaw, roll, 'YXZ'));
    absoluteQuaternion(j, rotation);
  }
  function absoluteQuaternion(j, q) {
    const relative = j.bone.parent.getWorldQuaternion(parentWorld).invert();
    j.bone.quaternion
      .copy(relative)
      .multiply(bodyWorld)
      .multiply(q)
      .multiply(j.parent)
      .multiply(j.rotation);
  }
  function balanceOverFeet(w, time, h, bob, strength) {
    for (let i = 0; i < 2; i++) localPos(limbs[i].thigh.bone, sockets[i]);
    for (let i = 0; i < 2; i++) {
      const f = gait.feet[i];
      const a = limbs[i].thigh.length,
        b = limbs[i].shin.length;
      reachSquared[i] = a * a + b * b + 2 * a * b * f.flexCos - (f.ankle.x - sockets[i].x) ** 2;
    }

    // In double support the two locked ankles constrain both pelvis height and
    // fore/aft weight transfer. Intersect their reach circles in the walking plane.
    let forward = 0;
    const [l, r] = gait.feet;
    const join = Math.min(l.plantBlend, r.plantBlend);
    if (join > 0) {
      const ly = l.ankle.y - sockets[0].y,
        lz = l.ankle.z - sockets[0].z;
      const dy = r.ankle.y - sockets[1].y - ly,
        dz = r.ankle.z - sockets[1].z - lz;
      const dd = dy * dy + dz * dz;
      if (Math.abs(dz) > 0.09 && dd > 0.01) {
        const along = (reachSquared[0] - reachSquared[1] + dd) / (2 * dd);
        const across = Math.sqrt(Math.max(0, reachSquared[0] / dd - along * along));
        forward = clamp(lz + along * dz - Math.sign(dz) * across * dy, -0.075, 0.075) * join;
      }
    }
    const elapsed = time - previousTime;
    const fresh = w !== previousWalker || elapsed < 0 || elapsed > 0.6;
    if (fresh) transfer = forward;
    else transfer = T.MathUtils.lerp(transfer, forward, -Math.expm1(-elapsed * 33));
    previousTime = time;
    previousWalker = w;
    let correction = 0,
      load = 0,
      reachLimit = Infinity;
    for (let i = 0; i < 2; i++) {
      const f = gait.feet[i],
        at = sockets[i],
        foot = f.ankle;
      const dz = foot.z - at.z - transfer;
      const deltaY = foot.y - at.y;
      correction += f.support * (deltaY + Math.sqrt(Math.max(0.001, reachSquared[i] - dz * dz)));
      load += f.support;
      if (f.support > 0.12 || (f.held && time - f.replantTime >= 0.2)) {
        const span = limbs[i].thigh.length + limbs[i].shin.length - 0.001;
        reachLimit = Math.min(
          reachLimit,
          deltaY + Math.sqrt(Math.max(0.001, span * span - (foot.x - at.x) ** 2 - dz * dz)),
        );
      }
    }
    const balanced = bob + (load > 0.0001 ? correction / load : 0);
    const world = root.matrixWorld.elements;
    if (!fresh) pelvisY += (previousGround - world[13]) / Math.hypot(world[4], world[5], world[6]);
    previousGround = world[13];
    // Emphasise the existing weight transfer, scaled to the legs. Ease the
    // extra compression out as a walker slows or pivots to look at a car.
    const turnRate = Math.abs(w.yawRate ?? 0);
    const weightTransfer =
      T.MathUtils.smoothstep(w.motion, 0.5, 0.95) * (1 - T.MathUtils.smoothstep(turnRate, 0.2, 0.65));
    const compression = Math.min(0.012 * legLength, Math.max(0, -balanced) * 0.14);
    const running = w.gaitIndex === 3;
    const desiredY = clamp(
      Math.min(balanced - compression * weightTransfer, bob + reachLimit),
      lowestPelvis,
      (running ? 0.09 : 0.045) * legLength,
    );
    // The recorded brisk heel roll needs faster vertical travel than a slow
    // weight transfer. Both have a bounded descent even with an obsolete anchor.
    const steady = w.motion > 0.9 && turnRate < 0.45;
    pelvisY = fresh
      ? desiredY
      : clamp(
          desiredY,
          pelvisY - (steady ? (running ? 1.45 : 0.88) : 0.49) * elapsed,
          pelvisY + (steady ? (running ? 1.38 : 0.72) : 0.55) * elapsed,
        );
    positionHip(h.x * strength, pelvisY, h.z * strength + transfer);
  }
  function pose(w, time) {
    root.updateWorldMatrix(true, false);
    root.getWorldQuaternion(bodyWorld);
    modelInv.copy(root.matrixWorld).invert();
    const stride = w.motion,
      phase = w.phase,
      lift = w.phone,
      breathe = Math.sin(time * 1.8 + w.id) * 0.002;
    if (gait) {
      gait.update(w, time);
      const capture = gait.body,
        h = gait.hip;
      const standing = w.mode === 'photo' || w.mode === 'watch' || w.motion < 0.035;
      const strength = standing ? stride : 1;
      const bob = h.y * strength + breathe * 0.45;
      positionHip(h.x * strength, bob, h.z * strength);
      rotate(
        hips,
        capture.pelvisPitch * strength,
        capture.pelvisYaw * strength,
        capture.pelvisRoll * strength,
      );
      // Transfer body weight from one shoe to the other. In stance the measured
      // flexion sets hip height; an airborne shoe must never push the body down.
      balanceOverFeet(w, time, h, bob, strength);
      rotate(
        spine,
        (capture.chestPitch - capture.pelvisPitch) * 0.38 * strength,
        0.09 * w.gaze + (capture.chestYaw - capture.pelvisYaw) * 0.4 * strength,
        (capture.chestRoll - capture.pelvisRoll) * 0.36 * strength,
      );
      rotate(
        chest,
        -0.012 + (capture.chestPitch - capture.pelvisPitch) * 0.62 * strength,
        0.18 * w.gaze + (capture.chestYaw - capture.pelvisYaw) * 0.6 * strength,
        (capture.chestRoll - capture.pelvisRoll) * 0.64 * strength,
      );
      rotate(neck, w.pitch * 0.47, w.gaze * 0.33, 0);
      rotate(
        head,
        w.pitch * 0.53,
        w.gaze * 0.4 + (capture.headYaw - capture.chestYaw) * 0.5 * strength,
        (capture.headRoll - capture.chestRoll) * 0.48 * strength,
      );
    } else {
      hips.bone.position
        .copy(hips.position)
        .addScaledVector(
          upInPelvisParent,
          -0.012 + (0.01 * Math.cos(phase * 2) - 0.022) * stride + breathe,
        );
      rotate(hips, 0, 0.045 * Math.sin(phase) * stride, 0.027 * Math.cos(phase) * stride);
      rotate(spine, 0.023 * stride, 0.09 * w.gaze, 0);
      rotate(
        chest,
        -0.012,
        w.gaze * 0.18 - 0.073 * Math.sin(phase) * stride,
        0.011 * Math.cos(phase) * stride,
      );
      rotate(neck, w.pitch * 0.47, w.gaze * 0.33, 0);
      rotate(head, w.pitch * 0.53, w.gaze * 0.4, 0.012 * Math.sin(phase) * stride);
    }

    handset.set(0.015, eyeY - 0.095, 0.35);
    handset.y += 0.006 * Math.sin(time * 2.1 + w.id);
    const phoneYaw = w.gaze * 0.25;
    handset.x += Math.sin(phoneYaw) * 0.29;
    for (const limb of limbs) {
      const sign = limb.side,
        angle = phase + (sign < 0 ? Math.PI : 0),
        swing = Math.sin(angle);
      const air = Math.max(0, Math.cos(angle)),
        legLength = limb.thigh.length + limb.shin.length;
      localPos(limb.thigh.bone, shoulder);
      const captured = gait?.feet[sign > 0 ? 0 : 1];
      if (captured) {
        target.copy(captured.ankle);
        if (captured.free > 0) {
          const swingY =
            shoulder.y + limb.thigh.length * captured.thigh.y + limb.shin.length * captured.shin.y;
          target.z += transfer * captured.free;
          const aboveSole = Math.max(0.004, target.y - captured.floorY);
          const clearance = clamp(
            swingY,
            Math.max(captured.floorY, target.y - 0.28 * aboveSole),
            target.y + 0.006,
          );
          target.y = T.MathUtils.lerp(target.y, clearance, captured.free);
        }
        // Keep a recovering shoe at its calibrated ground height; correct the
        // horizontal landing position when the previous footprint is unreachable.
        const dy = target.y - shoulder.y,
          dx = target.x - shoulder.x,
          dz = target.z - shoulder.z;
        const span = legLength - 0.00045;
        const horizontal = Math.hypot(dx, dz),
          reachable = Math.sqrt(Math.max(0, span * span - dy * dy));
        if (horizontal > reachable && horizontal > 0.00001) {
          target.x = shoulder.x + (dx * reachable) / horizontal;
          target.z = shoulder.z + (dz * reachable) / horizontal;
        }
        solve(limb.thigh, limb.shin, shoulder, target, captured.bend);
        absoluteQuaternion(limb.shoe, captured.rotation);
      } else {
        target.copy(limb.shoe.point);
        target.z += legLength * 0.23 * swing * stride;
        target.y += legLength * 0.097 * air ** 1.5 * stride;
        solve(limb.thigh, limb.shin, shoulder, target, b.set(sign * 0.045, 0, 1));
        absoluteRotation(limb.shoe, (-0.16 * swing + 0.15 * air) * stride, 0, 0);
      }

      localPos(limb.arm.bone, shoulder);
      const armLength = limb.arm.length + limb.forearm.length;
      const restAngle=.033*Math.sin(w.id*3.72+sign)+breathe*4;
      if (captured) {
        const intensity = clamp(w.motion, 0, 1);
        upper
          .set(sign * .155, -.982, -.104+restAngle)
          .lerp(captured.upperArm, intensity)
          .normalize();
        lower
          .set(sign * .008, -.953, .296+restAngle)
          .lerp(captured.forearm, intensity)
          .normalize();
        neutral
          .copy(shoulder)
          .addScaledVector(upper, limb.arm.length)
          .addScaledVector(lower, limb.forearm.length);
        capturedBend.copy(upper);
      } else {
        neutral.set(
          shoulder.x + sign * (.055+.3*restAngle),
          shoulder.y - armLength * 0.965,
          shoulder.z + .052 + restAngle*.4 - 0.17 * swing * stride,
        );
      }
      const gesture = w.handTargets?.[sign > 0 ? 0 : 1];
      const reach = gesture ? gesture.weight : lift;
      target.copy(handset);
      // The hand bones pivot at the wrist, behind and below the edge of the phone.
      target.x += sign * 0.12;
      target.y -= 0.071;
      target.z -= 0.068;
      if (gesture) target.set(gesture.x, eyeY + gesture.y, gesture.z);
      target.lerp(neutral, 1 - reach);
      const photoPole = b.set(sign * (0.46 + reach * 0.24), -reach, -0.72 + reach * 0.62);
      if (captured && reach < 0.001) {
        aim(limb.arm, upper);
        aim(limb.forearm, lower);
      } else {
        if (captured) capturedBend.lerp(photoPole, smoothGrip(reach));
        solve(limb.arm, limb.forearm, shoulder, target, captured ? capturedBend : photoPole);
      }
      const hand = limb.hand;
      if (captured) rotate(hand, captured.wristPitch, 0, captured.wristRoll);
      else hand.bone.quaternion.copy(hand.rotation);
      if (reach > 0.001) {
        const grip = rotation.setFromUnitVectors(
          gesture?.bindPalm ?? limb.palmDirection,
          gesture?.palm ?? b.set(-sign * 0.58, 0.76, 0.29).normalize(),
        );
        hand.bone.parent
          .getWorldQuaternion(parentWorld)
          .invert()
          .multiply(bodyWorld)
          .multiply(grip)
          .multiply(hand.parent)
          .multiply(hand.rotation);
        hand.bone.quaternion.slerp(parentWorld, reach);
      }
      const palm = sign > 0 ? leftPalm : rightPalm;
      localPos(limb.hand.bone, palm);
    }
    phone.visible = lift > 0.1;
    if (phone.visible) {
      phone.position.copy(rightPalm);
      phone.position.x += 0.12;
      phone.position.y += 0.071;
      phone.position.z += 0.068;
      phone.rotation.set(0.43 * (1 - lift) + w.pitch, phoneYaw, -0.34 * (1 - lift), 'YXZ');
    }
  }
  pose.stride = (index = 0) => gait?.stride(index) ?? 1.32;
  pose.reset = () => {
    previousWalker = undefined;
    gait?.reset();
  };
  return pose;
}
