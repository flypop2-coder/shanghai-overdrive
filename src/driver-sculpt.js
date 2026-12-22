import * as T from 'three';
import {thighRelief,shinRelief,skullRelief,trunkRelief,profileRelief} from './driver-contours.js';
import {maleStudio} from './driver-male-studio.js';
import { createDriverAnatomy, medialLegContacts, resolveMedialLegs } from './driver-anatomy.js';
import { headLandmarks as features, portraitSkinReferences, withFacePigment } from './driver-head-landmarks.js';
import { EXTRA_SHAPE_KEYS, SHAPE_GROUPS } from './driver-sculpt-controls.js';
import headSculpts from './driver-blender-heads.json' with { type: 'json' };
import fields from './driver-portrait-field.json' with { type: 'json' };
import moreFaces from './driver-reference-fields.json' with { type: 'json' };
const portraitFields={wonyoung:fields,...moreFaces};

const smooth = (lo, hi, x) => T.MathUtils.smoothstep(x, lo, hi);
const bell = (x) => Math.exp(-x * x);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function registration(scan, x, y, z, data) {
  if (!data) return [0, 0, 0];
  const [cx, cy, tip] = features[scan],
    u = ((x - cx + 0.105) / 0.21) * 28,
    v = ((y - cy + 0.105) / 0.22) * 28;
  if (u <= 0 || u >= 28 || v <= 0 || v >= 28) return [0, 0, 0];
  const a = Math.floor(u),
    b = Math.floor(v),
    f = u - a,
    g = v - b,
    j = 3 * (b * 29 + a);
  const mask = 0.0001 * smooth(tip - 0.125, tip - 0.057, z);
  const result = [];
  for (let k = 0; k < 3; k++)
    result.push(
      mask *
        ((data[j + k] * (1 - f) + data[j + k + 3] * f) * (1 - g) +
          (data[j + k + 87] * (1 - f) + data[j + k + 90] * f) * g),
    );
  return result;
}

// The full residual pose is composed once per editor change into actor-local bind
// attributes. Both the full head and cockpit index views read the same buffers;
// driving and gait retain only the original eight GPU morphs.
function faceDeltas(scan, x, y, z, add) {
  profileRelief(scan,x,y,z,add);
  const [cx, cy, tip, eyes, brow, lip, chin, spacing] = features[scan];
  const dx = x - cx,
    ax = Math.abs(dx),
    dir = dx < 0 ? -1 : 1;
  const f = smooth(tip - 0.12, tip - 0.048, z);
  if (f < 0.001 || y < chin - 0.035 || y > cy + 0.14) return;
  const surface = bell(dx / 0.09) * f;

  add('faceLength', 0, (y - eyes) * 0.14 * surface * bell((y - cy) / 0.095), 0);
  add('foreheadWidth', dx * 0.21 * bell((y - brow - 0.026) / 0.04) * f, 0, 0);
  add('cheekWidth', dir * 0.014 * bell((ax - 0.054) / 0.023) * bell((y - cy) / 0.03) * f, 0, 0);
  add('cheekDepth', 0, 0, 0.013 * bell((ax - 0.045) / 0.024) * bell((y - cy + 0.017) / 0.036) * f);
  const chinCap = bell(dx / 0.031) * bell((y - chin - 0.006) / 0.022) * f;
  add('chinWidth', dx * 0.47 * bell((y - chin - 0.008) / 0.023) * bell(dx / 0.045) * f, 0, 0);
  add('chinLength', 0, -0.015 * chinCap, 0);
  add('chinDepth', 0, 0, 0.014 * chinCap);
  const temples=bell((ax-.061)/.019)*bell((y-brow-.008)/.024)*f;
  const jawCorner=bell((ax-.049)/.022)*bell((y-chin-.034)/.029)*f;
  add('temples',dir*.005*temples,0,.003*temples);
  add('cheekRise',0,.007*bell((ax-.049)/.021)*bell((y-cy-.005)/.023)*f,0);
  add('jawAngle',0,.009*jawCorner,-.002*jawCorner);
  add('chinSide',.004*chinCap,0,0);
  const ex = ax - spacing,
    ey = y - eyes;
  const eye = bell(ex / 0.022) * bell(ey / 0.013) * f;
  add('eyeSpacing', dir * 0.011 * eye, 0, 0);
  add('eyeWidth', dir * ex * 0.64 * eye, 0, 0);
  // Limit lid travel to prevent inversion when combined with tilt. Keep
  // the area near the pupil moving together with the inset cornea.
  add('eyeOpen', 0, ey * .59 * eye, 0);
  add('eyeTilt', 0, ex * 0.36 * eye, 0);
  add('eyeHeight', 0, 0.011 * eye, 0);
  add('eyeDepth', 0, 0, -0.0095 * bell(ex / 0.022) * bell(ey / 0.014) * f);
  const browRidge = bell(ex / 0.022) * bell((y - brow) / 0.01) * f;
  add('browHeight', 0, 0.0105 * browRidge, 0);
  add('browArch', 0, 0.013 * browRidge * bell((ex - 0.009) / 0.013), 0);
  add('browInner',0,.005*browRidge*bell((ex+.011)/.013),.001*browRidge);
  add('eyeCorner',0,.0035*eye*bell((ex+.012)/.009),0);
  add('eyeBalance',0,dir*.0028*(eye+.46*browRidge),0);
  const bridge = bell(dx / 0.014) * bell((y - cy - 0.019) / 0.024) * f;
  add('bridgeHeight', 0, 0, 0.014 * bridge);
  add('bridgeWidth', dx * 0.65 * bridge, 0, 0);
  const nose = bell(dx / 0.025) * bell((y - cy + 0.004) / 0.019) * f;
  add('noseLength', 0, -0.012 * nose, 0);
  add('alarWidth', dx * 0.48 * bell(dx / 0.027) * bell((y - cy + 0.008) / 0.009) * f, 0, 0);
  add('noseTip', 0, 0.008 * nose, 0.005 * nose);
  add('nasion',0,0,.006*bell(dx/.012)*bell((y-eyes)/.014)*f);
  add('tipWidth',dx*.37*bell(dx/.011)*bell((y-cy)/.009)*f,0,0);
  const mouth = bell(dx / 0.036) * bell((y - lip) / 0.014) * f;
  add('mouthWidth', dx * 0.48 * mouth, 0, 0);
  add('mouthHeight', 0, 0.01 * mouth, 0);
  const upper = bell(dx / 0.024) * bell((y - lip - 0.0055) / 0.005) * f,
    bottom = bell(dx / 0.025) * bell((y - lip + 0.006) / 0.0055) * f;
  add('upperLip', 0, 0.005 * upper, 0.003 * upper);
  add('lowerLip', 0, -0.0055 * bottom, 0.0038 * bottom);
  add('mouthCorner', 0, 0.007 * bell((ax - 0.024) / 0.01) * bell((y - lip) / 0.01) * f, 0);
  add('lipDepth', 0, 0, 0.009 * mouth);
  add('lipBow',0,.0027*upper*(bell((ax-.006)/.004)-.52*bell(dx/.004)),.0012*upper);
  add('smileBalance',0,.0035*dx/.021*mouth,0);
}

const groups = ['upperArm', 'forearm', 'upperArm', 'forearm', 'thigh', 'calf', 'thigh', 'calf'];
const joints = [5, 6, 8, 9, 11, 12, 14, 15];
const deformationKeys = [...EXTRA_SHAPE_KEYS.filter(key=>key!=='stature'), ...Object.keys(portraitFields)];
const bank = new WeakMap();
const femaleRestShapes=new WeakMap();

// The two adult female performers use different pelvis heights, lean angles
// and clothing scans. Register their base silhouette to the spine in metres.
// Keep it separate from the editable deltas so zero and saved slider values
// retain their meaning. The same field is evaluated on every garment.
function silhouetteRest(geometry,scan,anatomy) {
  const {position,skinIndex,skinWeight}=geometry.attributes, raw=position.array;
  if (scan!=='tied-knit' && scan!=='cropped-trousers') return raw;
  if(femaleRestShapes.has(geometry))return femaleRestShapes.get(geometry);
  const result=raw.slice();
  const {pelvis,points,names}=anatomy, neck=points[names.indexOf('Neck')], rise=neck.y-pelvis.y;
  const trunk=names.map(name=>['Hips','Spine','Chest'].includes(name));
  const thigh=names.map(name=>name.endsWith('UpperLeg'));
  for(let i=0;i<position.count;i++) {
    const u=(position.getY(i)-pelvis.y)/rise;
    if(u<-.76 || u>.97)continue;
    let torso=0, legs=0;
    for(let j=0;j<4;j++){
      const bone=skinIndex.getComponent(i,j), w=skinWeight.getComponent(i,j);
      if(trunk[bone])torso+=w;else if(thigh[bone])legs+=w;
    }
    if(torso+legs<.001)continue;
    const t=clamp(u,0,1), x=position.getX(i)-T.MathUtils.lerp(pelvis.x,neck.x,t),
      z=position.getZ(i)-T.MathUtils.lerp(pelvis.z,neck.z,t);
    const edge=smooth(-.76,-.58,u)*(1-smooth(.83,.97,u));
    const bust=bell((u-.64)/.154)*torso, waist=bell((u-.36)/.182)*torso;
    const hip=bell((u+.085)/.233)*(torso+legs);
    const outerThigh=bell((u+.35)/.193)*legs*smooth(.045,.126,Math.abs(x));
    // Carry the projection gently down the back of the thigh; the upper
    // lumbar hollow has a shorter transition than the glute-to-thigh fold.
    const rearHip=bell((u+.085)/(u<-.085?.34:.24))*(torso+legs);
    const front=smooth(.012,.102,z), back=1-smooth(-.071,.001,z);
    const breast=bell((Math.abs(x)-.077)/.073), glute=bell((Math.abs(x)-.081)/.095);
    result[i*3]+=edge*x*(.112*bust-.112*waist+.112*hip+.036*outerThigh);
    result[i*3+2]+=edge*(front*bust*(.031+.019*breast)-z*.115*waist
      -back*rearHip*(.020+.0115*glute)-back*outerThigh*.007);
  }
  femaleRestShapes.set(geometry,result);
  return result;
}

const limbCenterCache = new WeakMap();
function limbCenters(reference) {
  if (limbCenterCache.has(reference)) return limbCenterCache.get(reference);
  const {position:pos, skinIndex:skin, skinWeight:weights} = reference.attributes;
  // A centre line per bone, sampled down the actual limb. This adapts to bent
  // knees, loose trousers and arms held at different resting angles.
  const bins = Array.from({ length: 16 * 100 }, () => [0, 0, 0]);
  for (let i = 0; i < pos.count; i++) {
    const bone = skin.getX(i),
      k = bone * 100 + clamp(Math.floor(pos.getY(i) * 50), 0, 99);
    if (!joints.includes(bone)) continue;
    const a = bins[k],
      w = weights.getX(i);
    a[0] += pos.getX(i) * w;
    a[1] += pos.getZ(i) * w;
    a[2] += w;
  }
  // Smooth each measured section along its own bone. Duplicated UV seams
  // or one crowded slice of scan vertices must not dent the next ring.
  const centers = bins.map((_,k) => {
    const level=k%100, start=k-level;
    let x=0,z=0,total=0;
    for (let j=Math.max(0,level-2);j<=Math.min(99,level+2);j++) {
      const [px,pz,n]=bins[start+j];
      if (!n) continue;
      const f=3-Math.abs(j-level);
      x+=f*px/n; z+=f*pz/n; total+=f;
    }
    return total ? [x/total,z/total] : null;
  });
  limbCenterCache.set(reference,centers);
  return centers;
}

// Shared by the photographed body morphs and any garment built in its bind frame.
export function torsoDeltas(x,y,z,cy,torsoZ,add) {
  const ax=Math.abs(x);
  const chest=bell((y-(cy-.20))/.111);
  add('shoulders',x*.24*chest*(1-smooth(.23,.32,ax)),0,0);
  const waist=bell((y-(cy-.55))/.13)*(1-smooth(.169,.235,ax));
  add('waist',x*.31*waist,0,(z-torsoZ)*.24*waist);
  const trunk=smooth(.68,.91,y)*(1-smooth(cy-.19,cy-.10,y))*(1-smooth(.185,.25,ax));
  add('build',x*.17*trunk,0,(z-torsoZ)*.48*trunk);
}

const bodyKeys = SHAPE_GROUPS.filter(([area])=>area==='body').flatMap(([, , controls])=>controls.map(([key])=>key)).filter(key=>key!=='stature');
function prepare(source, scan, anatomy, reference=source, garment=false) {
  if (!garment && bank.has(source)) return bank.get(source);
  const {position:pos,skinIndex:skin,skinWeight:weights}=source.attributes;
  const centers=limbCenters(reference);
  const table = Object.fromEntries(
    (garment ? bodyKeys : deformationKeys).map(key => [key, { indices: [], vectors: [] }]),
  );
  let vertex;
  function add(key, x, y, z) {
    if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 0.000025) return;
    const field = table[key];
    field.indices.push(vertex);
    field.vectors.push(x, y, z);
  }
  const [cx, cy, tip, , , , chin] = features[scan];
  const hipsZ = scan === 'tied-knit' ? -0.02 : scan === 'cropped-trousers' ? 0.035 : 0.018;
  const roles=anatomy.names.map(n=>({
    trunk:['Hips','Spine','Chest','LeftUpperLeg','RightUpperLeg'].includes(n),
    thigh:n.endsWith('UpperLeg'),
    shin:n.endsWith('Leg')||n.endsWith('Foot'),
    side:anatomy.sides[n.startsWith('Left')?0:1]
  }));
  for (vertex = 0; vertex < pos.count; vertex++) {
    const x = pos.getX(vertex),
      y = pos.getY(vertex),
      z = pos.getZ(vertex),
      ax = Math.abs(x);
    if (garment) torsoDeltas(x,y,z,cy,anatomy.pelvis.z,add);
    else if (y > chin - 0.063) {
      skullRelief(scan,x,y,z,add);
      faceDeltas(scan, x, y, z, add);
    }
    const trunk = 1 - smooth(0.155, 0.215, ax);
    const neck = bell((y - (chin - 0.042)) / 0.032) * (1 - smooth(0.065, 0.095, Math.abs(x - cx)));
    add('neckWidth', (x - cx) * 0.27 * neck, 0, (z - tip + 0.105) * 0.16 * neck);
    add('shoulderSlope', 0, 0.025 * bell((y - cy + 0.204) / 0.066) * smooth(0.06, 0.155, ax), 0);
    const rib = bell((y - cy + 0.305) / 0.118) * trunk;
    add('chestWidth', x * 0.22 * rib, 0, 0);
    add('chestDepth', 0, 0, (z - hipsZ) * 0.36 * rib);
    // Localised front and back adjustments also deform the separate clothing
    // shells. Avoid the forearm as it passes the waist in the scan.
    const torso=1-smooth(.135,.188,ax);
    const belly=bell((y-(anatomy?.pelvis.y??.89)-.114)/.119)*smooth(.016,.099,z-hipsZ);
    add('abdomen',0,0,.049*torso*belly);
    const back=bell((y-cy+.313)/.133)*(1-smooth(-.094,.003,z-hipsZ))*torso;
    add('backWidth',x*.17*back,0,-.013*back);
    const pelvis = bell((y - (anatomy?.pelvis.y ?? .89)) / 0.103) * trunk;
    add('hips', x * 0.25 * pelvis, 0, 0);
    add('hipDepth', 0, 0, (z - hipsZ) * 0.48 * pelvis * (1 - smooth(-0.04, 0.055, z - hipsZ)));
    let torsoWeight=0;
    for (let j = 0; j < 4; j++) {
      const bone = skin.array[vertex * 4 + j],
        w = weights.array[vertex * 4 + j],
        index = joints.indexOf(bone);
      if (w < 0.008) continue;
      const role=roles[bone];
      if(role.trunk)torsoWeight+=w;
      if(role.thigh)thighRelief(role.side,x,y,z,w,add);
      if(role.shin)shinRelief(role.side,x,y,z,w,add);
      anatomy.influences(bone,x,y,z,add,w);
      if (index < 0) continue;
      const k = bone * 100 + clamp(Math.floor(y * 50), 0, 99),
        center = centers[k];
      if (!center) continue;
      const fraction = clamp(w * (index < 4 ? 0.38 : 0.31), 0, 0.45)
        * (index===5||index===7 ? smooth(role.side.foot.y+.009,role.side.foot.y+.114,y) : 1);
      add(groups[index], (x - center[0]) * fraction, 0, (z - center[1]) * fraction);
    }
    trunkRelief(anatomy,x,y,z,torsoWeight,add);
  }
  for (const entry of Object.values(table)) {
    entry.indices = Uint32Array.from(entry.indices);
    entry.vectors = Float32Array.from(entry.vectors);
  }
  table.medial = medialLegContacts(source,anatomy);
  if (!garment) bank.set(source, table);
  return table;
}
// Resolve independent pieces in their own rest coordinates. A waistband uses
// its pelvic weights and each leg uses its own thigh/calf centre even when a
// hand, the opposite leg or a folded jacket happens to be closer in space.
export function bindGarmentShape(source, geometry, referenceGeometry=geometry) {
  const rig=source.scene.getObjectByProperty('isSkinnedMesh',true).skeleton, anatomy=createDriverAnatomy(rig);
  const rest=silhouetteRest(geometry,source.scan,anatomy), result=new Float32Array(rest);
  let table, previous;
  function fit(value) {
    const weights=bodyKeys.map(key=>value[key]||0);
    if (previous && weights.every((w,i)=>w===previous[i])) return result;
    previous=weights;
    fit.version++;
    result.set(rest);
    if (!weights.some(Boolean)) return result;
    table ??= prepare(geometry,source.scan,anatomy,referenceGeometry,true);
    for (let k=0;k<weights.length;k++) {
      if (!weights[k]) continue;
      const {indices,vectors}=table[bodyKeys[k]];
      for(let j=0;j<indices.length;j++) {
        const at=3*indices[j], d=3*j, w=weights[k];
        result[at]+=vectors[d]*w;
        result[at+1]+=vectors[d+1]*w;
        result[at+2]+=vectors[d+2]*w;
      }
    }
    resolveMedialLegs(result,table.medial,value);
    return result;
  }
  fit.version=0;
  return fit;
}
// Blender works on a welded head. The export expands material and UV
// splits back into the indices of the original skinned GLB (metres).
function unpackHead(base64, signed){
  const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
  const view=new DataView(bytes.buffer);
  const out=signed?new Float32Array(bytes.length/2):new Uint16Array(bytes.length/2);
  for(let i=0;i<out.length;i++)
    out[i]=signed?view.getInt16(i*2,true)/headSculpts.scale:view.getUint16(i*2,true);
  return out;
}
let headIndices;
function portraitDeltas(position,scan,profile) {
  if(scan==='cropped-trousers' && headSculpts.heads[profile]){
    if(position.count!==headSculpts.count)throw Error('面部模型与车手拓扑不匹配');
    headIndices??=unpackHead(headSculpts.indices,false);
    return {indices:headIndices,vectors:unpackHead(headSculpts.heads[profile],true),ready:true};
  }
  const indices=[],vectors=[],data=portraitFields[profile][scan],chin=features[scan][6];
  if(data) for(let i=0;i<position.count;i++){
    const y=position.getY(i);
    if(y<chin-.04)continue;
    const x=position.getX(i),z=position.getZ(i);
    const v=registration(scan,x,y,z,data);
    if(Math.abs(v[0])+Math.abs(v[1])+Math.abs(v[2])>.000025) {indices.push(i);vectors.push(...v);}
  }
  return {indices:Uint32Array.from(indices),vectors:Float32Array.from(vectors),ready:true};
}

function view(base, position, normal) {
  const g = new T.BufferGeometry();
  for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
  g.setAttribute('position', position);
  g.setAttribute('normal', normal);
  g.setIndex(base.index);
  for (const s of base.groups) g.addGroup(s.start, s.count, s.materialIndex);
  g.morphTargetsRelative = base.morphTargetsRelative;
  g.morphAttributes = base.morphAttributes;
  g.boundingBox = base.boundingBox?.clone() ?? null;
  g.boundingSphere = base.boundingSphere?.clone() ?? null;
  return g;
}
export function createDriverSculpt(source, headless, scan, anatomy) {
  const original = source.attributes.position,
    originalNormals = source.attributes.normal;
  const neutral=silhouetteRest(source,scan,anatomy);
  const positions = original.clone().setUsage(T.DynamicDrawUsage),
    normals = originalNormals.clone().setUsage(T.DynamicDrawUsage);
  const geometry = view(source, positions, normals),
    cockpit = view(headless, positions, normals);
  const normalSolver = new T.BufferGeometry();
  normalSolver.setIndex(source.index);
  normalSolver.setAttribute('position', positions);
  let restNormals, table, cache;
  function set(value) {
    const values = deformationKeys.map((k) =>
      portraitFields[k] ? Number(value.faceProfile===k && Boolean(portraitFields[k][scan])) : value[k] || 0,
    );
    if (cache && cache.every((n, i) => n === values[i])) return;
    const prior = cache;
    cache = values;
    if (neutral===original.array && values.every((n) => !n)) {
      if (prior) {
        positions.array.set(original.array);
        normals.array.set(originalNormals.array);
        positions.needsUpdate = normals.needsUpdate = true;
      }
      return;
    }
    if (!restNormals) {
      normalSolver.computeVertexNormals();
      restNormals = normalSolver.attributes.normal.array.slice();
    }
    positions.array.set(neutral);
    for (let i = 0; i < deformationKeys.length; i++) {
      if (!values[i]) continue;
      const k=deformationKeys[i];
      table ??= prepare(source, scan, anatomy);
      if(portraitFields[k] && !table[k].ready) table[k]=portraitDeltas(original,scan,k);
      const { indices, vectors } = table[k];
      for (let j = 0; j < indices.length; j++) {
        const p = indices[j] * 3,
          k = j * 3;
        positions.array[p] += vectors[k] * values[i];
        positions.array[p + 1] += vectors[k + 1] * values[i];
        positions.array[p + 2] += vectors[k + 2] * values[i];
      }
    }
    if(table)resolveMedialLegs(positions.array,table.medial,value);
    normalSolver.computeVertexNormals();
    const changed = normalSolver.attributes.normal.array;
    for (let i = 0; i < changed.length; i++)
      normals.array[i] = originalNormals.array[i] + changed[i] - restNormals[i];
    geometry.normalizeNormals();
    positions.needsUpdate = normals.needsUpdate = true;
  }
  return {
    geometry,
    cockpit,
    set,
    dispose() {
      geometry.dispose();
      cockpit.dispose();
      normalSolver.dispose();
    },
  };
}

export function eyeAdjustment(scan, p, value) {
  const result = [0, 0, 0];
  faceDeltas(scan, ...p, (key, x, y, z) => {
    const w = value[key] || 0;
    result[0] += x * w;
    result[1] += y * w;
    result[2] += z * w;
  });
  const profile=portraitFields[value.faceProfile]?.[scan];
  if (profile) {
    const change = registration(scan, ...p, profile);
    for (let i = 0; i < 3; i++) result[i] += change[i];
  }
  return result;
}

// Pixel landmarks in the two-column original character atlas. Project
// from bind coordinates, so moving an eyelid or jaw carries its albedo.
const studio={
  ...maleStudio,
  studioLong:{center:392,eye:431,spacing:99,tip:559,lip:666},
  studioSport:{center:1160,eye:425,spacing:103,tip:558,lip:669},
};
function studioProjection(scan,face){
  const [cx,cy,tip,eye,brow,lip,chin,spacing]=features[scan];
  const f=x=>x.toFixed(6);
  if(scan.startsWith('male-')){
    const scale=face.spacing/spacing;
    return `
        vec2 local=registeredHead.xy-vec2(${f(cx)},${f(cy)});
        float v=local.y;
        float ey=${f(eye-cy)},mouth=${f(lip-cy)};
        float py=${f(face.tip)}-v*mix(${f((face.lip-face.tip)/(cy-lip))},${f((face.tip-face.eye)/(eye-cy))},smoothstep(-.013,.013,v));
        py=mix(py,${f(face.eye)}-(v-ey)*2330.,smoothstep(ey,ey+.025,v));
        py=mix(py,${f(face.lip)}-(v-mouth)*2380.,1.-smoothstep(mouth-.024,mouth,v));
        // Unroll the temples past the eye corners. A flat projection
        // otherwise copies the eyebrow around the side of the skull.
        float depth=${f(tip)}-registeredHead.z;
        float arc=abs(local.x)+.19*max(0.,depth-.038)*smoothstep(.032,.058,abs(local.x));
        float mapped=arc*mix(2420.,${f(scale)},1.-smoothstep(.009,.040,abs(v-ey)));
        // Fall off before the ears in the source. The player's actual ear
        // and the hair behind it must never sample the flat portrait.
        float px=${f(face.center)}+sign(local.x)*min(mapped,127.);
        vec2 faceUV=vec2(px/2172.,1.-py/724.);
        vec4 portrait=texture2D(registeredPortrait,faceUV);
        float inset=length((local-vec2(0.,-.005))/vec2(.078,.099));
        portrait.a=(1.-smoothstep(.75,1.,inset))*(1.-smoothstep(.059,.084,v))*
          (1.-smoothstep(.049,.085,depth))*(1.-smoothstep(109.,146.,mapped));
        // Keep sideburns, ears and nape in their own UVs. Blend pigment
        // across the original stubble without painting the lips onto the jaw.
        float jawMask=smoothstep(-.014,.011,-v)*(1.-smoothstep(.066,.094,-v))*(1.-smoothstep(.109,.137,depth));
        float lateral=smoothstep(.025,.053,abs(local.x));
        vec3 cheek=texture2D(registeredPortrait,vec2((${f(face.center)}+sign(local.x)*104.)/2172.,1.-${f((face.eye+face.tip)/2)}/724.)).rgb*registeredSkinGain;
        float clean=jawMask*lateral*${face===maleStudio.anchor?'0.0':'.87'};
        vec3 cleanSkin=cheek*(.68+.27*smoothstep(-.085,-.018,v))*(.72+.30*smoothstep(.015,.17,originalSkin.r));
        originalSkin=mix(originalSkin,cleanSkin,clean);
        float scalp=max(smoothstep(${f(brow-cy+.012)},${f(brow-cy+.063)},v),
          smoothstep(.078,.154,depth)*smoothstep(${f(chin-cy-.005)},${f(eye-cy+.01)},v));
        float shade=dot(originalSkin,vec3(.2126,.7152,.0722));
        float locks=scalp*(1.-smoothstep(.087,.22,shade));
        ${face.silver?`originalSkin=mix(originalSkin,vec3(1.,.97,.94)*(.036+1.12*sqrt(max(0.,shade))),locks);`:
          `originalSkin=mix(originalSkin,vec3(1.,.93,.88)*shade*${face.center>900?'.51':'.85'},locks);`}`;
  }
  return `
        vec2 local=registeredHead.xy-vec2(${f(cx)},${f(cy)});
        float v=local.y;
        float ey=${f(eye-cy)},mouth=${f(lip-cy)};
        // The forehead and jaw retain a natural scale outside the landmarks.
        float py=${f(face.tip)}-v*mix(${f((face.lip-face.tip)/(cy-lip))},${f((face.tip-face.eye)/(eye-cy))},smoothstep(-.014,.014,v));
        py=mix(py,${f(face.eye)}-(v-ey)*3160.,smoothstep(ey,ey+.029,v));
        py=mix(py,${f(face.lip)}-(v-mouth)*3190.,1.-smoothstep(mouth-.025,mouth,v));
        float px=${f(face.center)}+local.x*mix(3260.,${f(face.spacing/spacing)},1.-smoothstep(.008,.041,abs(v-ey)));
        vec4 portrait=texture2D(registeredPortrait,vec2(px/1536.,1.-py/1024.));
        float inset=length((local-vec2(0.,.006))/vec2(.074,.085));
        portrait.a=1.-smoothstep(.79,1.,inset);
        vec2 faceUV=vec2(.5);`;
}

const textures = new Map(),
  materialCache = new WeakMap();
function faceTexture(scan,profile) {
  const id=maleStudio[profile]?'men':studio[profile]?'studio':profile+'-'+scan;
  if (!textures.has(id)) {
    const file = profile==='wonyoung' ? (scan === 'cropped-trousers' ? 'carla' : 'sophia') : id;
    const url=studio[profile]?'assets/models/driver-'+id+'.webp':'assets/models/driver-portrait-'+file+'.webp?v=2';
    const map = new T.TextureLoader().load(url, () => {
      if (typeof globalThis.dispatchEvent === 'function')
        globalThis.dispatchEvent(new Event('driver-appearance-texture'));
    });
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    textures.set(id, map);
  }
  return textures.get(id);
}
export function portraitMaterial(original, scan, profile='wonyoung') {
  if ((!portraitFields[profile]?.[scan] && !studio[profile]) || typeof document === 'undefined') return original;
  const id=profile+'-'+scan;
  const refine=scan==='cropped-trousers'&&!!headSculpts.heads[profile];
  let byScan = materialCache.get(original);
  if (!byScan) {
    byScan = new Map();
    materialCache.set(original, byScan);
  }
  if (byScan.has(id)) return byScan.get(id);
  const [cx, cy, tip] = features[scan];
  const reference=portraitSkinReferences(scan,profile);
  const base=new T.Color(reference.photo), target=new T.Color(reference.scan);
  const correction=new T.Vector3(target.r/base.r,target.g/base.g,target.b/base.b);
  function fit(m) {
    if (!/Skin_Hair_Shoes|Fitted_Chinese_Portrait|photographed_clothes_skin/.test(m.name)) return m;
    const out = m.clone(),
      previous = m.onBeforeCompile,
      key = m.customProgramCacheKey(),
      map = faceTexture(scan,profile);
    out.onBeforeCompile = function (shader, ...args) {
      previous.call(out, shader, ...args);
      shader.vertexShader =
        'varying vec3 registeredHead;\n' +
        (shader.vertexShader.includes('attribute vec3 _driverRest') ? '' : 'attribute vec3 _driverRest;\n') +
        shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n registeredHead=_driverRest;',
      );
      // The event portrait includes fine shadows inside the nostrils and lid
      // folds. Keep large-scale head lighting but avoid shading those a second time
      // with the different crease normals of the underlying scanned person.
      shader.vertexShader = shader.vertexShader.replace(
        '#include <morphnormal_vertex>',
        `#include <morphnormal_vertex>
        {
          vec2 facePlane=(_driverRest.xy-vec2(${cx.toFixed(5)},${cy.toFixed(5)}));
          float facialFront=smoothstep(${(tip - 0.082).toFixed(5)},${(tip - 0.047).toFixed(5)},_driverRest.z);
          float internalFace=1.-smoothstep(.70,1.,length(facePlane/vec2(.077,.095)));
          vec2 fromNose=facePlane-vec2(0.,-.004);
          vec2 radius=fromNose/vec2(.019,.032);
          vec2 ridgeNormal=fromNose*vec2(42.,18.)*exp(-dot(radius,radius));
          vec3 broadNormal=normalize(vec3(facePlane*vec2(12.8,5.8)+ridgeNormal,1.));
          objectNormal=normalize(mix(objectNormal,broadNormal,facialFront*internalFace*${refine?'.52':'.86'}));
        }`,
      );
      shader.uniforms.registeredPortrait = { value: map };
      shader.uniforms.registeredSkinGain = { value: correction };
      shader.fragmentShader =
        'varying vec3 registeredHead; uniform sampler2D registeredPortrait; uniform vec3 registeredSkinGain; float registeredCoverage; float registeredHair;\n' +
        withFacePigment(shader.fragmentShader,scan).replace(
          '#include <map_fragment>',
          `#include <map_fragment>
        {
        vec3 originalSkin=diffuseColor.rgb;
        ${studio[profile]?studioProjection(scan,studio[profile]):`vec2 pixels=(registeredHead.xy-vec2(${cx.toFixed(5)},${cy.toFixed(5)}))*vec2(2571.42857,-2571.42857)+360.;
        vec2 faceUV=(pixels-vec2(95.,65.))/vec2(530.,590.);
        vec4 portrait=texture2D(registeredPortrait,vec2(faceUV.x,1.-faceUV.y));`}
        float front=smoothstep(${(tip - 0.108).toFixed(5)},${(tip - 0.06).toFixed(5)},registeredHead.z);
        ${profile==='sehun'?`
        // Fade the donor stubble below the lip and along the jaw.
        vec3 cheekTone=texture2D(registeredPortrait,vec2(.676,.54)).rgb*registeredSkinGain;
        float beard=(1.-smoothstep(1.550,1.583,registeredHead.y))*
          smoothstep(1.505,1.530,registeredHead.y)*smoothstep(.018,.075,registeredHead.z);
        originalSkin=mix(originalSkin,cheekTone*(.65+.41*smoothstep(.030,.19,originalSkin.r)),.84*beard);`:''}
        ${refine?`
        // Local contrast at the photographed brows and lashes. Match the
        // two iris centres separately and keep catchlights inside the lids.
        vec2 p=registeredHead.xy;
        // Feather only the contaminated edge of each photograph into its
        // opposite cheek. Keep the rest of the natural asymmetry intact.
        ${profile==='wonyoung'?'':`
        float repair=${profile==='irene'?
          'smoothstep(.037,.055,p.x)*(1.-smoothstep(1.597,1.626,p.y))':
          profile==='karina'?'smoothstep(.021,.041,-p.x)*smoothstep(1.585,1.610,p.y)*(1.-smoothstep(1.638,1.660,p.y))':
          'smoothstep(.016,.042,p.x)*(1.-smoothstep(1.574,1.610,p.y))'};
        vec4 clean=texture2D(registeredPortrait,vec2(1.-faceUV.x,1.-faceUV.y));
        portrait=mix(portrait,clean,repair);
        `}
        vec2 eyePos=p.x<0.?vec2(-.0318,1.6145):vec2(.0321,1.6138);
        vec2 eye=p-eyePos;
        float lids=1.-smoothstep(.64,1.06,length(eye/vec2(.0165,.0043)));
        float brow=1.-smoothstep(.5,1.14,length((p-vec2(sign(p.x)*.034,1.635))/vec2(.024,.007)));
        float lashes=1.-smoothstep(.56,1.15,length(eye/vec2(.019,.008)));
        float ink=1.-smoothstep(.03,.49,dot(portrait.rgb,vec3(.22,.70,.08)));
        portrait.rgb*=1.-ink*(${profile==='wonyoung'?'.38*brow+.31*lashes':'.14*brow+.22*lashes'});
        // Soften the transition into the profile before the rectangular
        // portrait edges or the edge of the donor temple can show.
        float outer=smoothstep(.043,.067,abs(p.x));
        float jawLine=1.505+.032*smoothstep(.022,.078,abs(p.x));
        float lateral=smoothstep(jawLine-.023,jawLine+.003,p.y)*
          (1.-smoothstep(1.614,1.661,p.y))*smoothstep(.014,.041,registeredHead.z);
        // The face and cranium are separate materials in the GLB. Continue
        // a common cheek colour across their join, then fade toward the ear.
        vec3 skinSide=texture2D(registeredPortrait,vec2(.315,.507)).rgb*registeredSkinGain;
        skinSide=mix(skinSide,vec3(.44,.165,.109),.4)*(.69+.23*smoothstep(jawLine-.005,1.592,p.y));
        originalSkin=mix(originalSkin,skinSide,lateral);
        portrait.a*=1.-outer*(1.-smoothstep(.071,.092,registeredHead.z));
        ${profile==='yifei'?`
        float shadow=1.-smoothstep(.42,1.,length((p-vec2(-.003,1.574))/vec2(.020,.012)));
        portrait.rgb=mix(portrait.rgb,skinSide/registeredSkinGain,shadow*.26);
        `:''}
        float iris=1.-smoothstep(.0037,.0054,length(eye));
        float pupil=1.-smoothstep(.0013,.0028,length(eye));
        float glint=1.-smoothstep(.00022,.00088,length(eye-vec2(-.0015,.0011)));
        float detail=1.-smoothstep(.0005,.0018,fwidth(eye.x));
        portrait.rgb*=1.-lids*(.20*iris+.42*pupil);
        portrait.rgb+=vec3(.69,.63,.57)*lids*glint*detail;
        float lipMask=1.-smoothstep(.54,1.03,length((p-vec2(0.,1.548))/vec2(.027,.013)));
        portrait.rgb=mix(portrait.rgb,portrait.rgb*vec3(.98,.94,.92),lipMask);
        float lipLight=1.-smoothstep(.00038,.00165,abs(p.y-1.544+11.25*p.x*p.x));
        portrait.rgb+=vec3(.055,.040,.036)*lipLight*lipMask*detail;
        `:''}
        float mask=step(0.,faceUV.x)*step(faceUV.x,1.)*step(0.,faceUV.y)*step(faceUV.y,1.)*front;
        registeredCoverage=portrait.a*mask;
        float pigment=driverFacePigment(registeredHead.xy,portrait.rgb);
        vec3 matched=mix(portrait.rgb,portrait.rgb*registeredSkinGain,pigment);
        diffuseColor.rgb=mix(originalSkin,matched,registeredCoverage);
        ${refine?'registeredCoverage=max(registeredCoverage,lateral);':''}
        registeredHair=${maleStudio[profile]?'locks':'0.'};
        ${maleStudio[profile]?'registeredCoverage=max(registeredCoverage,clean);':''}
        }`,
        );
    };
    out.customProgramCacheKey = () => key + '|'+profile+'-registered-v5|' + scan;
    function release() {
      m.removeEventListener('dispose', release);
      out.dispose();
    }
    m.addEventListener('dispose', release);
    return out;
  }
  const out = Array.isArray(original) ? original.map(fit) : fit(original);
  byScan.set(id, out);
  return out;
}
