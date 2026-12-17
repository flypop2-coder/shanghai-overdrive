import { streetJoinKey as pointKey,streetJoins } from './street-join-width.js';
import { joinedEdges } from './street-plan.js';


// A clipped road cannot infer its neighbour's tangent from its own end cap.
// Both owners use the registered cross-section, regardless of load order.
export function joinedGroundStreet(way, points, width, unit=false) {
  const nodes=streetJoins(way);
  const fallback=unit ? 2 : width;
  if(!nodes || points.length<2) return joinedEdges(points,fallback);
  const at=p=>typeof width==='function' ? width(p) : width;
  const expanded=[];
  for(let i=0;i<points.length;i++){
    const a=points[i], b=points[i+1];
    expanded.push(a);
    if(!b)break;
    const ja=nodes[pointKey(a)], jb=nodes[pointKey(b)];
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    // Keep width changes near the actual join even on long, straight blocks.
    const span=Math.min(8,length*.4);
    if(span<.4)continue;
    for(const t of [ja && Math.abs(ja[2]/10-at(a))>.06 ? span/length : 0,
                    jb && Math.abs(jb[2]/10-at(b))>.06 ? 1-span/length : 0])
      if(t>0)expanded.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
  }
  const edges=joinedEdges(expanded,fallback);
  for(const edge of edges){
    const joint=nodes[pointKey(edge.p)];
    if(!joint)continue;
    const [x,z]=edge.p, sign=(edge.left[0]-x)*joint[0]+(edge.left[1]-z)*joint[1]<0?-1:1;
    const amount=sign*joint[2]/10000/(unit ? at(edge.p) : 2);
    edge.left=[x+joint[0]*amount,z+joint[1]*amount];
    edge.right=[x-joint[0]*amount,z-joint[1]*amount];
  }
  return edges;
}
