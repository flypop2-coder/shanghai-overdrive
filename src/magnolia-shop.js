import {liftHall as f,mallLevel as y} from './magnolia-site.js';
import {pt,circle,edges,mix,len,frame} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {stationPlan as plan} from './magnolia-station.js';

const stone=0xb5b8bb,ink=0x223744,brass=0xc7a371,white=0xe0e7eb;
function displayColumn({k,wall,lamp,paint},x,d,r){
  const center=f(x,d);
  const rim=circle(center,r,24),cap=circle(center,r*1.43,24);
  edges(rim,(p,q,i)=>{
    const shade=[0x8e9294,0xb5b5b3,0xd4d1ca,0x808285,0x535559,0xced7d7,0xe1e3ea,0x79838c][i%8];
    k.face(paint,p,q,y,3.04,shade);wall(p,q,y,3.08);
    paint.quad(pt(p,y+3.04),pt(q,y+3.04),pt(cap[(i+1)%24],y+3.78),pt(cap[i],y+3.78),linear(shade));
    k.face(lamp,p,q,y+.09,.016,0xffe1ad);
  });
}

function goods(ctx,x,d,sgn){
  const {k,paint,wall,lamp}=ctx;
  const slab=f.rect(x-2.36,d-.69,x+2.36,d+.69);
  k.block(slab,y,.92,stone,paint);
  edges(slab,(a,b)=>wall(a,b,y,.98));
  k.block(f.rect(x-2.42,d-.74,x+2.42,d+.74),y+.921,.095,0xe2ddd4,paint);
  for(let i=0;i<4;i++){
    const w=x-1.85+i*1.26;
    if(sgn>0){
      const p=f(w,d+.27);
      k.tube(p,p,y+1.02,y+1.21,.08,white,paint,9);
      k.tube(p,p,y+1.21,y+1.225,.086,brass,paint,9);
      k.tube(p,p,y+1.224,y+1.227,.069,0x593828,paint,9);
      k.block(f.rect(w-.17,d-.37,w+.25,d-.18),y+1.022,.21,0x97866f,paint);
    }else{
      k.block(f.rect(w-.18,d-.17,w+.18,d+.17),y+1.019,.376,[0x14678a,0x564865,0x247878,0x1e3c61][i],paint);
      k.sign(f(w-.156,d+.182),f(w+.156,d+.182),y+1.174,.064,0);
      for(const a of [-.11,.11]){
        const p=f(w+a,d);
        k.tube(p,p,y+1.36,y+1.51,.013,ink,paint,4);
      }
      k.beam(f(w-.116,d),f(w+.116,d),y+1.504,.017,.019,ink);
    }
  }
  k.face(lamp,f(x-2.34,d+.695),f(x+2.34,d+.695),y+.77,.014,0xffebc5);
  k.sign(f(x-1.56,d+.7),f(x+1.56,d+.7),y+.31,.337,sgn>0?23:22,ink);
}

function shopping(ctx){
  const {k,wall,lamp,guard,paint}=ctx;
  for(const sign of [-1,1]){
    const x=sign*11.43;
    const p=(u,v)=>f(x+u,v);
    k.floor(f.rect(x-3.36,-1.54,x+3.36,11.98),y+3.29,stone,paint);
    for(let i=0;i<5;i++){
      const h=y+.57+.39*i;
      k.block(f.rect(x-2.82,-1.74,x+2.82,-1.17),h,.065,brass,paint);
      k.face(lamp,p(-2.82,-1.153),p(2.82,-1.153),h+.035,.022,0xffe5b4);
      for(let j=0;j<13;j++){
        const u=(j-6)*.414,v=[ink,white,brass,0x38748a][(j+i*2)%4];
        k.block(f.rect(u+x-.117,-1.51,u+x+.117,-1.21),h+.069,.204+(i+j)%3*.041,v,paint);
      }
    }
    k.face(paint,p(-3,-1.09),p(3,-1.09),y+2.59,.568,ink);
    k.sign(p(-1.97,-1.078),p(1.97,-1.078),y+2.728,.306,sign>0?23:22);
    k.face(paint,p(-3,11.94),p(3,11.94),y+2.54,.852,stone);
    k.sign(p(-2.1,11.96),p(2.1,11.96),y+2.779,.364,sign>0?23:22,ink);
    goods(ctx,x,5.93,sign);
    for(const hand of [-1,1]){
      const u=hand*3.12;
      k.face(guard,p(u,11.98),p(.49*u,11.98),y,2.73,0x98d8e4);
      wall(p(u,11.98),p(.49*u,11.98),y,2.73);
      k.beam(p(u,11.98),p(.49*u,11.98),y+.09,.062,.046,0x6b777d);
      k.beam(p(.49*u,11.92),p(.49*u,12),y,.052,2.62,ink);
      k.tube(p(u*.74,0),p(u*.74,11.8),y+3.19,y+3.19,.042,0xffefd6,lamp);
    }
    for(let i=-1;i<=1;i++){
      const lampAt=p(1.37*i,5.99);
      k.tube(lampAt,lampAt,y+2.36,y+3.29,.018,steelColour,paint,6);
      k.tube(lampAt,lampAt,y+2.18,y+2.4,.177,brass,paint,12);
      k.floor(circle(lampAt,.168,12),y+2.171,0xfff0d4,lamp);
    }
  }
}
const steelColour=0x55545a;
function lobby(ctx){
  const {k,wall,paint,lamp}=ctx;
  k.floor(f.rect(-15.98,12,15.98,28.5),y+3.78,0xdadbd8,paint);
  for(const x of [-13.65,1.96,13.62])displayColumn(ctx,x,14.69,.53);
  for(const x of [-11,0,11]){
    const p=f(x,21.25);
    for(const [r,h,col]of [[4.52,3.702,0x817e7e],[4.37,3.707,0xffefd5],[4.288,3.699,0xdee0de]])
      k.floor(circle(p,r,52),y+h,col,r===4.37?lamp:paint);
  }
  // Welcome desk, changing-colour return and the two retail entrances.
  const counter=f.rect(-1.93,13.18,1.93,14.17);
  k.block(counter,y,.964,0xbcbec3,paint);edges(counter,(a,b)=>wall(a,b,y,1.01));
  k.beam(f(-2,13.68),f(2,13.68),y+.97,1.11,.058,white);
  k.face(lamp,f(-1.92,14.18),f(1.92,14.18),y+.169,.022,0xfff4db);
  for(let j=0;j<18;j++){
    const c=linear(0x138398),d=linear(0xeff4f4),a=j/18;
    const value=d.map((v,i)=>v*a*a+c[i]*(1-a*a));
    const low=y+j*.146;
    paint.quad(pt(f(-2.81,12.054),low),pt(f(2.81,12.054),low),
      pt(f(2.81,12.054),low+.147),pt(f(-2.81,12.054),low+.147),value);
  }
  k.sign(f(-1.51,12.071),f(1.51,12.071),y+1.982,.41,0,0x172c3e);
  k.sign(f(-1.18,12.071),f(1.18,12.071),y+1.591,.232,1,0x172c3e);
  for(const x of [-1.48,.9]){
    k.block(f.rect(x,13.36,x+.57,13.54),y+1.026,.298,ink,paint);
    k.face(paint,f(x+.04,13.548),f(x+.54,13.548),y+1.063,.213,0x248a9c);
  }
  k.face(paint,f(-8.42,12.13),f(8.42,12.13),y+2.63,1.22,0xb5bdc2);
  k.sign(f(-7.04,12.15),f(-3.24,12.15),y+2.89,.479,1,ink);
  k.sign(f(4.03,12.15),f(6.68,12.15),y+2.91,.398,9,ink);
  for(let s=-13;s<=13;s+=2.6){
    const p=f(s,27.85);
    k.tube(p,p,y+3.67,y+3.75,.087,0xfcf2de,lamp,10);
  }
  for(const x of [-11.3,10.9]){
    const p=f(x,26.7);
    k.block(circle(p,1.07,24),y,.52,0x697573,paint);
    k.tuft(p,y+.48,1.01,.57,0x4c7553,9);
    edges(circle(p,.94,16),(a,b)=>wall(a,b,y,.92));
    k.bench(f(x-1.58,25.44),f(x+1.58,25.44),y);
  }
}

function promenade({k,paint,guard,lamp,wall}){
  // Recessed display bays, window frames, continuous coves and shop
  // shutters follow each bend in the LG1 walk. Tenancies can change.
  for(const [street,line]of plan.retail.entries()){
    for(let i=1;i<line.length;i++){
      const f=frame(line[i-1],line[i]),L=f.lengthM;
      if(L<15)continue;
      const n=Math.floor((L-10)/5.8);
      for(let j=0;j<n;j++){
        for(const sign of [-1,1]){
          const a=5.4+5.8*j,b=a+5.5;
          const d=sign*3.92,p=(s,v=0)=>f(s,d-v*sign);
          const t=(i+j+street+(sign>0?2:0))%5;
          const face=(s,S,h,H,v,c,batch=paint)=>k.face(batch,p(s,v),p(S,v),y+h,H,c);
          face(a,b,.005,3.68,.02,[0x9e977f,0x767c83,0x75716a,0xbeb59f,0x565459][t]);
          face(a+.11,b-.11,.17,2.52,.057,[0x796f5a,0x354553,0x514139,0x776956,0x293643][t]);
          for(const h of [.34,.98,1.61,2.29]){
            face(a+.22,b-.16,h,.056,.079,0xe2d0b8);
            for(let u=a+.27;u<b-.45;u+=.69)
              face(u,u+.41,h+.062,.22+.17*Math.sin(u*5)**2,.08,((u*2)|0)%3?0x948c7a:0xdeceac);
          }
          face(a,b,2.801,.061,.124,0xffedc4,lamp);
          face(a+.11,b-.11,.14,2.535,.19,0x74b9c7,guard);
          for(const s of [a+.12,a+1.53,b-1.53,b-.12])
            k.beam(p(s,.02),p(s,.22),y,.067,2.74,0x454749);
          if(t===3)k.sign(p(sign<0?a+.18:b-.18,.26),p(sign<0?b-.18:a+.18,.26),y+.25,2.41,24+street);
        }
      }
      for(let s=2.6;s<L-3;s+=2.8)for(const u of [-2.74,2.74]){
        const p=f(s,u);k.tube(p,p,y+3.63,y+4.143,.079,ink,paint,6);
        k.floor(circle(p,.098,8),y+3.624,0xfffbdf,lamp);
      }
    }
  }
}
export function magnoliaShop(ctx){
  shopping(ctx);lobby(ctx);promenade(ctx);
}
