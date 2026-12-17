import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {Scene} from 'three';
import {streetBuildingRows} from '../src/drivable-clearance.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {addBuildingWalls, createWalkSurfaces} from '../src/walk-surfaces.js';

const asset = file=>JSON.parse(readFileSync(new URL('../dist/assets/'+file,import.meta.url)));
const tile = key=>asset('city-world/tiles/'+key+'.json').b;
const native = ([h,ring,base,style,holes,id,tags])=>[h,base,ring,style,holes,id,0,tags];
function pedestrianRoom(rows) {
  const scene = new Scene(), walls=new StreetAcoustics();
  scene.userData.walls=walls;
  for (const [height,base,ring,,holes] of rows) addBuildingWalls(walls,ring,holes,base,height);
  return createWalkSurfaces({scene, network:{nearby:()=>[]},
    survey:{extent:[-16000,-18000,45000,45000],wet:()=>false}}).room;
}

test('Daning surface offices leave both driveways open and retain the separately mapped mall',()=>{
  const originals=tile('-6_-7').filter(row=>[1365925841,1365925846].includes(row[5]));
  assert.equal(originals.length,2);
  const city=streetBuildingRows(originals,true).map(native), race=streetBuildingRows(originals.map(native));
  for (let i=0;i<city.length;i++) assert.deepEqual(city[i].slice(0,7),race[i].slice(0,7));
  assert.equal(city.length,21);
  assert.equal(new Set(city.map(row=>row[5])).size,city.length);
  assert.ok(!city.some(row=>row[5]===1365925841));
  assert.ok(city.some(row=>row[5]===1365925846));
  const room=pedestrianRoom(city);
  assert.ok(room(-5929.4,-6346.79,.4) && room(-5833.7,-6199.93,.4));
  assert.ok(!room(-5954.8,-6280.2,0));  // Western office.
  assert.ok(!room(-5857,-6406,0));      // Baoyan Mall.
  assert.ok(!room(-5677,-6156,0));      // Southeast courtyard building.
});

test('the underground airport railway central box contributes no surface wall in either renderer',()=>{
  const station=1088983812;
  const airport=asset('routes/pudong-airport/city.json').buildings.filter(row=>row[5]===station);
  const streamed=tile('28_7').filter(row=>row[5]===station);
  assert.equal(airport.length,1);
  assert.equal(streamed.length,1);
  const nativeStation=streetBuildingRows(airport);
  assert.deepEqual(nativeStation,[]);
  assert.deepEqual(streetBuildingRows(streamed,true),[]);
  assert.ok(pedestrianRoom(nativeStation)(29036.6,8294.3,1.2));
  const above=[...tile('28_7'),...tile('28_8')].filter(row=>[230069192,39023151,41128791].includes(row[5]));
  assert.deepEqual(new Set(streetBuildingRows(above,true).map(row=>row[5])),new Set([230069192,39023151,41128791]));
  const landmark=asset('city-world/landmarks/catalog.json').entries.find(row=>row.id==='pudong-airport-site-6');
  assert.deepEqual(landmark.replaceIds,[230069192]);
});
