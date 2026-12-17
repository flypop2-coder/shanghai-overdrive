import { flat,linear } from './city-geometry.js';

// The buildings framing the views along Xingguo Rd and west along Huaihai
// retain their survey outlines and ridge heights. Secondary elevations and
// roof geometry are interpreted from the street views, not measured plans.
const homes=new Map([
  [293434193,{wall:0xc9bda8,floors:7,hip:true,front:[0,1,6]}],
  [293434192,{wall:0xc8c0ac,floors:7,hip:true,front:[0,1,6]}],
  [1117538714,{wall:0xbdbcb4,floors:8,front:[1]}],
  [305081143280163,{wall:0xdad9ce,floors:6,front:[6,8,9],shops:true}],
  [355389181422819,{wall:0xcac7be,floors:5,front:[0,3],shops:true}],
  [1125899907525047,{wall:0xc4c0b2,floors:5,front:[0,2,4]}]
]);
const [stone,trim,frame,shadow,rust,slate,roof,timber,terracotta,unit,marble,brass]=
  [0xab9e88,0xdfd8c6,0x3a4545,0x726f69,0x996756,0x464d51,0x733e30,0x544335,
    0x974d3c,0xaeada3,0x928e80,0xb49766].map(linear);
const shopPaint=[0x465f61,0x344738,0x745649,0x53575e,0x855648].map(linear);
export function neighbour(data,solid,windows){
  const [H,,ring,,,id]=data, lot=homes.get(id);
  if(!lot||!windows?.wall)return false;
  const {floors,hip,front,shops}=lot,wall=linear(lot.wall);
  const eaves=H-(hip?2.65:.49),first=shops?3.98:3.44,level=(eaves-first)/(floors-1);
  const profile={seed:id%65536,casement:true,use:1};
  // The kink on the service elevation follows a courtyard. Span only the
  // masonry below, then hip the front range towards the inset ridge.
  const center=ring.reduce(([x,z],[a,b])=>[x+a/ring.length,z+b/ring.length],[0,0]);
  const ridge=ring.map(([x,z])=>[center[0]+.42*(x-center[0]),center[1]+.42*(z-center[1])]);
  flat(solid,hip?ridge:ring,H,hip?roof:marble);
  for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length,[x,z]=ring[i],dx=ring[j][0]-x,dz=ring[j][1]-z,L=Math.hypot(dx,dz);
    const at=(u,h,d=0)=>[x+(dx*u-dz*d)/L,h,z+(dz*u+dx*d)/L];
    function panel(a,b,y,Y,d,color){
      solid.quad(at(a,y,d),at(b,y,d),at(b,Y,d),at(a,Y,d),color);
    }
    function beam(a,b,y,Y,d,color){
      panel(a,b,y,Y,d,color);
      solid.quad(at(a,Y),at(a,Y,d),at(b,Y,d),at(b,Y),color);
      solid.quad(at(a,y),at(a,y,d),at(b,y,d),at(b,y),shadow);
      for(const x of [a,b])solid.quad(at(x,y),at(x,y,d),at(x,Y,d),at(x,Y),color);
    }
    const detailed=front.includes(i),count=Math.max(1,Math.round(L/(detailed?3.42:3.76))),pitch=L/count;
    panel(0,L,-.3,hip?eaves:H,0,wall);
    panel(0,L,.02,.46,.013,marble);
    beam(0,L,eaves-.14,eaves,.21,trim);
    if(hip){
      const [a,b]=ridge[i],[u,v]=ridge[j];
      solid.quad(at(0,eaves,.16),at(L,eaves,.16),[u,H,v],[a,H,b],i%2?roof:terracotta);
      if(i===0)for(const x of [L*.28,L*.72]){
        panel(x-.81,x+.81,eaves-.09,eaves+1.21,.125,trim);
        panel(x-.54,x+.54,eaves+.12,eaves+.99,.151,timber);
        panel(x-.036,x+.036,eaves+.11,eaves+1.01,.166,stone);
        solid.tri(at(x-.96,eaves+1.2,.14),at(x+.96,eaves+1.2,.14),at(x,eaves+1.65,.14),stone);
        for(const k of [-1,1]){
          const l=x+.92*k;
          solid.quad(at(x,eaves+1.66,.21),at(l,eaves+1.19,.21),at(l,eaves+1.19,-1.25),at(x,eaves+1.66,-1.9),roof);
          solid.tri(at(l,eaves,.11),at(l,eaves+1.2,.11),at(l,eaves+1.2,-1.29),stone);
        }
      }
    }
    if(L<1.32)continue;
    if(detailed){
      beam(0,L,first-.25,first,.27,stone);
      beam(.12,.198,.38,eaves-.12,.14,marble);
    }
    for(let k=0;k<count;k++){
      const s=(k+.5)*pitch,bay=i*12+k;
      for(let floor=0;floor<floors;floor++){
        const h=floor?first+(floor-1)*level:0,shop=!floor&&shops&&detailed;
        const open=detailed && floor>0 && (k+1)%3===1;
        const w=pitch*(shop?.452:open?.405:.263),a=s-w,b=s+w;
        const y=h+(shop?.26:open?.72:.92),Y=h+(floor?level-.46:2.83),d=open?.505:.063;
        const col=shop?[.87,.71,.52]:[.536,.58,.585];
        windows.wall(at(a,y,d),at(b,y,d),at(b,Y,d),at(a,Y,d),col,
          [[.009,.007],[.116,.007],[.116,.103],[.009,.103]],profile,bay,bay+1,floor,floor+.95,shop?4:1);
        if(!detailed)continue;
        for(const e of [a,s,b])panel(e-.032,e+.032,y,Y,d+.02,frame);
        panel(a,b,Y-.43,Y-.382,d+.03,frame);
        if(shop){
          const paint=shopPaint[(k+2*i)%5];
          beam(a-.18,b+.18,2.86,3.59,.263,paint);
          panel(a-.15,b+.15,2.94,2.98,.277,brass);
          panel(a,b,.15,.57,.092,paint);
          for(const t of [a,b])beam(t-.08,t+.08,.12,3.71,.17,marble);
        }else if(open){
          beam(a-.096,b+.096,h+.03,y,.574,hip?rust:stone);
          beam(a-.105,b+.105,y-.082,y+.012,.63,trim);
          beam(a-.093,b+.093,Y,Y+.12,.61,trim);
          for(const e of [a,b])beam(e-.05,e+.05,y,Y,.53,stone);
          if((floor+i)%3!==0)for(let n=0;n<11;n++){
            const t=a+(b-a)*n/10;panel(t-.013,t+.013,y,y+.36,.595,frame);
          }
          panel(a,b,y+.36,y+.396,.595,frame);
        }else{
          beam(a-.083,b+.083,y-.105,y,.155,trim);
          if(floor && (bay+floor)%3!==0){
            beam(s-.42,s+.42,y-.685,y-.185,.36,unit);
            for(let n=0;n<4;n++)panel(s-.35,s+.16,y-.61+n*.1,y-.56+n*.1,.375,shadow);
            panel(s+.226,s+.364,y-.55,y-.51,.381,slate);
          }
        }
      }
    }
  }
  return true;
}

