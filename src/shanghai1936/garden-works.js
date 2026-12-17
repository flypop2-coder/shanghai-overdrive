import * as T from 'three';
import {hall} from './hall.js';
import {stand,basin,gauge,postPositions,pavilions,bandRadius,lawns,survey} from './garden-plan.js';

// The bell-shaped canopy and the looped bed guards follow BL04-06, c.1930.
// https://www.virtualshanghai.net/photos/images?ID=31324
const iron=0x243b37,green=0x365850,copper=0x637b6c,ash=0x7d776c,
 shell=0xdbc495,oak=0x8b5935,dark=0x544638,brass=0xbd934a,pi=Math.PI;
function bandstand(h,night){
 const {box,cyl,ball,rod,quad}=h,[x,z]=stand;
 const polar=(i,r,y,n=8)=>[x+Math.sin(2*pi*(i+.5)/n)*r,y,z+Math.cos(2*pi*(i+.5)/n)*r];
 // Three treads and a timber deck. Eight bays, two open entrances.
 for(let j=0;j<4;j++)for(let i=0;i<8;i++){
  const r=bandRadius+j*.33,y=.6-j*.167,R=j?r-.33:0;
  quad(polar(i,r,y),polar(i+1,r,y),polar(i+1,R,y),polar(i,R,y),j?ash:oak);
  quad(polar(i,r,y),polar(i,r,y-.17),polar(i+1,r,y-.17),polar(i+1,r,y),j?shell:dark);
 }
 for(const [a,b] of postPositions){
  cyl(a,3.15,b,.09,5.1,iron,'paint',8);
  cyl(a,1.02,b,.155,.88,green,'paint',8,.117);
  for(const y of [.7,1.49,4.77,5.31])cyl(a,y,b,.162,.1,brass,'paint',8);
  cyl(a,5.43,b,.129,.383,shell,'paint',8,.31);
 }
 for(let i=0;i<8;i++){
  const rail=(k,y)=>polar(i+k,4.62*Math.cos(pi/8)/Math.cos((k-.5)*pi/4),y);
  if(i!==1&&i!==5){
   for(const y of [.784,1.47])rod(rail(0,y),rail(1,y),.04,iron);
   for(let j=1;j<14;j++)rod(rail(j/14,.795),rail(j/14,1.45),.019,iron,'paint',5);
  }
  for(const s of [0,1]){
   rod(rail(s,4.32),rail(s?.65:.35,5.52),.045,green);
   rod(rail(s,4.73),rail(s?.76:.24,5.49),.025,brass);
  }
  rod(rail(0,5.49),rail(1,5.49),.101,iron);
  const [a,,b]=polar(i,5.42,0);
  ball(a,5.41,b,.146,.21,.146,night?0xffdf9c:shell,night?'glow':'paint');
 }
 const ribs=[[5.96,5.56],[5.96,5.81],[4.47,6.23],[3.46,6.72],[2.72,7.39],
  [2.47,8.36],[2.09,9.04],[1.42,9.72],[.65,10.09],[.09,10.29]];
 for(let i=0;i<24;i++){
  const point=(k,j)=>polar(k,...ribs[j],24);
  for(let j=1;j<ribs.length;j++){
   quad(point(i,j-1),point(i+1,j-1),point(i+1,j),point(i,j),j===1?iron:i%2?green:0x3e5f52);
   if(i%3===1)rod(point(i,j-1),point(i,j),.046,copper,'paint',6);
  }
  rod(point(i,0),point(i+1,0),.047,shell);
 }
 cyl(x,10.467,z,.045,.62,iron,'paint',6);ball(x,10.49,z,.147,.175,.147,brass);
 // Park orchestra at rest. Leave the centre and both sets of stairs usable.
 for(let j=0;j<8;j++){
  const a=(j+.5)*pi/4,u=Math.sin(a),v=Math.cos(a);
  const X=x+u*3.09,Z=z+v*3.09;
  box(X,1.034,Z,.438,.048,.426,oak,'paint',a);
  box(X+.208*u,1.31,Z+.208*v,.444,.178,.034,oak,'paint',a);
  for(const k of [-1,1]){
   const A=X+.173*k*v,B=Z-.173*k*u;
   rod([A+.169*u,.6,B+.169*v],[A+.201*u,1.365,B+.201*v],.023,dark);
   rod([A-.169*u,.6,B-.169*v],[A-.167*u,1.026,B-.167*v],.023,dark);
  }
  const l=X-.662*u,t=Z-.662*v;
  cyl(l,1.058,t,.022,.917,iron,'paint',5);
  cyl(l,.623,t,.159,.044,iron,'paint',7);
  box(l,1.532,t,.527,.33,.033,iron,'paint',a);
  box(l+.022*u,1.542,t+.022*v,.42,.297,.011,shell,'paint',a);
 }
}
function pool(h){
 const [x,z]=basin,{cyl,rod,ball}=h;
 for(const [r,y,up,col] of [[3.21,.035,.267,ash],[3.061,.24,.236,0xb3a888],[3.14,.364,.119,shell]])
  cyl(x,y,z,r,up,col,'paint',32);
 cyl(x,.43,z,2.844,.026,0x46726e,'water',32);
 cyl(x,.624,z,.64,.367,ash,'paint',12,.39);
 cyl(x,1.408,z,.071,1.47,green,'paint',8);
 cyl(x,2.02,z,.85,.345,copper,'paint',12,.119);
 ball(x,2.244,z,.087,.111,.087,brass);
 for(let i=0;i<12;i++){
  const a=i*pi/6,u=Math.sin(a),v=Math.cos(a);
  const pt=t=>[x+u*(.1+t*1.64),2.26+1.51*t-3.32*t*t,z+v*(.1+t*1.64)];
  for(let j=0;j<7;j++)rod(pt(j/7),pt((j+1)/7),.018,0x97b8ad,'water',4);
  const [l,y,t]=pt(1);
  ball(l,y,t,.166,.026,.166,0x91b4ab,'water',8);
 }
}
function shelter(h,night,[[x,z],w,d,a],index){
 const {box,cyl,rod,quad}=h,u=Math.cos(a),v=Math.sin(a);
 const pos=(l,y,t)=>[x+l*u+t*v,y,z-l*v+t*u];
 const b=(l,y,t,W,H,D,c,m)=>box(...pos(l,y,t),W,H,D,c,m,a);
 b(0,.09,0,w,.35,d,ash);
 const open=index===1||index===4;
 for(const s of [-1,1]){
  for(const k of [-1,1])b(s*(w/2-.15),1.71,k*(d/2-.17),.16,3.08,.16,green);
  if(!open){
   b(s*(w/2-.1),1.628,0,.15,2.81,d-.43,0x996149);
   b(0,.723,s*d/2,w-.44,.951,.157,oak);
   b(0,2.134,s*d/2,w-.43,1.81,.068,night?0xe7ae67:0x334747,night?'glow':'paint');
   for(let j=-5;j<=5;j++)b(j*(w-.44)/10,2.118,s*d/2,.078,1.92,.133,iron);
   b(0,2.494,s*d/2,w,.092,.183,green);
  }
  const A=w/2+.41,B=d/2+.44;
  quad(pos(-A,3,s*B),pos(A,3,s*B),pos(w*.19,4.4,0),pos(-w*.19,4.4,0),green);
  quad(pos(s*A,3,-B),pos(s*A,3,B),pos(s*w*.19,4.4,0),pos(s*w*.19,4.4,0),copper);
  for(const k of [-1,1])rod(pos(s*A,3,k*B),pos(s*w*.19,4.4,0),.072,iron);
  b(0,2.938,s*B,w+.916,.19,.126,shell);
 }
 b(0,4.45,0,w*.473,.116,.184,iron);
 cyl(x,4.702,z,.078,.63,brass,'paint',6);
 if(index===0)h.sign(...pos(0,2.701,-d/2-.178),w*.791,.459,'PUBLIC  GARDEN',shell,green,a+pi);
}

export function bench(h,x,z,a){
 const u=Math.cos(a),v=Math.sin(a);
 const pt=(l,y,d)=>[x+l*u+d*v,y,z-l*v+d*u];
 for(let i=0;i<5;i++)h.box(...pt(0,.445,i*.105-.214),2.109,.059,.09,oak,'paint',a);
 for(let i=0;i<3;i++)h.box(...pt(0,.647+i*.138,-.247-.023*i),2.107,.113,.047,oak,'paint',a);
 for(const s of [-.78,.78]){
  h.rod(pt(s,-.089,-.14),pt(s,.977,-.31),.039,iron);
  h.rod(pt(s,-.089,.19),pt(s,.685,.205),.044,green);
  h.rod(pt(s,.667,-.278),pt(s,.667,.224),.037,green);
  h.rod(pt(s,.405,-.214),pt(s,.405,.251),.043,iron);
 }
}
export function globe(h,x,z,night){
 h.cyl(x,.344,z,.172,.834,iron,'paint',8,.106);
 h.cyl(x,2.12,z,.069,2.98,green,'paint',8,.049);
 h.cyl(x,3.525,z,.139,.198,brass,'paint',8,.183);
 h.ball(x,3.804,z,.233,.284,.233,night?0xffdf9a:0xf0ebd9,night?'glow':'paint');
 h.cyl(x,4.088,z,.192,.117,iron,'paint',8,.028);
}
function planting(h){
 const {rod,ball}=h;
 for(const [i,p] of lawns.entries()){
  for(let j=0;j<p.length;j+=2){
   const x=p[j],z=p[j+1],k=(j+2)%p.length,dx=p[k]-x,dz=p[k+1]-z,len=Math.hypot(dx,dz);
   if(i>=8){
    const n=Math.ceil(len/.81);
    for(let m=0;m<n;m++){
     const a=x+dx*m/n,b=z+dz*m/n;
     ball(a,.129,b,.447,.205,.447,[0x425329,0x485731,0x4e602f,0x485535][(m+j)%4],'paint',6);
    }
   }else if(i===2||i===3){
    rod([x,.27,z],[x+dx,.27,z+dz],.018,iron,'paint',4);
    const n=Math.ceil(len/1.22);
    for(let m=0;m<n;m++){
     const pt=(t,y)=>[x+dx*(m+t)/n,y,z+dz*(m+t)/n];
     rod(pt(0,-.093),pt(0,.33),.022,iron,'paint',4);
     rod(pt(0,.33),pt(.2,.527),.014,iron,'paint',4);
     rod(pt(.2,.527),pt(.8,.527),.014,iron,'paint',4);
     rod(pt(.8,.527),pt(1,.33),.014,iron,'paint',4);
    }
   }
  }
 }
 for(const [u,v,n,r] of [[949,831,18,4.35],[1266,789,15,3.89],[847,1062,11,2.13],[1082,1171,9,1.36]]){
  const [x,z]=survey(u,v);
  h.cyl(x,-.021,z,r+.1,.164,ash,'paint',24);
  h.cyl(x,.083,z,r,.094,0x494627,'paint',24);
  for(let i=0;i<n;i++){
   const a=2*pi*i/n;
   ball(x+Math.sin(a)*r*.74,.264,z+Math.cos(a)*r*.74,r*.21,.325,r*.21,i%2?0x646331:0x4c5c33,'paint',7);
  }
  h.cyl(x,.146,z,r*.49,.068,0x516131,'paint',16);
 }
}
// Two levels of suspended chain between granite coping and iron posts.
// Use the water mask rather than drawing a second embankment inside it.
function riverChain(h,x,z,X,Z){
 const n=Math.ceil(Math.hypot(X-x,Z-z)/3.45);
 for(let j=0;j<n;j++){
  const pt=(t,y)=>[x+(X-x)*(j+t)/n,y,z+(Z-z)*(j+t)/n];
  h.rod(pt(0,-.141),pt(0,1.153),.075,iron,'paint',7);
  h.ball(...pt(0,1.152),.114,.114,.114,brass,'paint',7);
  for(const y of [.547,1.036]){
   const f=t=>pt(t,y-.79*t*(1-t));
   for(let m=0;m<4;m++)h.rod(f(m/4),f((m+1)/4),.025,iron,'paint',4);
  }
 }
}
// The frame and staff are an interpretation of the narrow access walk and
// circular outer station marked TIDE GAUGE on drawing 22902.
function gaugeWalk(h){
 const [[x,z],[X,Z]]=gauge,dx=X-x,dz=Z-z,len=Math.hypot(dx,dz);
 const yaw=Math.atan2(dx,dz),pt=(k,t,y)=>[x+t*dx+k*dz/len,y,z+t*dz-k*dx/len];
 for(let i=0;i<55;i++)h.box(...pt(0,(i+.5)/55,.43),1.27,.149,len/55-.016,oak,'paint',yaw);
 for(const k of [-.59,.59]){
  for(let i=0;i<=9;i++)h.rod(pt(k,i/9,-.52),pt(k,i/9,1.43),.047,iron);
  h.rod(pt(k,0,1.42),pt(k,1,1.42),.026,brass);
  h.rod(pt(k,0,.335),pt(k,1,.335),.082,iron);
 }
 h.cyl(X,1.14,Z,.746,3.47,iron,'paint',14);
 h.cyl(X,3.16,Z,.846,.643,copper,'paint',14,.147);
 for(let j=0;j<21;j++)h.box(...pt(0,1-.754/len,.12+j*.123),j%5?.204:.36,.12,.055,j%2?0xb33f28:shell,'paint',yaw);
}
export function parkWorks(scene,night,shore){
 const h=hall(new Map([['paint',new T.MeshLambertMaterial()],
  ['water',new T.MeshStandardMaterial({roughness:.189,metalness:.26})]]));
 bandstand(h,night);pool(h);planting(h);gaugeWalk(h);
 pavilions.forEach((p,i)=>shelter(h,night,p,i));
 for(const [u,v,angle] of [[624,1094,pi/2],[802,1167,pi/2],[989,1259,pi/2],[1158,1270,pi],
  [1014,1044,-1.11],[1112,984,-1.11],[1117,858,2],[866,958,-.42],[442,982,1.19],
  [791,930,1.69],[706,1039,-1.37],[1243,984,-1.61],[1238,868,2.16]])bench(h,...survey(u,v),angle);
 for(const p of [[427,811],[612,826],[896,829],[979,805],[1144,751],[1212,800],[1355,799],
  [1074,1015],[1243,1110],[1005,1276],[789,1165],[612,1092],[397,996],[625,966],[839,956]])
  globe(h,...survey(...p),night);
 for(const p of shore)riverChain(h,...p);
 // Separate front walk, iron fence and carriage entrance of the consulate.
 for(const [a,b,X,Z] of [[-1015,-1931,-1021,-1967],[-1021,-1967,-1041,-2008],[-1046,-2019,-1055,-2035]]){
  const n=Math.ceil(Math.hypot(X-a,Z-b)/.38);
  for(const y of [.29,1.466,1.677])h.rod([a,y,b],[X,y,Z],.052,iron,'paint',5);
  for(let i=0;i<n;i++){
   const x=a+(X-a)*i/n,z=b+(Z-b)*i/n;
   h.cyl(x,.852,z,.023,1.96,iron,'paint',4);
   if(i%10===0){h.box(x,.874,z,.41,2,.41,ash);h.box(x,1.87,z,.51,.153,.51,shell);}
  }
 }
 for(const [x,z] of [[-1041,-2008],[-1046,-2019]]){
  h.box(x,1.43,z,1.19,3.05,1.19,0x98513a);
  h.box(x,2.98,z,1.41,.224,1.41,shell);
  h.ball(x,3.34,z,.319,.319,.319,shell);
 }
 h.finish();h.root.name='外滩公园 · 1936 年五月园图';
 h.root.traverse(o=>{if(o.isMesh&&!o.material.isMeshBasicMaterial)o.castShadow=o.receiveShadow=true;});
 scene.add(h.root);
 return (x,z)=>{h.root.visible=(x-stand[0])**2+(z-stand[1])**2<533**2;};
}

// Share the same set of benches and lamps but cull each approach independently.
export function gardenWalks(scene,gates,night){
 const surfaces=new Map([['paint',new T.MeshLambertMaterial()]]);
 const models=[];
 for(const {label,x,z,u,v,walk} of gates){
  if(label==='顾家宅公园')continue;
  const h=hall(surfaces);
  for(const [i,[a,b,yaw]] of walk.seats.entries()){
   bench(h,a,b,yaw);
   if(i%3===0)globe(h,a+u*1.81,b+v*1.81,night);
  }
  for(const [i,p] of walk.beds.entries()){
   const cx=(p[0]+p[4])/2,cz=(p[1]+p[5])/2;
   for(let k=0;k<4;k++){
    const a=p[k*2],b=p[k*2+1],dx=p[(k*2+2)%8]-a,dz=p[(k*2+3)%8]-b;
    const n=Math.ceil(Math.hypot(dx,dz)/.794);
    for(let j=0;j<n;j++)h.ball(a+j*dx/n,.138,b+j*dz/n,.46,.223,.455,0x3f512b,'paint',6);
   }
   for(let k=0;k<64;k++){
    const a=k*pi/32,r=1.95+.582*Math.cos(a*4);
    const l=r*Math.cos(a),d=r*1.326*Math.sin(a);
    const X=cx+d*u+l*v,Z=cz+d*v-l*u;
    h.ball(X,.067,Z,.278,.126,.26,0x616639,'paint',6);
    h.ball(X,.183,Z,.091,.079,.09,i%3===1?0xd29845:0x963e31,'paint',6);
   }
   for(let k=0;k<3;k++)h.ball(cx,.23+.332*k,cz,.72-k*.176,.365,.72-k*.176,0x46542e,'paint',8);
  }
  h.finish();h.root.name=label+' · 园路';scene.add(h.root);
  models.push({x,z,root:h.root});
 }
 return (x,z)=>{for(const a of models)a.root.visible=(a.x-x)**2+(a.z-z)**2<470**2;};
}
