import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3, Scene} from 'three';
import {nanjingBuildingRow,nanjingBuildingTags,nanjingFrontages} from '../src/nanjing-building-survey.js';
import {addNanjingFrontages} from '../src/nanjing-frontages.js';
import {streetBuildingRows} from '../src/drivable-clearance.js';

const asset=file=>JSON.parse(readFileSync(new URL('../dist/assets/'+file,import.meta.url)));
test('the native and streamed city use the Shimao podium and preserve its three separate tower parts',()=>{
  const tile=asset('city-world/tiles/-3_-2.json').b;
  const event=asset('routes/yanan-central/city.json').buildings;
  const wanted=[51317372,524255216,524255217,524255218];
  for (const [rows,isTile] of [[tile,true],[event,false]]) {
    const originals=rows.filter(b=>wanted.includes(b[5]));
    assert.equal(originals.length,4);
    const corrected=streetBuildingRows(originals,isTile);
    assert.deepEqual(wanted.map(id=>corrected.find(row=>row[5]===id)[0]),[48.43,246,185,246]);
    assert.equal(originals.find(r=>r[5]===51317372)[0],333);
    const top=corrected.find(r=>r[5]===51317372);
    assert.equal(nanjingBuildingRow(top),top);
    assert.equal(nanjingBuildingTags(top[5]).levels,10);
  }
});

test('mapped shop signs stay on a directly visible facade and never duplicate dedicated models',()=>{
  const fronts=nanjingFrontages.filter(row=>row.kind==='frontage');
  assert.ok(fronts.length>=55);
  assert.equal(new Set(nanjingFrontages.map(row=>row.id)).size,nanjingFrontages.length);
  assert.ok(nanjingFrontages.some(r=>r.kind==='sideStreetView'));
  const drawn=[];
  for (const r of nanjingFrontages) for(const place of r.mappedPlaces??[]) {
    if(!place.anchor) continue;
    assert.equal(r.kind,'frontage');assert.ok(!r.specialModel);
    const [x,z]=place.anchor,[a,b,c,d]=r.walls[place.wall];
    const length=Math.hypot(c-a,d-b);
    const projection=((x-a)*(c-a)+(z-b)*(d-b))/length;
    assert.ok(projection>-.01 && projection<=length+.01);
    assert.ok(Math.abs((x-a)*(d-b)-(z-b)*(c-a))/length<.02);
    drawn.push(place.name);
  }
  for(const shop of ['沈大成','真老大房','蔡同德堂','Apple 南京东路'])
    assert.ok(drawn.includes(shop));
  const corner=nanjingFrontages.find(b=>b.id===1196661453);
  assert.ok(corner.shell.length>=8 && corner.surveyProject.sources.includes('centuryBuilder'));
});

test('street and roof details form finite batches, accept night lighting and release their scene',()=>{
  const style={addColorStop(){}};
  const ctx=new Proxy({createLinearGradient:()=>style},{get:(obj,key)=>obj[key]??(()=>{})});
  const original=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  try {
    const scene=new Scene(), result=addNanjingFrontages(scene,true);
    const bounds=new Box3().setFromObject(result.group);
    assert.ok(bounds.min.x<-2400 && bounds.max.x>-1550);
    assert.ok(bounds.max.y>333 && bounds.max.y<334);
    assert.ok(result.group.children.every(mesh=>Number.isFinite(mesh.geometry.attributes.position.array[0])));
    assert.ok(result.group.children.length<100);
    const inks=result.group.children.find(mesh=>mesh.material.emissiveMap)?.material;
    assert.ok(inks.emissiveIntensity>.5);
    const cornerScreen=result.group.children.flatMap(mesh=>{
      if(!mesh.material.emissiveMap) return [];
      const positions=mesh.geometry.attributes.position.array;
      const widths=[];
      for(let j=0;j<positions.length;j+=12) {
        const [x,y,z,xx,,zz]=positions.slice(j,j+6);
        if(x>-1950 && x<-1920 && Math.abs(y-12.64)<.02 && z<-1313) {
          assert.ok(Math.abs(positions[j+7]-y-7.3)<.002);
          widths.push(Math.hypot(xx-x,zz-z));
        }
      }
      return widths;
    });
    assert.ok(cornerScreen.length>=4);
    assert.ok(Math.abs(cornerScreen.reduce((a,b)=>a+b,0)-18)<.02);
    result.setNight(false);assert.ok(inks.emissiveIntensity<.1);
    result.dispose();assert.equal(scene.children.length,0);
  } finally {
    if(original)globalThis.document=original;else delete globalThis.document;
  }
});
