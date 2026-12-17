import {bankAxis,huayuanStation as h} from './fucheng-axis.js';
import {bankJunctions} from './fucheng-junctions.js';
import {quay} from './dongchang-layout.js';
import {len,frame,mix,pt} from './pujiang-detail.js';
import {linear} from './city-geometry.js';

const fc=bankAxis(1211164737),road=bankAxis(10211620),south=bankAxis(1126658976);
const rim=bankJunctions.find(row=>row.way===10211620).boundary;
const enamel=0xe2e4dc,foot=0x949d9f,stone=0xb8b5ac;

// Low white pickets with a dipped top rail seen on both kerbs of
// Shibu Street. Stop at each dropped kerb and before the zebra.
function guide(k,side,start,end){
  const count=Math.ceil((end-start)/2.49);
  const at=s=>road.at(s,side*6.47);
  const color=linear(enamel);
  for(let i=0;i<=count;i++){
    const s=start+(end-start)*i/count;
    const p=at(s);
    k.box(p,.113,.09,.09,1.074,foot);
    k.box(p,.192,.127,.127,.197,enamel);
    k.box(p,1.16,.124,.124,.093,enamel);
    if(i===count)break;
    const q=at(start+(end-start)*(i+1)/count),a=frame(p,q),w=a.lengthM;
    k.face(k.walls,p,q,.108,1.04,foot);
    k.beam(p,q,.368,.045,.052,foot);
    const height=f=>1.122-.146*Math.sin(Math.PI*f);
    for(let j=0;j<6;j++){
      const u=j/6,v=(j+1)/6;
      k.tube(a(w*u),a(w*v),height(u),height(v),.025,enamel,k.solid,5);
    }
    const n=Math.round(w/.138);
    for(let j=1;j<n;j++){
      const s=w*j/n,low=a(s-.018),high=a(s+.018),y=height(j/n);
      k.solid.quad(pt(low,.391),pt(high,.391),pt(high,y),pt(low,y),color);
      k.solid.quad(pt(a(s,-.014),.391),pt(a(s,.014),.391),pt(a(s,.014),y),pt(a(s,-.014),y),color);
    }
  }
}
function posts(k,line){
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],n=Math.max(1,Math.round(len(a,b)/1.86));
    for(let j=0;j<n;j++){
      const p=mix(a,b,(j+.5)/n);
      k.tube(p,p,.128,.95,.087,0xbcbebb,k.solid,8);
      k.tube(p,p,.69,.761,.093,0xddd2a7,k.solid,8);
      k.box(p,.937,.142,.142,.028,0xdadbd3);
    }
  }
}

export function shibuKerbs({k,plants}){
  for(const side of [-1,1]){
    for(const [a,b] of [[24,30.2],[39.87,46.2],[55.82,90.36]])guide(k,side,a,b);
  }
  // The two asymmetric corner splays leave a wide, level landing behind
  // the through-road zebra and a tighter turn on the residential side.
  const outside=[...rim.slice(0,6),road.at(91,10.69),quay(-11.16,-24.03),
    quay(-15.89,-19.4),quay(-23.62,-15.11),fc.at(h+225,-9.49)];
  const inside=[...rim.slice(6,12),south.at(24,-11.48),quay(15.67,-15.98),
    quay(11.82,-20.13),road.at(91,-10.63)];
  const river=[...rim.slice(12),fc.at(h+225,9.61),quay(-16.6,7.8),quay(-5.8,10.84),
    quay(7.62,11.34),south.at(24,9.51)];
  for(const ring of [outside,inside,river])k.floor(ring,.134,stone);
  for(const [i,side] of [[0,-1],[6,1],[12,1]]){
    const p=rim.slice(i,i+(i===12?4:6));
    for(let j=1;j<p.length;j++){
      const a=p[j-1],b=p[j];
      k.face(k.solid,a,b,.055,.082,0x969b99);
      k.beam(a,b,.132,.141,.021,0xcac9bf);
    }
    if(i===12)continue;
    // Short orange warning bands turn at the mouth of the crossing.
    const a=road.at(91,-side*9.18);
    const b=quay(i===0?-11.31:10.12,-15.87);
    k.beam(a,b,.138,.331,.016,0xd2b775);
    k.beam(b,quay(i===0?-10.73:9.4,-12.46),.138,.331,.016,0xd2b775);
  }
  posts(k,[quay(-16.48,1.91),quay(-3.48,3.52),quay(6.04,6.92),quay(11.82,7.19)]);
  posts(k,[quay(20.49,7.33),quay(25.47,7.31),quay(42,7.33)]);
  // The clipped green verge is behind the bollards, with a gap facing
  // the crosswalk to the lower path under the spiral.
  const verge=quay.path([[-16.9,8.98],[-4.34,11.04],[8.12,11.35],[11.48,11.34],
    [11.48,13.61],[-5.09,13.35],[-13.71,11.83]]);
  k.floor(verge,.191,0x62764b,k.foliage);
  for(let j=0;j<50;j++){
    const s=-14.94+j*.502,d=Math.min(12,12+s*.153);
    plants.leaf(quay(s,d),.35,.56,.28+plants.rand()*.08,0x59763f);
  }
}
