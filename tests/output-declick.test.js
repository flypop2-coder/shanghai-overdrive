import test from 'node:test';
import assert from 'node:assert/strict';
import { ClickRepair } from '../src/output-declick.js';

function render(input, rate, impact = false) {
  const ear = new ClickRepair(rate), output = new Float32Array(input.length);
  for (let i = 0; i < input.length + ear.latency; i++) {
    const v = ear.sample(input[i] ?? 0,impact);
    if (i >= ear.latency) output[i - ear.latency] = v;
  }
  return output;
}

for (const rate of [44100, 48000, 96000]) {
  test(`output repairs positive, negative and bipolar clicks across blocks at ${rate} Hz`, () => {
    const input = new Float32Array(4096);
    for (const [start, length, sign] of [[127,1,1], [255,2,-1], [509,7,1], [1019,Math.round(rate*.001),-1]]) {
      input.fill(sign * .8, start, start + length);
    }
    for (let i = 0; i < 12; i++) input[2046+i] = (i % 2 ? -1 : 1) * .52;
    for (let i = 0; i < 12; i++) input[3050+16*i] = -.035;
    assert.equal(render(input,rate).some(v => v !== 0), false);
  });

  test(`output bridges a spike over an engine waveform at ${rate} Hz`, () => {
    const clean = Float32Array.from({length:4096}, (_,i) => .32*Math.sin(i*2*Math.PI*111/rate)
      + .08*Math.sin(i*2*Math.PI*460/rate));
    const input = clean.slice();
    input[767] += .5;
    for (let i=1535; i<1543; i++) input[i] -= .32;
    const repaired = render(input,rate), base = render(clean,rate);
    const error = Math.max(...repaired.map((v,i) => Math.abs(v-base[i])));
    assert.ok(error < .001, String(error));
  });

  test(`normal drum attacks, a sustained high note and a lasting level change survive at ${rate} Hz`, () => {
    const sound = Float32Array.from({length:4096}, (_,i) => {
      const t = (i-256)/rate;
      return t < 0 ? 0 : .33 * Math.sin(2*Math.PI*105*t) * Math.exp(-16*t)
        + .17 * Math.sin(2*Math.PI*3600*t) * Math.min(1,t*1800)*Math.exp(-55*t);
    });
    assert.deepEqual(render(sound,rate),sound);
    assert.deepEqual(render(sound,rate,true),sound);
    sound.fill(0);
    sound.fill(.65,126,2048);
    assert.deepEqual(render(sound,rate),sound);
    assert.deepEqual(render(sound,rate,true),sound);
  });

  test(`contact protection catches closely spaced ticks over bright harmonics at ${rate} Hz`, () => {
    const clean = Float32Array.from({length:2048}, (_,i) =>
      .28*Math.sin(2*Math.PI*432*i/rate) + .06*Math.sin(2*Math.PI*3700*i/rate));
    assert.deepEqual(render(clean,rate,true),clean);
    const damaged = clean.slice();
    for (let i=0; i<8; i++) damaged[511+12*i] += .12;
    const repaired = render(damaged,rate,true);
    const error = Math.max(...repaired.map((v,i) => Math.abs(v-clean[i])));
    assert.ok(error < .006, String(error));
    assert.deepEqual(repaired.slice(600),clean.slice(600));
  });
}


test('contact protection removes a whole corrupted render packet across quantum boundaries only when armed', () => {
  for (const rate of [44100,48000,96000]) {
    for (const length of [128,256]) {
      for (const alternate of [true,false]) {
        const input=new Float32Array(2048);
        for (let j=0; j<length; j++) input[509+j]=alternate && j%2 ? -.65 : .65;
        assert.deepEqual(render(input,rate,true),new Float32Array(input.length));
        assert.equal(Math.max(...render(input,rate)),input[509]);
      }
    }
  }
});


test('a brief electrical buzz superimposed on loud engine orders is contained during a hard stop', () => {
  const rate=48000;
  for (const hz of [6500,10000,24000]) {
    const input=Float32Array.from({length:4000},(_,i)=>
      .28*Math.sin(2*Math.PI*432*i/rate) + .14*Math.sin(2*Math.PI*825*i/rate));
    const start=1405, end=start+256;
    for (let i=start;i<end;i++) input[i]+=.55*Math.cos(2*Math.PI*hz*(i-start)/rate);
    const repaired=render(input,rate,true);
    let oldPower=0, newPower=0;
    for (let i=start-2;i<end+4;i++) {
      oldPower+=(input[i]-2*input[i-1]+input[i-2])**2;
      newPower+=(repaired[i]-2*repaired[i-1]+repaired[i-2])**2;
    }
    assert.ok(newPower<.0001*oldPower);
    assert.deepEqual(repaired.slice(end+8),input.slice(end+8));
  }
});
