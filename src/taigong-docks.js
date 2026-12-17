import {gongpingPavement} from './gongping-road.js';
import {linear} from './city-geometry.js';
import {circle,edges,frame,mix,pt} from './pujiang-detail.js';
import {planting} from './river-planting.js';
import {gongping,taitong,approaches,cycleAccess,quayWalk} from './taigong-site.js';
import {huiBridge} from './hui-bridge.js';
const chalk=0xe0e0d8,blue=0x235494,steel=0x717a7e,iron=0x394049,gold=0xf6b439;
export const pierCaptions=['公平路渡口','GONG PING ROAD PIER','泰同栈渡口','TAI TONG ZHAN PIER',
  '上海轮渡','进站','出站','泰公线','上海交通','汇之桥','东岸绿道','公平路','GONGPING RD','海平路','HAIPING RD'];
const rect=(f,a,b,c,d)=>[f(a,b),f(c,b),f(c,d),f(a,d)];

function tiledHall(k,buildings,ring,h,y=0){
  const dir=Math.sign(ring.reduce((sum,[x,z],i)=>{
    const [a,b]=ring[(i+1)%ring.length];return sum+x*b-z*a;
  },0));
  k.block(ring,y,h,0xc6c4bb,k.stone);
  buildings.push({ring,height:y+h,base:y});
  edges(ring,(a,b)=>{
    const f=frame(a,b),l=f.lengthM;
    k.beam(a,b,y+h-.17,.26,.21,0x8a8c8c);
    if(l<2.4||h<2.4)return;
    const n=Math.ceil(l/1.67);
    for(let j=0;j<n;j++){
      const u=f(l*j/n,-dir*.045),v=f(l*(j+1)/n,-dir*.045);
      k.face(k.glass,u,v,y+.77,h-1.45,0x375161);
      k.box(u,y+.71,.12,.12,h-1.39,steel);
      k.beam(u,v,y+h-1.41,.11,.067,steel);
      k.beam(u,v,y+.72,.15,.095,0x666963);
    }
  });
}

function stage(k,f,north){
  const d=f.outer,s=f.sign,l=d-7.2*s,w=north?12.1:11.16;
  const a=f(-w,d),b=f(w,d),c=f(w,l),e=f(-w,l);
  k.floor([a,b,c,e],.36,0x98554b);
  edges([a,b,c,e],(u,v)=>{
    k.face(k.solid,u,v,-2.77,3.1,iron);
    k.beam(u,v,.25,.17,.113,gold);
    const g=frame(u,v);
    for(let i=.6;i<g.lengthM;i+=2.9)k.box(g(i),-1.67,.45,.46,1.91,0x232a2e);
  });
  for(const q of [-1,1]){
    k.railing([f(3.5*q,d),f(w*q,d),f(w*q,l)],.36,1.12,false);
    const p=f(q*3.5,d);
    k.tube(p,p,.36,2.69,.123,chalk);
    k.tube(p,p,2.16,2.49,.128,blue);
    k.tube(p,p,2.7,2.94,.161,0xffecc2,k.lights);
    k.tube(p,p,2.94,3,.212,steel);
    const loop=circle([q*5.62,1.32],.46,20);
    edges(loop,([x,y],[u,v],i)=>k.tube(f(x,d-.24*s),f(u,d-.24*s),y,v,.105,i%5<2?chalk:0xeb501b));
    const g=f(q*(w-1.36),d-1.5*s);
    k.tube(g,g,.35,.69,.245,iron);
    k.tube(g,g,.69,.79,.352,iron);
    k.beam(f(q*3.44,d-1.2*s),f(q*10.3,d-1.2*s),.366,.118,.016,0xeac160);
    k.tube(f(q*(w-.25),l),f(q*(w-.25),l),-2.94,4.13,.282,steel);
  }
  // The central passenger bridge and the two narrower side gangways.
  const z=north?-9.9:16.45;
  for(const u of [-7.42,0,7.42]){
    const width=u===0?5.08:3.16;
    const edge=(x,t)=>f(u+x,l+(z-l)*t),height=t=>.36-.147*t;
    k.deck.quad(pt(edge(-width/2,0),.36),pt(edge(width/2,0),.36),pt(edge(width/2,1),.213),pt(edge(-width/2,1),.213),linear(u?0xbec5c9:0x999fa0));
    for(const side of [-1,1]){
      const h=width/2*side,A=edge(h,0),B=edge(h,1);
      k.walls.quad(pt(A,.17),pt(B,.05),pt(B,1.41),pt(A,1.56));
      for(const dy of [-.12,.19,.58,1.15])k.tube(A,B,.36+dy,.213+dy,dy<.2?.108:.061,dy<0?steel:0xc6d0d5);
      for(let j=0;j<10;j++){
        const a=j/10,b=(j+1)/10;
        k.tube(edge(h,a),edge(h,b),height(a)+(j%2?1.12:.1),height(b)+(j%2?.1:1.12),.054,0xc5ccd1);
        if(j%2===0)k.tube(edge(h,a),edge(h,a),height(a),height(a)+1.14,.05,steel);
      }
    }
    for(let j=0;j<14;j++){
      const t=j/14;
      k.beam(edge(-width/2,t),edge(width/2,t),height(t),.048,.012,0x777a76);
    }
  }
  for(const q of [-1,1])k.railing([f(q*2.61,l),f(q*5.83,l)],.36,1.16,false);
}

function gate(k,f,d,sign,center){
  for(const x of [-5.7,-3.43,-1.31,1.31,3.43,5.7]){
    const p=f(x+center,d);
    k.beam(f(x+center,d-.86),f(x+center,d+.86),.21,.29,.86,steel);
    k.beam(f(x+center,d-.85),f(x+center,d+.85),1.07,.312,.061,0x1e272e);
    k.tube(p,p,1.14,1.24,.127,0x72d895,k.lights);
  }
  for(const q of [-1,1]){
    k.beam(f(center+q*3.92,d-.36),f(center+q*1.51,d-.36),2.32,.12,.78,blue);
    const a=f(center+q*2.71-sign*.7,d+sign*.432),b=f(center+q*2.71+sign*.7,d+sign*.432);
    k.sign(a,b,2.47,.45,q<0?5:6);
  }
}
function gongpingHall(k,buildings){
  const f=gongping;
  k.floor(rect(f,-31,-27.4,29,-3.1),.171,0xc8c4b9);
  k.floor(rect(f,-13,-25.8,13,-9.7),.214,0xd5d0c8);
  for(const q of [-1,1]){
    tiledHall(k,buildings,rect(f,q<0?-23:8.35,-23,q<0?-8.35:23,-10),5.96);
    for(let j=0;j<3;j++){
      const u=(9+j*4.37)*q;
      k.beam(f(u,-24.6),f(u+q*3.8,-24.6),3.31,2.81,.176,blue);
      k.face(k.lights,f(u,-24.61),f(u+q*3.8,-24.61),3.18,.058,0xffefd0);
    }
  }
  tiledHall(k,buildings,rect(f,-8.35,-23,8.35,-10),2.26,3.7);
  // Rounded street ticket bay sits on the left of the public entrances.
  const bay=circle([-11.74,-22.68],4.07,30).map(p=>f(...p));
  k.block(bay,.15,6.26,0xd5d3c8,k.stone);
  buildings.push({ring:bay,base:0,height:6.4});
  edges(bay,(a,b,i)=>{
    if(i<15)return;
    const u=mix(f(-11.74,-22.68),a,1.02),v=mix(f(-11.74,-22.68),b,1.02);
    k.face(k.glass,u,v,.91,1.17,0x64828b);
    k.beam(u,v,2.21,.58,.21,blue);
    k.face(k.solid,u,v,3.03,1.32,0x303a40);
  });
  k.beam(f(-16,-26.96),f(-7.55,-26.96),4.89,.55,1.49,blue);
  k.sign(f(-8.14,-27.26),f(-15.4,-27.26),5.43,.74,0);
  k.sign(f(-8.63,-27.26),f(-14.91,-27.26),5.09,.23,1);
  k.beam(f(1.25,-23.2),f(17.2,-23.2),4.02,.33,1.59,0xebe7db);
  k.sign(f(16.65,-23.42),f(11.33,-23.42),4.37,.95,8,0x325a97);
  k.sign(f(9.87,-23.42),f(3.2,-23.42),4.37,.95,4,0xb03133);
  for(let x=-8;x<8;x+=3.2)k.face(k.lights,f(x,-21),f(x+2.1,-21),3.54,.1,0xffedd3);
  gate(k,f,-17,-1,0);
  for(const x of [-7.66,7.66]){
    for(const z of [-22.66,-10.4])k.box(f(x,z),.19,.52,.54,3.66,0xb8b7b3);
    k.beam(f(x,-22.7),f(x,-10.3),3.28,.5,.41,chalk);
    k.beam(f(x,-22.82),f(x,-10.12),3.27,.29,.09,blue);
  }
  k.beam(f(-6,-23.19),f(.33,-23.19),4.07,.4,1.21,iron);
  k.sign(f(-.24,-23.43),f(-5.48,-23.43),4.28,.71,7,0xffcc69);
  const m=f(12,-16);
  k.tube(m,m,6,9.6,.079,steel);
  for(const x of [2,10,17]){
    k.box(f(x,-14.8),5.95,3.12,2.18,.87,0xc1c3c2);
    for(let i=0;i<7;i++)k.beam(f(x-1.43,-15.37+i*.19),f(x+1.43,-15.37+i*.19),6.826,.085,.056,steel);
  }
}
function taitongHall(k,buildings){
  const f=taitong;
  k.floor(rect(f,-12,16.42,21,47),.213,0xbdb6a9);
  k.ribbon(approaches[1].slice(0,3),8,.184,0xc6c5c2);
  // A diagonal passage leads from Pudong South Road to the centre span.
  const mouth=frame([498.66,-2230.48],[513.21,-2212.83]),D=mouth.lengthM;
  const end=(x)=>mouth(D,x);
  const east=[mouth(0,-5.17),mouth(0,-18.1),mouth(12,-18.1),end(-13),end(-5.17)];
  const west=[mouth(0,5.06),mouth(9.7,10.12),end(11.57),end(5.06)];
  for(const loop of [east,west])tiledHall(k,buildings,loop,4.26);
  const hall=rect(mouth,0,-5.24,D,5.12);
  k.block(hall,3.59,.53,0xaaa8a2);
  buildings.push({ring:hall,base:3.59,height:4.1});
  k.floor(hall,.219,0xd0c9b9);
  for(const sign of [-1,1]){
    const d=sign*4.91;
    for(let i=1;i<21;i+=3){
      const a=mouth(i,d),b=mouth(i+2.1,d);
      k.beam(a,b,.21,.24,3.23,0xb3b1a9);
      k.face(k.glass,mouth(i,d-sign*.14),mouth(i+2.1,d-sign*.14),.86,1.74,0x527380);
    }
  }
  k.beam(f(-4,28),f(11,28),3.16,.37,1.07,blue);
  k.sign(f(8.5,27.77),f(-1.5,27.77),3.35,.67,2);
  for(const x of [-4.3,11.3])k.box(f(x,28),.21,.37,.37,4.3,steel);
  k.beam(mouth(D+1,-9),mouth(D+1,8),3.38,2.26,.25,steel);
  k.beam(mouth(D+2,-6),mouth(D+2,6),3.49,.49,1.39,blue);
  k.sign(mouth(D+2.26,4.5),mouth(D+2.26,-4.5),3.97,.74,2);
  k.sign(mouth(D+2.26,3.31),mouth(D+2.26,-3.31),3.62,.22,3);
  const gates=(u,d)=>mouth(D-6+d,-u);
  gate(k,gates,0,1,0);
  for(let j=2;j<=19;j+=3){
    k.beam(mouth(j,-4.9),mouth(j,4.9),3.46,.19,.14,steel);
    k.face(k.lights,mouth(j+.1,-2.3),mouth(j+.1,2.3),3.44,.09,0xffebc2);
  }
  for(const [loop,h] of [[[[542,-2213.7],[574.7,-2219.9],[572.2,-2233.1],[553.6,-2229.6],[552.6,-2235.2],[538.5,-2232.5]],4.71],
    [[[448.3,-2205.3],[452.7,-2206.8],[457,-2194],[468.9,-2197.9],[463.2,-2215],[446.9,-2209.5]],4.41]])
    tiledHall(k,buildings,loop,h);
}

function approachesAndCourt(k,plants){
  const west=[[335,-2218.9],[397.6,-2239.7],[464.2,-2259.2],[469.9,-2238.7]];
  const east=[[513.1,-2250.3],[510.9,-2268.5],[615,-2292.8]];
  k.floor([...west,[417.8,-2224.3],[334,-2201.3]],.105,0xaf9273);
  k.floor([...east,[617,-2276],[539,-2256]],.124,0xd4cbb9);
  for(const bank of [west,east]){
    k.railing(bank,.15,1.1,false);
    for(let i=1;i<bank.length;i++)k.face(k.stone,bank[i-1],bank[i],-2.74,2.86,0x88817d);
  }
  for(const [line,w,h,color] of [[cycleAccess,4,.152,0x585e61],[quayWalk,3.12,.122,0xc4b7a4],
    [[[463.2,-2224.5],[460,-2229.9],[436,-2221],[413,-2213]],3.63,.145,0xb45141],
    [[[530,-2207],[536,-2225],[534,-2247],[552,-2269]],4,.137,0xc0baad],
    [[[611.88,-2254.45],[624,-2262],[632,-2273],[650,-2276]],4,.133,0xb4433a],
    [[[626.55,-2241.74],[646.68,-2246.63],[655,-2264],[663.92,-2273.06]],4,.132,0x575f5e]]){
    k.ribbon(line,w,h,color);
  }
  k.floor([[465,-2224],[475,-2232],[495,-2229],[494,-2207],[487,-2195],[480,-2196],[469,-2215]],.11,0xc7bca6);
  k.floor([[529,-2253],[556,-2264],[567,-2234],[534,-2224]],.105,0xcdc5b6);
  for(const center of [[483,-2219],[481,-2209],[535,-2252],[542,-2248]]){
    const [x,z]=center;
    k.block(circle(center,2.18,18),.12,.36,0x9b9891,k.stone);
    k.floor(circle(center,1.87,18),.49,0x544c38,k.solid);
    k.tube(center,center,.38,4.06,.143,0x514432);
    for(let j=0;j<7;j++){
      const p=[x+Math.cos(j*3.75)*1.6,z+Math.sin(j*3.75)*1.6];
      k.tube(center,p,2.32,4.97,.083,0x554534);
      plants.leaf(p,5.73+plants.rand(),1.95,1.61,0x5d853e);
      plants.leaf(p,.78,.51,.45,0x6b7d37);
    }
  }
  for(const [x,z] of [[462,-2232],[559,-2269],[600,-2281],[429,-2241],[364,-2220],[648,-2783],[694,-2790]]){
    k.bench([x+1,z-.24],[x-1,z+.24],.13);
    const p=[x-2.5,z+.7];
    k.tube(p,p,.12,3.54,.079,iron);
    k.tube(p,p,3.5,3.85,.145,0xffe5be,k.lights);
    k.tube(p,p,3.85,3.96,.238,steel);
  }
}
export function ferryLandings(k,night){
  const plants=planting(165792112),buildings=[];
  for(const north of [true,false])stage(k,north?gongping:taitong,north);
  gongpingPavement(k,plants);gongpingHall(k,buildings);taitongHall(k,buildings);
  approachesAndCourt(k,plants);
  const skin=huiBridge(k,buildings),model=k.finish(night,false);
  model.buildings=buildings;
  skin(model);
  const change=plants.install(model),set=model.setNight;
  const pavement=model.group.getObjectByName('花岗岩广场与步道');
  const metal=model.group.getObjectByName('檐口、屋顶与滨江栏杆');
  model.setNight=v=>{
    change(v);set(v);
    pavement.material.emissive.setHex(v?0x40332a:0);
    metal.material.emissive.setHex(v?0x26282a:0);
  };
  model.setNight(night);
  return model;
}
