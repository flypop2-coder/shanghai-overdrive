import { MathUtils } from 'three';

// Sections of the shipped GLBs with the driver door open. Floor below
// the pedals, top of the sill, its inner/outer X extents and crossing Z.
const sections = {
  '812':     [.224,.373,.65,.92, .25],
  su7:       [.217,.380,.70,.94,-.12],
  gt3:       [.294,.446,.62,.92,-.01],
  p1:        [.151,.370,.57,.80,-.02],
  chiron:    [.210,.398,.60,1.02,-.40],
  f488:      [.294,.297,.59,1.02,-.18],
  jesko:     [.280,.330,.57,1.00,-.12],
  laferrari: [.160,.367,.53,.90,-.05],
  p918:      [.176,.410,.58,.92,-.15],
  revuelto:  [.244,.414,.61,.96,-.22],
  senna:     [.168,.526,.56,.94,-.06],
  sf90:      [.182,.303,.62,.94,-.18],
  veyron:    [.186,.365,.70,.96,-.33],
  visiongt:  [.410,.390,.54,1.08,-.21],
  zonda:     [.178,.345,.56,.92,-.25],
};

// All landmarks are in the grounded vehicle frame, in metres. Support
// points give the height of the sole below the ankle, not the ankle joint.
export function pedalSupport(out, leg, floor, leftPedal = -.132) {
  return out.set(leg === 0 ? leftPedal : .132, floor + .018, leg === 0 ? -.535 : -.615);
}

export function doorwayPassage(door, width) {
  if (sections[door.modelId]) {
    const [floor, sill, inner, outer, z] = sections[door.modelId];
    const leftPedal = Math.max(-.132, -inner + .115 - door.seat[0]);
    return {floor, sill, inner, outer, z, leftPedal};
  }
  const [x, y, z] = door.seat;
  const front = door.pivot?.[2] ?? z - .68;
  const back = door.handle?.[2] ?? z + .35;
  return {
    floor: door.floorHeight ?? Math.max(.14, y - .18),
    sill: door.sillHeight ?? y + .11,
    inner: Math.max(Math.abs(x) + .17, width * .33),
    outer: width * .47,
    z: MathUtils.lerp(front, back, .61),
  };
}

export function footThroughDoor(out, door, passage, landing, leg, t) {
  const near = (leg === 0) === (door.side < 0);
  const drawBack = MathUtils.smoothstep(t, near ? .23 : .335, near ? .355 : .465);
  const lift = MathUtils.smoothstep(t, near ? .28 : .405, near ? .385 : .51);
  const cross = MathUtils.smoothstep(t, near ? .365 : .49, near ? .505 : .64);
  const plant = MathUtils.smoothstep(t, near ? .50 : .635, near ? .60 : .735);
  pedalSupport(out, leg, passage.floor, passage.leftPedal);
  const [sx, , sz] = door.seat;
  const inside = door.side * (passage.inner - .20);
  const outside = door.side * (passage.outer + .21);
  const z = passage.z + (near ? .02 : -.06);
  out.x = MathUtils.lerp(out.x + sx, inside, lift) + (outside - inside) * cross;
  // Fold below the column first. Keeping the ankle forward of the hip
  // until it swings out leaves room between the thigh and calf.
  const tuckedZ = Math.min(z, sz - .36);
  out.z = MathUtils.lerp(out.z + sz, tuckedZ, drawBack) + (z - tuckedZ) * cross;
  out.y = MathUtils.lerp(out.y, passage.sill + .075, lift);
  return out.lerp(landing, plant);
}
