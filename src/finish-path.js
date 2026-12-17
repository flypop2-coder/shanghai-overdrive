// Surveyed road coordinates continue past the timing gate. Keep this table out
// of the race's native samples, lap length, routing and timing calculations.
export function finishPath(rows, end) {
  if(!rows?.length || Math.hypot(rows[0][0]-end[0],rows[0][1]-end[1])>.5) return null;
  const chain=[0];
  for(let i=1;i<rows.length;i++) chain.push(chain[i-1]+Math.hypot(rows[i][0]-rows[i-1][0],rows[i][1]-rows[i-1][1]));
  function sample(s){
    let lo=0,hi=chain.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(chain[mid]<=s)lo=mid;else hi=mid;}
    const t=Math.max(0,Math.min(1,(s-chain[lo])/(chain[hi]-chain[lo]||1)));
    const a=rows[lo],b=rows[hi];
    return {x:a[0]+t*(b[0]-a[0]),z:a[1]+t*(b[1]-a[1]),y:a[2]+t*(b[2]-a[2]),width:a[3]+t*(b[3]-a[3])};
  }
  return {length:chain.at(-1),sample};
}

const extensions=new WeakMap();
export function courseForFinish(course) {
  if(!course.finishPath) return course;
  if(extensions.has(course)) return extensions.get(course);
  const {finishPath:path,length}=course,road=Object.create(course);
  const gate=course.point(length),prev=course.point(length-3),edges=course.roadEdges(length);
  const smooth=t=>t*t*(3-2*t);
  road.point=function(s){
    if(s<=length) return course.point(s);
    const distance=s-length,p=path.sample(distance);
    if(distance<16){
      const t=smooth(distance/16);
      p.x+=(gate.x+(gate.x-prev.x)*distance/3-p.x)*(1-t);
      p.z+=(gate.z+(gate.z-prev.z)*distance/3-p.z)*(1-t);
      p.y+=(gate.y+(gate.y-prev.y)*distance/3-p.y)*(1-t);
    }
    return p;
  };
  road.roadEdges=function(s){
    if(s<=length) return course.roadEdges(s);
    const distance=s-length,half=path.sample(distance).width/2;
    if(distance>=22) return [-half,half];
    const t=smooth(distance/22);
    return [edges[0]+(-half-edges[0])*t,edges[1]+(half-edges[1])*t];
  };
  extensions.set(course,road);
  return road;
}
