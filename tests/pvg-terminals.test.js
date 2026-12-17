import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';

const base = new URL('../dist/assets/routes/pudong-airport/', import.meta.url);
const survey = JSON.parse(readFileSync(new URL('terminals.json', base)));
const buffer = readFileSync(new URL('terminals.glb', base));
const doc = JSON.parse(buffer.subarray(20, 20 + buffer.readUInt32LE(12)));
const bounds = new Map();

function visit(i, parent, ancestor) {
  const node = doc.nodes[i];
  const objectName = node.name ?? ancestor;
  const transform = node.matrix ? new Matrix4().fromArray(node.matrix) :
    new Matrix4().compose(new Vector3(...(node.translation ?? [0,0,0])),
      new Quaternion(...(node.rotation ?? [0,0,0,1])),new Vector3(...(node.scale ?? [1,1,1])));
  transform.premultiply(parent);
  if (node.mesh != null) {
    const box = bounds.get(objectName) ?? new Box3();
    for (const p of doc.meshes[node.mesh].primitives) {
      const acc = doc.accessors[p.attributes.POSITION];
      let scale = 1;
      if (acc.normalized && acc.componentType === 5123) scale = 1/65535;
      if (acc.normalized && acc.componentType === 5122) scale = 1/32767;
      const min = new Vector3(...acc.min).multiplyScalar(scale);
      const max = new Vector3(...acc.max).multiplyScalar(scale);
      box.union(new Box3(min,max).applyMatrix4(transform));
    }
    bounds.set(objectName,box);
  }
  for (const child of node.children ?? []) visit(child,transform,objectName);
}
const root = new Matrix4().makeTranslation(survey.origin[0],.115,survey.origin[1]);
for (const i of doc.scenes[doc.scene].nodes) visit(i,root,'');

test('original terminal halls and the two control towers occupy their separate georeferenced footprints',()=>{
  const t1 = bounds.get('T1'), t2 = bounds.get('T2'),sat = bounds.get('Satellite_S1_S2');
  assert.ok(t1.max.z-t1.min.z>1220 && t2.max.z-t2.min.z>1270);
  assert.ok(t1.getCenter(new Vector3()).x+600<t2.getCenter(new Vector3()).x);
  assert.ok(sat.min.z>Math.max(t1.max.z,t2.max.z)+240);
  assert.ok(sat.max.x-sat.min.x>1050 && sat.max.z-sat.min.z>930);
  // The source tower includes a rooftop cap above the cab.
  const west = bounds.get('pvg_control_tower'), east=bounds.get('PVG_east_control_tower');
  const center=west.getCenter(new Vector3());
  assert.ok(Math.hypot(center.x-(121.802237-121.496)*111195*Math.cos(31.226*Math.PI/180),
    center.z-(31.226-31.143693)*111195)<1);
  assert.ok(west.max.y>100 && east.max.y>32 && east.max.y<west.max.y);
  assert.ok(east.min.x>west.max.x+2600);
});

test('the model retains the two contemporary satellite wings, split boarding bridge batches and pinned model sources',()=>{
  assert.deepEqual(survey.satellites,[469939227,727016358]);
  assert.equal(survey.bridgeCounts.boardingSegments,248);
  assert.equal(survey.bridgeCounts.fixedConcourseFootprints,189);
  assert.equal(survey.bridgeCounts.roofLightAxes,27);
  const groups=[...bounds.keys()].filter(n=>n?.startsWith('PVG_boarding_bridges_'));
  assert.ok(groups.length>=10);
  assert.ok(doc.materials.some(m=>m.name==='FG_terminal_3' && m.pbrMetallicRoughness.baseColorTexture));
  const original=survey.sources.find(s=>s.url.includes('/20161229a/ZSPD/tree/'));
  assert.equal(original.license,'GPL-2.0-or-later');
  assert.equal(readFileSync(new URL(original.source,base)).subarray(0,6).toString('hex'),'fd377a585a00');
});
