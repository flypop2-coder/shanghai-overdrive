import routes from '../tools/surveys/nanjing-walks.json' with {type:'json'};

export const nanjingWalks=routes.map(({xy,side})=>{
  const xs=xy.map(p=>p[0]),zs=xy.map(p=>p[1]);
  const length=xy.slice(1).reduce((sum,[x,z],i)=>sum+Math.hypot(x-xs[i],z-zs[i]),0);
  return {side,layer:'mapped-footway',station:[0,length],points:xy.map(([x,z])=>[x,.083,z]),
    widths:xy.map(()=>.43),bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]};
});
export function nearNanjingWalks(p,radius) {
  return nanjingWalks.some(({bounds:[left,top,right,bottom]})=>p.x>=left-radius && p.x<=right+radius &&
    p.z>=top-radius && p.z<=bottom+radius);
}
