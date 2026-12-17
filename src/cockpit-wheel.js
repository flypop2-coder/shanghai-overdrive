import { Box3, BufferAttribute, BufferGeometry, Group, Matrix4, Sphere, Vector3 } from 'three';
import survey from './cockpit-wheel-data.json' with { type: 'json' };
import { steeringGripAngle } from './cockpit-steering.js';

// Grounded vehicle coordinates in metres. The axis faces the driver, and each
// grip lies on this particular model's rim in its neutral steering position.
export function cockpitWheelFit(id) {
  return survey[id]?.fit;
}

function indexedGeometry(source, indices) {
  const geometry = new BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes))
    geometry.setAttribute(name, attribute);
  geometry.setIndex(new BufferAttribute(indices, 1));
  return geometry;
}

function separateWheelPart(node, runs) {
  if (runs.length === 1) {
    node.userData.cockpitWheelPart = node.userData.carPrimitive;
    delete node.userData.carPrimitive;
    return;
  }

  // The door survey uses face numbers from the original GLB. Leave zero-area
  // faces in these slots so both mechanisms can share one dashboard primitive.
  const source = node.geometry;
  const count = runs[0] * 3;
  const Index = source.index?.array.constructor ??
    (source.attributes.position.count > 65535 ? Uint32Array : Uint16Array);
  const fixed = source.index ? source.index.array.slice() : Index.from({length: count}, (_, i) => i);
  let movingCount = 0;
  for (let i = 2; i < runs.length; i += 2) movingCount += runs[i] * 3;
  const moving = new Index(movingCount);
  let offset = 0;
  for (let i = 1; i < runs.length; i += 2) {
    const start = runs[i] * 3, end = start + runs[i + 1] * 3;
    moving.set(fixed.subarray(start, end), offset);
    fixed.fill(0, start, end);
    offset += end - start;
  }

  const part = node.clone(false);
  part.userData.cockpitWheelPart = node.userData.carPrimitive;
  delete part.userData.carPrimitive;
  part.geometry = indexedGeometry(source, moving);
  // POSITION may also contain the entire body. Only the wheel moves on its
  // hinge, so its local bounds must cover just the vertices it references.
  const bounds = new Box3(), point = new Vector3();
  for (const i of moving) bounds.expandByPoint(point.fromBufferAttribute(source.attributes.position, i));
  part.geometry.boundingBox = bounds;
  part.geometry.boundingSphere = bounds.getBoundingSphere(new Sphere());
  node.parent.add(part);
  node.geometry = indexedGeometry(source, fixed);
  node.geometry.boundingBox = source.boundingBox;
  node.geometry.boundingSphere = source.boundingSphere;
  if (movingCount === count) node.visible = false;
}

// A primitive is either a complete wheel component ([faceCount]) or contains
// specific runs ([faceCount, start, length, ...]). Validate the complete set
// before touching a model, so replacing the GLB cannot animate half a wheel.
export function prepareCockpitWheel(scene, id) {
  const description = survey[id];
  if (!description) return;
  const parts = new Map();
  let valid = true;
  scene.traverse(node => {
    const key = node.userData.carPrimitive, runs = description.primitives[key];
    if (!node.isMesh || !runs) return;
    const count = node.geometry.index?.count ?? node.geometry.attributes.position.count;
    if (runs[0] * 3 !== count || parts.has(key)) valid = false;
    parts.set(key, node);
  });
  if (!valid || parts.size !== Object.keys(description.primitives).length) return;
  for (const [key, node] of parts) separateWheelPart(node, description.primitives[key]);
  return description.fit;
}

export function mountCockpitWheel(root, fit) {
  if (!fit) return;
  const parts = [];
  root.traverse(node => {
    if (node.userData.cockpitWheelPart) parts.push(node);
  });
  const pivot = new Group();
  pivot.name = 'Cockpit_steering_wheel';
  pivot.position.fromArray(fit.center);
  root.add(pivot);
  root.updateWorldMatrix(true, true);
  const inverse = new Matrix4().copy(pivot.matrixWorld).invert();
  for (const part of parts) {
    // Keep baked rotations, axis reflections and non-uniform quantization
    // scales intact. Decomposing this relative matrix can shear the rim.
    part.matrix.multiplyMatrices(inverse, part.matrixWorld);
    part.matrixAutoUpdate = false;
    pivot.add(part);
  }
  return { pivot, axis: new Vector3(...fit.axis).normalize() };
}

export function turnCockpitWheel(wheel, frontAngle) {
  if (wheel) wheel.pivot.quaternion.setFromAxisAngle(wheel.axis, -steeringGripAngle(frontAngle));
}
