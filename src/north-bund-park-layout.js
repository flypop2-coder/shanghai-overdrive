import { CatmullRomCurve3, Vector3 } from 'three';
import {parkSurvey as data} from './north-bund-park-site.js';

export {parkSurvey,insideNorthPark} from './north-bund-park-site.js';
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const smooth = t => (t = clamp(t,0,1), t*t*(3-2*t));
export function parkLine(rows) {
  const spline = new CatmullRomCurve3(rows.map(([x,z]) => new Vector3(x,0,z)));
  const work = new Vector3(), tangent = new Vector3(), stations = [0];
  for (let i=1;i<rows.length;i++) stations.push(stations.at(-1) + Math.hypot(rows[i][0]-rows[i-1][0],rows[i][1]-rows[i-1][1]));
  // Anchor elevations and widths at the same knots as the ground plan.
  const length = stations.at(-1);
  function at(s, u=0) {
    s=clamp(s,0,length);
    let i=0;
    while(i<rows.length-2 && s>stations[i+1])i++;
    const t=(s-stations[i])/(stations[i+1]-stations[i]), a=rows[i], b=rows[i+1];
    const fraction=(i+t)/(rows.length-1);
    spline.getPoint(fraction,work); spline.getTangent(fraction,tangent);
    return {x:work.x-tangent.z*u, z:work.z+tangent.x*u, width:a[2]+(b[2]-a[2])*t,
      y:(a[3]??0)+((b[3]??0)-(a[3]??0))*t, tx:tangent.x,tz:tangent.z};
  }
  return {at,length,stations};
}
export const walks = Object.fromEntries(Object.entries(data.paths).map(([k,v])=>[k,parkLine(v)]));
export const rainbow = parkLine(data.bridge);
const segments = Object.values(walks).flatMap(line=>{
  const edges=[], n=Math.ceil(line.length/2.5); let a=line.at(0);
  for(let i=1;i<=n;i++){
    const b=line.at(i*line.length/n),dx=b.x-a.x,dz=b.z-a.z;
    edges.push({x:a.x,z:a.z,dx,dz,inv:1/(dx*dx+dz*dz),half:(a.width+b.width)*.25});
    a=b;
  }
  return edges;
});
export function pathMargin(x,z) {
  let gap=Infinity;
  for (const s of segments) {
    if(Math.abs(s.x-x)>16 || Math.abs(s.z-z)>16)continue;
    const u=clamp(((x-s.x)*s.dx+(z-s.z)*s.dz)*s.inv,0,1);
    gap=Math.min(gap,Math.hypot(x-s.x-u*s.dx,z-s.z-u*s.dz)-s.half);
  }
  return gap;
}
// Daming's street and the public quay already have separate height datums.
// Recover the park's raised north terrace between those fixed tie-ins.
export function walkGrade(x,z) {
  const fromStreet=z+2644+(x+265.6)*.56;
  const fromQuay=-(z+2484.3+(x+242)*.45);
  return .207 + 1.43*smooth((fromStreet+.5)/30)*smooth(fromQuay/118);
}
export function terrainHeight(x,z) {
  let rise=0;
  for(const [cx,cz,rx,rz,h] of data.mounds) {
    const t=1-((x-cx)/rx)**2-((z-cz)/rz)**2;
    if(t>0)rise+=h*smooth(t);
  }
  const gap=pathMargin(x,z);
  let edge=Infinity;
  for(let i=0,j=data.outline.length-1;i<data.outline.length;j=i++) {
    const [a,b]=data.outline[i],[c,d]=data.outline[j],dx=c-a,dz=d-b;
    const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);
    edge=Math.min(edge,Math.hypot(x-a-t*dx,z-b-t*dz));
  }
  return .105+(walkGrade(x,z)-.105 + rise*smooth((gap-.45)/5.1))*smooth(edge/5)
    -.045*(1-smooth((gap-.35)/1.3));
}
