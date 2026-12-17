import {mirrorVolume,mirrorGrid} from '../src/shanghai-daylight-grid.js';

// Separable squared Euclidean distance transform. Each non-empty input
// cell contributes a parabola, and a monotone stack keeps its lower
// envelope. Felzenszwalb & Huttenlocher, Theory of Computing 8 (2012).
function transforms(data,nx,ny,nz){
  const size=Math.max(nx,ny,nz);
  const where=new Int32Array(size),start=new Float64Array(size),row=new Float32Array(size);
  function axis(first,step,n){
    let last=-1;
    for(let x=0,i=first;x<n;x++,i+=step){
      const h=row[x]=data[i];
      if(h===Infinity)continue;
      let cross=-Infinity;
      while(last>=0){
        const p=where[last];
        cross=.5*(x+p+(h-row[p])/(x-p));
        if(cross>start[last])break;
        last--;
      }
      ++last;
      where[last]=x;
      start[last]=last===0?-Infinity:cross;
    }
    if(last<0)return;
    for(let x=0,i=first,k=0;x<n;x++,i+=step){
      while(k<last&&start[k+1]<=x)k++;
      const p=where[k];
      data[i]=row[p]+(x-p)*(x-p);
    }
  }
  for(let i=0;i<data.length;i+=nx)axis(i,1,nx);
  const plane=nx*ny;
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++)axis(z*plane+x,nx,ny);
  for(let i=0;i<plane;i++)axis(i,plane,nz);
}
export function distanceField(step){
  const {lower:[l,t,f],size,maximum}=mirrorVolume,[nx,ny,nz]=mirrorGrid(step);
  const r=l+size[0],beyond=t+size[1],back=f+size[2],plane=nx*ny;
  const d=new Float32Array(plane*nz).fill(Infinity);
  const scale=1/step;
  function mark(x,y,z){
    const i=Math.floor((x-l)*scale),j=Math.floor((y-t)*scale),k=Math.floor((z-f)*scale);
    if(i>=0&&i<nx&&j>=0&&j<ny&&k>=0&&k<nz)d[i+j*nx+k*plane]=0;
  }
  // Sub-step surface sampling preserves open space above terraces, below
  // cantilevers, between towers and in the SWFC observation aperture.
  function triangle(a,b,c){
    if(Math.min(a.x,b.x,c.x)>r||Math.max(a.x,b.x,c.x)<l||
       Math.min(a.z,b.z,c.z)>back||Math.max(a.z,b.z,c.z)<f||
       Math.min(a.y,b.y,c.y)>beyond||Math.max(a.y,b.y,c.y)<t)return;
    const u=a.distanceToSquared(b),v=b.distanceToSquared(c),w=c.distanceToSquared(a);
    // Keep the base on the longest edge. Many of the vertical curtain
    // triangles are slender and shouldn't require quadratic iteration.
    if(v>u&&v>w)[a,b,c]=[b,c,a];
    else if(w>u)[a,b,c]=[c,a,b];
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
    const ex=c.x-a.x,ey=c.y-a.y,ez=c.z-a.z;
    const len=Math.sqrt(Math.max(u,v,w));
    const width=Math.hypot(dy*ez-dz*ey,dz*ex-dx*ez,dx*ey-dy*ex)/Math.max(.0001,len);
    const inv=scale*1.75,n=Math.max(1,Math.ceil(width*inv));
    for(let j=0;j<=n;j++){
      const s=j/n,m=Math.max(1,Math.ceil((1-s)*len*inv));
      const x=a.x+ex*s,y=a.y+ey*s,z=a.z+ez*s;
      for(let i=0;i<=m;i++){
        const t=(1-s)*i/m;
        mark(x+dx*t,y+dy*t,z+dz*t);
      }
    }
  }
  function finish(){
    transforms(d,nx,ny,nz);
    const bytes=Buffer.alloc(d.length);
    for(let i=0;i<d.length;i++)
      bytes[i]=Math.round(Math.min(maximum,step*Math.sqrt(d[i]))*255/maximum);
    return bytes;
  }
  return {step,triangle,finish};
}
