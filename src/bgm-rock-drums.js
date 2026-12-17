// Original arrangements, performed with multi-miked acoustic kit recordings.
// Each score is rendered once into a normal stereo WAV for the car's speaker graph.
const rate = 32000;
export const drumTracks = [
  {id:'bund-backbeat', title:'外滩重拍', edition:'96 BPM · 半拍重摇滚', bpm:96, bars:36},
  {id:'overpass-rush', title:'高架急行', edition:'182 BPM · 双倍速朋克', bpm:182, bars:64},
  {id:'dockyard-toms', title:'码头回声', edition:'116 BPM · 切分通鼓', bpm:116, bars:44},
].map(t => ({...t, seconds:t.bars*240/t.bpm, source:'assets/bgm/drum-kit/credits.json', artist:'沪上狂飙车载电台'}));

// Offset and usable duration in the local AAC sprite, gain, stereo placement.
// High and low toms walk across the stereo field; the kick stays centred.
const kit = {
  kick:[0,.49,1.00,0], kick2:[.54,.46,.98,0], snare:[1.05,.61,.82,-.055],
  snare2:[1.71,.57,.83,-.055], ghost:[2.33,.29,.51,-.06], rim:[2.67,.74,.77,-.03],
  stick:[3.46,.27,.54,-.14], tom:[3.78,.68,.77,-.30], mid:[4.51,.74,.80,.06],
  floor:[5.30,.92,.83,.32], deep:[6.27,1.06,.88,.40], hat:[7.38,.23,.35,-.31],
  hat2:[7.66,.20,.35,-.31], open:[7.91,.65,.40,-.29], ride:[8.61,1.30,.42,.36],
  crash:[9.96,2.55,.63,-.19],
};
let decoded;
function samples(ctx) {
  if (!decoded) decoded = fetch('assets/bgm/drum-kit/rusty-kit-v1.m4a').then(response => {
    if (!response.ok) throw Error('鼓组采样读取失败');
    return response.arrayBuffer();
  }).then(bytes => ctx.decodeAudioData(bytes)).catch(error => { decoded = undefined; throw error; });
  return decoded;
}

// One bar has 16 subdivisions. The last beat at phrase boundaries belongs to
// the fill, so it does not double-trigger the groove's snare or hi-hat.
function backbeat(bar, hit) {
  const sparse = bar<2 || (bar>=20 && bar<24);
  const lift = (bar>=12 && bar<20) || bar>=28;
  hit('kick', [0, ...(bar%2 ? [7,10] : [6,11])], .96);
  hit(sparse ? 'stick' : 'snare', [8], sparse ? .76 : 1);
  if (!sparse) hit('ghost', bar%4===2 ? [5,13,15] : [7,14], .47);
  for (let t=0;t<16;t+=sparse ? 4 : 2) {
    const cymbal = lift ? 'ride' : t===14 && bar%2 ? 'open' : 'hat';
    hit(cymbal, [t], t%4 ? .51 : .86);
  }
  if (bar>=24 && bar%2===0) hit('floor',[3,12],.62);
  if (bar>=28 && bar<34) hit('rim',[4,12],.73);
}

function punk(bar, hit) {
  const half = bar>=20 && bar<28;
  const floorBreak = bar>=44 && bar<52;
  if (bar<2) {
    hit('stick',[0,4,8,12],.84);
    if (bar===1) hit('snare',[14,15],.64);
    return;
  }
  if (floorBreak) {
    hit('floor',[0,3,6,10,12],.86);
    hit('tom',[2,8,14],.72);
    hit('kick',[0,6,10],.85);
    hit('rim',[4,12],.84);
    return;
  }
  hit('kick', half ? [0,7,10] : bar%2===0 ? [0,6,8,14] : [0,2,8,10,15], .94);
  hit(half ? 'snare' : 'rim', half ? [8] : [4,12], .95);
  if (half || bar%4===1) hit('ghost',[7,15],.39);
  for (let t=0;t<16;t+=2) {
    const lead = bar<12 || half ? 'hat' : bar<20 || bar>=52 ? 'ride' : 'hat';
    hit((t===14 && bar%2 && !half) ? 'open' : lead,[t], t%4 ? .48 : .85);
  }
}

function dock(bar, hit) {
  const bridge = bar>=24 && bar<30, busier = bar>=8 && !bridge;
  hit('kick', bridge ? [0,10] : bar%2 ? [0,6,11] : [0,8,14], .89);
  hit(bridge ? 'stick':'deep', [0,6,11], bridge ? .68 : .87);
  hit('tom', bar%2 ? [3,8,14] : [3,9,14], .75);
  if (bar>=2) hit(bridge ? 'stick':'mid',bar%2 ? [5,10] : [5,13], .62);
  if (busier) {
    hit('snare', bar%4===3 ? [4,10,12] : [4,12], .86);
    hit('ghost',[7],.39);
  }
  if (bar>=16 && !bridge) {
    hit('ride',[0,3,6,8,11,14],.65);
    if (bar>=32) hit('open',[14],.66);
  } else hit('hat',[4,12],.50);
}

function fill(bar, hit) {
  const phrases = [
    ['snare','tom','mid','floor'], ['ghost','snare','snare','deep'],
    ['tom','mid','floor','deep'], ['rim','ghost','tom','floor'],
  ];
  const phrase=phrases[Math.floor(bar/4)%phrases.length];
  phrase.forEach((name,i) => hit(name,[12+i],.66+.09*i));
}

// Vary velocity, stick choice and timing deterministically, keeping actual
// backbeats a few milliseconds behind the kick. A hi-hat pedal chokes open hats.
function score(track) {
  const play = {'bund-backbeat':backbeat,'overpass-rush':punk,'dockyard-toms':dock}[track.id];
  const hits=[], counts={};
  let seed=track.bpm;
  const rand=() => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for (let bar=0;bar<track.bars;bar++) {
    const phraseEnd=bar%4===3 || bar===track.bars-2;
    function add(name, steps, strength) {
      for(const step of steps){
        const count=counts[name]??0; counts[name]=count+1;
        const alternate=count%2 && ['kick','snare','hat'].includes(name) ? name+'2' : name;
        const late = name==='snare'|| name==='rim' ? .007 : 0;
        const swing = track.id==='dockyard-toms' && step%2 ? .014 : 0;
        hits.push({name:alternate, at:Math.max(0,(bar*16+step)*15/track.bpm + late+swing+(rand()-.5)*.006),
          gain:strength*(.94+rand()*.09), pitch:.985+rand()*.03});
      }
    }
    if (bar===track.bars-1) {
      add('kick',[0],1); add('crash',[0],.95); add('floor',[0],.64);
    } else {
      if (bar>0 && (bar%8===0 || bar===4)) add('crash',[0],.92);
      play(bar,(name,steps,v) => add(name,phraseEnd ? steps.filter(t=>t<12) : steps,v));
      if (phraseEnd) fill(bar,add);
    }
  }
  hits.sort((a,b)=>a.at-b.at);
  let nextHat=Infinity;
  for(let i=hits.length-1;i>=0;i--){
    const h=hits[i];
    if(h.name==='open')h.choke=nextHat;
    if(h.name==='hat' || h.name==='hat2' || h.name==='open')nextHat=h.at;
  }
  return hits;
}

// Mix only the active sample regions. A node for every drum hit adds seconds
// of silent-node processing on phones over the duration of a full song.
async function mix(ctx, track, sprite) {
  const drumBus=ctx.createBuffer(2,ctx.length,rate);
  const left=drumBus.getChannelData(0),right=drumBus.getChannelData(1);
  const micL=sprite.getChannelData(0),micR=sprite.getChannelData(sprite.numberOfChannels-1);
  let yieldAt=performance.now()+7;
  for (const h of score(track)) {
    const [offset,duration,volume,pan]=kit[h.name];
    const first=Math.round(h.at*rate), start=Math.round(offset*rate);
    const choke=Number.isFinite(h.choke) ? Math.round((h.choke-h.at)*rate) : Infinity;
    const release=Math.round(.025*rate);
    const length=Math.min(Math.floor(duration*rate/h.pitch),ctx.length-first,choke+release);
    const angle=(pan+1)*Math.PI/4;
    const gainL=1.414*Math.cos(angle)*volume*h.gain, gainR=1.414*Math.sin(angle)*volume*h.gain;
    for(let i=0;i<length;i++){
      const phase=i*h.pitch, whole=Math.floor(phase), j=start+whole, frac=phase-whole;
      const env=i>choke ? 1-(i-choke)/release : 1;
      left[first+i]+=(micL[j]+(micL[j+1]-micL[j])*frac)*gainL*env;
      right[first+i]+=(micR[j]+(micR[j+1]-micR[j])*frac)*gainR*env;
    }
    if(performance.now()>yieldAt){await new Promise(resolve=>setTimeout(resolve,0));yieldAt=performance.now()+7;}
  }
  return drumBus;
}

function stereoWave(buffer) {
  const frames=buffer.length, bytes=new ArrayBuffer(44+frames*4), view=new DataView(bytes);
  const word=(offset,value)=>view.setUint16(offset,value,true);
  const dword=(offset,value)=>view.setUint32(offset,value,true);
  const tag=(offset,s)=>{ for(let i=0;i<4;i++)view.setUint8(offset+i,s.charCodeAt(i)); };
  tag(0,'RIFF'); dword(4,bytes.byteLength-8); tag(8,'WAVE');tag(12,'fmt ');
  dword(16,16);word(20,1);word(22,2);dword(24,rate);dword(28,rate*4);word(32,4);word(34,16);
  tag(36,'data');dword(40,frames*4);
  const l=buffer.getChannelData(0),r=buffer.getChannelData(1);
  let power=0,peak=0;
  for(let i=0;i<frames;i++){power+=l[i]*l[i]+r[i]*r[i]; peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));}
  const gain=Math.min(.91/Math.max(.001,peak),.157/Math.sqrt(power/(2*frames)));
  const endFade=Math.round(rate*.10);
  for(let i=0;i<frames;i++){
    const scale=32767*gain*Math.min(1,(frames-1-i)/endFade);
    view.setInt16(44+i*4,Math.round(l[i]*scale),true);
    view.setInt16(46+i*4,Math.round(r[i]*scale),true);
  }
  return new Blob([bytes],{type:'audio/wav'});
}

export async function renderDrumTrack(id) {
  const track=drumTracks.find(t=>t.id===id);
  if (!track) throw RangeError('未知鼓谱 '+id);
  const Offline=globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
  const ctx=new Offline(2,Math.ceil(track.seconds*rate),rate);
  const sprite=await samples(ctx);
  if(sprite.duration<12.50 || sprite.sampleRate!==rate)throw Error('鼓组采样不完整');
  const master=ctx.createDynamicsCompressor();
  const heavy=id==='bund-backbeat';
  master.threshold.value=heavy ? -21 : -16;master.ratio.value=3.2;master.knee.value=7;
  master.attack.value=heavy ? .0025 : .005;master.release.value=.095;
  master.connect(ctx.destination);
  const drums=ctx.createBufferSource();
  drums.buffer=await mix(ctx,track,sprite);
  drums.connect(master); drums.start();
  return stereoWave(await ctx.startRendering());
}
