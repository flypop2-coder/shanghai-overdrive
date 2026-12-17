// Keep the walking surface continuous where several crossing ramps meet.
// A narrow triangle can amplify a millimetre height difference at a clipped
// curb. Work on the very same triangulation and shared vertices as the game.
import {readFileSync,writeFileSync} from 'node:fs';
import {ShapeUtils,Vector2} from 'three';
const incoming=JSON.parse(readFileSync(0,'utf8'));
const verts=new Map(), triangles=[];
function vertex(x,z,h) {
  const key=x+','+z;
  let v=verts.get(key);
  if(!v){v={x:x/20,z:z/20,h:h/1000,initial:h/1000};verts.set(key,v);}
  return v;
}
for(const [key,[polygons]] of Object.entries(incoming.tiles)) {
  const [tx,tz]=key.split('_').map(Number);
  for(const poly of polygons){
    const vertices=[];
    const rings=poly.map(raw=>{
      const ring=[];
      for(let i=0;i<raw.length;i+=3){
        const v=vertex(tx*20480+raw[i],tz*20480+raw[i+1],raw[i+2]);
        vertices.push(v);ring.push(new Vector2(v.x,v.z));
      }
      return ring;
    });
    for (const face of ShapeUtils.triangulateShape(rings[0],rings.slice(1))){
      const corners=face.map(i=>vertices[i]);
      let base=0,longest=0;
      for(let i=0;i<3;i++){
        const a=corners[i],b=corners[(i+1)%3],len=Math.hypot(b.x-a.x,b.z-a.z);
        if(len>longest){base=i;longest=len;}
      }
      const a=corners[base],b=corners[(base+1)%3],c=corners[(base+2)%3];
      const dx=b.x-a.x,dz=b.z-a.z;
      const altitude=Math.abs(dx*(c.z-a.z)-dz*(c.x-a.x))/longest;
      if(altitude<.001)continue;
      const t=((c.x-a.x)*dx+(c.z-a.z)*dz)/(longest*longest);
      triangles.push({a,b,c,t,len:longest,altitude});
    }
  }
}
const limit=.11;
for(let round=0;round<120;round++){
  let largest=0;
  for(const {a,b,c,t,len,altitude} of triangles){
    let dh=b.h-a.h;
    const trim=(Math.abs(dh)-limit*len)*.5;
    if(trim>0){
      const step=Math.sign(dh)*trim;
      a.h+=step;b.h-=step;dh=b.h-a.h;largest=Math.max(largest,trim);
    }
    const allowed=altitude*Math.sqrt(Math.max(0,limit*limit-(dh/len)**2));
    const fair=a.h+dh*t,delta=c.h-fair;
    if(Math.abs(delta)>allowed){
      const error=delta-Math.sign(delta)*allowed;
      // Project all three vertices onto this constraint. Near-collinear curb
      // fragments then agree with their neighbours without a vertical crease.
      const step=error/(1+(1-t)**2+t*t);
      a.h+=(1-t)*step;b.h+=t*step;c.h-=step;
      largest=Math.max(largest,Math.abs(step));
    }
  }
  if(largest<.000015)break;
}
for(const [key,[polygons,edges]] of Object.entries(incoming.tiles)){
  const [tx,tz]=key.split('_').map(Number);
  for(const ring of [...polygons.flat(),...edges]) {
    for(let i=0;i<ring.length;i+=3){
      const v=verts.get((tx*20480+ring[i])+','+(tz*20480+ring[i+1]));
      if(v)ring[i+2]=Math.round(v.h*10000)/10;
    }
  }
}
writeFileSync(1,JSON.stringify(incoming));
