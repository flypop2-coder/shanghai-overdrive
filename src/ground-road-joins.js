import {throughEdges,throughStreet} from './underpass-lanes.js';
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

// The west frontage of Xizang Middle Road goes around the abutment.
// The eastern edge still fills the merge. Extend the outside pavement
// to the through lane. The whole way lies in a single city tile.
function xizangFrontage(edges){
  const rows=throughStreet(73897668);
  const reversed=edges[0].p[1]>edges.at(-1).p[1];
  const outside=reversed?'right':'left';
  const result=[];
  if(reversed)edges.reverse();
  let station=0;
  for(let i=1;i<edges.length;i++){
    const a=edges[i-1],b=edges[i],dx=b.p[0]-a.p[0],dz=b.p[1]-a.p[1];
    const length=Math.hypot(dx,dz);
    if(length<.001)continue;
    const add=s=>{
      const t=(s-station)/length;
      const at=key=>a[key].map((v,k)=>v+(b[key][k]-v)*t);
      const edge={p:at('p'),left:at('left'),right:at('right')};
      const extra=Math.max(0,throughEdges(rows,s)[1]-1.9);
      edge[outside][0]-=dz/length*extra;
      edge[outside][1]+=dx/length*extra;
      result.push(edge);
    };
    if(!result.length)add(0);
    for(const [s] of rows.slice(1))if(s>station && s<station+length)add(s);
    add(station+length);
    station+=length;
  }
  return reversed ? result.reverse() : result;
}

// A bounded miter collapses toward the axis when a street doubles back.
// Give each leg its full end section and bevel the exposed outside corner.
// The shared asphalt pass removes the overlap on the inside of the turn.
export function pavedStreetEdges(way,points,width){
  let edges=joinedGroundStreet(way,points,width);
  if(way===73897668 && edges.length>1)return xizangFrontage(edges);
  // A loop can double back at its closing vertex too. Rotate that vertex
  // into the interior while retaining exactly the same closing section.
  if(edges.length>3 && edges[0].p.every((v,i)=>v===edges.at(-1).p[i])){
    const [x,z]=edges[0].p,[a,b]=edges[1].p,[c,d]=edges.at(-2).p;
    if((a-x)*(c-x)+(b-z)*(d-z)>.45*Math.hypot(a-x,b-z)*Math.hypot(c-x,d-z))
      edges=[...edges.slice(1),edges[1]];
  }
  let result;
  for(let i=1;i<edges.length-1;i++){
    const a=edges[i-1].p,p=edges[i].p,b=edges[i+1].p;
    const dx=p[0]-a[0],dz=p[1]-a[1],ex=b[0]-p[0],ez=b[1]-p[1];
    const u=Math.hypot(dx,dz),v=Math.hypot(ex,ez);
    if(dx*ex+dz*ez>=-.45*u*v){
      if(result)result.push(edges[i]);
      continue;
    }
    result??=edges.slice(0,i);
    const half=(typeof width==='function' ? width(p) : width)/2;
    const frame=(x,z)=>({p,left:[p[0]-z,p[1]+x],right:[p[0]+z,p[1]-x]});
    const start=frame(dx*half/u,dz*half/u),end=frame(ex*half/v,ez*half/v);
    const side=dx*ez-dz*ex>0 ? 'right' : 'left';
    const tip=edge=>({p,left:p,right:p,[side]:edge[side]});
    result.push(start,tip(start),tip(end),end);
  }
  if(!result)return edges;
  result.push(edges.at(-1));
  return result;
}
