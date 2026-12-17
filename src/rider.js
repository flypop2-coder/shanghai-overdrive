import * as T from 'three';

const shell = new T.SphereGeometry(1, 24, 18);
const segment = new T.CylinderGeometry(1, 0.82, 1, 14);
const Y = new T.Vector3(0, 1, 0);
const cloth = new T.MeshStandardMaterial({ color: 0x283039, roughness: 0.91 });
const leather = new T.MeshStandardMaterial({ color: 0x181c22, roughness: 0.57 });
const protective = new T.MeshStandardMaterial({ color: 0x424952, roughness: 0.52 });
const bright = new T.MeshStandardMaterial({ color: 0xafbdc4, roughness: 0.53 });
const helmet = new T.MeshPhysicalMaterial({ color: 0xced2d0, metalness: 0.32, clearcoat: 1, roughness: 0.27 });
const visor = new T.MeshPhysicalMaterial({ color: 0x162735, metalness: 0.69, roughness: 0.13, clearcoat: 1 });

// The three contact points come from the individual bike. The C80 rider sits
// upright over the floorboard while the 820RR rider reaches forward to clip-ons.
export function seatedRider(fit, sport) {
  const group = new T.Group();
  group.name = 'Rider';
  const seat = new T.Vector3(...fit.seat);
  const hands = new T.Vector3(...fit.grip);
  const feet = new T.Vector3(...fit.foot);
  const hip = seat.clone().add(new T.Vector3(0, 0.09, 0));
  const shoulders = hip.clone().add(new T.Vector3(0, sport ? 0.34 : 0.46, sport ? -0.33 : -0.08));
  function oval(parent, position, size, material) {
    const part = new T.Mesh(shell, material);
    part.position.copy(position); part.scale.set(...size); parent.add(part); return part;
  }
  function limb(a, b, radius, material) {
    const part = new T.Mesh(segment, material), axis = b.clone().sub(a);
    part.position.copy(a).lerp(b, 0.5);
    part.scale.set(radius, axis.length(), radius);
    part.quaternion.setFromUnitVectors(Y, axis.normalize());
    group.add(part);
  }
  const torso = oval(group, hip.clone().lerp(shoulders, 0.52),
    [0.205, hip.distanceTo(shoulders) * 0.62, 0.12], cloth);
  torso.quaternion.setFromUnitVectors(Y, shoulders.clone().sub(hip).normalize());
  oval(group, hip, [0.166, 0.115, 0.14], leather);
  for (const side of [-1, 1]) {
    const shoulder = shoulders.clone(); shoulder.x += side * 0.177;
    const hand = hands.clone(); hand.x = side * Math.abs(hand.x);
    const elbow = shoulder.clone().lerp(hand, 0.53);
    elbow.x += side * 0.07; elbow.y -= sport ? 0.13 : 0.11; elbow.z += 0.075;
    oval(group, shoulder, [0.09, 0.091, 0.095], protective);
    limb(shoulder, elbow, 0.076, cloth); oval(group, elbow, [0.069, 0.071, 0.071], protective);
    limb(elbow, hand, 0.056, cloth); oval(group, hand, [0.052, 0.043, 0.072], leather);
    const thigh = hip.clone(); thigh.x += side * 0.11;
    const foot = feet.clone(); foot.x = side * Math.abs(foot.x);
    const knee = foot.clone().lerp(thigh, 0.48);
    knee.z -= sport ? 0.31 : 0.19; knee.x += side * 0.052; knee.y += 0.062;
    limb(thigh, knee, 0.103, leather); oval(group, knee, [0.091, 0.103, 0.091], protective);
    const ankle = foot.clone().add(new T.Vector3(0, 0.08, 0.045));
    limb(knee, ankle, 0.075, leather); oval(group, ankle, [0.066, 0.085, 0.067], leather);
    oval(group, foot.clone().add(new T.Vector3(0, 0.041, -0.042)), [0.064, 0.055, 0.13], leather);
    const stripe = shoulder.clone().lerp(elbow, 0.27); stripe.x += side * 0.055;
    oval(group, stripe, [0.026, 0.051, 0.058], bright);
  }
  const head = new T.Group();
  head.position.copy(shoulders).add(new T.Vector3(0, sport ? 0.17 : 0.2, sport ? -0.11 : -0.015));
  head.rotation.x = sport ? 0.10 : 0;
  group.add(head);
  oval(head, new T.Vector3(), [0.137, 0.155, 0.152], helmet);
  oval(head, new T.Vector3(0, 0.015, -0.079), [0.137, 0.071, 0.102], visor);
  oval(head, new T.Vector3(0, -0.075, -0.063), [0.117, 0.064, 0.115], helmet);
  oval(head, new T.Vector3(0, -0.07, -0.167), [0.062, 0.017, 0.013], leather);
  group.userData.helmet = head;
  return group;
}
