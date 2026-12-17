import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
import bank from '../dist/assets/audio/footsteps.json' with { type:'json' };
import { Footsteps } from '../src/footsteps.js';
import { StreetAcoustics } from '../src/street-acoustics.js';
import { ArmorFootsteps } from '../src/armor-voice.js';
import { ArmorFlightState } from '../src/armor-flight.js';

test('all walk/run and left/right contact pools contain different takes with silent boundaries', () => {
  const file=readFileSync(new URL('../dist/assets/audio/'+bank.file,import.meta.url));
  assert.equal(createHash('sha256').update(file).digest('hex').slice(0,12),bank.revision);
  assert.equal(file.readUInt32LE(24),bank.sampleRate);
  assert.equal(file.readUInt16LE(22),1);
  const data=file.indexOf(Buffer.from('data'),36)+8;
  const byGroup = new Map();
  for (const clip of bank.clips) {
    const start=data+clip.startFrame*2, end=start+clip.frames*2;
    assert.ok(clip.frames>bank.sampleRate*.1 && end<=file.length);
    assert.equal(file.readInt16LE(start),0);
    assert.equal(file.readInt16LE(end-2),0);
    const key=[clip.surface,clip.gait,clip.side].join('/');
    if (!byGroup.has(key)) byGroup.set(key,new Set());
    byGroup.get(key).add(createHash('sha256').update(file.subarray(start,end)).digest('hex'));
  }
  assert.equal(byGroup.size,12);
  for (const takes of byGroup.values()) assert.ok(takes.size>=3);
});

test('a single planted shoe feeds the same take to its direct and reflected paths, then goes quiet at rest', () => {
  const steps=new Footsteps({currentTime:20,state:'running'},null);
  steps.buffer={};
  const calls=[];
  steps.arrival=(clip,rate,ear,point,d,gain,shelf,occluded,emission)=>calls.push({clip,point,d,gain,emission});
  const foot={position:{x:.12,y:.02,z:0},side:'right',speed:1.62,surface:'paving'};
  const ear={x:0,y:1.67,z:0}, field=new StreetAcoustics();
  field.add([[3,-8],[3,8]],0,6);
  steps.play(foot,ear,field);
  assert.equal(calls.length,2);
  const [direct,reflected]=calls.splice(0);
  assert.equal(direct.clip.gait,'walk');
  assert.equal(direct.clip.side,'right');
  assert.equal(direct.clip,reflected.clip);
  assert.equal(direct.emission,reflected.emission);
  assert.ok(reflected.d>direct.d && reflected.gain<direct.gain);
  assert.equal(reflected.point.x,3);
  steps.play(foot,ear,field);
  assert.notEqual(calls.splice(0)[0].clip,direct.clip);
  steps.play({...foot,speed:4.45,surface:'asphalt',side:'left'},ear,null);
  const [run]=calls.splice(0);
  assert.deepEqual([run.clip.gait,run.clip.surface,run.clip.side],['run','asphalt','left']);
  steps.play({...foot,speed:0},ear,field);
  steps.ctx.state='suspended';
  steps.play(foot,ear,field);
  assert.equal(calls.length,0);
});

test('an armoured boot only sounds at its own planted position, including reverse travel and touchdown', () => {
  const boots = new ArmorFootsteps({currentTime:3,state:'running'},null);
  const bank = boots.bank;
  const file = readFileSync(new URL('../dist/assets/audio/'+bank.file,import.meta.url));
  assert.equal(file.subarray(0,4).toString(),'fLaC');
  assert.equal(createHash('sha256').update(file).digest('hex').slice(0,12),bank.revision);
  assert.equal(boots.groups.size,12);
  assert.ok([...boots.groups.values()].every(group => group.clips.length>=3));
  assert.ok(bank.sources.some(s => s.author==='Vrymaa') && bank.sources.some(s => s.author==='gpag1'));
  assert.ok(bank.sources.every(s => s.license==='CC0-1.0'));

  const ear={x:0,y:1.6,z:0}, pos={x:6,z:8}, flight=new ArmorFlightState(4.03);
  const calls=[];
  boots.buffer = {};
  boots.arrival=(clip,rate,ear,foot)=>calls.push({clip,x:foot.x,y:foot.y,z:foot.z});
  const update=()=>boots.follow(flight,pos,ear,null);
  update();
  flight.groundSpeed = -1.3;
  flight.lastFoot = -1; flight.stepCount++;
  Object.assign(flight.footPosition,{x:5.9,y:4.05,z:8.17});
  update(); update();
  assert.equal(calls.length,1);
  assert.deepEqual([calls[0].clip.gait,calls[0].clip.side,calls[0].x,calls[0].y,calls[0].z],
    ['walk','left',5.9,4.05,8.17]);
  flight.groundSpeed = 5.2; flight.runMix = .9; flight.walkSurface='grass'; flight.lastFoot=1; flight.stepCount++;
  update();
  assert.deepEqual([calls[1].clip.gait,calls[1].clip.side,calls[1].clip.surface],['run','right','grass']);
  flight.landed = false; flight.vy = -2; update();
  assert.equal(calls.length,2);
  flight.landed = true; flight.vy = 0; update(); update();
  assert.equal(calls.length,3);
  assert.deepEqual([calls[2].x,calls[2].y,calls[2].z],[6,4.05,8]);
  boots.silence(); flight.stepCount+=4; update();
  assert.equal(calls.length,3);
});
