// Heights are relative to the game street datum. The approximate mean range
// at Huangpu Park is 1.83 m. This is a representative tide, not a port forecast.
export const stillWaterY = -.23;
export const tidePeriod = 12.4206 * 3600;
const floodDuration = 5.0 * 3600;
const springPeriod = 14.7653 * 86400;
const modelEpoch = Date.UTC(2025,0,1) / 1000;
const tau = 2*Math.PI;
const cycle = (t, period) => t-period*Math.floor(t/period);

export function huangpuTideAt(seconds) {
  const elapsed = seconds-modelEpoch;
  const time = cycle(elapsed,tidePeriod);
  const flood = time<floodDuration;
  const part = flood ? time/floodDuration : (time-floodDuration)/(tidePeriod-floodDuration);
  const spring = .5+.5*Math.cos(tau*cycle(elapsed,springPeriod)/springPeriod);
  const inequality = .065*Math.sin(tau*cycle(elapsed,86164)/86164+.43);
  const range = .915*(.82+.36*spring);
  const level = -1.43+inequality+range*Math.cos((flood ? 1+part : part)*Math.PI);
  // Positive velocity means towards Wusong. Flow slackens smoothly at turns.
  const current = (flood ? -1.02 : .81)*(.76+.42*spring)*Math.sin(Math.PI*part);
  return {level,current,flood};
}

export function createHuangpuTide(seconds=Date.now()/1000) {
  let elapsed = seconds, waveTime=0;
  const state = {...huangpuTideAt(elapsed),fast:false,waveTime,travel:0};
  state.advance = delta => {
    waveTime += delta;
    elapsed += delta*(state.fast ? 180 : 1);
    const next=huangpuTideAt(elapsed);
    // Texture transport uses real animation seconds, even when previewing
    // accelerated tides. Integrate velocity so slack water never resets phase.
    state.travel += .5*(state.current+next.current)*delta;
    Object.assign(state,next,{waveTime});
  };
  return state;
}
