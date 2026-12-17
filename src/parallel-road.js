import {southGaps,onSouthCourse} from './lujiazui-south-junctions.js';
import {centuryCuts,onRingCourse} from './century-junctions.js';
import { yananMainline, addYananDeck } from './yanan-deck-finish.js';
import { dividerOpen, rampGapAt } from './course.js';
import { WHITE, UV } from './city-geometry.js';
import { edgeLineOffset, laneBoundary } from './motor-lanes.js';
import { elevatedWayBreaks } from './elevated-road-sections.js';

export const at = (p, u, h) => [p.x - p.tz * u, p.y + h, p.z + p.tx * u];
export const strip = (batch, a, b, lo, hi, loEnd, hiEnd, col, y = 0.018, uv = UV) =>
  batch.quad(at(a, lo, y), at(b, loEnd, y), at(b, hiEnd, y), at(a, hi, y), col, uv);

const breaksByRoad = new WeakMap();
export function intersectionPaintGap(data,s) {
  if(onRingCourse(data,s))return true;
  if(s>11740&&onSouthCourse(data)&&southGaps.some(([l,h])=>s>=l&&s<h))return true;
  if(data.id==='bund-lujiazui'&&s>11467.4&&s<11531.8)return true;
  return data.carriageway?.paintGaps?.some(([start,end])=>start<=s && s<end) ?? false;
}
export function dividerCuts(data, start=-Infinity, end=Infinity) {
  let cuts = breaksByRoad.get(data);
  if (!cuts) {
    const profile=data.carriageway;
    cuts=[...new Set([
      ...(profile?.rows ?? []).map(row=>row[0]),
      ...(data.parallelRuns ?? []).flatMap(run=>run.map(row=>row[0])),
      ...(profile?.laneTapers ?? []).flatMap(row=>[row[0],row[1]]),
      ...(profile?.solidDividers ?? []).flatMap(row=>[row[0],row[1]]),
      ...(profile?.paintGaps ?? []).flat(),
      ...(data.elevatedWayRuns ?? []).flatMap(([a,b,way,lo,hi])=>{
        const cuts=[a,b];
        for(const along of elevatedWayBreaks(way)) {
          if (along>Math.min(lo,hi) && along<Math.max(lo,hi))
            cuts.push(a+(b-a)*(along-lo)/(hi-lo));
        }
        return cuts;
      }),
      ...(data.dividerOpenings ?? []).flat(),
      ...(onSouthCourse(data)?southGaps.flat():[]),
      ...(data.id==='bund-lujiazui'?centuryCuts:[]),
      ...(data.medianRampGaps ?? []).flat(),
    ])].sort((a,b)=>a-b);
    breaksByRoad.set(data,cuts);
  }
  if (!Number.isFinite(start) && !Number.isFinite(end)) return cuts;
  let lo=0, hi=cuts.length;
  while (lo<hi) {
    const mid=(lo+hi)>>1;
    if (cuts[mid]<=start) lo=mid+1; else hi=mid;
  }
  let last=lo;
  while (last<cuts.length && cuts[last]<end) last++;
  return cuts.slice(lo,last);
}

// A mapped background road can extend past the surveyed deck. Preserve the
// rest of that OSM way where it enters an interchange or continues off course.
export function uncoveredRoadLines(line, covered, step = 8) {
  const lines = [];
  let run = [];
  function finish() {
    if (run.length>1) lines.push(run);
    run=[];
  }
  for (let i = 1; i < line.length; i++) {
    const [x,z]=line[i-1], dx=line[i][0]-x, dz=line[i][1]-z;
    const length=Math.hypot(dx,dz);
    if (!length) continue;
    const count=Math.max(1,Math.ceil(length/step));
    const inside=t=>covered(x+t*dx,z+t*dz,dx,dz,length);
    const append=t=>{
      const p=[x+t*dx,z+t*dz], last=run.at(-1);
      if (!last || Math.hypot(p[0]-last[0],p[1]-last[1])>.001) run.push(p);
    };
    function part(a,b,from,to) {
      if (from===to) {
        if (!from) {append(a); append(b);}
        else finish();
        return;
      }
      // Find the actual edge of the owning pavement. Rounding a change of
      // owner to a whole 8 m sampling cell could remove half a car length.
      let lo=a, hi=b;
      while ((hi-lo)*length>.004) {
        const m=(lo+hi)/2;
        if (inside(m)===from) lo=m;
        else hi=m;
      }
      const edge=(hi-a)*length<.005 ? a : (b-lo)*length<.005 ? b : (hi+lo)/2;
      if (from) {finish();append(edge);append(b);}
      else {append(a);append(edge);finish();}
    }
    let from=inside(0);
    for (let k=0;k<count;k++) {
      const a=k/count,b=(k+1)/count,m=(a+b)/2;
      const to=inside(b);
      if (from===to && inside(m)!==from) {
        part(a,m,from,!from); part(m,b,!from,to);
      } else part(a,b,from,to);
      from=to;
    }
  }
  finish();
  return lines;
}

// Both city driving and the night race use the same surveyed opposite curb lines.
export function addParallelRoad(course, s, end, a, b, [l, r], [ll, rr], paired, batches, crossing, dash) {
  const { tarmac, mark, structure, grass = structure, colors } = batches;
  const p = course.parallelSection(s, paired.run), q = course.parallelSection(end, paired.run);
  const mainA=a, mainB=b;
  if(p.level!=null)a={...a,y:p.level};
  if(q.level!=null)b={...b,y:q.level};
  const otherOnLeft = p.right < (l + r) / 2;
  const mid = (s + end) / 2, openDivider = dividerOpen(course.data, mid);
  const side = (a, b, u, v, low, high, col) =>
    structure.quad(at(a, u, low), at(b, v, low), at(b, v, high), at(a, u, high), col);
  const lane = (u, v, col) => strip(mark, a, b, u - 0.068, u + 0.068, v - 0.068, v + 0.068, col);
  const asphalt = (l, r, ll, rr) => strip(tarmac, a, b, l, r, ll, rr, WHITE, 0);
  asphalt(p.left, p.right, q.left, q.right);
  const lo = otherOnLeft ? p.right : r,
    hi = otherOnLeft ? l : p.left;
  const netLo = otherOnLeft ? q.right : rr,
    netHi = otherOnLeft ? ll : q.left;
  if (!crossing && (!openDivider || p.median>=4)) {
    const outerSide=otherOnLeft ? -1 : 1;
    lane(edgeLineOffset(p,outerSide),edgeLineOffset(q,outerSide),colors.white);
    if (!openDivider && (p.median>=4 || (otherOnLeft ? p.rightMargin : p.leftMargin)>.5))
      lane(edgeLineOffset(p,-outerSide),edgeLineOffset(q,-outerSide),colors.white);
    const net = {...q,opposing:p.lanes};
    if (dash)
      for (let n = 1; n < p.lanes; n++)
        lane(laneBoundary(p,n),laneBoundary(net,n),colors.white);
  }
  // Here the wide central space is occupied by the Pucheng surface lane
  // and two open cuts, not by a lawn extending to the opposing carriageway.
  if(course.id==='bund-lujiazui' && (mid>=11142&&mid<11273||mid>=11325&&mid<11537))return;
  if (p.median >= 4 && p.median <= 6) {
    // The opposing deck on Shanghai's divided highways has its own outer
    // parapet. Independent elevated decks leave air between their inner edges.
    const direction = otherOnLeft ? -1 : 1;
    const outer = otherOnLeft ? p.left : p.right;
    const outerEnd = otherOnLeft ? q.left : q.right;
    const elevated = (a.y + b.y) / 2 > 2.1;
    const differentGrade=Math.max(Math.abs(a.y-mainA.y),Math.abs(b.y-mainB.y))>.18;
    const independent = p.median === 6 || differentGrade;
    function parapet(u, v, out, aFrame=a, bFrame=b) {
      const width = out * 0.28;
      side(aFrame, bFrame, u, v, 0, 0.84, colors.deck);
      strip(structure, aFrame, bFrame, u, u + width, v, v + width, colors.curb, 0.84);
      side(aFrame, bFrame, u + width, v + width, elevated ? -0.94 : 0, 0.84, colors.deck);
    }
    if (elevated && yananMainline(course,mid)) {
      const ends = (station,dir) => station === paired.run[dir<0 ? 0 : paired.run.length-1][0];
      addYananDeck(structure,a,b,p.left,p.right,q.left,q.right,s,end,otherOnLeft,!otherOnLeft,ends);
    } else if (elevated) {
      strip(structure, a, b, p.left, p.right, q.left, q.right, colors.deck, -0.94);
      parapet(outer, outerEnd, direction);
    }
    const gap = hi > lo && netHi > netLo;
    if (openDivider) {
      if (gap && !independent && !rampGapAt(course.data, mid)) asphalt(lo, hi, netLo, netHi);
    } else if (p.median === 4 && !differentGrade) {
      if (gap) strip(structure, a, b, lo, hi, netLo, netHi, colors.curb, 0.10);
      parapet((lo + hi) / 2 - 0.14, (netLo + netHi) / 2 - 0.14, 1);
    } else if (independent || elevated) {
      parapet(lo, netLo, 1,otherOnLeft?a:mainA,otherOnLeft?b:mainB);
      parapet(hi, netHi, -1,otherOnLeft?mainA:a,otherOnLeft?mainB:b);
    } else if (gap) {
      strip(grass, a, b, lo, hi, netLo, netHi, colors.planted, 0.12);
      side(a, b, lo, netLo, 0, 0.12, colors.curb);
      side(a, b, hi, netHi, 0, 0.12, colors.curb);
    }
    return;
  }
  if (!openDivider) {
    if (hi > lo + 0.12 && netHi > netLo + 0.12) {
      const raised = p.median === 1 ? 0.16 : p.median === 3 ? 0.1 : 0.12;
      strip(
        p.median === 1 ? grass : structure,
        a,
        b,
        lo,
        hi,
        netLo,
        netHi,
        p.median === 1 ? colors.planted : colors.curb,
        raised,
      );
      side(a, b, lo, netLo, 0, raised, colors.curb);
      side(a, b, hi, netHi, 0, raised, colors.curb);
      if (p.median === 3) {
        const middle = (lo + hi) / 2,
          netMiddle = (netLo + netHi) / 2;
        for (const sign of [-1, 1]) {
          structure.quad(
            at(a, middle + sign * 0.24, raised),
            at(b, netMiddle + sign * 0.24, raised),
            at(b, netMiddle + sign * 0.11, 0.74),
            at(a, middle + sign * 0.11, 0.74),
            colors.deck,
          );
        }
        strip(
          structure,
          a,
          b,
          middle - 0.11,
          middle + 0.11,
          netMiddle - 0.11,
          netMiddle + 0.11,
          colors.curb,
          0.74,
        );
      }
    }
  }
  if (openDivider && !rampGapAt(course.data, mid)) {
    if (hi > lo && netHi > netLo)
      asphalt(lo, hi, netLo, netHi);
  }
  if (p.median === 3) {
    // The two sidewalks lie beyond the traffic lanes on the outer edges of the deck.
    const center = otherOnLeft ? (p.left + r) / 2 : (l + p.right) / 2;
    const netCenter = otherOnLeft ? (q.left + rr) / 2 : (ll + q.right) / 2;
    for (const sign of [-1, 1]) {
      const outer = center + sign * 15.175,
        nextOuter = netCenter + sign * 15.175;
      const curb = sign < 0 ? Math.min(p.left, l) : Math.max(p.right, r);
      const endCurb = sign < 0 ? Math.min(q.left, ll) : Math.max(q.right, rr);
      strip(structure, a, b, curb, outer, endCurb, nextOuter, colors.curb, 0.16);
      const span = course.data.bridgeSurvey?.mainBridge;
      if (span && span[0] <= mid && mid < span[1]) continue;
      side(a, b, outer, nextOuter, -1.42, 0.23, colors.deck);
      for (const h of [0.65, 1.15]) side(a, b, outer, nextOuter, h, h + 0.085, colors.rail);
      if (s % 6 === 0) side(a, course.at(Math.min(end, s + 0.12)), outer, outer, 0.19, 1.22, colors.rail);
    }
  }
}
