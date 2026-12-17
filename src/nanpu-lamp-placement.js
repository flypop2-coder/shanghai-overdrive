import {nanpuApproachRange} from './nanpu-approaches.js';

// The spiral overlaps itself in plan. Keep each deck level separate, including
// the adjacent opposing carriageway, when registering the municipal inventory.
export function nanpuLampPlacement(road) {
  if(!road?.data.bridgeSurvey)return p=>p;
  const grid=new Map(),cell=40,step=5;
  const key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
  const [from,to]=nanpuApproachRange;
  for(let s=from;s<=to;s+=step){
    const axis=road.at(s),[left,right]=road.roadEdges(s),other=road.parallelSection(s);
    const radius=Math.max(-left,right,Math.abs(other?.left??0),Math.abs(other?.right??0))+3;
    for(let x=Math.floor((axis.x-radius)/cell);x<=Math.floor((axis.x+radius)/cell);x++)
      for(let z=Math.floor((axis.z-radius)/cell);z<=Math.floor((axis.z+radius)/cell);z++){
        const id=x+','+z;
        if(!grid.has(id))grid.set(id,[]);
        grid.get(id).push({s,axis});
      }
  }
  function intersect(p) {
    const hits=[];
    for(const {s,axis} of grid.get(key(p.x,p.z))??[]){
      const dx=p.x-axis.x,dz=p.z-axis.z,along=dx*axis.tx+dz*axis.tz;
      if(Math.abs(along)>step*.65)continue;
      const hit=road.project(p.x,p.z,s);
      if(hit.d<from || hit.d>to || Math.abs(hit.d-s)>step+1 || hits.some(h=>Math.abs(hit.d-h.d)<1))continue;
      const contact=road.at(hit.d,hit.lane);
      if(Math.hypot(contact.x-p.x,contact.z-p.z)>1)continue;
      const [l,r]=road.roadEdges(hit.d),other=road.parallelSection(hit.d);
      const spans=[[l,r]];
      if(other){
        spans.push([other.left,other.right]);spans.sort((a,b)=>a[0]-b[0]);
        if(spans[1][0]-spans[0][1]<1.7)spans.splice(0,2,[spans[0][0],Math.max(spans[0][1],spans[1][1])]);
      }
      const span=spans.find(([left,right])=>hit.lane>=left-.23 && hit.lane<=right+.23);
      if(span)hits.push({...hit,span});
    }
    return hits;
  }
  return p=>{
    const hits=intersect(p);
    // Near a ramp toe there is too little headroom for a lower traffic level.
    // Keep a full-height mast on the kerb instead of hanging a low fitting.
    const deck=hits.find(h=>Math.abs(h.y-p.y)<1.8) ??
      hits.find(h=>h.y>=p.y && h.y-p.y<4.8);
    if(deck && !p.underDeck){
      const [left,right]=deck.span,aim=-deck.tz*p.ux+deck.tx*p.uz;
      const side=Math.abs(aim)>.4?-Math.sign(aim):deck.lane<(left+right)/2?-1:1;
      for(const direction of [side,-side]){
        const q=road.at(deck.d,direction>0?right+.77:left-.77);
        const placed={...p,x:q.x,y:q.y,z:q.z,ux:q.tz*direction,uz:-q.tx*direction};
        if(!intersect(placed).some(h=>Math.abs(h.y-q.y)<1.8))return placed;
      }
    }
    // A ground-level column cannot project through the deck above its street.
    // Use the existing under-deck fixture at the underside of the lowest span.
    const overhead=hits.filter(h=>h.y-p.y>=1.8 && h.y-p.y<p.height+1.6).sort((a,b)=>a.y-b.y)[0];
    if(overhead)return {...p,underDeck:true,height:Math.max(.3,overhead.y-p.y-1.65)};
    return p;
  };
}
