import * as T from 'three';
import {hall,illustration} from './hall.js';
import {townBlocks} from './zikawei-plan.js';
import {pair,pi,plate,panes,trolley,wall,light,red,stone,slate,iron,wood,green,cream} from './rail-buildings.js';
import {resident,gait} from './citizens.js';

const brick=0x984f37,trim=0xcbbda1,roof=0x4a545e,dark=0x392f2b;
const mosaic=[0x33789d,0xe3a855,0x863a43,0x325478,0x6a9b97,0xd67249];

export function cross(h,x,y,z,k,colour=light){
 h.box(x,y,z,.14*k,1.82*k,.14*k,colour);h.box(x,y+.31*k,z,k,.155*k,.14*k,colour);
}
// Stone surrounds and leaded lights on any vertical wall. The two arcs
// spring from opposite jambs and meet in the middle above the opening.
export function lancet(h,x,y,z,r,height,yaw=0,colour=light,glass=slate,kind='paint',tracery=false){
 const c=Math.cos(yaw),s=Math.sin(yaw),p=(u,v,k=0)=>[x+c*u+s*k,y+v,z-s*u+c*k];
 const half=height-1.42*r,edge=r*.105;
 h.box(...p(0,half/2),2*r,half,.074,glass,kind,yaw);
 for(const j of pair){
  h.box(...p(j*r,half/2,.057),edge*1.9,half,.21,colour,'paint',yaw);
  let last=p(j*r,half,.041);
  for(let i=1;i<=6;i++){
   const a=i*pi/18,next=p(j*r*(2*Math.cos(a)-1),half+1.64*r*Math.sin(a),.041);
   h.quad(last,next,p(0,half,.041),p(0,half,.041),glass,kind);
   h.rod(last,next,edge,colour);last=next;
  }
 }
 h.box(...p(0,-.039,.079),2.42*r,.166,.29,colour,'paint',yaw);
 if(!tracery)return;
 if(h.glazing&&height>=7)h.glazing(p(0,half/2,.068),r*2,half,yaw);
 for(const i of [-.5,0,.5]){
  h.rod(p(i*r,0,.078),p(i*r,half+(i===0?1.36:.99)*r,.078),r*.048,colour);
 }
 for(let j=1;j<=6;j++){
  const v=half*j/6;
  h.rod(p(-r,v,.08),p(r,v,.08),r*.036,iron);
  for(let i=-2;i<2;i++){
   if((i+j)%2)continue;
   const a=i*r*.5;
   h.quad(p(a,v,.061),p(a+.5*r,v,.061),p(a+.5*r,v-half/6,.061),p(a,v-half/6,.061),mosaic[(i+j+6)%6],kind);
  }
 }
}
export function rose(h,x,y,z,r,stonework=light,inside=false,backlit=false){
 const a=inside?-1:1,colour=inside||backlit?'glow':'paint';
 const polar=(u,v,depth)=>[x+r*u*Math.cos(v),y+r*u*Math.sin(v),z+a*depth*r];
 const disk=(u,v,d,k,tint,kind='paint')=>h.rod(polar(u,v,d),polar(u,v,d+.024),k*r,tint,kind,36);
 disk(0,0,0,1.14,stonework);disk(0,0,.025,1.045,iron);
 for(let i=0;i<16;i++){
  const b=pi*i/8,p=polar(.82,b,.062);
  disk(.8,b,.05,.173,stonework);disk(.8,b,.077,.14,mosaic[i%6],colour);
  disk(.8,b,.104,.056,cream,colour);
  for(const k of pair){
   const vertex=polar(.52,b+k*.17,.063);
   h.quad(p,vertex,polar(.117,b,.063),polar(.117,b,.063),mosaic[(i+2)%6],colour);
   h.rod(polar(.125,b,.091),vertex,r*.019,stonework);
   h.rod(vertex,p,r*.019,stonework);
  }
 }
 disk(0,0,.12,.206,stonework);disk(0,0,.15,.159,0xc1743e,colour);disk(0,0,.18,.078,cream,colour);
}
function ridge(h,x,z,w,d,e,r,col=roof,long=d>w,hip=0){
 const a=(long?d:w)/2+.29,b=(long?w:d)/2+.39;
 const p=(i,j,y)=>long?[x+j,y,z+i]:[x+i,y,z+j];
 for(const s of pair){
  h.quad(p(-a,s*b,e),p(a,s*b,e),p(a-hip,0,e+r),p(hip-a,0,e+r),col);
  h.quad(p(a*s,-b,e),p(a*s,b,e),p((a-hip)*s,0,e+r),p((a-hip)*s,0,e+r),hip?col:brick);
 }
 h.rod(p(-a+hip,0,e+r),p(a-hip,0,e+r),.117,iron);
}
function doors(h,x,y,z,w,d){
 h.box(x,y+d/2,z,w,d,.12,dark);
 for(const k of pair){
  const u=x+k*w*.24;
  h.box(u,y+d/2,z+.083,w*.442,d*.96,.09,wood);
  for(const j of [.26,.72])h.box(u,y+d*j,z+.14,w*.364,d*.368,.06,0x563326);
  h.ball(x+k*.116,y+d*.44,z+.22,.065,.067,.064,0xcd9e4b);
 }
}
function cathedral(h,night){
 const tint=night?0x92664d:0x39454f,glass=night?'glow':'paint';
 for(const [x,z,w,d,e,r] of townBlocks.ignatius.slice(0,3)){
  h.box(x,e/2-.1,z,w,e+.17,d,brick,'brick');
  if(r)ridge(h,x,z,w,d,e,r);
  h.box(x,e-.17,z,w+.68,.39,d+.68,trim);
 }
 h.box(0,9.46,39.74,13.04,19.09,3.53,brick,'brick');
 ridge(h,0,39.87,13,3.34,19,8,roof,true);
 for(const s of pair){
  const x=s*10.5;
  h.quad([s*6.5,16.1,38.45],[s*14,12,38.45],[s*14,12,-41.32],[s*6.5,16.1,-41.32],roof);
  h.box(x,16,36.75,8,32,9.5,brick,'brick');
  for(const y of [1.12,9.8,17.45,22.27,30.5,31.65])h.box(x,y,36.75,8.6,.35,10.1,trim);
  for(const j of pair){
   for(const k of pair){
    const a=x+j*3.77,b=36.75+k*4.45;
    h.box(a,15.4,b,.9,31.6,1.55,0xae6749);
    for(const y of [3.1,10.4,17.8,22.7,29.9,32.1])h.box(a,y,b,1.08,.42,1.77,light);
    h.cyl(a,34.08,b,.69,3.94,trim,'paint',6,0);
   }
   for(const yaw of [0,pi/2,pi,-pi/2]){
    const c=Math.cos(yaw),d=Math.sin(yaw),a=x+c*j*1.35+d*4.06,b=36.75-d*j*1.35+c*4.79;
    lancet(h,a,23,b,1.033,6.36,yaw,trim,0x282830);
    for(let i=0;i<6;i++)h.box(a+d*.08,23.45+i*.59,b+c*.08,2,.14,.12,slate,'paint',yaw);
   }
   lancet(h,x+j*1.26,11.01,41.54,1.08,5.55,0,trim,tint,glass,true);
   lancet(h,x+j*1.21,18.33,41.54,.72,2.86,0,trim,tint);
  }
  h.cyl(x,43.17,36.75,4.67,22.74,roof,'paint',8,0);
  for(let i=0;i<8;i++){
   const a=pi*i/4;
   h.rod([x+4.66*Math.sin(a),31.85,36.75+4.66*Math.cos(a)],[x,54.48,36.75],.093,stone);
  }
  cross(h,x,55.56,36.75,1.63,iron);
  for(let i=0;i<12;i++){
   const z=28.5-6*i;
   if(z> -9||z< -25){
    lancet(h,s*14.08,2.53,z,1.6,7.94,s*pi/2,trim,tint,glass,true);
    h.box(s*14.02,6.19,z+2.8,1.48,12.57,1.24,brick);
    h.box(s*14.02,12.36,z+2.8,1.72,.4,1.42,trim);
    h.rod([s*14,12.54,z+2.8],[s*6.4,17.36,z+2.8],.32,trim);
    lancet(h,s*6.53,16.24,z,1.23,2.55,s*pi/2,trim,tint);
   }
  }
  for(const j of [-1,0,1])lancet(h,s*22.06,2.9,-17+3.93*j,1.33,11.51,s*pi/2,trim,tint,glass,true);
  h.rod([0,26.83,41.89],[s*6.64,19,41.89],.245,light);
  for(let i=0;i<4;i++)h.box(s*(2.1+i*1.08),8.6-1.05*i,41.72,.93,.35,.54,trim);
 }
 for(const x of [-10.5,0,10.5]){
  const r=x?2.03:3.03;
  for(let j=0;j<3;j++)lancet(h,x,.17,41.58+j*.158,r*.962**j,x?8.28-j*.32:10.63-j*.36,0,j===1?stone:light,0x312729);
  doors(h,x,.2,42.02,1.69*r,x?4.27:5.12);
 }
 for(let i=0;i<4;i++)h.box(0,.037+i*.067,42.95-i*.34,29,.082,.49,trim);
 rose(h,0,14.68,41.61,3.86,light,false,night);
 for(const s of pair){
  for(const y of [1,1.44,10.13,18.74])h.box(s*5,y,41.55,2.82,.16,.31,trim);
  for(let j=0;j<5;j++)lancet(h,s*(8.18+j*1.15),20.79,41.65,.41,1.34,0,trim,0x733d2e);
  for(let i=0;i<5;i++){
   const x=s*(.67+i*1.15),y=25.8-i*1.33;
   h.box(x,y,41.88,.38,.75,.83,trim);
  }
  for(let i=0;i<2;i++){
   const x=s*(6.17+i*8.45);
   h.box(x,4.37,42.09,1.21,8.74,1.73,brick,'brick');
   for(const y of [.46,2.21,6.96,8.59])h.box(x,y,42.18,1.41,.32,2.05,trim);
   h.cyl(x,9.87,42.14,.856,2.42,stone,'paint',4,0);
  }
  if(night)for(const x of [s*4.43,s*13.26]){
   h.box(x,2.92,42.17,.41,.72,.34,0xffc676,'glow');
   for(const y of [2.51,3.29])h.box(x,y,42.17,.53,.14,.59,iron);
  }
 }
 lancet(h,0,19.6,41.92,1.56,4.9,0,light,stone);
 h.cyl(0,20.86,42.31,.64,2.34,light,'paint',10,.34);h.ball(0,22.38,42.31,.36,.44,.36,light);
 cross(h,0,27.62,41.84,1.37);
}

function mansion(h,night,s,b,i){
 const [x,z,w,d,e,r,floors]=b,front=z+d/2,side=w/2;
 const pale=['residence','bibliotheca','observatory','sicca'].includes(s);
 const gallery=['residence','school','convent'].includes(s);
 const main=s==='college',books=s==='bibliotheca',meteo=s==='observatory',station=s==='sicca';
 const chapel=(s==='carmel'&&i===1)||(s==='convent'&&i===4);
 const storeys=main?3:floors;
 const col=pale?0xe0d4ba:main?0xa95032:s==='tousewe'?0x894c34:0xb2714a;
 const bays=main?[16,3,3,3][i]:Math.max(3,Math.round(w/(books?4.6:5.55)));
 const height=(e-.4)/storeys,spacing=w/bays;
 h.box(x,e/2-.08,z-(gallery?.92:0),w,e+.12,d-(gallery?1.84:0),col,pale?'paint':'brick');
 for(const [a,k,ext]of [[.42,.8,.21],[e-.08,.4,.81],[e-.45,.17,.35]])h.box(x,a,z,w+ext,k,d+ext,a<1?stone:trim);
 ridge(h,x,z,w,d,e,r,main?0x495262:books||pale?0x6d5141:roof,chapel||d>w,chapel?0:Math.min(w,d)*.26);
 if(chapel)cross(h,x,e+r+.78,front-.27,1.12);
 for(let f=0;f<storeys;f++){
  const y=.4+f*height,yc=y+height*.48,face=front-(gallery?1.82:0);
  if(f)h.box(x,y,z,w+.28,.21,d+.32,trim);
  if(gallery){
   h.box(x,y,front-.93,w,.28,2.3,light);
   h.box(x,y+height-.22,front,w,.32,.37,trim);
   if(f){
    h.box(x,y+1.06,front,w,.113,.22,iron);
    for(let a=-side;a<side;a+=.36)h.box(x+a,y+.54,front,.055,.93,.055,iron);
   }
  }
  for(let j=0;j<bays;j++){
   const a=x+(j+.5)*spacing-side;
   const lit=night&&(j*3+f*2+i)%7<=1;
   const door=f===0&&Math.abs(a)<.51*spacing;
   if(books||door||meteo&&i===1||chapel){
    const width=door?1.34:books?.76:.92;
    lancet(h,a,y+(door?0:.58),face+.1,width,height*(door?.94:.746),0,books?0xb99f7e:light,lit?cream:books?dark:slate,lit?'glow':'paint',chapel);
    if(door)doors(h,a,y,face+.25,2.03,Math.min(3,height*.65));
    else if(books){
     for(let k=0;k<12;k++)h.box(a,y+.69+k*.202,face+.217,1.44,.081,.052,0x644637);
     h.box(a,y+2.13,face+.245,.082,2.84,.062,iron);
    }
   }else if(main){
    for(const side of pair){
     panes(h,a+side*spacing*.175,yc,face+.042,spacing*.262,height*.62,lit);
     h.box(a+side*spacing*.175,yc+height*.335,face+.131,spacing*.32,.187,.225,light);
    }
   }else{
    panes(h,a,yc,face+.052,Math.min(2.6,spacing*.53),height*.536,lit);
    if(pale||gallery)for(const j of pair)h.box(a+j*Math.min(1.63,spacing*.343),yc,face+.072,.48,height*.556,.125,green);
   }
   if(f===0&&main){
    const y=e+1.47;
    h.box(a,y,front-.31,2.55,3.2,2.89,wall);
    panes(h,a,y,front+1.18,1.41,2.29,lit);
    if(j%2)ridge(h,a,front-.28,2.68,2.83,y+1.55,1,stone,true);
    else h.rod([a,y+1.09,front-1.43],[a,y+1.09,front+1.26],1.23,stone,'paint',16);
   }
   if(!main&&!books&&d>10)panes(h,a,yc,z-d/2-.04,1.74,height*.55,false,pi);
  }
  for(const k of pair){
   const num=Math.max(1,Math.round(d/5));
   for(let j=0;j<num;j++)panes(h,x+k*(side+.04),yc,z-d/2+d*(j+.5)/num,1.66,height*.54,night&&(j*3+f)%9===1,k*pi/2);
  }
 }
 if(main||books||gallery){
  for(let j=0;j<=bays;j++){
   const a=x-side+j*spacing;
   if(main){
    h.box(a,2.86,front+.15,.86,5.58,.81,trim);
    for(let l=0;l<6;l++)h.box(a,.61+.89*l,front+.61,.91,.57,.24,0xd9c7ac);
    h.cyl(a,(e+5.46)/2,front+.44,.432,e-5.5,brick,'paint',12,.36);
    for(const y of [5.6,5.9,e-.92,e-.48])h.cyl(a,y,front+.44,.59,.28,light);
    h.box(a,e-.15,front+.44,1.36,.39,1.44,light);
   }else h.box(a,e/2,front+.084,books?.26:.43,e,.48,books?trim:light);
  }
 }
 if(main&&i===3){
  for(const k of pair){
   h.box(k*2.55,8.6,front+.35,.81,17.39,1.21,brick);
   h.rod([k*2.8,18,front+.56],[k*2.26,21.38,front+.49],.31,trim);
  }
  h.box(0,18.71,front+.64,4.64,6.02,1.42,brick);
  panes(h,0,19.49,front+1.4,2.32,3.41,night);
  h.box(0,21.65,front+.72,5.34,.43,1.66,light);
  h.ball(0,22.16,front+.7,.74,.61,.44,trim);
  plate(h,0,4.57,front+.44,5.51,1.07,'徐匯中學');
 }
 if(['editor','normal','primary'].includes(s))plate(h,0,3.65,front+.38,5.19,.74,
   ({editor:'聖教雜誌社',normal:'徐匯師範',primary:'匯師小學'})[s],0,cream,dark);
 if(meteo&&i===1)rose(h,0,11.41,front+.21,1.53);
 if(s==='tousewe'&&i>0){
  doors(h,x,.02,front+.463,4.79,3.41);
  plate(h,x,3.84,front+.476,6.5,.83,['','木工部','印書館','圖畫部','五金部'][i]);
 }
}
function weather(h){
 for(const a of pair)for(const b of pair){
  const p=(y,k=a)=>[(1.72-(y-15)*.057)*k,y,b*(1.72-(y-15)*.057)];
  h.rod(p(14),p(32),.115,iron);
  for(let i=15;i<32;i+=3){
   h.rod(p(i),p(i+3,-a),.058,iron);
   const f=p(i),g=p(i+3);
   h.rod(f,[g[0],g[1],-g[2]],.055,iron);
  }
 }
 for(let y=15;y<=32;y+=3)h.box(0,y,0,3.6-(y-15)*.112,.115,3.6-(y-15)*.112,iron);
 h.cyl(0,32.2,0,1.53,.23,iron);h.cyl(0,33.19,0,.088,3.72,iron);
 const vane=new T.Group(),spindle=new T.Group(),mat=new T.MeshLambertMaterial({color:iron});
 for(let i=0;i<3;i++){
  const arm=new T.Group();
  const cup=new T.Mesh(new T.SphereGeometry(.21,10,6,0,pi),mat),bar=new T.Mesh(new T.BoxGeometry(1,.059,.055),mat);
  arm.rotation.y=i*2*pi/3;cup.position.x=1;bar.position.x=.5;arm.add(cup,bar);spindle.add(arm);
 }
 const axis=new T.Mesh(new T.BoxGeometry(3.66,.092,.08),mat);
 const fin=new T.Mesh(new T.BoxGeometry(.77,.67,.078),mat);fin.position.x=-1.47;
 vane.add(axis,fin);vane.position.y=33.4;spindle.position.y=34.74;h.root.add(vane,spindle);
 h.animate(t=>{spindle.rotation.y=2.35*t+Math.sin(.6*t);vane.rotation.y=1.1+.55*Math.sin(.41*t);});
 for(const k of pair){
  const x=k*12,z=24+4*k;
  h.box(x,.003,z,13,.054,12,0x62744c);
  for(const a of pair)for(const b of pair)h.box(x+.76*a,.7,z+.52*b,.125,1.46,.126,light);
  h.box(x,1.86,z,1.55,.87,1.11,stone);
  for(let i=0;i<10;i++)h.box(x,1.48+.094*i,z,1.72,.056,1.21,light);
  h.box(x,2.5,z,2.1,.14,1.5,light);
  h.cyl(x+3,.52,z+1,.246,1.12,slate);h.cyl(x+3,1.09,z+1,.22,.21,stone,'paint',16,.35);
 }
}

function stoneGarden(h){
 h.box(0,-.13,0,72.9,.187,73.8,0x536435);
 h.box(0,-.051,18.4,7.9,.077,37.3,0xbaab8d);
 h.ball(0,0,-13,9,4.5,10,0x516439,'paint',28);
 for(const s of pair){
  for(const z of [-22,-7])h.ball(s*17,0,z,5.94,2.55,6.3,0x65773d,'paint',16);
  for(let i=0;i<8;i++){
   const x=s*(26+(i%2)*3),z=i*8-28;
   h.cyl(x,1.98,z,.21,4,wood);
   h.cyl(x,5,z,2.05,8,0x304d37,'paint',12,.08);
  }
  for(const z of [8,16,23]){
   const x=s*6;
   h.box(x,.19,z,1.91,.48,2.68,stone);
   if(z===16){
    h.ball(x,1.4,z,.52,.62,1.12,stone);h.ball(x,2.03,z+.94,.29,.65,.35,stone);
    h.ball(x,2.4,z+1.08,.26,.278,.475,trim);
    for(const a of pair)for(const b of pair)h.cyl(x+a*.27,.77,z+b*.66,.125,.81,stone);
   }else{
    h.cyl(x,1.27,z,.58,1.82,stone,'paint',12,.36);h.ball(x,2.36,z,.308,.36,.32,trim);
    h.cyl(x,2.69,z,.35,.23,stone);
    for(const k of pair)h.rod([x+.39*k,1.91,z],[x+.09*k,1.65,z+.53],.19,trim);
   }
  }
  h.cyl(s*6.83,2.7,30,.61,5.65,trim);h.ball(s*6.83,5.96,30,.71,.77,.71,stone);
  for(const j of [0,1]){
   for(let k=-5;k<=5;k+=.34)h.cyl(j?k:s*5,.9,j?s*4-3:k*.8-3,.043,1.8,iron,'paint',6);
   for(const y of [.32,1.54])h.box(j?0:s*5,y,j?s*4-3:-3,j?10:.079,.08,j?.079:8,iron);
  }
 }
 for(let i=0;i<4;i++)h.box(0,.21+.42*i,-3,4-.62*i,.425,3.6-.53*i,stone);
 h.box(0,2.99,-3,1.87,2.91,1.32,trim);
 plate(h,0,3,-2.31,1.62,.54,'徐文定公',0,iron,trim);
 cross(h,0,6.99,-3,3.04,stone);
}
function workshop(h){
 for(const s of pair){
  const x=s*8;
  for(const z of [-5,2,9]){
   for(const j of pair)h.box(x+j*4,1.35,z,.12,2.8,.17,wood);
   h.box(x,2.45,z,8.2,.114,.13,wood);
   for(let i=-4;i<5;i++){
    h.box(x+i*.819,1.92,z,.74,1.04,.037,i%3===0?trim:light);
    for(let k=-2;k<3;k++)h.box(x+i*.819+k*.107,1.92,z+.022,.022,.85,.013,stone);
   }
  }
  trolley(h,s*7,17);
 }
}
function depot(h,night){
 plate(h,0,3.37,4.97,5.48,1.11,'徐家匯站',0,iron,light);
 h.box(0,.238,-22.22,180,.824,5.48,stone);
 h.box(0,.216,-12.21,23,.864,15.79,wall);
 h.box(0,.636,-24.72,180,.047,.27,light);
 for(const j of pair){
  for(let k=0;k<4;k++)h.box(j*(11.73+k*.46),.545-k*.153,-13,.55,.21,4,trim);
  for(const x of [29,54,78]){
   h.cyl(j*x,3.01,-20.65,.096,4.95,iron);
   h.ball(j*x,5.5,-20.65,.26,.362,.26,night?cream:light,night?'glow':'paint');
  }
  plate(h,42*j,2.94,-21.05,4.21,.98,'徐家匯',pi,iron,light);
  for(const u of pair)h.cyl(42*j+u*1.82,1.65,-21.05,.065,2.4,iron);
  trolley(h,9*j,-16,.66);
 }
 ridge(h,0,-21.3,32,6.19,4.76,1,slate);
 for(let i=-2;i<=2;i++){
  h.cyl(i*7,2.87,-20.19,.141,4.42,iron);
  for(const j of pair)h.rod([i*7,3.68,-20.19],[i*7,4.76,-21.2+j*2.64],.072,iron);
 }
}
function grounds(h,o,night){
 const {walk:p,siteCenter:q}=o;
 const len=p.len-o.e.w/2-1.2,w=p.width*.86;
 function pt(d,k,y){
  const x=-p.u*d+p.v*k,z=-p.v*d-p.u*k;
  return [q.a*x+q.b*z,y,q.d/2+q.a*z-q.b*x];
 }
 function strip(i,j,a,b,y,c){h.quad(pt(i,a,y),pt(i,b,y),pt(j,b,y),pt(j,a,y),c);}
 strip(-.09,len,-w,w,-.041,0xb8aa91);
 for(const k of pair){
  strip(.42,len,k*w,k*(w+.38),-.036,trim);
  if(o.sicca==='sicca'||len<18)continue;
  const edge=Math.min(14,q.w*.39);
  for(let start=3;start<len-9;start+=19){
   const end=Math.min(start+17,len-5);
   strip(start,end,k*(w+.51),k*edge,-.068,0x5b6739);
   strip(start+.52,end-.52,k*(w+.88),k*(edge-.43),-.061,0x687940);
   const [x,,z]=pt(start+1,k*(w+1.28),0);
   h.cyl(x,1.91,z,.078,3.88,iron);h.cyl(x,.47,z,.179,1,iron);
   h.cyl(x,3.94,z,.288,.12,iron);h.ball(x,4.18,z,.25,.328,.25,night?cream:light,night?'glow':'paint');
   h.cyl(x,4.54,z,.34,.34,iron,'paint',8,.02);
   if(o.sicca==='bibliotheca'||o.sicca==='college'){
    for(let l=0;l<7;l++){
     const [a,,b]=pt(start+2+l*.89,k*(w+2.02),0);
     h.ball(a,.35,b,.69,.51,.68,0x3d572f);
     for(const side of pair)h.ball(a+side*.218,.784,b+side*.162,.181,.16,.18,(l%3)?0xcb704b:0xe7c98b);
    }
   }
  }
 }
}
// Local brick variation is baked once per visit. Width and mortar repeat
// stay independent of world coordinates, even on the rotated facades.
function brickwork(){
 if(typeof document==='undefined')return new T.MeshLambertMaterial();
 const map=illustration(512,512,c=>{
  c.fillStyle='#ad9c90';c.fillRect(0,0,512,512);
  for(let i=0;i<128;i++)for(let j=-1;j<43;j++){
   const k=Math.floor(228+13*Math.sin(61*i+751*j+1.72*i*j));
   c.fillStyle='rgb('+k+','+(k-2)+','+(k-8)+')';c.fillRect(12*j+(i%2)*6,4*i,11.46,3.51);
  }
 });
 map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(2,1.49);
 return new T.MeshLambertMaterial({map});
}
// One instanced group per campus, streamed independently of the city core.
export function zikawei(scene,plots,night){
 const sites=plots.sicca.flatMap(o=>o.annex?[o,{...o,siteCenter:o.annex,east:true}]:[o]);
 const cache=new Map(),materials=new Map([['paint',new T.MeshLambertMaterial()],['glow',new T.MeshBasicMaterial({toneMapped:false})]]);
 function build(o){
  if(!materials.has('brick'))materials.set('brick',brickwork());
  const h=hall(materials),q=o.siteCenter,s=o.sicca;
  if(s!=='bazaar')grounds(h,o,night);
  if(s==='bazaar')marketRow(h,night,o.east);
  else if(s==='ignatius')cathedral(h,night);
  else if(s==='paul')stoneGarden(h);
  else if(s==='major')majorSeminary(h,night);
  else{
   townBlocks[s].forEach((b,i)=>mansion(h,night,s,b,i));
   if(s==='tousewe')workshop(h);
   if(s==='observatory')weather(h);
   if(s==='sicca')depot(h,night);
  }
  h.finish();
  for(const obj of h.root.children)if(obj.isMesh&&!obj.material.isMeshBasicMaterial)obj.castShadow=obj.receiveShadow=true;
  h.root.name=o.label;h.root.position.set(q.x,0,q.z);h.root.rotation.y=q.angle;
  scene.add(h.root);cache.set(o,h);return h;
 }
 return (x,z,alt,t,traffic)=>{
  for(const o of sites){
   const q=o.siteCenter,d2=(x-q.x)**2+(z-q.z)**2,active=d2<Math.min(1800,(o.sicca==='ignatius'?990:560)+alt)**2;
   const h=cache.get(o)||(active&&build(o));
   if(!h)continue;
   h.root.visible=active;if(!active)continue;
   for(const fn of h.animations)fn(t);
   const near=traffic&&alt<78&&d2<143**2;
   if(near&&!h.people){
    h.people=new T.Group();h.root.add(h.people);
    const station=o.sicca==='sicca',market=o.sicca==='bazaar';
    for(const [i,id] of (market?[3,6,1,9,11,13,5,8]:[6,9,4]).entries()){
     const person=resident(id);gait(person,0,0);person.rotation.y=[1.37,-1.91,.31][i];
     person.position.set([-2.4,-1.27,3.5][i],station?.66:0,station?-22+.23*i:q.d/2+[6.47,6.82,4.5][i]);
     if(market){
      person.position.set(i*5-17.5+(o.east?-.7:.4),0,i%3===2?8.72:5.74);
      person.rotation.y=(i%3===2?pi:0)+(o.east?-.36:.36);
     }
     h.people.add(person);
    }
   }
   if(h.people)h.people.visible=!!near;
  }
 };
}

// Two ~40 m rows. Recessing the lower wall leaves an outdoor stall under
// each upper flat. Stall frontages remain behind the historic kerb.
function marketRow(h,night,east){
 h.box(0,3.56,-1,40,7.12,11,0x755440);
 ridge(h,0,0,40,13,7.11,2.29,slate);
 const shops=east?['茶館','米行','錢莊','百貨','南貨','布莊','油坊','餅家']:['客棧','雜貨','麵館','豆腐','茶樓','藥房','酒家','糕團'];
 for(let i=0;i<8;i++){
  const x=i*5-17.5,k=(i+(east?3:0))%4,gate=[0x423933,0x3f3934,0x233e38,0x573932][k],glow=night?'glow':'paint';
  h.box(x,1.71,4.61,4.93,3.46,.19,0x2f211b);
  h.box(x,1.75,4.782,1.94,2.64,.084,night?0x9e6339:0x4c3b2b,night?'glow':'paint');
  for(const y of [1.16,1.73,2.32]){
   h.box(x,y,4.951,2.23,.081,.37,wood);
   for(let j=-2;j<=2;j++)h.cyl(x+j*.364,y+.235,4.9,.147,.36,j%2===0?wall:stone,'paint',8,.103);
  }
  h.box(x,5.27,5.47,4.98,3.65,2.06,[0xc8bb9d,0xc2b095,0xb1a385,0x97896b][k]);
  for(const s of pair){
   panes(h,x+s,5.24,6.53,1.61,1.98,night&&i%3===1);
   h.box(x+2.37*s,1.84,6.31,.184,3.83,.22,wood);
   h.box(x+2.37*s,.26,6.32,.29,.64,.33,stone);
   for(let j=0;j<4;j++)h.box(x+s*(1.16+j*.312),1.39,4.85,.289,2.8,.148,j%2===0?wood:gate);
   h.rod([x+s*2.32,3.18,6.32],[x+s*2.32,2.51,7.92],.036,iron);
  }
  h.box(x,3.35,6.58,5.02,.84,.24,gate);
  plate(h,x,3.48,6.719,3.5,.64,shops[i],0,night?0xffedb8:0xeac48c,gate);
  const cloth=[0xb39a69,0x486252,0x74483a,0xc6b696][k];
  for(let j=0;j<6;j++){
   const a=x-2.39+j*.79,b=j%2?cloth:0xb9aa8f;
   h.quad([a,3.07,6.36],[a+.79,3.07,6.36],[a+.79,2.58,8.13],[a,2.58,8.13],b);
   h.box(a+.395,2.5,8.13,.79,.18,.052,b);
  }
  h.box(x,.74,6.82,3.41,.152,1.17,0x906139);
  for(const j of pair)h.box(x+j*1.37,.34,6.82,.19,.75,1,wood);
  if(night){
   const pool=0x8e5730;
   h.box(x+.61,.821,6.83,2.21,.017,1.12,pool,'glow');
   for(const j of pair)h.box(x+j*1.72,1.26,4.974,.207,1.98,.104,0xdca861,'glow');
  }
  h.cyl(x+1.44,1.89,6.75,.018,2.1,iron);
  h.cyl(x+1.44,1.8,6.75,.193,.36,night?0xffc262:0xb88443,glow,8,.164);
  for(const y of [1.6,2.01])h.cyl(x+1.44,y,6.75,.212,.072,iron,'paint',8);
  for(let j=-1;j<=1;j++){
   const u=x+j*.95;
   if(night){
    h.cyl(u,.93,6.94,.346,.23,k===1?iron:light,'paint',12,.406);
    h.cyl(u,1.061,6.94,.37,.052,k%2?0x82472a:0xf8d9a1,'paint',12);
    for(let m=0;m<5;m++)h.ball(u+Math.sin(m*1.26)*.22,1.088,6.94+.21*Math.cos(m*1.26),.133,.109,.133,k===2?0x85331b:wall);
   }else{
    h.cyl(u,.939,6.94,.348,.23,0xac773c,'paint',12,.43);
    for(let m=0;m<8;m++){
     const tint=[0x416437,0x718839,0xc39b54,0x586530,0xae6027][(i+2+j)%5];
     h.ball(u+Math.cos(.794*m)*.26,1.08+.037*(m%3),6.94+.26*Math.sin(.794*m),.139,.14+(i%3)*.039,.14,tint,'paint',6);
    }
   }
  }
  if(k===0){
   for(const s of pair)h.box(x+s*2.16,5.68,7.17,.06,1.85,.09,wood);
   h.box(x,6.35,7.17,4.3,.056,.089,wood);
   for(const j of [-1,0,1])h.box(x+j,5.91,7.17,.772,.91,.04,j===0?0xd7ccaf:0x4e565d);
  }
 }
 for(const x of [-20.09,20.09]){
   for(const z of [-3,1])panes(h,x,5.4,z,1.44,1.81,false,Math.sign(x)*pi/2);
   h.box(Math.sign(x)*19.83,1.68,5.46,.339,3.42,2.13,stone);
 }
}

// South elevation after the historical drawing published with the
// restoration survey. https://www.thepaper.cn/newsDetail_forward_18684317
function majorSeminary(h,night){
 const render=0xafa184,band=0xd6c9ae,shutter=0x533a30;
 function casement(x,y,z,w,angle,lit){
  const c=Math.cos(angle),s=Math.sin(angle);
  h.box(x,y,z,w+.32,2.79,.23,band,'paint',angle);
  if(lit){panes(h,x+s*.116,y,z+c*.116,w,2.46,true,angle);return;}
  h.box(x+s*.12,y,z+c*.12,w,2.44,.115,shutter,'paint',angle);
  for(const k of [-.43,0,.43])h.box(x+c*w*k+.216*s,y,z-s*w*k+.216*c,.065,2.46,.078,dark,'paint',angle);
  for(const j of [-.91,-.46,0,.46,.91])h.box(x+.192*s,y+j,z+.192*c,w,.053,.046,wood,'paint',angle);
 }
 for(const [i,[x,z,w,d,e,r]] of townBlocks.major.entries()){
  const front=z+d/2;
  h.box(x,e/2-.126,z,w,e+.25,d,i===3?band:render);
  for(const y of [.51,3.97,7.83,11.72,15.49]){
   const foot=y<1,dim=y===3.97||y>15?.49:.215;
   h.box(x,y,z,w+dim,foot?1.03:dim*.61,d+dim,foot?stone:band);
  }
  if(i===4){
   ridge(h,x,z,w,d,e,r,0x6d4a3d,true);
   for(const s of pair)for(let j=0;j<4;j++)lancet(h,s*6.61,4.68,-19+6.56*j,1.57,9.83,s*pi/2,light,night?cream:slate,night?'glow':'paint',true);
   for(let j=-1;j<=1;j++)lancet(h,j*3.4,4.68,-23.12,1.29,9.83,pi,light,slate);
   continue;
  }
  if(i!==3)ridge(h,x,z,w,d,e,r,0x714d3e,i!==0);
  const n=[15,6,6,3][i],pitch=(w-1.41)/n;
  for(let j=0;j<n;j++){
   const a=x+(j-(n-1)/2)*pitch;
   if(i===0&&Math.abs(a)<6.77)continue;
   for(let f=0;f<4;f++){
    const y=2.11+3.86*f;
    if(!f&&i===3&&j===1)doors(h,0,.04,front+.05,2.51,3.34);
    else casement(a,y,front+.083,i===0||i===3?1.73:1.48,0,night&&(i+3*j+f)%10<2);
    if(i===0)casement(a,y,4.92,1.86,pi,false);
    if(i!==0&&i!==3)casement(a,y,z-d/2-.09,1.48,pi,false);
   }
   if(i===0){
    h.box(a,16.35,front+.041,1.74,1.5,1.41,band);
    h.box(a,16.51,front+.777,1.06,.971,.15,slate);
    ridge(h,a,front+.045,1.94,1.71,17.08,.55,slate,true);
   }
  }
  if(i===3||i===1||i===2){
   for(const s of pair){
    const x0=x+s*(w/2-.63);
    h.box(x0,9.72,front+.31,.684,11.9,.73,band);
    h.cyl(x0,16.16,front+.36,.31,1.19,stone,'paint',8,.17);
    h.ball(x0,16.93,front+.36,.244,.31,.244,trim);
   }
   h.box(x,15.75,front+.33,w+.79,.33,.962,band);
  }
  if(i!==1&&i!==2)continue;
  for(const s of pair){
   h.rod([x+s*7.68,15.73,front+.42],[x,19.68,front+.42],.24,band);
   for(let j=0;j<10;j++){
    const u=x+s*7.61,v=z-18.75+4.19*j;
    if(s*x<0&&v>4.5)continue;
    for(let f=0;f<4;f++)casement(u,2.11+3.86*f,v,1.87,s*pi/2,night&&(j*2+f)%9===1);
   }
  }
  h.rod([x,16.48,front+.37],[x,16.48,front+.44],.947,slate,'paint',18);
 }
 h.box(0,17.45,19.56,5.07,3.93,7.28,band);
 h.box(0,19.59,19.56,6.21,.52,7.88,stone);
 for(const s of pair){
  h.quad([s*6.9,15.72,23.27],[s*2.31,15.72,23.27],[s*2.31,19.65,23.27],[s*3.75,16.82,23.27],band);
  h.rod([s*6.9,15.78,23.31],[s*3.75,16.89,23.31],.173,trim);
  h.rod([s*3.75,16.89,23.31],[s*2.44,19.29,23.31],.173,trim);
  h.box(s*1.97,17.57,23.27,.32,3.6,.33,trim);
 }
 lancet(h,0,16.11,23.24,.96,3.09,0,light,slate);
 h.quad([-3.18,19.83,23.49],[3.18,19.83,23.49],[0,21.91,23.49],[0,21.91,23.49],band);
 h.sign(0,20.38,23.56,2.08,.79,'1928',iron,band);
 h.sign(0,15.37,23.96,6.87,.673,'GRAND SÉMINAIRE',iron,band);
 cross(h,0,22.02,23.35,1.06,iron);
}
