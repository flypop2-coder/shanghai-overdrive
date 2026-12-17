import assert from 'node:assert/strict';
import test from 'node:test';
import { Batch } from '../src/city-geometry.js';
import {
  districtPaintBatches,
  districtSignalNode,
  districtStreetDetails,
} from '../src/district-junctions.js';
import { onObservedJunction } from '../src/district-junction-survey.js';
import { districtStreetSection } from '../src/district-road-sections.js';
import survey from '../tools/surveys/district-junctions.json' with { type: 'json' };
import observations from '../tools/surveys/district-crosswalk-observations.json' with { type: 'json' };

function axis(way) {
  const shape = survey.roads[way][0],
    line = [];
  let x = 0,
    z = 0;
  for (let i = 0; i < shape.length; i += 2) {
    x += shape[i] / 10;
    z += shape[i + 1] / 10;
    line.push([x, z]);
  }
  return line;
}
function splitAt(line, station) {
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i],
      len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (station <= len) {
      const mid = a.map((v, j) => v + ((b[j] - v) * station) / len);
      return [
        [...line.slice(0, i), mid],
        [mid, ...line.slice(i)],
      ];
    }
    station -= len;
  }
  throw Error('Test seam outside surveyed street');
}
function marks(way, fragments) {
  const asphalt = new Batch(),
    fixtures = new Batch(),
    detail = districtPaintBatches();
  for (const pts of fragments)
    districtStreetDetails(fixtures, asphalt, detail, way, pts, districtStreetSection(way).width, 0);
  // Only triangles from the absolute orthophoto stroke layer. Longitudinal
  // lane dashes may be split into two triangles at a tile seam, by design.
  const zebra = [];
  for (let i = 0; i < detail.paint.p.length; i += 9)
    if (Math.abs(detail.paint.p[i + 1] - 0.063) < 1e-8)
      zebra.push(detail.paint.p.slice(i, i + 9).join(','));
  return { zebra: zebra.sort(), lenses: detail.lenses.p.length, asphalt: asphalt.p.length };
}

test('a stream seam through a photographed Ruihong Road zebra keeps a single crossing and signal arm', () => {
  const way = 24446738,
    line = axis(way),
    whole = marks(way, [line]);
  const firstStripe = survey.roads[way][5][0][0] / 10;
  const pieces = splitAt(line, firstStripe),
    stitched = marks(way, pieces);
  assert.ok(whole.zebra.length > 30 && whole.lenses > 0);
  assert.deepEqual(stitched, whole);
});

test('the six Ruihong Road crossings and the Lujiazui refuge are supported by their measured driving surfaces', () => {
  const [hongkou, pudong, huangpu] = observations.sites;
  assert.equal(hongkou.strokes.length, 6);
  for (const site of [hongkou, pudong, huangpu])
    for (const [x, z, xx, zz] of site.strokes)
      assert.ok(onObservedJunction((x + xx) / 2, (z + zz) / 2), site.name);
  assert.ok(!onObservedJunction(458.22, -2002.23));
  assert.ok(!onObservedJunction(2000, 2000));
});

test('the four mapped Henan South Road signal nodes share an intersection without inner stop bars', () => {
  const points = [
    [-684.18, 1266.8],
    [-700.78, 1247.77],
    [-686.73, 1248.05],
    [-698.45, 1265.55],
  ];
  for (const [x, z] of points) assert.equal(districtSignalNode(x, z), true);
  const center = [-692.5, 1257.05];
  for (const way of [39750941, 47229047, 1085107735, 1085107736, 1091984798, 1091984824]) {
    const line = axis(way);
    for (const [s, d] of survey.roads[way][3]) {
      const p = splitAt(line, s / 10)[0].at(-1);
      assert.ok(Math.hypot(center[0] - p[0], center[1] - p[1]) > 15);
      assert.ok(
        d > 0 ? districtStreetSection(way).forward > 0 : districtStreetSection(way).opposing > 0,
      );
    }
  }
});

test('the two diagonal crossings retain the unpainted centre and share an exclusive pedestrian phase', () => {
  const [, , , stops, , crossings] = survey.roads[24465651];
  const diagonals = crossings.filter((c) => c.length === 8);
  assert.equal(diagonals.length, 2);
  assert.ok(diagonals.every((c) => c[7] - c[6] > 42 && c[7] - c[6] < 56));
  assert.equal(stops.filter((s) => s[3] === 1).length, 2);
  assert.equal(survey.roads[24446738][3].filter((s) => s[3] === 1).length, 2);
});

test('observed zebra paint follows each orthophoto period, centre and skew, keeping the refuge bare',async()=>{
  const {crosswalkBars,roadPaintMaterial,crossingWhite,laneWhite}=await import('../src/road-paint.js');
  const {Color}=await import('three');
  assert.equal(Object.keys(survey.stripeRepeats).length,16);
  for (const site of observations.sites) for (const [i,fit] of Object.entries(site.stripeRepeats)) {
    const [x,z,xx,zz,depth]=site.strokes[i];
    assert.deepEqual(survey.stripeRepeats[Math.round(x*10)+','+Math.round(z*10)],fit);
    const length=Math.hypot(xx-x,zz-z), batch=new Batch(), [pitch,phase,shear]=fit;
    crosswalkBars(batch,0,0,length,0,depth,.026,[1,1,1],[6,8],fit);
    const centers=[];
    for(let j=0;j<batch.p.length;j+=18) {
      const [a,b,c,d]=[0,3,6,15].map(n=>batch.p[j+n]);
      assert.ok([a,b,c,d].every(v=>v<=6+1e-9 || v>=8-1e-9));
      if(Math.min(a,b,c,d)<.001 || Math.max(a,b,c,d)>5.999) continue;
      assert.ok(Math.abs((c-b)-depth*shear)<.00001,site.name);
      const center=(a+b+c+d)/4;
      assert.ok(Math.abs((center-phase)/pitch-Math.round((center-phase)/pitch))<.00001);
      centers.push(center);
    }
    assert.ok(centers.length>=3);
  }
  const paint=roadPaintMaterial();
  assert.equal(paint.emissive.getHex(),0);
  assert.ok(Math.max(...new Color(laneWhite).toArray())<.46);
  assert.ok(new Color(crossingWhite).r < new Color(laneWhite).r);
  assert.equal(paint.map.generateMipmaps,true);
  paint.dispose();
});

test('the mapped Zhongshan East 1st Road pedestrian signal does not imply painted stripes',()=>{
  // OSM node 1887596182 has crossing=traffic_signals and no marking observation.
  const row=survey.roads[11620131];
  assert.deepEqual(row[2],[]);
  assert.ok(row[3].length>0);
});

test('all six-district street fragments and native race roads can resolve their own measured junction records',async()=>{
  const {gunzipSync}=await import('node:zlib');
  const {readFileSync,readdirSync}=await import('node:fs');
  const {junctionsForRace,junctionTileAt}=await import('../src/district-junctions.js');
  const {default:index}=await import('../tools/surveys/district-junction-index.json',{with:{type:'json'}});
  const base=new URL('../dist/assets/',import.meta.url);
  const read=path=>JSON.parse(readFileSync(new URL(path,base)));
  const packed=new Map();
  for (const key of Object.keys(index.packs)) {
    const path=new URL('city-world/junctions/'+key+'.json.gz',base);
    const records=JSON.parse(gunzipSync(readFileSync(path)));
    for (const [way,row] of Object.entries(records)) assert.deepEqual(row,survey.roads[way]);
    packed.set(key,records);
  }
  const tiles=read('city-world/tiles/index.json');
  let covered=0;
  for (const [x,z] of tiles.tiles) {
    const key=Math.floor((x+.5)*tiles.size/index.size)+'_'+Math.floor((z+.5)*tiles.size/index.size);
    const pack=packed.get(key);
    for (const [,,,layer,style,way] of read('city-world/tiles/'+x+'_'+z+'.json').r) {
      if (layer||style||!survey.roads[way]) continue;
      assert.ok(index.roads[way]||pack?.[way],way+' missing from '+key);
      covered++;
    }
  }
  assert.ok(covered>30000);
  const fetchImpl=globalThis.fetch;
  globalThis.fetch=async name=>new Response(readFileSync(new URL(name.replace(/^assets\//,'').split('?')[0],base)));
  try {
    for (const id of readdirSync(new URL('routes/',base),{withFileTypes:true}).filter(e=>e.isDirectory())) {
      if (id.name==='bund-lujiazui') continue;
      const rows=read('routes/'+id.name+'/city.json').roads;
      const records=await junctionsForRace(rows);
      for (const [,,,layer,style,way] of rows) if (survey.roads[way] && !index.roads[way] && !layer && !style)
        assert.deepEqual(records[way],survey.roads[way],id.name+'/'+way);
    }
    // Both adjacent streamed tiles request the same survey chunk.
    assert.equal(junctionTileAt(6000,1000),junctionTileAt(7000,2000));
  } finally {globalThis.fetch=fetchImpl;}
});
