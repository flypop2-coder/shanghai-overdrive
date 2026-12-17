// The same outlines are used for façades, roof contact and the street plan.
// Contemporary views used as references only
// https://www.thepaper.cn/newsDetail_forward_16351193
// https://m.thepaper.cn/newsDetail_forward_31155355
// https://www.thepaper.cn/newsDetail_forward_11353590
import {point,height,foot} from './foochow-plan.js';
const pi=Math.PI,S=[-1,1],pale=0xe0cba7,stone=0xc9b797,ash=0xaf9980,dark=0x393837,
 brass=0xd0a554,iron=0x333739,ink=0x172021,ivory=0xffedc5,ox=0x932f24,pine=0x164337,
 paper=0xf2dbb2,walnut=0x562d21,wood=0x794028,slate=0x475055,cream=0xe3d6ba;
const elevations=[0x9c583a,0xc4aa84,0x96644d,0xb69a78,0xceb99b,0xae8462,0xc3b7a3];
export function frame(h,q,x=0,z=0,turn=0){
 const {x:X,z:Z}=point(q,x,z);
 const angle=q.angle+turn,a=Math.cos(angle),b=Math.sin(angle);
 const p=(i,y,j)=>[X+i*a+j*b,y,Z+j*a-i*b];
 const box=(i,y,j,w,H,d,c,m='paint',theta=0)=>h.box(...p(i,y,j),w,H,d,c,m,angle+theta);
 const rod=(i,y,j,I,Y,J,r,c,m='paint')=>h.rod(p(i,y,j),p(I,Y,J),r,c,m,7);
 const pane=(i,y,j,w,H,s='steel',lit=false)=>h.window(...p(i,y,j),w,H,s,angle,lit);
 const title=(i,y,j,w,H,s,c,bg,theta=0)=>h.sign(...p(i,y,j),w,H,s,c,bg,angle+theta);
 const face=(i,y,j,w,H,s,c,bg)=>{
  box(i,y,j,w,H,.178,bg,'wood');
  title(i,y,j+.104,w-.18,H*.82,s,c);
 };
 const ball=(i,y,j,r,c,m)=>h.ball(...p(i,y,j),r,r,r,c,m,8);
 const poster=(j,y,z,w,d)=>h.poster?.(...p(0,y,z),w,d,angle,j);
 return {p,box,rod,pane,face,title,ball,poster};
}
function roof(h,q,ring,y,tint){
 const {p}=frame(h,q),at=([i,j])=>p(i,y,j);
 for(let i=1;i<ring.length-1;i++)h.quad(at(ring[0]),at(ring[i]),at(ring[i+1]),at(ring[i+1]),tint);
}
function shell(h,q,ring,lo,hi,tint,draw){
 const c=q.corner||1,n=ring.length;
 roof(h,q,ring,hi,0x817971);
 ring.forEach(([a,b],i)=>{
  const [x,z]=ring[(i+1)%n],L=Math.hypot(x-a,z-b);
  const f=frame(h,q,(x+a)/2,(z+b)/2,Math.atan2(c*(b-z),c*(x-a)));
  f.box(0,(lo+hi)*.5,-.069,L,hi-lo,.138,tint,q.tiers?'paint':'brick');
  f.box(0,hi-.067,.019,L+.044,.166,.24,q.tiers?stone:pale);
  const arc=i>=2&&i<n-2,main=q.cut?i===(n-1)/2:i===1;
  draw(f,L,main,arc,i,i===1||arc||q.cut&&i===n-2);
 });
}
function col(h,f,x,y,z,H,r,c=stone){
 h.cyl(...f.p(x,y,z),r,H,c,'paint',10,r*.874);
 for(const s of S)h.cyl(...f.p(x,y+s*H*.46,z),r*1.37,H*.08,pale,'paint',10);
}
function inset(h,f,L,y,H,night){
 const W=Math.min(5.04,L-.21);
 f.box(0,y,.013,W,H,.116,ink);
 for(const s of S){
  f.pane(s*W*.209,y,.088,W*.394,H-.16,'door',true);
  f.box(s*W*.459,y,.172,W*.077,H,.404,stone);
  f.box(s*W*.066,y-.27,.131,.049,.72,.077,brass,'metal');
  if(L>2.1)f.ball(s*W*.422,y+.367,.412,.155,night?0xffcb76:pale,night?'glow':'paint');
 }
 f.box(0,y*2+.119,.483,W+.466,.177,1.73,iron);
 f.box(0,y*2+.074,.722,W+.228,.139,1.21,night?0xffdd95:pale,night?'glow':'paint');
}
const backlit=(k,j,seed,night)=>night&&(31*j+seed+13*k+((k*j)%3))%11<3;
function tower(h,q,night){
 const dev=q.key==='development';
 for(const band of q.tiers){
  const {ring,bottom,top,start,n}=band;
  shell(h,q,ring,bottom,top+.6,dev?0xc7bda9:0xd9c9a8,(f,L,main,arc,i,street)=>{
   const front=i===1||i===ring.length-2;
   const bays=arc?1:Math.max(1,Math.round(L/(dev?3.66:3.011)));
   const w=L/bays;
   if(!start&&street){
    f.box(0,dev?4.12:2.352,.01,L,dev?8.24:4.7,.052,dev?0x82796e:0x8c8479);
    f.box(0,.41,.045,L,.78,.287,dark);
    if(main)inset(h,f,L,1.831,3.65,night);
   }
   for(let j=0;j<bays;j++){
    const x=w*(j+.5)-L/2,W=Math.min(w*(arc?.648:.659),2.517);
    if((front||arc)&&(!arc||i%2===0)){
     f.box(x-w*.468,(bottom+top)/2+.407,.074,arc?.318:dev?.389:.285,top-bottom+.672,.414,dev?0xb4a894:pale);
    }
    for(let k=start;k<n;k++){
     const low=height(q,k),high=height(q,k+1),H=high-low,y=(low+high)/2;
     if(k===0&&main)continue;
     if(k===0){
      f.pane(x,y,.086,W,H-.782,'steel',night&&j%3===0);
      if(street){
       f.box(x,y+1.804,.147,W+.2,.225,.338,stone);
       for(const s of S)f.box(x+s*W*.452,y,.126,.106,H-.329,.322,iron);
      }
      continue;
     }
     const Y=y+(dev?.082:0);
     if(street&&(dev||arc))f.box(x,Y,.066,W+.231,H-.123,.062,dev&&k<2?0x444344:dev?0xaa9989:0xbaa783);
     f.pane(x,Y,.124,W,H*.661,dev?'steel':'wood',backlit(k,j,i,night));
     if(street)f.box(x,Y-H*.341,.123,W+.166,.132,.278,pale);
     if(street&&k===1&&L>1.69){
      f.box(x,Y-H*.512,.124,W+.196,.778,.196,dark);
      for(const s of S)f.box(x+s*.23,Y-H*.512,.246,.312,.313,.095,brass,'metal',s*.345);
     }
    }
   }
   if(arc&&n>=q.floors-1){
    f.box(0,top+.48,.139,L+.05,.41,.432,pale);
    for(let k=-1;k<=1;k++)f.box(k*L*.273,top-.058,.226,.086,1.35,.179,dev?ash:brass);
   }
  });
 }
 const f=frame(h,q,...foot(q),q.corner*pi/4),name=dev?'樓 大 設 建':q.key==='metropole'?'METROPOLE HOTEL':'HAMILTON HOUSE';
 f.face(0,4.266,1.405,3.414,.831,name,brass,ink);
 for(const k of S)f.box(k*1.398,2.293,.743,.184,4.613,.202,dark);
}
function rowShop(h,q,i,night){
 const f=frame(h,q),W=q.w,D=q.d,H=q.h,g=frame(h,q,0,D/2),b=g.box;
 const bayCount=Math.max(2,Math.round(W/3.11)),step=W/bayCount;
 const trim=[pine,walnut,0x254058,0x612325,dark][i%5];
 f.box(0,H/2,0,W,H,D,elevations[i%7],i%4?'brick':'paint');
 f.box(0,H-.08,0,W+.07,.27,D+.278,slate);
 if(i%3===0)f.box(-.68,H+.64,-.862,W*.52,1.341,D*.49,0x817264);
 b(0,2.113,.042,W-.075,4.218,.112,trim);
 for(let j=0;j<bayCount;j++){
  const x=(j+.5)*step-W/2;
  const door=j===i%bayCount;
  g.pane(x,door?1.697:1.901,.122,step-.236,door?3.367:2.717,door?'door':'shop',night&&i%4!==0);
  for(let k=1;k<q.floors;k++){
   const y=3.238+k*3.321;
   g.pane(x,y,.019,step*.617,2.25,i%3===1?'arched':'wood',backlit(i,k,j,night));
   b(x,y-1.18,.083,step*.733,.158,.348,stone);
   if(k===1&&i%4===2){
    b(x,5.37,.423,step,.235,1.13,pale);b(x,6.163,.96,step,.049,.045,iron);
    for(let m=-2;m<=2;m++)b(x+m*step*.17,5.801,.96,.038,.733,.036,iron);
   }
  }
 }
 for(const s of S)b(s*(W-.266)/2,2.068,.124,.213,4.15,.31,stone);
 b(0,4.4,.138,W,.231,.67,pale);
 if(i%3!==0){
  g.rod(-W*.45,3.785,0,-W*.45,3.076,1.162,.041,iron);g.rod(W*.45,3.785,0,W*.45,3.076,1.162,.041,iron);
  h.quad(g.p(-W*.49,3.811,.223),g.p(W*.49,3.811,.223),g.p(W*.49,3.12,1.21),g.p(-W*.49,3.12,1.21),i%2?0x9e6443:0x506d62);
  b(0,3.031,1.211,W*.98,.183,.041,i%2?0x9e6443:0x506d62);
 }
 b(0,H-.452,.072,W+.031,.303,.4,pale);
 if(i%4===3)for(let m=-2;m<=2;m++)b(m*W*.193,H-.701,.096,.169,.646,.336,stone);
}

// Chinese shop fascia read from the right. The newspaper panels and
// uncaptioned displays are graphic reconstructions, not scans of papers.
const shops={
 chunghwa:['局 書 華 中',0xab8060,walnut],commercial:['館 書 印 務 商',0xd1b691,pine],
 editors:['店 書 明 開',0xb68868,walnut],kwe:['店 書 明 開',0xd2b697,pine],
 shenbao:['館 報 申',0xb8a17c,ink],sinwan:['館 報 聞 新',0x995439,pine],
 shih:['館 報 時',0xb58764,walnut],tahTung:['局 書 東 大',0xe8dfcf,ox],
 worldBook:['局 書 界 世',0xab442c,ox],american:['AMERICAN CLUB',0x855038,ink],
 paperhouse:['箋 扇 紙 張',0xc0aa87,walnut],dispensary:['房 藥 大 西 中',0xbf9a74,pine],
 greatChina:['店 飯 華 中 大',0xd3c09b,walnut],wu:['店 飯 宮 吳',0xbb9882,ox],
 lester:['院 醫 濟 仁',0xa35b40,ink],dankwei:[null,0xaf7a5a,walnut],tienchan:['臺 舞 蟾 天',0xe0caab,ox]
};
function balcony(f,x,y,L){
 f.box(x,y,.49,L,.19,1.1,pale);
 for(const Y of [.24,1.04])f.box(x,y+Y,.95,L,.065,.061,iron);
 const n=Math.floor(L/.21);
 for(let j=0;j<=n;j++)f.box(x+L*(j/n-.5),y+.559,.95,.034,.869,.034,iron);
 for(const s of S)f.box(x+s*L*.486,y+1,.51,.051,.066,.94,iron);
}
function display(f,x,y,W){
 f.box(x,y,.199,W,1.551,.204,walnut);
 for(let j=0;j<4;j++){
  const a=x+W*(j-1.5)/4;
  f.box(a,y,.31,W*.221,1.38,.021,paper);
  f.box(a,y+.526,.324,W*.18,.156,.014,ink);
  for(let i=0;i<6;i++)f.box(a+W*(i-2.5)*.033,y-.129,.327,.031,.969-.086*((i+j)%4),.014,i===2?ox:0x796054);
 }
}
function playbill(f,L,i,main,night){
 // Three rows of individually tilted poster frames above the curved marquee.
 f.box(0,4.07,.421,L+.18,.271,1.93,0x573b2b);
 f.box(0,4.34,1.28,L+.237,.484,.162,ox);
 for(let a=-2;a<=2;a++)f.ball(a*L*.208,4.356,1.398,.057,night?0xffd87f:ivory,night?'glow':'paint');
 for(let k=0;k<3;k++){
  const d=.201+k*.326,y=5.788+k*2.309,W=L+d*.16;
  f.box(0,y,d,W,2.316,.453,walnut);
  f.box(0,y,d+.244,W-.204,2.118,.055,cream);
  f.poster(main?6+k:(3*i+k+Math.floor(i/2))%6,y,d+.285,W-.194,2.115);
  for(const s of S)f.box(s*(W-.097)/2,y,d+.229,.084,2.301,.264,brass);
 }
 f.box(0,11.67,.503,L+.21,.34,1.492,stone);
 f.box(0,11.918,1.144,L+.237,.177,.274,slate);
 for(const s of S){
  f.rod(s*L*.39,12.13,.03,s*L*.488,12.01,1.455,.036,iron);
  f.rod(s*L*.488,12.01,1.455,s*L*.488,11.775,1.47,.113,night?0xffedbd:iron,night?'glow':'paint');
 }
}
function archRoof(h,q,f){
 const R=q.w/2,D=q.d/2,pt=(j,s)=>{
  const a=pi*j/32,x=-R*Math.cos(a);
  const cut=x<-R+q.cut?q.cut-Math.sqrt(Math.max(0,q.cut**2-(x+R-q.cut)**2)):0;
  return f.p(x,18.77+3.97*Math.sin(a),s===1?D-cut:-D);
 };
 for(let j=0;j<32;j++){
  const a=pt(j,-1),b=pt(j,1),c=pt(j+1,1),d=pt(j+1,-1);
  h.quad(a,b,c,d,slate);
  for(const [l,r]of [[a,d],[b,c]])h.quad(l,r,[r[0],18.76,r[2]],[l[0],18.76,l[2]],cream);
  if(j%2===0)h.rod(b,a,.076,iron);
 }
}
function turret(h,q){
 const x=q.w/2-5,z=q.d/2-5,F=frame(h,q,x,z);
 for(let k=0;k<3;k++){
  const r=3.79-k*.373,y=13.94+2.481*k;
  h.cyl(...F.p(0,y+1.19,0),r,2.435,cream,'paint',8);
  h.cyl(...F.p(0,y,0),r+.71,.266,slate,'paint',8);
  for(let j=0;j<8;j++){
   const a=pi*(j+.5)/4,u=Math.sin(a),v=Math.cos(a),R=r*Math.cos(pi/8);
   const g=frame(h,q,x+R*u,z+R*v,a);
   g.pane(0,y+1.22,.037,1.181,1.851,'arched',false);
   g.box(0,y+.789,.512,r*.91,.09,.129,iron);
   for(const s of S)g.box(s*r*.265,y+.4,.528,.081,.756,.09,iron);
  }
 }
 h.cyl(...F.p(0,21.49,0),3.97,.43,slate,'paint',8,3.422);
 h.cyl(...F.p(0,23.092,0),3.592,3.14,0x434f50,'paint',8,.382);
 F.rod(0,24.5,0,0,25.64,0,.117,brass);F.ball(0,25.16,0,.262,brass);
 const g=frame(h,q);
 for(let i=-2;i<=2;i++){
  g.box(i*4.78,14.186,-8,4.432,.63,1.73,0x826044);
  h.ball(...g.p(i*4.78,14.651,-8),2.27,.58,1.02,pine,'leaves',8);
 }
}

function house(h,q,night){
 const key=q.key,[letter,tint,trim]=shops[key],T=key==='tienchan',press=key==='shenbao',
  club=key==='american',books=key==='chunghwa'||key==='worldBook'||key==='commercial',ward=key==='lester';
 const H=T?18.77:key==='tahTung'?13.94:q.h,base=key==='kwe'?4.191:4.92;
 const step=(H-base-.346)/(q.floors-1);
 shell(h,q,q.polygon,0,H,tint,(f,L,main,arc,i,street)=>{
  const b=f.box,curved=arc&&q.polygon.length>5;
  const n=arc?1:Math.max(2,Math.round(L/(ward?3.146:3.628))),w=L/n;
  b(0,.281,.047,L,.562,.19,ash);
  if(street){
   b(0,base-.153,.114,L+.091,.286,.574,pale);
   b(0,H-.407,.104,L+.086,.236,.641,stone);
   if(main)inset(h,f,L,1.702,3.378,night);
   if(arc&&T)playbill(f,L,i,main,night);
   if(key==='worldBook')b(0,base*.5,.013,L,base,.021,ox);
  }
  for(let j=0;j<n;j++){
   const x=w*(j+.5)-L*.5,front=street&&(!main||Math.abs(x)>2.49+w*.36);
   if(front||!street){
    const shop=street&&!ward&&!club;
    f.pane(x,2.036,.134,Math.min(shop?.841*w:.578*w,3.3),shop?3.307:2.61,shop?'shop':club?'arched':'steel',night&&j%3===0);
    if(!curved&&street){
     b(x-w*.5,base*.481,.172,.288,base*.933,.427,press?ash:stone);
     b(x-w*.5,.47,.191,.417,.935,.498,ash);
     if(['shih','shenbao','sinwan'].includes(key)&&j%4===0)display(f,x,1.616,w*.844);
     if(books&&j%3===1){
      b(x,1.051,.338,w*.798,.211,.547,walnut);
      for(let m=-3;m<=3;m++)b(x+w*m*.101,1.37,.246,.286,.48,.138,[paper,ox,pine,brass][(m+j+4)%4],'paint',.115*m);
     }
    }
   }
   if(street&&!curved&&w>2.21&&(books||club||press||ward)){
    const X=x-w*.462;
    b(X,(H+base)/2,.085,.343,H-base,.286,club||ward?tint:pale);
    if(press){
     col(h,f,X,base+step,.307,2*step-.151,.226,pale);
     b(X,base+step*2-.16,.364,.884,.456,.718,stone);
    }
    if(books||press)for(const y of [base+.201,H-.732])b(X,y,.181,.612,.289,.481,pale);
   }
   for(let k=1;k<q.floors;k++){
    const y=base+(k-.5)*step;
    if(T&&arc&&y<12)continue;
    const W=Math.min(w*(ward?.79:books?.72:.62),3.41);
    f.pane(x,y,.039,W,step*.662,(k===1&&!books&&!ward)||T?'arched':ward?'steel':'wood',backlit(k,j,i,night));
    b(x,y-step*.352,.087,W+.166,.137,.346,pale);
    if(!street||curved)continue;
    if(k===1&&((press&&j%2===0)||club&&Math.abs(x)<6||books&&j%4===2))balcony(f,x,y-.401*step,W+.38);
    if(books&&k===q.floors-1) b(x,y+step*.364,.168,W+.186,.195,.39,stone);
   }
  }
  if(club&&main){
   for(const k of [-3,-1,1,3])col(h,f,k*1.486,2.323,.78,4.61,.219);
   b(0,4.64,.655,10.089,.301,1.67,pale);
  }
  if(main&&letter&&!T){
   const W=Math.min(L-.205,books?12.114:9.267);
   f.face(0,4.186,club?1.511:1.439,W,.914,letter,ivory,trim);
   for(const s of S)b(s*W*.387,4.157,.741,.079,.09,1.351,iron);
   if(books||press||key==='tahTung'){
    const x=-Math.min(L*.44,4.3);
    b(x,7.746,.827,.146,5.017,1.42,trim);
    for(const [j,c]of [...letter.replaceAll(' ','')].entries())
     for(const s of S)f.title(x+.087*s,9.676-j*.924,.852,.92,.90,c,ivory,undefined,s*pi/2);
   }
  }
  if(street&&i===1&&q.cut&&letter&&L>10){
   f.face(0,4.217,.276,Math.min(12.51,L*.62),1.002,letter,ivory,trim);
  }
 });
 if(T){
  archRoof(h,q,frame(h,q));
  const arc=frame(h,q,...foot(q),q.corner*pi/4);
  arc.face(0,12.593,.372,8.231,1.311,'臺 舞 蟾 天',ivory,ox);
  for(const s of S)arc.box(s*2.89,12.426,-.252,.226,1.206,1.264,iron);
 }
 if(key==='tahTung')turret(h,q);
 if(press){
  const g=frame(h,q,...foot(q),q.corner*pi/4);
  g.face(0,4.899,.323,5.32,.458,'S H E N   P A O',ink,pale);
  for(const s of S){
   col(h,g,s*2.911,2.36,.293,4.628,.24,stone);
   for(const y of [9.11,17.76])g.box(s*3.064,y,.204,.431,7.693,.413,stone);
  }
  for(let i=-7;i<=7;i++)g.box(i*.435,H-.685,.133,.241,.379,.563,stone);
 }
 if(ward){
  const f=frame(h,q);
  for(const s of S){
   const x=s*9.168;
   f.box(x,24.38,-4.11,4.22,2.98,40.46,ash);
   f.box(x,25.76,-4.11,4.61,.226,40.438,pale);
  }
  f.box(0,5.986,q.d/2+.25,.266,1.411,.107,ox);f.box(0,5.986,q.d/2+.25,1.411,.266,.111,ox);
 }
}
function cemetery(h,q){
 const f=frame(h,q),b=f.box,D=q.d/2,W=q.w/2;
 b(0,.042,0,q.w-.369,.11,q.d-.363,0x516135);
 for(const s of S){
  b(s*(W-.208),.78,-1.4,.345,1.56,q.d-2.8,0x80513f,'brick');
  b(0,.78,s*(D-.244),q.w-5.22,1.56,.369,0x80513f,'brick');
  b(0,1.563,s*(D-.244),q.w-5.22,.134,.508,pale);
 }
 const g=frame(h,q,...foot(q),-pi/4);
 for(let j=-7;j<=7;j++)g.box(j*.235,.977,0,.053,1.94,.056,iron);
 for(const y of [.451,1.79])g.box(0,y,0,3.53,.069,.065,iron);
 for(const s of S)g.box(s*1.831,1.122,0,.51,2.25,.58,stone);
 const c=frame(h,q,-11,-6);
 c.box(0,2.872,0,11,5.734,18,0x9e6748,'brick');
 for(const s of S){
  h.quad(c.p(0,10.21,-9.27),c.p(0,10.21,9.27),c.p(s*5.81,5.581,9.27),c.p(s*5.81,5.581,-9.27),slate);
  h.quad(c.p(-5.5,5.728,s*9),c.p(0,10.22,s*9),c.p(5.5,5.728,s*9),c.p(0,5.728,s*9),stone);
  c.pane(s*3.4,3.05,9.036,1.125,3.921,'arched');
  for(let k=-2;k<=2;k++)frame(h,q,-11+s*5.53,-6+k*3.29,s*pi/2).pane(0,3,0,1.561,3.122,'arched');
 }
 c.pane(0,2.14,9.047,2.68,4.264,'door');
 for(let i=-6;i<=6;i++)for(let j=-5;j<=5;j++){
  const x=i*4.06,z=j*4.04;
  if(Math.abs(x+11)<7&&z<14||i===0||j===4)continue;
  const H=1.181+(i*j%3)*.154;
  b(x,.24,z,1.281,.331,2.19,ash);b(x,.421+H/2,z-.76,.793,H,.221,stone);
  if((i+j)%3===0)b(x,.531+H,z-.76,.219,.838,.199,pale);
 }
}
export function renderFronts(h,lots,night){
 for(const q of lots){
  if(q.tiers)tower(h,q,night);
  else if(q.key==='burial')cemetery(h,q);
  else if(q.key==='row')rowShop(h,q,Math.round(-q.x*7),night);
  else house(h,q,night);
 }
}
