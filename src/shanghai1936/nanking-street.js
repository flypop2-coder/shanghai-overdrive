import * as T from 'three';
import {hall} from './hall.js';
import {cross,newWorld,towerRing,heights,sunRing,passageX} from './nanking-plan.js';
// 1935 plans and elevation sheets; the photographed, simplified parapets
// prevail over the unbuilt triple eaved scheme. North/south World facades
// follow the Huangpu district archive (澎湃新闻 32202122, figures 4,10,11).
const bronze=0x573f30,stone=0xb3a082,trim=0xe5d6b8,pale=0xdbcbae,iron=0x252a29,slate=0x415158,
 bay=0x243438,cocoa=0x653830,brass=0xbd9254,chalk=0xffe8bc,red=0x852720,onyx=0x242625;
const pi=Math.PI,both=[-1,1];

export function kit(){
 const h=hall(new Map([['paint',new T.MeshLambertMaterial({side:T.DoubleSide})],
  ['glow',new T.MeshBasicMaterial({toneMapped:false})]]));
 if(typeof document==='undefined')h.sign=()=>{};
 return h;
}
export function finish(h,name){
 h.finish();h.root.name=name;
 h.root.traverse(o=>{if(o.isMesh){
  o.castShadow=!o.material.isMeshBasicMaterial;o.receiveShadow=true;
 }});
 return h.root;
}
// In this plan the positive normal points outside. Use a common frame
// for the three frontages including their oblique and curved bays.
function face(h,[X,Z],[x,z]){
 const length=Math.hypot(x-X,z-Z),a=(X-x)/length,b=(Z-z)/length;
 const yaw=-Math.atan2(b,a);
 const point=(u,y,v)=>[(x+X)/2+a*u-b*v,y,(z+Z)/2+b*u+a*v];
 return {length,point,
  box(u,y,v,w,t,d,col){h.box(...point(u,y,v),w,t,d,col,'paint',yaw);},
  line(p,q,r,col){h.rod(point(...p),point(...q),r,col,'paint',6);},
  pane(u,y,v,w,t,col,lit=false){h.quad(point(u-w/2,y-t/2,v),point(u+w/2,y-t/2,v),point(u+w/2,y+t/2,v),point(u-w/2,y+t/2,v),col,lit?'glow':'paint');},
  label(u,y,v,w,t,words,fg,bg=null){h.sign(...point(u,y,v),w,t,words,fg,bg,yaw);}
 };
}
export function polygon(h,ring,y,c){
 const points=ring.map(([x,z])=>new T.Vector2(x,z));
 const end=i=>[ring[i][0],y,ring[i][1]];
 for(const [a,b,t] of T.ShapeUtils.triangulateShape(points,[]))h.quad(end(a),end(b),end(t),end(t),c);
}
export function sides(h,ring,build){
 for(let i=0;i<ring.length;i++)build(face(h,ring[i],ring[(i+1)%ring.length]),i);
}
export function glass(w,x,y,z,width,height,lit,k=3){
 w.pane(x,y,z,width+.17,height+.23,iron);
 w.pane(x,y,z+.018,width,height,lit?0xe2b979:slate,lit);
 w.pane(x,y+.34*height,z+.028,width,height*.24,lit?chalk:0x5d6c6b,lit);
 for(let i=1;i<k;i++)w.pane(x+(i/k-.5)*width,y,z+.049,.055,height,iron);
 w.pane(x,y+.205*height,z+.06,width,.073,iron);
 w.box(x,y-height*.5-.106,z+.05,width+.34,.16,.28,stone);
}
export function balusters(w,y,z,width){
 w.box(0,y,z-.455,width,.18,1.1,stone);
 for(const dy of [.18,.785,.886])w.box(0,y+dy,z,width,.044,.047,iron);
 const m=Math.floor(width/.315);
 for(let i=0;i<m;i++)w.pane((i+.5)*width/m-width/2,y+.467,z,.039,.852,iron);
}
export function arch(w,x,y,r,z,glazed){
 for(let i=0;i<12;i++){
  const pt=j=>[x+r*Math.cos(pi*j/12),y+.79*r*Math.sin(pi*j/12),z];
  const a=pt(i),b=pt(i+1);
  w.line(a,b,.102,trim);
  if(i%2===0)w.line([x,y,z],a,.034,iron);
 }
 w.box(x,y,z,r*2.1,.147,.1,stone);
 w.box(x,y+.786*r,z,.244,.37,.21,trim);
 if(glazed)w.pane(x,y+.24*r,z-.075,r*1.51,.487*r,bay);
}
export function door(w,x,y,z,width){
 w.box(x,y*.5,z,width,y,.19,bronze);
 for(const k of both){
  w.pane(x+k*width*.233,y*.56,z+.113,width*.429,y*.762,bay);
  w.box(x+k*.105,y*.412,z+.194,.035,.537,.061,brass);
 }
 for(const a of [.18,.79,.95])w.box(x,y*a,z+.149,width,.04,.053,brass);
}
function storeRow(w,ground,n,night,centre){
 for(let j=0;j<n;j++){
  const span=w.length/n,x=-w.length*.5+(j+.5)*span;
  if(Math.abs(x)<centre)continue;
  glass(w,x,ground*.487,.068,span*.815,ground*.627,night&&j%5!==2);
  w.pane(x,.783,.141,span*.797,.741,j%2?cocoa:bay);
  for(let i=-1;i<=1;i++){
   const s=x+i*span*.206;
   w.box(s,.981,.182,.51,.288,.058,bronze);
   w.pane(s,1.27,.212,.293,.312,[0xb4a67c,0xad7650,0x717856][(i+j+1)%3]);
  }
  w.box(x,ground*.791,.19,span*.895,.073,.21,brass);
 }
}
function arcade(h,q,night){
 const {ring,kind}=q;
 const north=kind==='north',south=kind==='south',jin=kind==='jin';
 const ivory=north?0xccb998:south?0xb09a77:0xdcc9a7,edge=jin?cocoa:stone;
 const main=(north?2:south?1:0);
 const roof=q.h-.48;
 polygon(h,ring,roof,0x796959);
 sides(h,ring,(w,i)=>{
  const front=north?i===2||i===3||i===1:south?i<=2:i===0||i===1||i===4;
  const backView=south&&i>=4&&i<=8;
  const L=w.length,N=Math.max(1,Math.round(L/(north?3.74:4.12)));
  const passage=north&&i===3||south&&i===0;
  const entry=(passageX-w.point(0,0,0)[0])*(north?1:-1);
  const corner=i===main;
  w.box(0,roof*.5-.11,-.17,L+.08,roof+.22,.34,ivory);
  w.box(0,.41,-.04,L,.91,.18,edge);
  for(const y of [4.26,8.61,roof-.16,roof+.11]){
   w.box(0,y,.08,L+.19,.22,.56,edge);
   w.box(0,y+.096,.28,L+.28,.074,.32,trim);
  }
  if(front||backView){
   storeRow(w,4.32,N,night,corner?3:0);
   if(front)balusters(w,4.37,.874,L);
   if(backView||!jin)balusters(w,8.66,backView?1.11:.77,L);
   if(south)balusters(w,roof+.014,.37,L);
   if(north&&front){
    // Small finials and stepped parapets directly over the arched bays.
    for(let j=0;j<=N;j++){
     const x=L*(j/N-.5);
     w.box(x,roof+.28,.1,.546,.69,.53,edge);
     w.box(x,roof+.63,.1,.616,.118,.618,trim);
     w.line([x,roof+.699,.1],[x,roof+.914,.1],.099,trim);
    }
   }
  }
  for(let j=0;j<N;j++){
   const width=L/N,x=(j+.5)*width-L/2;
   for(let k=1;k<=2;k++){
    const y=4.28*k+1.831,lit=night&&(j+2*i+k*7)%5<=1;
    glass(w,x,y,.061,Math.min(width*.56,2.13),2.36,lit,3);
    if(north||backView)arch(w,x,y+1.157,Math.min(width*.3,1.17),.237,true);
    if(jin&&k===2){
     for(const s of both)w.line([x+1.41*s,y+1.296,.28],[x,y+1.947,.28],.086,cocoa);
     w.box(x,y+1.377,.17,2.69,.184,.222,trim);
    }
    if(jin&&k===1||north){
     w.box(x-width*.457,y+.34,.096,.342,4.17,.42,edge);
     for(const off of [-1.12,-.711,.991,1.425])w.box(x-width*.457,y+off,.227,.397,.134,.31,trim);
    }
   }
  }
  if(!front)return;
  if(passage){
   door(w,entry,3.19,.327,4.26);
   w.box(entry,3.276,.804,5.3,.151,1.804,bay);
   w.label(entry,3.767,.39,5.204,.648,north?'界 世 新 海 上':'店 飯 界 世 新',cream,red);
   for(const s of both)w.box(entry+s*2.227,1.638,.351,.144,3.243,.356,brass);
  }
  if(corner){
   door(w,0,3.42,.073,4.31);
   w.label(0,3.862,.41,jin?6.11:5.13,.88,north?'界 世 新':south?'院 劇 后 皇':'社 菜 西 隆 晉',chalk,south?red:bay);
   w.box(0,3.226,1.157,7.31,.154,2.539,0x486459);
   for(const s of both)w.line([s*2.944,3.31,2.23],[s*2.944,4.715,.19],.044,iron);
   if(north){
    w.box(0,14.691,0,7.18,2.31,.244,trim);
    w.label(0,14.8,.18,6.88,2.065,'界 世 新',red);
    for(const s of both)w.line([0,13.344,.32],[s*3.13,15.74,.33],.061,iron);
   }
  }else{
   for(let j=0;j<N;j+=2){
    const x=L*((j+.5)/N-.5),r=L/N*.42;
    if(passage&&Math.abs(x-entry)<4.56)continue;
    w.box(x,3.317,.69,2*r,.158,1.24,j%4?0x997a47:bay);
    for(let n=-3;n<=3;n++)w.pane(x+n*r*.275,3.14,1.32,r*.275,.338,n%2?trim:green);
   }
  }
 });
 if(!south)return;
 polygon(h,towerRing,22.1,0x605247);
 sides(h,towerRing,(w,i)=>{
  const l=w.length;
  w.box(0,17.55,-.099,l,8.71,.226,0xb7a382);
  for(const y of [13.28,17.57,21.71])w.box(0,y,.24,l+.72,.291,.92,trim);
  balusters(w,17.61,.682,l);
  for(let j=-1;j<=1;j++){
   const u=j*l*.319;
   glass(w,u,15.43,.07,2.44,2.83,night&&j!==-1);
   glass(w,u,19.118,.07,2.28,2.06,night&&j===1);
   arch(w,u,20.142,1.247,.204,true);
  }
  if(i===0)w.label(0,21.151,.501,11,.696,'NEW  WORLD',cream,bay);
 });
}
const cream=0xffe8bc,green=0x2a5b4b;
export function cornerBuildings(scene,night){
 let group;
 return (x,z)=>{
  const close=(x-cross.x)**2+(z-cross.z)**2<1000**2;
  if(!group&&close){
   const h=kit();
   for(const q of newWorld)arcade(h,q,night);
   group=finish(h,'虞洽卿路口 · 新世界南北楼与晋隆西菜社');
   group.position.set(cross.x,0,cross.z);group.rotation.y=cross.angle;scene.add(group);
  }
  if(group)group.visible=close;
 };
}

// Principal elevation facing Nanking Road. The broad corner looks out
// diagonally across the tram junction. Three lights per typical bay.
export function sunExterior(night){
 const h=kit(),tile=0xd6c8ac;
 polygon(h,sunRing,38.71,0x877c66);
 sides(h,sunRing,(w,i)=>{
  const back=!i,curve=i>=6&&i<=11,front=i===5,west=i===12;
  const L=w.length,n=Math.max(1,Math.round(L/(back?5.4:4.09))),d=L/n;
  w.box(0,19.36,-.093,L+.077,38.72,.19,tile);
  w.box(0,1.85,.022,L,3.7,.06,onyx);
  if(!back){
   w.box(0,3.52,.951,L+.42,.21,2.036,onyx);
   for(const y of [3.45,3.59])w.box(0,y,1.99,L+.51,.046,.051,night?cream:brass);
   w.box(0,6.04,.092,L+.11,.21,.29,stone);
  }
  for(const y of [33.31,38.61,39.49])w.box(0,y,.076,L+.095,.153,.386,trim);
  w.box(0,39.11,-.101,L+.036,.857,.236,tile);
  for(let k=0;k<n;k++){
   const x=(k+.5)*d-L/2;
   const tower=front&&(k===1||k===n-2)||west&&(k===2||k===n-4)||i===1&&k===n-3;
   const gate=front&&(k===3||k===n-2)||west&&(k===2||k===n-4)||i===1&&(k===2||k===n-3)||i===9;
   if(gate){
    door(w,x,3.3,.162,d-.44);
    const fun=west&&k===n-4;
    w.label(x,3.104,.31,d-.347,.457,fun?'大 新 遊 樂 場':'THE SUN CO.',chalk,onyx);
   }else if(!back){
    glass(w,x,1.829,.098,d-.42,2.58,night);
    for(let j=-1;j<=1;j++){
     const u=x+j*d/4;
     w.box(u,.741,.174,.68,.48,.16,bronze);
     w.pane(u,1.191,.284,.374,.418,[0x725143,0xca8e59,0x56645e][(j+k+1)%3]);
    }
   }
   glass(w,x,4.902,.052,1.63,.788,night&&k%3!==0,2);
   if(tower){
    w.box(x,23.92,.097,d+.18,36.74,.488,tile);
    w.box(x,23.16,.334,d*.6,31.47,.057,bay);
    for(const side of both){
     w.box(x+side*d*.442,24.1,.364,.242,36.81,.484,trim);
     w.pane(x+side*d*.304,23.08,.391,.134,31.75,brass);
    }
    w.box(x,42.528,.162,d+.36,.271,.932,stone);
   }
   for(let f=2;f<=8;f++){
    const y=heights[f],height=heights[f+1]-y;
    const lit=night&&(f<4||f===5||f>5&&i===8||(k*13+f*9+i*7)%11<3);
    const width=tower?d*.482:d*(curve?.754:.69);
    const z=tower?.39:.067;
    glass(w,x,y+height*.536,z,width,height*(tower?.784:f===8?.513:.567),lit,back?2:3);
    if(!back&&!tower)w.pane(x,y+.46,z,width,.37,curve?0x967956:0xb29c77);
   }
   if(back)continue;
   w.box(x-d*.48,22.73,.137,.283,34.076,.339,trim);
   if(curve){
    w.box(x-d*.48,37.739,.248,.196,8.252,.464,stone);
    for(const sign of both)w.box(x-d*.48+sign*.207,38.71,.212,.114,5.37,.282,trim);
   }
   if(tower){
    const text=west&&k===n-4?'大新遊樂場':'大新公司';
    w.box(x,21,.714,2.02,text.length*2.49+.5,.372,onyx);
    for(const [a,ch]of [...text].entries())w.label(x,21+((text.length-1)/2-a)*2.49,.924,1.97,2.38,ch,night?chalk:0xf4db96);
    w.label(x,40.744,.453,d-.73,1.18,'大 新',onyx);
   }
  }
  if(front||west)w.label(0,3.536,2.045,10.412,.742,'大 新 公 司   •   THE SUN CO.',cream,bay);
 });
 h.box(0,40.456,-26.8,27.6,3.5,10.817,stone);
 for(const k of both)h.cyl(k*7.61,40.49,-12.34,4.2,3.56,pale,'paint',32);
 for(const [x,z,n,r]of [[-13,17,6,3.66],[18,20,8,4.589]]){
  for(let j=0;j<n;j++)h.cyl(x+r*Math.sin(2*pi*j/n),40.27,z+r*Math.cos(2*pi*j/n),.138,3.12,red);
  h.cyl(x,41.907,z,r*1.25,.482,green,'paint',n,r*.762);
  h.cyl(x,42.382,z,r*.835,.502,green,'paint',n,.17);
 }
 for(let j=-4;j<=4;j++){
  for(const z of [8.61,13.17])h.box(2.61*j,40.38,z,.177,3.34,.178,bronze);
  h.box(2.61*j,42.014,10.867,.177,.243,6.41,red);
 }
 for(let j=-6;j<=6;j++)h.box(0,42.076,10.873+j*.46,22.314,.076,.093,green);
 return finish(h,'大新公司');
}
