import {approachCuts,approachOffset,approachSection} from './viaduct-approaches.js';
import { centerYellow, crossingWhite, crosswalkBars, laneWhite as whitePaint } from './road-paint.js';
import {approachCrossing} from './verified-bridge-sections.js';
import { elevatedWayBreaks, elevatedWayNormal, elevatedWaySection, elevatedWayStation } from './elevated-road-sections.js';
import { deckHeight, deckGradeBreaks } from './elevated-road-grades.js';
import {atStreetGrade,streetGradeEdges} from './street-elevation.js';
import { joinedEdges } from './street-plan.js';
import { dashDimensions, laneBoundary } from './motor-lanes.js';
import { linear } from './city-geometry.js';

const laneWhite=linear(whitePaint), laneYellow=linear(centerYellow), zebraColor=linear(crossingWhite);

// Per-way station and lane order survive clipping a polyline to a map tile,
// including tiles whose boundary cutter returned the geometry in reverse.
export function elevatedDeck(way, points) {
  if (!elevatedWaySection(way)) return null;
  const frame = streetGradeEdges(joinedEdges(points, 2)), breaks = [...new Set([...elevatedWayBreaks(way), ...deckGradeBreaks(way), ...approachCuts(way)])].sort((a,b)=>a-b);
  const result = [];
  function add(p,s,nx,nz) {
    const section = approachSection(way,elevatedWaySection(way,s));
    let positive=section.right,negative=section.left;
    if(section.verifiedBed) {
      const [wx,wz]=elevatedWayNormal(way,s);
      if(nx*wx+nz*wz<0){positive=-section.left;negative=-section.right;}
    }
    // The East Yan’an link already includes the 45 cm course datum.
    // Applying the apron a second time creates a lip at the fork.
    const height=deckHeight(way,s);
    const y=way===178489251 ? height : atStreetGrade(p[0],p[1],height);
    const previous=result.at(-1);
    if(previous){
      // A sloping quad with differently oriented ends is not planar. Its
      // diagonal can put the rendered centre several centimetres above
      // the driving profile. Refine only the bends with appreciable twist.
      const length=Math.abs(s-previous.s);
      const skew=Math.hypot(nx-previous.nx,nz-previous.nz);
      const width=Math.max(section.width,previous.section.width);
      if(length>1 && Math.abs(y-previous.y)*skew*width>.05*length){
        add([(p[0]+previous.p[0])/2,(p[1]+previous.p[1])/2],(s+previous.s)/2,
          (nx+previous.nx)/2,(nz+previous.nz)/2);
        add(p,s,nx,nz);
        return;
      }
    }
    result.push({p,s,nx,nz,section,y,
      left:[p[0]+nx*positive,p[1]+nz*positive],right:[p[0]+nx*negative,p[1]+nz*negative]});
  }
  for (const {p,left} of frame) {
    const s = elevatedWayStation(way,p[0],p[1]);
    const [wx,wz]=elevatedWayNormal(way,s);
    const sign=(left[0]-p[0])*wx+(left[1]-p[1])*wz < 0 ? -1 : 1;
    const nx=wx*sign, nz=wz*sign;
    const a=result.at(-1);
    if (a && breaks.length) {
      const cuts=breaks.filter(v=>v>Math.min(s,a.s)+.008 && v<Math.max(s,a.s)-.008);
      if (s<a.s) cuts.reverse();
      for (const cut of cuts) {
        const t=(cut-a.s)/(s-a.s);
        add([a.p[0]+t*(p[0]-a.p[0]),a.p[1]+t*(p[1]-a.p[1])],cut,
          a.nx+t*(nx-a.nx),a.nz+t*(nz-a.nz));
      }
    }
    add(p,s,nx,nz);
  }
  // Apply after refinement. Interpolation above always works in the
  // unmodified source frame, even when a tile supplied a reversed line.
  for(const edge of result){
    const u=approachOffset(way,edge.s);
    if(!u)continue;
    const [nx,nz]=elevatedWayNormal(way,edge.s);
    for(const key of ['p','left','right']){
      const [x,z]=edge[key];
      edge[key]=[x+nx*u,z+nz*u];
    }
  }
  return result;
}

function lines(section, white, yellow) {
  const cross=section;
  const count = section.shared ? 1 : section.forward + section.opposing + (section.center ?? 0);
  const result = [[cross.left+Math.max(.18,section.leftMargin),white,false]];
  for (let i = 1; i < count; i++) {
    const offset = laneBoundary(cross,i);
    const median = i === section.opposing;
    result.push([offset,median ? yellow : white,!median && !section.solidDividers?.includes(i)]);
  }
  result.push([cross.right-Math.max(.18,section.rightMargin),white,false]);
  return result;
}

export function elevatedLanePaint(batch, way, edges, y) {
  const crossing=approachCrossing(way);
  for (let i = 1; i < edges.length; i++) {
    const a=edges[i-1], b=edges[i], span=b.s-a.s;
    if (Math.abs(span)<.05) continue;
    const s0=Math.min(a.s,b.s), s1=Math.max(a.s,b.s), sign=Math.sign(span);
    const section=approachSection(way,elevatedWaySection(way,s0+.001));
    if (!section.markings) continue;
    const next=approachSection(way,elevatedWaySection(way,s1-.001));
    const startLines=lines(section,laneWhite,laneYellow);
    const endLines=next.forward===section.forward && next.opposing===section.opposing && next.shared===section.shared ? lines(next,laneWhite,laneYellow) : startLines;
    const point=(s,offset)=>{
      const t=(s-a.s)/span;
      return [a.p[0]+(b.p[0]-a.p[0])*t+offset*sign*(a.nx+(b.nx-a.nx)*t),
        (a.y ?? y)+((b.y ?? y)-(a.y ?? y))*t+.024,a.p[1]+(b.p[1]-a.p[1])*t+offset*sign*(a.nz+(b.nz-a.nz)*t)];
    };
    if (crossing && s0<=crossing.station && crossing.station<s1) {
      const {station,depth,skew,reach,pitch}=crossing;
      const first=point(station-skew*reach,-reach),last=point(station+skew*reach,reach);
      const start=batch.p.length;
      crosswalkBars(batch, first[0],first[2],last[0],last[2],depth,0,zebraColor,null,[pitch,.5,0]);
      for(let j=start;j<batch.p.length;j+=3){
        const x=batch.p[j],z=batch.p[j+2],s=elevatedWayStation(way,x,z);
        batch.p[j+1]=atStreetGrade(x,z,deckHeight(way,s))+.03;
      }
    }
    const fast=section.maxspeed != null ? section.maxspeed >= 60 : section.kind === 'main';
    const {period,length}=dashDimensions(fast);
    for (let j=0;j<startLines.length;j++) {
      const [from,color,dashed]=startLines[j], to=endLines[j][0];
      const mark=(lo,hi)=>{
        if (crossing) lo=Math.max(lo,crossing.longitudinalFrom);
        if (hi<=lo+.012) return;
        const u=from+(to-from)*(lo-s0)/(s1-s0), v=from+(to-from)*(hi-s0)/(s1-s0);
        const halfWidth=.075;
        batch.quad(point(lo,u-halfWidth),point(lo,u+halfWidth),point(hi,v+halfWidth),point(hi,v-halfWidth),color);
      };
      if (dashed) {
        for (let s=Math.floor(s0/period)*period; s<s1; s+=period)
          mark(Math.max(s0,s),Math.min(s1,s+length));
      } else mark(s0,s1);
    }
  }
}
