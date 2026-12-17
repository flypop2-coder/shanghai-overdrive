// Wait for the return edge before deciding whether a sharp attack is an impulse.
// Keep the ring between render quanta; the two ears have independent waveforms.
export function clickTiming(rate) {
  const span = Math.max(4, Math.ceil(rate * .0012));
  const tail = Math.max(4, Math.ceil(rate * .00022));
  // A damaged render packet can last one or two 128-frame quanta. Reserve
  // the lookahead continuously so arming the detector never shifts phase.
  const packet = Math.max(256, Math.ceil(rate * .006));
  return {span, packet, tail, latency: packet + tail + 2};
}

export class ClickRepair {
  constructor(rate) {
    const {span, packet, tail, latency} = clickTiming(rate);
    this.span = span;
    this.packet = packet;
    this.tail = tail;
    this.latency = latency;
    let size = 1;
    while (size <= latency) size *= 2;
    this.ring = new Float32Array(size);
    this.mask = size - 1;
    this.index = 0;
    this.previous = this.slope = this.background = 0;
    this.decay = Math.exp(-1 / (rate * .00085));
  }

  bridge(start, length, after, rightSlope) {
    const before=this.previous, leftSlope=this.slope, ring=this.ring, mask=this.mask;
    // Reconstruct only the damaged samples. Match value and slope at both
    // intact ends so a moving bass wave continues underneath the repair.
    // Limit Hermite tangents to the monotone range: a bad endpoint slope
    // must never synthesize a peak larger than either surrounding sample.
    const mean = (after - before) / length;
    const left = mean * leftSlope > 0 ? Math.sign(mean) * Math.min(Math.abs(leftSlope),3*Math.abs(mean)) : 0;
    const rightTangent = mean * rightSlope > 0 ? Math.sign(mean) * Math.min(Math.abs(rightSlope),3*Math.abs(mean)) : 0;
    for (let k = 1; k < length; k++) {
      const t = k / length, u = 1 - t;
      ring[(start + k - 1) & mask] = u*u*(1+2*t)*before + t*t*(3-2*t)*after
        + length*t*u*(u*left - t*rightTangent);
    }
  }

  repairContactPacket(start, edge) {
    // On a loud engine, projecting the bass slope through an entire corrupt
    // quantum can miss the healthy return by a whole firing cycle. Look for
    // an isolated cluster of unusually strong, reversing second differences.
    const ring=this.ring, mask=this.mask;
    const limit=Math.max(.018,4*this.background,.10*edge);
    let previous=this.previous, slope=this.slope, lastSharp=-1, count=0, reversals=0, sign=0;
    for (let j=0;j<=this.packet+this.tail+1;j++) {
      const value=ring[(start+j)&mask], nextSlope=value-previous, curvature=nextSlope-slope;
      previous=value; slope=nextSlope;
      if (Math.abs(curvature)>limit) {
        const polarity=Math.sign(curvature);
        if (sign && polarity!==sign) reversals++;
        sign=polarity;
        lastSharp=j;
        count++;
      } else if (j-lastSharp>=this.tail) {
        // A normal attack keeps sounding past the inspection window. A
        // one-off step lacks the repeated polarity changes of corruption.
        if (lastSharp<12 || lastSharp>this.packet+1 || count<.44*lastSharp || reversals<.17*lastSharp)
          return false;
        const right=start+lastSharp, after=ring[right&mask];
        this.bridge(start,lastSharp+1,after,ring[(right+1)&mask]-after);
        return true;
      }
    }
    return false;
  }

  repair(start, edge, span, contactTick) {
    const ring = this.ring, mask = this.mask;
    const before = this.previous, leftSlope = this.slope;
    for (let length = 2; length <= span + 1; length++) {
      const right = start + length - 1;
      const after = ring[right & mask];
      let slope = ring[(right + 1) & mask] - after;
      const rightSlope = slope;
      // Reject a lasting level change, even when the new plateau is quiet.
      const error = Math.abs(after - before - .5 * length * (leftSlope + rightSlope));
      if (error > .26 * edge + Math.min(.3 * edge, length * this.background)) continue;
      if (Math.abs(rightSlope - leftSlope) > .38 * edge) continue;
      let clean = true;
      // A short return may be followed by another tick inside the usual
      // tail. Allow more background curvature under boost or rotor noise
      // only for one or two samples during a hard impact.
      const isolated = length <= 3 && error < edge * (contactTick ? .17 : .07)
        && Math.abs(rightSlope-leftSlope) < edge * (contactTick ? .36 : .12);
      const tail = isolated ? 4 : this.tail;
      const tolerance = edge * (isolated ? (contactTick ? .30 : .10) : .21);
      for (let k = 1; k <= tail; k++) {
        const next = ring[(right + k + 1) & mask] - ring[(right + k) & mask];
        if (Math.abs(next - slope) > tolerance) { clean = false; break; }
        slope = next;
      }
      if (!clean) continue;
      this.bridge(start,length,after,rightSlope);
      return;
    }
  }

  sample(input, impact = false) {
    const i = this.index, mask = this.mask;
    this.ring[i] = Number.isFinite(input) ? input : this.ring[(i - 1) & mask];
    this.index = (i + 1) & mask;
    const start = (i - this.latency) & mask;
    let value = this.ring[start];
    const edge = Math.abs(value - this.previous - this.slope);
    const sharp = edge > Math.max(.008, 4.8 * this.background);
    const contactTick = impact && edge > Math.max(.025, 2.5 * this.background);
    if (sharp || contactTick) {
      // Only the contact window may replace a longer packet. Drum attacks
      // and normal high-RPM harmonics retain the short detector elsewhere.
      const inspectPacket = impact && edge > Math.max(.035, 7*this.background);
      if (!inspectPacket || !this.repairContactPacket(start,edge))
        this.repair(start,edge,inspectPacket ? this.packet : sharp ? this.span : 2,contactTick);
      value = this.ring[start];
    }
    const slope = value - this.previous;
    this.background = Math.max(Math.abs(slope - this.slope), this.background * this.decay);
    this.previous = value;
    this.slope = slope;
    return value;
  }
}
