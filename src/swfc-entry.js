import {axis} from './river-culture-sites.js';
import {outline,plots,ringGarden,swfc,swfcWalk} from './tower-sites.js';
import {pt,circle,frame,edges,len,mix} from './pujiang-detail.js';
import {nightLight,steel,slate,white,silver,stone,cream,ink,blue,cyan,glass,curtain,sliding,drive,
  facet,loop,cornerSign,grid,lawn,bollards,dais} from './plaza-details.js';

const bronze=0x514038,ivory=0xd5caba;
function magnet(k,walls){
  // Steel, 17.50 × 12.10 × 1.34 m. The long red pole points up the avenue.
  const f=axis(610.47,-1261.63,-.117,1);
  const p=(angle,outer,d,up=0)=>{
    const rad=outer?6.05:4.71;
    return pt(f(rad*Math.sin(angle),d),6.27-rad*Math.cos(angle)+up);
  };
  const beam=(ap,bp,tint)=>{
    const a=ap(true,.67),b=ap(false,.67),u=ap(true,-.67),v=ap(false,-.67);
    const A=bp(true,.67),B=bp(false,.67),U=bp(true,-.67),V=bp(false,-.67);
    for(const face of [[a,A,B,b],[u,v,V,U],[a,u,U,A],[v,b,B,V]])facet(k.solid,...face,tint);
  };
  for(let sign of [-1,1]){
    const col=sign<0?0xf73b28:0x1076cc;
    const section=(s,h=0)=>(outer,d)=>p(sign*s,outer,d,h);
    for(let i=0;i<18;i++)beam(section(i*Math.PI/36),section((i+1)*Math.PI/36),col);
    const a=section(Math.PI/2),b=section(Math.PI/2,11.45);
    beam(a,b,col);
    facet(k.solid,b(true,.67),b(false,.67),b(false,-.67),b(true,-.67),col);
    const spot=f(sign*3.08,1.37);
    k.tube(spot,spot,.16,.33,.21,nightLight,k.lights);
  }
  const island=circle([0,0],1,38).map(([x,z])=>f(x*11.51,z*6.72));
  k.block(island,.145,.068,0x668347);
  walls.push({ring:f.rect(-4.38,-.68,4.38,.68),height:2.32});
}
function officeEntrance(k,r,f,width=17){
  const u=width/2;
  glass(r,f(-u-3,.17),f(u+4,.17),.14,15.72,13,8,0x607a84);
  for(let i=-5;i<=5;i++){
    const p=f(i*width/10,.28);
    k.tube(p,p,.16,15.64,.051,silver);
  }
  for(let y=.32;y<15.7;y+=1.68)k.beam(f(-u-3,.26),f(u+4,.26),y,.16,.077,steel);
  k.beam(f(-u-2,.15),f(-u+.18,.15),.15,2.13,16.57,ivory);
  for(let y=.15;y<16.5;y+=1.34)k.beam(f(-u-2,1.22),f(-u+.18,1.22),y,.04,.031,0x958a78);
  // Nested dark frames with raked jambs around the two sets of glazing.
  for(let [top,d,offset] of [[11.01,1.37,0],[5.66,2.53,.97]]){
    const l=-u+.14,b=u-offset;
    k.beam(f(l,d/2+.19),f(b,d/2+.19),top,.31+d,.51,bronze);
    const p=f(b,d+.33),q=f(b+.89,d+.33);
    facet(k.solid,pt(p,.11),pt(q,.11),pt(p,top+.51),pt(f(b-.84,d+.33),top+.51),bronze);
    k.face(k.solid,f(b,.11),p,.12,top-.11,bronze);
    k.face(k.lights,f(l,d+.35),f(b-.29,d+.35),top+.018,.047,nightLight);
  }
  k.sign(f(u-6.64,1.43),f(u+.44,1.43),11.62,1.71,10,white);
  const door=(s,v=0)=>f(s-1.1,1.01+v);
  sliding(k,r,door,width-3,4.86);
  k.beam(door(-6,.89),door(6,.89),4.36,1.17,1.34,bronze);
  k.sign(door(-4.27,1.49),door(4.27,1.49),4.72,.677,11,pearl);
  bollards(k,f(-u+.36,5.65),f(-2.17,5.65),3);
  bollards(k,f(1.81,5.65),f(u-.49,5.65),3);
}
const pearl=0xfff3db;
function hotel(k,r){
  const f=axis(655.6,-1127.58,.028,1);
  glass(r,f(-12,.355),f(15,.355),.14,15.31,16,7,0x4c626f);
  k.block(f.rect(-12.8,.13,14.6,8.52),5.38,.647,bronze);
  for(let i=-12;i<=14;i+=1.51){
    k.beam(f(i,.4),f(i,8.6),5.17,.145,.22,steel);
    k.face(k.lights,f(i-.35,8.55),f(i+.35,8.55),5.46,.051,nightLight);
  }
  for(let u of [-10.93,12.01]){
    const p=f(u,7.64);
    k.tube(p,p,.13,5.47,.28,steel);
  }
  sliding(k,r,(s,d=0)=>f(s,1.05+d),9.6,4.86);
  k.sign(f(-4.17,8.56),f(4.17,8.56),5.56,.41,14);
  k.beam(f(-4.8,1.05),f(4.8,1.05),4.19,.61,.91,ink);
  k.sign(f(-2.66,1.377),f(2.66,1.377),4.41,.52,13);
}
function eastGarden({k,r,plants,walls}){
  // Only the low southern return is built up here. The rest of w957451688
  // is predominantly landscaped at street level in the latest imagery.
  const plot=outline(957451688);
  k.floor(plot,.15,0x5a7844,k.solid);
  const pavilion=[[667,-1048],[734,-1069],[747,-1065],[745,-1057],[673,-1032]];
  curtain(k,r,pavilion,.19,5.41,1,cyan);
  walls.push({ring:pavilion,height:5.48});
  k.floor(pavilion,5.49,0x5a7947,k.solid);
  for(let x=668;x<741;x+=2.92){
    const z=-1032-.34*(x-673);
    k.tube([x,z],[x,z],.11,5.41,.092,silver);
    k.beam([x,z+.08],[x+2.92,z-.91],4.81,.46,.56,0x806952);
  }
  const path=ringGarden.slice(0,10);
  k.ribbon(path,4.75,.158,stone);
  k.ribbon([[746,-1068],[753,-1066],[775,-1071],[783,-1078],[796,-1085]],6.26,.176,cream);
  k.ribbon([[660,-1021],[708,-1038],[756,-1052],[782,-1058]],3.38,.167,stone);
  const center=[773.7,-1213.65];
  for(const [R,y,c]of [[16.5,.166,cream],[12.32,.178,0x547c80],[8.26,.189,stone]])
    k.floor(circle(center,R,48),y,c);
  for(let i=0;i<32;i++){
    const a=2*Math.PI*i/32;
    k.beam(center,[center[0]+16*Math.cos(a),center[1]+16*Math.sin(a)],.19,.057,.014,0x9d9e95);
  }
  for(let s of [-1,1])for(let i=0;i<5;i++){
    const a=[774+s*9,-1177+i*18];
    k.bench(a,[a[0],a[1]+2.73],.16);
    for(let b of [-1,1])plants.leaf([a[0]+3*s,a[1]+b*2.66],.64,1.62,.86,0x4b6639);
  }
  // Long paths, short cross-links, planted edges and the utility enclosure
  // between the silver screen and the circular terrace seen in plan.
  k.ribbon([[750,-1177],[766,-1173],[782,-1169],[793,-1161]],2.7,.18,cream);
  k.ribbon([[754,-1104],[773,-1098],[791,-1092]],2.7,.181,cream);
  const core=axis(765,-1166,-.16,-1),shed=core.rect(-9.5,-4.7,8.9,3.7);
  k.block(shed,.18,3.72,0x808981);walls.push({ring:shed,height:3.9});
  for(let i=0;i<11;i++)k.beam(core(i*1.58-8.4,-4.6),core(i*1.58-8.4,3.63),3.92,.7,.19,steel);
  for(let i=0;i<24;i++){
    const p=[789+Math.sin(i*.42)*2.34,-1193+4.14*i];
    plants.leaf(p,.72,1.99,.75,i%2?0x547438:0x607f49,3.61);
    if(i%3===1)for(let q of circle(p,2.51,16))plants.bloom(q,.94,.18,0xecbb67);
    if(i%4===0){
      const a=[p[0]-3,p[1]];
      k.tube(a,a,.137,3.12,.066,slate);
      k.tube(a,a,3.06,3.41,.18,nightLight,k.lights);
    }
  }
  for(let x=674;x<733;x+=4.41)plants.leaf([x,-1041-.324*(x-674)],5.71,1.47,.51,0x598442);
}
export function worldCenter(ctx){
  const {k,r,walls,plants}=ctx;
  const survey=outline(165591946);
  const podium=[...survey.slice(0,24),...survey.slice(27,37),survey[39],...survey.slice(40)];
  curtain(k,r,podium,.08,15.8,4,0x455e66,1.53);
  walls.push({ring:podium,height:15.8});
  for(let i=0;i<=3;i++)loop(k,podium,3.79+i*3.97,.27,.313,steel);
  // Translucent diagonal screen around the upper parts of the events wing.
  for(const i of [13,14,19,20,21,26,27,28]){
    const a=podium[i],b=podium[i+1],L=len(a,b),f=frame(a,b);
    for(let u=0;u<L;u+=2.67){
      const end=Math.min(L,u+2.67);
      const long=(end-u)*1.61;
      for(let j=0;j<2;j++){
        const p=f(u+(end-u)*j/2,.31);
        k.tube(p,p,4.43,15.68,.056,steel);
      }
      for(let y=4.56;y<15.29;y+=4.27)k.tube(f(u,.33),f(end,.33),y,Math.min(15.68,y+long),.078,white);
    }
  }
  // Folded silver roof grid behind the main shaft.
  for(let x=0;x<28;x++){
    const z0=-1146-.088*(x*2.52),z1=-1074-.3*(x*2.52);
    const a=661+2.52*x;
    for(let z=z0;z<z1-4.8;z+=4.97){
      const b=[a,z],c=[a+2.41,z],d=[a+2.41,z+4.8],e=[a,z+4.8];
      const m=[a+1.19,16.87,z+2.41];
      facet(k.solid,pt(b,15.95),pt(c,15.95),m,pt(e,15.95),0xb5bec1);
      facet(k.solid,pt(c,15.95),pt(d,15.95),pt(e,15.95),m,0x6b7e86);
    }
  }
  k.floor([[596.6,-1288.8],[609,-1295],[732,-1247],[742,-1221],[726,-1083],[651,-1041],[622,-1038],
    [612.6,-1083],[599.7,-1142],[596.78,-1251]],.15,stone);
  k.ribbon(swfcWalk,4.31,.163,cream);
  for(let id of [961638138,165986853,165986855])k.ribbon(plots[id],4.31,.163,cream);
  k.ribbon(plots[961638148],3.73,.172,stone);
  k.ribbon([[604,-1290],[620,-1271],[638,-1252],[650,-1235]],3.04,.175,0xc3bbae);
  k.ribbon([[611,-1235],[615,-1138],[615.7,-1116],[631,-1058]],3.24,.17,cream);
  drive(k,plots[167061751],5.5,.187);drive(k,plots[167061741].slice(1),4.98,.185);
  drive(k,plots[167061743].slice(0,-2),4.96,.182);drive(k,plots[167061748].slice(2),4.97,.186);
  for(const id of [167061753,167061758,965081084,965081080,965081078])lawn(k,outline(id));
  grid(k,swfc,-56,-32,-20,20,4,0x999990,.179,.063);
  officeEntrance(k,r,axis(675.45,-1245.98,-.95,-.319));
  officeEntrance(k,r,axis(639.31,-1172.86,.065,1),15.57);
  const deck=frame(survey[5],survey[2]);
  k.beam(deck(-1,.23),deck(12.04,.23),10.21,1.69,.51,steel);
  k.sign(deck(.13,1.11),deck(10.86,1.11),9.67,.451,12,pearl);
  for(let s=.24;s<10.64;s+=1.36){
    k.face(k.glass,deck(s,.39),deck(s+1.36,.39),6.47,3.26,0x8aa5ad);
    k.tube(deck(s,.45),deck(s,.45),6.47,9.73,.047,silver);
  }
  hotel(k,r);
  eastGarden(ctx);
  magnet(k,walls);
  for(let i=0;i<11;i++)plants.leaf([631+i*1.18,-1118.16],.72,1.19,.79,0x48643c);
  for(let i=0;i<3;i++)dais(k,plants,[617,-1198-i*12],1.36,.43);
  cornerSign(k,[622,-1192],[622,-1188],11,12);
}

