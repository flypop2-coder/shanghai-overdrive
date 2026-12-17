// City XZ is measured in metres from the Shanghai survey origin. In the home
// garage, -Z faces the river and +Z faces the vehicle shutter.
const origin = [316, -2721];
const rotationY = 174.84 * Math.PI / 180;
const cos = Math.cos(rotationY), sin = Math.sin(rotationY);
const floorY = 0.12;
export const garageModelURL = 'assets/models/north-bund-garage.glb?v=171c99ff017b';

export function garageToWorld(x, z) {
  return [origin[0] + cos * x + sin * z, origin[1] - sin * x + cos * z];
}

export function garageToLocal(x, z) {
  const dx = x - origin[0], dz = z - origin[1];
  return [cos * dx - sin * dz, sin * dx + cos * dz];
}

// Rectangles throughout are [left, minZ, right, maxZ] in garage coordinates.
const room = [-10.14, -9.16, 10.14, 10.79];
const door = { left: -5.85, right: 3.25, z: 11.20, height: 4.02 };
const parkingLocal = [-0.8, -3.25];
const roadConnection = [316.82, -2744.82];
const threshold = garageToWorld((door.left + door.right) / 2, door.z);
const parking = garageToWorld(...parkingLocal);
const driveway = [
  roadConnection, [318.15, -2740.55], [318.65, -2736.10], threshold,
  garageToWorld(-1.30, 6.80), garageToWorld(-1.23, 0.70), parking,
];

function box(name, local, low, high) {
  const [x0, z0, x1, z1] = local;
  const ring = [
    garageToWorld(x0, z0), garageToWorld(x1, z0),
    garageToWorld(x1, z1), garageToWorld(x0, z1),
  ];
  return { name, local, ring, base: floorY + low, top: floorY + high };
}

// Separate spans keep the open doorway traversable. The physical glass, sill,
// raised door, and workshop equipment also bound walking and camera movement.
export const garageWalls = [
  box('window', [-10.67, -9.71, 10.67, -9.29], 0, 5.73),
  box('left-wall', [-10.67, -9.50, -10.14, 11.20], 0, 5.73),
  box('right-wall', [10.14, -9.50, 10.67, 11.20], 0, 5.73),
  box('left-jamb', [-10.67, 10.60, door.left, 11.26], 0, 5.73),
  box('right-jamb', [door.right, 10.60, 10.67, 11.26], 0, 5.73),
  box('door-head', [door.left, 10.15, door.right, 11.26], door.height, 5.73),
  box('raised-door', [door.left, 6.54, door.right, 10.54], 4.02, 4.17),
  box('roof', [-10.75, -9.76, 10.75, 11.33], 5.71, 6.08),
  box('roof-plant', [6.29, -3.31, 8.63, 0.64], 6.02, 7.03),
  box('tyre-rack', [-9.35, -4.49, -8.38, -0.53], 0, 2.55),
  box('rolling-chest', [3.70, -6.98, 5.07, -6.22], 0, 1.19),
  box('equipment-rack', [7.99, 3.34, 9.40, 7.47], 0, 2.95),
  box('workbench', [4.05, -9.10, 9.01, -8.10], 0, 1.12),
  box('charger', [-10.10, 3.26, -9.49, 4.6], 0.57, 1.64),
  box('quay-rail', [-12.03, -13.42, 12.03, -13.35], -0.17, 0.72),
];

export function garageContains(x, z) {
  const [lx, lz] = garageToLocal(x, z);
  return lx >= room[0] && lx <= room[2] && lz >= room[1] && lz <= room[3];
}

export function garageInteriorAt(x, y, z) {
  if (y < floorY - .001 || y >= floorY + 5.71 ||
      Math.abs(x-origin[0]) > 17 || Math.abs(z-origin[1]) > 14) return false;
  const [lx, lz] = garageToLocal(x, z);
  if (lz >= -9.29 && lz <= room[3]) return lx >= room[0] && lx <= room[2];
  return lz > room[3] && lz <= door.z && lx >= door.left && lx <= door.right && y < floorY + door.height;
}

export const northBundGarageSite = {
  id: 'north-bund-garage',
  name: '北外滩车库',
  origin, rotationY, floorY, room, door, parkingLocal, parking, threshold,
  roadConnection, street: '高阳路', osmWay: 39688963,
  driveway, drivewayWidth: 9.10,
  // The first four driveway points are outdoors. The floor is flush inside
  // the shutter. The remainder follows the centre of the turntable.
  outdoorDriveway: driveway.slice(0, 4),
  // Vehicle forward is [sin(heading), -cos(heading)] in the race simulation.
  parkingHeading: -rotationY,
  windowBearing: 185.16,
  camera: { bounds: [-9.84, -8.92, 9.84, 10.50], minY: 0.44, maxY: 4.54 },
  walls: garageWalls,
  originalViewpoint: [335.0, -2757.9],
  source: {
    access: 'https://www.openstreetmap.org/way/39688963',
    waterfront: 'https://www.shhk.gov.cn/xwzx/002008/002008040/20230515/fc34b1b5-4f5d-44a7-93da-bed5ae892148.html',
    view: 'https://www.shhk.gov.cn/xwzx/002008/002008040/20221128/202cdc49-f400-4d16-b86c-6bdef99be486.html',
    aerial: 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9',
  },
};
