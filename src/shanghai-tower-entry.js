import {axis} from './river-culture-sites.js';
import {plots,towerEast,outline} from './tower-sites.js';
import {pt,circle,mix,frame,edges,len} from './pujiang-detail.js';
import {glass,curtain,facet,sliding,drive,loop,lawn,bollards,dais,grid,
  stone,white,silver,steel,slate,nightLight,ink,cream,gold,cyan} from './plaza-details.js';

const pearl=0xe6e2d9,amber=0xd69845,shadow=0xa86823;
const face=axis(393.61,-1064.95,-.043,1);

// The west terrace is recessed into a curved, warm-coloured surround.
// Wrap the top soffit down around each return; keep the middle open to light.
function conference({k,r,walls,plants}){
  const plan=outline(967281057),wing=outline(967281058);
  curtain(k,r,plan,.13,32.54,5,0x627f8a,1.92);
  curtain(k,r,wing,.14,29.82,5,0x628695,1.56);
  walls.push({ring:plan,height:35},{ring:wing,height:30.8});
  const f=face;
  for(let i=0;i<6;i++){
    const y=.93+i*5.37;
    k.beam(f(-42.02,.42),f(.06,.42),y,.51,.226,silver);
  }
  for(let u=-42;u<.12;u+=2.13){
    const p=f(u,.54);
    k.tube(p,p,.17,32.9,.088,steel);
    if(Math.abs(u%6.39)<.4){
      k.tube(p,f(u,2.74),.16,27.21,.23,pearl);
      k.tube(f(u,2.74),f(u,.8),27.21,32.14,.13,steel);
    }
  }
  function curl(a,b,size,back=false){
    const f=frame(a,b),l=f.lengthM;
    const profile=t=>[size*(.71*Math.sin(t)-.15),18+16.96*Math.cos(t)];
    for(let i=0;i<21;i++){
      const [d,y]=profile(i*.149),[e,h]=profile((i+1)*.149);
      const tint=[amber,0xe2ab58,0xdba356,0xd3994c][i%4];
      facet(k.solid,pt(f(0,d),y),pt(f(l,d),y),pt(f(l,e),h),pt(f(0,e),h),tint);
      k.beam(f(0,d),f(l,d),y,.084,.057,shadow);
      for(let v of [0,l])facet(k.solid,pt(f(v,d),y),pt(f(v,e),h),pt(f(v,-1.2),h),pt(f(v,-1.2),y),tint);
    }
    if(back)return;
    for(let d=1;d<l;d+=2.36)k.box(f(d,size*.41),4.33,.063,.074,26.11,shadow);
  }
  curl(f(-41.98,.45),f(-35,.45),4.78);
  curl(f(-7.11,.45),f(0,.45),4.41);
  curl([434.6,-1053.9],[455.2,-1086.7],5.87,true);
  curl([552.12,-1084.7],[545.28,-1103.12],3.23,true);
  const copperRoof=ring=>{
    k.block(ring,32.11,2.76,amber);
    loop(k,ring,34.84,.26,.19,0xf0bd73);
    loop(k,ring,32.18,.23,.19,nightLight);
  };
  copperRoof(plan);k.block(wing,29.33,1.61,amber);
  // Set the north side out in broad limestone blades and a suspended glazing grid.
  for(const i of [7,8,9,10,11,12]){
    const a=plan[i],b=plan[i+1],n=Math.ceil(len(a,b)/4.12);
    const g=frame(a,b);
    for(let j=0;j<n;j++){
      const p=g(j*g.lengthM/n,-.56);
      k.tube(p,p,.19,32.14,.145,pearl);
      for(let h=3;h<31;h+=4.08)k.tube(g(j*g.lengthM/n),p,h-.63,h,.074,steel);
    }
    k.beam(g(0,-.31),g(g.lengthM,-.31),27.16,.91,4.98,amber);
  }
  for(let u of [-39.86,-9.98]){
    const wing=f.rect(u-2.24,.22,u+2.24,2.94);
    k.block(wing,.12,23.77,pearl,k.stone);
    k.block(f.rect(u-2.46,.22,u+2.46,3.41),23.89,1.18,white);
  }
  const entrance=(x,d=0)=>f(-23.31+x,d+1.33);
  sliding(k,r,entrance,13.92,4.87);
  k.beam(f(-31.36,1.41),f(-15.41,1.41),4.46,1.15,1.81,slate);
  k.sign(f(-28.5,2.03),f(-18.12,2.03),5.31,.72,7);
  k.sign(f(-28.53,2.03),f(-18.09,2.03),4.68,.412,8);
  const terrace=[[398,-1103],[411,-1107],[425,-1109.3],[426,-1074],[400,-1076]];
  k.floor(terrace,34.94,0x659252,k.solid);
  for(let v of [-1080,-1102])for(let x=404;x<425;x+=3)plants.leaf([x,v],35.2,1.61,1.02,0x537044);
  for(let i=0;i<14;i++){
    const x=430+1.69*i;
    for(let v=-1109;v< -1066;v+=3.54){
      if(x>449&&v>-1075)continue;
      const tint=(i+Math.round(v/3.54))%3?0x60584e:0xa0794b;
      k.box([x,v],34.89,1.56,3.17,.17,tint);
      k.beam([x-.793,v+1.31],[x+.79,v+1.31],35.03,.34,.19,0xe7bc75);
    }
  }
  k.floor([[375,-1116],[397,-1123],[394,-1062],[375,-1062]],.156,stone);
  grid(k,f,-42,0,.4,14,3.5,0x999896,.171,.075);
  bollards(k,f(-29,4.8),f(-17,4.8),10);
  for(let side of [-1,1])dais(k,plants,entrance(side*9,6.9),1.46,.42);
}

// Fan-shaped stainless ribs over the south forecourt. The outer edge
// doubles back into the facade; the two sides rise from ground anchors.
function fan(k,r){
  const point=(a,t)=>{
    const angle=a*1.433,c=Math.cos(angle),s=Math.sin(angle);
    const x=501+(49.52+t*13.4)*s;
    const z=-1061+(36.81+13.14*t)*c+(1-c)*(5.88+t*6.51);
    const y=(7.84+11.31*(1-t))*Math.max(0,(c-.138)/.862)**.53+3.22*t;
    return [x,y+.81,z];
  };
  const bar=(a,b,w,c,batch)=>k.tube([a[0],a[2]],[b[0],b[2]],a[1],b[1],w,c,batch);
  for(let i=-29;i<29;i++){
    const section=(u,v)=>point((i+u)/29,v);
    for(let h=0;h<4;h++){
      const a=section(0,h/4),b=section(1,h/4),c=section(1,(h+1)/4),d=section(0,(h+1)/4);
      facet(r.panes,a,b,c,d,h%2?0x9dbdc9:0xb0cbd3);
      bar(a,b,h===0?.217:.077,silver);
      bar(a,d,.108,white);
      if(h===3){
        bar(d,c,.196,pearl);
        bar([d[0],d[1]-.21,d[2]],[c[0],c[1]-.21,c[2]],.049,nightLight,k.lights);
      }
    }
    const a=section(0,.73),b=section(1,.73);
    bar(a,b,.303,pearl);
    if(i%2===0)bar(section(0,.05),section(1,.73),.084,silver);
  }
  for(let s of [-1,1]){
    const root=[501+s*59,.15,-1043];
    bar(root,point(s*.82,.72),.54,pearl);
    bar(root,point(s,.99),.39,silver);
  }
  const south=axis(499,-1020.42,1,-.021);
  sliding(k,r,south,17.1);
  k.beam(south(-9.5,.15),south(9.5,.15),4.03,1.06,1.56,ink);
  k.sign(south(-4,.76),south(4,.76),4.74,.69,5,white);
  k.sign(south(-4.39,.76),south(4.39,.76),4.26,.28,6,white);
  for(const s of [-1,1])bollards(k,south(10*s,3.72),south(21*s,2.52),6);
}

export function shanghaiEntry(ctx){
  const {k,r,walls,plants}=ctx;
  // The tower block straddles two terrain cells. Continue the surface out
  // to the north and west kerbs, including the covered service loop below.
  const apron=[[368,-1155],[445,-1147.3],[558,-1131.53],[573,-1124],[584.32,-1081],[601,-1012],
    [580,-989],[514,-992],[380,-981],[368.64,-1058],[361.05,-1135]];
  k.floor(apron,.058,0xbfbcb4);
  k.floor([[375,-1137],[448,-1128],[563,-1116],[574,-1092],[534,-1093],[408,-1088],[375,-1093]],.128,0xb8b5aa);
  k.ribbon([[367,-1148],[395,-1144],[448,-1138],[490,-1132],[536,-1126],[571,-1122]],5.24,.144,stone);
  for(let x=401;x<478;x+=6.16){
    const v=-1136.8+(x-401)*.127;
    k.beam([x,v-4.26],[x-.62,v+4.61],.15,.12,.008,0x858682);
  }
  lawn(k,[[385,-1135],[435,-1129],[456,-1125],[417,-1120],[399,-1113],[389,-1107],[386,-1109]]);
  lawn(k,[[520,-1119],[566,-1113],[576,-1099],[581,-1075],[560,-1071],[550,-1098]]);
  k.ribbon([[397,-1116],[406,-1123],[411,-1127],[418,-1140]],3.8,.217,stone);
  k.bench([425,-1127],[428,-1126.65],.21);
  for(const p of [[435,-1126],[441,-1125],[447,-1124],[577,-1086]])plants.leaf(p,.8,1.87,.82,0x617542);
  conference(ctx);
  fan(k,r);
  const forecourt=[[394,-1062],[441,-1050],[450,-1087],[536,-1094],[589,-1074],[592,-1024],
    [560,-1003],[508,-990],[405,-990],[389,-1018]];
  k.floor(forecourt,.14,0xcac6be);
  k.ribbon(towerEast,5.26,.182,0xd9d5c9);
  k.ribbon([[492,-1113],[488,-1124],[481,-1136]],8.68,.185,stone);
  // Main tower at the mapped north entrance node 8948895828.
  const north=axis(489.81,-1115.83,-.947,-.32);
  sliding(k,r,north,9.92,4.73);
  const canopy=north.rect(-10.15,-.8,10.15,6.2);
  k.block(canopy,5.91,.38,silver);
  for(let i=-10;i<10;i+=1.49)k.beam(north(i,.1),north(i,6.36),5.717,.14,.26,ink);
  for(let x of [-9.11,9.11])k.tube(north(x,4.65),north(x,4.65),.15,5.98,.17,steel);
  k.beam(north(-9.9,5.82),north(9.9,5.82),4.42,.69,1.37,ink);
  k.sign(north(-3.48,6.19),north(3.48,6.19),5.04,.59,5);
  k.sign(north(-3.88,6.19),north(3.88,6.19),4.6,.279,6);
  const east=axis(552.2,-1052.85,-.205,-1);
  sliding(k,r,east,10.87,5.64);
  k.beam(east(-8,1.4),east(8,1.4),5.51,3.93,1.29,slate);
  k.sign(east(-4.41,3.4),east(4.41,3.4),5.74,.84,9,white);
  drive(k,plots[961634149].slice(1).toReversed().concat([[591.62,-1058.5]]),5.97);
  drive(k,plots[961634150],6.71);
  drive(k,plots[961634155],5.83);
  // The continuation of w961634155 to the ring, w961634157, shares the
  // graded pedestrian crossing and kerb ramp modelled in x3-ringside.
  k.ribbon([[371.9,-1067.6],[391.6,-1070.15]],5.49,.188,cream);
  dais(k,plants,[567,-1054.2],5.23,.41);dais(k,plants,[458.06,-997.54],3.36,.38);
  const loopPath=plots[961634158],a=loopPath.slice(0,16),b=loopPath.slice(16,-1).reverse();
  // Curved glazed cover west of the two southern driveways.
  const strip=outline(961634158);
  k.floor(strip,4.24,0x697f89,r.mirror);
  edges(strip,(a,b)=>k.face(k.solid,a,b,3.95,.32,silver));
  for(let i=1;i<13;i++){
    const p=a[i],q=b[i];
    k.beam(p,q,4.25,.23,.14,steel);
    if(i%2===1)for(const s of [.1,.9]){
      const v=mix(p,q,s);k.tube(v,v,.1,4.21,.15,steel);
    }
  }
  walls.push({ring:strip,base:3.93,height:4.39});
  lawn(k,[[469,-1006],[483,-1008],[512,-1009],[537,-1015],[562,-1024],[580,-1018],[571,-997],[550,-995],[493,-995],[467,-990]]);
  for(let u=0;u<5;u++)k.ribbon(circle([501,-1038],24+u*1.55,68).slice(9,27),.32,.188,0x929492,k.solid);
  for(let x of [435,443,528,536,544])dais(k,plants,[x,-1011-(x>505?6:0)],2.16,.38);
}

