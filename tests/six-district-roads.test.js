import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';

const assets = fileURLToPath(new URL('../dist/assets/',import.meta.url));
const {graph} = loadNetwork(assets);

test('Xujiahui and Zhangjiang can be driven between in both directions on the registered approaches', () => {
  const sites = [
    {x:-6016.13, z:3901.86, way:1068916348, name:'南丹东路'},
    {x:9507.59, z:2174.97, way:1338361251, name:'祖冲之路'},
  ].map(({x,z,way,name}) => {
    const hit = graph.nearest(x,z,{radius:1,y:0});
    assert.ok(hit,name);
    assert.equal(hit.road.title,name);
    assert.deepEqual(hit.road.data.osmWays,[way]);
    return {road:hit.road.id,s:hit.s};
  });
  for (const [from,to] of [sites,sites.toReversed()]) {
    const path = graph.path(from,to);
    assert.ok(path.length > 14000 && path.length < 45000);
    assert.equal(path.legs[0].road,from.road);
    assert.equal(path.legs.at(-1).road,to.road);
  }
});

test('the six-area map audit includes whole centrelines in Pudong and Xuhui, with Lujiazui counted only once', () => {
  const coverage = JSON.parse(readFileSync(new URL('../tools/surveys/central-road-coverage.json',import.meta.url)));
  const areas = coverage.districts;
  for (const name of ['黄浦区','静安区','徐汇区','虹口区','陆家嘴街道','浦东新区']) {
    const area=areas[name];
    assert.ok(area.sourceCentrelineKm > 100,name);
    const checked=Object.entries(area.verifiedFieldAlignments ?? {});
    assert.ok(checked.every(([way,detail])=>way==='1074537484' &&
      detail.register==='gaohang-parcel-access.json' && detail.surveyedMetres>330 && detail.surveyedMetres<340));
    assert.equal(area.waysWithWholeCentrelineMatched+checked.length,area.motorWays,name);
    const shifted=checked.reduce((sum,[,row])=>sum+row.unmatchedSourceMetres/1000,0);
    assert.ok(Math.abs(area.matchingPaintedCentrelineKm+shifted-area.sourceCentrelineKm)<0.002,name);
  }
  assert.ok(areas['浦东新区'].sourceCentrelineKm>10000);
  assert.ok(areas['徐汇区'].sourceCentrelineKm>650);
  const union=coverage.uniqueWaysAcrossDistricts;
  assert.equal(union.waysWithWholeCentrelineMatched+Object.keys(union.verifiedFieldAlignments ?? {}).length,union.motorWays);
  assert.ok(union.motorWays <= Object.entries(areas).filter(([key])=>key!=='陆家嘴街道')
    .reduce((sum,[,area])=>sum+area.motorWays,0));
  const updated=coverage.updatedExtract,checked=updated.usingSurveyedPhysicalLayers;
  assert.deepEqual(checked.sourceAndModelLayers,{'93869178':[0,-1],'93872627':[0,-1],'93874047':[0,-1]});
  assert.equal(checked.wholeCentrelinesAtSameLayer+Object.keys(checked.unmatchedMetresByWay).length,updated.motorWays);
  assert.deepEqual(Object.keys(checked.unmatchedMetresByWay).sort(),['1074537484','226902646','226902656','226902657']);
});
