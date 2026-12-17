// First-order image sources on the streamed collision geometry, in world metres.
// A point on an early return lies inside an ellipsoid with foci at car and ear.
const excess = 150, traceRange = 650, surfaceEpsilon = 0.005;

export function insideRing(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    if ((a[1] > z) !== (b[1] > z) && x < a[0] + (b[0]-a[0])*(z-a[1])/(b[1]-a[1]))
      inside = !inside;
  }
  return inside;
}

function facetsOf(surface) {
  if (surface.facets) return surface.facets;
  const {ring, tunnel} = surface, facets = [];
  const n = ring.length === 2 ? 1 : ring.length;
  let side = 0;
  if (n > 2 && !tunnel) {
    let area = 0;
    for (let i=0, j=n-1; i<n; j=i++)
      area += ring[j][0]*ring[i][1] - ring[i][0]*ring[j][1];
    // A filled footprint reflects from its exterior; a courtyard reflects inward.
    side = Math.sign(area) * (surface.walkEdgeOnly ? 1 : -1);
  }
  for (let i = 0; i < n; i++) {
    if (tunnel && i % 2 === 1) continue; // Stations and both tunnel mouths are open.
    const [x,z] = ring[i], end = ring[(i+1) % ring.length];
    const dx = end[0]-x, dz = end[1]-z, width = Math.hypot(dx,dz);
    if (width < .01) continue;
    facets.push({id: surface.id + '/' + i, kind:'facade', surface, x, y:surface.base, z,
      nx:-dz/width, ny:0, nz:dx/width, width, side});
  }
  if (n > 2 && !surface.walkEdgeOnly) {
    const [x,z] = ring[0];
    if (tunnel) {
      const length2 = tunnel.dx**2 + tunnel.dz**2 || 1;
      const gx = tunnel.dy*tunnel.dx/length2, gz = tunnel.dy*tunnel.dz/length2;
      const scale = 1/Math.hypot(gx,1,gz);
      facets.push({id:surface.id + '/c', kind:'ceiling', side:1, surface,
        x:tunnel.x, y:tunnel.y+tunnel.clearance, z:tunnel.z, nx:gx*scale, ny:-scale, nz:gz*scale});
    } else {
      facets.push({id:surface.id + '/r', kind:'roof', side:1, surface, x,y:surface.top,z,nx:0,ny:1,nz:0},
        {id:surface.id + '/c', kind:'ceiling', side:1, surface, x,y:surface.base,z,nx:0,ny:-1,nz:0});
    }
  }
  surface.facets = facets;
  return facets;
}

function contains(face, x, y, z) {
  const s = face.surface;
  if (face.kind !== 'facade') {
    return insideRing(s.ring,x,z) && !s.walkHoles?.some(hole => insideRing(hole,x,z));
  }
  // (nz, -nx) is the unit tangent along this particular finite facade.
  const u = (x-face.x)*face.nz - (z-face.z)*face.nx;
  if (u < -surfaceEpsilon || u > face.width+surfaceEpsilon) return false;
  let low = s.base, high = s.top;
  if (s.tunnel) {
    const t = s.tunnel, length2 = t.dx*t.dx + t.dz*t.dz || 1;
    low = t.y + t.dy*((x-t.x)*t.dx + (z-t.z)*t.dz)/length2;
    high = low + t.clearance;
  }
  return y >= low-surfaceEpsilon && y <= high+surfaceEpsilon;
}

function signed(face, p) {
  return (p.x-face.x)*face.nx + (p.y-face.y)*face.ny + (p.z-face.z)*face.nz;
}

// The optional emitter history is queried at the mirrored ear: the reflected
// wave typically left a moving car earlier than its direct wave.
export function specularPoint(source, listener, facet) {
  if (!facet.surface.active) return null;
  const ear = signed(facet, listener);
  if (Math.abs(ear) < surfaceEpsilon || ear*facet.side < 0) return null;
  const mx = listener.x - 2*ear*facet.nx, my = listener.y - 2*ear*facet.ny;
  const mz = listener.z - 2*ear*facet.nz;
  const emitter = source.atImageEar ? source.atImageEar(mx,my,mz) : source;
  if (!emitter || emitter.shadow) return null;
  const car = signed(facet,emitter);
  if (Math.abs(car) < surfaceEpsilon || ear*car <= 0) return null;
  const dx = emitter.x-mx, dy = emitter.y-my, dz = emitter.z-mz, t = ear/(ear+car);
  const x = mx+t*dx, y = my+t*dy, z = mz+t*dz;
  if (!contains(facet,x,y,z)) return null;
  return {id:facet.id, kind:facet.kind, x,y,z, nx:facet.nx, ny:facet.ny, nz:facet.nz,
    length:Math.hypot(dx,dy,dz), facet, emitter};
}

// Two finite panels may share a plane but have an actual opening between them.
// On the travelled line between consecutive specular hits, require their finite
// regions to touch. This uses the same containment and roof-hole tests as tracing.
export function adjacentReflection(a,b) {
  const f=a?.facet, g=b?.facet;
  if (!f?.surface.active || !g?.surface.active || f.kind!==g.kind) return false;
  if (Math.abs(f.nx*g.nx+f.ny*g.ny+f.nz*g.nz)<.99999 ||
      Math.abs(signed(f,b))>.012 || Math.abs(signed(g,a))>.012) return false;
  if (contains(f,b.x,b.y,b.z) || contains(g,a.x,a.y,a.z)) return true;
  const dx=b.x-a.x, dy=b.y-a.y, dz=b.z-a.z;
  let lo=0,hi=1;
  for (let i=0;i<15;i++) {
    const k=(lo+hi)/2;
    if (contains(f,a.x+k*dx,a.y+k*dy,a.z+k*dz)) lo=k;
    else hi=k;
  }
  return contains(g,a.x+hi*dx,a.y+hi*dy,a.z+hi*dz);
}

function blockingFace(surfaces, from, to, crossings) {
  const xmin = Math.min(from.x,to.x), xmax = Math.max(from.x,to.x);
  const ymin = Math.min(from.y,to.y), ymax = Math.max(from.y,to.y);
  const zmin = Math.min(from.z,to.z), zmax = Math.max(from.z,to.z);
  let first=null;
  for (const s of surfaces) {
    if (s.x0 > xmax || s.x1 < xmin || s.z0 > zmax || s.z1 < zmin || s.base > ymax || s.top < ymin) continue;
    for (const face of facetsOf(s)) {
      const a = signed(face,from), b = signed(face,to);
      // The reflection itself touches an endpoint. Crossing another wall or a
      // different side of the same concave building blocks a leg of the path.
      if (a*b >= 0 || Math.abs(a) < surfaceEpsilon || Math.abs(b) < surfaceEpsilon) continue;
      const t = a/(a-b);
      if (contains(face,from.x+(to.x-from.x)*t, from.y+(to.y-from.y)*t, from.z+(to.z-from.z)*t)) {
        if (!crossings) return face;
        crossings.push(face);
        first ??= face;
      }
    }
  }
  return first;
}

export function soundLineBlocked(map, from, to) {
  const surfaces = map.inBounds(Math.min(from.x,to.x), Math.min(from.z,to.z),
    Math.max(from.x,to.x), Math.max(from.z,to.z));
  return !!blockingFace(surfaces,from,to);
}

// Shortest broken ray via a finite straight edge. Unfold along the edge using
// each endpoint's perpendicular distance, then clamp to the physical segment.
export function edgePath(edge, source, ear) {
  const {a, ux, uy, uz, span} = edge;
  const sx=source.x-a.x, sy=source.y-a.y, sz=source.z-a.z;
  const ex=ear.x-a.x, ey=ear.y-a.y, ez=ear.z-a.z;
  const s=sx*ux+sy*uy+sz*uz, e=ex*ux+ey*uy+ez*uz;
  const rs=Math.hypot(sx-s*ux,sy-s*uy,sz-s*uz), re=Math.hypot(ex-e*ux,ey-e*uy,ez-e*uz);
  const u=Math.min(span,Math.max(0,(s*re+e*rs)/Math.max(1e-8,rs+re)));
  const x=a.x+ux*u, y=a.y+uy*u, z=a.z+uz*u;
  const first=Math.hypot(s-u,rs), last=Math.hypot(e-u,re);
  return {x,y,z,first,last,length:first+last};
}

function clearEdge(crossings, surfaces, source, ear, direct) {
  let best=null, point=null, shortest=direct+excess;
  for (const face of crossings) {
    if (face.kind !== 'facade' || face.surface.tunnel) continue;
    const {x,z,nx,nz,width,surface:{base,top}}=face;
    const endX=x+nz*width, endZ=z-nx*width;
    const edges=[
      {a:{x,y:base,z},ux:0,uy:1,uz:0,span:top-base},
      {a:{x:endX,y:base,z:endZ},ux:0,uy:1,uz:0,span:top-base},
      {a:{x,y:top,z},ux:nz,uy:0,uz:-nx,span:width},
    ];
    for (const [i,edge] of edges.entries()) {
      const p=edgePath(edge,source,ear);
      if (p.length > shortest+.00001) continue;
      // Equidistant edges on opposite sides must also be stable when city
      // tiles mount in a different order. Break ties in world coordinates.
      if (point && Math.abs(p.length-shortest)<.00001 &&
          (p.x>point.x || p.x===point.x && (p.z>point.z || p.z===point.z && p.y>=point.y))) continue;
      if (blockingFace(surfaces,source,p) || blockingFace(surfaces,p,ear)) continue;
      shortest=p.length;
      point=p;
      best={...edge,id:face.id+'/edge'+i,facet:face};
    }
  }
  return best;
}

function boxDistance(w, p) {
  const dx = Math.max(0,w.x0-p.x,p.x-w.x1), dz = Math.max(0,w.z0-p.z,p.z-w.z1);
  const dy = Math.max(0,w.base-p.y,p.y-w.top);
  return Math.sqrt(dx*dx+dy*dy+dz*dz);
}

function coincident(a,b) {
  // Streamed models and survey polygons may share a pane, as can two edges at
  // their common endpoint. Sum each arrival once instead of doubling its gain.
  return Math.abs(a.nx*b.nx + a.ny*b.ny + a.nz*b.nz) > .997 &&
    (a.x-b.x)**2 + (a.y-b.y)**2 + (a.z-b.z)**2 < .35**2;
}

// Conservative projection of the moving emitter's possible emission positions
// onto a finite plane. Skip history searches for panels that cannot be hit.
function overlapsProjected(low, high, origin, end, near, far, spread) {
  const a = (end-origin)*near, b = (end-origin)*far;
  return origin+Math.min(a,b)-spread <= high && origin+Math.max(a,b)+spread >= low;
}

function canReachFacet(face, source, listener, ear, car, movement) {
  const e = Math.abs(ear), c = Math.abs(car);
  const near = e/(e+c+movement), far = e/(e+Math.max(0,c-movement));
  const pad = movement*far + surfaceEpsilon;
  const s = face.surface;
  if (face.kind === 'facade') {
    const from = (listener.x-face.x)*face.nz - (listener.z-face.z)*face.nx;
    const to = (source.x-face.x)*face.nz - (source.z-face.z)*face.nx;
    return overlapsProjected(0,face.width,from,to,near,far,pad) &&
      overlapsProjected(s.base,s.top,listener.y,source.y,near,far,pad);
  }
  const mx = listener.x - 2*ear*face.nx, mz = listener.z - 2*ear*face.nz;
  return overlapsProjected(s.x0,s.x1,mx,source.x,near,far,pad) &&
    overlapsProjected(s.z0,s.z1,mz,source.z,near,far,pad);
}

export function traceReflections(map, source, listener) {
  const dx = source.x-listener.x, dy = source.y-listener.y, dz = source.z-listener.z;
  const direct = Math.hypot(dx,dy,dz), reflections = [];
  if (direct > traceRange) return {occluded:false, reflections};
  // During the excess travel time a very fast car can move by up to half the
  // excess distance. Include this margin when refining against its history.
  const drift = source.atImageEar ? .5 : 0;
  const maxPath = direct + excess, extra = excess*(1+drift), maxEstimate = direct+extra;
  const minor2 = extra*(2*direct+extra)/4;
  const spanX = Math.sqrt(minor2 + dx*dx/4), spanZ = Math.sqrt(minor2 + dz*dz/4);
  const cx = (source.x+listener.x)/2, cz = (source.z+listener.z)/2;
  const surfaces = [], candidates = [];
  for (const s of map.inBounds(cx-spanX,cz-spanZ,cx+spanX,cz+spanZ)) {
    const boxPath = boxDistance(s,source) + boxDistance(s,listener);
    if (boxPath > maxEstimate) continue;
    surfaces.push(s);
    for (const face of facetsOf(s)) {
      const ear = signed(face,listener);
      if (Math.abs(ear) < surfaceEpsilon || ear*face.side < 0) continue;
      const car = signed(face,source);
      // A subsonic car must still be on the receiver's side at direct-emission
      // time: after crossing this plane its direct wave has already arrived.
      if (ear*car <= 0) continue;
      // |S-image(E)|² = |S-E|² + 4 ds de. It bounds the true length before
      // testing finite extent, the two unobstructed legs and the emission time.
      const estimate = Math.sqrt(Math.max(0,direct*direct + 4*car*ear));
      const lowerBound = (Math.max(boxPath,estimate) + drift*direct)/(1+drift);
      if (lowerBound > maxPath) continue;
      const movement = Math.min(drift*excess, drift*(estimate-direct)/(1-drift));
      if (canReachFacet(face,source,listener,ear,car,Math.max(0,movement))) candidates.push({face,lowerBound});
    }
  }
  const crossings = source.pedestrianDiffraction ? [] : null;
  const blocker = blockingFace(surfaces,source,listener,crossings);
  candidates.sort((a,b) => a.lowerBound-b.lowerBound);
  for (const {face,lowerBound} of candidates) {
    if (reflections.length === 3 && lowerBound > reflections[2].length + .001) break;
    const hit = specularPoint(source,listener,face);
    if (!hit || hit.length > maxPath || reflections.some(other => coincident(hit,other))) continue;
    if (blockingFace(surfaces,hit.emitter,hit) || blockingFace(surfaces,hit,listener)) continue;
    // Equal wall coefficients: keep the three strongest geometric (shortest)
    // early returns. Reflected waves from distant rows are filtered in the mix.
    reflections.push(hit);
    reflections.sort((a,b) => a.length-b.length);
    if (reflections.length > 3) reflections.pop();
  }
  const result = {occluded:!!blocker, reflections};
  if (blocker && crossings) result.edge = clearEdge(crossings,surfaces,source,listener,direct);
  return result;
}
