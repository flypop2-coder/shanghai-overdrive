import {kit,finish,sides,glass,arch,door,polygon} from './nanking-street.js';
import {rectangle,lantern} from './creek-plan.js';
import {upperDesigns} from './suzhou-street.js';
import {moorings} from './creek-life.js';

const pi=Math.PI,red=0x8a3e2d,bright=0xb26044,brick=0x784436,sand=0xb79f80,
 light=0xe5d3af,ivory=0xf8e8c7,grey=0x94846e,dark=0x252926,teak=0x572917,
 gold=0xbe8847,bronze=0x655342,slate=0x414342,tile=0x653627,cream=0xd4c4a3,green=0x183733;
const pair=[-1,1];
function skin(h,ring,base,top,c,roof){
 sides(h,ring,w=>w.box(0,(base+top)*.5,-.15,w.length+.034,top-base,.307,c));
 polygon(h,ring,top,roof);
}
function course(w,y,d,c=light,t=.19){
 w.box(0,y,d/2-.081,w.length+.157,t,d+.169,c);
}
function fan(w,x,y,r,z,col){
 for(let j=0;j<9;j++){
  const angle=pi*j/9;
  const a=x+Math.cos(angle)*r*.8,b=y+Math.sin(angle)*r*.674;
  w.line([x,y,z],[a,b,z],.029,col);
 }
}
function parapet(w,x,y,z,W){
 w.box(x,y,z*.5,W+.13,.169,z,grey);
 for(const a of [.152,.887,.992])w.box(x,y+a,z,W,.064,.076,bronze);
 for(let j=0;j<Math.round(W/.174);j++)w.pane(x-W/2+j*.174,y+.498,z,.047,.858,dark);
}
function bay(w,x,y,W,H,lux){
 glass(w,x,y,.076,W,H,lux,W>1.8?3:2);
 for(const s of pair)w.box(x+s*(W/2+.094),y,.1,.161,H+.247,.222,cream);
 w.box(x,y+H*.5+.118,.139,W+.44,.159,.267,light);
}
// Astor House: corner drum, two great storeys between the rusticated
// base and projecting cornice, glazed fanlights, iron balcony, attic gables.
function astor(h,q,night){
 const r=q.polygon;
 skin(h,r,-.16,23.675,0xbdad92,slate);
 sides(h,r,(w,i)=>{
  const L=w.length,corner=i>2&&i<12,front=i===2||i===13;
  w.box(0,4.06,.021,L,8.164,.056,0xb6a489);
  for(const y of [.31,4.45,8.127,8.58,12.419,16.619,20.24,20.661,23.571]){
   const out=y===20.661?.883:y===8.58?.568:.212;
   course(w,y,out,y===20.24||y===8.127?grey:cream,y===20.661?.461:.216);
  }
  if(corner){
   if(!(i%2))for(let f=0;f<5;f++){
    const y=[2.02,6.17,10.42,14.546,18.51][f];
    glass(w,0,y,.154,1.219,2.234,night&&(i+f)%3===0,2);
   }
   return;
  }
  const n=Math.max(1,Math.round(L/(front?4.17:3.873))),step=L/n;
  for(let j=0;j<n;j++){
   const u=(j+.5)*step-L*.5,s=step*.43;
   const main=i===2&&Math.abs(u)<4.169;
   if(main)door(w,u,3.76,.152,step*.89);
   else{
    bay(w,u,1.711,step*.526,2.33,night&&i>0&&(j%4!==0));
    arch(w,u,2.956,step*.318,.283,true);fan(w,u,2.956,step*.32,.368,dark);
   }
   for(let k=0;k<4;k++){
    const y=[6.272,10.197,14.457,18.585][k];
    const on=night&&(j*19+i+k*5)%11<3;
    bay(w,u,y,step*(k===3?.449:.475),k===3?1.88:2.494,on);
    if(k===1)arch(w,u,11.429,step*.265,.235,true);
    if(front&&k===1)parapet(w,u,8.761,.754,step*.698);
   }
   for(const k of pair){
    w.box(u+s*k,12.623,.205,.342,8.33,.369,sand);
    for(const y of [8.913,9.223,16.211,16.479])w.box(u+s*k,y,.322,.46,.191,.43,light);
   }
   if((i===2||i===13)&&j%4===1){
    for(const k of pair)w.line([u+step*.83*k,23.796,.174],[u,25.491,.174],.181,cream);
    w.box(u,23.913,.071,step*1.293,.581,.34,cream);
    arch(w,u,23.943,1.531,.354,true);
   }
   glass(w,u,22.333,.139,1.042,1.529,night&&!((j+2*i)%4),2);
   if(front)for(const k of pair)w.box(u+k*.55,20.008,.326,.219,.647,.611,cream);
  }
  if(i===2){
   w.box(0,4.116,.861,11.196,.297,1.891,teak);
   w.box(0,4.315,1.838,10.317,.926,.126,gold);
   w.label(0,4.327,1.911,10.217,.815,'A S T O R   H O U S E',ivory,green);
   for(const s of pair){
    w.line([4.982*s,3.962,1.703],[4.982*s,5.688,.154],.048,bronze);
    w.line([4.72*s,3.955,1.366],[4.72*s,3.405,1.366],.079,dark);
    w.line([4.72*s,3.481,1.366],[4.72*s,2.998,1.366],.211,night?0xffba57:ivory);
   }
  }
 });
 // Octagonal lantern over the rounded junction, before the modern tower.
 const x=-20.64,z=21.282;
 h.cyl(x,23.163,z,5.492,2.68,cream,'paint',16);
 for(let i=0;i<8;i++){
  const a=i*pi/4,px=x+3.841*Math.sin(a),pz=z+3.841*Math.cos(a);
  h.box(px,26.051,pz,3.218,3.784,.591,sand,'paint',a);
  h.box(px+.399*Math.sin(a),26.164,pz+.399*Math.cos(a),1.346,2.496,.267,dark,'paint',a);
 }
 for(const y of [24.219,27.765,28.043])h.cyl(x,y,z,4.741,.256,light,'paint',8);
 h.cyl(x,28.65,z,4.589,1.425,slate,'paint',8,1.041);
 h.cyl(x,31.565,z,.096,4.879,bronze);
 // Roof lantern above the glass passage, plus raised service vents.
 h.box(2,24.261,-5.146,24.421,1.152,31.677,slate);
 for(const s of pair){
  const ridge=z=>[2,26.317,z],eave=z=>[2+s*2.935,24.88,z];
  h.quad(ridge(-17.2),ridge(7.1),eave(7.1),eave(-17.2),night?0xb69970:0x839398);
  h.rod(eave(-17.2),eave(7.1),.129,bronze);
  for(let j=0;j<=18;j++)h.rod(ridge(-17.2+1.35*j),eave(-17.2+1.35*j),.06,bronze);
  for(let j=0;j<=3;j++){
   const u=2+8.604*s,v=-18.81+j*8.737;
   h.box(u,25.27,v,1.283,.886,1.214,grey);
   h.box(u,25.76,v,1.496,.232,1.427,cream);
   h.cyl(u,26.117,v,.292,.642,brick);
  }
 }
}
// Historic south elevation, from the river. Two arcaded corner loggias,
// one offset stair tower. No modern extension against the quay.
function consulate(h,q,night){
 skin(h,q.polygon,-.103,13.342,cream,slate);
 sides(h,q.polygon,(w,i)=>{
  const L=w.length,n=i%2?4:10,step=L/n;
  for(const y of [.53,1.397,5.225,9.82,12.954,13.227])course(w,y,y>12?.51:.22,y<1.4?grey:light);
  for(let j=0;j<n;j++){
   const u=(j+.5)*step-L/2,porch=i===2&&(j<=1||j>=8);
   for(let k=0;k<3;k++){
    const y=[3.055,7.202,11.338][k];
    if(porch){
     w.pane(u,y,.155,step-.228,k===2?2.619:3.825,dark);
     if(k<2)arch(w,u,y+.673,step*.451,.32,true);
     if(k!==0)parapet(w,u,y-1.53,.46,step-.278);
    }else{
     bay(w,u,y,step*.451,k===2?1.721:2.552,night&&(j*3+k+i)%9<2);
     if(k===1)arch(w,u,y+1.247,step*.261,.336,true);
    }
   }
   if(i%2===0){
    w.box(u,14.219,-.48,1.39,1.881,1.286,cream);
    glass(w,u,14.074,.196,.865,1.101,false,2);
    arch(w,u,14.739,.598,.331,false);
   }
  }
 });
 const face=[[-20.08,13.231,8.339],[20.08,13.231,8.339],[18.833,16.415,6.586],[-18.833,16.415,6.586]];
 for(const s of pair){
  h.quad(...face.map(([x,y,z])=>[x,y,z*s]),tile);
  h.quad(...face.map(([x,y,z])=>[s*(y<14?20.08:18.833),y,z*Math.sign(x)]),tile);
 }
 h.box(0,16.337,0,37.751,.158,13.249,tile);
 for(const s of pair)for(let j=-2;j<=2;j++){
  const x=6.316*j,z=4.931*s;
  if(x< -10&&s<0)continue;
  h.box(x,17.121,z,1.234,1.497,.837,cream);
  h.box(x,17.878,z,1.416,.269,1.037,light);
  h.cyl(x,18.296,z,.213,.678,bronze);
 }
 // Copper lantern and dormered cap.
 const x=-15,z=-3.01;
 h.box(x,16.994,z,6.717,4.33,6.739,sand);
 h.box(x,19.067,z,7.134,.418,7.183,light);
 h.cyl(x,20.973,z,2.738,3.553,dark,'paint',8);
 for(let j=0;j<8;j++){
  const a=j*pi/4;
  h.cyl(x+2.689*Math.sin(a),21.018,z+2.689*Math.cos(a),.19,3.724,light,'paint',8);
 }
 h.cyl(x,23.147,z,3.563,1.282,slate,'paint',8,1.733);
 h.cyl(x,24.925,z,1.728,2.354,slate,'paint',8,.198);
 h.cyl(x,27.48,z,.062,3.349,bronze);
 // Stone plinth and iron river fence.
 for(let j=0;j<=15;j++){
  const x=-20.62+j*2.749;
  h.box(x,1.226,9.421,.313,2.493,.338,light);
  if(j<15){
   h.box(x+1.375,.454,9.421,2.752,.961,.241,sand);
   for(let k=1;k<9;k++)h.box(x+k*.306,1.682,9.421,.04,1.558,.047,dark);
   for(const y of [1.16,2.169])h.box(x+1.375,y,9.421,2.749,.061,.073,dark);
  }
 }
}

function gable(h,x,z,W,D,y,top,along=true,tint=tile,stone=red){
 const pt=(a,b,Y)=>along?[x+a,Y,z+b]:[x+b,Y,z+a];
 for(const s of pair){
  const a=W/2+.318,b=D/2+.391;
  h.quad(pt(-a,s*b,y),pt(a,s*b,y),pt(a,0,top),pt(-a,0,top),tint);
  h.quad(pt(s*W/2,-D/2,y-.09),pt(s*W/2,D/2,y-.09),pt(s*W/2,0,top),pt(s*W/2,0,top),stone);
  h.rod(pt(-a,b*s,y),pt(a,b*s,y),.148,bronze);
 }
 h.rod(pt(-W/2,0,top),pt(W/2,0,top),.133,tint);
}
function lancet(w,u,y,r,H,lit){
 const tint=lit?0xe3b163:0x34403f;
 w.pane(u,y+H*.5,.112,r*2,H,dark);
 for(const s of pair){
  w.pane(u+s*r*.479,y+H*.5,.128,r*.896,H-.126,tint,lit);
  w.box(u+s*(r+.064),y+H/2,.224,.141,H,.281,sand);
  w.line([u+s*r,y+H,.172],[u,y+H+r*1.62,.172],.131,light);
  for(let i=0;i<6;i++)w.pane(u+s*r*.425*(1-i/6),y+H+r*(i+.16)*.245,.119,r*.869*(1-i/6),r*.266,tint,lit);
 }
 w.box(u,y,.251,r*2.45,.157,.427,cream);
 for(let i=1;i<3;i++)w.pane(u,y+H*i/3,.164,r*2,.07,dark);
}
function church(h,q,night){
 skin(h,q.polygon,-.16,9.436,red,red);
 gable(h,0,0,q.w,14.62,9.427,15.634,true,slate);
 gable(h,0,0,q.d,12.36,9.422,15.634,false,slate);
 sides(h,q.polygon,(w,i)=>{
  const L=w.length,n=Math.max(1,Math.round(L/3.327)),step=L/n;
  for(const y of [.36,2.284,5.83,8.724,9.28])course(w,y,.097,bright,.169);
  for(let j=0;j<n;j++){
   const u=(j+.5)*step-L/2;
   lancet(w,u,2.539,.737,4.331,night&&((i+j)%3===0));
   const x=u-step*.5+.297;
   w.box(x,3.934,.159,.491,7.924,.677,brick);
   for(const y of [.5,2.39,5.921,7.99])w.box(x,y,.209,.57,.185,.876,light);
  }
  if(i===11||i===2||i===5||i===8){
   for(let k=0;k<2;k++)for(const s of pair)w.line([s*(L/2-.092),9.233+k*.32,.094],[0,15.323+k*.32,.094],.172,cream);
   w.line([0,11.387,.024],[0,11.387,.207],1.381,cream);
   w.line([0,11.387,.211],[0,11.387,.234],1.126,dark);
   for(let j=0;j<12;j++)w.line([0,11.387,.271],[Math.cos(j*pi/6)*1.102,11.387+Math.sin(j*pi/6)*1.102,.271],.046,light);
   if(i===11)door(w,0,3.157,.412,3.18);
  }
 });
 h.box(0,13.624,0,8.363,11.753,8.363,brick);
 for(const y of [15.567,19.153,19.44])h.box(0,y,0,8.812,.229,8.812,light);
 sides(h,rectangle(8.363,8.363),w=>{
  for(const x of [-2.1,0,2.1])lancet(w,x,15.688,.624,2.241,false);
 });
 for(const s of pair)for(const k of pair){
  h.box(s*3.743,17.836,k*3.743,.989,4.625,.989,red);
  h.cyl(s*3.743,21.668,k*3.743,.84,3.221,slate,'paint',4,.042);
 }
 h.cyl(0,20.026,0,4.761,1.538,red,'paint',8);
 h.cyl(0,26.074,0,4.882,10.644,slate,'paint',8,.132);
 for(let i=0;i<8;i++)h.rod([4.855*Math.sin(i*pi/4),20.766,4.855*Math.cos(i*pi/4)],[0,31.414,0],.099,bronze);
 h.cyl(0,31.977,0,.079,2.138,dark);
 h.box(0,32.548,0,1.03,.126,.141,dark);
}
function club(h,q,night){
 // West pool, red-brick clubhouse and the vanished east boat-house.
 for(const s of [-1,0,1]){
  const x=s*27.325,W=s===0?26.222:28.385,H=s?5.012:7.984;
  h.box(x,H/2-.065,0,W,H+.13,13.764,s?brick:red);
  if(s===0)gable(h,x,0,W,13.76,H,10.54,true,slate);
  else gable(h,x,0,W,13.76,H,7.383,true,s>0?slate:tile);
  sides(h,rectangle(W,13.764,x,0),(w,i)=>{
   if(i%2===1&&s===0)return;
   const n=Math.round(w.length/(s===1?5.25:3.239)),dx=w.length/n;
   for(const y of [.513,H-.269])course(w,y,.224,cream);
   for(let j=0;j<n;j++){
    const u=(j+.5)*dx-w.length/2;
    if(s===1){
     if(!i){
      w.pane(u,1.787,.09,dx*.823,3.631,dark);
      for(let k=0;k<3;k++){
       const y=1.144+k*.634;
       w.box(u,y,.279,dx*.739,.168,.357,k%2?teak:sand);
       w.box(u,y+.165,.073,dx*.884,.106,.567,teak);
      }
     }else door(w,u,3.677,.106,dx*.81);
     arch(w,u,3.418,dx*.342,.232,false);
    }else{
     bay(w,u,2.351,dx*.511,2.247,night&&j%3!==0);
     arch(w,u,3.468,dx*.311,.181,true);
     if(!s)bay(w,u,6.206,dx*.518,1.816,night&&j%4===1);
    }
   }
   if(!s){
    course(w,4.418,.174);course(w,4.669,.146,light,.107);
    if(i===2){
     door(w,0,3.843,.37,2.836);
     w.label(0,4.545,.397,9.123,.65,'SHANGHAI ROWING CLUB',ivory,green);
    }
   }
  });
 }
 for(const x of [-11.479,-8.206,-4.922,4.922,8.206,11.479])h.box(x,3.995,6.873,.435,7.979,.46,bright);
}
function capitol(h,q,night){
 const p=q.polygon;
 skin(h,p,-.12,q.h,0x9a644b,grey);
 sides(h,p,(w,i)=>{
  const L=w.length,n=Math.max(1,Math.round(L/3.664)),dx=L/n;
  w.box(0,4.716,.092,L+.124,9.554,.226,0x665140);
  for(const y of [.316,4.862,9.38,10.238,26.543,28.873,29.604])
   course(w,y,y>9?.35:.264,y>26?light:grey,.267);
  for(let j=0;j<n;j++){
   const u=(j+.5)*dx-L*.5;
   if(i===0||i>=4)door(w,u,3.732,.241,dx*.831);
   else glass(w,u,2.253,.204,dx*.685,2.812,night&&j%2,2);
   glass(w,u,7.168,.211,dx*.643,2.727,night,3);
   for(let k=0;k<5;k++){
    const y=12.04+k*3.192;
    glass(w,u,y,.179,dx*.691,2.039,night&&((13*k+5*j+7*i)%11<4),3);
    w.box(u,y-1.184,.139,dx*.728,.146,.326,sand);
   }
   w.box(u-dx*.443,18.721,.226,.361,17.151,.383,0xc3a274);
   for(const s of pair)w.line([u,26.997,.255],[u+s*.319*dx,28.347,.257],.081,sand);
   if(!(j%3))glass(w,u,27.939,.081,dx*.418,.769,false,2);
  }
  if(i===0||i>=4){
   w.box(0,4.038,.814,L+.184,.438,1.882,cream);
   w.box(0,4.376,1.721,L+.264,.162,.161,teak);
   if(i===0)w.label(1,4.754,1.776,9.746,.838,'CAPITOL  THEATRE',ivory,red);
  }
 });
 // Deco tower and stepped finials above the curved theatre entrance.
 const {u,v}=lantern;
 h.box(u,31.694,v,8.201,6.943,7.99,brick);
 for(let j=0;j<4;j++){
  const w=9.219-j*1.056;
  h.box(u,35.314+j*.782,v,w,.836,w, j%2?sand:cream);
 }
 for(let j=-2;j<=2;j++)h.box(u+j*1.441,32.818,v-4.019,.722,6.974-Math.abs(j),.309,light);
 // Align the vertical sign with the entrance tangent.
 const a=.881,x=-3.376,z=-25.759;
 h.box(x-.383,19.01,z-.319,1.991,15.33,.927,teak,'paint',a);
 for(let j=0;j<5;j++)h.sign(x-.76,24.816-j*2.813,z-.626,1.841,2.293,'光陸大戲院'[j],ivory,red,pi+a);
}
function warehouse(h,q,night){
 const {row:j,w,d,h:H,f}=q,wall=[brick,cream,0xab724d,0xd4b790,0x8d6450,sand][j%6],roof=j<13?2.011:.282;
 h.box(0,(H-roof)*.5-.101,0,w,H-roof+.202,d,wall);
 if(roof>1)gable(h,0,0,w,d,H-roof,H,true,j%2?slate:tile,wall);
 else h.box(0,H-.148,0,w+.637,.293,d+.637,light);
 const dy=(H-roof)/f;
 sides(h,q.polygon,(v,i)=>{
  const n=Math.max(2,Math.round(v.length/(i%2===0?3.867:5.668))),dx=v.length/n;
  course(v,.455,.159,grey,.52);
  for(let k=0;k<n;k++){
   const a=(k+.5)*dx-v.length*.5;
   for(let r=0;r<f;r++){
    if(r===0&&i===2&&k%4===1){
     door(v,a,dy*.783,.197,dx*.795);
     if(j>=4&&j<=7)v.label(a,dy*.889,.271,dx*.854,.574,['棧 貨','行 米','南 貨','棧 客'][j-4],ivory,teak);
    }else{
     const on=night&&(j*5+i*7+r*21+k*4)%19<5;
     glass(v,a,dy*(r+.495),.077,dx*.5,dy*.532,on,j%2?2:3);
     if(i===2&&j%3===0)arch(v,a,dy*(r+.727),dx*.283,.202,true);
    }
   }
   if(!i||i===2){
    v.box(a-dx/2+.107,(H-roof)*.5,.143,.386,H-roof,.386,j%3===1?sand:brick);
    if(j<9&&f>2&&k%3===0)parapet(v,a,dy*1.23,.587,dx*.838);
   }
  }
  for(let t=1;t<=f;t++)course(v,t*dy-.146,.236,cream);
 });
}
const build={...upperDesigns,astor,russian:consulate,church,capitol,rowing:club};
export function creekBuildings(scene,plots,net,night){
 const chunks=plots.creek.lots.filter(o=>o.row==null).map(q=>({q}));
 // Group the less elaborate premises in local batches.
 for(const q of plots.creek.lots)if(q.row!=null&&!q.museum){
  let chunk=chunks.find(c=>c.units&&Math.hypot(c.q.x-q.x,c.q.z-q.z)<174);
  if(!chunk){chunk={q,units:[]};chunks.push(chunk);}
  chunk.units.push(q);
 }
 const boats=moorings(scene,net,night);
 return (x,z,t,traffic)=>{
  for(const c of chunks){
   const q=c.q,near=(x-q.x)**2+(z-q.z)**2<(q.upper?565:763)**2;
   if(!c.root&&near){
    if(c.units){
     const origin=c.q;
     const h=kit();
     for(const a of c.units){
      const cos=a.a,sin=a.b;
      const p=(u,y,v)=>[a.x-origin.x+u*cos-v*sin,y,a.z-origin.z+u*sin+v*cos];
      const facade={
       box:(u,y,v,w,H,d,color,m,yaw=0)=>h.box(...p(u,y,v),w,H,d,color,m,a.angle+yaw),
       rod:(i,j,...args)=>h.rod(p(...i),p(...j),...args),
       quad:(i,j,k,l,...args)=>h.quad(p(...i),p(...j),p(...k),p(...l),...args),
       sign:(u,y,v,w,H,text,fg,bg,yaw=0)=>h.sign(...p(u,y,v),w,H,text,fg,bg,a.angle+yaw)
      };
      warehouse(facade,a,night);
     }
     c.root=finish(h,'北苏州路 · 沿岸街屋');
    }else{
     const h=kit();h.night=night;build[q.key](h,q,night);
     c.root=finish(h,q.name);c.root.rotation.y=q.angle;
    }
    c.root.position.set(q.x,0,q.z);scene.add(c.root);
   }
   if(c.root)c.root.visible=near;
  }
  boats(x,z,t,traffic);
 };
}
