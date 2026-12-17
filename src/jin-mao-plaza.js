import {axis} from './river-culture-sites.js';
import {circle,edges,frame,len,mix,pt} from './pujiang-detail.js';
import {plots,jin as j,outline} from './tower-sites.js';
import {white,cream,silver,slate,steel,ink,blue,stone,nightLight,
  glass,curtain,facet,loop,sliding,grid,drive,lawn,bollards,dais,cornerSign} from './plaza-details.js';

const bronze=0x988266,brow=0x524f4b,champagne=0xd1b99a;
// The mapped porticoes stop at the outer arch over the drive, independent
// of the corner fins and vertical setbacks of the tower model.
function portico(k,r,f,L,caption,english,side){
  const bottom=8.62,peak=11.58;
  const arch=(i,v,dy=0)=>{
    const a=-.903+i*.112875;
    return pt(f(10.59*Math.sin(a),v),peak-10.59*(1-Math.cos(a))*.66+dy);
  };
  const light=(a,b,d,col,batch=k.solid)=>k.tube([a[0],a[2]],[b[0],b[2]],a[1],b[1],d,col,batch);
  for(let i=0;i<16;i++){
    const a=arch(i,29.58),b=arch(i+1,29.58),c=arch(i+1,L),d=arch(i,L);
    facet(r.mirror,a,b,c,d,i>6&&i<9?0x48525a:0x90a5a4);
    facet(k.solid,arch(i,L,-.17),arch(i+1,L,-.17),arch(i+1,L,.46),arch(i,L,.46),silver);
    for(const h of [-.14,.22,.42])light(arch(i,L+.08,h),arch(i+1,L+.08,h),.059,h===.22?nightLight:brow,h===.22?k.lights:k.solid);
    for(let v=30;v<L;v+=1.72){
      light(arch(i,v,-.1),arch(i+1,v,-.1),.135,0x677074);
      if(i<6||i>9)light(arch(i,v,-.252),arch(i+1,v,-.252),.055,nightLight,k.lights);
    }
    if(!(i%2))light(a,d,.065,brow);
  }
  k.beam(f(0,29.5),f(0,L-.1),10.23,3.23,1.16,slate);
  // The dark central spine has a ribbed soffit. Perforated trusses
  // rise just above the glazing and return onto the granite supports.
  k.beam(f(0,30.9),f(0,L-.36),10.196,2.85,.04,0x413933);
  for(let v=31.08;v<L-.37;v+=.444)
    k.beam(f(-1.36,v),f(1.36,v),10.136,.055,.063,0x746960);
  for(let i=0;i<16;i++){
    const a=arch(i,L,.59),b=arch(i+1,L,1.19);
    light(a,b,.047,steel);
    light(arch(i,L,1.19),arch(i+1,L,.59),.047,steel);
    light(arch(i,L,1.19),b,.089,slate);
    for(let s of [0,.5])light(arch(i+s,L,.46),arch(i+s,L,1.21),.039,steel);
  }
  for(let side of [-1,1]){
    const u=side*7.66,v=L-1.76;
    k.beam(f(side*8.15,29.28),f(side*8.15,L),bottom-.98,1.07,1.26,steel);
    for(const [y,H,w,col] of [[.14,.44,2.54,slate],[.58,2.66,2.12,0x928c83],[3.24,.28,2.34,brow],
      [3.52,3.29,1.97,0xc5b395],[6.81,.32,2.25,brow],[7.13,.4,2.43,steel],[7.53,.69,2.72,bronze]]){
      k.beam(f(u-w/2,v),f(u+w/2,v),y,w,H,col);
    }
    for(let y of [1.29,2.56,4.37,5.85])
      k.beam(f(u-1.089,v),f(u+1.089,v),y,2.18,.081,brow);
    const seal=f(u,v+1.076);
    k.tube(seal,f(u,v+1.14),1.99,1.99,.42,bronze,k.solid,18);
    for(let t=0;t<18;t++){
      const a=t*Math.PI/9,b=a+Math.PI/9;
      k.tube(f(u+.395*Math.cos(a),v+1.159),f(u+.395*Math.cos(b),v+1.159),
        1.99+.395*Math.sin(a),1.99+.395*Math.sin(b),.037,champagne);
    }
    for(let a of [0,Math.PI/2,Math.PI,-Math.PI/2]){
      const p=(s,d)=>f(u+s*Math.cos(a)-d*Math.sin(a),v+d*Math.cos(a)+s*Math.sin(a));
      for(let t of [-1,1]){
        const vertex=p(t*.64,1.009);
        for(let y of [3.73,6.63])k.tube(vertex,p(0,1.015),5.17,y,.043,nightLight,k.lights);
      }
      for(let x of [-.84,-.73,.73,.84])k.tube(p(x,1),p(x,1),3.53,6.81,.046,bronze);
    }
    const returns=[7.63,10.04,11.82,13.61,15.4,17.19,18.98,20.77,22.56,24.35,26.59];
    const skin=(i,d=0)=>f(side*returns[i],(i===0||i>8?29.91:i<3||i===8?30.51:31.14)+d);
    for(let i=0;i<returns.length;i++){
      const a=skin(i),p=skin(i,.25);
      k.tube(p,p,.13,13.754,.088,steel);
      if(i===returns.length-1)break;
      const b=skin(i+1);
      k.face(k.stone,a,b,.145,2.59,0x978e87);
      k.face(k.solid,a,b,2.735,10.89,i%3?0xb2a496:0xa8a198);
      for(let j=0;j<13;j++){
        const h=2.76+j*.898;
        k.beam(a,b,h,.35,.102,0x645a50);
        k.beam(skin(i,.115),skin(i+1,.115),h+.075,.21,.075,0xcebea4);
      }
      k.beam(a,b,1.36,.16,.048,slate);
      k.beam(a,b,.15,.16,.242,ink);
    }
    for(let i=0;i<5;i++){
      const u=side*(5.99+i*.285);
      k.beam(f(u,30.05),f(u,32.75),.16,.254,10.6,bronze);
    }
  }
  // The round, transomed screen hangs behind the inner arch.
  glass(r,f(-7.72,30.2),f(7.72,30.2),.12,14.1,14,7,blue);
  sliding(k,r,(s,d=0)=>f(s,31.1+d),11.4,3.63);
  const ry=7.26;
  for(let i=0;i<44;i++){
    const a=i*Math.PI/22,b=(i+1)*Math.PI/22;
    for(let R of [3.03,3.34]){
      k.tube(f(R*Math.cos(a),30.91),f(R*Math.cos(b),30.91),ry+R*Math.sin(a),ry+R*Math.sin(b),R===3.03?.089:.125,
        R===3.03?nightLight:champagne,R===3.03?k.lights:k.solid);
    }
  }
  for(let i=-4;i<=4;i++){
    const h=Math.sqrt(8.75-i*i*.42);
    k.tube(f(i*.65,30.7),f(i*.65,30.7),ry-h,ry+h,.05,champagne);
    k.beam(f(-h,30.69),f(h,30.69),ry+i*.65,.093,.09,bronze);
  }
  k.beam(f(-5.95,31.4),f(5.95,31.4),3.36,.88,1.07,0x342f2a);
  const half=caption===0?1.73:3.92;
  k.sign(f(-half,31.87),f(half,31.87),3.82,.52,caption);
  k.sign(f(-half,31.87),f(half,31.87),3.475,.246,english);
  if(!side)bollards(k,f(-5,34),f(5,34),7);
}
function podium(k,r,walls){
  const plan=outline(167061959),base=axis(447.97,-1250.66,1,-.03);
  // A transverse barrel-vaulted gallery divides two long skylight banks.
  curtain(k,r,plan,0,21.87,5,0x65717b,1.73);
  walls.push({ring:plan,height:21.87});
  for(const y of [4.82,8.91,13,17.09,21.24]){
    loop(k,plan,y,.36,.73,0xb5ab9d);loop(k,plan,y+.63,.39,.11,0xe2d6bc);
  }
  edges(plan,(a,b)=>{
    const n=Math.floor(len(a,b)/4.3);
    for(let i=0;i<n;i++){
      const p=mix(a,b,i/n);
      k.box(p,.1,.45,.45,21.83,0xb4ae9e);
    }
  });
  const f=base;
  for(let side of [-1,1])for(let i=0;i<(side>0?9:13);i++){
    const v=side*(18.1+4.15*i);
    k.beam(f(-10.1,v),f(10.1,v),21.89,2.46,.32,slate);
    k.beam(f(-9.76,v),f(9.76,v),22.21,1.93,.084,0x496479);
    for(let t of [-.94,.94])k.beam(f(-9.9,v+t),f(9.9,v+t),22.24,.089,.18,white);
  }
  for(let i=0;i<=18;i++){
    const shape=(x,V)=>pt(f(x,14.83*Math.sin(V)),21.97+5.79*Math.cos(V));
    const a=i*Math.PI/18-Math.PI/2,b=a+Math.PI/18;
    if(i<18)facet(r.mirror,shape(-21,a),shape(22,a),shape(22,b),shape(-21,b),0x557083);
    k.beam(f(-21,14.83*Math.sin(a)),f(22,14.83*Math.sin(a)),21.97+5.79*Math.cos(a),.135,.19,steel);
    if(i<18)for(let x=-21;x<=22;x+=4.3){
      const p=shape(x,a),q=shape(x,b);
      k.tube([p[0],p[2]],[q[0],q[2]],p[1]+.14,q[1]+.14,.093,white);
    }
  }
  const path=base.rect(19.23,-9.06,38.64,9.06);
  curtain(k,r,path,5.61,14.96,3,blue);
  k.floor(path,5.6,slate,k.solid);
  walls.push({ring:path,base:5.61,height:14.96});
  const front=axis(428.17,-1250.9,.031,1);
  k.block(front.rect(-14.27,.1,14.27,5.13),5.08,.49,0x6a777c);
  k.sign(front(-9.71,5.18),front(9.71,5.18),5.17,.37,4);
  k.sign(base(-12,62.06),base(13.24,65.7),8.87,1.02,4);
  sliding(k,r,(u,v=0)=>front(u,v+2.3),15.9,4.83);
}
export function jinMaoPlaza({k,r,walls,plants}){
  podium(k,r,walls);
  const center=j(0,0);
  for(let i=0;i<3;i++){
    const f=axis(...center,Math.cos(i*Math.PI/2+.011),-Math.sin(i*Math.PI/2+.011));
    portico(k,r,f,[47,46.35,47.29][i],i===1?2:0,i===1?3:1,i);
    walls.push({ring:f.rect(-26.7,26.06,26.7,30.41),height:13.78});
    for(const s of [-1,1]){
      walls.push({ring:f.rect(s*9.7,30.16,s*24.8,31.34),height:13.78});
      for(let v of [36.2,38,39.8]){
        const p=f(5.32*s,v);
        k.box(p,.184,.355,.355,.087,ink);
        for(const [h,R] of [[.27,.144],[.42,.109],[.57,.078],[.72,.054]])
          k.tube(p,p,h,h+.15,R,h===.57?white:0xe95631,k.solid,8);
      }
    }
  }
  k.floor([[425.6,-1336.41],[455.1,-1326.34],[531,-1311],[568.5,-1290.26],[567.11,-1170.09],
    [420.56,-1180.7],[420.06,-1326.9]],.152,stone);
  for(const id of [961638141,961638144,961638145])k.ribbon(plots[id],3.5,.176,cream);
  drive(k,plots[961638127].slice(1,-1),5.41);
  drive(k,plots[961638128],6.71,.182);
  drive(k,plots[961638129],5.62,.184);
  drive(k,[[517.3,-1180.2],[516.83,-1164.73]],6.18,.186);
  drive(k,plots[961638142].slice(0,-1),5.92,.174);drive(k,plots[961638143],5.7,.179);
  grid(k,j,-24,24,31,75,4,0x655e56,.19,.151);
  grid(k,j,31,51,-24,24,4,0x665f56,.192,.15);
  // The planting and water feature leave a perimeter walk on the south forecourt.
  const island=j.rect(-7.75,53.92,12.84,67.7);
  k.block(island,.165,.29,0x5c5751);
  k.floor(j.rect(-7.34,54.43,12.4,67.18),.47,0x658246,k.solid);
  edges(island,(a,b)=>k.face(k.walls,a,b,.19,.7,stone));
  const p=j(2.44,60.75);
  k.block(circle(p,4.92),.47,.38,0xa1907b);
  k.floor(circle(p,4.53),.87,0x376677,r.mirror);
  for(const v of [-5.31,0,5.31]){
    const a=j(2.44+v,60.75);
    k.tube(a,a,.68,1.24,1.09,slate,k.solid,12);
    for(let b of circle(a,.77,10))k.tube(b,a,1.19,2.47,.067,nightLight,k.lights);
  }
  for(const v of [55.52,65.77])for(let x=-6.14;x<12;x+=2.24){
    const p=j(x,v);plants.leaf(p,.98,1.26,.82,0x547036);
    for(const b of circle(p,1.27,10))plants.bloom(b,.98,.19,0xde425a);
  }
  for(let x of [-30.4,27.8])for(let v of [35,50,65])dais(k,plants,j(x,v),1.75,.46);
  k.floor([[424.42,-1333],[428.12,-1193],[427.08,-1187],[411.07,-1190],[410.74,-1327]],.126,stone);
  k.ribbon([[417.8,-1341],[422.7,-1242],[424.53,-1176.68]],4.67,.156,0x666866);
  k.ribbon([[391,-1251],[406,-1251],[426.6,-1252]],5.56,.172,cream);
  lawn(k,j.rect(29,28,47,33));
  cornerSign(k,[542,-1182],[556,-1182],0,1);
}

