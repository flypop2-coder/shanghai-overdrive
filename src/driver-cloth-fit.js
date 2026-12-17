import { BufferGeometry, MathUtils } from 'three';
import fittings from './driver-cloth-fit.json' with {type:'json'};

// Alter the neutral photographic cut before any body sliders or IK are applied.
// The UV seams, joint weights, LOD indices, original shoes and hands stay registered.
export function fitScanClothing(geometry,scan) {
  const fitting=fittings[scan],position=geometry.attributes.position;
  if(position.count!==fitting.count)throw Error('车手裁片与扫描模型不匹配：'+scan);
  const bytes=Uint8Array.from(atob(fitting.offsets),c=>c.charCodeAt(0));
  const records=new DataView(bytes.buffer);
  const solver=new BufferGeometry();
  solver.setIndex(geometry.index);solver.setAttribute('position',position);
  solver.computeVertexNormals();
  const neutral=solver.attributes.normal.array.slice();
  for(let k=0;k<bytes.length;k+=4) {
    const i=records.getUint16(k,true);
    position.setX(i,position.getX(i)+records.getInt8(k+2)/2000);
    position.setZ(i,position.getZ(i)+records.getInt8(k+3)/2000);
  }
  solver.computeVertexNormals();
  const normal=geometry.attributes.normal;
  for(let i=0;i<normal.array.length;i++)normal.array[i]+=solver.attributes.normal.array[i]-neutral[i];
  geometry.normalizeNormals();
  position.needsUpdate=normal.needsUpdate=true;
  solver.dispose();
}

export function waistRadius(scan,angle) {
  const ring=fittings[scan].waist;
  const u=MathUtils.euclideanModulo(angle/(Math.PI*2),1)*ring.length;
  const i=Math.floor(u)%ring.length;
  return MathUtils.lerp(ring[i],ring[(i+1)%ring.length],u-Math.floor(u))/10000;
}
