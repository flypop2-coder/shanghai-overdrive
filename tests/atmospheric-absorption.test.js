import test from 'node:test';
import assert from 'node:assert/strict';
import { atmosphere, raceAtmosphere } from '../src/atmospheric-absorption.js';
import { RaceAudioPath } from '../src/race-audio-path.js';
import { exteriorPressure, propagation, soundSpeed, vehicleMotion } from '../src/sound-propagation.js';
import { StreetAcoustics } from '../src/street-acoustics.js';

function close(actual, expected, tolerance) {
  assert.ok(Math.abs(actual-expected) <= tolerance, actual + ' differs from ' + expected);
}

test('air absorption reproduces FHWA TNM 3.2 table 22 at 20 °C, 50% RH and standard pressure', () => {
  // Independent outdoor reference, dB/m: https://rosap.ntl.bts.gov/view/dot/73526/dot_73526_DS1.pdf#page=140
  const air = atmosphere(20,50,101.325);
  const reference = [[125,.000440],[500,.00273],[1000,.00466],[2000,.00989],[4000,.0297],[8000,.105]];
  for (const [frequency,loss] of reference) close(air.lossAt(frequency),loss,loss*.004);
  close(raceAtmosphere.lossAt(8000)*5,.388,.001);
  close(raceAtmosphere.lossAt(8000)*200,15.527,.001);
  close(raceAtmosphere.lossAt(125)*200,.067,.001);
});

test('pressure spreads spherically and camera cuts preserve the same player exhaust strength', () => {
  for (const player of [true,false]) {
    const drop = 20*Math.log10(exteriorPressure(200,player)/exteriorPressure(400,player));
    close(drop,20*Math.log10(2),.04);
    assert.ok(Number.isFinite(exteriorPressure(0,player)));
  }
  const car = {player:true,x:0,z:0,speed:0,car:{length:4.7},engine:{spec:{}}};
  const motion=vehicleMotion(car), ear={...motion, y:12, right:{x:1,y:0,z:0}};
  close(propagation(motion,ear,false).gain,propagation(motion,ear,true).gain,1e-10);
});

function audioContext() {
  const param = () => ({value:0, events:[], setTargetAtTime(v) { this.value=v; },
    cancelScheduledValues(t) { this.events.push(['cancel',t]); },
    setValueAtTime(v,t) { this.events.push(['set',v,t]); },
    linearRampToValueAtTime(v,t) { this.events.push(['ramp',v,t]); }});
  const node = () => ({outputs:[],connect(to) { this.outputs.push(to); return to; }, disconnect() { this.outputs.length=0; }});
  return {
    currentTime:0, sampleRate:48000,
    createGain:() => ({...node(),gain:param()}),
    createBiquadFilter:() => ({...node(),frequency:param(),Q:param(),gain:param()}),
    createDelay:() => ({...node(),delayTime:param()}),
    createPanner:() => ({...node(),positionX:param(),positionY:param(),positionZ:param()}),
  };
}

function directionAtEar(input) {
  const v = [0,0,0];
  for (const gain of input.outputs) {
    const pan = gain.outputs[0];
    [pan.positionX,pan.positionY,pan.positionZ].forEach((p,i) => v[i] += p.value*gain.gain.value);
  }
  const magnitude = Math.hypot(...v);
  return v.map(x => x / magnitude);
}

test('the road, wall and cabin paths use their own distance, direction and transmission', () => {
  const ctx=audioContext(), path=new RaceAudioPath(ctx,ctx.createGain(),null,true), map=new StreetAcoustics();
  map.add([[30,-50],[30,50]],0,40);
  const car={x:0,y:1,z:0,vx:0,vy:0,vz:0,playerSource:true};
  const ear={...car, y:16,z:20, right:{x:1,y:0,z:0}};
  const geometry=map.trace(car,ear), total=65; // 3D image displacement (60,15,20)
  const check = (seal,occluded,attached) => {
    const listener={...ear,cabin:seal>0,cabinSeal:seal};
    const ray=propagation(car,listener,attached);
    path.update(ray,listener,{...geometry,occluded},0);
    assert.equal(path.echoes.length,1);
    const tap=path.echoes[0], shell=1-.76*seal;
    close(path.level.gain.value,ray.gain*(occluded ? .35 : 1),1e-10);
    close(tap.level.gain.value,.49*shell*exteriorPressure(total,true),1e-10);
    close(tap.travel.ramp.from,total/soundSpeed,1e-10);
    assert.equal(path.air.metres,25);
    assert.equal(tap.air.metres,total);
    const [x,y,z] = directionAtEar(tap.pan);
    close(x,60/total,1e-10);
    close(y,-15/total,1e-10);
    close(z,-20/total,1e-10);
    if (seal === 0) close(directionAtEar(path.direct)[1],-15/25,1e-10);
    close(tap.cabinShelf.gain.value,-8*seal,1e-10);
    close(path.cabinShelf.gain.value,-5.5*seal,1e-10);
  };
  check(0,false,true);
  check(1,true,true);
  check(1,false,false);
  check(.4,false,true);
});

test('a new wall cannot reopen a retired echo head and rapid replacements have a finite pool', () => {
  const ctx=audioContext(), path=new RaceAudioPath(ctx,ctx.createGain(),null,true);
  const source={x:0,y:.55,z:0,vx:0,vy:0,vz:0,playerSource:true};
  const listener={...source,y:1.75,z:-6,right:{x:1,y:0,z:0}};
  const ray=propagation(source,listener,true);
  // A far wall disappears, then independent returns appear on the near bank.
  const hit=(id,x)=>({id,kind:'facade',x,y:1,z:-3,nx:-1,ny:0,nz:0,length:Math.hypot(2*x,6,1.2)});
  const at=(t,reflections)=>{ctx.currentTime=t; path.update(ray,listener,{reflections},0);};
  at(0,[hit('far',16)]);
  const retired=path.echoes[0];
  at(.5,[]);
  const release=retired.availableAt;
  assert.ok(release>.5);
  assert.deepEqual(retired.gate.gain.events.at(-1),['ramp',0,release]);
  at(.508,[hit('middle',8)]);
  assert.equal(path.echoes.length,2);
  assert.equal(retired.id,null);
  assert.equal(retired.gate.gain.events.at(-1)[1],0);

  const gains=retired.travel.heads.map(h=>h.mix.gain), counts=gains.map(g=>g.events.length);
  at(.8,[hit('middle',8),hit('near',3)]);
  assert.equal(retired.id,'near');
  const events=gains.map((g,i)=>g.events.slice(counts[i]));
  // Both former readings go to zero before the ONLY new reading rises.
  const start=.8+retired.travel.scheduleLead;
  for (const list of events) assert.deepEqual(list.slice(0,2),[['cancel',start],['set',0,start]]);
  assert.equal(events.filter(list=>list.some(([type,v])=>type==='ramp' && v===1)).length,1);
  assert.equal(events.flat().some(([type,v])=>type==='set' && v===1),false);

  for(let i=0;i<30;i++){
    at(1+i/100,[hit(i+'/a',3),hit(i+'/b',-4),hit(i+'/c',5)]);
    assert.ok(path.echoes.length<=6);
  }
  const keep=[hit('a',3),hit('b',-4),hit('c',5)];
  at(1.5,keep);at(1.6,keep);
  assert.deepEqual(path.echoes.flatMap(t=>t.id==null?[]:[t.id]).sort(),['a','b','c']);
});

test('only the occupied sports car has side-window returns and they follow cabin opening', () => {
  const ctx = audioContext();
  ctx.createBufferSource = () => ({...ctx.createGain(), start(){}});
  ctx.createStereoPanner = () => ({...ctx.createGain(),pan:{value:0}});
  const source = {x:0,y:1,z:0,vx:0,vy:0,vz:0,playerSource:true};
  for (const [own,bass] of [[false,true],[true,false],[true,true]]) {
    const path = new RaceAudioPath(ctx,ctx.createGain(),{length:48000,sampleRate:48000},own,bass,2);
    const update = seal => {
      const ear = {...source,z:2,right:{x:1,y:0,z:0},cabin:seal>0,cabinSeal:seal};
      path.update(propagation(source,ear,own),ear,null,0);
      return path.windows;
    };
    assert.equal(update(0),undefined);
    const returns = update(1);
    if (!own || !bass) {
      assert.equal(returns,undefined);
      continue;
    }
    const [left,right] = returns.taps;
    assert.ok(left.pan.pan.value<0 && right.pan.pan.value>0);
    assert.ok(0 < left.delay.delayTime.value && left.delay.delayTime.value < right.delay.delayTime.value);
    assert.ok(right.delay.delayTime.value < .01);
    assert.equal(returns.send.gain.value,1);
    assert.equal(update(.26).send.gain.value,.26);
    assert.equal(update(0).send.gain.value,0);
    assert.equal(update(1),returns);
  }
});
