import * as T from 'three';

// Road and building vertices stay in their surveyed frames. Bake local
// transforms once while leaving world matrices under Three's parent updates.
export function staticScenery(root) {
  root.traverse(node => {
    if (node.matrixAutoUpdate) {
      node.updateMatrix();
      node.matrixAutoUpdate = false;
    }
  });
  root.addEventListener('added', markPlacement);
  return root;
}

function markPlacement(event) {
  event.target.matrixWorldNeedsUpdate = true;
}

export const WHITE = [1, 1, 1];
export const UV = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
export function linear(hex) {
  const c = new T.Color(hex);
  return [c.r, c.g, c.b];
}
export class Batch {
  constructor() {
    this.p = [];
    this.c = [];
    this.uv = [];
  }
  tri(a, b, c, col = WHITE, u = UV[0], v = UV[1], w = UV[2]) {
    this.p.push(...a, ...b, ...c);
    this.c.push(...col, ...col, ...col);
    this.uv.push(...u, ...v, ...w);
  }
  quad(a, b, c, d, col = WHITE, uv = UV) {
    this.tri(a, b, c, col, uv[0], uv[1], uv[2]);
    this.tri(a, c, d, col, uv[0], uv[2], uv[3]);
  }
  mesh(material) {
    if (!this.p.length) return null;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return new T.Mesh(g, material);
  }
}
// Each polygon has its own outer contour and may contain courtyard rings.
export function flat(batch, ring, height, color, holes = []) {
  if (ring.length < 3) return;
  const vectors = (points) => points.map(([x, z]) => new T.Vector2(x, z));
  const vertices = [ring, ...holes].flat();
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(
    vectors(ring),
    holes.map(vectors),
  )) {
    const at = (index) => [vertices[index][0], height, vertices[index][1]];
    batch.tri(at(k), at(j), at(i), color);
  }
}
export function meshInto(root, batch, material) {
  const m = batch.mesh(material);
  if (m) root.add(m);
  return m;
}
