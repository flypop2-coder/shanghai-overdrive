import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {Batch} from '../src/city-geometry.js';
import {FacadeBatch} from '../src/night-facades.js';
import {building} from '../src/route-scene.js';
import {streetBuildingRows} from '../src/drivable-clearance.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {addBuildingWalls} from '../src/walk-surfaces.js';

test('Yanchao bridge retains surveyed rural houses and unlit crop covers outside its widened deck',()=>{
  const file=new URL('../dist/assets/city-world/tiles/26_14.json',import.meta.url);
  const {r,b}=JSON.parse(readFileSync(file));
  const [,width,line]=r.find(row=>row[5]===226902646);
  assert.equal(width,12.5);
  const rural=streetBuildingRows(b,true).filter(row=>row[5]>=2**49+226902646*64 && row[5]<2**49+226902646*64+64);
  assert.equal(new Set(rural.map(row=>row[5])).size,21);
  assert.equal(rural.filter(row=>row[6].use==='detached').length,15);
  assert.equal(rural.filter(row=>row[6].use==='greenhouse').length,3);
  let nearest=Infinity;
  const acoustic=new StreetAcoustics(), materials={'shanghai-casement':{repeat:[9,7]}};
  for(const [h,ring,base,style,holes,id,tags] of rural){
    const facades=Array.from({length:9},()=>new FacadeBatch()), roofs=new Batch();
    building(facades,roofs,[h,base,ring,style,holes,id],tags,false,materials);
    assert.ok(roofs.p.length>0);
    assert.equal(facades.some(w=>w.p.length>0),tags.use==='detached');
    addBuildingWalls(acoustic,ring,holes,base,h);
    for(const [x,z] of ring) for(let i=1;i<line.length;i++){
      const [ax,az]=line[i-1], [bx,bz]=line[i], dx=bx-ax, dz=bz-az;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
      nearest=Math.min(nearest,Math.hypot(x-ax-t*dx,z-az-t*dz)-width/2);
    }
  }
  assert.ok(Math.abs(nearest-8.06)<.1, 'surveyed nearest roof to the outer paved edge: '+nearest);
  const [first]=rural;
  assert.ok([...acoustic.nearby(...first[1][0],1)].some(r=>r.ring===first[1]));
});
