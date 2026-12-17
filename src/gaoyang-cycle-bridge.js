import { CatmullRomCurve3, Vector3 } from 'three';
import { linear } from './city-geometry.js';

// The original site report measures the principal steelwork, while the OSM
// bridge way includes its approaches. The red track is on the river side.
// https://shanghai.xinmin.cn/xmsq/2017/04/29/30993270.html
// https://www.chinabes.com.cn/Article/yybmthkbj6_1.html (finished deck photo)
// https://www.openstreetmap.org/way/656626147
const span = 56, deckWidth = 6.4, crossing = [312.03, -2757.22];
const west = [[261.99, -2728.37], [269.21, -2728.84]];
const east = [[374.85, -2788.59]];
const pathGrey = linear(0x444746), trackRed = linear(0x87453e), line = linear(0xe3dfd6);
const curb = linear(0xb9bbb6), rail = linear(0xb5bbba), wires = linear(0x8e9694);
const edge = linear(0xc7ccc9), soffit = linear(0xd6d9d4), seam = linear(0x909b96);
const pier = linear(0xbbbfb8), bearing = linear(0x737c79), turf = linear(0x839070);
const clamp = t => Math.max(0, Math.min(1, t));
const smooth = t => (1 - Math.cos(Math.PI * clamp(t))) / 2;

function surveyedCurve(points) {
  return new CatmullRomCurve3(points.map(([x,z]) => new Vector3(x, 0, z)), false, 'centripetal');
}

function stationAt(curve, coord) {
  const length = curve.getLength(), steps = Math.ceil(length * 2);
  let best = Infinity, station = 0;
  for (let i = 0; i <= steps; i++) {
    const p = curve.getPointAt(i / steps), gap = (p.x-coord[0])**2 + (p.z-coord[1])**2;
    if (gap < best) { best = gap; station = length * i / steps; }
  }
  return station;
}

function frame(curve, s, y, width) {
  const u = clamp(s / curve.getLength()), p = curve.getPointAt(u), t = curve.getTangentAt(u);
  return {s, y, width, at: (across, up) => [p.x - t.z * across, y + up, p.z + t.x * across]};
}

function ribbon(batch, a, b, lo, hi, h, color) {
  batch.quad(a.at(lo,h),a.at(hi,h),b.at(hi,h),b.at(lo,h),color);
}

function beam(batch, a, b, lo, hi, bottom, top, color, capped = false) {
  const a0=a.at(lo,bottom), a1=a.at(hi,bottom), a2=a.at(hi,top), a3=a.at(lo,top);
  const b0=b.at(lo,bottom), b1=b.at(hi,bottom), b2=b.at(hi,top), b3=b.at(lo,top);
  batch.quad(a3,a2,b2,b3,color);
  batch.quad(a0,a3,b3,b0,color);
  batch.quad(b1,b2,a2,a1,color);
  batch.quad(b0,b1,a1,a0,color);
  if (capped) {
    batch.quad(a0,a1,a2,a3,color);
    batch.quad(b3,b2,b1,b0,color);
  }
}

function embankment(batch, a, b) {
  for (const side of [-1,1]) {
    const end = f => f.at(side * (f.width + 0.48 + (f.y + 0.36) * 1.12), -f.y - 0.39);
    batch.quad(a.at(side*a.width,-0.04),b.at(side*b.width,-0.04),end(b),end(a),turf);
  }
}

export function addGaoyangCycleBridge(batch, row) {
  const [, , points, , , way] = row;
  if (way !== 656626147) return false;
  const mapped = points[0][0] < points[points.length-1][0] ? points : [...points].reverse();
  const axis = surveyedCurve([...west, ...mapped, ...east]);
  const length = axis.getLength(), crest = stationAt(axis, crossing);
  const start = crest - span/2, end = crest + span/2;
  // The park terrain in the city tile is flat. Ease the two approaches into
  // the actual adjoining cycle tracks instead of ending a bridge in mid-air.
  function at(s) {
    const phase = s <= crest ? s/crest : (length-s)/(length-crest);
    const height = 0.036 + 5.18 * smooth(phase);
    const approach = s < start ? s/start : s > end ? (length-s)/(length-end) : 1;
    return frame(axis, s, height, 1.20 + (deckWidth/2-1.20) * smooth(approach));
  }
  function underside(f, x) {
    const bow = Math.cos((f.s-crest)/span*Math.PI)**2;
    return -0.23 - (1-(x/(deckWidth/2))**2) * (0.29 + 0.12*bow);
  }
  const stations = [0,start,end,length];
  for (let s=1.5; s<length; s+=1.5) stations.push(s);
  stations.sort((a,b) => a-b);
  for (let i=1; i<stations.length; i++) {
    const a=at(stations[i-1]), b=at(stations[i]);
    const joinA=a.width*0.085, joinB=b.width*0.085;
    batch.quad(a.at(-a.width,0),a.at(joinA,0),b.at(joinB,0),b.at(-b.width,0),pathGrey);
    batch.quad(a.at(joinA,0),a.at(a.width,0),b.at(b.width,0),b.at(joinB,0),trackRed);
    batch.quad(a.at(joinA-0.035,0.008),a.at(joinA+0.035,0.008),
      b.at(joinB+0.035,0.008),b.at(joinB-0.035,0.008),line);
    if (b.s <= start || a.s >= end) {
      embankment(batch,a,b);
      continue;
    }
    for (const side of [-1,1]) {
      const x=side*deckWidth/2;
      batch.quad(a.at(x,0),b.at(x,0),b.at(x,-0.23),a.at(x,-0.23),edge);
    }
    // Faceted in both axes to follow the double-curved metal soffit panels.
    for (let j=0; j<8; j++) {
      const x0=-deckWidth/2 + j*deckWidth/8, x1=x0+deckWidth/8;
      batch.quad(b.at(x0,underside(b,x0)),b.at(x1,underside(b,x1)),
        a.at(x1,underside(a,x1)),a.at(x0,underside(a,x0)),soffit);
    }
  }
  for (const s of [start, start+span/3, end-span/3, end]) {
    const a=at(s-0.34), b=at(s+0.34), mid=at(s);
    beam(batch,a,b,-0.52,0.52,-mid.y-0.44,-0.76,pier,true);
    beam(batch,at(s-0.53),at(s+0.53),-1.08,1.08,-0.84,-0.64,pier,true);
    beam(batch,at(s-0.40),at(s+0.40),-0.90,0.90,-0.66,-0.43,bearing,true);
    // Narrow panel joints at the two field splices of the three steel sections.
    if (s>start && s<end) {
      const before=at(s-0.02), after=at(s+0.02);
      for (let j=0; j<8; j++) {
        const x=-deckWidth/2+j*deckWidth/8, next=x+deckWidth/8;
        batch.quad(before.at(x,underside(before,x)-0.007),after.at(x,underside(after,x)-0.007),
          after.at(next,underside(after,next)-0.007),before.at(next,underside(before,next)-0.007),seam);
      }
    }
  }
  // Stainless handrails and horizontal infill match the completed bridge.
  // Each rail is continuous through every post, including the curved ends.
  const railStart=start-4, railEnd=end+4, panels=Math.ceil((railEnd-railStart)/1.72);
  for (let i=0; i<=panels; i++) {
    const s=railStart+(railEnd-railStart)*i/panels, a=at(s);
    for (const side of [-1,1]) {
      const postX=side*(a.width-0.078);
      beam(batch,at(s-0.026),at(s+0.026),postX-0.031,postX+0.031,0.12,1.18,rail);
      if (i===panels) continue;
      const b=at(s+(railEnd-railStart)/panels);
      for (const [h,r,tone] of [[0.15,0.073,curb],[0.39,0.012,wires],[0.57,0.012,wires],
        [0.77,0.023,rail],[1.16,0.041,rail]]) {
        const lo=h===0.15 ? 0 : h-r;
        const x=side*(b.width-0.078);
        batch.quad(a.at(postX-r,h+r),a.at(postX+r,h+r),b.at(x+r,h+r),b.at(x-r,h+r),tone);
        batch.quad(a.at(postX-r,lo),a.at(postX-r,h+r),b.at(x-r,h+r),b.at(x-r,lo),tone);
        batch.quad(b.at(x+r,lo),b.at(x+r,h+r),a.at(postX+r,h+r),a.at(postX+r,lo),tone);
      }
    }
  }
  for (let s=start; s<end-0.13; s+=0.88) {
    for (const x of [-1.48,1.68]) ribbon(batch,at(s),at(s+0.105),x-0.024,x+0.024,0.010,line);
  }
  // East landing also has a real fork to Haiping Road (OSM 474081073).
  const tie=mapped[mapped.length-1], fork=surveyedCurve([tie,[339.74,-2779.57],[327.37,-2795.80]]);
  const join=at(stationAt(axis,tie)).y, forkLength=fork.getLength();
  let previous;
  for (let i=0; i<=10; i++) {
    const t=i/10, f=frame(fork,forkLength*t,0.043+(join-0.04)*(1-smooth(t)),1.21);
    if (previous) {
      ribbon(batch,previous,f,-1.21,1.21,0.002,pathGrey);
      embankment(batch,previous,f);
    }
    previous=f;
  }
  return true;
}
