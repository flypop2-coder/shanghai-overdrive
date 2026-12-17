import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene} from 'three';
import {addShanghaiStreets} from '../src/shanghai-streets.js';
import {createWalkSurfaces} from '../src/walk-surfaces.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {aboveFerry} from '../src/dongchang-layout.js';
import {StreetAcoustics} from '../src/street-acoustics.js';

test('Pudong stairs meet their real bridge decks on level landings with an opening in the guardrail',t=>{
  const survey=JSON.parse(readFileSync(new URL('../dist/assets/shanghai/districts.json',import.meta.url)));
  const scene=new Scene();
  scene.userData.walkBase=0;
  // Use the complete district on foot, including adjacent rails, piers and
  // paving. Testing the stair mesh alone misses the blocked upper entrances.
  addShanghaiStreets(scene,survey,{data:{},at:()=>({x:0,z:0,tx:0,tz:1})},{crossings:[],signs:[]},
    [],null,{}, {'granite-paving':{map:null,repeat:[1,1]}},null,{pedestrianOnly:true});
  // The Dongcheng site now owns both stairways and the deck over the ring.
  // Keep probing the original survey coordinates against its replacement.
  scene.userData.walls=new StreetAcoustics();
  for(const site of ['dongcheng','fucheng']){
    const crossing=shoreModel(site,false);
    t.after(()=>crossing.release());
    scene.add(crossing.group);
    scene.userData.walls.addModel(crossing.barriers);
  }
  scene.updateMatrixWorld(true);
  const feet=createWalkSurfaces({scene,network:{nearby:()=>[]},survey:{extent:survey.streets.bounds[1],wet:()=>false}});
  const decks=new Map();
  for(const [kind,line,,bridge,id] of survey.streets.lines)if(kind==='walk'&&bridge){
    // The stair at Dongchang is on the upper landing of the 10.20 m
    // section, with the local ground datum subtracted in the site model.
    const height=id===1167918418?aboveFerry:survey.streets.heights[id]??6.48;
    for(const p of line)decks.set(p.join(),Math.max(decks.get(p.join())??0,height));
  }
  let flights=0;
  for(const [kind,line,,,id] of survey.streets.lines) {
    if(kind!=='steps'||!line.some(p=>decks.has(p.join())))continue;
    flights++;
    for(const path of [line,[...line].reverse()]){
      let y=decks.get(path[0].join())??.11, flat=0,risers=0;
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.08);
        for(let j=0;j<=n;j++){
          const t=j/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
          const next=feet.sample(x,z,y);
          assert.ok(next,id+' blocked at '+[x,y,z]);
          const change=Math.abs(next.y-y);
          assert.ok(change<.19,id+' discontinuity at '+[x,y,z]);
          if(change<.001)flat++;
          if(change>.10)risers++;
          y=next.y;
        }
        const deck=decks.get(b.join());
        if(deck!==undefined) assert.ok(Math.abs(y-deck)<.08,id+' missed surveyed landing '+deck);
      }
      assert.ok(flat>risers && risers>=35,id+' should have horizontal treads and discrete risers');
    }
  }
  assert.ok(flights>=22,'includes the stairs with a bridge junction at a middle vertex');
});
