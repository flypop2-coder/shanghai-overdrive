import * as T from 'three';

const TAU = Math.PI * 2;
const clamp = T.MathUtils.clamp;
const cachedSoles = new WeakMap();
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const vector = () => new T.Vector3();

function rollingSole(vertices, shoe) {
  if (!vertices.length)
    vertices = [
      [-shoe.y, -0.055],
      [-shoe.y, 0.13],
      [-shoe.y + 0.018, 0.18],
    ];
  // A shoe is a convex rolling body in the sagittal plane. Its actual mesh
  // supplies the support height. Integrating -height d(pitch) rolls that body
  // on the ground without translating its instantaneous contact point.
  const first = -82,
    last = 52,
    step = Math.PI / 360,
    zero = -first * 2;
  const heights = new Float64Array((last - first) * 2 + 1);
  const rolls = new Float64Array(heights.length);
  for (let i = 0; i < heights.length; i++) {
    const angle = (i - zero) * step,
      c = Math.cos(angle),
      s = Math.sin(angle);
    let height = -Infinity;
    for (const [dy, dz] of vertices) height = Math.max(height, -dy * c - dz * s);
    heights[i] = height;
    if (i) rolls[i] = rolls[i - 1] - step * (heights[i] + heights[i - 1]) * 0.5;
  }
  const offset = rolls[zero];
  return {
    floor: shoe.y - heights[zero],
    at(pitch, out) {
      const i = clamp(pitch / step + zero, 0, heights.length - 1.000001),
        j = Math.floor(i),
        t = i - j;
      out.set(
        0,
        T.MathUtils.lerp(heights[j], heights[j + 1], t),
        T.MathUtils.lerp(rolls[j], rolls[j + 1], t) - offset,
      );
      return out;
    },
  };
}

function measureSoles(root, limbs) {
  const meshes = [];
  root.traverse((n) => {
    if (n.isSkinnedMesh) meshes.push(n);
  });
  const key = meshes[0]?.geometry;
  const signature = meshes.map((m) => m.geometry.uuid).join('/');
  const cached = key && cachedSoles.get(key);
  if (cached?.signature === signature) return cached.result;
  const points = [[], []],
    p = vector(),
    inv = root.matrixWorld.clone().invert();
  for (const mesh of meshes) {
    const index = mesh.geometry.getAttribute('skinIndex'),
      weight = mesh.geometry.getAttribute('skinWeight');
    if (!index || !weight) continue;
    const feet = mesh.skeleton.bones.map((b) => /^(Left|Right)(Foot|Toe)/.exec(b.name)?.[1]);
    const transform = inv.clone().multiply(mesh.matrixWorld);
    const count = mesh.geometry.getAttribute('position').count;
    for (let i = 0; i < count; i++) {
      let left = 0,
        right = 0;
      for (let k = 0; k < 4; k++) {
        const which = feet[index.getComponent(i, k)];
        if (which === 'Left') left += weight.getComponent(i, k);
        if (which === 'Right') right += weight.getComponent(i, k);
      }
      if (Math.max(left, right) < 0.32) continue;
      const side = left > right ? 0 : 1,
        ankle = limbs[side].shoe.point;
      mesh.getVertexPosition(i, p).applyMatrix4(transform);
      if (p.y <= ankle.y + 0.11 && Math.abs(p.x - ankle.x) < 0.19 && Math.abs(p.z - ankle.z) < 0.34)
        points[side].push([p.y - ankle.y, p.z - ankle.z]);
    }
  }
  const result = limbs.map((l, i) => rollingSole(points[i], l.shoe.point));
  if (key) cachedSoles.set(key, { signature, result });
  return result;
}

function bed(w, x, z, out) {
  const path = w.path;
  out.y = w.y ?? 0;
  out.gx = 0;
  out.gz = 0;
  if (path?.ground) {
    out.y = path.ground(path.layer, x, z, out.y, out);
    return;
  }
  if (!path?.lengths || !Number.isFinite(w.distance)) return;
  let a = 0,
    b = path.lengths.length - 1;
  while (a + 1 < b) {
    const mid = (a + b) >> 1;
    if (path.lengths[mid] <= w.distance) a = mid;
    else b = mid;
  }
  let best = Infinity;
  let first = a,
    last = a;
  while (first > 0 && w.distance - path.lengths[first] < 1.4) first--;
  while (last < path.points.length - 2 && path.lengths[last + 1] - w.distance < 1.4) last++;
  for (let j = first; j <= last; j++) {
    const p = path.points[j],
      q = path.points[j + 1],
      dx = q[0] - p[0],
      dz = q[2] - p[2];
    const n = dx * dx + dz * dz;
    if (n < 0.00001) continue;
    const t = clamp(((x - p[0]) * dx + (z - p[2]) * dz) / n, 0, 1);
    const dd = (x - p[0] - t * dx) ** 2 + (z - p[2] - t * dz) ** 2;
    if (dd >= best) continue;
    best = dd;
    out.y = p[1] + t * (q[1] - p[1]);
    const grade = clamp((q[1] - p[1]) / Math.sqrt(n), -0.17, 0.17) / Math.sqrt(n);
    out.gx = dx * grade;
    out.gz = dz * grade;
  }
}

function keyframe(clip, phase) {
  const unit = (((phase / TAU) % 1) + 1) % 1;
  const index = unit * clip.frames.length,
    i = Math.floor(index);
  return [clip.frames[i], clip.frames[(i + 1) % clip.frames.length], index - i, unit];
}

function blendVector(a, b, t, out) {
  return out.set(
    T.MathUtils.lerp(a[0], b[0], t),
    T.MathUtils.lerp(a[1], b[1], t),
    T.MathUtils.lerp(a[2], b[2], t),
  );
}

function legDirection(a, b, t, scale, out) {
  blendVector(a, b, t, out);
  out.x *= scale;
  out.z *= scale;
  out.normalize();
}

// Fit a world-space footprint to the measured leg directions throughout stance.
// A scan's thigh, shin and shoe proportions can all differ from the performer.
function fitWalk(clip, limbs, soles, center) {
  const ankle = vector(),
    socket = vector(),
    sole = vector(),
    direction = vector();
  const tilt = new T.Euler(0, 0, 0, 'YXZ');
  const legs = limbs.map((limb, i) => {
    const side = i === 0 ? 'left' : 'right';
    const ranges = clip.contact[side];
    const lengths = clip.footGeometry[side];
    return {
      side,
      strike: ranges.at(-1)[0],
      duration: ranges.reduce((sum, [start, end]) => sum + end - start, 0),
      scale: (limb.thigh.length + limb.shin.length) / (lengths.thigh + lengths.shin),
    };
  });
  const scale = (legs[0].scale + legs[1].scale) / 2;
  let covariance = 0,
    variance = 0;
  for (const [i, leg] of legs.entries()) {
    const limb = limbs[i];
    let count = 0,
      sumPhase = 0,
      sumX = 0,
      sumZ = 0;
    let sumPhaseZ = 0,
      sumPhaseSquared = 0;
    for (const [j, frame] of clip.frames.entries()) {
      const u = (j / clip.frames.length - leg.strike + 1) % 1;
      if (u > leg.duration) continue;
      const f = frame[leg.side],
        b = frame.body;
      socket
        .copy(limb.thigh.point)
        .sub(center)
        .applyEuler(tilt.set(b.pelvisPitch, b.pelvisYaw, b.pelvisRoll, 'YXZ'));
      soles[i].at(f.shoePitch, sole);
      ankle
        .copy(center)
        .add(socket)
        .addScaledVector(direction.fromArray(frame.hips), scale)
        .addScaledVector(direction.fromArray(f.thigh), limb.thigh.length)
        .addScaledVector(direction.fromArray(f.shin), limb.shin.length);
      const z = ankle.z - sole.z;
      count++;
      sumPhase += u;
      sumX += ankle.x;
      sumZ += z;
      sumPhaseZ += u * z;
      sumPhaseSquared += u * u;
    }
    leg.time = sumPhase / count;
    leg.z = sumZ / count;
    leg.x = sumX / count;
    covariance += sumPhaseZ - sumPhase * leg.z;
    variance += sumPhaseSquared - sumPhase * leg.time;
  }
  const stride = -covariance / variance;
  for (const leg of legs) leg.z += stride * leg.time;
  return { clip, scale, stride, legs };
}

export function createGait(root, limbs, clips) {
  if (!clips?.length) return null;
  const soles = measureSoles(root, limbs);
  const center = limbs[0].thigh.point.clone().add(limbs[1].thigh.point).multiplyScalar(0.5);
  const walks = clips.map((c) => fitWalk(c, limbs, soles, center));
  const pelvisAngles = new T.Euler(0, 0, 0, 'YXZ');
  const neutralYaw = new T.Euler();
  const hip = vector(),
    tmp = vector(),
    raw = vector();
  const geo = vector(),
    socket = vector(),
    freeAnkle = vector();
  const inv = new T.Matrix4();
  const bedHit = {},
    terrainNormal = vector(),
    terrainForward = vector(),
    terrainLeft = vector();
  const basisMatrix = new T.Matrix4(),
    qPitch = new T.Quaternion(),
    qBody = new T.Quaternion(),
    xAxis = new T.Vector3(1, 0, 0);
  const feet = limbs.map((limb, i) => ({
    side: i === 0 ? 'left' : 'right',
    sole: soles[i],
    ankle: vector(),
    bend: vector(),
    thigh: vector(),
    shin: vector(),
    support: 0,
    free: 0,
    upperArm: vector(),
    forearm: vector(),
    anchor: vector(),
    lastFlat: vector(),
    swingOffset: vector(),
    stepFrom: vector(),
    stepTo: vector(),
    pitch: 0,
    yaw: 0,
    fixedYaw: 0,
    rotation: new T.Quaternion(),
    held: false,
    hadPose: false,
    releaseTime: -1,
    // Rendered A-poses may have a wider stance than a relaxed street pose.
    standX:
      center.x +
      limb.side *
        Math.min(
          Math.abs(limb.shoe.point.x - center.x),
          Math.abs(limb.thigh.point.x - center.x) + 0.022,
        ),
    standZ: limb.shoe.point.z,
  }));
  const body = {};
  const bodyChannels = Object.keys(clips[0].frames[0].body);
  let agent,
    prior = -1,
    stopped = false,
    stepIndex = -1,
    stepStart = 0,
    restStart = 0,
    stepDuration = 0.26,
    stepYaw = 0;
  let prevTime = 0;
  const fit = (index = 0) => walks[((index % walks.length) + walks.length) % walks.length];
  function flatWorld(f, w, out) {
    out.set(f.standX, 0, f.standZ).applyMatrix4(root.matrixWorld);
    bed(w, out.x, out.z, bedHit);
    out.y = bedHit.y;
    return out;
  }
  function reset() {
    stopped = false;
    stepIndex = -1;
    for (const f of feet) {
      f.held = false;
      f.hadPose = false;
      f.lastFlexCos = undefined;
      f.lastSupport = undefined;
      f.replantTime = -Infinity;
      f.contactCycle = undefined;
      f.swingOffset.set(0, 0, 0);
      f.releaseYaw = undefined;
      f.releaseTime = -1;
      f.transitionStart = -Infinity;
      f.pitch = 0;
      f.lastLift = 0;
    }
  }
  function settle(w, time, heading) {
    if (!stopped) {
      stepIndex = -1;
      restStart = time;
      for (const f of feet) {
        if (!f.hadPose) {
          flatWorld(f, w, f.lastFlat);
          f.yaw = heading;
        }
        f.anchor.copy(f.lastFlat);
        f.fixedYaw = f.yaw;
        f.held = false;
        f.releaseTime = -1;
        f.restCos = f.lastFlexCos ?? Math.cos(0.16);
        f.restSupport = f.lastSupport ?? 1;
        f.restPitch = f.pitch;
        f.replantTime = -Infinity;
        f.restLift = f.lastLift ?? 0;
        bed(w, f.anchor.x, f.anchor.z, bedHit);
        f.anchor.y = bedHit.y;
      }
      stopped = true;
    }
    if (stepIndex >= 0 && time - stepStart >= stepDuration) {
      const f = feet[stepIndex];
      f.anchor.copy(f.stepTo);
      f.fixedYaw = stepYaw;
      f.restPitch = 0;
      f.restLift = 0;
      stepIndex = -1;
    }
    if (stepIndex < 0) {
      let score = 0.045,
        selected = -1;
      for (let i = 0; i < 2; i++) {
        const f = feet[i],
          want = flatWorld(f, w, tmp);
        // In a turn each shoe gets a short placement step while the other remains anchored.
        const error =
          Math.hypot(want.x - f.anchor.x, want.z - f.anchor.z) +
          0.091 * Math.abs(angleTo(f.fixedYaw, heading)) +
          0.025 * Math.abs(f.restPitch) +
          1.8 * f.restLift;
        if (error > score) {
          score = error;
          selected = i;
        }
      }
      if (selected >= 0) {
        const f = feet[selected];
        stepIndex = selected;
        stepStart = time;
        stepDuration = clamp(0.19 + score * 0.33, 0.22, 0.34);
        f.stepFrom.copy(f.anchor);
        flatWorld(f, w, f.stepTo);
        stepYaw = heading;
      }
    }
    for (let i = 0; i < 2; i++) {
      const f = feet[i];
      f.lastFlat.copy(f.anchor);
      f.yaw = f.fixedYaw;
      let lift = f.restLift;
      const settling = smooth((time - restStart) / 0.2);
      f.support = T.MathUtils.lerp(f.restSupport, i === stepIndex ? 0 : 1, settling);
      f.plantBlend = 0;
      f.free = 0;
      f.bend.set(0, 0, 1);
      f.flexCos = T.MathUtils.lerp(f.restCos, Math.cos(0.16), settling);
      if (i === stepIndex) {
        const t = clamp((time - stepStart) / stepDuration, 0, 1),
          q = smooth(t);
        f.lastFlat.lerp(f.stepTo, q);
        f.yaw += angleTo(f.fixedYaw, stepYaw) * q;
        const distance = f.stepTo.distanceTo(f.stepFrom);
        lift =
          Math.min(
            0.052,
            0.008 + distance * 0.16 + 0.009 * Math.abs(angleTo(f.fixedYaw, stepYaw)),
          ) *
            Math.sin(Math.PI * t) ** 2 +
          f.restLift * (1 - q);
      } else {
        f.restLift *= Math.exp(-Math.max(0, time - prevTime) * 14);
        lift = f.restLift;
      }
      // The weight-bearing shoe keeps its heel roll until it gets a placement
      // step. Flattening a trailing toe while it is locked makes the leg too short.
      f.pitch =
        i === stepIndex
          ? f.restPitch * (1 - smooth((time - stepStart) / stepDuration))
          : f.restPitch;
      footTarget(f, w, lift);
    }
  }
  function footTarget(f, w, lift) {
    f.sole.at(f.pitch, geo);
    const modelScale = root.matrixWorld.elements;
    const scale = Math.hypot(modelScale[0], modelScale[1], modelScale[2]);
    bed(w, f.lastFlat.x, f.lastFlat.z, bedHit);
    const sn = Math.sin(f.yaw),
      cs = Math.cos(f.yaw);
    terrainNormal.set(-bedHit.gx, 1, -bedHit.gz).normalize();
    terrainForward.set(sn, bedHit.gx * sn + bedHit.gz * cs, cs).normalize();
    terrainLeft.crossVectors(terrainNormal, terrainForward).normalize();
    f.ankle
      .set(f.lastFlat.x, bedHit.y, f.lastFlat.z)
      .addScaledVector(terrainForward, geo.z * scale)
      .addScaledVector(terrainNormal, (geo.y + lift) * scale)
      .applyMatrix4(inv);
    // Lowest possible ankle for this particular shoe at its current pitch and grade.
    f.floorY = f.ankle.y - lift * terrainNormal.y;
    basisMatrix.makeBasis(terrainLeft, terrainNormal, terrainForward);
    f.rotation
      .setFromRotationMatrix(basisMatrix)
      .premultiply(qBody)
      .multiply(qPitch.setFromAxisAngle(xAxis, -f.pitch));
    f.lastLift = lift;
    f.hadPose = true;
  }
  // A turn can end at any point in the old cycle. Start the next step from
  // the foot already carrying weight, at the phase matching its real footprint.
  function restartPhase(w, walk, stepScale) {
    let best = Infinity,
      phase = 0;
    for (let i = 0; i < 2; i++) {
      const f = feet[i],
        leg = walk.legs[i],
        other = walk.legs[1 - i];
      const flat = tmp.copy(f.lastFlat).applyMatrix4(inv);
      const nextStrike = (other.strike - leg.strike + 1) % 1;
      const supportStart = nextStrike + other.duration - 1;
      const u = clamp(
        (leg.z - f.standZ - (flat.z - f.standZ) / stepScale) / walk.stride,
        supportStart + 0.04,
        nextStrike - 0.09,
      );
      const predicted = f.standZ + stepScale * (leg.z - f.standZ - walk.stride * u);
      const score =
        Math.hypot(flat.x - leg.x, flat.z - predicted) +
        3 * f.lastLift +
        0.045 * Math.abs(f.pitch) -
        0.16 * flat.z;
      if (score < best) {
        best = score;
        phase = (leg.strike + u) % 1;
      }
    }
    w.phase = (Math.floor((w.phase ?? 0) / TAU) + phase) * TAU;
  }
  function update(w, time) {
    if (agent !== w || time - prior > 0.6 || time < prior) {
      reset();
      agent = w;
    }
    prevTime = prior < 0 ? time : prior;
    prior = time;
    const walk = fit(w.gaitIndex ?? 0),
      { clip, scale: size } = walk,
      motion = clamp(w.motion ?? 1, 0, 1);
    const heading = w.heading ?? neutralYaw.setFromQuaternion(root.quaternion, 'YXZ').y;
    const travelYaw = w.travelYaw ?? (w.tangent ?? heading) + (w.direction < 0 ? Math.PI : 0);
    const shouldSettle =
      w.mode === 'photo' ||
      w.mode === 'watch' ||
      motion < 0.035 ||
      (Number.isFinite(w.tangent) &&
        Math.abs(angleTo(heading, travelYaw)) > (stopped ? 0.4 : 0.78));
    inv.copy(root.matrixWorld).invert();
    root.getWorldQuaternion(qBody).invert();
    const stepScale = w.stepScale ?? 1;
    if (stopped && !shouldSettle) restartPhase(w, walk, stepScale);
    const [a, b, t, phase] = keyframe(clip, w.phase ?? 0);
    const weight = motion;
    const mix = (x, y) => T.MathUtils.lerp(x, y, t);
    blendVector(a.hips, b.hips, t, hip).multiplyScalar(size);
    hip.multiplyScalar(weight);
    for (const k of bodyChannels) body[k] = mix(a.body[k], b.body[k]) * weight;
    for (let i = 0; i < 2; i++) {
      const f = feet[i],
        left = a[f.side],
        right = b[f.side];
      f.wristPitch = mix(left.wristPitch, right.wristPitch) * weight;
      f.wristRoll = mix(left.wristRoll, right.wristRoll) * weight;
      blendVector(left.upperArm, right.upperArm, t, f.upperArm).normalize();
      blendVector(left.forearm, right.forearm, t, f.forearm).normalize();
      legDirection(left.thigh, right.thigh, t, stepScale, f.thigh);
      legDirection(left.shin, right.shin, t, stepScale, f.shin);
      f.flexCos = clamp(f.thigh.dot(f.shin), -1, 1);
      // The difference of two measured segment directions defines the knee plane
      // without the unstable projection of an almost straight thigh onto itself.
      f.bend.subVectors(f.thigh, f.shin);
      f.bend.z += Math.max(0, 0.21 - f.bend.length());
    }
    if (shouldSettle) {
      settle(w, time, heading);
      return;
    }
    pelvisAngles.set(body.pelvisPitch, body.pelvisYaw, body.pelvisRoll, 'YXZ');
    for (let i = 0; i < 2; i++) {
      const f = feet[i],
        limb = limbs[i],
        leg = walk.legs[i],
        aLeg = a[f.side],
        bLeg = b[f.side];
      const u = (phase - leg.strike + 1) % 1;
      const contact = u < leg.duration;
      const airborne = clamp((u - leg.duration) / (1 - leg.duration), 0, 1);
      const rise = smooth(airborne / 0.24),
        land = smooth((1 - airborne) / 0.31);
      f.free = contact ? 0 : rise * land;
      f.plantBlend = 1 - f.free;
      f.support = contact ? smooth(u / 0.09) * smooth((leg.duration - u) / 0.13) : 0;
      const angle = mix(aLeg.shoePitch, bLeg.shoePitch) * stepScale;
      f.sole.at(angle, geo);
      socket.copy(limb.thigh.point).sub(center).applyEuler(pelvisAngles).add(center).add(hip);
      freeAnkle
        .copy(socket)
        .addScaledVector(f.thigh, limb.thigh.length)
        .addScaledVector(f.shin, limb.shin.length);
      const z = f.standZ + (leg.z - f.standZ - walk.stride * u) * stepScale;
      raw.set(leg.x, 0, z);
      if (!contact) {
        raw.x += (freeAnkle.x - leg.x) * f.free;
        raw.z = T.MathUtils.lerp(z, freeAnkle.z - geo.z, rise);
        raw.z = T.MathUtils.lerp(z + walk.stride * stepScale, raw.z, land);
      }
      raw.applyMatrix4(root.matrixWorld);
      // The clearance is measured from the bearing surface, separate from ankle lift.
      const lift = mix(aLeg.soleLift, bLeg.soleLift) * size * stepScale;
      const swingProgress = () =>
        f.releaseTime < 0 ? 1 : smooth(((phase - f.releasePhase + 1) % 1) / f.releaseSpan);
      let correctiveLift = 0;
      if (contact) {
        const cycle = Math.floor((w.phase ?? 0) / TAU - leg.strike);
        if (f.held && f.contactCycle !== cycle) {
          f.held = false;
          f.releaseTime = -1;
        }
        f.contactCycle = cycle;
        if (!f.held) {
          f.anchor.copy(stopped && f.hadPose ? f.lastFlat : raw);
          if (!stopped && f.releaseTime >= 0) {
            const remain = 1 - swingProgress();
            f.anchor.addScaledVector(f.swingOffset, remain);
          }
          f.fixedYaw = stopped && f.hadPose ? f.yaw : heading;
        }
        // A deceleration or changing heading can leave a previous footprint
        // behind the new line of travel. Transfer weight and take a short step
        // during double support instead of stretching the supporting leg.
        const other = walk.legs[1 - i],
          both = (phase - other.strike + 1) % 1 < other.duration;
        if (
          f.held &&
          both &&
          time - f.replantTime > 0.2 &&
          time - feet[1 - i].replantTime > 0.2 &&
          Math.hypot(f.anchor.x - raw.x, f.anchor.z - raw.z) > 0.15 * (w.scale ?? 1)
        ) {
          f.stepFrom.copy(f.lastFlat);
          f.anchor.copy(raw);
          f.replantYaw = f.yaw;
          f.fixedYaw = heading;
          f.replantTime = time;
        }
        const progress = clamp((time - f.replantTime) / 0.2, 0, 1);
        f.lastFlat.copy(f.anchor);
        f.yaw = f.fixedYaw;
        if (progress < 1) {
          const q = smooth(progress);
          f.lastFlat.lerpVectors(f.stepFrom, f.anchor, q);
          f.yaw = f.replantYaw + angleTo(f.replantYaw, f.fixedYaw) * q;
          const air = Math.sin(Math.PI * progress) ** 2;
          f.support *= 1 - air;
          correctiveLift = 0.028 * air;
        }
        f.held = true;
      } else {
        f.replantTime = -Infinity;
        if (f.held || (stopped && f.hadPose)) {
          f.swingOffset.copy(f.lastFlat).sub(raw);
          f.swingOffset.y = 0;
          f.releaseTime = time;
          // Use the recorded free-swing interval to recover the new heading. A fixed-time
          // recenter can throw the shoe forward when somebody starts walking after a turn.
          f.releasePhase = phase;
          f.releaseSpan = Math.max(0.09, (1 - u) * 0.95);
          f.releaseYaw = f.yaw;
        }
        const q = swingProgress();
        f.lastFlat.copy(raw).addScaledVector(f.swingOffset, 1 - q);
        f.yaw = heading + (1 - q) * angleTo(heading, f.releaseYaw ?? heading);
        f.held = false;
      }
      if (stopped) {
        f.transitionStart = time;
        f.transitionCos =
          f.restCos === undefined
            ? f.flexCos
            : T.MathUtils.lerp(f.restCos, Math.cos(0.16), smooth((time - restStart) / 0.2));
        f.transitionPitch = f.pitch;
        f.transitionLift = f.lastLift ?? 0;
      }
      const alpha = smooth((time - (f.transitionStart ?? -Infinity)) / 0.15);
      f.flexCos = T.MathUtils.lerp(f.transitionCos ?? f.flexCos, f.flexCos, alpha);
      f.free *= alpha;
      f.plantBlend *= alpha;
      f.lastFlexCos = f.flexCos;
      f.lastSupport = f.support;
      f.pitch = T.MathUtils.lerp(f.transitionPitch ?? angle, angle, alpha);
      footTarget(f, w, T.MathUtils.lerp(f.transitionLift ?? lift, lift + correctiveLift, alpha));
    }
    stopped = false;
  }
  return {
    feet,
    hip,
    body,
    update,
    reset,
    stride(index = 0) {
      return fit(index).stride;
    },
  };
}
