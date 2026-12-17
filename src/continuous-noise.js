// Two independent, zero-mean white signals have a white product. Disjoint
// PCM regions of N and N-1 samples return to the same pair of phases only
// after N*(N-1) samples. At 48 kHz this is over three days, without streaming,
// callback deadlines, or pitch modulation. Uniform [-1,1] has variance 1/3.
export function continuousNoise(ctx, buffer, output, onended) {
  const n = Math.floor(buffer.length/2), rate = buffer.sampleRate;
  const product = ctx.createGain(), depth = ctx.createGain();
  product.gain.value = 0;
  depth.gain.value = Math.sqrt(3);
  const sources = [[0,n],[n,2*n-1]].map(([lo,hi],i) => {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = lo/rate;
    source.loopEnd = hi/rate;
    source.connect(i === 0 ? product : depth);
    source.start(ctx.currentTime,(lo+Math.floor(Math.random()*(hi-lo)))/rate);
    return source;
  });
  depth.connect(product.gain);
  product.connect(output);
  sources[0].onended = () => {
    for (const source of sources) source.disconnect();
    depth.disconnect();
    product.disconnect();
    onended?.();
  };
  return {stop(end) { for (const source of sources) source.stop(end); }};
}
