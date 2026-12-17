import * as T from 'three';

// Dry, traffic-worn thermoplastic. The nominal colour is an albedo for
// the scene lights; the fine aggregate is averaged by mipmaps at distance.
export const laneWhite = 0xb1b0a8;
export const crossingWhite = 0xaaa9a2;
export const centerYellow = 0xc4a257;

export function roadPaintMaterial() {
  const size = 64, bytes = new Uint8Array(size * size * 4);
  let seed = 7319;
  for (let i = 0; i < bytes.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const value = seed % 19 === 0 ? 126 : 217 + (seed % 37);
    bytes.set([value,value,value,255], i);
  }
  const map = new T.DataTexture(bytes, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  const material = new T.MeshLambertMaterial({
    map, vertexColors: true, side: T.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\n vMapUv = (modelMatrix * vec4(position, 1.)).xz * 1.25;');
  };
  material.addEventListener('dispose', () => map.dispose());
  return material;
}

// Clear limits are in metres along the centre stroke. Survey fits contain
// [pitch, first centre, lateral drift per metre of crossing depth].
export function crosswalkBars(batch, x, z, xx, zz, depth, height, color, gap, fit) {
  const dx = xx - x, dz = zz - z, length = Math.hypot(dx,dz);
  const width = .4;
  if (length < width) return;
  const pitch = fit?.[0] ?? 1;
  const count = Math.max(1,Math.floor((length-width)/pitch)+1);
  const center = fit?.[1] ?? (length-(count-1)*pitch)/2;
  const offset = (fit?.[2] ?? 0) * depth/2;
  const extent = Math.abs(offset)+width/2;
  const bands = gap ? [[0,gap[0]],[gap[1],length]] : [[0,length]];
  const point = (t, side) => [x+(dx*t-side*dz*depth/2)/length,height,z+(dz*t+side*dx*depth/2)/length];
  for (let mid = fit ? center+Math.floor((-extent-center)/pitch)*pitch : center; mid < length+extent; mid+=pitch) {
    for (const [lo,hi] of bands) {
      if (mid+extent <= lo || mid-extent >= hi) continue;
      const clamp = t => Math.min(hi,Math.max(lo,t));
      const a=clamp(mid-width/2-offset), b=clamp(mid+width/2-offset);
      const c=clamp(mid+width/2+offset), d=clamp(mid-width/2+offset);
      batch.quad(point(a,-1),point(b,-1),point(c,1),point(d,1),color);
    }
  }
}
