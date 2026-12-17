import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { WaterfrontSound, waterfrontMix } from '../src/waterfront-audio.js';
import { garageToWorld, northBundGarageSite as garage } from '../src/north-bund-garage-site.js';
import bank from '../dist/assets/audio/riverbank.json' with { type:'json' };

const shore = {distance:3,x:0,z:0,tx:1,tz:0,river:'huangpu'};
const ear = {x:0,y:2,z:3,right:{x:1,y:0,z:0},cabin:false};

test('independent water laps occupy both sides of the mapped quay and swap when looking inland', () => {
  const front = waterfrontMix(shore,ear);
  const back = waterfrontMix(shore,{...ear,right:{x:-1,y:0,z:0}});
  assert.ok(front.levels[0].pan<-.86 && front.levels[1].pan>.86);
  assert.ok(back.levels[0].pan>.86 && back.levels[1].pan<-.86);
  assert.ok(back.levels[2].pan>.87 && back.levels[3].pan<-.87);
  const along = waterfrontMix(shore,{...ear,right:{x:0,y:0,z:1}});
  assert.ok(along.levels[2].pan<-.5 && along.levels[3].pan>.5);
  const sounds = new URL('../dist/assets/audio/',import.meta.url);
  const flac = readFileSync(new URL(bank.file,sounds));
  assert.equal(flac.subarray(0,4).toString(),'fLaC');
  assert.equal(createHash('sha256').update(flac).digest('hex').slice(0,12),bank.revision);
  assert.equal(new Set(bank.tracks.map(t=>t.frames)).size,4);
});

test('distance, altitude, closed doors and the underground garage attenuate the waterfront independently', () => {
  const close = waterfrontMix(shore,ear);
  const distant = waterfrontMix({...shore,distance:24},{...ear,z:24});
  for (const quiet of [distant,waterfrontMix(shore,{...ear,y:26}),waterfrontMix(shore,{...ear,cabin:true}),waterfrontMix(shore,ear,1)]) {
    assert.ok(quiet.cutoff<=close.cutoff && quiet.levels[0].gain<close.levels[0].gain*.25);
  }
  assert.equal(waterfrontMix(null,ear),null);
  assert.equal(waterfrontMix(shore,{...ear,y:350}),null);
  assert.ok(distant.levels[3].gain>distant.levels[0].gain);
  assert.ok(waterfrontMix({...shore,river:'suzhou'},ear).open<close.open);
});

test('an off-bank listener never requests the recording and a hidden bank silences the existing field', () => {
  const water = new WaterfrontSound({currentTime:1},{});
  water.load = () => assert.fail('sample fetch outside water');
  let sampled = 0, silenced = 0;
  water.silence = () => silenced++;
  const view = {sampleShore() {sampled++; return null}};
  water.update(ear,view);
  water.update(ear,view);
  assert.equal(sampled,1);
  assert.equal(silenced,1);
});


test('a tunnel mutes direct water and its return before the next shore sample, and an open bank resumes',()=>{
  const water=new WaterfrontSound({currentTime:5},{});
  let muted=0, loads=0;
  water.silence=()=>muted++;
  water.load=()=>loads++;
  water.next=6;
  water.update(ear,{inTunnel:true,sampleShore(){assert.fail('inside a tunnel')}});
  assert.equal(muted,1);
  water.update(ear,{inTunnel:false,sampleShore:()=>shore});
  assert.equal(loads,1);
  assert.equal(waterfrontMix({...shore,distance:46},ear),null);
  assert.equal(waterfrontMix({...shore,river:'suzhou',distance:10},ear),null);
});

test('small banks use the three-dimensional 10 m audible radius and fade continuously into city noise',()=>{
  const sample=(d,height=0)=>waterfrontMix({...shore,river:'creek',distance:d,waterY:0},{...ear,y:height,z:d});
  assert.ok(sample(1).levels[0].gain>sample(3).levels[0].gain);
  assert.ok(sample(6).levels[0].gain>sample(9.9).levels[0].gain);
  assert.ok(sample(9.99).levels[0].gain<1e-5);
  assert.equal(sample(6,8),null);
  assert.ok(sample(5,8));
});

test('an already playing shoreline stops at the distance limit between mixer ticks',()=>{
  const stream=new WaterfrontSound({currentTime:1},{});
  stream.field={}; stream.next=1.08;
  let stops=0;
  stream.silence=()=>stops++;
  stream.update(ear,{sampleShore:()=>({...shore,river:'creek',distance:10})});
  assert.equal(stops,1);
});

test('the garage silences the shoreline and delayed returns at ear height, then resumes on the quay or roof', () => {
  const water = new WaterfrontSound({currentTime:5}, {});
  let silent = 0, samples = 0, loads = 0;
  water.silence = () => { silent++; water.field = null; };
  water.load = () => loads++;
  const view = {sampleShore() { samples++; return shore; }};
  const [x, z] = garage.parking;
  const height = garage.floorY + 1.7;
  water.field = {};
  water.next = 6;
  water.update({...ear,x,y:height,z}, view);
  assert.deepEqual([silent,samples,loads],[1,0,0]);
  // A sample decode that finishes while indoors cannot restart the mix.
  water.update({...ear,x,y:height,z}, view);
  assert.deepEqual([samples,loads],[0,0]);
  const [outsideX,outsideZ] = garageToWorld(0,garage.door.z + 1);
  water.update({...ear,x:outsideX,y:height,z:outsideZ}, view);
  water.ctx.currentTime++;
  water.update({...ear,x,y:garage.walls.find(w => w.name === 'roof').top + 1.7,z}, view);
  assert.deepEqual([samples,loads],[2,2]);
});
