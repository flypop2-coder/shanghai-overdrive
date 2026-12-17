// Emit the street beds that the Shanghai tile renderer actually draws. The
// Python survey uses the OSM boundary and public motor access tags to select
// the candidate ways. Use the same ownership rules at every tile boundary.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { backgroundRoad } from '../src/city-world-scene.js';
import { wukangPavementIndex } from '../src/wukang-pavements.js';
import { loadNetwork } from './audit_local_street_network.mjs';

const assets = 'dist/assets', tiles = assets+'/city-world/tiles';
const allowed = new Set(JSON.parse(readFileSync(0,'utf8')));
const data = path => JSON.parse(readFileSync(path,'utf8'));
const {main} = loadNetwork(assets);
for (const r of main.roads.values()) {
  r.worldWays = new Set(r.data.osmWays ?? r.data.sourceWayIds ?? []);
  r.worldOpposingWays = new Set(r.data.opposingWayIds ?? []);
}
const wk = wukangPavementIndex(JSON.parse(gunzipSync(readFileSync(assets+'/streets/hengfu/pavements.json.gz'))));
const unused = {quad(){},tri(){}};
const index = data(tiles+'/index.json'), size = index.size;
const result = [];
for (const [x,z] of index.tiles) {
  const rows = data(tiles+'/'+x+'_'+z+'.json').r.filter(row=>
    row[3]===0 && row[4]===0 && allowed.has(row[5]) && !wk.ownsSurface(row));
  if (!rows.length) continue;
  const chunks = [...main.nearby((x+.5)*size,(z+.5)*size,size*.5+75)];
  for (const row of rows) {
    const record = points=>{
      if (points.some(p=>p[1]<-.18 || p[1]>.65)) return;
      result.push([row[5],...points.flatMap(p=>[p[0],p[2]]).map(v=>Math.round(v*10000)/10000)]);
    };
    const asphalt = {
      quad(a,b,c,d){record([a,b,c,d]);},
      tri(a,b,c){record([a,b,c]);},
    };
    backgroundRoad(unused,asphalt,wk.measuredRoad(row),chunks);
  }
}
process.stdout.write(JSON.stringify(result));
