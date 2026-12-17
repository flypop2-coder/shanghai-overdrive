import {circle,edges,frame,mix,pt} from './pujiang-detail.js';
import {halls,portBridge,portPath,terraceStairs,tower,towerPath,westBank} from './pujiang-sites.js';
import {linear} from './city-geometry.js';

export const portTrees=[
  [-438,-2408,8,6.5],[-449,-2400,7,5],[-456,-2405,7.6,5.2],[-451,-2414,6.5,5],
  [-464,-2428,8,6],[-457,-2424,7,6.4],[-427,-2418,8,6],[-418,-2412,8,6],
  [-405,-2422,7,4.6],[-393,-2433,8,5],[-412,-2439,7,5.5],[-431,-2445,8,6],
  [-492,-2396,6.4,4.8],[-488,-2378,6.7,6],[-510,-2398,6.2,5.5],[-515,-2388,7.4,6],
  [-502,-2370,8.2,6.5],[-516,-2364,8,5.6],[-528,-2354,7.1,5.5],
];

function beacon(k){
  const {solid,lights,beam,block,tube,face,box,tuft,floor,walls}=k;
  const phase=.21,cream=0xeeeae0,iron=0x434948;
  const row=(r,y)=>circle(tower,r,8,phase).map(p=>pt(p,y));
  function shell(r,R,y,Y,col,batch=k.beaconWall){
    const a=row(r,y),b=row(R,Y);
    edges(a,(u,v,i)=>batch.quad(u,v,b[(i+1)%8],b[i],linear(col)));
  }
  shell(1.85,1.85,.1,.47,0xb6afa0);
  for(let i=0;i<8;i++)shell(1.77-i*.05625,1.77-(i+1)*.05625,.47+i*1.05,.47+(i+1)*1.05,cream);
  const base=circle(tower,1.8,8,phase);
  edges(base,(a,b,i)=>face(walls,a,b,.11,8.9,cream));
  // Recessed louvres, shallow horizontal joints and a canted masonry cap.
  for(let j=0;j<31;j++){
    const y=.59+j*.267,r=1.77-(y-.47)*.45/8.4+.004;
    shell(r,r-.0006,y,y+.012,0xc9c5bc);
  }
  for(const y of [1.91,6.11]){
    const w=circle(tower,1.81-(y-.47)*.45/8.4,8,phase);
    edges(w,(a,b,i)=>{
      if(i%2!==0)return;
      const f=frame(a,b),c=f.lengthM/2;
      face(k.solid,f(c-.21),f(c+.21),y,.89,0x563d2c);
      for(let j=0;j<8;j++)beam(f(c-.206),f(c+.206),y+.06+j*.102,.046,.042,0x9b7350);
    });
  }
  const door=frame(base[4],base[5]),d=door.lengthM/2;
  face(solid,door(d-.39),door(d+.39),.21,1.98,0x594332);
  for(let i=0;i<7;i++)beam(door(d-.38+i*.11),door(d-.28+i*.11),.21,.028,1.91,0x886043);
  shell(1.32,1.61,8.87,9.27,0xe6dfd1);
  shell(1.61,1.61,9.27,9.57,cream);
  block(circle(tower,1.69,8,phase),9.57,.16,0xe7e4d9,k.beaconWall);
  const ledge=circle(tower,1.56,8,phase);
  edges(ledge,(a,b)=>{
    box(a,9.68,.068,.068,.97,iron);
    for(const h of [9.95,10.23,10.59])tube(a,b,h,h,.022,iron);
    tube(a,b,9.56,9.56,.026,0xffdb89,lights);
  });
  const ring=circle(tower,.77,8,phase);
  edges(ring,(a,b)=>{
    box(a,9.68,.054,.054,1.93,iron);
    for(const y of [9.84,11.45])tube(a,b,y,y,.055,iron);
  });
  block(circle(tower,.47,16),10.13,1.07,0xffdb80,lights);
  shell(.92,.92,11.44,11.57,cream);
  for(let i=0;i<7;i++){
    const a=i*Math.PI/14,b=(i+1)*Math.PI/14;
    shell(.92*Math.cos(a),.92*Math.cos(b),11.57+.78*Math.sin(a),11.57+.78*Math.sin(b),0xeae8d9);
  }
  box(tower,12.32,.056,.056,.64,iron);
  const bed=circle(tower,4.36,40).map(([x,z])=>[x,z-.64]);
  block(bed,.18,.14,0x7d8c4c);
  for(let i=0;i<62;i++){
    const t=i*2.4,r=2.15+1.74*((i*17)%61)/61;
    const p=[tower[0]+r*Math.cos(t),tower[1]-.38+r*Math.sin(t)];
    tuft(p,.31,.47,.45+.14*Math.cos(i),[0x415f31,0x557634,0x64793b][i%3]);
    for(let j=0;j<3;j++){
      const q=[p[0]+.21*Math.cos(j*2),p[1]+.22*Math.sin(j*2)];
      tuft(q,.66,.118,.135,[0xebcaca,0xcb4563,0xf6ede6,0x99346a][(i+j)%4],5);
    }
  }
  // Summer bedding around the lantern and the two narrow approach beds.
  // Cluster the small blooms at different heights above a continuous leaf mass.
  for(let i=0;i<390;i++){
    const angle=i*2.39996,r=2.5+(i*139%389)/235;
    const p=[tower[0]+Math.sin(angle)*r,tower[1]-.44+Math.cos(angle)*r];
    const base=.56+(i*17%23)*.011;
    const q=[p[0]+.05*Math.sin(i),p[1]+.052*Math.cos(i)];
    tube(p,q,.36,base,.014,0x476333,k.foliage,3);
    for(let j=0;j<3;j++){
      const t=i+j*2.09;
      k.foliage.tri(pt(q,base-.1),pt([q[0]+Math.cos(t)*.1,q[1]+Math.sin(t)*.1],base+.053),
        pt([q[0]+Math.cos(t+.61)*.073,q[1]+Math.sin(t+.61)*.073],base+.024),linear(0x65862c));
    }
    const tone=[0xe74e82,0xfaaacc,0xe4ddea,0xb91e56,0xa064ac][i%5];
    const bud=circle(q,.082,6,i);
    edges(bud,(a,b,j)=>k.foliage.tri(pt(q,base-.058),pt(a,base+.039*(j%2)),pt(b,base+.039*((j+1)%2)),linear(tone)));
  }
  floor(circle(tower,4.47,40).map(([x,z])=>[x,z-.64]),.213,0xb2b2a6);
}

function warehouse(k,[id,height,ring],index){
  const {brick,stone,face,floor,beam,box,glass,lights}=k;
  const frameColour=0xe6d5bf;
  const levels=4,base=8.62,interval=(height-base-.83)/levels;
  edges(ring,(a,b,i)=>{
    const f=frame(a,b),l=f.lengthM,n=Math.max(5,Math.round(l/4.05));
    // Wide limestone base. Three different bays follow the individual plots.
    face(stone,a,b,-.57,base+.57,0xe0d4be,4.9);
    face(brick,a,b,base,height-base,0xfbf7ea,2.24);
    // Three bands of grey brick, articulated with warm brick pilasters.
    face(stone,f(0,.015),f(l,.015),base+.08,interval*3-.2,0xa6a8a3,1.83);
    for(let j=1;j<=3;j++)beam(f(0,.065),f(l,.065),base+j*interval-.26,.161,.307,0xc07855);
    for(let j=0;j<=n;j++){
      const u=j*l/n;
      face(brick,f(u-.34,.055),f(u+.34,.055),base,interval*3.12,0xfff8f4,2.21);
    }
    for(const [y,d,h] of [[.17,.21,.39],[base-.19,.48,.36],[height-.92,.43,.22],[height-.43,.74,.36]])
      beam(f(0,.08),f(l,.08),y,d,h,frameColour);
    for(let j=0;j<levels;j++){
      const y=base+j*interval;
      if(j===2||j===3)beam(f(0,.02),f(l,.02),y-.15,.23,.16,0xcaab8e);
      for(let u=0;u<n;u++){
        const center=l*(u+.5)/n,w=Math.min(l/n*.48,j===3?1.78:1.60);
        const r=center-w*.5,s=center+w*.5,h=interval*.65;
        const lower=y+.61,top=lower+h;
        if(!i&&index===1&&j<1&&Math.abs(center-l/2)<6)continue;
        face((u*7+j*11+index)%5<2?glass:k.solid,f(r,.052),f(s,.052),lower,h,0x31434b);
        for(const x of [r,center,s])beam(f(x-.042,.112),f(x+.042,.112),lower,.12,h,0x473f38);
        beam(f(r-.1,.12),f(s+.1,.12),lower-.088,.27,.132,0xdecaad);
        beam(f(r,.13),f(s,.13),lower+.69*h,.073,.066,0x453e38);
        {
          let prev;
          for(let m=0;m<=8;m++){
            const angle=Math.PI*m/8;
            const next=pt(f(center-w*.5*Math.cos(angle),.081),top+.35*Math.sin(angle));
            if(prev){
              k.solid.tri(prev,next,pt(f(center,.081),top),linear(0x37464b));
              k.solid.quad(prev,next,[next[0],next[1]+.195,next[2]],[prev[0],prev[1]+.195,prev[2]],linear(0xd7bea0));
            }
            prev=next;
          }
        }
      }
    }
    for(let m=0;m<=n;m++){
      if(m%3!==0&&m!==n)continue;
      const u=m*l/n;
      beam(f(u-.18,.058),f(u+.18,.058),base,.24,height-base-.43,0xbd744e);
      for(const y of [base+.08,height-1.05])beam(f(u-.29,.088),f(u+.29,.088),y,.34,.22,frameColour);
      if(!i)face(lights,f(u-.19,.24),f(u+.19,.24),height-1.14,.08,0xffca77);
    }
    if(i===0){
      for(let j=0;j<n;j++){
        const s=l*j/n;
        face(glass,f(s+.39,.074),f(s+l/n-.39,.074),4.54,3.45,0x3b464a);
        beam(f(s+.31,.126),f(s+l/n-.31,.126),7.96,.29,.35,0xad8852);
        beam(f(s+l/n/2-.05,.127),f(s+l/n/2+.05,.127),4.51,.143,3.56,0x695640);
        beam(f(s-.09,.19),f(s+.12,.19),.14,.43,4.22,0xc8bba6);
      }
      if(index===1){
        const c=l/2;
        face(glass,f(c-6,.074),f(c+6,.074),4.45,6.5,0x344751);
        for(let j=-3;j<=3;j++)box(f(c+j*1.94,.22),4.5,.16,.16,6.5,0x9d8257);
        beam(f(c-7,2.25),f(c+7,2.25),8.61,4.91,.43,0x9c7546);
        beam(f(c-7,4.68),f(c+7,4.68),9.04,.095,.92,0x332f29);
        k.sign(f(c-3.4,4.75),f(c+3.4,4.75),9.15,.7,3);
        k.sign(f(c-3.4,4.75),f(c+3.4,4.75),8.72,.26,4);
      }
    }
  });
  const middle=mix(mix(ring[0],ring[2],.5),mix(ring[1],ring[3],.5),.5);
  const ridge=[mix(middle,mix(ring[0],ring[3],.5),.37),mix(middle,mix(ring[1],ring[2],.5),.37)];
  edges(ring,(a,b,i)=>{
    const r=ridge[i===1||i===2?1:0],s=ridge[i===0||i===1?1:0];
    k.solid.quad(pt(a,height),pt(b,height),pt(s,height+2.9),pt(r,height+2.9),linear(i%2?0x64676a:0x757b7c));
    k.tube(a,r,height,height+3,.13,0xa19e94);
    if(i%2===0)for(let j=1;j<48;j++)k.tube(mix(a,b,j/48),mix(r,s,j/48),height+.018,height+2.935,.028,0x555958,k.solid,4);
  });
  k.tube(...ridge,height+2.92,height+2.92,.18,0x868682);
  floor(ring,.14,0xcfbd9c);
}

const bridgeGrade=([x])=>.18+2.32*Math.sin(Math.PI*Math.min(1,Math.max(0,(x-portBridge[0][0])/52.7)));
function crossing(k){
  const {tube,ribbon,solid,railing}=k;
  const line=[];
  for(let i=1;i<portBridge.length;i++){
    const a=portBridge[i-1],b=portBridge[i];
    for(let j=0;j<10;j++)line.push(mix(a,b,j/10));
  }
  line.push(portBridge.at(-1));
  const edges=ribbon(line,5.72,bridgeGrade,0xe4ded6);
  for(const side of ['left','right']){
    const path=edges.map(e=>e[side]);
    const heights=new Map(edges.map(e=>[e[side],bridgeGrade(e.p)]));
    const y=p=>heights.get(p);
    railing(path,y,1.24,false);
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      solid.quad(pt(a,y(a)),pt(b,y(b)),pt(b,y(b)-.6),pt(a,y(a)-.6),linear(0xbfc2bc));
      tube(a,b,y(a)-.12,y(b)-.12,.041,0xffdc90,k.lights);
    }
  }
  for(const i of [7,23]){
    const {p}=edges[i];k.block(circle(p,.61,14),-.61,bridgeGrade(p)+.28,0x9c9e96);
  }
  ribbon([[-539.1,-2404.8],[-528,-2411],portBridge[0]],5.92,.182,0xdbd6cb);
  ribbon(portPath,5.86,.183,0xe8e4dc);
  ribbon(towerPath,3.6,.183,0xd6c5aa);
}

function platform(k){
  const {face,floor,ribbon,railing,beam,box,solid,lights}=k;
  const bank=[[-731,-2154.5],[-684,-2189],...westBank];
  const land=[[-512,-2423],[-538,-2397],[-590,-2352],[-660,-2309],[-728,-2253]];
  floor([...bank,...land],.119,0xe6e2d8);
  for(let i=1;i<bank.length;i++)face(solid,bank[i-1],bank[i],-1,1.13,0xb0a89e);
  railing(bank,.12);
  const lower=[[-728,-2165],[-684,-2195],[-495,-2326],[-487,-2335],[-480,-2351],[-482,-2366],[-495,-2396],[-505,-2423]];
  ribbon(lower,7.28,.149,0xece4df);
  const top=[[-745,-2200],[-716,-2213],[-681,-2234],[-637,-2262],[-584,-2300],[-541,-2329],[-519,-2342],[-512,-2353],[-511,-2367],[-515,-2376]];
  // Elevated viewing terrace and ground promenade are two independent surfaces.
  const inner=top.map(([x,z],i)=>i<7?[x-12,z-17]:[x-18,z-7]);
  const cut=frame(top[5],top[6]);
  const mid=cut.lengthM/2;
  const lipA=cut(mid-2.78),lipB=cut(mid+2.78);
  const high=4.42;
  floor([...top,...inner.toReversed()],high,0xe0d3c5);
  for(let i=1;i<top.length;i++){
    const a=top[i-1],b=top[i];
    face(k.stone,a,b,.12,high-.12,0xdfd5c8);
    if(i!==6)railing([a,b],high,1.15);
    else{railing([a,lipA],high,1.15);railing([lipB,b],high,1.15);}
    beam(a,b,high-.43,.42,.43,0xe7dfd1);
    const f=frame(a,b),n=Math.ceil(f.lengthM/4.15);
    for(let j=0;j<n;j++){
      const c=(j+.5)*f.lengthM/n;
      box(f(c,.16),.19,.19,.21,3.74,0x857c6c);
      face(lights,f(c-.15,.24),f(c+.15,.24),3.66,.09,0xffde9c);
    }
  }
  // Stone-faced parapet planters and bronze rails line the viewing platform.
  for(let j=1;j<top.length;j++){
    const f=frame(top[j-1],top[j]),n=Math.ceil(f.lengthM/2.62);
    for(let i=0;i<n;i++){
      const a=f.lengthM*i/n,b=f.lengthM*(i+1)/n;
      if(j===6&&a<mid+3.1&&b>mid-3.1)continue;
      beam(f(a,-.29),f(b-.05,-.29),high,.49,.75,0xc8b9a7);
      beam(f(a,-.29),f(b-.05,-.29),high+.75,.44,.24,0x516737);
      for(let h=0;h<5;h++)k.tuft(f(a+(b-a)*(h+.45)/5,-.26),high+.82,.29,.24+.11*Math.sin(i+h),h%2?0x718548:0x475c2a,5);
    }
  }
  for(let i=0;i<2;i++){
    const a=halls[i][2][1],b=halls[i+1][2][0];
    const f=frame(a,b);
    face(k.glass,a,b,4.42,16.5,0x608194);
    for(let j=0;j<6;j++)beam(f(f.lengthM*j/5-.048,.13),f(f.lengthM*j/5+.048,.13),4.37,.15,16.6,0x917e59);
    for(const y of [4.42,8.62,12.2,16.2,20.45]){
      beam(a,b,y,6,.44,0x998572);face(k.glass,a,b,y+.43,3.42,0x455d61);beam(a,b,y+3.85,6,.37,0x9a9185);
      for(let j=0;j<8;j++)box(mix(a,b,j/8),y+.4,.085,.085,3.55,0x635c4b);
    }
  }
  // Terraced return and stairs, meeting the river level path without a lip.
  const stair=terraceStairs;
  const grade=([x])=>high-(high-.154)*Math.min(1,Math.max(0,(x+530)/9.47));
  const step=ribbon(stair,5.5,grade,0xeae1d6);
  const f=frame(...stair);
  for(let j=0;j<32;j++){
    const u=f.lengthM*(j+.5)/32;
    beam(f(u,-2.78),f(u,2.78),.13,f.lengthM/32+.013,grade(f(u))-.096,0xd1c8bc);
  }
  for(const side of ['left','right']){
    const a=step[0][side],b=step[1][side];
    railing([a,b],v=>v===a?high:.154,1.09,false);
  }
  for(let j=0;j<16;j++){
    const a=mix(top[1],top[5],j/16);
    const p=[a[0]-2,a[1]-3];
    box(p,high,.93,.93,.64,0x887561);
    k.tuft(p,high+.61,.57,.82,0x466533);
  }
}

export function hongkouPort(k){
  halls.forEach((h,i)=>warehouse(k,h,i));
  platform(k);
  const {floor,beam,box,tuft,ribbon}=k;
  floor([[-480,-2430],[-464,-2450],[-426,-2454],[-387,-2460],[-372,-2420],[-428,-2380],[-445,-2371.9],[-462,-2384],[-474,-2404]],.131,0xadc095);
  floor([[-463,-2384],[-460,-2400],[-447,-2403],[-414,-2402],[-391,-2422],[-367,-2421],[-433,-2371.5],[-444,-2371.1],[-452,-2374]],.20,0xe7e6e2);
  ribbon([[-386.5,-2459.5],[-392,-2446],[-407,-2429],[-425,-2412],[-439,-2398],[-440,-2383]],5.3,.209,0xdedbd5);
  ribbon([[-472,-2429],[-455,-2429],[-444,-2424],[-443,-2405],[-440,-2392]],3.9,.215,0xdfdad1);
  ribbon([[-457,-2393],[-437,-2397],[-407,-2404],[-369,-2425]],4.21,.221,0xe7e1d4);
  k.railing([[-481,-2416.4],[-475.5,-2402],[-462.8,-2382]],.146);
  crossing(k);beacon(k);
  for(const [a,b] of [[[-458,-2399],[-451,-2394]],[[-429,-2398],[-415,-2404]],[[-467,-2416],[-460,-2425]],[[-428,-2436],[-415,-2439]]]){
    const f=frame(a,b);
    beam(a,b,.16,1.68,.28,0x7c7769);
    for(let j=0;j<Math.round(f.lengthM*2);j++)tuft(f(j/2,.2*Math.cos(j)),.4,.59,.58+.18*Math.cos(j),j%3?0x4f783c:0x859b56);
  }
  for(const [x,z] of [[-452,-2390],[-421,-2395],[-431,-2416],[-458,-2409],[-405,-2422],[-493,-2360],[-535,-2307]]){
    k.bench([x-1.45,z+.72],[x+1.45,z-.72],.209);
    box([x-2,z+1.23],.16,.102,.12,3.32,0x515758);
    k.block(circle([x-2,z+1.23],.134,8),3.48,.33,0xffedcc,k.lights);
    box([x-2,z+1.23],3.81,.31,.31,.064,0x454946);
  }
}
