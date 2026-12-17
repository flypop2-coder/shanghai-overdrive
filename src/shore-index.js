export function createBankSampler(paths,cutoff,cell=192) {
  const cells = new Map();
  for (const [river, points, widths] of paths) {
    for (let i = 1; i < points.length; i++) {
      const [x,z] = points[i-1], dx = points[i][0]-x, dz = points[i][1]-z;
      const length = Math.hypot(dx,dz);
      if (!length) continue;
      const segment = {x,z,dx,dz,length,river,width:widths?.[i-1]};
      const left = Math.floor((Math.min(x,x+dx)-cutoff)/cell);
      const right = Math.floor((Math.max(x,x+dx)+cutoff)/cell);
      const top = Math.floor((Math.min(z,z+dz)-cutoff)/cell);
      const bottom = Math.floor((Math.max(z,z+dz)+cutoff)/cell);
      for (let ix=left; ix<=right; ix++) for (let iz=top; iz<=bottom; iz++) {
        const key=ix+','+iz;
        if (!cells.has(key)) cells.set(key,[]);
        cells.get(key).push(segment);
      }
    }
  }

  // The estimator follows the camera, including while walking or orbiting a car.
  // Only real bank segments are indexed. An edge between two water tiles is silent.
  return function sampleShore({x,z}) {
    const candidates=cells.get(Math.floor(x/cell)+','+Math.floor(z/cell));
    if (!candidates) return null;
    let best = cutoff*cutoff, nearest, bx, bz;
    for (const s of candidates) {
      const t=Math.max(0, Math.min(1, ((x-s.x)*s.dx+(z-s.z)*s.dz)/(s.length*s.length)));
      const px=s.x+t*s.dx, pz=s.z+t*s.dz;
      const d=(px-x)**2+(pz-z)**2;
      if (d<best) {best=d;nearest=s;bx=px;bz=pz;}
    }
    if (!nearest) return null;
    return {distance:Math.sqrt(best),x:bx,z:bz,tx:nearest.dx/nearest.length,tz:nearest.dz/nearest.length,
      river:nearest.river,width:nearest.width || undefined,waterY:-.23};
  };
}
