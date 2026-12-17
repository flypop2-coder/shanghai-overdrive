import { clickTiming } from './output-declick.js';

// Leave true-peak headroom after the compressor's automatic makeup gain.
// Multiple engines and first reflections can sum above full scale even when
// none of the individual tracks clips. Keep normal peaks on the linear part.
const headroom = 10 ** (-3.5 / 20);
const knee = .84, ceiling = 10 ** (-1 / 20);
const inputRange = 4;
let curve;

export function connectGameOutput(ctx, master) {
  if (!curve) {
    curve = Float32Array.from({length:8193}, (_, i) => {
      const x = (i / 4096 - 1) * inputRange * headroom;
      const excess = Math.abs(x) - knee;
      return excess <= 0 ? x : Math.sign(x) *
        (knee + (ceiling - knee) * Math.tanh(excess / (ceiling - knee)));
    });
  }
  // WaveShaper inputs outside [-1, 1] use the end of the curve. Scale its
  // input first so floating-point peaks above unity retain their shape.
  const input = ctx.createGain(), guard = ctx.createWaveShaper();
  input.gain.value = 1 / inputRange;
  guard.curve = curve;
  guard.oversample = '2x';
  input.connect(guard).connect(ctx.destination);

  // The native branch is available immediately, including on HTTP LAN origins
  // without AudioWorklet. Match the lookahead before crossfading the two paths.
  const latency = clickTiming(ctx.sampleRate).latency / ctx.sampleRate;
  const delay = ctx.createDelay(Math.max(.02, latency)), dry = ctx.createGain();
  delay.delayTime.value = latency;
  // Unsupported origins and late/failed module loads retain full-band audio
  // through the native peak ceiling. A permanent 4 kHz filter hid harmonics.
  master.connect(delay).connect(dry).connect(input);
  if (!ctx.audioWorklet || typeof AudioWorkletNode !== 'function') return;

  const url = typeof __OUTPUT_GUARD_URL__ === 'string' ? __OUTPUT_GUARD_URL__ :
    new URL('./output-declick-worklet.js', import.meta.url).href;
  return ctx.audioWorklet.addModule(url).then(() => {
    const processor = new AudioWorkletNode(ctx, 'game-output-declick', {
      channelCount: 2, channelCountMode: 'explicit', outputChannelCount: [2],
    });
    const wet = ctx.createGain();
    wet.gain.value = 0;
    master.connect(processor).connect(wet).connect(input);
    const start = ctx.currentTime + latency + .016, end = start + .024;
    dry.gain.setValueAtTime(1, start);
    wet.gain.setValueAtTime(0, start);
    dry.gain.linearRampToValueAtTime(0, end);
    wet.gain.linearRampToValueAtTime(1, end);
    processor.onprocessorerror = () => {
      const now = ctx.currentTime;
      dry.gain.cancelScheduledValues(now);
      dry.gain.setTargetAtTime(1, now, .004);
      master.disconnect(processor);
      processor.disconnect();
      wet.disconnect();
    };
    return processor;
  }).catch(() => undefined);
}
