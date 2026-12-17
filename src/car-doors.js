import {
  BufferAttribute, BufferGeometry, DoubleSide, Float32BufferAttribute, Group,
  Matrix4, Mesh, MeshStandardMaterial, ShapeUtils, Vector2, Vector3,
} from 'three';
import { cockpitWheelFit } from './cockpit-wheel.js';

// Metres in the grounded, nose-forward vehicle frame used by instantiateCar.
// The H-point follows the seat pan. The steering hubs and the door pivots are
// measured on the individual GLBs, including the 812's rearward cockpit.
function cabin(hinge, seat, wheel, pivot, handle, ceiling, outside) {
  const innerHandle = [handle[0] + .17, wheel[1] - .025, wheel[2] + .12];
  return { hinge, seat, wheel, pivot, handle, innerHandle, ceiling, outside, side: -1 };
}
const cabins = {
  jesko: cabin('helix', [-.316,.321,-.125], [-.316,.704,-.430], [-.748,.550,-.617],
    [-.856,.830,.319], 1.083, [-1.53,0,.30]),
  sf90: cabin('swing', [-.344,.292,0], [-.344,.725,-.388], [-.813,.650,-.736],
    [-.889,.774,.322], 1.124, [-1.51,0,.35]),
  '812': cabin('swing', [-.395,.465,.332], [-.395,.906,.080], [-.879,.735,-.427],
    [-.970,.843,.670], 1.267, [-1.56,0,.65]),
  revuelto: cabin('scissor', [-.440,.367,-.045], [-.440,.755,-.490], [-.854,.695,-.917],
    [-.935,.769,.309], 1.218, [-1.54,0,.31]),
  f488: cabin('swing', [-.351,.368,.001], [-.351,.690,-.373], [-.825,.673,-.712],
    [-.947,.702,.398], 1.206, [-1.51,0,.40]),
  laferrari: cabin('butterfly', [-.324,.260,-.029], [-.324,.704,-.370], [-.706,.676,-.738],
    [-.867,.750,.315], 1.057, [-1.52,0,.31]),
  gt3: cabin('swing', [-.353,.349,.044], [-.340,.740,-.341], [-.790,.658,-.673],
    [-.869,.764,.401], 1.196, [-1.44,0,.43]),
  p918: cabin('swing', [-.334,.319,.025], [-.334,.753,-.386], [-.785,.673,-.695],
    [-.877,.734,.337], 1.26, [-1.49,0,.36]),
  senna: cabin('butterfly', [-.325,.304,-.038], [-.321,.725,-.519], [-.702,.749,-.740],
    [-.818,.747,.279], 1.177, [-1.48,0,.29]),
  p1: cabin('butterfly', [-.314,.257,-.078], [-.314,.706,-.462], [-.727,.675,-.706],
    [-.864,.716,.339], 1.082, [-1.50,0,.33]),
  veyron: cabin('swing', [-.390,.332,-.151], [-.390,.754,-.537], [-.861,.680,-.842],
    [-.939,.767,.277], 1.163, [-1.53,0,.30]),
  visiongt: cabin('scissor', [-.310,.338,-.032], [-.310,.760,-.400], [-.818,.677,-.995],
    [-.901,.735,.168], 1.149, [-1.63,0,.21]),
};

export function getDriverCabin(vehicle, id = vehicle.userData.modelId) {
  const fit = vehicle.userData.car?.driverCabin;
  const layout = fit ? cabin(fit.hinge, fit.seat, fit.wheel, fit.pivot, fit.handle, fit.ceiling, fit.outside) : cabins[id];
  if (!layout) return;
  const wheelFit = cockpitWheelFit(id);
  return { ...layout, wheel: wheelFit?.center ?? layout.wheel, wheelFit, modelId: id };
}

// A conventional front hinge yaws the leaf into the street. An inclined
// butterfly hinge raises the roof cut-out as well. The Jesko's linkage also
// carries the pivot outward and forward while its leaf swings vertically.
const hinges = {
  swing: { axis: new Vector3(0,-1,0), angle: 1.09 },
  scissor: { axis: new Vector3(-.976,-.193,.103).normalize(), angle: 1.39 },
  butterfly: { axis: new Vector3(-.784,-.495,.374).normalize(), angle: 1.37 },
  helix: { axis: new Vector3(-.981,-.139,.131).normalize(), angle: 1.52 },
};
let survey;
function loadDoorPanels() {
  return survey ??= fetch('assets/models/driver-doors.json?v=3')
    .then(response => {
      if (!response.ok) throw new Error('驾驶侧车门资料读取失败');
      return response.json();
    }).catch(error => { survey = null; throw error; });
}

function makePart(original, index) {
  const part = new BufferGeometry();
  for (const [key, attribute] of Object.entries(original.attributes))
    part.setAttribute(key, attribute);
  part.setIndex(new BufferAttribute(index, 1));
  part.boundingBox = original.boundingBox;
  part.boundingSphere = original.boundingSphere;
  return part;
}

// Each run addresses original triangles, including normals, UVs, paint, glass,
// rubber and the inside lining. The two index sets share the source attributes.
function splitPanel(original, description) {
  const [triangleCount, ...runs] = description;
  const index = original.index?.array;
  const count = index?.length ?? original.attributes.position.count;
  if (triangleCount * 3 !== count) throw new Error('车门资料与车模版本不匹配');
  const type = index?.constructor ?? (count > 65535 ? Uint32Array : Uint16Array);
  const partSize = runs.reduce((total, value, i) => total + (i % 2 ? value * 3 : 0), 0);
  const panel = new type(partSize), body = new type(count - partSize);
  let cursor = 0, doorCursor = 0, bodyCursor = 0;
  function copy(target, offset, end) {
    if (index) target.set(index.subarray(cursor, end), offset);
    else for (let i = cursor; i < end; i++) target[offset + i - cursor] = i;
    cursor = end;
  }
  for (let i = 0; i < runs.length; i += 2) {
    const start = runs[i] * 3, length = runs[i+1] * 3;
    const gap = start - cursor;
    copy(body, bodyCursor, start);
    bodyCursor += gap;
    copy(panel, doorCursor, start + length);
    doorCursor += length;
  }
  copy(body, bodyCursor, count);
  return { body: body.length ? makePart(original, body) : null, leaf: makePart(original, panel) };
}

// Two source models supplied the outer stamping and interior upholstery as open
// shells. Close their measured perimeter with the folded hem and inner backing.
function makeDoorLining(outline, pivot) {
  const positions = [], indices = [], shades = [];
  const layers = [0, .14, 1];
  for (const inset of layers) {
    const shade = inset === .14 ? .025 : .052;
    for (const [x, y, z] of outline) {
      const inner = Math.min(-.665, Math.max(x + .075, -.765));
      positions.push(x + (inner - x) * inset - pivot.x, y - pivot.y, z - pivot.z);
      shades.push(shade, shade * .94, shade * .88);
    }
  }
  const count = outline.length;
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    for (let row = 0; row < 2; row++) {
      const a = row * count;
      indices.push(a+i, a+j, a+i+count, a+j, a+j+count, a+i+count);
    }
  }
  const inside = outline.map(([,y,z]) => new Vector2(z,y));
  for (const face of ShapeUtils.triangulateShape(inside, []))
    for (const vertex of face) indices.push(2 * count + vertex);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(shades, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const lining = new Mesh(geometry, new MeshStandardMaterial({
    vertexColors: true, roughness: .79, metalness: .12, side: DoubleSide,
  }));
  lining.name = 'Door_inner_hem';
  return lining;
}

export async function createDriverDoor(vehicle, id = vehicle.userData.modelId) {
  const fit = getDriverCabin(vehicle, id);
  if (!fit) return null;
  const authoredDoor = vehicle.userData.car?.driverDoorNode;
  const source = authoredDoor ? vehicle.getObjectByName(authoredDoor) : vehicle;
  if (!source) throw new Error('车模缺少驾驶侧车门');
  const { panels: selection, edge } = authoredDoor ? {} : (await loadDoorPanels())[id];
  const pivot = new Vector3(...fit.pivot);
  const hinge = hinges[fit.hinge];
  const leaf = new Group();
  leaf.name = 'Driver_door';
  leaf.position.copy(pivot);
  leaf.updateMatrix();
  leaf.visible = false;
  vehicle.updateWorldMatrix(true, true);
  const relative = new Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z)
    .multiply(vehicle.matrixWorld.clone().invert());
  const parts = [];
  source.traverse(node => {
    const selected = selection?.[node.userData.carPrimitive];
    if (!node.isMesh || (!authoredDoor && !selected)) return;
    const original = node.geometry;
    const split = selected && splitPanel(original, selected);
    const moving = new Mesh(split ? split.leaf : original, node.material);
    moving.name = node.name;
    moving.castShadow = node.castShadow;
    moving.receiveShadow = node.receiveShadow;
    moving.renderOrder = node.renderOrder;
    moving.frustumCulled = false;
    moving.matrixAutoUpdate = false;
    moving.matrix.multiplyMatrices(relative, node.matrixWorld);
    leaf.add(moving);
    parts.push({node, original, body: split?.body, doorGeometry: split?.leaf, visible: node.visible});
  });
  if (!parts.length || (selection && parts.length !== Object.keys(selection).length)) throw new Error('车门原始部件不齐全');
  const lining = edge && makeDoorLining(edge, pivot);
  if (lining) leaf.add(lining);
  vehicle.add(leaf);
  let open = false;
  function setOpen(value) {
    const t = Math.max(0, Math.min(1, value));
    if (open !== (t > 0)) {
      open = t > 0;
      leaf.visible = open;
      for (const part of parts) {
        part.node.geometry = open && part.body ? part.body : part.original;
        part.node.visible = part.visible && (!open || !!part.body);
      }
    }
    leaf.quaternion.setFromAxisAngle(hinge.axis, hinge.angle * t);
    leaf.position.copy(pivot);
    if (fit.hinge === 'helix') {
      leaf.position.x -= .30 * Math.sin(t * Math.PI / 2);
      leaf.position.y += .095 * t;
      leaf.position.z -= .105 * t;
    }
    leaf.updateMatrix();
  }
  return {
    ...fit, setOpen,
    getHandlePosition(out, inside = false) {
      return out.fromArray(inside ? fit.innerHandle : fit.handle).sub(pivot).applyMatrix4(leaf.matrix);
    },
    dispose() {
      setOpen(0);
      leaf.removeFromParent();
      if (lining) {
        lining.geometry.dispose();
        lining.material.dispose();
      }
      for (const {body, doorGeometry} of parts) {
        for (const geometry of [body, doorGeometry]) {
          if (!geometry) continue;
          // The car cache owns the shared vertex buffers, while this rig owns
          // only its index buffers and vertex-array bindings.
          geometry.attributes = {};
          geometry.dispose();
        }
      }
    },
  };
}
