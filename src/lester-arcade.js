import {pt} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {lester as at} from './lester-site.js';

const cream=0xd8c8af,light=0xeadfc7,shade=0x9b8b79,base=0x9a8570;
const brass=0xae8652,wood=0x493022,iron=0x333437,bulb=0xffdfa8;

// The pointed arch consists of two tangent circular arcs rising from
// vertical springing lines. Make a real reveal through the thickness of
// the wall, including a dressed stone rim at the front.
export function pointed({k,ls},f,span,y,spring,crown,cap,depth,trim=.126,steps=8){
  const rise=crown-spring,r=(rise*rise+span*span)/(2*span);
  const angle=Math.acos((r-span)/r);
  const arc=(v,t,d,b=0)=>pt(f(v*((r+b)*Math.cos(t)-r+span),d),spring+(r+b)*Math.sin(t));
  const stone=ls.stone;
  for(const v of [-1,1]){
    const a=f(span*v,0),b=f(span*v,-depth);
    // The freestanding portico already has solid piers. A second jamb
    // here would share their plane and flicker at walking distance.
    if(depth<.6)k.face(stone,a,b,y,spring-y,shade);
    k.face(stone,f(span*v,.016),f((span+trim)*v,.016),y,spring-y,base);
    for(let j=0;j<steps;j++){
      const l=angle*j/steps,h=angle*(j+1)/steps;
      const from=arc(v,l,0),to=arc(v,h,0);
      const head=p=>[p[0],cap,p[2]];
      stone.quad(from,to,head(to),head(from),linear(cream));
      const p=arc(v,h,-depth),q=arc(v,l,-depth);
      stone.quad(q,p,head(p),head(q),linear(cream));
      stone.quad(from,to,p,q,linear(j%3===0?0xb09b82:shade));
      stone.quad(arc(v,l,.026),arc(v,h,.026),arc(v,h,.026,trim),arc(v,l,.026,trim),linear(j%2?light:cream));
    }
  }
}

function door({k,ls},x,entry){
  const f=(u,d=0)=>at(x+u,8.957+d);
  const pane=(a,b,h,H,tone)=>k.face(k.solid,f(a,.091),f(b,.091),h,H-h,tone);
  const glass=(a,b,h,H)=>ls.window(f(a,.126),f(b,.126),h,H-h,Math.max(1,Math.round(Math.abs(a-b)/.336)),6);
  k.beam(f(-1.49,.044),f(1.49,.044),.24,.08,4.064,0xcaba9d);
  pane(-1.341,1.341,2.833,4.551,iron);
  glass(-1.314,1.314,2.881,4.512);
  if(entry){
    pane(-.933,.933,.24,2.718,wood);
    for(const v of [-1,1]){
      pane(v*1.046,v*1.37,.6,2.71,wood);
      glass(v*1.091,v*1.321,.661,2.656);
      glass(v*.106,v*.81,.67,2.541);
      k.beam(f(v*.09,.189),f(v*.09,.242),1.04,.041,.78,brass);
      for(const t of [.364,.514])k.beam(f(v*.174,.104),f(v*.754,.104),t,.056,.034,brass);
      const motif=(u,y)=>[f(v*(.453+u),.161),y];
      const points=[motif(0,2.26),motif(.253,1.81),motif(0,1.49),motif(-.253,1.81),motif(0,2.26)];
      for(let i=1;i<points.length;i++){
        const [a,h]=points[i-1],[b,H]=points[i];
        k.tube(a,b,h,H,.018,brass,k.solid,4);
      }
    }
  }else{
    pane(-1.284,1.284,.88,2.724,iron);
    glass(-1.239,1.239,.939,2.665);
    k.beam(f(-1.373,.145),f(1.373,.145),.835,.29,.121,base);
  }
}

const width=27.44,spacing=width/7;
export const porticoFloor=.301;
export function lesterPorch(ctx){
  const {k,ls,walls}=ctx;
  const y=porticoFloor,d=14.23,back=13.42,cap=4.728;
  k.floor(at.rect(-13.78,8.93,13.78,14.39),y,0xd0c7b7);
  k.floor(at.rect(-13.78,14.37,13.78,14.68),.218,0xc2b9ad);
  for(const [v,h]of [[14.39,y],[14.68,.219]]){
    k.face(ls.stone,at(-13.78,v),at(13.78,v),h-.113,.113,base);
    k.beam(at(-13.78,v-.042),at(13.78,v-.042),h,.052,.006,0x9b8974);
  }
  const column=(a,b)=>{
    const ring=at.rect(a,back,b,d);
    k.block(ring,y-.041,cap-y+.052,cream,ls.stone);
    k.block(at.rect(a-.031,back-.019,b+.031,d+.018),y-.052,.814,base,ls.stone);
    for(let h=.256;h<1.2;h+=.277)k.beam(at(a-.03,d+.025),at(b+.03,d+.025),y+h,.02,.014,shade);
    walls.push({ring,base:.116,height:cap});
  };
  for(let j=-3;j<=3;j++){
    const x=j*spacing;
    const f=(u,v)=>at(x+u,d+v);
    const r=1.494;
    pointed(ctx,f,r,y,1.997,4.199,cap,d-back);
    column(x+r,j===3?13.78:x+spacing-r);
    if(j===-3)column(-13.78,x-r);
    door(ctx,x,j===0||Math.abs(j)===1);
    const p=at(x,11.574);
    k.tube(p,p,3.943,4.68,.012,iron);
    k.tube(p,p,3.63,3.973,.114,bulb,k.lights,8);
    k.tube(p,p,3.965,4.013,.144,brass);
    k.tube(p,p,3.607,3.647,.084,wood);
    for(const u of [-1.64,1.64])k.beam(at(x+u,8.95),at(x+u,13.39),4.605,.096,.096,cream);
    k.beam(at(x-.688,9.28),at(x+.688,9.28),4.612,.123,.114,light);
    k.face(k.lights,at(x-.64,9.313),at(x+.64,9.313),4.611,.044,bulb);
    k.beam(at(x-1.67,10),at(x+1.67,10),y+.005,.021,.009,0x9d917c);
    k.beam(at(x-1.67,9.02),at(x-1.67,13.26),y+.004,.022,.009,0x978975);
  }
  for(const v of [-1,1]){
    const x=v*13.78,mid=11.19;
    const f=(u,b)=>at(x+v*b,mid+u);
    pointed(ctx,f,1.61,y,2.02,4.17,cap,.82);
    const rear=at.rect(Math.min(x,x-v*.82),8.94,Math.max(x,x-v*.82),9.58);
    k.block(rear,y-.02,cap-y+.021,cream,ls.stone);
    const front=at.rect(Math.min(x,x-v*.82),12.8,Math.max(x,x-v*.82),back);
    k.block(front,y-.02,cap-y+.021,cream,ls.stone);
    for(const ring of [rear,front])walls.push({ring,base:.15,height:cap});
  }
  const roof=at.rect(-14.27,8.91,14.27,d+.53);
  k.floor(roof,cap-.009,0xdacdb6,ls.stone);
  k.block(roof,cap,.41,light,ls.stone);
  for(const [a,h,tone]of [[4.784,.06,shade],[5.092,.086,cream],[5.177,.037,base]])
    k.beam(at(-14.27,d+.554),at(14.27,d+.554),a,.139,h,tone);
  k.face(k.lights,at(-14.23,d+.601),at(14.23,d+.601),5.181,.024,bulb);
  for(let j=-4;j<=4;j++){
    const x=3.41*j;
    k.beam(at(x-.223,d+.09),at(x+.223,d+.09),5.133,.461,.852,light);
    if(j===4)continue;
    k.beam(at(x+.2,d+.09),at(x+3.21,d+.09),5.188,.221,.688,cream);
    k.beam(at(x+.1,d+.09),at(x+3.31,d+.09),5.841,.323,.074,light);
    for(let i=0;i<9;i++)k.beam(at(x+.47+i*.316,d+.229),at(x+.53+i*.316,d+.229),
      5.29,.044,.416,shade);
  }
  k.floor(at.rect(-13.72,8.94,13.72,d-.13),5.152,0x958f81,k.solid);
}
