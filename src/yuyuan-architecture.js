import { Batch, flat, linear, WHITE } from './city-geometry.js';

export const wood=0x692e25, red=0x853428, dark=0x45231d, wall=0xefe6d6, grey=0x817d73;
const colors=new Map();
export function pigment(hex){
  if(!colors.has(hex))colors.set(hex,linear(hex));
  return colors.get(hex);
}
export const P=([x,z],y)=>[x,y,z];
export const lerp=([x,z],[u,v],t)=>[x+(u-x)*t,z+(v-z)*t];
export const gap=([x,z],[u,v])=>Math.hypot(x-u,z-v);
export const rect=(x,z,w,d)=>[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
export const polygon=(x,z,r,n=8,angle=Math.PI/n)=>Array.from({length:n},(_,i)=>{
  const a=angle+2*Math.PI*i/n;
  return [x+Math.cos(a)*r,z+Math.sin(a)*r];
});
export function edges(path,fn){
  path.forEach((a,i)=>fn(a,path[(i+1)%path.length],i));
}

export function builders(art){
  const joinery=[];
  const trim=new Batch(), roof=new Batch(), windows=new Batch(), lanterns=new Batch(),
    signs=new Batch(), walls=new Batch(), floor=new Batch(), furniture=new Batch();
  function curtain(a,b,y,h,color,batch=trim){
    batch.quad(P(a,y),P(b,y),P(b,y+h),P(a,y+h),pigment(color));
  }
  function box(x,z,y,w,d,h,color,batch=trim){
    if(batch===trim){
      joinery.push([x,y+h*.5,z,w,h,d,0,color]);
      return;
    }
    const poly=rect(x,z,w,d);
    edges(poly,(a,b)=>curtain(a,b,y,h,color,batch));
    flat(batch,poly,y+h,pigment(color));
    batch.quad(...poly.map(a=>P(a,y)),pigment(color));
  }
  // Horizontal beams can slope with the deck or with the upturned roof valleys.
  function beam(a,b,y,end,w,h,color,batch=trim){
    const len=gap(a,b);
    if(len<.001)return;
    if(batch===trim && y===end){
      joinery.push([(a[0]+b[0])*.5,y+h*.5,(a[1]+b[1])*.5,len,Math.abs(h),w,
        Math.atan2(a[1]-b[1],b[0]-a[0]),color]);
      return;
    }
    const dx=(a[1]-b[1])/len*w*.5,dz=(b[0]-a[0])/len*w*.5;
    const h0=[a[0]+dx,y,a[1]+dz],h1=[b[0]+dx,end,b[1]+dz],
      h2=[b[0]-dx,end,b[1]-dz],h3=[a[0]-dx,y,a[1]-dz];
    const bottom=[h0,h1,h2,h3],top=bottom.map(([x,Y,z])=>[x,Y+h,z]),c=pigment(color);
    batch.quad(...top,c);batch.quad(...bottom,c);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      batch.quad(bottom[i],bottom[j],top[j],top[i],c);
    }
  }
  function bulb(x,z,y,r,h,colour,batch=lanterns,n=10){
    let previous;
    for(const [k,radius] of [[0,.42],[.19,.88],[.5,1],[.81,.88],[1,.42]]){
      const points=polygon(x,z,r*radius,n).map(a=>P(a,y+k*h));
      if(previous)edges(points,(a,b,i)=>batch.quad(previous[i],previous[(i+1)%n],b,a,pigment(colour)));
      previous=points;
    }
  }
  function lamp(x,z,y,r=.21){
    box(x,z,y-r*.3,.04,.04,r*.35,dark);
    bulb(x,z,y-r*2.55,r,r*2.25,0xf15727);
    for(const v of [-.4,-2.65])box(x,z,y+r*v,r*.84,r*.84,r*.23,0xebae51);
    box(x,z,y-r*3.15,.046,.046,r*.64,0xbc4121);
  }
  // Outward normal of an edge following the clockwise plan (north = -Z).
  function sign(a,b,y,h,id){
    const dx=(b[1]-a[1])/gap(a,b)*.065,dz=(a[0]-b[0])/gap(a,b)*.065;
    const left=[a[0]+dx,a[1]+dz],right=[b[0]+dx,b[1]+dz];
    beam(a,b,y-.04,y-.04,.11,h+.08,0x654125);
    signs.quad(P(right,y),P(left,y),P(left,y+h),P(right,y+h),WHITE,art.uv(id));
  }
  function elevation(a,b,y,h,{bays,solid=false,columns=true,lights=false,screen=false}={}){
    const len=gap(a,b),n=bays??Math.max(1,Math.round(len/2.55));
    if(len<.05)return;
    if(screen&&y<1&&h>3){
      // Lake-facing casements have open sightlines between their muntins.
      curtain(a,b,y,.68,wood);
      for(const v of [.68,1.99,2.32,h-.1])beam(a,b,y+v,y+v,.12,.08,wood);
      for(let i=0;i<=n*4;i++)box(...lerp(a,b,i/(n*4)),y+.63,.058,.058,h-.63,wood);
      for(let i=0;i<n*4;i++){
        const f=t=>lerp(a,b,(i+t)/(n*4));
        beam(f(.04),f(.96),y+2.18,y+2.18,.058,.052,dark);
        for(let j=1;j<3;j++)box(...f(j/3),y+2.32,.048,.048,h-2.32,wood);
      }
      curtain(a,b,y+2.35,h-2.35,0x533529);
    }else if(solid)curtain(a,b,y,h,wall,trim);
    else{
      curtain(a,b,y,h*.16,screen?wood:0xd5cbbb);
      windows.quad(P(a,y+.16*h),P(b,y+.16*h),P(b,y+h),P(a,y+h),WHITE,
        [[0,0],[n,0],[n,1],[0,1]]);
      for(const k of [.16,.37,.93])beam(a,b,y+k*h,y+k*h,.14,.088,wood);
    }
    beam(a,b,y+h-.16,y+h-.16,.26,.22,dark);
    beam(a,b,y-.046,y-.046,.22,.15,red);
    for(let i=0;i<n;i++){
      const [x,z]=lerp(a,b,i/n);
      if(columns)box(x,z,y,.17,.17,h,wood);
      if(lights && i%2===0){
        const [u,v]=lerp(a,b,(i+.5)/n);
        lamp(u+(b[1]-a[1])*.46/len,v+(a[0]-b[0])*.46/len,y+h-.16);
      }
    }
  }
  // Curved tile courses converge on a point or ridge. Plan overhang and
  // corner lift fall away separately from the centre-line pitch.
  function canopy(outline,ridge,y,rise,lift,detail=false,shade=0xffffff){
    const ns=detail?8:4,steps=detail?6:3;
    edges(outline,(a,b,i)=>{
      const r=ridge[i],q=ridge[(i+1)%ridge.length],width=gap(a,b),depth=gap(a,r);
      function point(u,t){
        const [x,z]=lerp(lerp(a,b,u),lerp(r,q,u),t);
        const kick=lift*Math.pow(Math.abs(u*2-1),3.3)*Math.pow(1-t,3);
        return [x,y+kick+rise*(t*.46+t*t*.54),z];
      }
      function band(u,t,U,T,w,h,col){
        const [x,Y,z]=point(u,t),[X,H,Z]=point(U,T);
        beam([x,z],[X,Z],Y,H,w,h,col);
      }
      const col=pigment(shade);
      for(let k=0;k<steps;k++){
        const t=k/steps,T=(k+1)/steps;
        band(0,t,0,T,.16,detail?.19:.105,0xa3a09b);
        for(let j=0;j<ns;j++){
          const u=j/ns,U=(j+1)/ns;
          const uv=(s,v)=>[s*width/1.56,v*depth/1.85];
          roof.quad(point(u,t),point(U,t),point(U,T),point(u,T),col,
            [uv(u,t),uv(U,t),uv(U,T),uv(u,T)]);
          if(!k)band(u,0,U,0,.12,-.16,0x4a4946);
        }
      }
      if(gap(r,q)>.08)beam(r,q,y+rise,y+rise,.24,.22,0x979590);
      if(!detail)return;
      const count=Math.ceil(width/.205);
      for(let j=0;j<count;j++){
        const u=(j+.5)/count;
        band(u,0,u,.16,.085,.045,0x8a8985);
        const [x,Y,z]=point(u,0);
        box(x,z,Y-.172,.084,.084,.086,0xc6bdaa);
      }
      for(let j=0;j<3;j++){
        const [x,Y,z]=point(0,.03+.066*j);
        box(x,z,Y+.16,.105,.105,.27-.053*j,0xa5a29b);
      }
    });
  }
  function hip(x,z,w,d,y,rise,lift=.7,detail=false,span=Math.max(0,w-d)){
    const ring=rect(x,z,w,d);
    canopy(ring,rect(x,z,span,0),y,rise,lift,detail);
    if(span>.2)for(const side of [-1,1]){
      const end=x+side*span/2;
      beam([end,z],[end+.39*side,z],y+rise,y+rise+.36,.23,.21,0x979792);
    }
  }
  function finial(x,z,y,r){
    box(x,z,y,r*1.5,r*1.5,.21,0x968779);
    for(let i=0;i<3;i++)
      bulb(x,z,y+.21+i*r*.85,r*(1-i*.24),r*.9,0xe7b14a,trim);
    box(x,z,y+.21+2.52*r,.055,.055,.23,0xf8c763);
  }
  return {joinery,trim,roof,windows,lanterns,signs,walls,floor,furniture,curtain,beam,box,bulb,lamp,sign,
    elevation,canopy,hip,finial};
}
