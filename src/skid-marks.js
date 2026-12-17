import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  ShaderMaterial,
  Vector3,
} from 'three';

// A pair of rubber strips per sample, recycled in a single draw call.
export function createSkidMarks() {
  const capacity = 180,
    verticesPerPair = 12;
  const points = new BufferAttribute(
    new Float32Array(capacity * verticesPerPair * 3),
    3,
  ).setUsage(DynamicDrawUsage);
  const trail = new BufferAttribute(
    new Float32Array(capacity * verticesPerPair * 2),
    2,
  ).setUsage(DynamicDrawUsage);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', points);
  geometry.setAttribute('trail', trail);
  geometry.setDrawRange(0, 0);
  const material = new ShaderMaterial({
    uniforms: { now: { value: 0 } },
    vertexShader: `attribute vec2 trail;
      varying vec2 mark;
      void main() { mark = trail; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float now; varying vec2 mark;
      void main() {
        float density = (1.0 - smoothstep(2.5, 5.0, now - mark.x)) * (1.0 - smoothstep(0.5, 1.0, abs(mark.y)));
        gl_FragColor = vec4(0.018, 0.022, 0.026, 0.64 * density);
      }`,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  material.forceSinglePass = true;
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  const current = Array.from({ length: 4 }, () => new Vector3());
  const previous = current.map((p) => p.clone());
  let connected = false,
    pairs = 0,
    index = 0,
    lastMark = -Infinity;
  function update(race, time) {
    const car = race.player;
    material.uniforms.now.value = time;
    mesh.visible = time - lastMark < 5;
    if (!race.drifting || Math.abs(car.rearSlip) < 0.08) {
      connected = false;
      return;
    }
    const sin = Math.sin(car.heading),
      cos = Math.cos(car.heading);
    for (let i = 0; i < 4; i++) {
      const halfWidth = car.car.twoWheeler ? (i < 2 ? 0.065 : 0) : 0.14;
      const x = (i < 2 ? -1 : 1) * car.axles.rearHalfTrack +
        (i % 2 ? halfWidth : -halfWidth);
      const dx = -sin * car.axles.rearZ + cos * x;
      const dz = cos * car.axles.rearZ + sin * x;
      const height =
        car.road.y + car.road.grade * (dx * car.road.tx + dz * car.road.tz);
      current[i].set(car.x + dx, height + 0.048, car.z + dz);
    }
    if (connected) {
      const gap = current[0].distanceTo(previous[0]);
      if (gap < 0.48) return;
      if (gap < 13) {
        let v = index * verticesPerPair;
        for (const side of [0, 2]) {
          for (const corner of [0, 2, 1, 1, 2, 3]) {
            const edge = corner % 2;
            const p = (corner < 2 ? previous : current)[side + edge];
            points.setXYZ(v, p.x, p.y, p.z);
            trail.setXY(v++, time, edge ? 1 : -1);
          }
        }
        index = (index + 1) % capacity;
        pairs = Math.min(capacity, pairs + 1);
        geometry.setDrawRange(0, pairs * verticesPerPair);
        points.needsUpdate = trail.needsUpdate = true;
        lastMark = time;
        mesh.visible = true;
      }
    }
    for (let i = 0; i < 4; i++) previous[i].copy(current[i]);
    connected = true;
  }
  return {
    mesh,
    update,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
