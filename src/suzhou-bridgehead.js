import layout from './suzhou-junctions.json' with {type:'json'};
import {atStreetGrade} from './street-elevation.js';

export const bridgeheadAxes = layout.axes;
export const surveyedApproach = id => Object.hasOwn(layout.axes, id);
export const gradedApproach = id => surveyedApproach(id) || id === 47270944;
export function approachEdges(way,s) {
  const rows=layout.profiles[way];
  if (!rows) return null;
  let i=Math.min(rows.length-2,Math.max(0,Math.floor(s/2)));
  const a=rows[i],b=rows[i+1],t=Math.max(0,Math.min(1,(s-a[0])/(b[0]-a[0])));
  return [a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
}

// The old background asphalt sat at one height, including inside the elevated
// ramp lip. Continue the bridge crossfall over the mouth before easing to grade.
const cells=new Map(), cell=(x,z)=>Math.floor(x/40)+','+Math.floor(z/40);
for(const [a,b] of layout.grades){
  const radius=Math.max(a[2],b[2])+26;
  const dx=b[0]-a[0],dz=b[1]-a[1],len2=dx*dx+dz*dz;
  const span={a,b,dx,dz,len2};
  for(let i=Math.floor((Math.min(a[0],b[0])-radius)/40);i<=Math.floor((Math.max(a[0],b[0])+radius)/40);i++)
    for(let j=Math.floor((Math.min(a[1],b[1])-radius)/40);j<=Math.floor((Math.max(a[1],b[1])+radius)/40);j++){
      const k=i+','+j;
      if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push(span);
    }
}
export function bridgeheadHeight(x,z,base=atStreetGrade(x,z)) {
  const nearby=cells.get(cell(x,z));
  if(!nearby)return base;
  let best=Infinity,radius=0,height=base;
  for(const {a,b,dx,dz,len2} of nearby){
    const u=x-a[0],v=z-a[1],t=Math.min(1,Math.max(0,(u*dx+v*dz)/(len2||1)));
    const d=(u-t*dx)**2+(v-t*dz)**2;
    if(d<best){best=d;radius=a[2]+(b[2]-a[2])*t;height=a[3]+(b[3]-a[3])*t;}
  }
  const t=Math.min(1,Math.max(0,(Math.sqrt(best)-radius)/25));
  return height+(base-height)*t*t*(3-2*t);
}
export {layout as bridgeheadLayout};
