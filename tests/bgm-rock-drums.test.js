import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {drumTracks,renderDrumTrack} from '../src/bgm-rock-drums.js';

test('three different arrangements share one compact, attributed acoustic kit',async()=>{
  const root=new URL('../dist/assets/bgm/drum-kit/',import.meta.url);
  const [kit,credit]=await Promise.all([
    readFile(new URL('rusty-kit-v1.m4a',root)),readFile(new URL('credits.json',root),'utf8').then(JSON.parse),
  ]);
  assert.equal(kit.toString('ascii',4,8),'ftyp');
  assert.ok(kit.length<430*1024);
  assert.match(credit.license,/CC0/);
  assert.ok(['kick','ghost','snare','hat','ride','floor','crash'].every(hit=>credit.recordings[hit]));
  assert.equal(new Set(drumTracks.map(t=>t.bpm)).size,3);
  for(const t of drumTracks)assert.ok(t.seconds>80 && t.edition && t.source);
  await assert.rejects(renderDrumTrack('unknown'),/未知鼓谱/);
});

test('the mixer creates full-length stereo PCM with distinct scores and silent loop boundaries', async t=>{
  // Use a test impulse in place of the decoder so the mix and WAV writer run
  // on Node without a platform codec or a physical audio output.
  class Offline {
    constructor(channels,length){this.length=length}
    createBuffer(channels,length,rate){
      const pcm=Array.from({length:channels},()=>new Float32Array(length));
      return {getChannelData:i=>pcm[i],length,numberOfChannels:channels,duration:length/rate,sampleRate:rate};
    }
    async decodeAudioData(){
      const b=this.createBuffer(2,13*32000,32000);
      for(let i=0;i<b.length;i++)for(let c=0;c<2;c++)b.getChannelData(c)[i]=.25*Math.sin(i*.1);
      return b;
    }
    createDynamicsCompressor(){
      return {connect(){},threshold:{},ratio:{},knee:{},attack:{},release:{}};
    }
    createBufferSource(){
      const source={connect(){},start:()=>{this.mixed=source.buffer}};return source;
    }
    async startRendering(){return this.mixed}
  }
  t.mock.method(globalThis,'fetch',async()=>new Response(new Uint8Array(32)));
  const previous=globalThis.OfflineAudioContext;
  globalThis.OfflineAudioContext=Offline;
  t.after(()=>{if(previous)globalThis.OfflineAudioContext=previous;else delete globalThis.OfflineAudioContext});
  const hashes=new Set();
  for(const track of drumTracks){
    const audio=await renderDrumTrack(track.id);
    const file=Buffer.from(await audio.arrayBuffer());
    assert.equal(audio.type,'audio/wav');
    assert.equal(file.toString('ascii',0,4),'RIFF');assert.equal(file.readUInt32LE(24),32000);
    assert.equal(file.readUInt16LE(22),2);assert.equal(file.length,44+4*Math.ceil(32000*track.seconds));
    assert.equal(file.readInt32LE(file.length-4),0);
    let peak=0;for(let i=44;i<file.length;i+=512)peak=Math.max(peak,Math.abs(file.readInt16LE(i)));
    assert.ok(peak>2000 && peak<31000);
    hashes.add(createHash('sha256').update(file.subarray(44,44+32000*4*6)).digest('hex'));
  }
  assert.equal(hashes.size,3);
});
