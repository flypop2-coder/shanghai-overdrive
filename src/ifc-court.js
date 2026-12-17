import {courtLighting} from './ifc-lighting.js';
import {MeshBasicMaterial,DoubleSide} from 'three';
import {Batch,linear} from './city-geometry.js';
import {circle,edges,pt} from './pujiang-detail.js';
import {plazaAt as at,plazaLocal as local,plazaCenter,front,courtRadius,stairHalf,
  streetY,courtY,courtRim,upperLip} from './ifc-site.js';
import {annulus,fanStair,spiral} from './ifc-stairs.js';
import {salesFloor} from './ifc-store.js';
import {reflectiveSurface} from './plaza-reflections.js';

const steel=0xadb2b4,teal=0x568889,ash=0xb8b7b4,tau=Math.PI*2;
const low=courtY,high=courtY+12.9;

// A suspended illuminated fruit silhouette, in the same vertical plane as
// the joint between the two front panels. Its thickness reads from the steps.
function pendant(k){
  const curve=[],point=(x,y)=>pt(local(.24,x),low+8.82+y);
  let cursor=[-.02,.69];
  function arc(a,b,c){
    const p=cursor;
    for(let i=1;i<=8;i++){
      const t=i/8,u=1-t;
      curve.push(p.map((v,j)=>u**3*v+3*u*u*t*a[j]+3*u*t*t*b[j]+t**3*c[j]));
    }
    cursor=c;
  }
  arc([-.5,.87],[-.99,.98],[-1.24,.34]);
  arc([-1.57,-.51],[-.77,-1.61],[-.46,-1.5]);
  arc([-.18,-1.42],[.06,-1.35],[.36,-1.48]);
  arc([.71,-1.64],[1.03,-1.13],[1.26,-.61]);
  arc([.76,-.36],[.65,.18],[1.17,.55]);
  arc([.83,1.04],[.34,.81],[-.02,.69]);
  const fruit=curve.splice(0);
  cursor=[-.07,.889];
  arc([-.06,1.34],[.29,1.62],[.76,1.69]);
  arc([.73,1.25],[.42,.86],[-.07,.889]);
  for(const path of [fruit,curve]){
    const p=new Batch();
    k.floor(path,0,0xffffff,p);
    for(let i=0;i<p.p.length;i+=9){
      const v=j=>point(p.p[i+j],p.p[i+j+2]);
      k.lights.tri(v(0),v(3),v(6),linear(0xffffff));
    }
    edges(path,([x,y],[X,Y])=>{
      const rear=(u,v)=>pt(local(.083,u),low+8.82+v);
      k.solid.quad(point(x,y),rear(x,y),rear(X,Y),point(X,Y),linear(0x9aadb1));
    });
  }
  for(const d of [-.54,.53]){
    const p=local(.135,d);k.tube(p,p,low+9.5,high,.017,steel);
  }
}

function cylinder(k,glass){
  // Twelve full height curved lites with one-piece inward fins. Leave
  // the centre of the front bay clear across both door leaves.
  for(let j=0;j<12;j++){
    const a=front-stairHalf/2+j*Math.PI/6;
    const p=at(5,a),q=at(4.56,a);
    k.face(glass,p,q,low,high-low,0xffffff);
    k.tube(p,p,low,high,.033,teal);
    k.tube(q,q,low,high,.022,0x92b4b5);
    for(const y of [low+.18,low+3.55,high-.28]){
      k.beam(q,p,y,.096,.116,steel);
      k.box(p,y-.04,.135,.135,.22,0x93a4a3);
    }
    const strut=at(1.76,a);
    k.tube(p,strut,high-.114,high-.063,.032,steel);
    k.tube(q,strut,high-1.7,high-.11,.019,0x889ca0);
    k.tube(p,strut,low+3.65,low+3.82,.029,steel);
    for(let i=0;i<10;i++){
      const u=a+Math.PI*i/60,v=a+Math.PI*(i+1)/60;
      const L=at(5,u),R=at(5,v),base=low+(j?0:3.36);
      k.face(glass,L,R,base,high-base,0xffffff);
      k.face(k.walls,L,R,base,high-base,steel);
      k.beam(L,R,high-.063,.084,.063,steel);
      k.beam(L,R,low+3.36,.062,.066,teal);
      k.beam(at(1.76,u),at(1.76,v),high-.066,.06,.096,steel);
      if(j!==0){
        k.beam(L,R,low,.089,.085,teal);
        k.face(k.lights,at(5.013,u),at(5.013,v),low+.077,.038,0xe6f8ff);
      }
    }
  }
  k.floor(circle(plazaCenter,4.99,120),high,0xffffff,glass);
  k.floor(circle(plazaCenter,4.94,120),low+3.45,0xffffff,glass);
  for(const side of [-1,1]){
    const p=local(4.86,side*1.258),q=local(3.95,side*1.3);
    k.face(glass,p,q,low,3.26,0xffffff);
    k.tube(p,p,low,low+3.36,.051,steel);
    k.tube(q,q,low+.52,low+1.47,.036,steel);
  }
  pendant(k);
}

function terrace(k,glass){
  const outer=[[33.2,-1496.3],[40.2,-1510.5],[54,-1523.2],[76.5,-1526.3],[113,-1517.5],
    [130,-1508.7],[122.5,-1469],[112.3,-1453],[75,-1454],[57,-1461],[33.2,-1476.1]];
  // Full ring except the six-o'clock stair fan. Keep the upper rim and
  // stair lip in the same order as the surveyed opening in central-ground.
  k.floor(outer,streetY,0xcac8c1,k.deck,[[...courtRim,...upperLip]]);
  annulus(k,3.125,courtRadius,0,tau,120,low,0xa8a7a2);
  annulus(k,3.123,5.03,0,tau,120,low+.008,0xdadbd9);
  annulus(k,5,8.22,0,tau,120,low+.011,0xbbc0c0);
  for(const r of [5.07,7.93,8.26,12.15,16.92])
    annulus(k,r,r+.05,0,tau,120,low+.023,0x636b6a,k.solid);
  for(let i=1;i<courtRim.length;i++){
    const a=courtRim[i-1],b=courtRim[i];
    k.face(k.walls,a,b,low-.27,streetY-low+1.48,ash);
    k.face(k.solid,a,b,low,streetY-low,0x43545a);
    k.face(glass,a,b,low+.3,4.3,0xffffff);
    k.beam(a,b,streetY-1.01,.31,1.01,0x898989);
    k.beam(a,b,streetY-.084,.46,.18,ash);
    k.face(glass,a,b,streetY,1.12,0xffffff);
    k.beam(a,b,streetY+1.115,.083,.064,steel);
    k.face(k.lights,a,b,streetY-1.08,.067,0xffecd3);
    // Backlit panels just inside the curved shop windows, visible through
    // the arcade opposite the steps.
    if(i%9>1&&i%9<8){
      const r=17.39,t=front+stairHalf+(i-1)*Math.PI/60;
      const s=at(r,t+.0025),e=at(r,t+Math.PI/60-.0025);
      k.face(k.solid,s,e,low+.21,3.28,i%3?0x76604c:0x6f6359);
      k.face(k.lights,s,e,low+3.55,.064,0xffdda1);
      k.face(k.lights,s,e,low+.24,.035,0xffe8cb);
      k.beam(s,e,low+1.05,.085,.056,0x554132);
    }
    k.box(a,low,.11,.11,streetY-low+1.13,0x555f61);
    if(i%9===0){
      k.tube(a,a,low,streetY-.25,.375,0xb8b8b4,k.solid,16);
      k.tube(a,a,low,low+.19,.398,0x737b7c);
    }
  }
  fanStair(k);
}

export const plazaTrees=[];
function plants(k){
  for(const side of [-1,1]){
    const mid=front+Math.PI/2*side;
    const r=9.45;
    for(let i=0;i<3;i++){
      const angle=mid+(i-1)*.54;
      const p=at(r,angle);
      k.block(circle(p,1.41,32),low,.47,ash);
      k.floor(circle(p,1.31,32),low+.49,0x3d402a,k.foliage);
      const soil=circle(p,1.32,32);
      edges(soil,(a,b)=>k.face(k.walls,a,b,low,.535,steel));
      for(let j=0;j<21;j++){
        const q=circle(p,1.06,21)[j];
        k.tuft(q,low+.47,.265,.27+(j%4)*.05,j%2?0x476138:0x5c7429,5);
      }
    }
    for(let i=0;i<48;i++){
      const a=mid-.711+1.422*i/48,b=a+1.422/48;
      for(const rad of [10.86,10.96,11.06,11.16,11.26]){
        k.beam(at(rad,a),at(rad,b),low+.419,.092,.064,0xb5784c);
      }
      if(i%4===0)k.beam(at(10.81,a),at(11.27,a),low,.073,.422,0x555858);
      k.face(k.walls,at(11.04,a),at(11.04,b),low,.48,ash);
    }
  }
}
for(const side of [-1,1])for(let i=-1;i<2;i++)
  plazaTrees.push([...at(9.45,front+side*Math.PI/2+i*.54),5.84+.25*i,4.35]);

// The fan opens towards the roundabout. Tree grates and the side beds
// come from the plaza plan and current photograph, outside the stair sweep.
const avenue=[
  [54.7,-1505.4],[57.8,-1509.6],[61.3,-1513.35],[65.2,-1516.38],[69.7,-1519.0],
  [74.52,-1520.83],[79.6,-1522.18],[84.9,-1522.85],[90.15,-1523.21]
];
const beds=[
  [[49,-1496.4],[54,-1493.3],[67,-1486.4],[69,-1479.3],[73,-1469.4],[70.3,-1467.2],[55.8,-1475.7],[48.8,-1483.6]],
  [[97.2,-1519.7],[111.8,-1514.4],[115.2,-1502.4],[109.2,-1499.8],[103.3,-1504.8],[97,-1507.2]],
  [[42,-1493.7],[45,-1484.1],[54.4,-1472.9],[46.4,-1473.3],[39,-1481.4],[37,-1488.1]],
  [[99.8,-1455.7],[107,-1460.5],[116.8,-1470.4],[117.4,-1464.9],[110.4,-1456.2]],
];
const raised=[[55.6,-1484.3],[61.2,-1478.8],[65.6,-1475.7],[42.6,-1485.7],[47.1,-1478.5],
  [104.4,-1511.3],[110.5,-1507.15],[112.9,-1463.1]];
for(const [x,z] of [...avenue,...raised]){
  const h=5.3+Math.cos(.93*x);
  plazaTrees.push([x,z,h,h*.71]);
}
function upperGardens(k){
  for(const p of avenue){
    k.block(circle(p,1.06,16),streetY,.055,0x686867);
    k.floor(circle(p,.91,16),streetY+.059,0x44352b,k.solid);
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      const q=t=>[p[0]+t*Math.cos(a),p[1]+t*Math.sin(a)];
      k.beam(q(.31),q(.92),streetY+.056,.041,.013,0x777a77);
    }
  }
  for(const ring of beds){
    k.block(ring,streetY,.234,0x5a703a,k.foliage);
    edges(ring,(a,b)=>{
      k.beam(a,b,streetY,.31,.275,0xc8c4bd);
      k.face(k.lights,a,b,streetY+.205,.027,0xffdfba);
    });
  }
  for(const p of raised)for(const q of circle(p,1.02,7))
    k.tuft(q,streetY+.231,.859,.543,0x467233,6);
}

export function glassCourt(k,night){
  const glass=new Batch();
  terrace(k,glass);
  cylinder(k,glass);
  plants(k);
  upperGardens(k);
  spiral(k,glass);
  const lamps=salesFloor(k);
  const model=k.finish(night,false);
  const light=new MeshBasicMaterial({vertexColors:true,side:DoubleSide});
  const ceiling=lamps.mesh(light);
  ceiling.name='地下二层 · 发光吊顶及背柜';
  model.group.add(ceiling);
  const illuminate=courtLighting(model.group);
  const {release,setNight}=model;
  model.release=()=>{light.dispose();release();};
  model.setNight=value=>{
    setNight(value);illuminate(value);
    light.color.setScalar(value?.86:1);
  };
  reflectiveSurface(model,glass,[plazaCenter[0],2.55,plazaCenter[1]],true);
  model.setNight(night);
  return model;
}
