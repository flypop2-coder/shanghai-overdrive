import bank from '../dist/assets/audio/cargo-horn.json' with {type:'json'};
import { gain, target } from './engine-voice.js';
import { AirAbsorption } from './atmospheric-absorption.js';
import { disconnectSpatial, placeSound, spatialOutput, TravelDelay } from './acoustic-output.js';
import { emissionAt, frequencyRatio, predictTravel, soundSpeed } from './sound-propagation.js';
import { soundLineBlocked } from './acoustic-reflections.js';

// Practical mixing range in city traffic, independent of the short-range riverbank beds.
const reach = 1850, maxDelay = reach/soundSpeed+.2;
const rangeTo = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

export function hornPressure(distance, seal, blocked, shelter) {
  const t=Math.max(0,Math.min(1,(reach-distance)/350));
  return .88*30/Math.hypot(30,distance)*t*t*(3-2*t)*
    (1-.65*seal)*(blocked ? .28 : 1)*(1-.86*shelter);
}

export class CargoHorns {
  constructor(ctx,destination,random=Math.random) {
    this.ctx=ctx; this.destination=destination; this.random=random;
    this.next=null; this.lastShip=null; this.retryAt=0;
  }

  load() {
    if (this.loading || this.buffer || this.ctx.currentTime<this.retryAt) return;
    this.loading=fetch('assets/audio/'+bank.file+'?v='+bank.revision).then(response=>{
      if (!response.ok) throw Error('无法读取货船鸣笛录音');
      return response.arrayBuffer();
    }).then(bytes=>this.ctx.decodeAudioData(bytes)).then(buffer=>{this.buffer=buffer;})
      .catch(()=>{this.retryAt=this.ctx.currentTime+8;}).finally(()=>{this.loading=null;});
  }

  choose(ships,ear) {
    let winner=null,total=0;
    for (const ship of ships) {
      const distance=rangeTo(ship,ear);
      if (distance>=reach-100) continue;
      const weight=(ship.id===this.lastShip ? .15 : 1)/(1+(distance/230)**2);
      total+=weight;
      if (this.random()*total<weight) winner=ship;
    }
    return winner;
  }

  start(ship) {
    const ctx=this.ctx, pan=spatialOutput(ctx,this.destination);
    const enclosure=ctx.createBiquadFilter();
    enclosure.type='lowpass'; enclosure.Q.value=-3.0103; enclosure.connect(pan);
    const air=new AirAbsorption(ctx,enclosure), level=gain(ctx,air.input);
    const source=ctx.createBufferSource();
    source.buffer=this.buffer;
    const travel=new TravelDelay(ctx,source,level,maxDelay);
    const at=ctx.currentTime+.04;
    this.active={ship,source,travel,level,air,enclosure,pan,nextTrace:0,
      end:at+this.buffer.duration+maxDelay+.12};
    this.lastShip=ship.id;
    source.start(at);
  }

  stopBlast() {
    const blast=this.active;
    if (!blast) return;
    this.active=null;
    const {source,travel,level,air,enclosure,pan}=blast;
    // At deck level the direct path can be shorter than one audio block.
    // Bring the receiving gain to exact silence before stopping the waveform.
    const now=this.ctx.currentTime, silentAt=now+.028, volume=level.gain;
    if (volume.cancelAndHoldAtTime) volume.cancelAndHoldAtTime(now);
    else {
      const current=volume.value;
      volume.cancelScheduledValues(now);
      volume.setValueAtTime(current,now);
    }
    volume.linearRampToValueAtTime(0,silentAt);
    source.stop(silentAt+.008);
    setTimeout(()=>{
      travel.dispose(); source.disconnect(); level.disconnect(); air.disconnect();
      enclosure.disconnect(); disconnectSpatial(pan);
    },90);
  }

  silence() {
    this.stopBlast();
    this.next=null; this.lastShip=null;
  }

  update(ear,view) {
    const ships=view?.cargoHorns, now=this.ctx.currentTime;
    if (!ships?.length || this.ctx.state!=='running') {
      if (this.active) this.stopBlast();
      return;
    }
    if (!this.active && !view.inTunnel && (this.next===null || now>=this.next)) {
      const ship=this.choose(ships,ear);
      if (ship) this.load();
      if (ship && this.buffer) {
        if (this.next===null) this.next=now+7+this.random()*12;
        else {
          this.start(ship);
          this.next=now+48+this.random()*58;
        }
      }
    }
    const blast=this.active;
    if (!blast) return;
    if (now>blast.end || !ships.includes(blast.ship)) {this.stopBlast();return;}
    const emitted=emissionAt(blast.ship,ear);
    const dx=emitted.x-ear.x,dy=emitted.y-ear.y,dz=emitted.z-ear.z;
    const distance=emitted.delay*soundSpeed;
    if (ear.cut || now>=blast.nextTrace) {
      blast.blocked=distance<reach && view.acoustics?.inBounds && soundLineBlocked(view.acoustics,emitted,ear);
      blast.nextTrace=now+.28;
    }
    const seal=ear.cabinSeal, shelter=view.shoreShelter ?? 0;
    const volume=view.inTunnel ? 0 : hornPressure(distance,seal,blast.blocked,shelter);
    target(blast.level.gain,volume,now,.034);
    const cutoff=Math.min(this.ctx.sampleRate/2,19000*(1-.84*seal)*(1-.78*shelter)*(blast.blocked ? .18 : 1));
    target(blast.enclosure.frequency,cutoff,now,.045);
    blast.air.setDistance(distance,now);
    placeSound(blast.pan,ear,dx,dy,dz);
    const ratio=frequencyRatio(dx,dy,dz,distance,emitted,ear);
    blast.travel.set(emitted.delay,ratio,now,ear.cut,ear.time,
      predictTravel(dx,dy,dz,emitted.delay,emitted,ear));
  }
}
