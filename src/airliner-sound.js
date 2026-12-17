// A continuous low fan note and band-limited air stream, routed through the
// game's existing output limiter. Release envelopes also run during pausing.
export function airlinerSound(sound) {
  let ctx,gain,fan,air,filter;
  return {
    update(f,cabin){
      if(!sound.enabled || !sound.ctx || sound.ctx.state!=='running'){
        if(gain)gain.gain.setTargetAtTime(0,ctx.currentTime,.035);
        return;
      }
      if(!gain){
        ctx=sound.ctx;gain=ctx.createGain();gain.gain.value=0;gain.connect(sound.master);
        fan=ctx.createOscillator();fan.type='sine';fan.frequency.value=44;
        const bass=ctx.createGain();bass.gain.value=.48;fan.connect(bass).connect(gain);
        air=ctx.createBufferSource();air.buffer=sound.noise;air.loop=true;
        filter=ctx.createBiquadFilter();filter.type='lowpass';filter.Q.value=.35;
        air.connect(filter).connect(gain);air.start();fan.start();
      }
      const t=ctx.currentTime;
      gain.gain.setTargetAtTime((cabin ? .054 : .078)+f.thrust*(cabin ? .057 : .102),t,.12);
      fan.frequency.setTargetAtTime(38+f.thrust*31+Math.abs(f.speed)*.035,t,.30);
      filter.frequency.setTargetAtTime((cabin?270:600)+f.thrust*(cabin?370:1050),t,.24);
    },
    quiet(){if(gain)gain.gain.setTargetAtTime(0,ctx.currentTime,.035)},
    dispose(){
      if(!gain)return;
      const t=ctx.currentTime;gain.gain.cancelScheduledValues(t);gain.gain.setTargetAtTime(0,t,.02);
      fan.stop(t+.12);air.stop(t+.12);air.onended=()=>{gain.disconnect();filter.disconnect()};
    }
  };
}
