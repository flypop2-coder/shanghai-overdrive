import { Color } from 'three';

// Colours on the steelwork and the underside are reflected floodlight. The
// illuminated lenses and the road lighting keep their own constant output.
const programs = {
  'garden-steel': ['#ffcc8c', '#ff6956', '#83acff', '#e8ebe5'],
  'zhapu-soffit': ['#e2efa0', '#98d7f7', '#f6b0a5', '#cfb8f4'],
};
for (const key of Object.keys(programs)) programs[key] = programs[key].map(color => new Color(color));

export function bridgeFloodlight(source) {
  const colors = programs[source.userData.suzhouFloodlight];
  const material = source.clone();
  const gain = Math.max(source.emissive.r, source.emissive.g, source.emissive.b);
  // All members share a wall clock so adjacent sectors and returning players
  // see the same cue. Crossfades hold brightness even when traversing the bridge.
  material.onBeforeRender = () => {
    const cue = performance.now() / 16000;
    const i = Math.floor(cue) % colors.length;
    const t = Math.min(1, Math.max(0, (cue % 1 - .65) / .35));
    material.emissive.lerpColors(colors[i], colors[(i + 1) % colors.length], t*t*(3-2*t)).multiplyScalar(gain);
  };
  return material;
}
