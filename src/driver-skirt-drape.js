import {MathUtils} from 'three';

const {clamp,lerp,smoothstep}=MathUtils;
const count=32,levels=18;
const axes=Array.from({length:count},(_,i)=>{
  const angle=2*Math.PI*i/count;
  return [Math.cos(angle),Math.sin(angle)];
});

// A skirt bridges both legs. Intersect the live body triangles with level
// planes and use their convex supports so the cloth clears both thighs,
// including the space between them. Build topology once per fitting.
export function skirtDrape(data){
  const edges=[],seen=new Set(),n=data.points.length/3;
  const keep=Array.from({length:n},(_,i)=>{
    const y=data.points[3*i+1];
    if(y<.37||y>1.24)return false;
    let arm=0;
    for(let k=i*4;k<i*4+4;k++)if(data.joints[k]>=5&&data.joints[k]<=10)arm+=data.weights[k];
    return arm<85;
  });
  for(let i=0;i<data.index.length;i++){
    const a=data.index[i],b=data.index[i%3===2?i-2:i+1],key=Math.min(a,b)*n+Math.max(a,b);
    if(!keep[a]||!keep[b]||seen.has(key))continue;
    seen.add(key);edges.push(3*a,3*b);
  }
  const support=new Float32Array(count*(levels+1));
  return (body,cloth,{panelEnd,liningStart,segments,liningRows})=>{
    let top=-Infinity,hem=Infinity;
    for(let i=panelEnd;i<liningStart;i++){
      top=Math.max(top,cloth[3*i+1]);hem=Math.min(hem,cloth[3*i+1]);
    }
    const scale=levels/(top-hem);
    support.fill(0);
    for(let e=0;e<edges.length;e+=2){
      const a=edges[e],b=edges[e+1],ay=(top-body[a+1])*scale,by=(top-body[b+1])*scale;
      if(Math.abs(ay-by)<1e-6)continue;
      const end=Math.min(levels,Math.floor(Math.max(ay,by)));
      for(let j=Math.max(0,Math.ceil(Math.min(ay,by)));j<=end;j++){
        const t=(j-ay)/(by-ay),x=lerp(body[a],body[b],t),z=lerp(body[a+2],body[b+2],t);
        for(let k=0;k<count;k++){
          const s=j*count+k;
          support[s]=Math.max(support[s],x*axes[k][0]+z*axes[k][1]);
        }
      }
    }
    // Let the cloth fall from the widest part, instead of pinching in at
    // the gluteal fold. Follow slight changes of the leg's forward angle.
    for(let i=count;i<support.length;i++)support[i]=Math.max(support[i],support[i-count]-.002);
    for(let i=0;i<liningStart;i++){
      const p=i*3,x=cloth[p],z=cloth[p+2];
      const v=clamp((top-cloth[p+1])*scale,0,levels),row=Math.min(levels-1,Math.floor(v));
      const t=v/levels,r=Math.hypot(x,z);
      if(r<.02)continue;
      let radius=Infinity;
      for(let k=0;k<count;k++){
        const dot=(x*axes[k][0]+z*axes[k][1])/r;
        if(dot<.15)continue;
        const s=row*count+k;
        radius=Math.min(radius,lerp(support[s],support[s+count],v-row)/dot);
      }
      if(!Number.isFinite(radius)||radius<.03)continue;
      const drape=smoothstep(t,.24,1),lining=i>=panelEnd;
      const min=(lining?.006:.009)+drape*(lining?.009:.013);
      // Keep relief in the donor pleats and let the inset cover the
      // spaces between them without either layer changing the waist.
      const pleat=lining?0:clamp((r-radius-min)*.34,0,.006+.014*drape);
      const gain=(radius+min+pleat)/r;
      cloth[p]*=gain;cloth[p+2]*=gain;
    }
    // The underside follows the fitted hem, including non-circular hips.
    for(let row=0;row<=liningRows;row++)for(let k=0;k<=segments;k++){
      const p=3*(liningStart+row*(segments+1)+k),edge=3*(liningStart-segments-1+k);
      const w=.97*row/liningRows;
      cloth[p]=cloth[edge]*w;cloth[p+2]=cloth[edge+2]*w;
    }
  };
}
