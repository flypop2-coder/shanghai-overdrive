import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {Batch} from '../src/city-geometry.js';
import {FacadeBatch} from '../src/night-facades.js';
import {streetBuildingRows} from '../src/drivable-clearance.js';
import {building} from '../src/route-scene.js';

test('People’s Avenue uses one custom shell per footprint in both building formats',()=>{
  const ids=new Map([[39763758,40],[39763847,43.3],[1317361384,20],[1317361385,72.5]]);
  const tile=JSON.parse(readFileSync(new URL('../dist/assets/city-world/tiles/-3_-1.json',import.meta.url)));
  const route=JSON.parse(readFileSync(new URL('../dist/assets/routes/yanan-central/city.json',import.meta.url)));
  const shared=new Map();
  for(const [rows,isTile] of [[tile.b,true],[route.buildings,false]]) {
    const records=streetBuildingRows(rows.filter(r=>ids.has(r[5])),isTile);
    assert.equal(records.length,ids.size);
    for(const row of records){
      const id=row[5], ring=row[isTile?1:2];
      assert.equal(row[0],ids.get(id));
      const roofs=new Batch(), glass=new FacadeBatch();
      building([null,glass],roofs,isTile ? [row[0],row[2],ring,row[3],row[4],id] : row);
      const verts=roofs.p.concat(glass.p);
      assert.equal(glass.rooms.length,glass.p.length*4/3);
      assert.ok(verts.length>3000 && verts.every(Number.isFinite));
      if(!isTile)assert.deepEqual(verts,shared.get(id));
      else shared.set(id,verts);
      let top=0;
      for(let i=0;i<verts.length;i+=3){
        const [x,y,z]=verts.slice(i,i+3);
        top=Math.max(top,y);
        let inside=false;
        for(let j=0;j<ring.length;j++){
          const [a,b]=ring[j], [c,d]=ring[(j+1)%ring.length];
          if ((b>z)!==(d>z) && x<a+(c-a)*(z-b)/(d-b)) inside=!inside;
        }
        assert.ok(inside,'outside '+id+' '+x+','+z);
      }
      assert.equal(top,row[0]);
    }
  }
});
