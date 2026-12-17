import {linear} from './city-geometry.js';
import {frame,mix,edges,pt,circle,len} from './pujiang-detail.js';
import {joinedEdges} from './street-plan.js';
import {boulevard as p,dbs as d,fox as f,hotel as h,hotelDrive,stationApproach,pavement,rampFoot,ringTrees} from './ring-north-site.js';

const grey=0x91928d,metal=0x424d55,ivory=0xe7e3da,green=0x587341,rim=0xb5c1c2,sill=0x8797a0;
function plate(k,a,b,id){
  const f=frame(a,b),l=f.lengthM;
  const post=f(l/2),tint=id===10||id===14?0x07695b:0x074ca0;
  k.tube(post,post,.12,2.64,.077,metal);
  k.beam(a,b,2.62,.115,.69,ivory);
  for(const s of [-1,1]){
    const q=(u,z)=>f(l/2+u*s,s*z);
    k.face(k.lights,q(-l/2+.025,.062),q(l/2-.025,.062),2.65,.63,tint);
    k.sign(q(-.79,.073),q(.79,.073),2.865,.392,id);
    k.sign(q(-.79,.073),q(.79,.073),2.674,.183,id+1);
  }
}
function margins(k){
  // The perimeter is OSM 165367179. Form actual gaps in the kerb and
  // tactile strip on both sides of each of the two through drives.
  const borders=joinedEdges(pavement,4.6);
  const cuts=new Set([4,6,20,22]);
  for(let i=1;i<pavement.length;i++){
    const a=borders[i-1],b=borders[i],l=len(a.p,b.p);
    const u=cuts.has(i-1)?3.42/l:0,v=cuts.has(i)?1-3.42/l:1;
    const steps=[u,...(u?[u+1.52/l]:[]),...(v<1?[v-1.52/l]:[]),v];
    const point=(t,m)=>mix(mix(a.left,a.right,m),mix(b.left,b.right,m),t);
    for(let j=1;j<steps.length;j++){
      const s=steps[j-1],t=steps[j],Y=s===u&&u>0?.081:.196,H=t===v&&v<1?.081:.196;
      const band=(m,n,dy,col)=>{
        k.deck.quad(pt(point(s,m),Y+dy),pt(point(t,m),H+dy),pt(point(t,n),H+dy),pt(point(s,n),Y+dy),
          linear(col),[[s*l/5,0],[t*l/5,0],[t*l/5,m-n],[s*l/5,m-n]]);
      };
      band(0,1,0,0xb7b8ae);band(0,.056,.006,grey);band(.56,.633,.009,0xe5c987);
      for(const m of [0,1]){
        const A=point(s,m),B=point(t,m);
        k.solid.quad(pt(A,-.11),pt(B,-.11),pt(B,H),pt(A,Y),linear(grey));
      }
    }
    for(let m=u*l+3;m<v*l-1.28;m+=12.8)k.beam(point(m/l,.082),point((m+.76)/l,.082),.199,.161,.02,metal);
  }
  // North landing of the uncontrolled crossing on Binjiang Avenue.
  // Join to the foot of the bank stair, clear of the traffic lane.
  k.ribbon(stationApproach.slice(2),2.19,.152,0xbcb7ae);
  // Change in alignment at the crossing to the south side of the ring.
  k.floor(p.path([[221.3,-7.54],[227.7,-8.13],[226.84,-4.72],[221,-4.62]]),.124,0xb2aea5);
  plate(k,p(216,-8.3),p(218.44,-8.3),8);
  plate(k,p(249.36,-29.4),p(250.31,-31.65),10);
  plate(k,p(246,-136.23),p(248.34,-135.4),12);
  plate(k,p(8.74,-21.5),p(8.71,-24),14);
  plate(k,p(23,-7.88),p(25.44,-7.88),8);
  // The footway forms an arc between Baibu and Binjiang. Keep the poles
  // off both the footway centre and the ramp to the riverside station.
  for(const [a,b] of [[231,-13.1],[255,-54],[258,-89],[253,-128],[205,-151],[130,-167],[65,-167],[6.8,-87]]){
    k.tube(p(a,b),p(a,b),.09,4.63,.074,metal);
    k.tube(p(a,b),p(a,b),4.41,4.76,.28,0xc0bdb2);
    k.tube(p(a,b),p(a,b),4.39,4.51,.31,0xffdfa3,k.lights);
  }
}

function bus(k,r){
  // The OSM stop_position is in the running lane, the platform is
  // on the other side of the kerb. Centre the flag at the latter.
  k.floor(p.rect(98,16.21,118.5,20.76),.178,0xb2b3ad);
  for(const u of [99,103.35,107.7,110.01]){
    k.tube(p(u,19.5),p(u,19.5),.14,3.25,.09,metal);
  }
  for(const a of [99,103.35]){
    r.screen(p(a,19.53),p(a+4.34,19.53),.46,2.28,3,true);
    k.bench(p(a+3.67,18.89),p(a+.43,18.89),.18);
    k.beam(p(a,16.78),p(a,19.72),2.99,.12,.16,grey);
  }
  k.beam(p(98.48,18.28),p(108.27,18.28),3.12,3.16,.156,metal);
  k.beam(p(98.51,16.65),p(108.25,16.65),2.71,.17,.54,0x1a6163);
  k.sign(p(105.4,16.54),p(101.2,16.54),2.756,.46,16);
  k.beam(p(109.94,16.43),p(110.08,16.43),.16,.16,2.86,metal);
  k.beam(p(109.26,16.43),p(110.76,16.43),1.13,.12,1.64,ivory);
  for(let j=0;j<6;j++)k.beam(p(109.35,16.36),p(110.63,16.36),1.36+.11*j,.021,.04,grey);
  k.beam(p(109.26,16.36),p(110.76,16.36),2.31,.12,.47,0x175e6e);
  k.sign(p(110.7,16.28),p(109.32,16.28),2.39,.28,16);
  k.sign(p(110.67,16.28),p(109.35,16.28),2.03,.22,21,0x1b3859);
  for(let u=95;u<121;u+=1.9)k.floor(p.rect(u,15.11,u+1.13,15.31),.105,0xf1bb43,k.solid);
}

// Find each carriageway's own bearing. The central gap is too narrow for
// a planted median and changes width along the block.
function stripes(k){
  const lanes=[
    [[0,0],[17,1.3],[79.2,1.2],[89.3,1],[159.9,.4],[184.4,.7],[223.5,.3],[253.9,0]],
    [[-.3,11.4],[17.1,10.9],[56.1,10.8],[69.7,10.7],[110.2,10.8],[223.1,10.3],[240,10.3]]];
  function mark(a,b,w,c){k.ribbon([a,b],w,.109,c,k.solid)}
  const offset=(axis,u)=>{
    const i=axis.findIndex(([x])=>x>=u),[a,y]=axis[i-1],[b,z]=axis[i];
    return y+(z-y)*(u-a)/(b-a);
  };
  const mid=u=>(offset(lanes[0],u)+offset(lanes[1],u))/2;
  for(const [j,axis] of lanes.entries()){
    const sign=j?1:-1,delta=j?3.3:3.2;
    const V=u=>offset(axis,u);
    const breaks=[16,17,56,69.7,79.2,89.3,110.2,159.9,184.4,217];
    for(let i=1;i<breaks.length;i++){
      const u=breaks[i-1],v=breaks[i],y=sign*.19;
      mark(p(u,mid(u)+y),p(v,mid(v)+y),.148,0xe1b550);
    }
    // Straight-ahead arrows on the through lanes. Leave turn pockets at
    // Dongyuan and Baibu to the junction renderer.
    for(const u of (j?[61,185]:[39,175]))for(const m of [0,1]){
      const x=u+sign*5.6,at=(t,b=0)=>p(u+sign*t,V(u)+(V(x)-V(u))*t/5.6+sign*m*delta+b);
      mark(at(0),at(4.23),.25,0xdeded8);
      k.floor([at(3.18,-.51),at(5.6),at(3.18,.51)],.111,0xdeded8,k.solid);
    }
  }
}

function lobbyForecourts(k,r){
  const pool=(q,x,y,R)=>{
    const a=q(x,y);
    k.block(circle(a,R),.135,.29,0x655e5d);
    k.floor(circle(a,R-.27),.445,0x308fae,r.mirror);
    k.tube(a,a,.44,.57,R*.31,0x97cfde,k.solid,18);
    for(let j=0;j<8;j++){
      const q=circle(a,R*.52,8)[j];
      k.tube(q,mix(a,q,.66),.46,.81,.065,0xb1e1ec,r.panes);
    }
  };
  const bed=(ring,col=green)=>{
    k.block(ring,.129,.28,0x86847d,k.stone);
    edges(ring,(a,b)=>k.face(k.walls,a,b,.11,.52,ivory));
    k.floor(ring,.422,col,k.foliage);
    edges(ring,(a,b)=>k.beam(a,b,.402,.19,.081,0xb7b7a8));
  };
  const address=(q,u,v,id,width)=>{
    k.beam(q(u-width,v),q(u+width,v),.15,.72,1.49,0x736c67);
    k.beam(q(u-width,v),q(u+width,v),1.64,.79,.12,0xb2a698);
    k.sign(q(u-.86,v+.38),q(u+.86,v+.38),.64,.72,id);
    for(const x of [-1,1])k.tuft(q(u+x*(width+.63),v),.13,.74,.9,0x4a6331);
  };
  // Three plots, with the two north-south service roads left open.
  for(const poly of [
    [[11,-11],[84,-11],[80,-164],[11,-164]],
    [[93,-11],[156,-11],[167,-159],[91,-162]]
  ])k.floor(p.path(poly),.141,0xbab8af);
  for(const q of [f,d]){
    const [u,v]=q===f?[22,66]:[24.5,51];
    k.floor(q.rect(u-5.59,v,u+5.59,113),.157,0xe0dccc);
    for(let z=v+1;z<112;z+=3.2)k.beam(q(u-5.59,z),q(u+5.59,z),.158,.068,.009,grey);
    for(const x of [u-5.59,u+5.59])k.beam(q(x,v),q(x,112.9),.156,.235,.022,0x79766f);
  }
  // Triangles in the south court continue the diagonal pattern of the glass.
  for(const side of [-1,1]){
    const q=(u,v)=>f(22+side*u,v);
    for(const tri of [
      [[9,73],[26,77],[26,93]],[[7,77],[7,103],[22.8,95]],[[10,106],[26,98],[26,110]],
    ])bed(tri.map(([u,v])=>q(side>0?u*.68+2.4:u,v)));
    for(let i=0;i<3;i++){
      const a=q(6.3,77+i*11),b=q(16,84+i*11);
      k.beam(a,b,.158,.24,.027,0x797b7a);
    }
  }
  address(f,10.16,109.5,17,1.78);
  for(let i=0;i<9;i++){
    const u=14+i*2.03;
    k.tube(f(u,109.6),f(u,109.6),.15,.87,.105,metal);
    k.tube(f(u,109.6),f(u,109.6),.73,.808,.114,ivory,k.lights);
  }
  // Slender cover at the eastern edge of the entrance plaza, w965004744.
  k.block(rampFoot,.11,.58,0x707773);
  edges(rampFoot,(a,b)=>{
    const n=Math.ceil(len(a,b)/3);
    for(let i=0;i<n;i++){
      const q=mix(a,b,i/n);
      k.tube(q,q,.57,3.58,.09,metal);
    }
    k.face(r.panes,a,b,.63,2.96,0x485769);
    k.beam(a,b,3.43,.19,.31,metal);
  });
  k.floor(rampFoot,3.66,0x425262,r.mirror);
  for(let i=0;i<9;i++)k.beam(f(41.57,83+i*2.89),f(47.96,83+i*2.89),3.675,.13,.075,sill);
  k.sign(f(44.24,107),f(45.63,107),2,.95,20);
  for(const [u,v,x,z] of [[1,64,16,77],[2,81,15,104],[34,62,50,79],[37,85,51,104]]){
    bed(d.rect(u,v,x,z),0x62844e);
    for(let j=u+.85;j<x-.3;j+=1.48)k.tuft(d(j,z-.95),.42,.9,.61,0x4a672f);
  }
  k.bench(d(7,78.6),d(10,78.6),.141);
  k.bench(d(41,81.3),d(44,81.3),.141);
  address(d,38.4,108.8,18,2.61);
  k.beam(d(39.19,109.19),d(41.01,109.19),.46,.04,.89,0xbe1428);
  k.sign(d(39.39,109.23),d(40.82,109.23),.63,.51,5);
  for(let i=0;i<3;i++){
    const q=d(5.9+2.32*i,85);
    k.tube(q,q,.38,10.35,.068,rim);
    k.face(r.panes,q,d(7.72+2.32*i,85.5),8.7,1.39,i===1?0xaf292d:0x436e99);
  }
  k.floor(h.path([[-15,74],[47,74],[47,92],[31,100.6],[-15,101.72]]),.153,0x847e78);
  k.floor(h.rect(-11,81,42,91.14),.167,0xb5a898);
  const loop=joinedEdges(hotelDrive,6.36);
  k.floor([...loop.map(e=>e.right),p(165,-26)],.14,0xb3aca3);
  k.floor([...loop.map(e=>e.left),...p.path([[175,-158],[252,-133],[262,-121],[251,-46],[238,-20],[222,-12],[164,-12]])],.148,0xaaa89c);
  k.ribbon(hotelDrive,6.4,.088,0x535355);
  k.ribbon(hotelDrive,6.27,.094,0x535355,k.solid);
  for(const side of ['left','right'])k.ribbon(loop.map(e=>e[side]),.15,.156,0xc4bbaf,k.solid);
  for(let i=1;i<=8;i++){
    const e=frame(hotelDrive[i],hotelDrive[i+1]),n=Math.floor(e.lengthM/4);
    for(let j=0;j<n;j++){
      const s=(j+.5)*e.lengthM/n;
      k.beam(e(s-.51,3.76),e(s+.51,3.76),.149,.19,.086,metal);
    }
  }
  // The turning circle and the planted strip follow the hotel approach.
  pool(h,-6.92,97.66,3.14);
  bed(p.rect(169,-16.5,179,-12.8));
  bed(p.rect(187,-16.82,196,-13.16));
  bed(p.path([[207,-13.4],[224,-13.76],[235,-17.6],[243,-26],[248,-41],[246,-41],
    [240,-27],[233,-21],[223,-17.5],[207,-17.14]]));
  for(let i=0;i<35;i++)if(i<=5||i>=12&&i<=16||i>=25)k.tuft(p(170+1.52*i,-14.75-i*.018),.42,.97,.62,i%3?0x4f6534:0x5d743a);
  address(h,29.64,109.77,19,2);
  for(const [u,v,x,z] of [[17,-160,75,-148],[94,-157,143,-146],[20,-45,35,-26],[73,-109,79,-59],
      [168,-115,178,-59],[145,-103,154,-42],[250,-108,255,-74]]){
    k.floor(p.rect(u,v,x,z),.167,green,k.foliage);
  }
  for(const [x,z] of ringTrees){
    const [s,t]=p.local(x,z);
    k.floor(p.rect(s-.81,t-.81,s+.81,t+.81),.18,0x675e50,k.solid);
  }
}
export function ringStreets(k,r){
  // Backing only under the block, below all ground, pavement and street layers.
  k.floor(p.path([[-5,-174],[162,-180],[278,-142],[258,24],[-7,24]]),-.168,0xaaa9a1,k.solid);
  margins(k);
  lobbyForecourts(k,r);
  stripes(k);
  bus(k,r);
}
