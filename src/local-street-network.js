import {throughStreet,throughEdges,throughCount} from './underpass-lanes.js';
import {deckHeight,hasDeckGrade} from './elevated-road-grades.js';
import {elevatedWayNormal,elevatedWaySection,elevatedWayStation} from './elevated-road-sections.js';
import {hasVerifiedBridgeBed} from './verified-bridge-sections.js';
import {runningLaneCenter} from './motor-lanes.js';
import {atStreetGrade,streetDatum} from './street-elevation.js';
import { ViaTurns } from './via-turns.js';
import { localJoinWidths,widthAlongStreet } from './street-join-width.js';
import { joinedGroundStreet } from './ground-road-joins.js';
import {approachEdges,bridgeheadHeight,gradedApproach} from './suzhou-bridgehead.js';
import { eastDamingLane, eastDamingMedianHalf, eastDamingSection, huangpuAxis, huangpuEdges, hasFlowerRail, localNorthBundSection, northBundRoad } from './north-bund-road.js';
import { districtStreetSection, xiangyangSectionWidth, marginsAtWidth, approachFraction, streetWidthAt } from './district-road-sections.js';
import {fuchengWay,fuchengOrigin,islandHalf,dividedApproach,shibuWays} from './fucheng-road.js';
import {changzhiSegment,changzhiWalkWidth,changzhiWalkEdge,forecourtTitles} from './changzhi-road.js';
import {withHotelApproach,hotelWay,hotelIn,hotelOut} from './w-drive.js';
// Supplemental public ground streets. The published race courses retain their own elevation and topology.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const prefix = 'local-';
const cellSize = 192;
const key = (x, z) => (x + 32768) * 65536 + z + 32768;
const localID = (i) => prefix + i;
const upperBound = (rows, s, get = (x) => x) => {
  let a = 0,
    b = rows.length;
  while (a < b) {
    const m = (a + b) >>> 1;
    if (get(rows[m]) <= s) a = m + 1;
    else b = m;
  }
  return a;
};

function localIndex(id, count) {
  if (typeof id !== 'string' || !id.startsWith(prefix)) return -1;
  const n = Number(id.slice(prefix.length));
  return Number.isInteger(n) && n >= 0 && n < count && id === localID(n)
    ? n
    : -1;
}

function projectPiece(a, b, start, length, x, z, lo, hi, y, best) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const t = clamp(
    ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1),
    clamp((lo - start) / length, 0, 1),
    clamp((hi - start) / length, 0, 1),
  );
  const vx = a.x + t * dx - x,
    vz = a.z + t * dz - z,
    h = y == null ? 0 : (a.y + (b.y - a.y) * t - y) * 0.85;
  const cost = vx * vx + vz * vz + h * h;
  if (cost < best.cost) {
    best.s = start + t * length;
    best.cost = cost;
  }
}

class LocalRoad {
  constructor(graph, index) {
    const [a, b, w, width] = graph.data.edges[index];
    const info = graph.data.ways[w];
    this.graph = graph;
    this.index = index;
    this.id = localID(index);
    this.local = true;
    this.closed = false;
    const sources = graph.data.sourceSpans?.[index];
    this.data = { id: this.id, osmWays: sources
      ? [...new Set(sources.map(([, , way]) => graph.data.ways[way][0]))] : [info[0]] };
    if(info[0]===hotelWay){
      this.data.osmWays=[];
      this.data.access=hotelWay;
      this.walkWidth=()=>0;
    }
    this.title = forecourtTitles.get(info[0])??graph.data.names[info[1]];
    this.flags = info[2];
    const midZ=(graph.data.nodes[a][1]+graph.data.nodes[b][1])/20;
    this.width = xiangyangSectionWidth(info[0],midZ,(graph.data.registeredWidths?.[index] ?? width)/10);
    this.clearances = graph.data.clearances?.[index];
    this.xy = graph.coordinates(index);
    this.through = !this.clearances && throughStreet(info[0],this.xy);
    this.bridgeApproach = gradedApproach(info[0]);
    this.deckWay = hasDeckGrade(info[0]) ? info[0] : null;
    // Some two-lane bridges carry a wider four-lane road name. The deck
    // profile owns the drivable width as well as its paint and elevation.
    const deck=this.deckWay && elevatedWaySection(this.deckWay);
    this.bridgeBed=hasVerifiedBridgeBed(info[0]) || (deck && deck.width<this.width &&
      !!deck.forward===!!(info[2]&1) && !!deck.opposing===!!(info[2]&2)) ? info[0] : null;
    this.distances = new Float64Array(this.xy.length / 2);
    for (let i = 1; i < this.distances.length; i++)
      this.distances[i] =
        this.distances[i - 1] +
        Math.hypot(
          this.xy[2 * i] - this.xy[2 * i - 2],
          this.xy[2 * i + 1] - this.xy[2 * i - 1],
        );
    this.length = this.distances.at(-1);
    this.changzhi=changzhiSegment(info[0],this.xy,this.length);
    if(this.changzhi){
      this.walkWidth=(s,side)=>changzhiWalkWidth(this.changzhi,s,side);
      this.walkEdge=(s,side,edge)=>changzhiWalkEdge(this.changzhi,s,side,edge);
    }
    this.fuchengStart=info[0]===fuchengWay
      ? (graph.data.nodes[a][2]===fuchengOrigin ? 0 : -this.length) : null;
    this.pavementStart = 0;
    this.forward =
      info[3] ??
      (this.flags & 1
        ? Math.max(1, Math.round(this.width / (this.flags & 2 ? 6.5 : 3.25)))
        : 0);
    this.opposing =
      info[4] ??
      (this.flags & 2
        ? Math.max(1, Math.round(this.width / (this.flags & 1 ? 6.5 : 3.25)))
        : 0);
    const cycleMargins = graph.data.cycleMargins?.[info[0]];
    this.measured = districtStreetSection(info[0], cycleMargins) ?? (cycleMargins && {
      width:this.width, leftMargin:cycleMargins[0]/10, rightMargin:cycleMargins[1]/10,
    });
    this.eastDamingStart = localNorthBundSection(info[0],this.xy[0],this.xy[1]);
    this.huangpuStart=info[0]===northBundRoad.huangpuFrontage.way ? huangpuAxis.project(this.xy[0],this.xy[1]) : null;
    if (this.huangpuStart!=null) {
      const [lo,hi]=huangpuEdges(this.huangpuStart-this.length/2);
      this.width=hi-lo;
    } else if (this.eastDamingStart != null) {
      const {left,right}=eastDamingSection(this.eastDamingStart+this.length/2);
      this.width=right-left;
      this.forward=this.opposing=2;
    } else if (info[0]===northBundRoad.haimen.way) {
      this.width=northBundRoad.haimen.width;
      this.forward=northBundRoad.haimen.forward;
      this.opposing=northBundRoad.haimen.opposing;
    }
    if(this.bridgeBed) {
      this.measured=this.verifiedSection(this.length/2);
      this.width=this.measured.width;
      this.forward=this.measured.forward;
      this.opposing=this.measured.opposing;
    }
    this.cross = {
      left: -this.width / 2,
      right: this.width / 2,
      forward: this.forward,
      opposing: this.opposing,
      leftMargin: this.measured?.leftMargin ?? 0,
      rightMargin: this.measured?.rightMargin ?? 0,
      flags: 0,
    };
    this.lanes = this.measured?.shared ? 1 : this.forward + this.opposing + (this.measured?.center ?? 0);
    this.widthJoins = !this.through && !this.changzhi && !this.clearances && !this.bridgeApproach && !this.measured?.walkLeft &&
      this.huangpuStart==null && this.eastDamingStart==null && info[0]!==northBundRoad.haimen.way &&
      graph.data.registeredWidths?.[index]==null ? localJoinWidths(info[0],this.xy,this.distances,this.width) : null;
    this.profile = [0, 'street', this.width / 2, this.lanes];
  }
  section(s = 0) {
    if(this.changzhi || this.through){
      const c=this.carriageway(s);
      return [0,'street',(c.right-c.left)/2,c.forward+c.opposing];
    }
    if(this.fuchengStart!=null)return [0,'street',this.halfWidth(s),this.lanes];
    if(this.bridgeBed) {
      const cross=this.verifiedSection(s);
      return [0,'street',cross.width/2,cross.shared?1:cross.forward+cross.opposing];
    }
    if(this.measured?.flareWidth){
      const c=this.carriageway(s);
      return [0,'street',(c.right-c.left)/2,c.forward+c.opposing];
    }
    if (!this.widthJoins && !this.bridgeApproach && !this.clearances && this.eastDamingStart == null && this.huangpuStart == null) return this.profile;
    return [0, 'street', this.halfWidth(s), this.lanes];
  }
  carriageway(s = 0) {
    if(this.through){
      const [left,right]=this.roadEdges(s);
      return {...this.cross,left,right,leftMargin:.15,rightMargin:.15,forward:throughCount(right-left,this.forward)};
    }
    if(this.changzhi){
      const {axis,start}=this.changzhi;
      return axis.within(start+s)?axis.section(start+s):this.cross;
    }
    if(this.fuchengStart!=null){
      const [left,right]=this.roadEdges(s);
      return {...this.cross,left,right};
    }
    if(this.bridgeBed)return this.verifiedSection(s);
    if (!this.widthJoins && !this.bridgeApproach && !this.clearances && !this.measured?.rangeMargins && !this.measured?.approach && this.eastDamingStart == null && this.huangpuStart == null) return this.cross;
    const [left,right] = this.roadEdges(s);
    if (this.measured?.approach) {
      const a=this.measured.approach,{x,z}=this.horizontalPoint(s);
      if (approachFraction(a,x,z)>=.5) return {...this.cross,left,right,forward:a[3],opposing:a[4]};
    }
    if (this.measured?.rangeMargins) {
      const [leftMargin,rightMargin]=marginsAtWidth(this.measured,right-left);
      return {...this.cross,left,right,leftMargin,rightMargin};
    }
    return {...this.cross, left, right};
  }
  halfWidth(s = 0) {
    const [left,right] = this.roadEdges(s);
    return (right-left)/2;
  }
  roadEdges(s = 0) {
    if(this.through)return throughEdges(this.through,s);
    if(this.changzhi){
      const {left,right}=this.carriageway(s);
      return [left,right];
    }
    if(this.fuchengStart!=null){
      const {x,z}=this.horizontalPoint(s),half=streetWidthAt(fuchengWay,[x,z],this.width)/2;
      return [-half,half];
    }
    if(this.bridgeBed) {
      const cross=this.verifiedSection(s);
      return [cross.left,cross.right];
    }
    const edges=this.bridgeApproach && approachEdges(this.data.osmWays[0],s);
    if(edges)return edges;
    if (this.huangpuStart!=null) {
      const [lo,hi]=huangpuEdges(this.huangpuStart-s);
      return [-hi,-lo];
    }
    if (this.eastDamingStart != null) {
      const {left,right}=eastDamingSection(this.eastDamingStart+s);
      return [left,right];
    }
    if(this.measured?.flareWidth){
      const {x,z}=this.horizontalPoint(s);
      const half=(this.width+(this.measured.flareWidth-this.width)*approachFraction(this.measured.approach,x,z))/2;
      return [-half,half];
    }
    const rows = this.clearances;
    if (!rows) {
      const half=(this.widthJoins ? widthAlongStreet(this.widthJoins,s,this.width) : this.width)/2;
      return [-half,half];
    }
    const i = Math.max(0, upperBound(rows, s, r => r[0]) - 1);
    const a = rows[i], b = rows[i+1] ?? a;
    const t = clamp((s-a[0])/(b[0]-a[0] || 1),0,1);
    return [(a[1]+(b[1]-a[1])*t)/10,(a[2]+(b[2]-a[2])*t)/10];
  }
  name() {
    return this.title;
  }
  raceLimits() {
    return null;
  }
  parallelSection() {
    return null;
  }
  inUnderpass() {
    return false;
  }
  height(s,xy) {
    const p=xy ?? this.horizontalPoint(s);
    const base=this.deckWay ? deckHeight(this.deckWay,elevatedWayStation(this.deckWay,p.x,p.z)) : streetDatum;
    const ground=atStreetGrade(p.x,p.z,base);
    return this.bridgeApproach ? bridgeheadHeight(p.x,p.z,ground) : ground;
  }
  fitContact(p,x,z) {
    if (this.deckWay) return;
    const height=this.bridgeApproach ? bridgeheadHeight : atStreetGrade;
    const y=height(x,z);
    if (y!==streetDatum || p.y!==streetDatum || p.grade!==0)
      p.grade=(height(x+p.tx,z+p.tz)-height(x-p.tx,z-p.tz))*.5;
    p.y=y;
  }
  fitsPavedBend(s,r) {
    if (this.through || this.clearances || this.widthJoins || this.deckWay || this.bridgeApproach || this.bridgeBed || this.changzhi ||
        this.graph.data.registeredWidths?.[this.index]!=null || this.measured?.walkLeft || this.measured?.rangeMargins ||
        this.eastDamingStart!=null || this.huangpuStart!=null || this.distances.length<3) return false;
    const reach=r.car.length/2+this.width/2;
    const first=Math.max(1,upperBound(this.distances,s-reach)), last=Math.min(this.distances.length-2,upperBound(this.distances,s+reach)-1);
    if (last<first) return false;
    // Reuse the same kerb joins as the asphalt mesh. A single normal to the
    // centreline cannot describe a vehicle spanning both legs of a tight bend.
    if (!this.kerbOutline) {
      const points=Array.from(this.distances,(_,i)=>[this.xy[2*i],this.xy[2*i+1]]);
      const edges=joinedGroundStreet(this.data.osmWays[0],points,this.width);
      this.kerbOutline=edges.map(e=>e.left).concat(edges.map(e=>e.right).reverse());
    }
    const sin=Math.sin(r.heading),cos=Math.cos(r.heading);
    const halfWidth=r.car.width/2,halfLength=r.car.length/2;
    const outline=this.kerbOutline,lastPoint=outline.at(-1);
    let a=(lastPoint[0]-r.x)*cos+(lastPoint[1]-r.z)*sin;
    let b=(lastPoint[0]-r.x)*sin-(lastPoint[1]-r.z)*cos,inside=false;
    for (const [x,z] of outline) {
      const c=(x-r.x)*cos+(z-r.z)*sin,d=(x-r.x)*sin-(z-r.z)*cos;
      if ((b>0)!==(d>0) && a-b*(c-a)/(d-b)>0) inside=!inside;
      // Test all three separating axes of this segment and the car rectangle.
      if (Math.min(a,c)<halfWidth && Math.max(a,c)>-halfWidth &&
          Math.min(b,d)<halfLength && Math.max(b,d)>-halfLength &&
          Math.abs(a*d-b*c)<halfWidth*Math.abs(d-b)+halfLength*Math.abs(c-a)) return false;
      a=c; b=d;
    }
    return inside;
  }
  horizontalPoint(s) {
    s = clamp(s, 0, this.length);
    const i = clamp(
        upperBound(this.distances, s) - 1,
        0,
        this.distances.length - 2,
      ),
      t =
        (s - this.distances[i]) /
        (this.distances[i + 1] - this.distances[i] || 1);
    return {
      x: this.xy[2 * i] + (this.xy[2 * i + 2] - this.xy[2 * i]) * t,
      z: this.xy[2 * i + 1] + (this.xy[2 * i + 3] - this.xy[2 * i + 1]) * t,
    };
  }
  verifiedSection(s) {
    const {x,z}=this.horizontalPoint(s);
    return elevatedWaySection(this.bridgeBed,elevatedWayStation(this.bridgeBed,x,z));
  }
  point(s) {
    const p=this.horizontalPoint(s);
    p.y=this.height(s,p);
    return p;
  }
  at(s, offset = 0) {
    const p = this.point(s),
      a = this.point(s - 1.5),
      b = this.point(s + 1.5);
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    let tx=(b.x-a.x)/len, tz=(b.z-a.z)/len, lateralScale=1;
    const axis=this.deckWay ?? this.bridgeBed;
    if (axis) {
      const station=elevatedWayStation(axis,p.x,p.z);
      if (station!=null) {
        const [nx,nz]=elevatedWayNormal(axis,station);
        lateralScale=Math.hypot(nx,nz) || 1;
        const sign=tx*nz-tz*nx<0 ? -1 : 1;
        tx=sign*nz/lateralScale; tz=-sign*nx/lateralScale;
      }
    }
    const x=p.x-tz*offset*lateralScale,z=p.z+tx*offset*lateralScale;
    return {
      x,
      y: offset && !this.deckWay ? (this.bridgeApproach ? bridgeheadHeight(x,z) : atStreetGrade(x,z)) : p.y,
      z,
      tx,
      tz,
      lateralScale,
      heading: Math.atan2(tx, -tz),
      grade: (b.y - a.y) / len,
    };
  }
  curve(s) {
    const a = this.at(s - 5),
      b = this.at(s + 5);
    return (
      Math.atan2(b.tz * a.tx - b.tx * a.tz, b.tx * a.tx + b.tz * a.tz) / 10
    );
  }
  cornerSpeed(s) {
    return Math.sqrt(16 / Math.max(0.0009, Math.abs(this.curve(s))));
  }
  medianBarrier(s) {
    if(this.fuchengStart!=null){
      const half=islandHalf(this.fuchengStart+s);
      return half ? [-half,half] : null;
    }
    if (this.eastDamingStart == null) return null;
    const station=this.eastDamingStart+s;
    if (!hasFlowerRail(station)) return null;
    const {median}=eastDamingSection(station);
    return [median-eastDamingMedianHalf,median+eastDamingMedianHalf];
  }
  trafficLane(s, reverse, index = 0) {
    if(this.changzhi || this.through)return runningLaneCenter(this.carriageway(s),reverse,index);
    if(this.fuchengStart!=null){
      const half=.78*dividedApproach(this.fuchengStart+s);
      return runningLaneCenter(this.carriageway(s),reverse,0,null,[-half,half]);
    }
    if(this.bridgeBed) {
      const cross=this.verifiedSection(s);
      if(cross.effectiveLanes && !cross.opposing) {
        const lo=cross.left+cross.leftMargin,hi=cross.right-cross.rightMargin;
        const count=cross.effectiveLanes;
        return hi-(hi-lo)*(Math.min(Math.max(index,0),count-1)+.5)/count;
      }
      return cross.shared?(cross.left+cross.right)/2:runningLaneCenter(cross,reverse,index);
    }
    if (this.eastDamingStart != null) return eastDamingLane(this.eastDamingStart+s,reverse,index);
    const lanes=this.measured?.approach ? this.carriageway(s) : this;
    const n = reverse ? lanes.opposing : lanes.forward;
    const [left,right] = this.roadEdges(s);
    const width = right-left;
    if (!n || width <= 4.6) return (left+right)/2;
    const ratio = this.measured ? Math.min(1, width/this.measured.width) : 1;
    const margins=this.measured?.rangeMargins && marginsAtWidth(this.measured,width);
    const l = left + (margins ? margins[0] : this.cross.leftMargin*ratio);
    const r = right - (margins ? margins[1] : this.cross.rightMargin*ratio);
    if (this.measured?.shared) return (l+r)/2;
    const count=this.measured?.flareWidth ? lanes.forward+lanes.opposing : this.lanes;
    const inset = (r-l)/count * (0.5 + clamp(index,0,n-1));
    return reverse ? l+inset : r-inset;
  }
  closest(x, z, lo = 0, hi = this.length, y) {
    lo = clamp(lo, 0, this.length);
    hi = clamp(hi, lo, this.length);
    const best = { road: this, s: lo, cost: Infinity };
    const start = clamp(
      upperBound(this.distances, lo) - 1,
      0,
      this.distances.length - 2,
    );
    for (
      let i = start;
      i < this.distances.length - 1 && this.distances[i] <= hi;
      i++
    ) {
      const a=this.distances[i], b=this.distances[i+1], length=b-a;
      if (length<=0) continue;
      const ax=this.xy[i*2], az=this.xy[i*2+1], dx=this.xy[i*2+2]-ax, dz=this.xy[i*2+3]-az;
      const t=clamp(((x-ax)*dx+(z-az)*dz)/(length*length),Math.max(0,(lo-a)/length),Math.min(1,(hi-a)/length));
      const px=ax+t*dx, pz=az+t*dz, station=a+t*length;
      const horizontal=(px-x)**2+(pz-z)**2;
      if (horizontal>=best.cost) continue;
      const vertical=y == null ? 0 : (this.height(station,{x:px,z:pz})-y)*.85;
      const cost=horizontal+vertical*vertical;
      if (cost<best.cost) {best.s=station;best.cost=cost;}
    }
    // The atlas uses a shared transverse section at every bridge joint. On
    // an outside lane its station can differ from the closest axis by metres.
    if ((this.deckWay || this.bridgeBed) && best.cost>.0002 && lo<hi) {
      let s=best.s;
      for(let j=0;j<4;j++) {
        const p=this.at(s);
        const along=(x-p.x)*p.tx+(z-p.z)*p.tz;
        const next=clamp(s+along,lo,hi);
        if(Math.abs(next-s)<.001) break;
        s=next;
      }
      if(s!==best.s) {
        const p=this.point(s);
        best.s=s;
        best.cost=(x-p.x)**2+(z-p.z)**2+(y==null ? 0 : ((p.y-y)*.85)**2);
      }
    }
    return best;
  }
  project(x, z, near) {
    const hit = this.closest(
        x,
        z,
        near == null ? 0 : near - 32,
        near == null ? this.length : near + 32,
      ),
      p = this.at(hit.s);
    return { ...p, d: hit.s, lane: ((z-p.z)*p.tx-(x-p.x)*p.tz)/p.lateralScale };
  }
}

// The heap stores differing directed arrivals separately so an explicit turn restriction survives a route search.
class MinHeap {
  constructor() {
    this.items = [];
  }
  push(record) {
    const a = this.items;
    let i = a.length;
    a.push(record);
    while (i) {
      const parent = (i - 1) >> 1;
      if (a[parent].cost <= record.cost) break;
      a[i] = a[parent];
      i = parent;
    }
    a[i] = record;
  }
  pop() {
    const a = this.items,
      first = a[0],
      last = a.pop();
    if (a.length) {
      let i = 0;
      while (2 * i + 1 < a.length) {
        let n = 2 * i + 1;
        if (n + 1 < a.length && a[n + 1].cost < a[n].cost) n++;
        if (a[n].cost >= last.cost) break;
        a[i] = a[n];
        i = n;
      }
      a[i] = last;
    }
    return first;
  }
}

function appendLeg(legs, road, from, to) {
  if (Math.abs(to - from) < 0.00001) return;
  const last = legs.at(-1);
  if (
    last?.road === road &&
    Math.abs(last.to - from) < 0.002 &&
    (last.to - last.from) * (to - from) > 0
  )
    last.to = to;
  else legs.push({ road, from, to });
}

export class LocalStreetNetwork {
  constructor(data, cityNetwork, {publicOnly=false}={}) {
    if (data.version !== 1) throw Error('上海支路数据版本不匹配');
    if(!publicOnly)data=withHotelApproach(data);
    this.data = data;
    this.network = cityNetwork;
    this.mainPath = (cityNetwork.mainPath ?? cityNetwork.path).bind(
      cityNetwork,
    );
    this.streetLinks = cityNetwork.streetLinkedRoads ?? new Set();
    // Some final sections of a race course have a separate one-way return
    // carriageway in the street graph. Never suggest driving the race axis
    // backwards through the divider to reach a side street.
    this.directedTail=(road,s)=>s>(data.directedTails?.[road]?.start??Infinity)/10+.0001;
    this.canNavigate = (road, from, to) => !(to<from-.0001 && this.directedTail(road,from)) &&
      (cityNetwork.canNavigate?.(road, from, to) ?? true);
    this.transferBounds = [...this.streetLinks].map(id => {
      const points = cityNetwork.roads.get(id).points;
      const xs = points.map(p => p[0]), zs = points.map(p => p[1]);
      return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
    });
    this.cache = new Array(data.edges.length);
    this.lengths = new Float64Array(data.edges.length);
    this.grid = new Map();
    this.incident = Array.from({ length: data.nodes.length }, () => []);
    this.arcs = new Array(data.edges.length);
    this.splitArcs = new Map();
    this.portHeight = new Map();
    this.portRefs = new Map();
    this.mainPorts = new Map();
    this.turns = new Map();
    this.viaTurns=new ViaTurns(data.viaTurns);
    for (let i = 0; i < data.edges.length; i++) {
      const e = data.edges[i],
        xy = this.coordinates(i);
      let x0 = Infinity,
        z0 = Infinity,
        x1 = -Infinity,
        z1 = -Infinity,
        length = 0;
      for (let k = 0; k < xy.length; k += 2) {
        const x = xy[k],
          z = xy[k + 1];
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
        if (k) length += Math.hypot(x - xy[k - 2], z - xy[k - 1]);
      }
      this.lengths[i] = length;
      const stops = [[e[0],0], ...(data.interiorJunctions?.[i] ?? []), [e[1],length]];
      const ids = [];
      const sourceSpans = data.sourceSpans?.[i];
      let sourceWay = e[2];
      for (let j=1; j<stops.length; j++) {
        const [a,from] = stops[j-1], [b,to] = stops[j];
        if (sourceSpans) sourceWay = sourceSpans.find(([node])=>node===a)?.[2] ?? sourceWay;
        const id = j===1 ? i : this.arcs.length;
        this.arcs[id] = {road:i,way:sourceWay,a,b,from,to};
        this.incident[a].push(id);
        this.incident[b].push(id);
        ids.push(id);
      }
      if (ids.length>1) this.splitArcs.set(i,ids);
      for (
        let x = Math.floor(x0 / cellSize);
        x <= Math.floor(x1 / cellSize);
        x++
      )
        for (
          let z = Math.floor(z0 / cellSize);
          z <= Math.floor(z1 / cellSize);
          z++
        ) {
          const k = key(x, z);
          if (!this.grid.has(k)) this.grid.set(k, []);
          this.grid.get(k).push(i);
        }
    }
    this.mainIncoming=new Map();
    this.mainOutgoing=new Map();
    for(const [road,{approaches}] of Object.entries(data.directedTails??{})){
      const inbound=new Map(),outbound=new Map();
      for(const [node,way,next] of approaches){
        const id=this.incident[node].find(i=>this.arcs[i].b===node && data.ways[this.arcs[i].way][0]===way);
        const exit=this.incident[node].find(i=>this.arcs[i].a===node && data.ways[this.arcs[i].way][0]===next);
        if(id!=null)inbound.set(node,id);
        if(exit!=null)outbound.set(node,exit);
      }
      this.mainIncoming.set(road,inbound);
      this.mainOutgoing.set(road,outbound);
    }
    const gates = [...data.ports.map(p => p.slice(0,4)), ...(data.lanePorts ?? [])];
    for (const [n, m, dm, cm, lateral = 0] of gates) {
      const road = data.main[m];
      if (!cityNetwork.roads.has(road)) continue;
      const end=cityNetwork.roads.get(road).length;
      const entry = {
        node: n,
        road,
        // Positions in the file are quantised to decimetres. A terminal
        // port rounded down 3.5 cm must be reachable from the exact finish.
        s: this.directedTail(road,dm/10) && Math.abs(dm/10-end)<=.05 ? end : clamp(dm / 10, 0, end),
        lateral: lateral / 10,
      };
      if (!this.portRefs.has(n)) this.portRefs.set(n, []);
      if (!this.mainPorts.has(road)) this.mainPorts.set(road, []);
      this.portRefs.get(n).push(entry);
      this.mainPorts.get(road).push(entry);
      this.portHeight.set(n, cm / 100);
    }
    for (const list of this.mainPorts.values()) list.sort((a, b) => a.s - b.s);
    for (const [node, from, to, type] of data.turns) {
      if (!this.turns.has(node)) this.turns.set(node, new Map());
      const rules = this.turns.get(node);
      if (!rules.has(from)) rules.set(from, []);
      rules.get(from).push([to, type]);
    }
    this.buildMainGraph();
  }
  coordinates(index) {
    const e = this.data.edges[index],
      a = this.data.nodes[e[0]],
      b = this.data.nodes[e[1]];
    const xy = new Float64Array(e.length);
    let x = a[0],
      z = a[1];
    xy[0] = x / 10;
    xy[1] = z / 10;
    for (let j = 4; j < e.length; j += 2) {
      x += e[j];
      z += e[j + 1];
      xy[j - 2] = x / 10;
      xy[j - 1] = z / 10;
    }
    xy[xy.length - 2] = b[0] / 10;
    xy[xy.length - 1] = b[1] / 10;
    return xy;
  }
  road(id) {
    const index = localIndex(id, this.cache.length);
    if (index < 0) return this.network.roads.get(id);
    return (this.cache[index] ??= new LocalRoad(this, index));
  }
  nearest(x, z, { y, radius = 32 } = {}) {
    if (
      !Number.isFinite(x + z + radius) ||
      radius <= 0 || (y != null && !Number.isFinite(y))
    )
      return null;
    let best = null;
    const seen = new Set();
    for (
      let a = Math.floor((x - radius) / cellSize);
      a <= Math.floor((x + radius) / cellSize);
      a++
    ) {
      for (
        let b = Math.floor((z - radius) / cellSize);
        b <= Math.floor((z + radius) / cellSize);
        b++
      ) {
        for (const i of this.grid.get(key(a, b)) ?? []) {
          if (seen.has(i)) continue;
          seen.add(i);
          const r = this.road(localID(i)),
            hit = r.closest(x, z, 0, r.length, y);
          if (hit.cost > radius * radius || (best && hit.cost >= best.cost)) continue;
          if (y != null) {
            const above=y-r.height(hit.s);
            if (above < -2 || above > 3) continue;
          }
          best = hit;
        }
      }
    }
    return best;
  }
  closest(id, x, z, lo, hi, y) {
    const road = typeof id === 'string' ? this.road(id) : id;
    if (!road) return null;
    lo = clamp(lo ?? 0, 0, road.length);
    hi = clamp(hi ?? road.length, lo, road.length);
    if (road.local) return road.closest(x, z, lo, hi, y);
    const hit = { road, s: lo, cost: Infinity },
      start = Math.max(0, Math.floor((lo + 90) / road.step));
    for (let i = start; i < road.samples.length - 1; i++) {
      const s = i * road.step - 90;
      if (s > hi) break;
      projectPiece(
        road.samples[i],
        road.samples[i + 1],
        s,
        road.step,
        x,
        z,
        lo,
        hi,
        y,
        hit,
      );
    }
    return hit;
  }
  arms(n, except, station) {
    const ma = this.portRefs.get(n) ?? [],
      result = [];
    for (const i of this.incident[n]) {
      const arc = this.arcs[i], id = localID(arc.road);
      const s = arc.a === n ? arc.from : arc.to;
      if (id===except && (station==null || Math.abs(s-station)<.15)) continue;
      if (!result.some(exit => exit.road===id && Math.abs(exit.s-s)<.15))
        result.push({road:id,s});
    }
    for (const p of ma)
      if (p.road !== except) result.push({ road: p.road, s: p.s });
    return result;
  }
  exitsAt(road, s, reach = 40) {
    if (typeof road !== 'string') road = road.id;
    const ix = localIndex(road, this.cache.length),
      out = [];
    if (ix >= 0) {
      const e = this.data.edges[ix];
      for (const [n, d] of [
        [e[0], 0],
        ...(this.data.interiorJunctions?.[ix] ?? []),
        [e[1], this.lengths[ix]],
      ])
        if (Math.abs(s - d) <= reach) {
          const exits = this.arms(n, road, d);
          if (exits.length) out.push({ road, s: d, exits });
        }
    } else {
      const list = this.mainPorts.get(road) ?? [];
      const start = Math.max(
        0,
        upperBound(list, s - reach - 1e-7, (p) => p.s),
      );
      for (let i = start; i < list.length && list[i].s <= s + reach; i++) {
        const p = list[i],
          exits = this.arms(p.node, road);
        if (exits.length) out.push({ road, s: p.s, exits });
      }
    }
    return out;
  }
  buildMainGraph() {
    const count = this.data.nodes.length;
    this.mainPlaces = [];
    this.stations = new Map();
    this.transfers = new Map();
    this.transferDistances = new Map();
    const native = new Map();
    for (const [road, route] of this.network.roads) {
      const stops = this.network.stops.get(road) ?? [];
      const entries = [
        ...stops.map((stop) => ({ s: stop.s, stop })),
        ...(this.mainPorts.get(road) ?? []).map((p) => ({ s: p.s, port: p })),
        { s: 0 },
        { s: route.length },
      ].sort((a, b) => a.s - b.s);
      const main = [];
      for (const v of entries) {
        let a = main.at(-1);
        if (!a || Math.abs(a.s - v.s) > 0.0001) {
          a = {
            id: count + this.mainPlaces.length,
            road,
            s: v.s,
            links: [],
            ports: [],
          };
          const before = main.at(-1);
          if (before) {
            before.links.push(a.id);
            if (this.canNavigate(road,a.s,before.s)) a.links.push(before.id);
          }
          main.push(a);
          this.mainPlaces.push(a);
        }
        if (v.stop) native.set(v.stop, a);
        if (v.port) {
          a.ports.push(v.port.node);
          if (v.port.lateral) {
            if (!this.transferDistances.has(a.id)) this.transferDistances.set(a.id,new Map());
            this.transferDistances.get(a.id).set(v.port.node,Math.abs(v.port.lateral));
          }
          if (!this.transfers.has(v.port.node))
            this.transfers.set(v.port.node, []);
          this.transfers.get(v.port.node).push(a.id);
        }
      }
      this.stations.set(road, main);
    }
    for (const [n, a] of native) {
      for (const e of n.edges ?? [])
        if (e.length === 0) {
          const b = native.get(e.node);
          if (b && a !== b && !a.links.includes(b.id)) a.links.push(b.id);
        }
    }
  }
  turnContext(node, incoming, outgoing, state=0) {
    if (incoming<0) return 0;
    if (!this.turnAllowed(node,incoming,outgoing)) return -1;
    if (!this.viaTurns.rules.length) return 0;
    return this.viaTurns.step(state,this.data.nodes[node][2],
      this.data.ways[this.arcs[incoming].way][0],this.data.ways[this.arcs[outgoing].way][0],incoming===outgoing);
  }
  trackTurn(previous, next, x, z) {
    if (!this.viaTurns.rules.length || !previous.road.startsWith(prefix) || !next.road.startsWith(prefix)) return 0;
    if (previous.road===next.road) return previous.viaState || 0;
    const a=localIndex(previous.road,this.cache.length), b=localIndex(next.road,this.cache.length);
    let best=Infinity, state=0;
    for (const i of this.splitArcs.get(a) ?? [a]) for (const j of this.splitArcs.get(b) ?? [b]) {
      const from=this.arcs[i], to=this.arcs[j];
      for(const n of [from.a,from.b]){
        if (to.a!==n && to.b!==n) continue;
        const p=this.data.nodes[n];
        const distance=Math.hypot(p[0]/10-x,p[1]/10-z);
        if (distance>32 || distance>=best) continue;
        best=distance;
        state=Math.max(0,this.turnContext(n,i,j,previous.viaState));
      }
    }
    return state;
  }
  turnAllowed(n, incoming, outgoing) {
    if (incoming < 0) return true;
    const source = this.arcs[incoming].way,
      dest = this.arcs[outgoing].way,
      rules = this.turns.get(n)?.get(source);
    // The diagonal across Dongtai is a link into the northbound lanes.
    // Folding immediately back onto westbound Huayuan gives the route
    // follower a hairpin with no turning radius inside the same junction.
    if(this.data.ways[source][0]===1255166882 && this.data.ways[dest][0]===1192341091)return false;
    // Node 12246203038 is on the north side of East Daming Road.
    // The flower divider continues straight past the office drop-off.
    // Access in either direction has to use the westbound carriageway.
    if(this.data.nodes[n][2]===12246203038){
      if(incoming===outgoing)return false;
      if(this.data.ways[source][0]===1323408309&&this.arcs[outgoing].a===n)return false;
      if(this.data.ways[dest][0]===1323408309&&this.arcs[incoming].b===n)return false;
    }
    if(this.data.nodes[n][2]===12246203040&&incoming===outgoing)return false;
    // Northbound traffic can turn in at the north mouth and out at the
    // south mouth. Do not create an artificial U-turn on the public road.
    const access=this.data.nodes[n][2];
    if(access===hotelIn||access===hotelOut){
      if(incoming===outgoing)return false;
      if(this.data.ways[dest][0]===hotelWay)return access===hotelIn&&this.arcs[incoming].a===n;
      if(this.data.ways[source][0]===hotelWay)return access===hotelOut&&this.arcs[outgoing].b===n;
    }
    if (!rules) return true;
    let hasOnly = false,
      onlyOK = false;
    for (const [target, type] of rules) {
      if (type === 2 || type === 4) {
        hasOnly = true;
        if (
          target === dest &&
          (type === 4
            ? target !== source || incoming === outgoing
            : incoming !== outgoing)
        )
          onlyOK = true;
      } else if (
        target === dest &&
        (type === 3
          ? target !== source || incoming === outgoing
          : target !== source || incoming !== outgoing)
      )
        return false;
    }
    return !hasOnly || onlyOK;
  }
  anchors(road, s) {
    const list = this.stations.get(road),
      i = upperBound(list, s, (p) => p.s);
    if (i && Math.abs(list[i - 1].s - s) < 0.0001) return [list[i - 1]];
    return [list[i - 1], list[i]].filter(Boolean);
  }
  location(loc) {
    const r = loc && this.road(loc.road);
    if (
      !r ||
      !Number.isFinite(loc.s) ||
      loc.s < -0.11 ||
      loc.s > r.length + 0.11
    )
      throw Error('未找到可通行的上海道路或有效道路里程');
    const ix = localIndex(r.id, this.cache.length), s = clamp(loc.s, 0, r.length);
    const parts = this.splitArcs.get(ix);
    return {
      road: r.id,
      s, ix,
      arc: parts ? parts.find(i => s<=this.arcs[i].to) ?? parts.at(-1) : ix,
    };
  }
  path(from, to) {
    const src = this.location(from),
      dst = this.location(to),
      data = this.data;
    const initialState=this.viaTurns.states[from?.viaState] ? from.viaState : 0;
    const bothMain = src.ix < 0 && dst.ix < 0;
    const useCourse=bothMain && !this.directedTail(src.road,src.s);
    if (useCourse && !this.streetLinks.size) return this.mainPath(src, dst);
    if (src.road === dst.road && Math.abs(src.s - dst.s) < 0.00001)
      return { length: 0, legs: [] };
    // Preserve established between-course routes unless a newly registered
    // street-connected bridge provides a shorter legal itinerary. A lower
    // bound avoids scanning the city street graph for unrelated trips.
    const published = useCourse && !this.streetLinks.has(src.road) && !this.streetLinks.has(dst.road)
      ? this.mainPath(src,dst) : null;
    if (published) {
      const distance = (p,[x0,z0,x1,z1]) => Math.hypot(Math.max(0,x0-p.x,p.x-x1),Math.max(0,z0-p.z,p.z-z1));
      const a=this.road(src.road).point(src.s), b=this.road(dst.road).point(dst.s);
      if (this.transferBounds.every(box => distance(a,box)+distance(b,box) >= published.length)) return published;
    }
    const cached = this.lastPlan,
      first = cached?.legs[0];
    if (
      cached &&
      (cached.initialState ?? 0) === initialState &&
      cached.destRoad === dst.road &&
      cached.destS === dst.s &&
      first?.road === src.road &&
      (src.s - first.from) * (first.to - first.from) >= 0 &&
      (src.s - first.to) * (first.to - first.from) < 0
    ) {
      const legs = [
        { ...first, from: src.s },
        ...cached.legs.slice(1).map((leg) => ({ ...leg })),
      ];
      return { legs, length: cached.length - Math.abs(src.s - first.from) };
    }
    const count = data.nodes.length,
      E = this.arcs.length,
      heap = new MinHeap(),
      records = new Map();
    const code = (n, prev) =>
      prev < 0 ? 2 * E + n : prev * 2 + Number(n === this.arcs[prev].b);
    let best = published?.length ?? Infinity,
      answer = null,
      head = null;
    const offer = (node, prev, cost, via, leg, state=0) => {
      const used = !!(published && (via?.used || (leg && this.streetLinks.has(leg[0]))));
      const address = 2 * code(node, prev) + Number(used);
      const k = state ? address + '/' + state : address;
      if (cost >= best || cost >= (records.get(k)?.cost ?? Infinity) - 1e-8)
        return;
      const v = { node, prev, cost, via, leg, key: k, used, state };
      records.set(k, v);
      heap.push(v);
    };
    const finish = (cost, prev, leg) => {
      if (published && !prev?.used && !this.streetLinks.has(leg[0])) return;
      if (cost < best) {
        best = cost;
        answer = prev;
        head = leg;
      }
    };
    const locEnds = (q) => {
      const e = this.arcs[q.arc];
      return [
        [e.a, e.from, 2, 1],
        [e.b, e.to, 1, 2],
      ];
    };
    if (src.ix >= 0) {
      const flag = data.ways[data.edges[src.ix][2]][2];
      for (const [node, s, leaving] of locEnds(src)) {
        const dist = Math.abs(s - src.s);
        if (dist < 0.00001 || flag & leaving)
          offer(node, dist < 0.00001 && !initialState && !from.approached ? -1 : src.arc, dist, null, [
            src.road,
            src.s,
            s,
          ],initialState);
      }
      if (src.arc === dst.arc && flag & (dst.s > src.s ? 1 : 2))
        finish(Math.abs(dst.s - src.s), null, [src.road, src.s, dst.s]);
    } else {
      for (const p of this.anchors(src.road, src.s))
        if (this.canNavigate(src.road,src.s,p.s))
          offer(p.id, -1, Math.abs(src.s - p.s), null, [src.road, src.s, p.s]);
      if (src.road===dst.road && this.canNavigate(src.road,src.s,dst.s))
        finish(Math.abs(src.s-dst.s),null,[src.road,src.s,dst.s]);
    }
    const goals = new Map();
    if (dst.ix >= 0) {
      const flag = data.ways[data.edges[dst.ix][2]][2];
      for (const [node, s, , arriving] of locEnds(dst)) {
        const d = Math.abs(dst.s - s);
        if (d < 0.00001 || flag & arriving)
          goals.set(node, { s, d, edge: d < 0.00001 ? -1 : dst.arc });
      }
    } else {
      for (const p of this.anchors(dst.road, dst.s))
        if (this.canNavigate(dst.road,p.s,dst.s))
          goals.set(p.id, { s: p.s, d: Math.abs(p.s - dst.s), edge: -1 });
    }
    while (heap.items.length) {
      const u = heap.pop();
      if (u.cost >= best) break;
      if (records.get(u.key) !== u) continue;
      const n = u.node,
        g = goals.get(n);
      if (g && (g.edge < 0 || this.turnContext(n,u.prev,g.edge,u.state)>=0))
        finish(u.cost + g.d, u, [dst.road, g.s, dst.s]);
      if (n < count) {
        for (const index of this.incident[n]) {
          const e = this.arcs[index],
            ahead = e.a === n,
            flag = data.ways[e.way][2];
          if(data.ways[e.way][0]===hotelWay&&e.road!==dst.ix)continue;
          if (!(flag & (ahead ? 1 : 2))) continue;
          const state=this.turnContext(n,u.prev,index,u.state);
          if (state<0) continue;
          // A reversal straight back into the same street at these corners
          // requires a multi-point turn. Prefer the block loop, including
          // when a no-U-turn chain on the Ring has just ended. Never add
          // this manoeuvre penalty to the displayed travel distance.
          const shunt=u.prev===index && shibuWays.has(data.ways[e.way][0]);
          // Southbound through traffic has a choice of the Ring tunnel
          // and the surface crossing of Century Avenue. Charge the latter
          // one braking distance at 30 km/h (2 m/s²) for the long signal.
          // Keep the actual route length and guidance in surveyed metres.
          const signal=data.ways[e.way][0]===1123874582 && u.prev>=0 &&
            data.ways[this.arcs[u.prev].way][0]===1192417702 ? (30/3.6)**2/4 : 0;
          offer(ahead ? e.b : e.a, index, u.cost + e.to-e.from + (shunt?555:0)+signal, u, [
            localID(e.road),
            ahead ? e.from : e.to,
            ahead ? e.to : e.from,
          ],state);
        }
        for (const m of this.transfers.get(n) ?? []) {
          // A legal departure from the via sequence may go straight onto
          // the course. Check that specific exit before clearing its state.
          const next=this.mainOutgoing.get(this.mainPlaces[m-count].road)?.get(n);
          if (next!=null ? this.turnContext(n,u.prev,next,u.state)!==0 : u.state) continue;
          offer(m, -1, u.cost+(this.transferDistances.get(m)?.get(n) ?? 0), u, null);
        }
      } else {
        const a = this.mainPlaces[n - count];
        for (const m of a.links) {
          const b = this.mainPlaces[m - count];
          const nativeJoin =
            a.road !== b.road ||
            (Math.abs(a.s - b.s) > 0.01 && this.sameZeroSeam(a, b));
          offer(
            m,
            -1,
            u.cost + (nativeJoin ? 0 : Math.abs(a.s - b.s)),
            u,
            nativeJoin ? null : [a.road, a.s, b.s],
          );
        }
        for (const m of a.ports) {
          // Returning immediately to the same node without driving would
          // discard the incoming arc, bypassing a turn restriction.
          if (u.leg==null && u.via?.node===m) continue;
          const incoming=u.leg?.[2]>u.leg?.[1]+.001 ? this.mainIncoming.get(a.road)?.get(m) : null;
          offer(m, incoming??-1, u.cost+(this.transferDistances.get(a.id)?.get(m) ?? 0), u, null);
        }
      }
    }
    if (!Number.isFinite(best))
      throw Error('支路的单行方向或路口通行限制使车辆无法到达所选位置');
    if (published && !answer && !head) return published;
    const pieces = head ? [head] : [];
    for (let v = answer; v; v = v.via) if (v.leg) pieces.push(v.leg);
    const legs = [];
    for (const p of pieces.reverse()) appendLeg(legs, ...p);
    // The search has already traversed the ordered main-road stations. Replaying
    // these sections through the main-only planner would drop street junctions.
    const length = legs.reduce((v, l) => v + Math.abs(l.to - l.from), 0);
    this.lastPlan = {
      initialState, length,
      legs: legs.map((leg) => ({ ...leg })),
      destRoad: dst.road,
      destS: dst.s,
    };
    return { length, legs };
  }
  sameZeroSeam(a, b) {
    const r = this.network.roads.get(a.road);
    return (
      r.closed &&
      Math.min(a.s, b.s) < 0.001 &&
      Math.max(a.s, b.s) > r.length - 0.001
    );
  }
}
