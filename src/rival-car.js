import { Group, Mesh, Vector2, Vector3 } from 'three';
import { carMaterial, readFleetFile } from './wukang-show-cars.js';
import { createCar, metadata, releaseCar, spinWheels } from './models.js';

const library = new Map();
let detailedCount = 0;

// Keep the two compact meshes once per distinct model. The body, glass, rubber
// and lights are baked from that particular garage car, with its real axle positions.
async function acquire(id) {
  let entry = library.get(id);
  if (!entry) {
    const source = fetch('assets/streets/hengfu/show-cars/' + id + '.bin.gz?v=race1')
      .then(async response => {
        if (!response.ok) throw Error('训练场车模读取失败 ' + id);
        return readFleetFile(new Uint8Array(await response.arrayBuffer()));
      });
    entry = {source, users:0};
    library.set(id, entry);
  }
  entry.users++;
  try { return await entry.source; }
  catch (error) { release(id); throw error; }
}
function release(id) {
  const entry = library.get(id);
  if (--entry.users) return;
  library.delete(id);
  entry.source.then(({geometries}) => geometries.forEach(geo => geo.dispose()), () => {});
}

export async function createRivalCar(id, probes) {
  const meta = await metadata(id);
  const source = await acquire(id);
  const spin = new Vector2(0, 1), material = carMaterial(spin);
  const mesh = new Mesh(source.geometries[0], material);
  mesh.name = '训练场 · ' + meta.vehicle;
  const root = new Group();
  root.add(mesh);
  // A nearby overtake can expose the full cockpit and the steerable front
  // wheels. Limit concurrent high-detail cars as well as outstanding decodes.
  let detail, loading = false, closed = false, disabled = false, distance = Infinity;
  let phase = 0, streetLight = true;
  const rig = root.userData.car = {
    dimensions:new Vector3(source.width, meta.dimensionsMeters.height, source.length),
    axles:{ wheelbase:source.rearZ-source.frontZ, rearZ:source.rearZ },
    driverCabin:meta.driverCabin,
    spin(speed, angle, dt) {
      phase = (phase - speed * dt / source.radius) % (2 * Math.PI);
      spin.set(Math.sin(phase), Math.cos(phase));
      if (detail) spinWheels(detail, speed, angle, dt);
    },
  };
  if (probes) root.userData.streetPair = new Vector3();
  root.userData.setStreetReflections = enabled => {
    streetLight = enabled;
    detail?.userData.setStreetReflections?.(enabled);
  };
  function dropDetail() {
    if (!detail) return;
    detail.removeFromParent();
    releaseCar(detail);
    detail = null;
    detailedCount--;
    mesh.visible = true;
  }
  async function loadDetail() {
    loading = true;
    detailedCount++;
    try {
      const car = await createCar(id, probes);
      if (closed || distance > 22) {
        releaseCar(car);
        detailedCount--;
        return;
      }
      detail = car;
      detail.userData.setStreetReflections?.(streetLight);
      root.add(detail);
      mesh.visible = false;
    } catch {
      // The packed exterior stays usable if the optional original cannot load.
      disabled = true;
      detailedCount--;
    } finally { loading = false; }
  }
  root.userData.rivalDistance = metres => {
    distance = metres;
    if (distance > 22) dropDetail();
    if (distance < 14 && !detail && !loading && !disabled && detailedCount < 2) void loadDetail();
    if (detail && probes) detail.userData.streetPair.copy(root.userData.streetPair);
    if (rig.occupant) rig.occupant.visible = distance < 26;
    // A small hysteresis band avoids alternating LOD on a close-follow camera.
    if (distance > 49) mesh.geometry = source.geometries[1];
    else if (distance < 43) mesh.geometry = source.geometries[0];
  };
  root.userData.releaseRival = () => {
    if (closed) return;
    closed = true;
    dropDetail();
    material.dispose();
    release(id);
  };
  return root;
}
