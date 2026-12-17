import {courtInset,passages} from './kiangse-plan.js';
// Reconstructed street elevations, not measured surveys. Order of dimensions W,D,H.
// The road is on +Z. East = +X for south-facing buildings, -X for north-facing.
export const sizes={paramount:[40,32,34],dahua:[52,22,25],health:[38,48,44],municipal:[120,96,23],greatworld:[98,82,55.3]};

const {sin,cos,PI:P}=Math, R=P/2, pair=[-1,1],stone='marble',iron='metal',
 light=0xead9b5, wheat=0xd4b993, putty=0xb39372, dark=0x423a37, roof=0x625d54,
 brass=0xc99246, red=0x862f26, spruce=0x285052;
function row(n,L,fn){for(let i=0;i<n;i++)fn(L*((i+.5)/n-.5),i,L/n)}
function col(h,x,z,lo,hi,r,c=light,n=10){
 const d=r*.7;
 h.cyl(x,(lo+hi)/2,z,r,hi-lo-d*2,c,stone,n,.88*r);
 for(let y of [lo+d/2,hi-d/2])h.cyl(x,y,z,1.3*r,d,c,stone,n)
}
function face(h,night,X,Z,A=0){
 const c=cos(A),s=sin(A),pos=(x,y,z)=>[X+x*c+z*s,y,Z+z*c-x*s];
 function b(x,y,z,w,t,d,k=light,m=stone){h.box(...pos(x,y,z),w,t,d,k,m,A)}
 function w(x,y,z,a,t,f='steel',on=(Math.abs(Math.round(7*x+13*y+X+Z))%7<2)){h.window(...pos(x,y,z+.036),a,t,f,A,night&&on)}
 function txt(x,y,z,a,t,str,k=light,bg=null){h.sign(...pos(x,y,z),a,t,str,k,bg,A)}
 function rod(x,y,u,v,z,r,k=light,m=stone){h.rod(pos(x,y,z),pos(u,v,z),r,k,m,6)}
 function column(x,z,...a){const [i,,j]=pos(x,0,z);col(h,i,j,...a)}
 function lamp(x,y,z,r=.18){h.ball(...pos(x,y,z),r,r*1.22,r,night?0xffda82:light,night?'glow':'paint',6)}
 function awning(x,y,z,a,k,d=1.2){
  row(7,a,(u,i,l)=>{
   let f=i%2?light:k,p=x+u-l/2,q=p+l;
   h.quad(pos(p,y,z),pos(q,y,z),pos(q,y-.5,z+d),pos(p,y-.5,z+d),f);
   b(x+u,y-.61,z+d,l,.22,.045,f,'paint')
  })
 }
 return {b,w,txt,rod,column,lamp,pos,awning}
}
// Trace the shell in street order, spanning each roof section back to a
// courtyard, or to the building centre for roofs without a light well.
// An arcade must go all the way through both walls of the perimeter block.
// The street opening and inner opening share an axis, even on a curved corner.
function gateWall(h,f,L,H,c,centre,r){
 for(const [l,u,y]of [[-L/2,centre-r,0],[centre-r,centre+r,5.23],[centre+r,L/2,0]]){
  h.quad(f.pos(l,y,0),f.pos(u,y,0),f.pos(u,H,0),f.pos(l,H,0),c,stone);
 }
}
function shell(h,night,path,H,c,inset,run,openings=false){
 path.forEach(([x,z,n,tag],i)=>{
  let [u,v]=path[(i+1)%path.length],L=Math.hypot(u-x,v-z),
   a=Math.atan2(z-v,u-x),X=(x+u)/2,Z=(z+v)/2;
  const gate=openings&&(tag==='north'?passages[0]:tag==='cut'&&i===9?passages[1]:null);
  const outside=face(h,night,X,Z,a);
  const offset=gate?(gate[0]-X)*cos(a)-(gate[1]-Z)*sin(a):0;
  if(gate)gateWall(h,outside,L,H,c,offset,gate[4]+.11);
  else h.quad([x,0,z],[u,0,v],[u,H,v],[x,H,z],c,stone);
  h.quad([x,H,z],[u,H,v],[u*inset,H,v*inset],[x*inset,H,z*inset],roof);
  if(inset){
   const f=face(h,night,X*inset,Z*inset,a+P);
   const inner=gate?(X*inset-gate[2])*cos(a)-(Z*inset-gate[3])*sin(a):0;
   if(gate){
    const r=gate[4]+.11;
    gateWall(h,f,L*inset,H,putty,inner,r);
    const p=(s,y)=>outside.pos(offset+s*r,y,.17),q=(s,y)=>f.pos(inner-s*r,y,0);
    for(const s of pair)h.quad(p(s,0),q(s,0),q(s,5.26),p(s,5.26),putty,stone);
    h.quad(p(-1,5.23),p(1,5.23),q(1,5.23),q(-1,5.23),0xb7a997);
    for(const k of [.28,.72])h.ball(gate[0]+k*(gate[2]-gate[0]),5.1,gate[1]+k*(gate[3]-gate[1]),.26,.16,.26,night?0xffdd99:light,night?'glow':'paint');
   }else h.quad([u*inset,0,v*inset],[x*inset,0,z*inset],[x*inset,H,z*inset],[u*inset,H,v*inset],putty);
   if(openings){
    for(const y of [5.586,6.082,15.411,16.786,17.374])f.b(0,y,.012,L*inset,y===16.786?.53:.245,y===16.786?.86:.31,light);
    if(gate)for(const side of pair){
     f.b(inner+side*(gate[4]+.288),2.62,.045,.34,5.24,.31,0xcdb797);
     f.lamp(inner+side*(gate[4]+.288),3.37,.278,.181);
    }
   }
   row(Math.floor(L*inset/5),L*inset,(t,j,g)=>{
    for(let y=2.7;y<H-1;y+=4.9)if(y>5||!gate||Math.abs(t-inner)>gate[4]+1.3){
     f.w(t,y,0,2.3,2.8,openings?(y>5?'sash':'arched'):'wood');
     if(openings){
      f.b(t,y-1.48,.081,2.65,.178,.389,light);
      f.b(t,y+1.47,.053,2.536,.135,.249,0xcdb797);
     }
    }
    if(openings&&j%3===0)f.b(t-g*.47,10.795,.046,.412,9.32,.331,0xcdb797);
   })
  }
  run(outside,n,L,tag,i,gate,offset)
 })
}
function roundCorner(x,z,r,count){
 return Array.from({length:count+1},(_,i)=>[x+r*sin(i*R/count),z+r*cos(i*R/count),1,'round'])
}
function roofHut(h,x,z,y,a,t,d,c){
 h.box(x,y+t/2,z,a,t,d,c);
 h.box(x,y+t+.1,z,a+.54,.2,d+.54,roof,iron)
}

// Low iron-and-glass rooflights above deep rooms.
function rooflight(h,x,y,z,w,d){
 h.box(x,y+.13,z,w,.26,d,putty);
 let g=y+.26;
 for(let k of pair){
  h.quad([x-w/2,g,z+k*d/2],[x+w/2,g,z+k*d/2],[x+w/2,g+.84,z],[x-w/2,g+.84,z],0x799090,'glass');
  for(let j=0;j<=6;j++){
   let u=x+(j/6-.5)*w;
   h.rod([u,g,z+k*d/2],[u,g+.84,z],.063,dark,iron,5)
  }
  let u=x+k*w/2,v=[u,g+.84,z];
  h.quad([u,g,z-d/2],[u,g,z+d/2],v,v,putty)
 }
 h.box(x,g+.86,z,w+.1,.11,.16,dark,iron)
}
export const designs={
 // 極司非而路 × 愚園路. Ballroom wing on Jessfield, hotel on Yuyuen.
 // https://www.shjinganlib.net/JaImpressionHistoryContent.aspx?ColumnNameEn=HISTORICBUILDINGS&id=4616
 // https://www.culture-shock-shanghai.com/blog/the-hottest-dance-floors-of-shanghai-s-golden-age
 paramount(h,night){
  const ochre=0xc39669,ivory=0xf0d9b1,teal=0x386564,
   neon=night?'glow':iron,gold=night?0xffcc6b:brass,
   path=[[-19.4,15.4,7,'hotel'],...roundCorner(10,6,9.4,5),[19.4,-15.4,10],[-19.4,-15.4,7]];
  path[6]=[19.4,6,5,'hall'];
  shell(h,night,path,16.8,ochre,0,({b,w,txt,column,lamp,rod},n,L,tag,i)=>{
   b(0,.32,.02,L,.64,.16,dark);
   b(0,4.3,.045,L,.8,.28,teal);
   b(0,16.65,.05,L,.34,.43,ivory);
   if(!tag){
    row(n,L,x=>{for(let y of [2.5,6.7,10.4,14.1])w(x,y,0,2.2,2.45,'steel')});
    return
   }
   let curve=tag==='round';
   row(n,L,(x,j,g)=>{
    w(x,2.07,.08,g-.7,3.65,curve?'door':'shop',true);
    if(curve){
     w(0,10.8,0,1.85,10.1,'steel',true);
     for(let u of pair)b(.96*u,10.8,.13,.075,10.3,.14,gold,neon)
    }else{
     const hall=tag==='hall';
     b(x,10.2,.018,g*.68,10.52,.17,hall?0x995c42:0xb57951,'brick');
     for(let y of [6.5,10.1,13.7]){
      w(x,y,.107,g*.59,hall?3.1:2.4,'steel',hall||j%3===0);
      b(x,y-1.32,.15,g*.66,.17,.28,ivory)
     }
     if(!hall)for(let y of [8.3,11.9,15.55]){
      rod(x-.74,y,x,y+.35,.19,.072,ivory);rod(x+.74,y,x,y+.35,.19,.072,ivory)
     }
    }
    let q=x-g/2+.15;
    b(q,10.75,.09,.56,12.6,.52,ivory);
    b(q,11.15,.37,.26,12.2,.12,wheat);
    b(q,10.95,.452,.077,11.66,.09,gold,neon);
    lamp(q,3.2,.26);
    if(j===0||curve)b(q,16.96,.14,.75,.37,.56,ivory)
   });
   if(curve){
    // Curved marquee and golden horizontal neon bands.
    b(0,4.06,.46,L+.29,.68,1.3,red,iron);
    for(let y of [3.75,4.31])b(0,y,1.13,L+.355,.085,.07,gold,neon);
    b(0,17.12,-.32,L,.65,.81,wheat)
   } else {
    b(0,4.83,.25,L,.22,.63,ivory);
    b(0,4.96,.58,L,.055,.08,gold,neon);
    txt(0,4.28,.22,tag==='hall'?9:7,.72,tag==='hall'?'PARAMOUNT BALLROOM':'店飯大門樂百',ivory)
   }
  });
  // Corner crest, faceted glazed beacon with setbacks.
  const f=face(h,night,10,6,P/4);
  f.b(0,5,9.55,8.5,1.5,.6,red,iron);
  f.b(0,4.12,9.82,9,.88,1.72,teal,iron);
  f.txt(0,5.1,9.88,6.15,1.15,'門  樂  百',0xffdf86);
  f.txt(0,4.15,10.71,8,.8,'P A R A M O U N T',light);
  row(11,8.6,x=>f.lamp(x,3.68,10.46,.095));
  for(let [y,t,r,k] of [[17.29,.98,8.7,ochre],[17.96,.36,8.95,ivory],[18.85,1.42,7.45,ochre],[19.74,.36,7.8,ivory],[20.42,1,5.44,teal],[21.12,.4,5.69,brass],[26.3,9.96,4.54,night?0xffc278:0x91a3a0],[31.58,.6,4.84,teal],[32.36,.96,3.68,ochre],[33.42,1.16,2.85,teal]]){
   h.cyl(10,y,6,r,t,k,y===26.3?night?'glow':'glass':stone,24)
  }
  for(let j=0;j<24;j++){
   let a=j*P/12;
   h.box(10+4.54*sin(a),26.28,6+4.54*cos(a),.13,10,.13,teal,iron,a)
  }
  for(let j=1;j<13;j++)h.cyl(10,21.27+j*.77,6,4.6,.105,teal,iron,24);
  for(let t of pair)for(let j=0;j<3;j++)f.b(t*(4.93+j*.71),19,5.26,.51,5.66-j*1.31,.82,ivory);
  rooflight(h,-6,16.8,7,8.1,3.9);
  rooflight(h,9,16.8,-8,8.3,5.9);
  roofHut(h,-13,-7,16.8,6.8,2.6,7,ochre);
  for(let z of [-10,-5])h.cyl(-13,20.1,z,.34,1.4,roof,iron,10)
 },
 // Majestic Apartments: five-storey front block, lane under the apartments,
 // white horizontal aprons, brown brick end bays. 1936 tenants, not later DD's.
 // https://fgj.sh.gov.cn/yxlsjzcs/20200331/2447d47b3e2947bfba7c64ed04a758a7.html
 // https://www.sohu.com/a/280383939_804162
 // https://magazeta.com/arc-majectis-apartments/ (The Builder, 1933)
 dahua(h,night){
  const cocoa=0x734634, milk=0xe7dfcd, end=0x85543c;
  h.box(0,12.38,0,50.8,15.76,19.8,cocoa,'brick');
  h.box(0,20.36,0,51.34,.2,20.4,milk);
  h.box(0,20.52,0,50.8,.12,19.86,roof);
  for(let k of pair){
   h.box(13.95*k,2.25,0,22.9,4.5,19.4,0x68564a,stone);
   let {b,w,txt,awning,lamp}=face(h,night,0,k*9.9,k<0?P:0);
   // Wide aprons and a dark recessed frame below each bank of casements.
   for(let j=0;j<4;j++){
    let y=6.85+3.72*j;
    b(0,y-1.28,.09,41,1.45,.32,milk);
    b(0,y-.58,.24,41.3,.15,.24,0xafa58f);
    b(0,y+.45,.018,40.86,2.05,.055,0x433b34);
    row(10,40.5,(x,i,g)=>{
     w(x,y+.45,.05,3.38,1.95,k>0?'steel':'sash');
     if(i)b(x-g/2,y+.44,.11,.35,2.06,.27,milk)
    });
    for(let t of pair){
     w(t*22.94,y+.4,.254,2.84,2.12,'steel');
     b(t*22.94,y-.73,.35,3.05,.15,.31,milk)
    }
   }
   b(0,19.81,.14,41.2,.89,.38,milk);
   b(0,4.72,.08,51,.38,.53,milk);
   for(let t of pair){
    b(t*22.98,12.74,.08,4.87,15.71,.34,end,'brick');
    b(t*22.98,20.68,.02,4.97,.17,.63,milk);
    row(5,22.7,(u,i,g)=>{
     let x=u+t*13.96;
     b(x-g/2+.12,2.25,.009,.29,4.5,.66,0xa99275);
     w(x,1.87,-.176,4.03,3.42,k<0?'factory':i===2?'door':'shop');
     if(k>0)awning(x,3.58,-.17,4.21,t<0?spruce:red,1.53)
    });
    b(t*2.53,2.3,.06,.51,4.6,.74,0x82684c);
    lamp(t*2.55,3.1,.49,.23);
    if(k>0)txt(t*13.96,4.05,.37,12,.78,t>0?'CAFÉ  LEINEMANN':'SALON   DU   NORD',milk,t>0?red:spruce)
   }
   if(k>0){
    b(0,4.75,.42,5.84,1.18,.32,dark,iron);
    txt(0,4.96,.6,3.25,.59,'寓公華大',0xffd491);
    txt(0,4.41,.6,5.5,.44,'MAJESTIC APARTMENTS')
   }
   const s=face(h,night,k*25.4,0,k*R);
   row(4,19,(x,i)=>{
    s.w(x,2.4,0,2.13,2.3,'wood');
    for(let j=0;j<4;j++)s.w(x,7.3+3.72*j,0,2.22,2.05)
   });
   s.b(0,4.68,0,19.75,.36,.49,milk);
   for(let z of [-6,5])h.window(2.45*k,2.1,z,2.3,4,'door',-k*R,night);
   roofHut(h,16*k,-4,20.58,6.8,3.1,6.4,milk);
   for(let j of [-1,0,1])h.window(16*k+j*1.8,22.1,-.76,1.25,1.36,'steel',0,night&&k>0);
   for(let d of [-2,2])h.cyl(16*k+d,24.44,-6,.32,1.12,dark,iron,8)
  }
  rooflight(h,0,20.58,-3,12,4.1);
  for(let z of [-7,-2,3,8])h.ball(0,4.33,z,.38,.21,.38,night?0xffde86:milk,night?'glow':'paint',8)
 },

 // China United Assurance Society, 34 Bubbling Well Rd. I-plan, double
 // height portico, two-storey clock pavilion and gilt dome before Pacific Hotel.
 // https://www.virtualshanghai.net/Photos/Images?ID=15112
 // https://www.meet-in-shanghai.net/cn/shanghai-cultural-relics-protection-unit/huaan-life-insurance-company-golden-gate-hotel-157936/
 // https://magazine.sinosafe.com.cn/?p=8292
 health(h,night){
  const sand=0xcbb08a, warm=0xead6b1, gate=0xad987e,
   path=[[-18.45,23,2],[-10,23,0],[-10,21.3,5,'entry'],[10,21.3,0],[10,23,2],[18.45,23,3],[18.45,10,2],[9.1,10,6],[9.1,-10,2],[18.45,-10,3],[18.45,-23,10],[-18.45,-23,3],[-18.45,-10,2],[-9.1,-10,6],[-9.1,10,2],[-18.45,10,3]];
  // Split the I-plan into three roofs to leave the two side courts clear.
  for(let [z,d,a] of [[0,20,18.2],[-16.5,13,36.9],[15.65,11.3,36.9]])h.box(0,15.85,z,a,31.7,d,sand);
  for(let k of pair)h.box(k*14.225,15.85,22.15,8.45,31.7,1.7,sand);
  path.forEach(([x,z,n,tag],i)=>{
   let [u,v]=path[(i+1)%path.length],L=Math.hypot(x-u,z-v),a=Math.atan2(z-v,u-x);
   let {b,w,txt,rod,lamp,column}=face(h,night,(x+u)/2,(z+v)/2,a);
   b(0,4.67,.038,L,9.34,.23,gate);
   b(0,.47,.17,L,.92,.29,dark);
   for(let [y,d] of [[9.1,.63],[9.62,.35],[25.28,.39],[31.52,.76],[31.94,1.07]])b(0,y,.06,L,d*.59,d,warm);
   row(n,L,(t,j,g)=>{
    if(!tag)w(t,4.66,.16,g*.64,7.24,'arched');
    for(let l=0;l<5;l++){
     let y=11.34+3.12*l;
     w(t,y,0,g*.52,2.1,'sash');
     b(t,y-1.12,.094,g*.64,.19,.28,warm)
    }
    w(t,27.06,0,g*.59,2.74,'arched');w(t,29.99,0,g*.49,1.64,'sash');
    b(t-g*.43,28.3,.06,.36,5.8,.28,warm);
    b(t,31.04,.14,.52,.46,.34,warm);
    if(i<5){
     b(t,25.88,.175,.69,.52,.29,putty);
     if(!tag){
      for(let p of pair)b(t+p*g*.36,4.67,.15,.31,7.8,.36,warm);
      b(t,8.51,.24,.65,.61,.46,warm)
     }
    }
   });
   if(!tag)return;
   row(6,22.2,t=>column(t,1.25,.24,8.95,.46,warm,14));
   row(5,18.5,t=>{
    w(t,2.14,.155,3.22,3.94,'door',true);
    w(t,6.76,.16,3.14,3.6,'french',true);
    b(t,4.38,.29,3.2,.35,.5,putty)
   });
   for(let i=0;i<4;i++)b(0,.075+i*.15,1.36-i*.23,20.34,.15,3.4-i*.46,warm);
   b(0,9.01,1.01,20.32,.97,2.5,sand);
   b(0,9.66,1.05,20.75,.34,2.78,warm);
   txt(0,9.03,2.28,15.74,.72,'CHINA UNITED ASSURANCE SOCIETY',dark);
   b(0,4.29,1.32,9,.41,2.95,spruce,iron);
   b(0,4.96,2.61,7.65,1,.39,spruce,iron);
   txt(0,4.93,2.83,7.51,.94,'樓 大 安 華',0xfbe2a2,spruce);
   for(let k of pair){
    lamp(k*5.62,3.22,1.79,.37);
    b(k*9.42,17.51,.125,.81,15.71,.35,warm);
    rod(k*9.41,10.3,k*9.41,24.73,.37,.12,putty)
   }
  });
  // Ring columns, a projecting clock with hands, gilded shell and finial.
  for(let [y,r,t,k] of [[32.39,5.2,.66,warm],[35.6,4.93,.81,sand],[36.18,4.7,.34,warm],[39.06,3.69,.48,warm],[39.42,3.53,.24,brass]]){
   h.cyl(0,y,15,r,t,k,stone,20)
  }
  for(let [lo,hi,r] of [[32.7,35.3,4.32],[36.33,38.83,3.13]]){
   h.cyl(0,(lo+hi)/2,15,r*.65,hi-lo,dark,'glass',12);
   for(let j=0;j<12;j++){let a=(j+.5)*P/6;col(h,r*sin(a),15+r*cos(a),lo,hi,.26,warm,8)}
  }
  h.rod([0,35.6,19.2],[0,35.6,20.45],1.23,brass,iron,24);
  h.rod([0,35.6,20.45],[0,35.6,20.52],1.01,light,night?'glow':'paint',24);
  for(let j=0;j<12;j++)h.box(.86*sin(j*P/6),35.6+.86*cos(j*P/6),20.55,.092,.12,.075,dark);
  for(let p of [[-.53,35.94,20.6],[.56,36.09,20.6]])h.rod([0,35.6,20.6],p,.064,dark,iron,6);
  for(let j=0;j<8;j++){
   let a=R*j/8,b=a+R/8;
   h.cyl(0,39.51+1.82*(sin(a)+sin(b)),15,3.34*cos(a),3.64*(sin(b)-sin(a)),brass,iron,20,Math.max(.065,3.34*cos(b)))
  }
  h.cyl(0,43.37,15,.18,.76,brass,iron,8);
  h.ball(0,43.69,15,.31,.31,.31,brass,iron);
  rooflight(h,0,31.7,-1.4,10,6.3);
  for(let k of pair)roofHut(h,k*9,-16,31.7,6.2,2.43,7.1,sand)
 },
 // Municipal Council, Hankow/Kiangse. Three full storeys, corner attics:
 // completion of a continuous fourth storey dates from 1938.
 // https://www.hpcbristol.sjtu.edu.cn/visual/yo-s24
 // https://m.thepaper.cn/newsDetail_forward_17496757
 // https://sghexport.shobserver.com/html/baijiahao/2021/04/12/405900.html
 municipal(h,night){
  const granite=0xa99e8e,pale=0xd8ccb5,ash=0xbeb09b,X=-59,Z=46.8;
  // Concave carriage porch at the northeast; shorter cut at Foochow Rd.
  const arc=(n,r,dir)=>Array.from({length:n},(_,i)=>{
   let t=(dir>0?i:n-i)*R/n;
   return [X+r*sin(t),dir*(Z-r*cos(t)),1,dir>0?'porch':'cut']
  });
  const path=[...arc(5,15,1),[-44,Z,19,'north'],[59,Z,17],[59,-Z,20],...arc(3,10,-1),[X,-Z+10,13,'east']];
  shell(h,night,path,17.35,ash,courtInset,({b,w,rod,column,txt,lamp,pos},n,L,tag,i,gate,offset)=>{
   const primary=tag==='porch',front=tag==='north',busy=primary||front||tag==='east',arc=primary||tag==='cut';
   function base(y,z,t,d,c){
    if(!gate){b(0,y,z,L,t,d,c);return;}
    for(const s of pair){
     const width=L/2-offset*s-gate[4]-.11;
     if(width>.01)b((L-width)*s/2,y,z,width,t,d,c);
    }
   }
   base(2.9,.021,5.8,.24,granite);
   base(.42,.055,.33,.69,pale);
   for(let y of [5.41,6.21,15.63,16.28,17.39])
    b(0,y,.055,L,y===16.28?.56:.33,y===16.28?1.29:.69,pale);
   if(!arc)for(let j=1;j<9;j++)base(.45+j*.55,.15,.046,.065,0x736d62);
   row(n,L,(x,j,g)=>{
    let door=primary||tag==='cut'||front&&j===8;
    if(!gate||Math.abs(x-offset)>gate[4]){
     w(x,2.81,.195,g*(door?.74:.58),door?5.16:4.1,door?'door':'arched',door);
     b(x,4.94,.24,.63,.73,.28,pale);
    }
    w(x,8.58,0,2.31,3.42,'sash');
    b(x,6.79,.094,2.78,.25,.53,pale);
    w(x,13.55,0,2.21,2.71,'sash');
    b(x,12.11,.11,2.64,.24,.48,pale);
    b(x,10.46,.1,2.88,.23,.58,pale);
    if(busy){
     // Alternating segmental and peaked pediments above the piano nobile.
     const flat=(i+j)%2?.64:.03;
     if(flat>.1)rod(x-flat,11.16,x+flat,11.16,.313,.133,pale);
     for(let k of pair){
      rod(x+1.44*k,10.56,x+flat*k,11.16,.31,.135,pale);
      let a=pos(x,10.54,.194);
      h.quad(a,pos(x+1.4*k,10.54,.194),pos(x+flat*k,11.14,.194),pos(x,11.14,.194),granite)
     }
     column(x-g*.445,.208,6.34,15.55,.392,pale,8);
     b(x-g*.445,15.35,.15,1.12,.42,.97,pale);
     b(x-g*.445,2.97,.151,.81,4.78,.42,ash)
    }else b(x-g*.443,10.92,.09,.69,8.85,.38,pale);
    if(front&&j===8){
     for(let k of pair){
      for(let d of [2.56,3.62])column(x+k*d,.91,.22,5.44,.41,pale);
      lamp(x+k*2.49,3.39,1.29,.28)
     }
     b(x,5.76,.49,9.04,.86,2.17,pale);
     txt(x,5.78,1.61,7.34,.66,'SHANGHAI MUNICIPAL COUNCIL',dark)
    }
   });
   if(primary){
    b(0,5.75,1.11,L,.75,2.86,ash);
    b(0,6.18,1.06,L,.23,3.19,pale);
    if(i<4){
     let q=L/2-.38;
     b(q,2.7,1.86,.84,5.4,.84,granite);
     for(let t of pair)for(let d of pair)column(q+.412*t,1.86+.412*d,0,5.42,.277,pale,8);
     lamp(q,3.7,2.59,.24)
    }
    if(i===2)txt(0,5.79,2.57,4.21,.63,'局 部 工',dark)
   }
  },true);
  h.box(0,-.036,0,112,.15,89,0x948777);
  for(let i=-6;i<=6;i++)h.box(i*5.8,.041,0,.047,.011,61,0x675f56);
  for(let i=-5;i<=5;i++)h.box(0,.04,i*5.8,76,.011,.047,0x675f56);
  for(const s of pair){
   h.box(5,1.71,-5+13*s,3.12,3.42,.23,0x553c2e,'wood');
   for(const x of [-1,1])h.box(5+x*1.68,1.78,-5+13*s,.26,3.56,.32,light,stone);
   h.box(5,3.44,-5+13*s,3.94,.31,1.21,putty);
  }
  // Roof offices with dormers and slate hips; internal drill hall.
  for(let [x,z,a,yaw] of [[-29,38,25,0],[42,38,26,0],[42,-38,26,P],[-50,-18,24,-R]]){
   let f=face(h,night,x,z,yaw);
   f.b(0,18.43,0,a,2.16,13,granite);
   for(let s of pair)for(let j=0;j<2;j++){
    const u=j?6.53:a/2,v=j?4.78:a/2-2.3,
     p=(k,m,q)=>j?f.pos(s*m,q,k):f.pos(k,q,s*m);
    h.quad(p(-u,j?a/2:6.53,19.51),p(u,j?a/2:6.53,19.51),
     p(v,j?a/2-2.3:4.78,22.1),p(-v,j?a/2-2.3:4.78,22.1),0x595957,iron)
   }
   f.b(0,22.2,0,a-4.57,.2,9.6,roof);
   row(5,a-2,t=>{
    f.b(t,19.16,6.17,2.77,3.37,1.25,pale);
    f.w(t,19.11,6.82,1.98,2.46,'arched');
    f.b(t,20.89,6.11,2.97,.21,1.6,roof,iron)
   });
   f.b(a*.25,22.65,1.6,1.28,.7,1.5,granite)
  }
  for(let k of pair){
   rooflight(h,49,17.35,12*k,11.9,5.7);
   rooflight(h,k*16,17.35,-38,13.4,5.3)
  }
  h.box(5,4.53,-5,40,9.06,26,putty,'brick');
  for(let s of pair)h.quad([-15.5,9.06,-5+s*13.6],[25.5,9.06,-5+s*13.6],[25.5,13.61,-5],[-15.5,13.61,-5],roof,iron);
  for(let k of pair){
   let f=face(h,night,5,-5+13*k,k<0?P:0);
   row(8,39,x=>{
    f.w(x,5,0,3.3,5,'factory');
    f.b(x,2.42,.095,3.722,.198,.395,light);
    f.b(x,7.63,.097,3.627,.237,.331,putty);
    f.b(x-2.324,4.49,.049,.415,8.97,.293,0x97664c,'brick');
   });
   f.b(0,8.944,.083,40.371,.301,.544,light);
   let v=[5+20*k,13.61,-5];
   h.quad([5+20*k,9.06,-18],[5+20*k,9.06,8],v,v,putty,'brick')
  }
 },

 // Grand Monde / Great World, rebuilt corner and street theatres.
 // https://www.virtualshanghai.net/Photos/Images?ID=32815
 // https://m.thepaper.cn/newsDetail_forward_5716286
 // https://m.thepaper.cn/baijiahao_12229420
 greatworld(h,night){
  const custard=0xe2c080,plaster=0xffe4b0,jade=0x1e615c,
   edge=night?0xffce6b:brass, neon=night?'glow':iron,
   path=[[-48,40,13,'avenue'],...roundCorner(35,27,13,5),[48,-40,17],[-48,-40,15]];
  path[6]=[48,27,11,'rue'];
  shell(h,night,path,17.51,custard,.54,({b,w,txt,rod,column,lamp,awning},n,L,tag,i)=>{
   let arc=tag==='round',outside=!!tag;
   for(let y of [.36,4.76,9.14,13.22,17.4])b(0,y,.045,L,.39,.72,plaster);
   row(n,L,(x,j,g)=>{
    if(!outside){
     for(let l=0;l<4;l++)w(x,2.64+l*4.22,0,2.8,2.92,l===0?'factory':'wood');
     return
    }
    w(x,2.08,0,g*.82,3.92,arc?'door':'shop',true);
    for(let y of [6.93,11.21,15.23]){
     w(x,y,0,g*.715,3.35,y>14?'arched':'french',true);
     b(x,y-1.21,.62,g,.85,.19,plaster);
     b(x,y-.795,.614,g,.105,.29,red,iron);
     if(!arc){
      for(let a of [-1,0,1])b(x+a*g*.242,y-1.22,.724,g*.201,.5,.076,wheat);
      b(x-g*.459,y,.29,.53,4.16,.72,plaster)
     }
    }
    if(arc){
     column(x-g*.44,.44,.12,16.98,.38,plaster);
     b(x,4.37,.6,g+.36,.91,1.42,red,iron);
     lamp(x,3.93,1.12,.177)
    }else{
     b(x-g*.456,2.28,.11,.66,4.56,.83,red);
     lamp(x-g*.456,3.52,.59,.26);
     awning(x,3.61,.12,g-.8,j%2?red:jade,1.05)
    }
   });
   if(!outside)return;
   b(0,17.97,-.29,L,.85,.78,plaster);
   b(0,18.49,-.23,L,.2,.93,jade,iron);
   if(arc)return;
   b(0,4.38,.275,L,.89,.68,red);
   b(0,4.88,.65,L,.113,.12,edge,neon);
   // Painted hoardings fitted to the balcony fronts.
   let side=tag==='avenue',p=side?L*.174:-L*.171;
   b(p,9.33,.88,20.32,3.49,.32,side?red:jade,iron);
   for(let s of pair)b(p,9.33+s*1.53,1.072,20.02,.126,.114,edge,neon);
   txt(p,9.37,1.07,18.66,2.76,side?'界 世 大 記 榮':'THE GREAT WORLD',plaster);
   let q=-p*1.52;
   b(q,10.67,.84,4.44,11.56,.4,jade);
   for(let k of pair)b(q+2.05*k,10.67,1.08,.136,11.34,.13,edge,neon);
   for(let y of [7.5,10.67,13.84]){
    hRing(rod,q,y,1.09,1.33)
   }
   function hRing(r,x,y,z,s){
    for(let k of pair)for(let d of pair)r(x+k*s,y,x,y+d*s,z,.135,edge,neon)
   }
  });
  // Independent ticket office on the avenue in the former east entrance.
  // https://m.thepaper.cn/newsDetail_forward_5485344
  const stage=face(h,night,-32.45,40);
  stage.b(0,7.282,1.021,17.152,5.315,.347,red,iron);
  stage.txt(0,7.522,1.218,15.503,2.793,'臺 舞 共 記 榮',light);
  for(const s of pair)stage.b(0,7.311+s*2.424,1.227,17.111,.098,.124,edge,neon);
  stage.b(0,4.219,1.052,17.588,.593,1.895,jade,iron);
  for(let k=-4;k<=4;k++)stage.lamp(k*1.89,3.881,1.767,.173);
  stage.b(0,1.596,1.014,2.132,3.185,1.564,jade,iron);
  stage.w(0,1.762,1.806,1.688,1.109,'wood',true);
  stage.txt(0,2.771,1.835,1.881,.592,'處 票 售',light);
  let f=face(h,night,35,27,P/4);
  f.b(0,5.29,12.78,11.84,1.25,2.12,jade,iron);
  f.b(0,4.5,13.02,12.45,.37,2.72,red,iron);
  f.txt(0,5.27,13.88,11.5,1.11,"GREAT WORLD S'HAI",plaster);
  row(16,11.85,x=>f.lamp(x,4.31,14.23,.14));
  f.b(0,11.17,13.39,7.36,9.88,.43,red,iron);
  for(let k of pair){
   f.b(3.46*k,11.17,13.63,.16,9.56,.12,edge,neon);
   f.b(0,11.17+4.69*k,13.63,6.9,.12,.12,edge,neon)
  }
  f.txt(0,12.58,13.675,6.41,4.11,'界世大',0xffda80);
  f.txt(0,8.84,13.675,6.02,2.16,'場 藝 遊',plaster);
  // Twelve freestanding columns, paired at each angle of a six-sided lantern.
  function ring(y,t,r,c=plaster,m=stone,n=6,rt=r){h.cyl(35,y,27,r,t,c,m,n,rt)}
  ring(18.15,1.3,11.68);
  ring(18.97,.34,12,jade);
  ring(19.54,.8,10.91,custard);
  for(let [lo,hi,r] of [[19.94,26.52,9.95],[27.9,33.25,8.42],[34.63,39.51,6.94],[40.89,44.9,5.42],[46.28,49.8,3.82]]){
   ring(hi+.26,.52,r+.74,plaster);
   ring(hi+.63,.22,r+.98,edge,neon);
   ring(hi+1.06,.64,r+.52,custard);
   for(let j=0;j<6;j++){
    let a=j*P/3;
    for(let k of pair){
     let u=a+k*.091,q=r*.922;
     col(h,35+sin(u)*q,27+cos(u)*q,lo,hi,r*.054,plaster,7)
    }
    let v=a+P/6,l=face(h,night,35,27,v);
    l.b(0,lo+.35,r*.811,r*.77,.69,.22,custard);
    l.b(0,lo+.73,r*.815,r*.81,.11,.29,red,iron);
    l.lamp(0,hi-.32,r*.82,.23);
    for(let k of pair)l.rod(k*r*.38,hi-r*.21,k*r*.21,hi,r*.8,.14,plaster)
   }
  }
  ring(51.49,.62,3.42,jade,iron,16);
  ring(52.14,.68,3.29,brass,iron,16,2.86);
  ring(52.95,.94,2.86,red,iron,16,.63);
  ring(54.14,1.44,.148,brass,iron,10);
  h.ball(35,54.91,27,.39,.39,.39,edge,neon);
  for(let k of pair){
   roofHut(h,-36,k*28,17.51,12.4,2.71,8.3,custard);
   rooflight(h,k*12,17.51,-31,16,6.7);
   rooflight(h,-4+k*15.2,17.51,31,13.1,6.6);
   row(5,11.9,t=>h.window(-36+t,18.83,k*32.21,1.68,1.69,'wood',k<0?P:0,night));
   h.box(0,6,9*k,53,.37,3.53,putty);
   for(let s of pair)h.box(0,6.61,9*k+1.68*s,53,.81,.14,plaster)
  }
 }
};
