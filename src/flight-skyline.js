import { BufferAttribute, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Sphere, Vector3 } from 'three';
import { mapAsset } from './course.js';

export const aerialBlockRange = 7500;
export const streetBlockRange = 4600;
let source;
export function loadFlightSkyline() {
  return source ??= (async () => {
    const r=await fetch(mapAsset('assets/city-world/flight-skyline.bin.gz'));
    if(!r.ok) throw Error('高空街区轮廓未载入');
    let bytes=new Uint8Array(await r.arrayBuffer());
    if (bytes[0]===31 && bytes[1]===139) {
      if(typeof DecompressionStream==='function') {
        const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        bytes=new Uint8Array(await new Response(stream).arrayBuffer());
      } else {
        const {gunzipSync}=await import('three/addons/libs/fflate.module.js');
        bytes=gunzipSync(bytes);
      }
    }
    return readFlightSkyline(bytes);
  })().catch(e=>{source=null;throw e;});
}

export function readFlightSkyline(bytes) {
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const size=view.getUint32(0,true), cells=new Map();
  for(let at=4;at<bytes.length;) {
    const x=view.getInt16(at,true),z=view.getInt16(at+2,true),count=view.getUint32(at+4,true);
    at+=8;
    const positions=new Int16Array(bytes.buffer,bytes.byteOffset+at,3*count);
    at+=6*count;
    const colors=new Uint8Array(3*count);
    let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
    for(let i=0;i<count;i++) {
      const j=i*3,px=positions[j],py=positions[j+1],pz=positions[j+2],color=palette[bytes[at+i]];
      colors[j]=color[0];colors[j+1]=color[1];colors[j+2]=color[2];
      minX=Math.min(minX,px);minY=Math.min(minY,py);minZ=Math.min(minZ,pz);
      maxX=Math.max(maxX,px);maxY=Math.max(maxY,py);maxZ=Math.max(maxZ,pz);
    }
    const center=new Vector3((minX+maxX)/2,(minY+maxY)/2,(minZ+maxZ)/2);
    const sphere=new Sphere(center,Math.hypot(maxX-minX,maxY-minY,maxZ-minZ)/2);
    cells.set(x+'_'+z,{positions,colors,sphere});
    at+=count+(count%2);
  }
  return {size,cells};
}

const palette=Array.from({length:27},(_,i)=>{
  const roof=i>=24,kind=roof?i-24:Math.floor(i/8);
  const tone=new Color((roof ? [0x868580,0x7c888a,0x897d73] : [0xb4aca1,0x83949b,0xb09c8f])[kind]);
  return tone.multiplyScalar(roof ? .93 : .52+.46*(i%8)/7).toArray().map(c=>Math.round(c*255));
});

// The full city tile takes ownership only once it is mounted. The outer layer
// has no collision, lighting inventory or pavement decoration to stream.
export function flightSkyline(scene,data,atlas,extent,{streetView=false}={}) {
  const {size,cells}=data, root=new Group(),live=new Map();
  root.name='飞行远景街区';root.userData.visualSceneryOnly=true;root.userData.excludeFromRiverReflection=true;
  const stone=new MeshBasicMaterial({vertexColors:true,side:DoubleSide});
  const land=new MeshLambertMaterial({map:atlas});
  const ground=new Mesh(new BufferGeometry(),land);
  ground.name='飞行远景地面';ground.renderOrder=-3;root.add(ground);scene.add(root);
  let lastX=Infinity,lastZ=Infinity,dirty=true,lastNight,aloft=false;
  function add(x,z,cell) {
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new BufferAttribute(cell.positions,3));
    geometry.setAttribute('color',new BufferAttribute(cell.colors,3,true));
    geometry.boundingSphere=cell.sphere;
    const m=new Mesh(geometry,stone);
    m.position.set(x*size,0,z*size);m.scale.setScalar(.5);m.updateMatrix();m.matrixAutoUpdate=false;
    root.add(m);return m;
  }
  function update(p,full,active=scene,eventBounds=null) {
    if(root.parent!==active) {active.add(root);dirty=true;}
    // The street pass adds only visual silhouettes outside mounted blocks.
    // The dedicated event stage still owns its own ground at street level.
    const high=(p.y??0)>=(aloft?36:50);
    if (aloft!==high) {aloft=high;dirty=true;}
    const visible=high || (streetView && active===scene && !eventBounds);
    const range=high ? aerialBlockRange : streetBlockRange;
    root.visible=visible;
    if (!visible) {lastX=Infinity;return;}
    if (!dirty && Math.hypot(p.x-lastX,p.z-lastZ)<140) return;
    dirty=false;lastX=p.x;lastZ=p.z;
    const positions=[],uv=[],wanted=new Set();
    const [west,north,east,south]=extent;
    for(let x=Math.floor((p.x-range)/size);x<=Math.floor((p.x+range)/size);x++)
      for(let z=Math.floor((p.z-range)/size);z<=Math.floor((p.z+range)/size);z++) {
        const l=x*size,t=z*size,r=l+size,b=t+size,key=x+'_'+z;
        const covered=eventBounds ? (r>eventBounds[0] && l<eventBounds[2] && b>eventBounds[1] && t<eventBounds[3]) : full.has(key);
        if (l<west || r>east || t<north || b>south || covered ||
          Math.hypot(Math.max(l-p.x,0,p.x-r),Math.max(t-p.z,0,p.z-b))>range) continue;
        const cell=cells.get(key);
        if(cell) {
          wanted.add(key);
          if(!live.has(key)) live.set(key,add(x,z,cell));
        }
        for(const [px,pz] of [[l,t],[l,b],[r,b],[l,t],[r,b],[r,t]]) {
          positions.push(px,-.44,pz);uv.push((px-west)/(east-west),1-(pz-north)/(south-north));
        }
      }
    for (const [key,m] of live) if(!wanted.has(key)) {m.removeFromParent();m.geometry.dispose();live.delete(key);}
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new Float32BufferAttribute(uv,2));geo.computeVertexNormals();
    ground.geometry.dispose();ground.geometry=geo;
  }
  root.visible=false;
  return {update,changed(){dirty=true;},setNight(night){if(night!==lastNight)stone.color.setHex(night?0x424a56:0xffffff);lastNight=night;},
    dispose(){root.removeFromParent();ground.geometry.dispose();for(const m of live.values())m.geometry.dispose();stone.dispose();land.dispose();}};
}
