import {frame,pt,mix,len,circle} from './pujiang-detail.js';
import {linear} from './city-geometry.js';

export const pearl=0xf2ede1,ivory=0xd8d4c9,metal=0xa9b2b0,slate=0x4c5153,
  ink=0x232934,amber=0xffdd9a,warm=0xffefc9,ice=0xe5f8ff,walnut=0x815136;
export function panel(k,a,b,y,h,tone=ivory,wall=true){
  k.face(k.solid,a,b,y,h,tone);
  if(wall)k.face(k.walls,a,b,y,h,tone);
}
export function downLight(k,p,h,r=.137,color=warm){
  k.tube(p,p,h,h+.085,r,slate,k.solid,9);
  k.floor(circle(p,r-.017,9),h-.002,color,k.lights);
}
export function column(k,p,y,Y,r=.73){
  k.tube(p,p,y,Y,r,pearl,k.solid,18);
  k.tube(p,p,y,y+.235,r+.036,metal,k.solid,18);
  k.tube(p,p,Y-.41,Y-.21,r+.03,metal,k.solid,18);
  k.tube(p,p,Y-.21,Y,r+.07,warm,k.lights,18);
  k.tube(p,p,y,Y,r,ivory,k.walls,12);
}
export function guard(k,a,b,y,wall=true){
  const n=Math.ceil(len(a,b)/1.69);
  k.beam(a,b,y,.16,.16,slate);
  k.beam(a,b,y+1.05,.106,.089,metal);
  for(const h of [.28,.53,.78])k.tube(a,b,y+h,y+h,.018,metal);
  for(let i=0;i<=n;i++)k.box(mix(a,b,i/n),y+.08,.057,.057,1.01,metal);
  if(wall)k.face(k.walls,a,b,y,1.14,metal);
}
export function marker(k,a,b,y,id,h=.798,back=false){
  const f=frame(a,b),L=f.lengthM;
  k.beam(a,b,y,.17,h,ink);
  for(const s of back?[1,-1]:[1]){
    const label=s===1||back===true?id:back;
    const v=x=>f(L/2+s*x,.095*s);
    k.sign(v(-Math.min(.411*L,3.89)),v(Math.min(.411*L,3.89)),y+h*.435,h*.406,label,0xfffcf0);
    k.sign(v(-Math.min(.388*L,3.56)),v(Math.min(.388*L,3.56)),y+h*.108,h*.217,label+1,0xceebf8);
    k.beam(f(.072,s*.094),f(L-.072,s*.094),y+h*.036,.018,.022,warm);
  }
}
// Separate side panels and handrails from the walk mesh. The first
// visible tread is always above the low landing, even on reversed runs.
export function flight(k,a,b,lo,hi,width,count,escalator=false){
  const f=frame(a,b),L=f.lengthM,step=L/count,rise=(hi-lo)/count,w=width/2;
  for(let i=0;i<count;i++){
    const s=step*i,t=step*(i+1),y=lo+(i+1)*rise;
    const p=f(s,-w),q=f(s,w);
    k.floor([p,f(t,-w),f(t,w),q],y,escalator?0x787e81:0xb7ae9e);
    k.face(k.solid,p,q,y-rise,rise,escalator?0x41454a:0x968776);
    k.beam(p,q,y+.002,.053,.009,escalator?0xe7b64a:pearl);
    if(escalator)for(const v of [-w+.12,w-.12])k.beam(f(s,v),f(t,v),y+.004,.046,.009,0xf5c448);
  }
  for(const v of [-w,w]){
    const p=f(0,v),q=f(L,v);
    const slab=(l,r,batch,c)=>batch.quad(pt(p,lo+l),pt(q,hi+l),pt(q,hi+r),pt(p,lo+r),linear(c));
    slab(-.56,.186,k.solid,slate);slab(-.45,1.19,k.walls,pearl);
    const rail=(h,d,col,batch)=>k.tube(p,q,lo+h,hi+h,d,col,batch);
    if(escalator){
      slab(.18,1.04,k.solid,0x8ca3a5);
      rail(.28,.035,warm,k.lights);rail(1.05,.078,ink);
    }else{
      for(let i=0;i<=count;i+=4){
        const u=f(i*step,v);
        k.tube(u,u,lo+i*rise,lo+i*rise+1.12,.039,metal);
      }
      rail(.51,.022,metal);rail(.77,.029,metal);rail(1.107,.059,metal);
      rail(1.03,.019,amber,k.lights);
    }
  }
  k.solid.quad(pt(f(0,-w),lo-.56),pt(f(0,w),lo-.56),pt(f(L,w),hi-.56),pt(f(L,-w),hi-.56),linear(slate));
}
export function entrance(k,a,b,y,caption,headroom=4.86){
  const f=frame(a,b),L=f.lengthM,N=Math.max(4,Math.round(L/1.28));
  panel(k,a,b,y,headroom,slate);
  const signHeight=Math.min(.883,headroom*.19),header=Math.min(3.08,headroom-signHeight-.075);
  const lintel=header-.19;
  for(let i=0;i<N;i++){
    const x=i*L/N,t=(i+1)*L/N;
    k.face(k.glass,f(x,.09),f(t,.09),y+.1,lintel-.06,i%3===0?0x91a9ae:0x786859);
    k.box(f(x,.16),y,.092,.093,header,metal);
    if(i%2)for(let a of [-.135,.135]){
      const p=f(x+a,.245);
      k.tube(p,p,y+.86,y+2.08,.031,pearl);
    }
  }
  k.beam(f(0,.17),f(L,.17),y+lintel,.42,.18,metal);
  marker(k,f(0,.22),f(L,.22),y+header,caption,signHeight);
}
