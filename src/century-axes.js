import axes from '../tools/surveys/century-axes.json' with {type:'json'};

// A race and its adjacent tile can clip the same OSM way to different
// intervals. Snap only to that interval, preserving its original winding.
function station(axis,[x,z]){
  let best=Infinity,location=-1;
  for(let i=1;i<axis.length;i++){
    const [a,b]=axis[i-1],u=axis[i][0]-a,v=axis[i][1]-b;
    const t=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));
    const d=(x-a-u*t)**2+(z-b-v*t)**2;
    if(d<best){best=d;location=i-1+t;}
  }
  return best<2.25?location:-1;
}
export function centuryAxis(way,points){
  const axis=axes[way];
  if(!axis||points.length<2)return null;
  const a=station(axis,points[0]),b=station(axis,points.at(-1));
  if(a<0||b<0||Math.abs(b-a)<1e-4)return null;
  const first=Math.min(a,b),last=Math.max(a,b);
  const start=points[a<b?0:points.length-1],end=points[a<b?points.length-1:0];
  const line=[start];
  for(let j=Math.ceil(first+.0001);j<last-.0001;j++){
    const p=axis[j];
    if(Math.hypot(p[0]-start[0],p[1]-start[1])<.09||Math.hypot(p[0]-end[0],p[1]-end[1])<.09)continue;
    line.push(p);
  }
  line.push(end);
  return a<b?line:line.reverse();
}
