import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Scene } from 'three';
import { loadNetwork } from '../tools/audit_local_street_network.mjs';
import { attachBundStreetLights, isBundLightPosition } from '../src/bund-street-lights.js';
import { streetLighting } from '../src/street-lights.js';
import truss from '../src/waibaidu-bridge-layout.json' with {type:'json'};

const { main } = loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));

test('the Bund registers one physical head per shared light and uses world position across route changes', () => {
  const scene=new Scene(), lights=streetLighting(scene,true);
  const mounted=attachBundStreetLights(scene,main,lights,true);
  assert.equal(attachBundStreetLights(scene,main,lights,true),mounted);
  assert.equal(scene.children.filter(o=>o===mounted.group).length,1);
  assert.equal(mounted.group.userData.streetLightCounts.bridge,3);
  const points=scene.children.filter(o=>o.isPointLight);
  for (const [id,s] of [['waibaidu',77],['waibaidu',370],['bund-lujiazui',48],['bund-lujiazui',725]]) {
    const position=main.road(id).at(s);
    assert.equal(isBundLightPosition(main,position.x,position.z),true);
    function sources(station) {
      lights.update(station,position);
      return points.filter(l=>l.intensity>0).map(l=>[...l.position.toArray(),l.intensity]);
    }
    const normal=sources(s);
    assert.ok(normal.length>0 && normal.length<=4);
    assert.equal(new Set(normal.map(l=>l.slice(0,3).join())).size,normal.length);
    assert.deepEqual(sources(9000),normal);
  }
  const crossStreet=main.road('bund-lujiazui').at(722.5,26.9);
  assert.equal(isBundLightPosition(main,crossStreet.x,crossStreet.z),true);
  assert.equal(isBundLightPosition(main,4000,3000),false);
  lights.setNight(false);
  lights.update(0,main.road('waibaidu').at(77));
  assert.ok(points.every(l=>l.intensity===0));
  mounted.dispose(); mounted.dispose();
  lights.setNight(true);
  lights.update(77,main.road('waibaidu').at(77));
  assert.ok(points.every(l=>l.intensity===0));
  assert.ok(!scene.getObjectByName(mounted.group.name));
  const again=attachBundStreetLights(scene,main,lights,true);
  lights.update(77,main.road('waibaidu').at(77));
  assert.equal(points.filter(l=>l.intensity>0).length,2);
  // The bridge asset and the signal furniture use the same world elevations.
  assert.ok(points.filter(l=>l.intensity>0).every(l=>Math.abs(l.position.y-6.768)<.001));
  const road=main.road('waibaidu'), [from,to]=road.data.trussDeck.span, mid=(from+to)/2;
  const axis=road.at(mid);
  for (const [half,panel] of truss.laneControlPortals) {
    const along=(half ? truss.bearingGap/2 : -truss.bearingGap/2-truss.spanLength)
      + panel*truss.spanLength/(truss.topChordHeights.length-1);
    lights.update(mid+along,road.at(mid+along));
    const mounted=points.filter(l=>l.intensity>0 && Math.abs(l.position.y-6.768)<.001);
    assert.equal(mounted.length,2);
    for (const {position} of mounted)
      assert.ok(Math.abs((position.x-axis.x)*axis.tx+(position.z-axis.z)*axis.tz-along)<.01);
  }
  again.dispose();
});

test('surveyed light geometry is identical in independent scenes and has one phase per LED vertex', () => {
  const a=attachBundStreetLights(new Scene(),main,null,true);
  const b=attachBundStreetLights(new Scene(),main,null,false);
  assert.equal(a.group.children.length,b.group.children.length);
  for(const [i,node] of a.group.children.entries()) {
    const positions=node.geometry.attributes.position;
    assert.ok(positions.array.every(Number.isFinite));
    assert.deepEqual(positions.array,b.group.children[i].geometry.attributes.position.array);
    const phases=node.geometry.attributes.lampCycle;
    if (phases) {
      assert.equal(phases.count,positions.count);
      assert.ok(phases.array.every(Number.isFinite));
    }
  }
  a.dispose(); b.dispose();
});
