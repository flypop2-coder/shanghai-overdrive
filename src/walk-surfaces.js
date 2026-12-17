import { Box3, Vector3 } from 'three';
import { isHotelRing, registerHotel } from './peace-hotel-plan.js';
import { cityJSON } from './city-network.js';
import { loadFlightWater } from './flight-water.js';
import { waterTest } from './flight.js';
import { willowPoolAt } from './willow-site.js';

const radius = 0.23, height = 1.80;
const stepUp = 0.32, stepDown = 0.95;
const cellSize = 12;
const meshCache = new WeakMap();
// Neighbouring 12 m cells overlap the same building faces. Reuse their exact
// world vertices, with a fixed memory bound even on a flight across the city.
const recentBlocks = new Map();
const structureBounds = new WeakMap();
const revisions = new WeakMap();

function surfaceRevision(scene) {
  if (!revisions.has(scene)) {
    revisions.set(scene, 0);
    const dirty = () => revisions.set(scene, revisions.get(scene) + 1);
    scene.addEventListener('childadded', dirty);
    scene.addEventListener('childremoved', dirty);
  }
  return revisions.get(scene);
}

// Three only dispatches child changes on the immediate parent. Streams that
// mount inside persistent groups also invalidate the local surface grid.
export function surfacesChanged(node) {
  while (node && !node.isScene) node = node.parent;
  if (revisions.has(node)) revisions.set(node, revisions.get(node) + 1);
}

let shared;
export function loadWalkSurfaces() {
  return shared ??= Promise.all([loadFlightWater(), cityJSON('ground.json')]).then(([water, ground]) => {
    const byTile = new Map();
    function wet(x, z) {
      if (willowPoolAt(x,z)) return true;
      const key = Math.floor(x / water.size) + '_' + Math.floor(z / water.size);
      const rings = water.tiles[key];
      if (!rings) return false;
      if (!byTile.has(key)) byTile.set(key, waterTest(rings));
      return byTile.get(key)(x, z);
    }
    return { extent: ground.extent, wet };
  }).catch(error => { shared = null; throw error; });
}

// Only static, walkable scenery is tagged. Cars, actors and temporary effects
// never become ground, even when they happen to pass beneath the camera.
export function walkSurface(node, kind = 'paving') {
  if (node) node.userData.walkSurface = kind;
  return node;
}

function overlaps(box, left, top, right, bottom) {
  return box.min.x <= right && box.max.x >= left && box.min.z <= bottom && box.max.z >= top;
}

const a = new Vector3(), b = new Vector3(), c = new Vector3();
function meshBounds(mesh) {
  let cache=meshCache.get(mesh);
  if (cache?.geometry!==mesh.geometry) {
    mesh.updateWorldMatrix(true,false);
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    cache={geometry:mesh.geometry,bounds:mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld)};
    meshCache.set(mesh,cache);
  }
  return cache;
}

function collectMesh(mesh, kind, left, top, right, bottom, triangles) {
  const geometry=mesh.geometry,cache=meshBounds(mesh);
  if (!overlaps(cache.bounds,left,top,right,bottom)) return;
  const positions = geometry.attributes.position, indices = geometry.index;
  function vertex(v, i) {
    v.fromBufferAttribute(positions, indices ? indices.getX(i) : i).applyMatrix4(mesh.matrixWorld);
  }
  if (!cache.blocks) {
    // The older Bund model batches kilometres of paving into individual meshes.
    // Group contiguous triangles once so a new footstep only visits nearby blocks.
    cache.blocks = [];
    const count = indices?.count ?? positions.count;
    for (let start = 0; start < count; start += 96) {
      const end = Math.min(start + 96, count), bounds = new Box3();
      for (let i = start; i < end; i++) {
        vertex(a, i);
        bounds.expandByPoint(a);
      }
      cache.blocks.push({ start, end, bounds });
    }
  }
  for (const block of cache.blocks) {
    if (!overlaps(block.bounds, left, top, right, bottom)) continue;
    let record=recentBlocks.get(block);
    if (!record || record.kind!==kind) {
      const faces=[];
      for (let i=block.start;i<block.end;i+=3) {
        vertex(a,i);vertex(b,i+1);vertex(c,i+2);
        const ux=b.x-a.x,uz=b.z-a.z,uy=b.y-a.y,vx=c.x-a.x,vz=c.z-a.z,vy=c.y-a.y;
        const det=ux*vz-uz*vx,slope=Math.hypot(uy*vz-uz*vy,ux*vy-uy*vx);
        faces.push({x0:Math.min(a.x,b.x,c.x),x1:Math.max(a.x,b.x,c.x),
          z0:Math.min(a.z,b.z,c.z),z1:Math.max(a.z,b.z,c.z),a:a.clone(),b:b.clone(),c:c.clone(),kind,
          ux,uz,uy,vx,vz,vy,det,floor:Math.abs(det)>1e-8 && slope<=Math.abs(det)*.85});
      }
      record={kind,faces};
    }
    recentBlocks.delete(block);
    recentBlocks.set(block,record);
    if(recentBlocks.size>512) recentBlocks.delete(recentBlocks.keys().next().value);
    for(const t of record.faces) if(t.x0<=right && t.x1>=left && t.z0<=bottom && t.z1>=top) triangles.push(t);
  }
}

function visitSurfaces(scene,left,top,right,bottom,aircraft,includeHidden,emit) {
  function visit(node, parentKind) {
    if ((!includeHidden && !node.visible) || node.userData.visualSceneryOnly) return;
    if (aircraft && !node.isMesh && (node.userData.cityLandmark || node.userData.flightStructure)) {
      let bounds = structureBounds.get(node);
      if (!bounds) {
        node.updateWorldMatrix(true,false);
        structureBounds.set(node, bounds = new Box3().setFromObject(node));
      }
      if (!overlaps(bounds,left,top,right,bottom)) return;
    }
    const kind = node.userData.walkSurface ?? (aircraft && node.userData.flightStructure ? 'structure' : parentKind);
    if (kind && node.isMesh && !node.isInstancedMesh && overlaps(meshBounds(node).bounds,left,top,right,bottom)) emit(node,kind);
    for (const child of node.children) visit(child,kind);
  }
  visit(scene,null);
}

function collect(scene, ix, iz, margin = radius, aircraft = false, candidates) {
  const left=ix*cellSize-margin,top=iz*cellSize-margin;
  const right=(ix+1)*cellSize+margin,bottom=(iz+1)*cellSize+margin,triangles=[];
  const add=(mesh,kind)=>collectMesh(mesh,kind,left,top,right,bottom,triangles);
  if (candidates) {
    for (const [mesh,kind] of candidates) {
      if (!overlaps(meshBounds(mesh).bounds,left,top,right,bottom)) continue;
      let node=mesh;
      while(node && node.visible && node!==scene) node=node.parent;
      if(node===scene && scene.visible) add(mesh,kind);
    }
  } else visitSurfaces(scene,left,top,right,bottom,aircraft,false,add);
  return triangles;
}

function elevation(t, x, z) {
  if (x < t.x0 || x > t.x1 || z < t.z0 || z > t.z1) return -Infinity;
  const dx = x - t.a.x, dz = z - t.a.z;
  const u = (dx * t.vz - dz * t.vx) / t.det, v = (t.ux * dz - t.uz * dx) / t.det;
  if (u < -1e-7 || v < -1e-7 || u + v > 1.0000001) return -Infinity;
  return t.a.y + u * t.uy + v * t.vy;
}

// The radius is swept by the caller in short movement substeps. Sample both
// ends of a vertical edge to retain walls which project to a single X/Z point.
function blocksBody(t, x, z, y, radius = 0.23, height = 1.80, clearance = stepUp) {
  if (x < t.x0 - radius || x > t.x1 + radius || z < t.z0 - radius || z > t.z1 + radius) return false;
  let low = Infinity, high = -Infinity;
  function edge(p, q) {
    const dx = q.x - p.x, dz = q.z - p.z;
    const length = dx * dx + dz * dz;
    const u = length ? Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / length)) : 0;
    if ((x - p.x - dx * u) ** 2 + (z - p.z - dz * u) ** 2 >= radius ** 2) return;
    const h = p.y + (q.y - p.y) * u;
    low = Math.min(low, h, length ? h : q.y);
    high = Math.max(high, h, length ? h : q.y);
  }
  edge(t.a, t.b); edge(t.b, t.c); edge(t.c, t.a);
  return high > y + clearance && low < y + height;
}

// The X2 GLB's parallel skids span x = ±0.628 m. Probe both ends of both
// runners. A drain cover, parapet or roof edge under one skid cannot hold it.
const x2Skids = {halfWidth:.628, front:-.725, rear:.745};
export const armorBoots = {halfWidth:.135, front:-.14, rear:.10};

function flightColumn(faces, x, z, heading, wet, feet, stance) {
  const sin = Math.sin(heading), cos = Math.cos(heading);
  const contacts = feet.map(([u, v]) => ({dx:u*cos-v*sin, dz:u*sin+v*cos, levels:[]}));
  const center = [];
  for (const t of faces) {
    if (!t.floor || t.kind === 'barrier' || (wet && (t.kind === 'land' || t.kind === 'grass'))) continue;
    if (x < t.x0-1 || x > t.x1+1 || z < t.z0-1 || z > t.z1+1) continue;
    const h = elevation(t, x, z);
    if (Number.isFinite(h) && !(wet && h < .02)) {
      const sx = (t.uy*t.vz - t.uz*t.vy) / t.det, sz = (t.ux*t.vy - t.uy*t.vx) / t.det;
      if (!center.some(p => Math.abs(p.h-h)<.001 && Math.abs(p.sx-sx)+Math.abs(p.sz-sz)<.003))
        center.push({h, sx, sz, kind:t.kind});
    }
    for (const foot of contacts) {
      const v = elevation(t, x+foot.dx, z+foot.dz);
      if (Number.isFinite(v) && !(wet && v < .02)) foot.levels.push(v);
    }
  }
  const layers = [];
  for (const p of center.sort((a,b) => b.h-a.h)) {
    const values = contacts.map(({dx, dz, levels}) => {
      const expected = p.h+p.sx*dx+p.sz*dz;
      let closest, error = stepUp;
      for (const h of levels) if (Math.abs(h-expected) < error) {
        closest = h; error = Math.abs(h-expected);
      }
      return closest;
    });
    if (values.filter(Number.isFinite).length < 3) continue;
    let h = p.h, sx = p.sx, sz = p.sz;
    if (values.every(Number.isFinite)) {
      // Fit the two runners to the local slope, including continuous stairs.
      // Raise the fitted plane only enough to clear the highest contact.
      const [lf, rf, lr, rr] = values;
      const side = (rf+rr-lf-lr)/(4*stance.halfWidth), back = (lr+rr-lf-rf)/(2*(stance.rear-stance.front));
      sx = side*cos-back*sin; sz = side*sin+back*cos;
      h = Math.max(...values.map((v,i) => v-sx*contacts[i].dx-sz*contacts[i].dz));
    }
    layers.push({floor:h, sx, sz, kind:p.kind});
  }
  // A single runner over a ledge can touch it, even where the other runner
  // has no support. Keep the craft in the air until it is over solid ground.
  const edges = [];
  for (const foot of contacts) for (const h of foot.levels) {
    if (!layers.some(p => Math.abs(p.floor+p.sx*foot.dx+p.sz*foot.dz-h) < stepUp)) edges.push(h);
  }
  return {layers:layers.sort((a,b) => b.floor-a.floor), edges};
}

export function createFlightSurfaces(initialScene, waterAt, stance = x2Skids) {
  let scene = initialScene, ix, iz, revision, faces, column, lastX, lastZ, lastHeading;
  const feet = [[-stance.halfWidth,stance.front],[stance.halfWidth,stance.front],
    [-stance.halfWidth,stance.rear],[stance.halfWidth,stance.rear]];
  // At maximum suit speed one physics tick spans almost six metres.
  const sweepLength = 6, regionSize=cellSize*12;
  const nearbyCells=new Map();
  let regionX,regionZ,regionRevision,regionMargin,candidates,walls=[],wallTop=-Infinity,wallBottom=Infinity;
  function selectCell(x,z,radius) {
    const nextX = Math.floor(x/cellSize), nextZ = Math.floor(z/cellSize), nextRevision = surfaceRevision(scene);
    const margin=Math.max(1.1,radius+(stance===armorBoots ? sweepLength : 0));
    const rx=Math.floor(x/regionSize),rz=Math.floor(z/regionSize);
    if (rx!==regionX || rz!==regionZ || nextRevision!==regionRevision || margin!==regionMargin) {
      candidates=[];
      visitSurfaces(scene,rx*regionSize-margin,rz*regionSize-margin,(rx+1)*regionSize+margin,
        (rz+1)*regionSize+margin,true,true,(mesh,kind)=>candidates.push([mesh,kind]));
      regionX=rx;regionZ=rz;regionRevision=nextRevision;regionMargin=margin;ix=undefined;nearbyCells.clear();
    }
    if (ix !== nextX || iz !== nextZ || revision !== nextRevision) {
      ix = nextX; iz = nextZ; revision = nextRevision;
      const key=ix+','+iz;
      let cell=nearbyCells.get(key);
      if (!cell) {
        faces=collect(scene,ix,iz,margin,true,candidates);
        walls=faces.filter(t=>!t.floor);
        wallTop=-Infinity;wallBottom=Infinity;
        for(const t of walls) {
          wallTop=Math.max(wallTop,t.a.y,t.b.y,t.c.y);
          wallBottom=Math.min(wallBottom,t.a.y,t.b.y,t.c.y);
        }
        cell={faces,walls,wallTop,wallBottom};nearbyCells.set(key,cell);
        if(nearbyCells.size>4) nearbyCells.delete(nearbyCells.keys().next().value);
      } else ({faces,walls,wallTop,wallBottom}=cell);
      column = null;
    }
  }
  function at(x, z, heading, y, radius, height, moving, standingCeiling, rise = .045) {
    // Reuse cells across the sweep of this physics tick. Replacement mesh
    // visibility can change between ticks even within one geographic region.
    nearbyCells.clear();
    selectCell(x,z,radius);
    if (!column || x !== lastX || z !== lastZ || heading !== lastHeading) {
      column = flightColumn(faces, x, z, heading, waterAt(x,z), feet, stance);
      lastX = x; lastZ = z; lastHeading = heading;
    }
    // Descending and climbing use different sides of a stacked bridge/garage.
    // Consult the pre-step altitude so a slow frame cannot skip a thin deck.
    let support = column.layers.find(p => p.floor <= y+rise);
    if (standingCeiling !== undefined) {
      // A streamed replacement can raise or lower a roof beneath parked skids.
      // Stay on the closest layer inside the previous storey's headroom.
      const base = scene.userData.walkBase ?? 0;
      let distance = Math.min(Math.abs(y-base), support ? Math.abs(y-support.floor) : Infinity);
      for (const p of column.layers) if (p.floor <= standingCeiling && Math.abs(p.floor-y) < distance) {
        support = p; distance = Math.abs(p.floor-y);
      }
    }
    const feetY = standingCeiling !== undefined && support ? support.floor : y;
    let ceiling = Infinity;
    for (const p of column.layers) if (p.floor >= feetY+height-.015) ceiling = Math.min(ceiling, p.floor-height);
    let edge = -Infinity;
    for (const h of column.edges) if (h <= y+.045) edge = Math.max(edge,h);
    const ship=scene.userData.vesselDecks?.support(x,z,heading,y,stance===armorBoots);
    if(ship?.floor> (support?.floor ?? -Infinity)) support={...ship,kind:'deck',sx:0,sz:0};
    if(Number.isFinite(ship?.edge)) edge=Math.max(edge,ship.edge);
    return {floor:support?.floor ?? -Infinity, sx:support?.sx ?? 0, sz:support?.sz ?? 0, kind:support?.kind, boat:support?.boat,
      edge, ceiling, base:scene.userData.walkBase ?? 0, ready:!!support?.boat || ((scene.userData.walkReady?.(x,z) ?? true) &&
        (scene.userData.landingReady?.(x,z) ?? true)),
      blocked:!!ship?.blocked || moving && wallTop>y+Math.max(.16,rise) && wallBottom<y+height && walls.some(t => blocksBody(t,x,z,y,radius,height,Math.max(.16,rise)))};
  }
  function crossesWall(ax,az,bx,bz,y,radius,height) {
    const dx = bx-ax, dz = bz-az, length = Math.hypot(dx,dz);
    if (length < radius) return false;
    const ships=scene.userData.vesselDecks;
    if(ships && stance===armorBoots) {
      const n=Math.ceil(length/.70);
      for(let i=1;i<=n;i++) if(ships.support(ax+dx*i/n,az+dz*i/n,0,y,true)?.blocked) return true;
    }
    const sections = Math.ceil(length/sweepLength);
    for (let n=0; n<sections; n++) {
      const x = ax+dx*n/sections, z = az+dz*n/sections;
      const ex = ax+dx*(n+1)/sections, ez = az+dz*(n+1)/sections;
      selectCell(ex,ez,radius);
      if(wallTop<=y+.16 || wallBottom>=y+height) continue;
      const steps = Math.ceil(length/sections/radius);
      for (const t of walls) {
        if ( t.x0>Math.max(x,ex)+radius || t.x1<Math.min(x,ex)-radius ||
            t.z0>Math.max(z,ez)+radius || t.z1<Math.min(z,ez)-radius ||
            Math.max(t.a.y,t.b.y,t.c.y)<=y+.16 || Math.min(t.a.y,t.b.y,t.c.y)>=y+height) continue;
        for (let i=1;i<=steps;i++)
          if (blocksBody(t,x+(ex-x)*i/steps,z+(ez-z)*i/steps,y,radius,height,.16)) return true;
      }
    }
    return false;
  }
  return {at, crossesWall, setScene(next) { if (scene !== next) { scene = next; faces = column = ix = regionRevision = candidates = undefined; } }};
}

// The audio solver treats each courtyard wall as a reflector. Preserve those
// rings and identify the open ground within the same building for walkers.
export function addBuildingWalls(walls, outer, holes, base, top, mounted, material) {
  if(base<1 && top>10 && isHotelRing(outer))return registerHotel(walls,outer,top,mounted);
  const front = walls.add(outer, base, top, null, material);
  if (!front) return;
  mounted?.push(front);
  if (!holes?.length) return;
  front.walkHoles = holes;
  for (const ring of holes) {
    const rear = walls.add(ring, base, top, null, material);
    if (!rear) continue;
    rear.walkEdgeOnly = true;
    mounted?.push(rear);
  }
}

// 0 is clear, 1 is inside, 2 is within shoulder clearance of the boundary.
function footprint(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    if ((ax + t * dx - x) ** 2 + (az + t * dz - z) ** 2 < radius ** 2) return 2;
    if ((az > z) !== (bz > z) && x < ax + (z - az) * dx / dz) inside = !inside;
  }
  return Number(inside);
}

export function createWalkSurfaces({ network, drive, scene, survey, includeFlightStructures=false }) {
  let roots, faces, roads;
  const cells=new Map();
  function inBounds(x,z) {
    const [left,top,right,bottom]=survey.extent;
    return x>=left && x<=right && z>=top && z<=bottom;
  }
  function ready(x,z){
    return inBounds(x,z) && (scene.userData.walkReady?.(x,z) ?? true);
  }
  function select(x,z) {
    const ix = Math.floor(x / cellSize), iz = Math.floor(z / cellSize);
    const revision = surfaceRevision(scene);
    if(roots!==revision){roots=revision;cells.clear();}
    const key=ix+'_'+iz;
    let cell=cells.get(key);
    if(!cell){
      // A pair of planted feet can straddle the same tile boundary for many
      // frames. Keep the neighbouring cells until their scene revision changes.
      cell={faces:collect(scene,ix,iz,.29,includeFlightStructures),
        roads:network.nearby((ix+.5)*cellSize,(iz+.5)*cellSize,55)};
      if(cells.size>=9)cells.delete(cells.keys().next().value);
      cells.set(key,cell);
    }
    faces=cell.faces;roads=cell.roads;
  }
  // Both rims have to fit within a sole-length, including when the centre
  // first enters the crack and the near rim is much closer than the far one.
  const shoeAxes=[[1,0],[0,1],[Math.SQRT1_2,Math.SQRT1_2],[Math.SQRT1_2,-Math.SQRT1_2]];
  const reaches=[.145,.035,.255,.09,.20,.065,.225];
  function meshFloor(x,z,lo,hi,land) {
    let y=-Infinity, kind;
    for(const t of faces){
      if(!t.floor || t.kind==='barrier' || (!land && (t.kind==='land'||t.kind==='grass')))continue;
      const h=elevation(t,x,z);
      if(h>=lo && h<=hi && h>y && (land||h>.02)){y=h;kind=t.kind;}
    }
    return Number.isFinite(y)?{y,surface:kind}:null;
  }
  function seam(x,z,lo,hi,land) {
    for(const [ux,uz] of shoeAxes){
      const fx=ux*.26,fz=uz*.26;
      if(!meshFloor(x-fx,z-fz,lo,hi,land) || !meshFloor(x+fx,z+fz,lo,hi,land))continue;
      for(const a of reaches){
        const b=.29-a, lx=x-a*ux,lz=z-a*uz,rx=x+b*ux,rz=z+b*uz;
        const left=meshFloor(lx,lz,lo,hi,land);
        if(!left || !ready(lx,lz) || !ready(rx,rz))continue;
        const right=meshFloor(rx,rz,left.y-.048,left.y+.048,land);
        if(right)return {y:(left.y+right.y)*.5,surface:left.surface};
      }
    }
    return null;
  }
  function wallAt(x,z,y,clearance) {
    for (const t of faces) if (!t.floor && blocksBody(t,x,z,y,radius,height,clearance))return true;
    for (const wall of scene.userData.walls?.nearby(x,z,radius) ?? []) {
      if(wall.tunnel || wall.base>=y+height || wall.top<=y+clearance)continue;
      const position=footprint(wall.ring,x,z);
      if(position===2 || (position===1 && !wall.walkEdgeOnly && !wall.walkHoles?.some(r=>footprint(r,x,z)===1)))return true;
    }
    return false;
  }
  function sample(x,z,previousY,rise=stepUp,down=stepDown) {
    if(!Number.isFinite(x+z+previousY) || !inBounds(x,z))return null;
    const boatDeck=scene.userData.vesselDecks?.walk(x,z,previousY);
    if(boatDeck)return boatDeck;
    if(!ready(x,z))return null;
    select(x,z);
    let nearest = network.local?.nearest(x, z, { y: previousY, radius: 26 });
    let occupied = null, roadY = -Infinity, belowGround = false;
    for (const { road, start, end } of roads) {
      const hit = drive.closest(road, x, z, start, end, previousY);
      if (!nearest || hit.cost < nearest.cost) nearest = hit;
      const p = road.at(hit.s);
      if (p.y < previousY - down || p.y > previousY + rise) continue;
      const along = (x - p.x) * p.tx + (z - p.z) * p.tz;
      if (Math.abs(along) > 1.25) continue;
      const lane = (z - p.z) * p.tx - (x - p.x) * p.tz;
      const [l, r] = road.roadEdges(hit.s);
      const paired = road.parallelSection?.(hit.s);
      if ((lane < l || lane > r) && !(paired && lane >= paired.left && lane <= paired.right)) continue;
      if (!occupied || hit.cost < occupied.cost) occupied = hit;
      roadY = Math.max(roadY, p.y);
      if (p.y < -0.2) belowGround = true;
    }
    // Use the same spatial footprints as the city stream. A footbridge or a
    // ground street crossing a sunken portal keeps its own elevation.
    const wet = survey.wet(x, z);
    const land = !wet && !belowGround;
    const base = land && !scene.userData.groundOpening?.(x,z) ? scene.userData.walkBase : undefined;
    let y = -Infinity, headroom = Infinity, surface = 'land', sx=0,sz=0,onSeam=false;
    const low = previousY - down, high = previousY + rise;
    if (base >= low && base <= high) y = base;
    if (roadY >= low && roadY <= high && roadY >= y && (!wet || Math.abs(roadY) > 0.9)) {
      y = roadY;
      surface = 'asphalt';
    }
    for (const t of faces) {
      if (!t.floor || (!land && (t.kind === 'land' || t.kind === 'grass'))) continue;
      const h = elevation(t, x, z);
      if (wet && h < 0.02 && !belowGround) continue;
      if(t.kind==='barrier'){
        if(h>previousY+.04)headroom=Math.min(headroom,h);
        continue;
      }
      if (h >= low && h <= high) {
        if (h > y + .001 || (Math.abs(h-y) <= .001 && (surface === 'land' || t.kind === 'asphalt')))
          {surface=t.kind;sx=(t.uy*t.vz-t.uz*t.vy)/t.det;sz=(t.ux*t.vy-t.uy*t.vx)/t.det;}
        y = Math.max(y, h);
      }
      else if (h > high) headroom = Math.min(headroom, h);
    }
    if(y<previousY-.045){
      const support=seam(x,z,Math.max(y+.035,previousY-.22),Math.min(high,previousY+.18),land);
      if(support){y=support.y;surface=support.surface;onSeam=true;}
    }
    if (!Number.isFinite(y) || headroom < y+height-.012 || wallAt(x,z,y,stepUp))return null;
    // A ground-level cross street may be closer in plan beneath the span.
    // A road supporting the walker is the better street name on split levels.
    nearest = occupied ?? nearest;
    if (nearest?.cost > 45 ** 2) nearest = null;
    // Road paint and flush overlays share the asphalt under them. A raised
    // kerb or the pavement alongside the carriageway has its own contact.
    if (occupied && surface !== 'grass' && Math.abs(y-roadY) < .075) surface = 'asphalt';
    return { y,sx,sz,seam:onSeam, surface:surface === 'land' ? 'paving' : surface, road: nearest?.road ?? null, s: nearest?.s ?? 0 };
  }
  // Sweep a standing capsule while the limbs pull up or lower the body.
  // Keeping this independent of floor selection lets the feet leave a tread.
  function room(x,z,y) {
    if(!ready(x,z))return false;
    select(x,z);
    if(wallAt(x,z,y,.08))return false;
    for(const t of faces){
      if(!t.floor)continue;
      const h=elevation(t,x,z);
      if(h>y+.065 && h<y+height-.012)return false;
    }
    return true;
  }
  function sole(x,z,reference) {
    if(!ready(x,z))return reference;
    select(x,z);
    return meshFloor(x,z,reference-.38,reference+.30,!survey.wet(x,z))?.y ?? reference;
  }
  function recover(x,z,y){
    if(!ready(x,z))return null;
    select(x,z);
    // A stale position can already be in a narrow crack after tiles switch.
    // Both rims must be at the same height and leave a full standing volume.
    const support=seam(x,z,y+.10,y+1.40,!survey.wet(x,z));
    if(!support || meshFloor(x,z,support.y-.05,support.y+.05,!survey.wet(x,z)))return null;
    return room(x,z,support.y) ? sample(x,z,support.y) : null;
  }
  function ledge(x,z,y,ux,uz){
    // The wall stops the capsule one radius before the front edge of its top.
    // Find that edge, then require room for both boots beyond it.
    let edge,level;
    for(let d=.035;d<=.43;d+=.045){
      const px=x+ux*d,pz=z+uz*d;
      if(!ready(px,pz))return null;
      select(px,pz);
      const up=meshFloor(px,pz,y+.055,y+1.45,!survey.wet(px,pz));
      if(up){edge=d;level=up.y;break;}
      const lower=sample(px,pz,y,stepUp,1.12);
      if(lower && lower.y<y-.055){edge=d;level=lower.y;break;}
      // On a descent the capsule still touches the back of the last riser.
      if(!lower){
        const down=meshFloor(px,pz,y-1.12,y-.055,!survey.wet(px,pz));
        if(down && !meshFloor(px,pz,y-.05,y+.05,!survey.wet(px,pz))){edge=d;level=down.y;break;}
        if(!survey.wet(px,pz) && !scene.userData.groundOpening?.(px,pz) && Number.isFinite(scene.userData.walkBase) &&
           y-scene.userData.walkBase>.055 && y-scene.userData.walkBase<=1.12 &&
           !meshFloor(px,pz,y-.05,y+1.45,true)){edge=d;level=scene.userData.walkBase;break;}
      }
    }
    if(edge===undefined)return null;
    // Do not climb into a floating slab already directly above the actor.
    if(level>y+.32 && !room(x,z,y))return null;
    const travel=edge+radius+.045, tx=x+travel*ux,tz=z+travel*uz;
    const hit=sample(tx,tz,level,.20,.20);
    if(!hit || hit.boat || Math.abs(hit.y-level)>.055 || !room(tx,tz,hit.y))return null;
    for(const side of [-1,1]){
      const foot=sample(tx+side*.10*uz,tz-side*.10*ux,hit.y,.12,.12);
      if(!foot || Math.abs(foot.y-hit.y)>.13)return null;
    }
    return {x:tx,z:tz,hit,edge,travel};
  }
  return {sample,room,sole,recover,ledge,setScene(next){if(next!==scene){scene=next;cells.clear();roots=undefined;}}};
}
