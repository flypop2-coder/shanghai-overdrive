// Asphalt is assembled from independently clipped OSM ways and course decks.
// Subtract only the common part of their rendered triangles, at the same grade.
import {Box3,BufferGeometry,Float32BufferAttribute,Vector3} from 'three';
import {finishWork} from './map-work.js';
import {Batch} from './city-geometry.js';

const cellSize = 32;
// Only motor-road surfaces participate. This includes the surveyed street
// datum easing onto a junction. Kerb caps, paint and sidewalks are separate.
const heightTolerance = .12;
const epsilon = 1e-8;
const area2 = (a,b,c) => (b[0]-a[0])*(c[2]-a[2]) - (b[2]-a[2])*(c[0]-a[0]);

function bounds(points) {
  const [a,b,c]=points;
  return [Math.min(a[0],b[0],c[0]),Math.min(a[2],b[2],c[2]),
    Math.max(a[0],b[0],c[0]),Math.max(a[2],b[2],c[2])];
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
  // Most candidates share a bounding box only. Reject them before
  // allocating intermediate polygons for the separating planes.
  for(const [nx,ny,nz,c] of planes){
    if(!polygon.some(p=>nx*p[0]+ny*p[1]+nz*p[2]+c>epsilon))return [polygon];
  }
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
    if (i && i%(9*48)===0) yield;
    const input=vertices(batch,i), box=bounds(input), found=new Set();
    for (const index of indices) index.collect(box,found);
    let pieces=[input];
    for (const bed of found) {
      pieces=pieces.length===1 ? subtract(pieces[0],bed.planes) :
        pieces.flatMap(poly=>subtract(poly,bed.planes));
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
export function* mergeSteps(batches) {
  const index=new PavementIndex();
  for (const batch of batches) {
    if (!batch?.p.length) continue;
    const kept=yield* trimSteps(batch,[index],index);
    if (kept!==batch) Object.assign(batch,kept);
  }
}

export function mergeStreetAsphalt(...batches) {
  finishWork(mergeSteps(batches));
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

function* coverage(entry,geometry) {
  if (!entry.index) {
    const index=new PavementIndex();
    if (entry.authored) {
      const position=geometry.attributes.position, indices=geometry.index, v=new Vector3();
      const vertex=i=>v.fromBufferAttribute(position,indices ? indices.getX(i) : i)
        .applyMatrix4(entry.mesh.matrixWorld).toArray();
      const count=indices?.count ?? position.count;
      for (let i=0;i<count;i+=3) {
        if(i%384===0)yield;
        index.add([vertex(i),vertex(i+1),vertex(i+2)]);
      }
    } else {
      const batch=arrays(geometry);
      for (let i=0;i<batch.p.length;i+=9) {
        if(i%1152===0)yield;
        index.add(vertices(batch,i));
      }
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
    this.roots=new WeakMap();
  }
  setAuthored(show,hide) {
    finishWork(this.authoredSteps(show,hide));
  }
  *authoredSteps(show,hide) {
    if (!show.length && !hide.length) return;
    const removed=hide.map(mesh=>this.authored.get(mesh)).filter(Boolean);
    const added=show.filter(mesh=>!this.authored.has(mesh)).map(mesh=>{
      mesh.updateWorldMatrix(true,false);
      return {mesh,id:'authored',rank:-1,authored:true,box:new Box3().setFromObject(mesh)};
    });
    yield* this.refresh(added,removed);
    for (const entry of removed) this.authored.delete(entry.mesh);
    for (const entry of added) this.authored.set(entry.mesh,entry);
  }
  mount(root) {
    return finishWork(this.mountSteps(root));
  }
  *mountSteps(root,old) {
    const added=[];
    root.traverse(mesh=>{
      const {asphaltOwner,roadMarkingOwner}=mesh.userData;
      const id=asphaltOwner ?? roadMarkingOwner;
      if (!id) return;
      const original=mesh.geometry;
      original.computeBoundingBox();
      added.push({mesh,id,original,markings:!!roadMarkingOwner,span:mesh.userData.asphaltSpan,box:original.boundingBox,rank:this.order.get(id) ?? Infinity});
    });
    const prior=old && this.roots.get(old);
    if(added.length || prior)yield* this.refresh(added,prior?.added ?? []);
    if(prior){
      old.removeEventListener('removed',prior.unmount);
      this.roots.delete(old);
    }
    if(!added.length)return root;
    const unmount=()=>finishWork(this.unmountSteps(root));
    this.roots.set(root,{added,unmount});
    root.addEventListener('removed',unmount);
    return root;
  }
  *unmountSteps(root) {
    const registration=this.roots.get(root);
    if (!registration) return;
    const {added,unmount}=registration;
    if(this.removing){
      // The caller disposes the group's geometry immediately after removal.
      for(const e of added)this.restore(e);
      this.removing.push(...added);
    } else if(this.entries.length)yield* this.refresh([],added);
    this.roots.delete(root);
    root.removeEventListener('removed',unmount);
  }
  // A scene switch removes many owners at once. Recut only the remaining
  // surfaces, never a whole neighbourhood about to be discarded.
  removeTogether(release) {
    const removed=this.removing=[];
    try {release();}
    finally {
      this.removing=null;
      if(removed.length && this.entries.length)finishWork(this.refresh([],removed));
    }
  }
  clear() {
    for (const e of this.entries) this.restore(e);
    this.entries=[];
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
  *refresh(added,removed) {
    // Prepare replacements off scene. An immediate load (e.g. a teleport)
    // may change the ownership list between yields. Retry against that list.
    for (;;) {
      const before=this.entries;
      const entries=before.filter(e=>!removed.includes(e)).concat(added).sort(orderEntries);
      const updated=[...removed,...added], staged=new Map();
      try {
        for (let i=0;i<entries.length;i++) {
          const e=entries[i];
          if (e.authored || (!added.includes(e) && !updated.some(a=>coversEntry(a,e)))) continue;
          const indices=[];
          for(let j=0;j<i;j++) {
            const owner=entries[j];
            if (!coversEntry(owner,e))continue;
            const prior=staged.get(owner) ?? owner;
            indices.push(yield* coverage(prior,prior.geometry ?? owner.mesh.geometry));
          }
          let geometry=e.original;
          if (indices.length) {
            const source=arrays(e.original), kept=yield* trimSteps(source,indices);
            if (kept!==source) {
              if (kept.p.length) geometry=kept.mesh(e.mesh.material).geometry;
              else {
                geometry=new BufferGeometry();
                for (const [name,attribute] of Object.entries(e.original.attributes))
                  geometry.setAttribute(name,new Float32BufferAttribute([],attribute.itemSize));
              }
            }
          }
          staged.set(e,{geometry,index:null});
          if (!updated.includes(e)) updated.push(e);
          if(before!==this.entries)break;
        }
        if(before!==this.entries)continue;
        for(const e of removed)this.restore(e);
        for(const [e,next] of staged) {
          this.restore(e);
          e.mesh.geometry=next.geometry;
          e.index=next.index;
        }
        this.entries=entries;
        staged.clear();
        return;
      } finally {
        for(const [e,next] of staged)if(next.geometry!==e.original)next.geometry.dispose();
      }
    }
  }
}
