import { Box3, Matrix4, Vector3 } from 'three';
import jingan from './jingan-wall-registration.json' with {type:'json'};
import registration from './hengfu-wall-registration.json' with {type:'json'};

const districtAssets = new Set(jingan.assets);
const offsets = new Map();
for (const [dx,dz,keys] of jingan.groups) {
  const displacement = [dx,dz];
  for (const key of keys) offsets.set(key,displacement);
}

function overlaps(box, bounds) {
  return bounds && box.max.x >= bounds[0] && box.max.z >= bounds[1]
    && box.min.x <= bounds[2] && box.min.z <= bounds[3];
}

// The native district and its streamed model share original authored vertex
// buffers. Apply the same surveyed corner correction after either is decoded.
export function registerStreetWalls(scene, url) {
  const path = url.split('?')[0];
  const record = registration[path];
  const district = districtAssets.has(path);
  if (!record && !district) return scene;
  const box = new Box3(), point = new Vector3(), inverse = new Matrix4();
  scene.updateMatrixWorld(true);
  scene.traverse(part => {
    if (!part.isMesh) return;
    const g = part.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    box.copy(g.boundingBox).applyMatrix4(part.matrixWorld);
    if (!overlaps(box,record?.bounds) && !(district && overlaps(box,jingan.bounds))) return;
    const positions = g.attributes.position;
    inverse.copy(part.matrixWorld).invert();
    let changed = false;
    for (let i=0;i<positions.count;i++) {
      point.fromBufferAttribute(positions,i).applyMatrix4(part.matrixWorld);
      const key = Math.round(point.x*100)+','+Math.round(point.z*100);
      const target = record?.points[key];
      const shift = district && offsets.get(key);
      if (!target && !shift) continue;
      if (target) point.set(target[0],point.y,target[1]);
      if (shift) {
        point.x += shift[0];
        point.z += shift[1];
      }
      point.applyMatrix4(inverse);
      positions.setXYZ(i,point.x,point.y,point.z);
      changed = true;
    }
    if (changed) {
      positions.needsUpdate = true;
      g.computeBoundingBox();
      g.computeBoundingSphere();
    }
  });
  return scene;
}
