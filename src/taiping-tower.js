import {linear} from './city-geometry.js';
import {frame,pt,edges} from './pujiang-detail.js';
import {taiping,taipingTop} from './x3-site.js';
import {steel,slate,silver,ink,white,loop} from './plaza-details.js';
import {lobby,glassWall,serviceRoof,centered,insideScale} from './x3-facades.js';

// Nikken Sekkei's Shanghai tower uses alternating horizontal and vertical
// inclinations on a rectangular frame. Tilt individual units on the four
// surveyed planes. The depth of the joint is inferred from photographs.
const podium=18.38,lip=184.6,body=177.74,shaft=0x415869;
function facets({k,r},f,i,u){
  // 38 storeys, including three at the base, one louvred band and four above.
  const w=f.lengthM,n=Math.round(w/1.57),pitch=w/n,rows=30,h=(body-podium)/rows;
  const tint=linear(i%2?0x537d8d:0x517b91);
  // Continuous dark backing remains visible in the small reveals.
  k.face(k.solid,f(0,-.155),f(w,-.155),podium,body-podium,0x233e49);
  for(let floor=0;floor<rows;floor++){
    const y=podium+floor*h,Y=y+h;
    const row=(floor%2===0?1:-1);
    for(let j=0;j<n;j++){
      const a=pitch*j,b=a+pitch,x=u+j,v=floor+3;
      const side=j%2===0?1:-1;
      const tilt=.076*side,tip=.082*row;
      const z=.145;
      const A=pt(f(a,z+tilt+tip),y),B=pt(f(b,z-tilt+tip),y);
      const C=pt(f(b,z-tilt-tip),Y),D=pt(f(a,z+tilt-tip),Y);
      r.office.quad(A,B,C,D,tint,[[x,v],[x+1,v],[x+1,v+1],[x,v+1]]);
    }
    // Two mechanical levels break the uninterrupted office glazing.
    if(floor===10||floor===21)for(let j=0;j<5;j++)
      k.beam(f(.15,.33),f(w-.15,.33),y+j*.253,.14,.109,ink);
    if(floor%2===0)k.beam(f(0,.28),f(w,.28),y-.036,.091,.067,0x75868d);
  }
  for(const s of [0,w])k.beam(f(s,-.22),f(s,.375),podium,.402,body-podium,steel);
  glassWall(r,f,0,w,body,lip,n,1,0x3e5967,u,33);
  for(let j=0;j<16;j++)
    k.beam(f(0,.22),f(w,.22),body+j*.38,.261,.141,0x526978);
  return n;
}
function crown(ctx){
  const {k,r}=ctx,cornice=insideScale(taiping,1.011);
  const high=taipingTop-.56;
  k.floor(cornice,lip,0x5b717c,k.solid);
  const deck=insideScale(taiping,.914);
  serviceRoof(k,deck,196.74,4.02,9);
  edges(cornice,(a,b,i)=>{
    const f=frame(b,a),L=f.lengthM,n=Math.round(L/1.55);
    glassWall(r,f,0,L,lip,high,n,4,0x537685,256,34);
    for(let j=0;j<=4;j++){
      const h=lip+(high-lip)*j/4;
      k.beam(a,b,h-.067,.34,.257,0x788b96);
      if(j%2===0)k.face(k.lights,f(0,.19),f(L,.19),h-.142,.063,0xb8dfee);
    }
    for(let j=0;j<n;j++){
      const s=L*j/n;
      k.beam(f(s,.065),f(s,.254),lip,.105,high-lip,shaft);
    }
    k.beam(a,b,high+.164,.47,.395,silver);
    if(i===0||i===3){
      // The corporate name turns the corner at Middle Yincheng.
      const at=s=>f(L*.51+s,.414);
      k.sign(at(-10.41),at(10.41),196.1,4.35,3,0xf8f7ec);
      k.sign(at(-10.41),at(10.41),194.13,1.61,4,0xcfe8ff);
    }
    for(let j=0;j<5;j++){
      const x=(j+.51)*L/5;
      k.beam(f(x,-.32),f(x,-3.37),196.74,.203,8.25,slate);
    }
  });
  k.floor(cornice,high+.3,0x8b9a9e,k.solid,[deck]);
  loop(k,deck,high+.21,.31,.35,0x737f82);
}

export function taipingTower(ctx){
  const {k,r,walls}=ctx;
  let u=256;
  edges(taiping,(a,b,i)=>{
    const f=frame(b,a),L=f.lengthM,N=Math.round(L/1.59);
    // Three-storey plinth. The public entrance is under the stone fascia.
    glassWall(r,f,0,L,.055,5.25,N,1,0x6c9296,u,0,-.073);
    glassWall(r,f,0,L,5.25,podium,N,2,0x628797,u,1);
    for(let j=0;j<=N;j++){
      const s=j*L/N;
      k.beam(f(s,-.11),f(s,.104),.08,.087,podium-.08,0x616f77);
      if(j%5===0){
        k.beam(f(s-.51,.15),f(s+.51,.15),.055,.513,4.96,0x64676a);
        for(let l=0;l<4;l++)k.beam(f(s-.51,.42),f(s+.51,.42),.097+l*1.23,.04,.043,ink);
      }
    }
    k.beam(a,b,4.91,.76,1.04,0x555e66);
    k.beam(a,b,5.92,.8,.124,0x879198);
    k.beam(a,b,12.22,.255,.201,slate);
    k.beam(a,b,podium-.54,.79,.53,0x57636d);
    k.face(k.lights,f(.2,.431),f(L-.2,.431),4.82,.078,0xffe4b7);
    u+=facets(ctx,f,i,u);
  });
  crown(ctx);
  const side=centered(taiping[1],taiping[0],23.92);
  // Dark flat metal soffit with tightly spaced joints over the east loop.
  const f=(s,d=0)=>side(s,d+.57);
  lobby(ctx,f,15.35,4.79,.157,0x6e787c);
  for(let i=0;i<21;i++){
    const x=-11.55+i*1.1;
    k.beam(f(x,0),f(x,4.65),4.87,1.079,.821,0x656c72);
    for(const d of [.84,3.82])if(i%2===0){
      const p=f(x,d);
      k.tube(p,p,4.798,4.87,.127,0xffefc5,k.lights,8);
    }
  }
  k.beam(f(-12.1,4.73),f(11.02,4.73),4.84,.17,1.084,0x555962);
  k.sign(f(-5.78,4.85),f(5.78,4.85),5.03,.71,5,white);
  const south=centered(taiping[2],taiping[1]);
  for(let i=0;i<=5;i++){
    const p=south((i-2.5)*7.15,.741);
    k.box(p,.099,1.31,1.31,5.75,0x6b7279);
    k.box(p,5.74,1.37,1.37,.17,steel);
  }
  k.beam(south(-22.3,.97),south(22.3,.97),5.15,2.42,.93,0x4d585e);
  k.sign(south(-6.32,2.19),south(6.32,2.19),5.29,.69,5,white);
  for(const side of [-1,1])for(let j=0;j<6;j++){
    const q=side*(5.12+j*2.69);
    const a=south(q,1.8),b=south(q,6.37);
    k.ribbon([a,b],.086,.167,0xc7c8bc,k.solid);
    if(j!==0)k.beam(south(q+.58*side,2.24),south(q+2.13*side,2.24),.15,.134,.145,ink);
  }
  walls.push({ring:taiping,height:taipingTop,base:0});
}
