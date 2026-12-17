import { spatialOutput, placeSound, disconnectSpatial } from './acoustic-output.js';
import { soundLineBlocked } from './acoustic-reflections.js';
import { target } from './engine-voice.js';

export function patrolAudio(sound) {
  let siren,whistle;
  function stop(v){
    if(!v)return;
    const t=v.ctx.currentTime;
    v.level.gain.cancelScheduledValues(t);v.level.gain.setTargetAtTime(0,t,.008);
    v.osc.stop(t+.065);
  }
  function source(isSiren){
    const ctx=sound.ctx,osc=ctx.createOscillator(),level=ctx.createGain(),filter=ctx.createBiquadFilter();
    const pan=spatialOutput(ctx,sound.master);
    filter.type='lowpass';filter.Q.value=-3.01;
    const real=new Float32Array(6),imag=new Float32Array(isSiren?[0,1,.29,.26,.09,.06]:[0,1,.12,.04,.015,.012]);
    osc.setPeriodicWave(ctx.createPeriodicWave(real,imag));
    level.gain.value=0;osc.connect(filter).connect(level).connect(pan);osc.start();
    osc.onended=()=>{osc.disconnect();filter.disconnect();level.disconnect();disconnectSpatial(pan)};
    return {osc,level,filter,pan,ctx,started:ctx.currentTime,nextTrace:0};
  }
  function mix(v,p,ear,pitch,level,reach){
    const pos=ear.position??ear,dx=p.x-pos.x,dy=p.y-pos.y,dz=p.z-pos.z,d=Math.hypot(dx,dy,dz),t=v.ctx.currentTime;
    if(t>=v.nextTrace){
      v.nextTrace=t+.23;
      v.blocked=ear.acoustics?.inBounds && soundLineBlocked(ear.acoustics,p,pos);
    }
    const seal=ear.cabinSeal??0,tail=Math.max(0,Math.min(1,(reach-d)/(reach*.22)));
    const pressure=level*7/Math.hypot(7,d)*tail*tail*(3-2*tail)*(1-.56*seal)*(v.blocked?.34:1);
    target(v.level.gain,pressure,t,.024);
    target(v.filter.frequency,Math.min(14500,780000/(55+d))*(1-.73*seal)*(v.blocked?.28:1),t,.05);
    target(v.osc.frequency,pitch,t,.017);
    placeSound(v.pan,ear,dx,dy,dz);
  }
  const enabled=()=>sound?.enabled && sound.ctx?.state==='running' && sound.master;
  function pause(){stop(siren);siren=null;stop(whistle);whistle=null}
  return {pause,
    whistle(p){if(!enabled())return;stop(whistle);whistle=source(false);whistle.p={x:p.x,y:p.y+1.55,z:p.z}},
    update(ear,car,speed){
      if(!enabled()||!ear){pause();return;}
      if(car){
        siren??=source(true);
        const age=siren.ctx.currentTime-siren.started;
        const pitch=590+340*(.5-.5*Math.cos(age*2*Math.PI/1.83));
        const pos=ear.position??ear,d=Math.hypot(car.x-pos.x,car.y-pos.y,car.z-pos.z);
        const radial=speed*((car.x-pos.x)*Math.sin(car.heading)-(car.z-pos.z)*Math.cos(car.heading))/Math.max(1,d);
        mix(siren,{x:car.x,y:car.y+1.48,z:car.z},ear,pitch*343/(343+radial),.24,370);
      }else if(siren){stop(siren);siren=null;}
      if(whistle){
        const age=whistle.ctx.currentTime-whistle.started;
        if(age>.72){stop(whistle);whistle=null;}
        else{
          const pulse=(start,end)=>Math.max(0,Math.min(1,(age-start)/.035,(end-age)/.055));
          mix(whistle,whistle.p,ear,1680+125*Math.sin(age*9)+12*Math.sin(age*102),
            .15*(pulse(0,.31)+pulse(.39,.64)),76);
        }
      }
    },
  };
}
