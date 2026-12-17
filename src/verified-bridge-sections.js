import observation from '../tools/surveys/district-bridge-approaches.json' with {type:'json'};

const sections=new Map();
for(const [way,site] of Object.entries(observation.crossSections)) {
  sections.set(Number(way),{site,direction:1});
  for(const [approach,end,direction,reach,hold=0] of site.approaches)
    sections.set(approach,{site,end,direction,reach,hold});
}
export const hasVerifiedBridgeBed=way=>sections.has(Number(way));
export const approachCrossing=way=>sections.get(Number(way))?.site.approachCrossings?.[way];
export const flatBridgeApproachAxes=observation.flatApproachAxes;

export function verifiedBedBreaks(way,length) {
  const row=sections.get(Number(way));
  if (!row?.reach) return row?.site.deckRows?.map(k=>k[0])??[];
  // Separate the return to the neighbouring ordinary road from any lane change.
  const observed=row.site.approachRows?.[way]??[];
  const stations=[0,row.hold,row.hold+(row.reach-row.hold)*.35,row.reach,...observed.map(k=>k[0])];
  return [...new Set(stations.map(s=>row.end ? length-s : s))];
}

function observedEdges(rows,station) {
  const i=rows.findIndex(r=>r[0]>=station);
  if(i<0)return rows.at(-1).slice(1);
  if(!i)return rows[0].slice(1);
  const a=rows[i-1],b=rows[i],t=(station-a[0])/(b[0]-a[0]);
  return [a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
}

export function verifiedBridgeSection(way,s,length,base) {
  const row=sections.get(Number(way));
  if(!row)return base;
  const {site,end,direction,reach,hold}=row;
  const distance=end?length-s:s;
  const blend=reach?Math.max(0,Math.min(1,(reach-distance)/(reach-hold))):1;
  if(!blend)return base;
  const mix=(a,b)=>a+(b-a)*blend;
  const reverse=direction<0;
  const localRows=site.approachRows?.[way];
  let bed=site.bed;
  if(localRows) bed=observedEdges(localRows,distance);
  else if(site.deckRows) {
    const joinsFarEnd=reverse?end:!end;
    const station=reach ? (joinsFarEnd?Infinity:0) : s;
    bed=observedEdges(site.deckRows,station);
  }
  const left=mix(base.left,reverse&&!localRows?-bed[1]:bed[0]);
  const right=mix(base.right,reverse&&!localRows?-bed[0]:bed[1]);
  const leftMargin=mix(base.leftMargin,site.margins[reverse?1:0]);
  const rightMargin=mix(base.rightMargin,site.margins[reverse?0:1]);
  const forward=blend>=.65?site.lanes[reverse?1:0]:base.forward;
  const opposing=blend>=.65?site.lanes[reverse?0:1]:base.opposing;
  const width=right-left, shared=blend<.65 && base.shared;
  const count=shared?1:forward+opposing;
  const outer=(field)=>site[field].map((_,i)=>site[field][reverse?1-i:i]*blend);
  return {...base,left,right,width,leftMargin,rightMargin,forward,opposing,shared,center:0,
    laneWidths:Array(count).fill((width-leftMargin-rightMargin)/count),verifiedBed:true,
    ...(site.walk && {sideCycle:outer('cycle'),sideWalk:outer('walk')}),
    ...(site.deckRows && {effectiveLanes:mix(base.forward+base.opposing,site.lanes[0]+site.lanes[1])})};
}

// The hard separator on Changqing Road leaves a distinct cycleway outside
// the motor roadway. The other two bridges carry their edge lanes on the
// asphalt itself. Each side meets the curb at the same interpolated station.
export function addVerifiedBridgeSides(solid,asphalt,paving,a,b,colors,bridge) {
  if(!a.section.sideWalk && !b.section.sideWalk)return;
  const dir=Math.sign(b.s-a.s);
  function sidePoint(edge,side,step,lift=0) {
    const cycle=edge.section.sideCycle?.[side]??0,walk=edge.section.sideWalk?.[side]??0;
    const offset=side ? edge.section.right : edge.section.left;
    const w=(step>0?cycle:0)+(step>1?walk:0);
    const k=dir*(offset+(side?w:-w));
    return [edge.p[0]+edge.nx*k,edge.y+lift,edge.p[1]+edge.nz*k];
  }
  for(const side of [0,1]) {
    const top=(material,inner,outer,y,color)=>{
      const points=[sidePoint(a,side,inner,y),sidePoint(b,side,inner,y),
        sidePoint(b,side,outer,y),sidePoint(a,side,outer,y)];
      if((side?1:-1)*dir>0)points.reverse();
      material.quad(...points,color);
    };
    const face=(step,low,high,color)=>solid.quad(sidePoint(a,side,step,low),
      sidePoint(b,side,step,low),sidePoint(b,side,step,high),sidePoint(a,side,step,high),color);
    if((a.section.sideCycle?.[side]??0)+(b.section.sideCycle?.[side]??0)>.01) {
      top(asphalt,0,1,.025,[1,1,1]);
      face(0,.025,.16,colors.curb);
    }
    top(paving,1,2,.14,colors.sidewalk);
    face(1,.025,.14,colors.curb);
    if(bridge) {
      face(2,-1.15,.24,colors.deck);
      face(2,.9,1.02,colors.steel);
    }
  }
}
