import { sampleBundShore, southBundDeckHeight, southBundDeckGrade } from './bund-shore.js';

// Keep the same upper pavement surface as the rendered city, including where
// two sidewalk tiles overlap. A small spatial grid bounds the per-foot work.
export function createBundGround({ vertices, triangles, flat }) {
  const cells = new Map(),
    size = 16;
  const cellKey = (x, z) => (x + 16384) * 32768 + z + 16384;
  for (let i = 0; i < triangles.length; i += 3) {
    const a = 3 * triangles[i],
      b = 3 * triangles[i + 1],
      c = 3 * triangles[i + 2];
    const x = vertices[a],
      y = vertices[a + 1],
      z = vertices[a + 2];
    const bx = vertices[b] - x,
      bz = vertices[b + 2] - z,
      cx = vertices[c] - x,
      cz = vertices[c + 2] - z;
    const det = bx * cz - bz * cx;
    if (Math.abs(det) < 1e-7) continue;
    const by = vertices[b + 1] - y,
      cy = vertices[c + 1] - y;
    const tri = {
      x,
      y,
      z,
      bx,
      bz,
      cx,
      cz,
      inverse: 1 / det,
      gx: (by * cz - cy * bz) / det,
      gz: (bx * cy - cx * by) / det,
      edgeU: Math.abs(det) / Math.hypot(cx, cz),
      edgeV: Math.abs(det) / Math.hypot(bx, bz),
      edgeW: Math.abs(det) / Math.hypot(bx - cx, bz - cz),
    };
    const xmin = Math.floor((x + Math.min(0, bx, cx) - 0.001) / size),
      xmax = Math.floor((x + Math.max(0, bx, cx) + 0.001) / size);
    const zmin = Math.floor((z + Math.min(0, bz, cz) - 0.001) / size),
      zmax = Math.floor((z + Math.max(0, bz, cz) + 0.001) / size);
    for (let ix = xmin; ix <= xmax; ix++)
      for (let iz = zmin; iz <= zmax; iz++) {
        const key = cellKey(ix, iz);
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(tri);
      }
  }
  return function height(layer, x, z, fallback, slope) {
    if (slope) slope.gx = slope.gz = 0;
    if (layer === 'waterfront-upper' && x < -500 && z > -1750 && z < -945) {
      // These upper-level crowd paths share the floodwall crest down to the ferry approach.
      if (z < -1034) return 4.03;
      const bank = sampleBundShore({x,z});
      if (bank) {
        if (slope) {
          const grade=southBundDeckGrade(bank.z);
          slope.gx = grade*bank.tz*bank.tx;
          slope.gz = grade*bank.tz*bank.tz;
        }
        return southBundDeckHeight(bank.z);
      }
    }
    if (flat[layer] !== undefined) return flat[layer];
    const cell = cells.get(cellKey(Math.floor(x / size), Math.floor(z / size)));
    if (!cell) return fallback;
    let surface = null,
      height = -Infinity,
      seam = 0.001,
      seamTriangle = null;
    for (const tri of cell) {
      const dx = x - tri.x,
        dz = z - tri.z;
      const u = (dx * tri.cz - dz * tri.cx) * tri.inverse,
        v = (tri.bx * dz - tri.bz * dx) * tri.inverse,
        w = 1 - u - v;
      if (Math.min(u, v, w) >= -1e-10) {
        const y = tri.y + dx * tri.gx + dz * tri.gz;
        if (y > height) {
          surface = tri;
          height = y;
        }
      } else if (!surface) {
        const miss = Math.max(-u * tri.edgeU, -v * tri.edgeV, -w * tri.edgeW);
        if (miss < seam) {
          seam = miss;
          seamTriangle = tri;
        }
      }
    }
    surface ??= seamTriangle;
    if (!surface) return fallback;
    if (slope) {
      const factor = Math.min(1, 0.23 / Math.max(0.0001, Math.hypot(surface.gx, surface.gz)));
      slope.gx = surface.gx * factor;
      slope.gz = surface.gz * factor;
    }
    return surface.y + (x - surface.x) * surface.gx + (z - surface.z) * surface.gz;
  };
}
