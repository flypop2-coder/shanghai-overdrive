import { elevatedWayBreaks, elevatedWaySection } from './elevated-road-sections.js';

// All offsets are signed metres from the travel axis. Paved shoulders and a
// painted central island lie outside the running lanes, including at a merge.
export function edgeLineOffset(cross, side) {
  return side < 0 ? cross.left+Math.max(.18,cross.leftMargin??0) : cross.right-Math.max(.18,cross.rightMargin??0);
}

const fastDash={period:15,length:6}, streetDash={period:6,length:2};
export const dashDimensions = fast => fast ? fastDash : streetDash;

// The course station and an OSM way station have different origins. Some
// races follow the way backwards. Use the same axis as the streamed deck.
function dashFrame(course,s) {
  const station=course.sectionStation(s), run=course.elevatedRun?.(station);
  if (run) {
    const [lo,hi,way,start,end]=run;
    const scale=(end-start)/(hi-lo);
    const along=start+(station-lo)*scale;
    const section=elevatedWaySection(way,along);
    if (section && Math.abs(scale)>.001)
      return {along,scale,...dashDimensions(section.kind!=='ramp')};
  }
  const kind=course.section(s,null)[1];
  return {along:station,scale:1,...dashDimensions(kind==='highway' || kind==='elevated')};
}

export function laneDashAt(course,s) {
  const {along,period,length}=dashFrame(course,s);
  return ((along%period)+period)%period < length;
}

export function addLaneDashCuts(knots,course,from,to) {
  const boundaries=new Set([from,to]);
  const add=s=>{ if (s>from && s<to) boundaries.add(s); };
  for (const [s] of course.sections) add(s);
  for (const [lo,hi,way,start,end] of course.data.elevatedWayRuns ?? []) {
    if (lo>=to) break;
    if (hi<=from) continue;
    add(lo); add(hi);
    for (const v of elevatedWayBreaks(way))
      if (v>Math.min(start,end) && v<Math.max(start,end)) add(lo+(hi-lo)*(v-start)/(end-start));
  }
  const limits=[...boundaries].sort((a,b)=>a-b);
  for (let i=1;i<limits.length;i++) {
    const low=limits[i-1],high=limits[i],mid=(low+high)/2;
    const {along,scale,period,length}=dashFrame(course,mid);
    const half=Math.abs(scale)*(high-low)/2;
    const cut=q=>{
      const s=mid+(q-along)/scale;
      if (s>low+.00001 && s<high-.00001) knots.add(s);
    };
    if (low>from) knots.add(low);
    for (let q=Math.floor((along-half)/period)*period;q<along+half;q+=period) {
      cut(q); cut(q+length);
    }
  }
}

export function laneBoundary(cross, n, taper, median, farEdge = false) {
  const count = cross.opposing + cross.forward;
  const left = cross.left + cross.leftMargin, right = cross.right - cross.rightMargin;
  if (n <= 0) return left;
  if (n >= count) return right;
  if (median && cross.forward && cross.opposing) {
    if (n === cross.opposing) return median[farEdge ? 1 : 0];
    if (n < cross.opposing) return left + (median[0] - left) * n / cross.opposing;
    return median[1] + (right - median[1]) * (n - cross.opposing) / cross.forward;
  }
  const shortage = 1 - (taper?.fraction ?? 1);
  if (cross.laneWidths?.length === count) {
    const widths = cross.laneWidths;
    const widthAt = i => widths[cross.reverseWidths ? count-1-i : i];
    const closedWidth = widthAt(taper?.leftTaper ? 0 : count - 1) * shortage;
    let part = taper?.leftTaper ? -closedWidth : 0, total = -closedWidth;
    for (let i = 0; i < count; i++) {
      total += widthAt(i);
      if (i < n) part += widthAt(i);
    }
    return left + (right - left) * part / total;
  }
  const t = (n - (taper?.leftTaper ? shortage : 0)) / (count - shortage);
  return left + (right - left) * t;
}

export function runningLaneCenter(cross, reverse, index, taper, median) {
  const number = reverse ? cross.opposing : cross.forward;
  if (!number) return null;
  const count = cross.opposing + cross.forward;
  const outside = reverse ? 0 : count - 1;
  const step = reverse ? 1 : -1;
  let first = outside, available = number;
  const narrowing = taper?.leftTaper ? 0 : count - 1;
  const inTravelDirection = reverse ? narrowing < cross.opposing : narrowing >= cross.opposing;
  if (number > 1 && taper?.fraction < 1 && inTravelDirection) {
    const availableWidth = laneBoundary(cross, narrowing + 1, taper, median) -
      laneBoundary(cross, narrowing, taper, median, true);
    // An auxiliary lane narrower than a car and its mirrors cannot carry traffic yet.
    if (availableWidth < 2.35) {
      if (first === narrowing) first += step;
      available--;
    }
  }
  const lane = first + step * (Math.max(0,index) % available);
  return (laneBoundary(cross, lane, taper, median, true) +
    laneBoundary(cross, lane + 1, taper, median)) / 2;
}
