import { lianhuaBounds, lianhuaLayout } from './lianhua-site.js';
import { campusBounds, campusLayout } from './fengxian-site.js';
import { intersects, viewBounds } from './street-atlas.js';

function ringPath(points) {
  const line = new Path2D();
  for (const [i, [x,z]] of points.entries()) {
    if (i) line.lineTo(x,z);
    else line.moveTo(x,z);
  }
  return line;
}

const prepared = new WeakMap();
function prepare(data) {
  if (prepared.has(data)) return prepared.get(data);
  const floors = [], roofs = [];
  const strokes = new Map();
  const labels = [];
  function fill(ring, color, holes=[], layers=floors) {
    if (!ring?.length) return;
    const layer = new Path2D();
    layers.push([color,layer]);
    for (const contour of [ring,...holes]) {
      const shape = ringPath(contour);
      shape.closePath();
      layer.addPath(shape);
    }
  }
  for (const ring of data.grounds ?? [data.boundary]) fill(ring,'#273f40');
  for (const {kind,ring,holes,name} of [...data.surfaces,...(data.frontage?.surfaces ?? [])]) {
    const water = /water|canal|river/.test(kind);
    const grass = /grass|lawn|garden|field|green|pitch|football/.test(kind);
    const sport = /track|court|sport/.test(kind);
    fill(ring,water ? '#245364' : grass ? '#365749' : sport ? '#785a53' : kind==='stage' ? '#896b56' : '#455655',holes);
    if(kind==='stage' && name && ring.length){
      const [x,z]=ring.reduce(([x,z],p)=>[x+p[0]/ring.length,z+p[1]/ring.length],[0,0]);
      labels.push({name,x,z});
    }
  }
  for (const row of data.buildings) {
    const {ring,holes,name} = row;
    fill(ring,'#687879',holes,roofs);
    if (!name || !ring?.length) continue;
    const xs=ring.map(p=>p[0]), zs=ring.map(p=>p[1]);
    labels.push({name,x:(Math.min(...xs)+Math.max(...xs))/2,z:(Math.min(...zs)+Math.max(...zs))/2});
  }
  for (const {points,width} of data.paths) {
    if (!points?.length) continue;
    const w=Math.max(1,Math.round(width || 2));
    if (!strokes.has(w)) strokes.set(w,new Path2D());
    strokes.get(w).addPath(ringPath(points));
  }
  for (const gate of data.gates ?? []) {
    if(gate.name && gate.point)labels.unshift({name:gate.name,x:gate.point[0],z:gate.point[1]});
  }
  for (const track of data.tracks ?? []) labels.unshift({name:track.name,x:track.center[0],z:track.center[1]});
  const plan={floors,strokes,roofs,labels};
  prepared.set(data,plan);
  return plan;
}

// Each open map can repaint itself when the shared survey first arrives.
export function campusMapView(invalidate) {
  const campuses=[{bounds:campusBounds,load:campusLayout},{bounds:lianhuaBounds,load:lianhuaLayout}];
  return (view,w,h) => {
    if(view.scale<.095)return null;
    const viewport=viewBounds(view,w,h);
    for(const campus of campuses){
      if(!intersects(campus.bounds,viewport))continue;
      if(!campus.plan && !campus.pending && performance.now()>=(campus.retry??0)){
        campus.pending=true;
        campus.load().then(data=>{campus.plan=prepare(data);invalidate();})
          .catch(()=>{campus.retry=performance.now()+8000;}).finally(()=>{campus.pending=false;});
      }
      return campus.plan;
    }
    return null;
  };
}

export function drawCampusMap(ctx,plan) {
  if (!plan) return;
  for (const [color,path] of plan.floors) {
    ctx.fillStyle=color;
    ctx.fill(path,'evenodd');
  }
  ctx.strokeStyle='#899793';
  for (const [width,path] of plan.strokes) {
    ctx.lineWidth=width;
    ctx.stroke(path);
  }
  for (const [color,path] of plan.roofs) {
    ctx.fillStyle=color;
    ctx.fill(path,'evenodd');
  }
}

export function labelCampus(ctx,plan,view,w,h,occupied) {
  if (!plan || view.scale<.65) return;
  ctx.save();
  ctx.font='500 11px system-ui, sans-serif';
  ctx.textBaseline='middle';
  ctx.textAlign='center';
  ctx.strokeStyle='#263b3d';ctx.lineWidth=3;
  ctx.fillStyle='#d8e5d8';
  for (const {name,x,z} of plan.labels) {
    const px=(x-view.x)*view.scale+w/2, py=(z-view.z)*view.scale+h/2;
    const hw=ctx.measureText(name).width/2+3;
    const box=[px-hw,py-8,px+hw,py+8];
    if (box[0]<2 || box[1]<2 || box[2]>w-2 || box[3]>h-2 || occupied.some(b=>intersects(b,box))) continue;
    ctx.strokeText(name,px,py);
    ctx.fillText(name,px,py);
    occupied.push(box);
  }
  ctx.restore();
}
