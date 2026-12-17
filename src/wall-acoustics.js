// Representative energy absorption at 125 and 4000 Hz (OSHA Technical Manual
// III:5, Table V-2). A specular pressure coefficient is sqrt(1 - absorption).
function hardSurface(low, high) {
  return {pressure:Math.sqrt(1-low), shelfDb:10*Math.log10((1-high)/(1-low))};
}

const masonry = hardSurface(.03,.07);
const slab = hardSurface(.01,.02);
const glazing = hardSurface(.18,.02);

export function wallResponse(hit) {
  const material = hit.facet?.surface.material;
  if (hit.kind !== 'facade' || material === 'slab') return slab;
  return material === 'glass' ? glazing : masonry;
}
