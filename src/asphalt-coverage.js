// Asphalt is assembled from independently clipped OSM ways and course decks.
// Subtract only the common part of their rendered triangles, at the same grade.
import {Box3,BufferGeometry,Float32BufferAttribute,Vector3} from 'three';
import {Batch} from './city-geometry.js';

const cellSize = 32;
// Only motor-road surfaces participate. This includes the surveyed street
// datum easing onto a junction. Kerb caps, paint and sidewalks are separate.
const heightTolerance = .12;
const epsilon = 1e-8;
const area2 = (a,b,c) => (b[0]-a[0])*(c[2]-a[2]) - (b[2]-a[2])*(c[0]-a[0]);

function bounds(points) {
  return [Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[2])),
    Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[2]))];
}

function footprint(polygon) {
  const [a,b,c]=polygon, det=area2(a,b,c);
  if (Math.abs(det)<epsilon) return null;
  const slopeX=((b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]))/det;
  const slopeZ=((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/det;
  const base=a[1]-a[0]*slopeX-a[2]*slopeZ;
  const planes=polygon.map((v,i)=>{
    const w=polygon[(i+1)%polygon.length], sign=Math.sign(det);
    const nx=sign*(v[2]-w[2]), nz=sign*(w[0]-v[0]);
    return [nx,0,nz,-nx*v[0]-nz*v[2]];
  });
  planes.push([-slopeX,1,-slopeZ,heightTolerance-base],[slopeX,-1,slopeZ,heightTolerance+base]);
  return {planes,box:bounds(polygon)};
}

function subtract(polygon, planes) {
  let inside=polygon;
  const outside=[];
  for (const [nx,ny,nz,c] of planes) {
    const distance=inside.map(p=>nx*p[0]+ny*p[1]+nz*p[2]+c);
    if (Math.max(...distance)<=epsilon) return [polygon];
    if (Math.min(...distance)>=-epsilon) continue;
    const keep=[], rest=[];
    for (let i=0;i<inside.length;i++) {
      const j=(i+1)%inside.length, a=inside[i], b=inside[j];
      const u=distance[i],v=distance[j];
      if (u>=-epsilon) keep.push(a);
      if (u<=epsilon) rest.push(a);
      if (u>epsilon && v< -epsilon || u< -epsilon && v>epsilon) {
        const f=u/(u-v), cut=a.map((x,k)=>x+(b[k]-x)*f);
        keep.push(cut); rest.push(cut);
      }
    }
    outside.push(rest);
    inside=keep;
  }
  return outside;
}

function cells(box, visit) {
  for (let x=Math.floor(box[0]/cellSize);x<=Math.floor(box[2]/cellSize);x++)
    for (let z=Math.floor(box[1]/cellSize);z<=Math.floor(box[3]/cellSize);z++) visit(x*65536+z);
}

function vertices(batch,i) {
  return [i,i+3,i+6].map(j=>[batch.p[j],batch.p[j+1],batch.p[j+2],
    batch.c[j],batch.c[j+1],batch.c[j+2],batch.uv[j/3*2],batch.uv[j/3*2+1]]);
}

function emit(batch,a,b,c) {
  if (Math.abs(area2(a,b,c))<epsilon) return;
  for (const v of [a,b,c]) {
    batch.p.push(v[0],v[1],v[2]); batch.c.push(v[3],v[4],v[5]); batch.uv.push(v[6],v[7]);
  }
}

class PavementIndex {
  grid=new Map();
  add(polygon) {
    const bed=footprint(polygon);
    if (!bed) return;
    cells(bed.box,key=>{
      let rows=this.grid.get(key);
      if (!rows) this.grid.set(key,rows=[]);
      rows.push(bed);
    });
  }
  collect(box,found) {
    cells(box,key=>{
      for (const bed of this.grid.get(key) ?? []) {
        const [x0,z0,x1,z1]=bed.box;
        if (x0<box[2] && x1>box[0] && z0<box[3] && z1>box[1]) found.add(bed);
      }
    });
  }
}

// Source colours, winding and UVs are interpolated through every new edge.
// Unaffected meshes keep their original buffer geometry, including its normals.
function* trimSteps(batch, indices, register) {
  const result=new Batch();
  let start=0;
  function copy(end) {
    for (let j=start;j<end;j++) {result.p.push(batch.p[j]);result.c.push(batch.c[j]);}
    for (let j=start/3*2;j<end/3*2;j++) result.uv.push(batch.uv[j]);
  }
  for (let i=0;i<batch.p.length;i+=9) {
    if (i && i%(9*96)===0) yield;
    const input=vertices(batch,i), box=bounds(input), found=new Set();
    for (const index of indices) index.collect(box,found);
    let pieces=[input];
    for (const bed of found) {
      pieces=pieces.flatMap(poly=>subtract(poly,bed.planes));
      if (!pieces.length) break;
    }
    if (pieces.length===1 && pieces[0]===input) {
      register?.add(input);
      continue;
    }
    copy(i);
    for (const poly of pieces) for (let k=1;k<poly.length-1;k++) {
      emit(result,poly[0],poly[k],poly[k+1]);
      register?.add([poly[0],poly[k],poly[k+1]]);
    }
    start=i+9;
  }
  if (!start) return batch;
  copy(batch.p.length);
  return result;
}

// A tile owns all the supplied batches for the same lifetime. Local meshes
// are merged before uploading them to the GPU, including opposite way orders.
function exhaust(steps) {
  let result=steps.next();
  while (!result.done) result=steps.next();
  return result.value;
}

function* mergeSteps(batches) {
  const index=new PavementIndex();
  for (const batch of batches) {
    if (!batch?.p.length) continue;
    const kept=yield* trimSteps(batch,[index],index);
    if (kept!==batch) Object.assign(batch,kept);
  }
}

export function mergeStreetAsphalt(...batches) {
  exhaust(mergeSteps(batches));
}

export async function streamStreetAsphalt(batches,nextFrame,wanted) {
  let start=performance.now();
  for (const step of mergeSteps(batches)) {
    if (performance.now()-start<3) continue;
    await nextFrame();
    if (!wanted()) return;
    start=performance.now();
  }
}

function arrays(geometry) {
  const {position,color,uv}=geometry.attributes;
  return {p:position.array,c:color.array,uv:uv.array};
}

function coverage(entry) {
  if (!entry.index) {
    const index=new PavementIndex(), geometry=entry.mesh.geometry;
    if (entry.authored) {
      const position=geometry.attributes.position, indices=geometry.index, v=new Vector3();
      const vertex=i=>v.fromBufferAttribute(position,indices ? indices.getX(i) : i)
        .applyMatrix4(entry.mesh.matrixWorld).toArray();
      const count=indices?.count ?? position.count;
      for (let i=0;i<count;i+=3) index.add([vertex(i),vertex(i+1),vertex(i+2)]);
    } else {
      const batch=arrays(geometry);
      for (let i=0;i<batch.p.length;i+=9) index.add(vertices(batch,i));
    }
    entry.index=index;
  }
  return entry.index;
}

function overlaps(a,b) {
  return a.min.x<b.max.x && a.max.x>b.min.x && a.min.z<b.max.z && a.max.z>b.min.z &&
    a.min.y<b.max.y+heightTolerance && a.max.y>b.min.y-heightTolerance;
}

export function roadAsphalt(mesh,id,span) {
  if (mesh) {
    mesh.userData.asphaltOwner=id;
    if(span)mesh.userData.asphaltSpan=span;
  }
  return mesh;
}

// The outward street and the returning expressway can belong to a single race.
function orderEntries(a,b) {
  if(a.rank!==b.rank)return a.rank<b.rank ? -1 : 1;
  return a.id.localeCompare(b.id) || (a.span?.[0] ?? 0)-(b.span?.[0] ?? 0);
}
function coversEntry(a,b) {
  if(a.markings)return false;
  if(a.id===b.id){
    if(!a.span || !b.span || a.span[0]===b.span[0])return false;
    // Consecutive sectors use the exact same end cross-section. They do not
    // depend on one another when the streaming window advances.
    if(a.span[1]===b.span[0] || b.span[1]===a.span[0])return false;
  }
  return orderEntries(a,b)<0 && overlaps(a.box,b.box);
}

// Include only actually mounted meshes. When a streaming sector or a
// replacement leaves, restore any pavement that depended on that owner.
export class MountedRoadAsphalt {
  constructor(network) {
    this.order=new Map(Array.from(network?.roads?.keys() ?? [],(id,i)=>[id,i]));
    this.order.set('surveyed-junction',this.order.size);
    this.entries=[];
    this.authored=new Map();
  }
  setAuthored(show,hide) {
    if (!show.length && !hide.length) return;
    const removed=new Set(hide.map(mesh=>this.authored.get(mesh)).filter(Boolean));
    for (const entry of removed) this.authored.delete(entry.mesh);
    this.entries=this.entries.filter(e=>!removed.has(e));
    const added=show.filter(mesh=>!this.authored.has(mesh)).map(mesh=>{
      mesh.updateWorldMatrix(true,false);
      const entry={mesh,id:'authored',rank:-1,authored:true,box:new Box3().setFromObject(mesh)};
      this.authored.set(mesh,entry);
      return entry;
    });
    this.entries.unshift(...added);
    this.refresh([...removed,...added],false);
  }
  mount(root) {
    const added=[];
    root.traverse(mesh=>{
      const {asphaltOwner,roadMarkingOwner}=mesh.userData;
      const id=asphaltOwner ?? roadMarkingOwner;
      if (!id) return;
      const original=mesh.geometry;
      original.computeBoundingBox();
      added.push({mesh,id,original,markings:!!roadMarkingOwner,span:mesh.userData.asphaltSpan,box:original.boundingBox,rank:this.order.get(id) ?? Infinity});
    });
    if (!added.length) return root;
    this.entries.push(...added);
    this.entries.sort(orderEntries);
    this.refresh(added,true);
    const unmount=()=>{
      root.removeEventListener('removed',unmount);
      this.entries=this.entries.filter(e=>!added.includes(e));
      for (const e of added) this.restore(e);
      this.refresh(added,false);
    };
    root.addEventListener('removed',unmount);
    return root;
  }
  clear() {
    for (const e of this.entries) this.restore(e);
    this.entries.length=0;
    this.authored.clear();
  }
  restore(entry) {
    if (entry.authored) return;
    if (entry.mesh.geometry!==entry.original) {
      entry.mesh.geometry.dispose();
      entry.mesh.geometry=entry.original;
    }
    entry.index=null;
  }
  refresh(changes,mounting) {
    const affected=new Set(mounting ? changes : []);
    // A lower-priority road can be covered by two different sectors. Process
    // owners first so cuts never refer to a previously hidden or absent face.
    const updated=[...changes];
    for (let i=0;i<this.entries.length;i++) {
      const e=this.entries[i];
      if (e.authored) continue;
      if (!affected.has(e) && !updated.some(a=>coversEntry(a,e))) continue;
      this.restore(e);
      const owners=this.entries.slice(0,i).filter(a=>coversEntry(a,e));
      if (owners.length) {
        const source=arrays(e.original), kept=exhaust(trimSteps(source,owners.map(coverage)));
        if (kept!==source) {
          // A fully covered mesh remains a valid walk-surface registration.
          if (kept.p.length) e.mesh.geometry=kept.mesh(e.mesh.material).geometry;
          else {
            const empty=new BufferGeometry();
            for (const [name,attribute] of Object.entries(e.original.attributes))
              empty.setAttribute(name,new Float32BufferAttribute([],attribute.itemSize));
            e.mesh.geometry=empty;
          }
        }
      }
      if (!updated.includes(e)) updated.push(e);
    }
  }
}
