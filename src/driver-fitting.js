import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEGACY_SHAPE_KEYS } from './driver-sculpt-controls.js';
import {eyeAdjustment, torsoDeltas} from './driver-sculpt.js';
import {finishCornea} from './portrait-finish.js';

// Bind-space landmarks measured directly on the four packaged portrait scans.
const noses = {
  'male-tee': [.001, 1.602, .138], 'male-vest': [-.017, 1.626, .138],
  'tied-knit': [0, 1.571, .066], 'cropped-trousers': [0, 1.585, .125],
};

export function combineScan(scene) {
  const parts = [];
  scene.traverse(m => { if (m.isSkinnedMesh) parts.push(m); });
  const mesh = parts[0], offsets = [];
  let offset = 0;
  for (const p of parts) { offsets.push(offset); offset += p.geometry.attributes.position.count; }
  if (parts.length > 1) {
    mesh.geometry = mergeGeometries(parts.map(p => p.geometry), true);
    mesh.material = parts.map(p => p.material);
    for (const part of parts.slice(1)) part.removeFromParent();
  }
  return {mesh, offsets};
}

export function headlessGeometry(geometry, neck) {
  const result = new T.BufferGeometry(), inside = [], pos = geometry.attributes.position;
  const index = geometry.index.array;
  for (const group of geometry.groups.length ? geometry.groups : [{start:0, count:index.length, materialIndex:0}]) {
    const begin = inside.length;
    for (let i = group.start; i < group.start + group.count; i += 3) {
      const a=index[i], b=index[i+1], c=index[i+2];
      if (Math.max(pos.getY(a), pos.getY(b), pos.getY(c)) < neck + .035) inside.push(a,b,c);
    }
    result.addGroup(begin, inside.length-begin, group.materialIndex);
  }
  for (const [name, attr] of Object.entries(geometry.attributes)) result.setAttribute(name, attr);
  result.setIndex(inside);
  result.morphTargetsRelative = true;
  result.morphAttributes = geometry.morphAttributes;
  return result;
}

const smooth = (a,b,x) => T.MathUtils.smoothstep(x,a,b);
const bell = t => Math.exp(-t*t);

export function createShapeTargets(geometry, scan, torsoZ) {
  const pos = geometry.attributes.position, [cx, cy, cz] = noses[scan];
  const arrays = LEGACY_SHAPE_KEYS.map(() => new Float32Array(pos.count * 3));
  let at;
  function writeTorso(key,dx,dy,dz) {
    const target=arrays[LEGACY_SHAPE_KEYS.indexOf(key)];
    target[at]=dx; target[at+1]=dy; target[at+2]=dz;
  }
  for (let i = 0; i < pos.count; i++) {
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i), j=i*3;
    // Width and jaw rotation end above the throat join on each scan. A
    // wide jaw must not scale the neck on only one side of the seam.
    const jawBase=scan.startsWith('male-')?smooth(cy-.081,cy-.052,y):smooth(cy-.13,cy-.07,y);
    const face = jawBase * (1-smooth(cy+.065,cy+.16,y));
    const cheek = (x-cx)*face;
    arrays[0][j]=cheek*.16;
    arrays[1][j]=cheek*.245*bell((y-cy+.057)/.044);
    arrays[1][j+1]=-.012*face*bell((y-cy+.084)/.038)*smooth(cz-.09,cz-.04,z);
    arrays[2][j+2]=.017*bell((x-cx)/.025)*bell((y-cy)/.029)*smooth(cz-.052,cz-.014,z);
    at=j; torsoDeltas(x,y,z,cy,torsoZ,writeTorso);
  }
  // Smooth normals with the same topology as the source; preserve its baked seam
  // normals by storing only the difference introduced by each displacement.
  const working = new T.BufferGeometry();
  working.setIndex(geometry.index);
  working.setAttribute('position',new T.Float32BufferAttribute(pos.array.slice(),3));
  working.computeVertexNormals();
  const rest = working.attributes.normal.array.slice();
  for (const delta of arrays) {
    const into = working.attributes.position.array;
    for (let k=0;k<into.length;k++) into[k]=pos.array[k]+delta[k];
    working.computeVertexNormals();
    const normal=working.attributes.normal.array.map((n,k)=>n-rest[k]);
    geometry.morphAttributes.position.push(new T.BufferAttribute(delta,3));
    geometry.morphAttributes.normal.push(new T.BufferAttribute(normal,3));
  }
  working.dispose();
}

// Fit a grip to each alternative scan in its own wrist frame. Finger length and
// palm direction are measured from the original skinned hand vertices.
export function scanHands(mesh, scene) {
  const g=mesh.geometry, p=g.attributes.position, n=g.attributes.normal;
  const joints=g.attributes.skinIndex, weights=g.attributes.skinWeight;
  const point=new T.Vector3(), shift=new T.Vector3(), norm=new T.Vector3();
  return ['Left','Right'].map((side,k)=>{
    const bone=scene.getObjectByName(side+'Hand'), wrist=bone.getWorldPosition(new T.Vector3());
    const idx=mesh.skeleton.bones.indexOf(bone), ids=[];
    let low=Infinity;
    for(let i=0;i<p.count;i++) {
      if (joints.getX(i)!==idx || weights.getX(i)<.12) continue;
      ids.push(i); low=Math.min(low,p.getY(i));
    }
    const along=new T.Vector3(), palm=new T.Vector3(k===0?-1:1,0,0);
    let tips=0;
    for(const i of ids) if (p.getY(i)<low+.018) {along.add(point.fromBufferAttribute(p,i));tips++;}
    along.multiplyScalar(1/tips).sub(wrist);
    const length=along.length();
    along.normalize(); palm.addScaledVector(along,-along.dot(palm)).normalize();
    const axis=along.clone().cross(palm), pivot=length*.52;
    const dp=new Float32Array(p.count*3), dn=new Float32Array(dp.length);
    for(const i of ids) {
      point.fromBufferAttribute(p,i).sub(wrist);
      const u=point.dot(along);
      if(u<=pivot) continue;
      const radius=(length-pivot)/2.16, theta=Math.min(2.50,(u-pivot)/radius);
      shift.copy(along).multiplyScalar(pivot+radius*Math.sin(theta)-u).addScaledVector(palm,radius*(1-Math.cos(theta)));
      shift.toArray(dp,i*3);
      norm.fromBufferAttribute(n,i);
      shift.copy(norm).applyAxisAngle(axis,theta).sub(norm).toArray(dn,i*3);
    }
    return {fingers:along.toArray(),palm:palm.toArray(),
      centre:along.multiplyScalar(pivot).addScaledVector(palm,.023).toArray(),
      position:new T.BufferAttribute(dp,3),normal:new T.BufferAttribute(dn,3)};
  });
}

export function racingFabric(original,scan) {
  const collar=noses[scan][1]-.126;
  function dye(material) {
    const m=material.clone();
    m.name=material.name+' · 竞速队服';
    m.onBeforeCompile=shader=>{
      shader.vertexShader='attribute vec3 _driverRest; varying vec3 driverRest;\n'+
        shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n driverRest=_driverRest;');
      shader.fragmentShader='varying vec3 driverRest;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      // A full team suit covers the scanning atlas seams between shirt, arms,
      // trousers and tied sleeves. The opening follows the base of the neck.
      float side=abs(driverRest.x);
      float collar=${collar.toFixed(3)}+.050*smoothstep(.037,.13,side);
      float cloth=(1.-smoothstep(collar,collar+.012,driverRest.y))*smoothstep(.084,.11,driverRest.y);
      float pants=1.-smoothstep(.87,.98,driverRest.y);
      float value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      float edge=side+.18*(driverRest.y-1.25);
      float panel=smoothstep(.072,.082,edge);
      float piping=1.-smoothstep(.001,.0037,abs(edge-.089));
      float sleeve=step(.195,side);
      float cuff=sleeve*(1.-smoothstep(.94,.965,driverRest.y));
      vec3 fabric=mix(vec3(.49,.018,.011),vec3(.017,.024,.034),max(max(panel,pants),cuff));
      fabric=mix(fabric,vec3(.70,.70,.68),piping*(1.-sleeve));
      diffuseColor.rgb=mix(diffuseColor.rgb,fabric*(.52+1.12*sqrt(value)),cloth);`);
    };
    m.customProgramCacheKey=()=> 'driver-team-kit-'+scan;
    return m;
  }
  return Array.isArray(original) ? original.map(dye) : dye(original);
}

export { createHelmet, helmetFaceGeometry, helmetKeepsTriangle } from './driver-helmet.js';

// The portrait scans have open eyelid loops. Their rims provide the anchor for
// the eyeball; only the portion between the photographed lids is exposed.
const eyes = {
  'male-tee':[[-.0299,1.6338,.0973],[.0301,1.6334,.0985]],
  'male-vest':[[-.0457,1.6542,.0979],[.0101,1.6567,.1017]],
  'tied-knit':[[-.0296,1.5922,.0282],[.028,1.592,.034]],
  'cropped-trousers':[[-.0316,1.6076,.089],[.0306,1.6035,.0889]],
};
const eyeSurface = new T.BufferGeometry();
{
  const points=[], colors=[], indices=[];
  const rings=[ [0,0x1d1713],[.0021,0x211a15],[.0024,0x684b36],[.0041,0x594635],
    [.0048,0x29221f],[.0051,0xbfb3a5],[.010,0xc9bfb2],[.016,0xb2a194] ];
  for (const [k,[r,tone]] of rings.entries()) for(let i=0;i<=32;i++){
    const ang=Math.PI*2*i/32, x=Math.cos(ang)*r, y=Math.sin(ang)*r;
    points.push(x,y,.0010-20*r*r);
    const c=new T.Color(tone);
    if(k===2 || k===3) c.multiplyScalar(1+.09*Math.cos(i*5));
    colors.push(c.r,c.g,c.b);
    if(k>0 && i>0){const j=k*33+i; indices.push(j-34,j-1,j,j-34,j,j-33);}
  }
  eyeSurface.setAttribute('position',new T.Float32BufferAttribute(points,3));
  eyeSurface.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  eyeSurface.setIndex(indices);eyeSurface.computeVertexNormals();
}
const eyeMaterial=finishCornea(new T.MeshStandardMaterial({vertexColors:true,roughness:.34}));
export function createEyes(bone,scan) {
  const anchor=bone.getWorldPosition(new T.Vector3()), group=new T.Group();
  group.name='车手双眼';
  const [cx,cy]=noses[scan];
  for(const location of eyes[scan]){
    const mesh=new T.Mesh(eyeSurface,eyeMaterial);
    mesh.position.fromArray(location).sub(anchor);group.add(mesh);
  }
  function set(value){
    for(const [i,p] of eyes[scan].entries()){
      const y=p[1], face=smooth(cy-.13,cy-.07,y)*(1-smooth(cy+.065,cy+.16,y));
      const change=face*(.16*value.faceWidth+.245*value.jaw*bell((y-cy+.057)/.044));
      const mesh=group.children[i], d=eyeAdjustment(scan,p,value);
      // The female scans already have a full photographed iris below the lids;
      // the open male loops instead need their inset eye surface.
      mesh.visible=!(scan==='cropped-trousers' || scan==='tied-knit');
      mesh.position.set(p[0]-anchor.x+(p[0]-cx)*change+d[0],p[1]-anchor.y+d[1],p[2]-anchor.z+d[2]-.0008);
      mesh.scale.set((1+change+.37*(value.eyeWidth||0))*.94,1+.27*(value.eyeOpen||0),1);
      mesh.rotation.z=(i===0?-1:1)*(value.eyeTilt||0)*.22;
    }
  }
  return {group,set};
}
