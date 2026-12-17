import {hoofBuffer} from './gallop.js';
// Quiet auxiliary layer on the existing game's compressor. All attacks
// and releases are scheduled as envelopes, including exit and audio mute.
export function eraAudio(sound){
 const saved=sound.enabled;
 let whistleAfter=0,nextChime=0;
 let c,bus,harmonics=[],next=0,mute=!sound.enabled;
 function start(){
  if(mute)return;
  c=sound.unlock(true);if(!c||bus)return;
  bus=c.createGain();bus.gain.value=0;bus.connect(sound.master);
  bus.gain.setTargetAtTime(.75,c.currentTime,.08);
  for(const order of [.5,1,1.5,2,3,4]){
   const o=c.createOscillator(),g=c.createGain();
   o.type='sine';o.frequency.value=order*42;g.gain.value=0;
   o.connect(g);g.connect(bus);o.start();
   harmonics.push({o,g,order});
  }
 }
 function ring(frequency,duration,vol,dt=0){
  if(!bus||mute)return;
  const t=c.currentTime+dt;
  const o=c.createOscillator(),g=c.createGain();
  o.frequency.value=frequency;
  o.connect(g);g.connect(bus);g.gain.value=0;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.016);
  g.gain.exponentialRampToValueAtTime(.00001,t+duration);
  o.start(t);o.stop(t+duration+.02);
  o.onended=()=>{o.disconnect();g.disconnect();};
 }
 function update(speed,load,distance,paused){
  if(!bus)return;
  const t=c.currentTime,v=Math.abs(speed);
  const amp=paused||mute?0:(.022+.017*Math.abs(load)+.0008*v)/(1+distance*.26);
  const rate=38+(v/(1+.94*(v>7)+1.21*(v>14)))*12+26*load;
  for(const {o,g,order} of harmonics){
   o.frequency.setTargetAtTime(rate*order,t,.125);
   g.gain.setTargetAtTime(amp*(order===1?1.7:1)/(.6+order),t,.065);
  }
 }
 // Two small original swing choruses. Keep scheduling in audio time, with
 // a short horizon so pausing or stepping outside fades out within a beat.
 let note=0,at=0,program='';
 const chords=[[48,55,59,64],[45,55,60,64],[50,57,60,65],[43,53,59,62]];
 const lines=[[76,79,81,0,79,76,74,72,76,0,72,69,71,74,0,76],
  [67,71,74,0,76,79,0,74,72,71,69,65,67,71,74,72]];
 function score(id,tune,playing,volume=1){
  if(!bus||mute)return;
  const name=id+tune+playing;
  if(name!==program){program=name;note=0;at=c.currentTime;}
  if(at<c.currentTime-.08)at=c.currentTime;
  const beat=tune?.53:.44;
  while(at<c.currentTime+.105){
   const delay=Math.max(0,at-c.currentTime);
   if(id==='jess'){
    // Original triple-time sketch, with a quiet bowed double stop and a
    // bright flute line. The level comes from the camera, not the player.
    const n=note%24,step=[0,4,7,12,11,9,7,5,4,2,4,5,7,9,11,12,14,12,11,7,4,2,0,null][n];
    const key=261.6256,bass=key*2**([0,-3,-5,-7,-8,-3,-5,0][Math.floor(n/3)]/12);
    if(!(n%3))ring(bass/2,1.29,.029*volume,delay);
    else for(const a of [1,1.5])ring(a*bass,.423,.016*volume,delay);
    if(step!==null){
     const f=key*2**(step/12);
     ring(f,.58,.024*volume,delay);ring(f*2.001,.39,.007*volume,delay+.018);
    }
    at+=.41;
   }else if((id==='peter'||id==='trinity')&&playing){
    // A small original organ voluntary. Blend a stopped register and a
    // quiet octave, with an overlap between changes rather than key clicks.
    const soprano=id==='trinity'?[4,7,9,7,5,4,2,0,2,4,7,5,4,2,0,0]:[7,12,11,9,7,5,4,2,4,5,7,11,9,5,2,0];
    const low=[0,-5,-3,-7,-8,-12,-5,-12][(note>>1)%8],dt=note%8===7?.98:.63;
    const start=c.currentTime+delay;
    for(const [step,level]of [[soprano[note%16],.026],[low,.021],[low+7,.012],[soprano[note%16]+12,.006]]){
     const osc=c.createOscillator(),env=c.createGain();
     osc.frequency.value=261.626*2**(step/12);
     osc.connect(env);env.connect(bus);
     env.gain.setValueAtTime(0,start);
     env.gain.linearRampToValueAtTime(level,start+.09);
     env.gain.setValueAtTime(level*.94,start+dt-.079);
     env.gain.linearRampToValueAtTime(0,start+dt+.167);
     osc.start(start);osc.stop(start+dt+.185);
     osc.onended=()=>{osc.disconnect();env.disconnect();};
    }
    at+=dt;
   }else if(id==='wanzai'&&playing){
    // Original pentatonic miniature. A longer bowed phrase over paired,
    // quickly damped strings. Keep the motif independent of the hotel tune.
    const pitch=[0,4,7,9,7,4,2,0,2,4,7,12,9,7,4,2,4,7,9,12,14,12,9,7,4,2,4,7,2,-3,0,0][note];
    const f=293.665*2**(pitch/12);
    const span=note%8===7?.57:note%4===2?.157:.273;
    ring(f,.43,.027,delay);ring(f*2.008,.32,.009,delay+.009);
    if(note%2===0){ring(f/2,.95,.022,delay+.016);ring(f*1.501,.49,.006,delay+.024);}
    at+=span;
   }else if(id==='tienchan'&&playing){
    // Original theatre cue. Damped drum strokes and inharmonic pairs
    // on the gong share the existing master gain and pause rules.
    const beat=note%16;
    if([0,4,7,12].includes(beat)){
     for(const [ratio,gain] of [[1,.036],[1.47,.015],[2.17,.009],[2.81,.005]])
      ring((beat===7?251:197)*ratio,beat===7?.446:1.296,gain,delay);
    }else if(beat!==15){
     ring(beat%2?176:226,.194,.036,delay);
     ring(519,.092,.013,delay+.006);
    }
    at+=[.414,.193,.234,.19,.345,.185,.173,.427][beat%8];
   }else if(id==='greatworld'&&playing){
    const fundamental=[392,440,523,587,659,587,523,440][note%8];
    ring(note%2?164:110,.24,.052,delay);
    ring(fundamental,.46,.03,delay);ring(fundamental*2,.19,.007,delay);
    if(note%4===0)ring(294,1.01,.025,delay);
    at+=.393;
   }else if(id==='paramount'&&playing){
    const line=tune?[69,72,0,76,74,72,69,0,67,71,74,0,76,0,79,76,74,0,72,69,65,69,72,0,71,69,67,64,62,0,64,67]:
     [72,0,76,79,81,79,0,74,76,72,69,71,72,0,67,69,74,77,81,84,81,79,77,74,71,0,74,71,69,65,67,71];
    const chord=chords[(Math.floor(note/8)+(tune?1:0))%4],tone=n=>440*2**((n-69)/12);
    if(!(note%2))ring(tone(chord[0]+(note%4?-5:-12)),.468,.04,delay);
    if(note%4===2||note%8===5)for(const n of chord.slice(1))ring(tone(n),.306,.014,delay+.018);
    if(line[note]){
     const f=tone(line[note]);
     ring(f,tune?.575:.324,.027,delay);ring(f*2.004,.213,.006,delay+.012);
    }
    at+=tune?(note%2?.257:.374):(note%2?.144:.275);
   }else if(id==='cathay'||((id==='grand'||id==='bourgogne')&&playing)){
    const chord=chords[Math.floor(note/8)%4],melody=lines[tune][note%16];
    const key=(n,gain,span)=>ring(440*2**((n-69)/12),span,gain,delay);
    if(note%2===0)key(chord[0]-12+(note%4?7:0),.062,.66);
    if(note%4===2||note%8===7)for(const n of chord.slice(1))key(n,.021,.54);
    if(melody){key(melody,.033,.83);key(melody+12,.005,.39);}
    at+=beat*(note%2?.355:.645);
   }else{
    if(id==='daxin'){ring(67,.53,.014,delay);ring(112,.38,.006,delay);}
    at+=.22;
   }
   note=(note+1)%(id==='jess'?24:32);
  }
 }
 const thuds=[];
 function hoof(index,volume,pan,delay){
  if(!bus||mute||volume<.00018)return;
  if(!thuds[index]){
   const b=c.createBuffer(1,Math.ceil(c.sampleRate*.169),c.sampleRate);
   hoofBuffer(b.getChannelData(0),c.sampleRate,index);thuds[index]=b;
  }
  const source=c.createBufferSource(),gain=c.createGain(),panner=c.createStereoPanner?.();
  source.buffer=thuds[index];source.connect(gain);gain.gain.value=volume;
  if(panner){panner.pan.value=.88*pan;gain.connect(panner);panner.connect(bus);}
  else gain.connect(bus);
  source.onended=()=>{source.disconnect();gain.disconnect();panner?.disconnect();};
  source.start(c.currentTime+delay);
 }
 return {start,update,score,hoof,get enabled(){return !mute;},
  key(length){
   const span=Math.max(.024,length);
   ring(484,.084,.036);ring(279,span+.05,.024);ring(372,.087,.021,span);
  },
  whistle(){
   if(!bus||mute||c.currentTime<whistleAfter)return;
   const t=c.currentTime+.02;
   whistleAfter=t+2.3;
   for(const [hz,gain]of [[218,.042],[272,.033],[327,.026],[438,.012],[655,.004]]){
    const o=c.createOscillator(),g=c.createGain();
    o.frequency.setValueAtTime(hz*.94,t);
    o.frequency.linearRampToValueAtTime(hz,t+.19);
    o.frequency.linearRampToValueAtTime(hz*.991,t+.945);
    o.frequency.linearRampToValueAtTime(hz*.93,t+1.38);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.17);
    g.gain.setTargetAtTime(.00001,t+.93,.083);
    o.connect(g);g.connect(bus);o.start(t);o.stop(t+1.63);
   }
  },
  stamp(){ring(370,.18,.046);ring(740,.48,.024,.068);},
  toggle(){mute=!mute;sound.set(!mute);start();if(bus)bus.gain.setTargetAtTime(mute?0:.75,c.currentTime,.03);return !mute;},
  depart(){
   start();
   // A short steam whistle, with a rounded attack and a lower delayed return.
   for(const [f,vol] of [[147,.041],[220,.031],[294,.018],[440,.008]]){
    ring(f,1.42,vol);ring(f*.998,1.23,vol*.47,.22);
   }
  },
  schoolBell(){
   start();
   if(!bus||mute||c.currentTime<nextChime)return;
   nextChime=c.currentTime+1.7;
   for(const dt of [0,.189,.451,.63])for(const [f,g]of [[676,.021],[1135,.013],[1703,.005]]){
    ring(f,.85,g,dt);
   }
  },
  quarter(d,cabin){
   if(!bus||mute||d>=490)return;
   // Unequal beats, a finite attack and a high register that dies away
   // earlier than the note. The audio clock supplies the travel delay.
   const scale=(cabin?.38:1)*Math.min(1,(490-d)/98)/(1+d*.038);
   for(const [key,time]of [[392,0],[311.13,.667]]){
    for(const [ratio,length,level]of [[.5,4.23,.017],[1,3.47,.045],[1.19,2.91,.014],[2.01,1.41,.006],[2.74,.95,.004]]){
     const a=scale*level*Math.exp(-.0012*d*ratio);
     if(a>.000021)ring(key*ratio,length,a,time+d/343);
    }
   }
  },
  templeBell(){
   start();
   if(!bus||mute||c.currentTime<(nextChime||0))return;
   nextChime=c.currentTime+1.74;
   for(const [f,level,len]of [[109,.048,6.72],[109.62,.034,6.41],[217.3,.03,5.1],[267,.023,4.173],[331.6,.016,3.57],[482.94,.011,1.774],[728.4,.005,.891]]){
    ring(f,len,level);ring(f,len*.74,level*.186,.112);
   }
  },
  horn(){start();ring(271,.6,.066);ring(342,.55,.052);ring(541,.41,.017);},
  bell(d){
   if(!bus||c.currentTime<next)return;
   next=c.currentTime+5.5;
   for(const t of [0,.35]){ring(798,.92,.036/(1+.078*d),t);ring(1309,.61,.014/(1+.17*d),t);}
  },
  dispose(){
   if(saved!==sound.enabled)sound.set(saved);
   if(!bus)return;
   bus.gain.setTargetAtTime(0,c.currentTime,.025);
   for(const {o} of harmonics)o.stop(c.currentTime+.18);
   setTimeout(()=>bus.disconnect(),1100);
  }};
}
