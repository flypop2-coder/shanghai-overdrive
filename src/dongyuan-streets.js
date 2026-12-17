import {footway,approach} from './lujiazui-footway.js';
import {extendPath,circle,edges,frame,mix} from './pujiang-detail.js';
import {planting} from './river-planting.js';
import {steps} from './culture-finishes.js';
import {boulevard as p} from './ring-north-site.js';
import {azia as a,bank as b,innerFoot,northFoot,bankLoop,aziaLoop,sideLane,gardenFence,innerWidths,northWidths,greenFoot,toCentral,toOne,toFox,toHotel,eastDivider,southDivider} from './dongyuan-site.js';
import trees from '../tools/surveys/dongyuan-crowns.json' with {type:'json'};
const stone=0xc5c0b7,iron=0x41484e,bronze=0xac895a,silver=0xadb6b6,lawn=0x637c4c,
  white=0xeee7d9,ink=0x333b46;
function hedge(k,p,q,w,y=.16){
  const f=frame(p,q),l=f.lengthM;
  k.beam(p,q,y,w,.28,0x867f73);
  k.beam(p,q,y+.28,w+.09,.086,stone);
  k.beam(p,q,y+.36,w-.15,.25,0x506839);
  for(let j=.63;j<l-.24;j+=1.02)
    k.tuft(f(j,.087*Math.sin(j)),y+.47,.72,.38+Math.sin(j*.41)*.1,j%3<1?0x657a47:0x495f35);
}

function aziaEntrance(k,plants){
  // The building faces the ring across a service lane. A separate short
  // stretch between the entry monument and the kerb carries the bus stop.
  k.floor(a.rect(-.45,-1.9,58.53,13.24),.158,stone);
  k.floor(a.rect(-6.5,19.48,61.28,28.39),.16,0xc8bfae);
  for(const [s,t] of [[.11,13.18],[19.58,28.39]]){
    k.floor(a.rect(22.75,s,34.39,t),.173,0xe5ddce);
    for(let v=s+.57;v<t;v+=1.35)k.beam(a(22.77,v),a(34.35,v),.175,.052,.008,0x948777);
    for(const u of [22.76,23.35,33.79,34.38])k.beam(a(u,s),a(u,t),.174,.119,.009,0x827965);
  }
  for(const [u,v] of [[-.42,22.05],[35.09,56.93]]){
    const mid=(u+v)*.5;
    k.beam(a(u,24.67),a(v,24.67),.15,.74,1.26,stone);
    k.beam(a(u,24.67),a(v,24.67),1.38,.84,.11,white);
    k.face(k.walls,a(u,24.67),a(v,24.67),.12,1.34,white);
    for(let s=u+1;s<v;s+=1.61)k.beam(a(s,25.034),a(s,25.072),.16,.023,1.23,0xa29c8f);
    if(u<1)k.sign(a(mid-3.94,25.086),a(mid+3.94,25.086),.36,.98,0,ink);
    else k.sign(a(mid-3.35,25.086),a(mid+3.35,25.086),.35,1.03,2,ink);
    hedge(k,a(u+.35,22.82),a(v-.43,22.82),1.75);
    for(let x=u+2.17;x<v-1;x+=5.26){
      const trunk=a(x,22.96);
      k.tube(trunk,trunk,.54,3.97,.097,0x6b5239);
      for(const side of [-1,1]){
        k.tube(a(x+side*.92,22.67),trunk,.54,2.62,.039,0x947b51);
        for(let j=0;j<6;j++)plants.leaf(a(x+side*(.29+plants.rand()*.67),22.94+(plants.rand()-.5)*1.52),
          3.93+plants.rand()*.61,1.12,.71+plants.rand()*.61,j%2?0x789557:0x4b6b3b);
      }
    }
  }
  // Low bollards flank a clear path to the open doors.
  for(const u of [3,7.1,11.2,15.3,19.4,23.5,33.64,37.74,41.84,45.94,50.04,54.14]){
    const q=a(u,12.33);
    k.tube(q,q,.15,.94,.128,steel);
    k.tube(q,q,.78,.87,.131,white);
  }
  k.beam(a(54.46,1.04),a(56.52,1.04),.17,.32,2.12,0x2a5055);
  k.sign(a(54.7,1.225),a(56.27,1.225),1.35,.63,11);
  for(const u of [11.6,45.54])k.floor(a.rect(u-6,2.4,u+6,10.35),.179,0x8f918a);
  // The junction with Dongyuan Road has a separate square and circular planter.
  k.floor(p.path([[12,42.52],[12.74,35.1],[19.3,27.4],[29,22.14],[51.3,21],[51.7,42]]),.154,0xbebdb3);
  k.block(circle(p(32.15,29.74),4.21,24),.154,.27,0xc1b9a6);
  k.floor(circle(p(32.15,29.74),3.85),.431,0x698550,k.foliage);
  k.block(circle(p(32.15,29.74),1.98),.43,.14,0xb5b4a7);
  for(const [s,t] of [[23,36],[42,32]])k.bench(p(s,t),p(s+3.04,t),.159);
}
const steel=0x858e91;

function bankEntrance(k,r,Y,plants){
  k.floor(b.rect(-9.87,3.4,66.3,19.44),.153,0xc6bab0);
  k.block(b.rect(14.44,3.16,41.19,9.68),.097,Y-.098,stone);
  k.floor(b.rect(14.44,3.16,41.19,9.68),Y,0xd8c9bd);
  for(const u of [20.8,34.9]){
    steps(k,b(u,13.8),b(u,9.68),.153,Y,7.31,5,0xd0c0ad);
    for(const side of [-1,1]){
      const s=u+side*3.51;
      const p=b(s,13.79),q=b(s,9.72);
      k.tube(p,q,1.1,Y+.96,.049,bronze);
      for(const t of [0,.5,1])k.tube(mix(p,q,t),mix(p,q,t),.157+t*(Y-.153),1.1+t*(Y-.14),.048,silver);
    }
    k.floor(b.rect(u-3.66,13.8,u+3.66,20.35),.157,0xe1d3c4);
    for(let j=0;j<9;j++)k.beam(b(u-3.65,13.91+j*.39),b(u+3.65,13.91+j*.39),.157,.052,.011,0x998b7f);
  }
  k.block(b.rect(24.58,9.62,31.12,13.8),.11,Y-.09,stone);
  k.floor(b.rect(24.76,9.76,30.94,13.55),Y+.037,0x506d74,r.mirror);
  k.face(k.walls,b(24.58,13.8),b(31.12,13.8),.12,Y,white);
  for(let i=0;i<6;i++){
    const q=b(25.32+i*1.02,11.63);
    k.tube(q,q,Y+.05,Y+.32+Math.sin(i*.63)*.47,.077,0xaccfcd,r.panes);
  }
  for(const [s,t] of [[-6.44,13.23],[42.45,62.7]]){
    k.floor(b.rect(s,7.6,t,15),.162,lawn,k.foliage);
    hedge(k,b(s,15.99),b(t,15.99),1.38);
    for(let j=s+2.5;j<t;j+=4.36)plants.leaf(b(j,12.75),.78,1.54,.89,0x4a6736);
  }
  for(const s of [5,9.14,13.28]){
    const post=b(s,8.55);
    k.tube(post,post,.14,12.7,.084,silver);
    k.tube(post,post,.14,.49,.26,stone);
  }
  k.beam(b(45,5.47),b(47,5.47),.16,.43,2.17,ink);
  k.sign(b(45.24,5.71),b(46.76,5.71),1.3,.69,12);
}

function enclosedGarden(k,plants){
  k.floor(gardenFence,.13,0x85836b,k.solid);
  k.floor(p.path([[155,23],[219,23],[226,35],[219,112],[169,119],[155,101]]),.133,0x51653c,k.foliage);
  k.floor(p.path([[123,117],[161,117],[214,105],[212,173],[206,205],[183,216],[123,219]]),.135,0x657749,k.foliage);
  k.floor(p.path([[147,118],[148,87],[212,64],[218,72],[152,96],[153,119]]),.148,0x8a8772,k.solid);
  // Keep mapped wall 680251761 between the street and the private lot.
  edges(gardenFence,(a,b,i)=>{
    const f=frame(a,b),l=f.lengthM;
    k.face(k.solid,a,b,.06,2.25,0xb2aea4);
    k.beam(a,b,2.27,.32,.143,0x787c79);
    k.beam(a,b,.089,.38,.34,0x666457);
    for(let j=0;j<l;j+=4.36)k.beam(f(j-.11),f(j+.11),.093,.37,2.32,0x949487);
    for(let j=.81;j<l-.3;j+=1.08){
      plants.leaf(f(j,.56),.56,.75,.47+plants.rand()*.2,i%2?0x517043:0x577a46);
    }
  });
  const q=frame(gardenFence[3],gardenFence[4]),l=q.lengthM;
  k.beam(q(l-6.25),q(l),.16,.49,2.45,0x465559);
  for(let j=0;j<18;j++)k.beam(q(l-.28-j*.33,-.3),q(l-.28-j*.33,.3),.18,.032,2.4,silver);
}
function stop(k,s,t,x,z,id){
  const at=(u,v)=>p(s+x*u-z*v,t+z*u+x*v);
  k.tube(at(0,0),at(0,0),.15,3.02,.073,iron);
  k.beam(at(-.91,0),at(.91,0),2.31,.15,.64,0x1a5669);
  k.sign(at(-.8,.084),at(.8,.084),2.43,.38,id);
  k.beam(at(-.62,0),at(.62,0),.78,.11,1.5,white);
  for(let i=0;i<7;i++)k.beam(at(-.54,.071),at(.51,.071),1+i*.16,.036,.041,i%3?ink:0x36888d);
  k.bench(at(1.35,-.74),at(4.57,-.74),.198);
}
function plate(k,A,B,i){
  const f=frame(A,B),l=f.lengthM,m=l*.5;
  k.tube(f(m),f(m),.12,2.59,.073,iron);
  k.beam(A,B,2.56,.12,.71,white);
  for(const j of [1,-1]){
    const q=(s,z)=>f(m+s*j,z*j);
    k.face(k.lights,q(.04-m,.072),q(m-.04,.072),2.6,.63,i===5?0x0a7766:0x1658ab);
    k.sign(q(-.79,.084),q(.79,.084),2.81,.384,i);
    k.sign(q(-.78,.084),q(.78,.084),2.616,.196,i+1);
  }
}
export function dongyuanStreets(k,r,Y){
  // The two sidewalks (553692630, 166332798) diverge from 168949176.
  // Carry the paving under their edges and beneath the narrower asphalt
  // without changing either traffic lane or the three driveway mouths.
  k.floor(p.path([[-14,30],[-11,54],[-6,135],[-6.4,208],[4,217],[16,216],
    [16,199],[13,153],[11,95],[9,40],[14,27],[4,24]]),.039,0xadaea8);
  k.floor([...innerFoot,...northFoot.slice(1,-1)],.067,0xbfbab1);
  footway(k,innerFoot,new Set([10,20,21,22]),innerWidths);
  footway(k,northFoot,new Set([3,4]),northWidths);
  for(const line of [aziaLoop,sideLane,bankLoop,[[355.746,-1765.043],[392.962,-1719.03]]])approach(k,line,6.02);
  k.floor(p.path([[14,101.3],[56,99.1],[62,106.62],[14,109.39]]),.136,lawn,k.foliage);
  k.floor(p.path([[14,117],[115,113.4],[115,135.27],[24,139.8],[15,143]]),.133,lawn,k.foliage);
  k.floor(p.path([[14,157],[22,157],[23,212],[19,214],[16,203]]),.129,lawn,k.foliage);
  for(const [x,z] of trees){
    const [s,t]=p.local(x,z);
    k.floor(p.rect(s-.59,t-.58,s+.59,t+.58),.197,0x675a45,k.solid);
  }
  const plants=planting(1233189);
  aziaEntrance(k,plants);
  bankEntrance(k,r,Y,plants);
  enclosedGarden(k,plants);
  intersections(k,plants);
  // Both platform signs are on the pavement, behind the stopping lane.
  stop(k,6.61,89.1,0,1,9);
  stop(k,140.4,225.4,1,0,10);
  plate(k,p(5.92,45),p(6,47.38),5);
  plate(k,p(11.54,183.28),p(11.62,185.66),5);
  plate(k,p(50,232.87),p(52.5,232.71),7);
  plate(k,p(189,224.25),p(191.54,224.13),7);
  plate(k,p(32,17.58),p(34.61,17.51),13);
  for(const [s,t] of [[24,23.61],[83,23],[132,25],[27,121],[73,114.8],[99,113.83],[22,166],[23,192],
    [30,220],[101,222],[133,223],[174,223],[213,210],[222,152],[225,111],[228,72]]){
    const q=p(s,t);
    k.tube(q,q,.087,4.34,.079,iron);
    k.tube(q,q,4.09,4.42,.27,silver);
    k.tube(q,q,4.1,4.28,.28,0xf9d496,k.lights);
  }
  return plants;
}

// The street tiles already paint the four sets of zebra stripes. Supply
// continuous support just under those surfaces without redrawing the bars.
function intersections(k,plants){
  // Close the terrain seams along the sidewalk between the two park gates.
  // Keep this support below both the lawn and the driving surface.
  k.floor(p.path([[33,253],[66,257],[98,253.8],[138,249.8],[177,250.7],[208,247],[218,291],[196,303],[184,277],[44,283]]),-.179,0xadaea2,k.solid);
  k.ribbon(extendPath(greenFoot),4.1,.143,0xb9b7ae);
  k.ribbon(greenFoot,.34,.161,0xd5bb79);
  for(const line of [toFox,toHotel,toCentral,toOne]){
    k.ribbon(extendPath(line),4.24,.046,0x858788);
  }
  for(const [line,x,y] of [[toCentral,6,5.34],[toOne,6.34,5.46]]){
    const [start,a,b,end]=line;
    const f=frame(a,b);
    const left=f(x),right=f(f.lengthM-y);
    k.ribbon([start,f(-x)],4.39,.116,stone);
    k.ribbon([left,right],4.28,.124,stone);
    k.ribbon([f(f.lengthM+y),end,line[4]],4.25,.136,stone);
    for(const s of [x+.45,f.lengthM-y-.45]){
      k.beam(f(s,-2.09),f(s,2.09),.124,.53,.011,0xccad6b);
      for(let j=-7;j<=7;j++)k.beam(f(s-.21,j*.28),f(s+.21,j*.28),.135,.062,.015,0xdabe87);
    }
  }
  k.floor(p.path([[14.51,16.16],[19.83,16.12],[20.77,23.33],[14.56,25.26]]),.129,0xbbb7af);
  k.floor(p.path([[14.1,-11.6],[19.61,-11.1],[19.27,-4.25],[13.98,-4.22]]),.115,0xb2afa8);
  k.floor(p.path([[220.54,15.4],[224.24,15.4],[225.64,18.94],[220.08,19.6]]),.107,stone);
  for(const ring of [eastDivider,southDivider]){
    k.block(ring,.036,.18,0x9b9c91);
    k.floor(ring,.223,0x596e43,k.foliage);
    edges(ring,(a,b)=>k.beam(a,b,.211,.18,.071,0xa8a89e));
  }
  // The west tip is clear of the tunnel mouth. Do not bridge the portal
  // with flat paving or extend the planting over the slip road.
  for(let i=0;i<4;i++)for(let j=0;j<13;j++){
    plants.leaf(p(168.06+j*1.49,240.6+i*2.3),.55,.99,.47,0x587442);
  }
  for(let i=0;i<22;i++){
    const v=33.1+i*7.8,u=247.43-(v-33.1)*.074;
    for(let j=-2;j<3;j++){
      plants.leaf(p(u+1.76,v+j*1.48),.51,.98,.41,0x4b713b);
      plants.leaf(p(u-1.74,v+j*1.48),.56,.99,.45,0x668346);
    }
    if(i%3===0&&i>0&&i<21){
      const q=p(u,v);
      k.tube(q,q,.224,9.16,.109,steel);
      for(const side of [1,-1]){
        const tip=p(u+5.34*side,v);
        k.tube(q,tip,8.67,9.81,.077,silver);
        k.beam(p(u+5.03*side,v),p(u+6.3*side,v),9.65,.39,.21,iron);
        k.beam(p(u+5.08*side,v),p(u+6.24*side,v),9.625,.32,.041,0xffebc4);
      }
    }
  }
}
