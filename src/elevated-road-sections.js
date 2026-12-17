import survey from '../tools/surveys/elevated-road-sections.json' with { type: 'json' };
import districtDecks from '../tools/surveys/district-bridge-decks.json' with {type:'json'};
import {districtStreetSection} from './district-road-sections.js';
import {flatBridgeApproachAxes,hasVerifiedBridgeBed,verifiedBedBreaks,verifiedBridgeSection} from './verified-bridge-sections.js';

// Every cross section and station is relative to the original direction of
// the individual OSM way. A parallel or vertically stacked way has its own ID.
const profiles = survey.profiles.map(([forward, opposing, left, right, flags, ...laneCm]) => {
  const width = (left + right + laneCm.reduce((sum, item) => sum + item, 0)) / 100;
  return {
    width, forward, opposing, left: -width / 2, right: width / 2,
    leftMargin: left / 100, rightMargin: right / 100,
    laneWidths: laneCm.map(value => value / 100), kind: flags & 1 ? 'ramp' : 'main',
    markings: !(flags & 2), reversible: Boolean(flags & 4), endStation: Infinity,
  };
});

const cached = new Map();
const noBreaks = Object.freeze([]);
const districtProfiles = new Map();
const extraGroundAxes=Object.fromEntries(Object.entries(flatBridgeApproachAxes).map(([w,axis])=>[w,[null,axis]]));

function districtDeckSection(way) {
  const source=districtStreetSection(way);
  if (!source) return null;
  if (!districtProfiles.has(source)) {
    const count=source.shared ? 1 : Math.max(1,source.forward+source.opposing+(source.center ?? 0));
    const lane=(source.width-source.leftMargin-source.rightMargin)/count;
    districtProfiles.set(source,{...source,left:-source.width/2,right:source.width/2,
      kind:'street',laneWidths:Array(count).fill(lane),endStation:Infinity});
  }
  return districtProfiles.get(source);
}

function dataFor(way) {
  const entry = survey.ways[way] ?? districtDecks.ways[way] ?? extraGroundAxes[way];
  if (!entry) return null;
  let data = cached.get(entry);
  if (data) return data;
  const [, deltas, rows] = entry;
  const xy = new Float64Array(deltas.length);
  const stations = new Float64Array(deltas.length / 2);
  xy[0] = deltas[0] / 5; xy[1] = deltas[1] / 5;
  for (let i = 2; i < deltas.length; i += 2) {
    const dx = deltas[i] / 5, dz = deltas[i + 1] / 5;
    xy[i] = xy[i - 2] + dx; xy[i + 1] = xy[i - 1] + dz;
    stations[i / 2] = stations[i / 2 - 1] + Math.hypot(dx,dz);
  }
  const cuts = rows?.filter((_,i) => i % 2 === 0).map(n => n / 10) ?? noBreaks;
  const breaks=hasVerifiedBridgeBed(way)?verifiedBedBreaks(way,stations.at(-1)):cuts.slice(1);
  data = {entry, xy, stations, cuts, breaks:breaks.length?breaks:noBreaks};
  cached.set(entry,data);
  return data;
}

// A transverse seam belongs to the whole surveyed axis, even when only one
// half of a bend has streamed in. Endpoints of consecutive OSM ways also need
// the same cut plane. The exporter disambiguates collocated distinct OSM nodes.
let sharedEnds;
function endFrames() {
  if (sharedEnds) return sharedEnds;
  const groups = new Map();
  for (const [way,[,axis]] of Object.entries({...extraGroundAxes,...districtDecks.ways,...survey.ways})) {
    let x=axis[0], z=axis[1];
    for (let i=2; i<axis.length; i+=2) { x+=axis[i]; z+=axis[i+1]; }
    const end=axis.length-2;
    for (const [side,px,pz,dx,dz] of [
      [0,axis[0],axis[1],axis[2],axis[3]], [1,x,z,-axis[end],-axis[end+1]],
    ]) {
      const length=Math.hypot(dx,dz);
      if (!length) continue;
      const id=way+'/'+side, node=survey.separateEnds?.[id] ?? districtDecks.separateEnds?.[id] ?? px+','+pz;
      if (!groups.has(node)) groups.set(node,[]);
      groups.get(node).push({id,side,tx:dx/length,tz:dz/length});
    }
  }
  sharedEnds = new Map();
  for (const group of groups.values()) {
    if (group.length<2) continue;
    // Doubled angles give a common unoriented axis at a fork, independent of
    // which way begins/ends there and how many approach lanes each way has.
    let xx=0, xz=0;
    for (const {tx,tz} of group) { xx+=tx*tx-tz*tz; xz+=2*tx*tz; }
    const angle=Math.atan2(xz,xx)*.5, tx=Math.cos(angle), tz=Math.sin(angle);
    const dots=group.map(end=>end.tx*tx+end.tz*tz);
    if (!dots.some(d=>d<0) || !dots.some(d=>d>0) || dots.some(d=>Math.abs(d)<.70)) continue;
    group.forEach(({id,side},i)=>{
      const scale=(side?-1:1)/dots[i];
      sharedEnds.set(id,[-tz*scale,tx*scale]);
    });
  }
  return sharedEnds;
}

function normalsFor(data,way) {
  if (data.normals) return data.normals;
  const {xy,stations}=data, normals=new Float64Array(xy.length);
  let ax,az;
  for (let i=0;i<xy.length-2;i+=2) {
    const j=i/2, len=stations[j+1]-stations[j];
    const bx=-(xy[i+3]-xy[i+1])/len,bz=(xy[i+2]-xy[i])/len;
    if (!i) {ax=bx;az=bz;}
    const k=1/Math.max(.55,1+ax*bx+az*bz);
    normals[i]=(ax+bx)*k;normals[i+1]=(az+bz)*k;
    ax=bx;az=bz;
  }
  normals.set([ax,az],normals.length-2);
  const shared=endFrames();
  for (const side of [0,1]) {
    const n=shared.get(way+'/'+side);
    if(n) normals.set(n,side*(normals.length-2));
  }
  data.normals=normals;
  return normals;
}

export function elevatedWayNormal(way,s) {
  const data=dataFor(way), normals=normalsFor(data,way), stations=data.stations;
  let lo=0,hi=stations.length-1;
  while(lo+1<hi) {
    const mid=(lo+hi)>>>1;
    if(stations[mid]<=s) lo=mid; else hi=mid;
  }
  const t=Math.min(1,Math.max(0,(s-stations[lo])/(stations[hi]-stations[lo])));
  return [normals[2*lo]+(normals[2*hi]-normals[2*lo])*t,
          normals[2*lo+1]+(normals[2*hi+1]-normals[2*lo+1])*t];
}

export function elevatedWayStation(way,x,z) {
  const data = dataFor(way);
  if (!data || !Number.isFinite(x+z)) return null;
  const {xy,stations} = data;
  let best = Infinity, station = 0;
  for (let i = 2; i < xy.length; i += 2) {
    const a = xy[i-2], b = xy[i-1], dx = xy[i]-a, dz = xy[i+1]-b;
    const dot = ((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz);
    const u = Math.min(1,Math.max(0,dot));
    const distance = (a+u*dx-x)**2+(b+u*dz-z)**2;
    if (distance < best) {
      best = distance;
      const j = i/2;
      station = stations[j-1]+u*(stations[j]-stations[j-1]);
    }
  }
  return station;
}

export function elevatedWayBreaks(way) {
  return dataFor(way)?.breaks ?? noBreaks;
}

export function elevatedWaySection(way,station) {
  const entry = survey.ways[way];
  if(hasVerifiedBridgeBed(way)) {
    const base=districtDeckSection(way),length=dataFor(way).stations.at(-1);
    return verifiedBridgeSection(way,Number.isFinite(station)?station:length/2,length,base);
  }
  if (!entry) return districtDecks.ways[way] ? districtDeckSection(way) : null;
  if (!entry[2] || !Number.isFinite(station)) return profiles[entry[0]];
  const {cuts} = dataFor(way);
  let lo = 0, hi = cuts.length;
  while (lo + 1 < hi) {
    const mid = (lo+hi)>>1;
    if (cuts[mid] <= station) lo = mid;
    else hi = mid;
  }
  const a = profiles[entry[2][lo*2+1]];
  if (lo+1>=cuts.length) return a;
  const b = profiles[entry[2][lo*2+3]], endStation = cuts[lo+1];
  const t = Math.max(0,Math.min(1,(station-cuts[lo])/(endStation-cuts[lo])));
  if (a === b || !t) return {...a,endStation};
  const mix = (x,y) => x+(y-x)*t;
  const width = mix(a.width,b.width), leftMargin = mix(a.leftMargin,b.leftMargin);
  const rightMargin = mix(a.rightMargin,b.rightMargin);
  // The width of the paved bed varies continuously through a split. Lane
  // count changes at the recorded station, independently of that taper.
  const scale = (width-leftMargin-rightMargin)/(a.width-a.leftMargin-a.rightMargin);
  const laneWidths = a.laneWidths.length===b.laneWidths.length
    ? a.laneWidths.map((v,i)=>mix(v,b.laneWidths[i])) : a.laneWidths.map(v=>v*scale);
  return {...a,width,left:-width/2,right:width/2,leftMargin,rightMargin,laneWidths,endStation};
}
