import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';
import {Batch} from '../src/city-geometry.js';
import {streetBuildingRows} from '../src/drivable-clearance.js';
import {decodeWukangBuildings,hengfuIndex,nearHengfu,wukangBuildingStream} from '../src/hengfu-streetscape.js';
import {FacadeBatch} from '../src/night-facades.js';
import {building} from '../src/route-scene.js';

const assets = new URL('../dist/assets/',import.meta.url);
const read = file => readFileSync(new URL(file,assets));
const prefix = 'streets/hengfu/buildings/';
const report = JSON.parse(read(prefix+'survey.json'));
const historic = hengfuIndex(JSON.parse(gunzipSync(read('streets/hengfu/blocks.json.gz'))));
const readTile = async file => JSON.parse(gunzipSync(read(prefix+file)));
const worldTiles = new Set(JSON.parse(read('city-world/tiles/index.json')).tiles.map(([x,z])=>x+'_'+z));

test('the Wukang building tiles cover all radial bands, retain courtyards and encode traceable building owners',async () => {
  const ids=new Set(), origins=new Map(), heights=new Map();
  let polygons=0,courtyards=0;
  for (const [key,revision] of Object.entries(report.tiles)) {
    const path=key+'.'+revision+'.json.gz', cell=key.split('_').map(Number);
    assert.equal(createHash('sha256').update(read(prefix+path)).digest('hex').slice(0,12),revision);
    const tile=decodeWukangBuildings(await readTile(path),...cell);
    for (const [h,ring,base,,holes,id,tags] of tile.rows) {
      assert.ok(ring.length>=3 && h>base && Number.isSafeInteger(id));
      assert.deepEqual(ring[0].map(n=>Math.floor(n/1024)),cell);
      assert.ok(holes.every(r=>r.length>=3));
      assert.ok(tags.footprintSource && tags.heightSource);
      if (!ids.has(id)) {
        ids.add(id);
        origins.set(tags.footprintSource,(origins.get(tags.footprintSource)??0)+1);
        heights.set(tags.heightSource,(heights.get(tags.heightSource)??0)+1);
      }
      polygons++;courtyards+=holes.length;
    }
    // A street may now have a wider surveyed mouth than at the time of the
    // source tile bake. Both scene formats must keep every owner and draw
    // the same corrected footprint, including the original top storey.
    const nativeRow = ([h,ring,base,style,holes,id,tags])=>[h,base,ring,style,holes,id,0,tags];
    for (const raw of tile.rows) {
      const registered = streetBuildingRows([raw],true);
      assert.ok(registered.length>0 && registered.some(row=>row[0]===raw[0]));
      assert.ok(registered.every(row=>row[5]===raw[5] && row[3]===raw[3]));
      for (const row of registered) {
        assert.deepEqual({...row[6],shopWalls:raw[6].shopWalls},{...raw[6],shopWalls:raw[6].shopWalls});
        assert.ok((row[6].shopWalls??[]).every(i=>Number.isInteger(i) && i>=0 && i<row[1].length));
      }
      assert.deepEqual(registered.map(nativeRow),streetBuildingRows([nativeRow(raw)]));
    }
  }
  assert.ok(ids.size>9000);
  assert.equal(ids.size,report.features);
  assert.equal(polygons,report.renderedPolygons);
  assert.equal(courtyards,report.courtyards);
  assert.deepEqual(Object.fromEntries(origins),report.footprintsBySource);
  assert.deepEqual(Object.fromEntries(heights),report.heightsBySource);
  assert.ok(report.octantsClockwiseFromNorth.every(n=>n>300));
  assert.ok(report.radialBands500m.every(n=>n>600));
  assert.equal(report.groundPolygonsOnCarriageways,0);
  assert.equal(report.polygonsOnRenderedRoadDecksAtVehicleHeight,0);
  const wallOverlaps = report.registeredGroundWallOverlapSquareMetres;
  for (const landmark of ['hengfu-wukang-mansion','hengfu-wukang-guofumen','yanan-mid-kunlun']) {
    assert.equal(wallOverlaps[landmark],0,landmark);
  }
  assert.ok(Object.values(wallOverlaps).every(area=>area===0));
  assert.ok(nearHengfu([-7800,2250,-7750,2300]));
  assert.ok(nearHengfu([-6100,4050,-6050,4100]));
});

test('free driving and event routes resolve the same footprint fragments, side-specific shop walls and landmark ids',async () => {
  const counts=new Map();
  const stream=wukangBuildingStream(historic,async path=>{
    counts.set(path,(counts.get(path)??0)+1);
    return readTile(path);
  });
  await stream.tileRows([],2,2);
  assert.equal(counts.size,0);
  await Promise.all([stream.tileRows([],-6,2),stream.tileRows([],-6,2)]);
  assert.equal([...counts.values()][0],1);
  const active=new Map();
  const signature=(id,ring)=>id+'/'+ring[0].join(',')+'/'+ring.length;
  for(const key of Object.keys(report.tiles)) {
    const cell=key.split('_').map(Number);
    const original=worldTiles.has(key) ? JSON.parse(read('city-world/tiles/'+key+'.json')).b : [];
    const rows=await stream.tileRows(original,...cell);
    for(const [h,ring,base,style,holes,id,tags] of rows) if(tags?.footprintSource) {
      const key=signature(id,ring);
      assert.ok(!active.has(key),'duplicate '+key);
      active.set(key,[h,base,style,holes,tags]);
    }
  }
  const city=await stream.nativeRows({buildings:[],buildingTags:{}},[-8300,-300,-2500,4700]);
  const current=city.buildings.filter(row=>row[7]?.footprintSource);
  assert.equal(current.length,active.size);
  for (const [h,base,ring,style,holes,id,,info] of current) {
    assert.deepEqual([h,base,style,holes,info],active.get(signature(id,ring)));
  }
  const catalog=JSON.parse(read('city-world/landmarks/catalog.json')).entries;
  const mansion=catalog.find(e=>e.id==='hengfu-wukang-mansion');
  assert.ok(current.some(row=>mansion.replaceIds.includes(row[5])));
  assert.ok(report.registeredEntries.includes(mansion.id));
});

test('the Fuxing West Road return and the three surveyed lane ends clear the vehicle body',async () => {
  const points=[[-5451,1597.9,2.6],[-6753.6,793.6,2.72],[-7495.2,1598.8,2.72],[-6387.3,2477.1,2.72]];
  function distance([x,z],rings) {
    let minimum=Infinity, inside=false;
    for(const ring of rings) {
      for(let i=0;i<ring.length;i++) {
        const [a,b]=ring[i], [c,d]=ring[(i+1)%ring.length];
        if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) inside=!inside;
        const dx=c-a,dz=d-b,along=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
        minimum=Math.min(minimum,Math.hypot(x-a-dx*along,z-b-dz*along));
      }
    }
    return inside ? 0 : minimum;
  }
  const nearest=points.map(()=>Infinity);
  for (const [key,h] of Object.entries(report.tiles)) {
    const {rows}=decodeWukangBuildings(await readTile(key+'.'+h+'.json.gz'),...key.split('_').map(Number));
    for(const [,outer,base,,holes] of rows) if(base<2.5)
      points.forEach((p,i)=>{nearest[i]=Math.min(nearest[i],distance(p,[outer,...holes]));});
  }
  points.forEach((p,i)=>assert.ok(nearest[i]>=p[2],p.slice(0,2)+' cleared by '+nearest[i]+' m'));
});

test('the documented two library towers and cathedral spires keep their distinct roof and cross heights',async () => {
  const stream=wukangBuildingStream(historic,readTile);
  const city=await stream.nativeRows({buildings:[],buildingTags:{}},[-6800,1300,-4900,3900]);
  const rows=city.buildings.filter(row=>row[7]?.footprintSource);
  const towers=rows.filter(row=>row[7].parent===293434188);
  assert.equal(rows.find(row=>row[5]===293434188)[0],20.5);
  assert.ok(towers.some(row=>row[0]===58.8));
  assert.ok(towers.some(row=>row[0]===106.9));
  const spires=rows.filter(row=>row[7].parent===-22308873);
  assert.equal(spires.length,2);
  assert.equal(rows.find(row=>row[5]===-22308873)[0],25);
  const maps=Object.fromEntries(JSON.parse(read('streets/street-materials.json')).materials.map(m=>[m.id,{repeat:m.repeatMeters}]));
  for(const row of [...spires,...towers]) {
    const batches=Array.from({length:9},()=>new FacadeBatch()),solid=new Batch();
    building(batches,solid,row,row[7],false,maps);
    const ys=[];
    for (const batch of [solid,...batches]) for(let i=1;i<batch.p.length;i+=3) ys.push(batch.p[i]);
    assert.ok(ys.every(Number.isFinite));
    const isSpire=row[7].roof==='spire';
    assert.ok(Math.abs(Math.max(...ys)-(isSpire ? 56.6 : row[0]))<.04);
    if (!isSpire) assert.ok(batches[8].p.length,'library ribbon windows');
  }
});
