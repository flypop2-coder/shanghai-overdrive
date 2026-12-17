import {kit,finish,sides,glass,arch,door,polygon} from './nanking-street.js';
import {arcade,bay,normanYaw} from './ferguson-plan.js';
import {GameModelLoader} from '../game-model-loader.js';

const both=[-1,1],pi=Math.PI,brick=0x804531,umber=0x653321,slate=0x42464a,white=0xeddebf,putty=0xc6b8a1,
 wood=0x492a1d,ivory=0xf7e4bd,pine=0x20443c,iron=0x212b2c,terra=0x984930,brass=0xc89340,blue=0x274557;
const lit=0xffca77;

// Retain the measured envelopes and the licensed turned stone and ironwork.
// Upper casements at the Midget corner are drawn separately, replacing the
// photograph with the steel lights and sill bands in the surviving film.
export async function oldResidences(plots){
 const loader=new GameModelLoader();
 const shells=plots.ferguson.lots.filter(q=>q.url);
 return Promise.all(shells.map(async q=>{
  const {scene}=await loader.loadAsync(q.url);
  scene.name=q.name;scene.position.set(q.x,-.045,q.z);
  scene.traverse(o=>{
   if(!o.isMesh)return;
   if(/百叶|橱窗|金属门牌|实景立面|花箱|叶阴|叶面|花瓣/.test(o.material.name))o.visible=false;
   o.castShadow=o.receiveShadow=true;
  });
  return scene;
 }));
}
export function historicalLighting(models,night){
 for(const scene of models)scene.traverse(o=>{
  if(o.isMesh&&o.material.emissive){
   o.material.emissiveIntensity=night?(/亮灯|乳白灯/.test(o.material.name)?.83:.133):.026;
  }
 });
}
function sash(w,x,y,width,night,k=3){
 glass(w,x,y,.079,width,1.848,night,k);
 for(const s of both)w.box(x+s*(width*.5+.114),y,.141,.126,2.031,.202,putty);
}
function relief(w,x,y,r){
 for(const s of both)w.box(x+s*r,y-.941,.227,.134,1.983,.298,putty);
 arch(w,x,y,r,.313,true);
}
function cornice(w,y,d,color){
 w.box(0,y,.043,w.length+.07,.179,d,color);
 w.box(0,y+.121,.047,w.length+.07,.068,d+.138,white);
}
function streetArcade(h,q,night){
 const at=(s,y,d)=>{const p=arcade(s,d);return [p.x-q.x,y,p.z-q.z];};
 const b=(s,y,d,w,H,D,c,k='paint')=>h.box(...at(s,y,d),w,H,D,c,k,normanYaw);
 const shop=['西點','綢布','理髮','西服','鮮花','皮件','洋行','諾 曼 底 公 寓','書報','照相','鞋帽','洋貨','咖啡','鐘錶','藥房'];
 // Narrow bands in the pavement continue between the piers.
 b(30.44,-.048,-.331,60.871,.089,3.988,0xa89d89);
 for(const d of [-2.074,-1.987,-.774,-.687,.192])b(30.44,-.0015,d,60.869,.006,.041,0x554b40);
 for(let i=0;i<90;i++){
  const s=(i+.5)*bay/6;
  b(s,-.001,-1.383,bay/6-.015,.007,1.143,i%3?0xcabda2:0xc4b69d);
  b(s,-.001,.932,bay/6-.016,.007,1.351,i%2?0x9c9385:0xa0998c);
 }
 // Recessed cabinets remain behind the two-metre covered public walk.
 for(let j=0;j<15;j++){
  const x=(j+.5)*bay,center=j===7,barber=j===2;
  if(j%2){
   h.cyl(...at(x,3.538,-1.239),.286,.073,brass,'paint',12);
   h.cyl(...at(x,3.474,-1.239),.217,.082,night?lit:ivory,night?'glow':'paint',12);
  }
  const finish=center?umber:[pine,wood,blue,umber][j%4];
  b(x,1.524,-2.734,3.514,2.86,.041,night?0xca874c:0x49433e,night?'glow':'paint');
  if(center||barber){
   for(const s of both){
    b(x+s*.784,1.362,-2.362,1.532,2.693,.135,finish);
    b(x+s*.784,1.618,-2.284,1.248,1.741,.057,night?lit:0x6a7b77,night?'glow':'paint');
    b(x+s*.138,1.136,-2.166,.041,.489,.05,brass);
    for(const t of both)b(x+s*.784+t*.207,1.612,-2.236,.043,1.779,.057,finish);
    for(let k=0;k<3;k++)b(x+s*.784,1.03+.553*k,-2.23,1.271,.043,.057,finish);
   }
  }else{
   for(const y of [.55,1.229,1.781]){
    b(x,y,-2.504,3.182,.055,.329,finish);
    for(let k=-3;k<=3;k++){
     b(x+k*.419,y+.17,-2.497,.238,.268,.176,[white,terra,wood,pine,putty][(j+k+9)%5]);
     b(x+k*.419,y+.168,-2.399,.178,.093,.014,ivory);
    }
   }
  }
  b(x,2.987,-2.176,3.341,.521,.217,finish);
  b(x,2.714,-2.176,3.372,.039,.244,brass);
  h.sign(...at(x,2.981,-2.054),center?2.97:1.982,.36,center?'NORMANDIE':shop[j].split('').reverse().join(''),ivory,finish,normanYaw);
  if(barber){
   for(let k=0;k<11;k++)h.cyl(...at(x+1.555,1.017+k*.137,-2.061),.101,.144,[terra,ivory,blue,ivory][k%4]);
   h.ball(...at(x+1.555,2.512,-2.061),.148,.148,.148,ivory,'glow');
  }
 }
 // Small cream stone jambs replace the modern case and plaque at the point.
 const ring=q.polygon;
 sides(h,ring,(w,i)=>{
  if(i>=17&&i<=35){
   w.box(0,1.377,-.93,w.length+.208,2.88,.11,wood);
   w.pane(0,1.54,-.847,w.length+.115,1.853,night?lit:0x435658,night);
  }
 });
}
function midget(h,q,night){
 const ring=q.polygon;
 sides(h,[ring[1],ring[0]],(w,i)=>{
  if(i)return;
  for(let j=0;j<4;j++){
   const y=3.323+j*3.219;
   glass(w,0,y+1.799,.127,3.043,1.601,night&&j===0,5);
   w.box(0,y+.914,.167,3.914,.139,.702,putty);
   w.box(0,y+2.744,.244,4.106,.19,.878,white);
   for(const s of both)for(const d of [0,.29])w.box((1.802+d)*s,y+1.792,.138,.165,2.884,.285,putty);
  }
  cornice(w,16.32,.73,white);
  w.box(0,1.466,.167,3.322,2.843,.209,putty);
  for(const s of both)for(let j=0;j<5;j++)w.box(s*(.191+j*.313),2.326,.291,.274,.428,.09,iron);
  w.box(0,2.974,.223,4.126,.143,1.15,white);
 });
}
// Corner parapets, coarse spandrels and three pairs of stepped balconies
// follow the original drawing reproduced by Xuhui, without the later storey.
function cornerHouse(h,q,night){
 const ring=q.polygon,H=q.h;
 polygon(h,ring,H,slate);
 sides(h,ring,(w,i)=>{
  const W=w.length;
  w.pane(0,H*.5-.046,0,W,H+.093,0xcab99c);
  for(const y of [.258,3.482,H-.492,H-.16])cornice(w,y,.416,putty);
  for(let j=0;j<3;j++){
   const y=5.192+j*3.129;
   w.box(0,y,.011,W,1.811,.048,0x8c8072);
   const count=Math.ceil(W/4.821);
   for(let k=0;k<count;k++)glass(w,W*((k+.5)/count-.5),y,.075,Math.min(W/count-.437,2.681),1.526,night&&(j*3+i+k)%6===3,4);
   if(i===1||i===2){
    w.box(0,y-.978,.503,W,.223,1.083,white);
    for(const t of [0,.374,.734])w.box(0,y-.73+t,1.014,W,.149,.147,putty);
    for(const s of both)w.box(s*(W*.5-.045),y-.462,.611,.098,1.024,.872,iron);
   }
  }
  if(i===0||i===3){
   for(let j=0;j<3;j++){
    const x=W*(j-1)*.306;
    if(j===1)door(w,0,2.83,.102,1.983);
    else glass(w,x,1.741,.084,1.972,2.205,night,3);
   }
   w.box(0,3.088,.72,W,.204,1.71,white);
  }else if(i===1||i===2)glass(w,0,1.66,.088,W*.777,2.317,night,3);
  else for(const s of both)glass(w,W*.186*s,1.791,.09,1.759,1.609,false);
  w.box(W/2-.11,6.681,.087,.194,13.302,.161,white);
 });
}

export function pitched(h,x,z,w,d,H,rise,tint){
 const a=w/2+.53,b=d/2+.557,r=Math.max(.15,a-b*.566);
 for(const s of both){
  const edge=z+s*b,A=[x-r,H+rise,z],B=[x+r,H+rise,z];
  h.quad([x-a,H,edge],[x+a,H,edge],B,A,tint);
  h.quad([x+s*a,H,z-b],[x+s*a,H,z+b],s>0?B:A,s>0?B:A,tint);
  h.box(x,H-.113,edge,w+1.061,.196,.27,wood);
  for(let j=-14;j<=14;j++)h.rod([x+a*j/14,H+.053,edge],[x+r*j/14,H+rise+.024,z],.068,tint===slate?iron:umber,'paint',5);
 }
 h.box(x,H+rise,z,r*2+.335,.219,.214,tint);
}
function courtWall(h,q){
 const b=h.box,x=q.w/2,z=q.d/2+q.margin-3.211;
 if(z<q.d/2+1.04)return;
 b(0,-.075,(z+q.d/2)/2,q.w,.055,z-q.d/2,0x58603c);
 b(0,-.033,(z+q.d/2)/2,3.534,.021,z-q.d/2,putty);
 for(const s of both){
  const u=(x+1.714)*.5*s;
  b(u,.892,z,x-1.714,1.934,.326,putty);
  b(u,1.881,z,x-1.714,.154,.474,slate);
  b(1.794*s,1.131,z,.558,2.392,.498,white);
  b(1.794*s,2.329,z,.673,.127,.658,wood);
  for(const y of [.283,1.396,1.684])b(.783*s,y,z,1.544,.085,.11,iron);
  for(let j=0;j<12;j++)b((.093+.129*j)*s,.936,z,.037,1.806-.015*j,.053,iron);
  for(let j=0;j<8;j++)h.ball((2.318+j*(x-3)/8)*s,1.214,z-1.217,1.037,1.097+.4*Math.sin(j*11),.951,j%2?0x365639:0x526338,'paint',6);
 }
}
function residence(h,q,night){
 const b=h.box,{key,w,d}=q;
 const dayu=key.startsWith('dayu'),island=key==='isola',court=key==='court'||key==='huang',esp=key==='espana';
 const floors=court?4:dayu||island?2:3,H=q.h-(court?.56:2.546),dh=H/floors;
 const tone=court?(key==='huang'?putty:0x765449):dayu?0xcec5ad:esp?0xe8ce9f:white;
 const A=w/2,D=d/2,F=D-(dayu||island?3.614:esp?1.688:.81);
 b(0,H*.5-.06,(F-D)/2,w,H+.12,F+D,tone);
 if(!court)pitched(h,0,(F-D)*.5,w,D+F,H,q.h-H,dayu?slate:terra);
 else{
  b(0,H+.038,0,w+.93,.337,d+.874,putty);
  b(0,H+.359,0,w-.26,.355,d-.173,slate);
 }
 sides(h,[[-A,-D],[A,-D],[A,F],[-A,F]],(wall,k)=>{
  for(let j=0;j<=floors;j++)cornice(wall,j*dh,.312,court?white:putty);
  const n=k===2?5:Math.max(3,Math.round(wall.length/4.191));
  for(let i=0;i<n;i++){
   const u=wall.length*((i+.5)/n-.5),pitch=wall.length/n;
   if(court)wall.box(u-pitch*.5,H*.5,.117,.312,H,.426,putty);
   for(let l=0;l<floors;l++){
    const y=dh*(l+.536),lit=night&&(i+k*8+l*3)%7===1;
    if(k===2&&l===0&&(q.key==='pair'?i===1||i===3:i===2)){
     door(wall,u,2.791,.222,2.376);
     if(dayu||esp)arch(wall,u,2.816,1.221,.375,true);
    }else{
     const W=Math.min(2.828,pitch*.552);
     sash(wall,u,y,W,lit,4);
     if(dayu||esp||island&&l===0)relief(wall,u,y+.74,W/2+.147);
     if(court&&k===2&&i%2===1&&l>0){
      wall.box(u,y-.973,.538,W+.788,.201,1.24,white);
      for(let m=-7;m<=7;m++)wall.box(u+m*.225,y-.343,1.084,.033,1.016,.036,iron);
      for(const dy of [-.779,.11,.238])wall.box(u,y+dy,1.084,3.401,.046,.059,iron);
     }
    }
   }
  }
 });
 if(island||dayu){
  const positions=island?[-10.26,-5.13,0,5.13,10.26]:[-8.556,-4.278,0,4.278,8.556];
  const pitch=positions[1]-positions[0];
  b(0,dh,D-1.62,pitch*5,.311,3.934,putty);
  b(0,H-.206,D-1.602,pitch*5,.257,4.073,umber);
  for(const x of positions){
   for(let k=0;k<2;k++){
    const y=k*dh;
    b(x-pitch/2,y+dh/2,D-.24,.532,dh,.524,white);
    if(island||k===0){
     const r=(pitch-.516)/2,Y=dh-.205-r*.609;
     const point=i=>[x-r*Math.cos(i*pi/16),y+Y+r*.609*Math.sin(i*pi/16),D-.24];
     for(let j=0;j<16;j++){
      const a=point(j),b=point(j+1);
      h.quad(a,b,[b[0],y+dh,D-.24],[a[0],y+dh,D-.24],white);
      h.rod(a,b,.169,putty,'paint',6);
     }
    }
    if(k){
     b(x,dh+.43,D-.249,pitch,.862,.26,white);
     b(x,dh+.913,D-.249,pitch,.102,.381,dayu?slate:terra);
    }
   }
  }
  b(pitch*2.5,H/2,D-.24,.557,H,.53,white);
  if(dayu){
   for(const s of both){
    const x=s*(A-1.831);
    b(x,H*.5,D-1.88,3.942,H,4.471,tone);
    pitched(h,x,D-1.848,3.852,4.55,H,1.831,slate);
    for(const y of [2.18,6.134]){
     b(x,y,D+.376,2.27,2.046,.183,iron);
     for(const t of [-1,0,1])b(x+t*.695,y,D+.472,.612,1.895,.081,0x55645b);
    }
   }
  }
 }else if(esp){
  for(const s of both){
   const x=s*6.883;
   b(x,5.021,D-.825,4.199,10.062,1.789,tone);
   for(let i=0;i<17;i++){
    const y=10.377+.627*Math.cos(pi*(i-8)/8);
    b(x+(i-8)*.252,y-.66,D-.031,.254,1.399,.32,tone);
    b(x+(i-8)*.252,y+.055,D-.034,.256,.115,.497,pine);
   }
   for(let j=0;j<3;j++){
    const y=1.71+j*3.323;
    b(x,y,D+.13,1.38,2.134,.183,pine);
    b(x,y,D+.24,1.147,1.963,.138,night&&j===1?lit:iron);
    for(let i=-3;i<=3;i++)b(x+i*.222,y-1.058,D+.317,.184,.176,.283,pine);
   }
  }
 }
 courtWall(h,q);
}

const coats=[0xb7a684,0xc4ba9e,0xd0c5ab,0xc4a382,0x926148];
const fascia=[pine,wood,umber,blue];

// The north entrance has a small projecting porch. The long south
// loggia, three recessed dormers and its lawn face away from the street.
function shipowner(h,night){
 const b=h.box,cream=0xf1e6cb,moss=0x3e5c39,sand=0xcebd9d,clay=0x953f26;
 const wing=(x,z,w,d,H,n,cols)=>{
  b(x,H/2-.084,z,w,H+.168,d,cream);
  b(x,H-.126,z,w+.51,.23,d+.51,white);
  b(x,.171,z,w+.24,.49,d+.24,putty);
  const a=w/2,c=d/2;
  sides(h,[[x-a,z-c],[x+a,z-c],[x+a,z+c],[x-a,z+c]],(wall,k)=>{
   const m=k%2?Math.round(d/3.752):cols;
   for(let j=0;j<m;j++){
    const u=wall.length*((j+.5)/m-.5);
    for(let i=0;i<n;i++){
     const front=k===2,south=!k;
     if(front&&!i&&j===m>>1){
      door(wall,u,2.961,.154,2.232);
      wall.box(u,2.973,.155,2.578,.192,.323,putty);
      continue;
     }
     const long=n===2&&south&&j>0&&j<m-1;
     const width=long?2.51:1.691,t=long?2.714:1.914,y=H/n*(i+.506);
     glass(wall,u,y,.067,width,t,night&&(j+i+k)%4===1,long?5:3);
     for(const s of both){
      wall.box(u+s*(width/2+.098),y,.096,.119,t+.144,.161,pine);
      if(front&&!long&&n===2){
       const l=u+s*(width/2+.394);
       wall.box(l,y,.054,.466,t,.072,pine);
       for(let n=0;n<11;n++)wall.box(l,y-.842+n*.168,.105,.452,.044,.068,0x304437);
      }
     }
     if(long)for(const r of [.216,-.135,-.324])wall.pane(u,y+t*r,.154,width,.042,iron);
    }
   }
  });
  if(n===1){
   b(x,H+.023,z,w-.27,.117,d-.27,slate);
   for(const s of both)b(x+s*(a-.094),H+.176,z,.198,.351,d,cream);
  }
 };
 const X=11.954,F=25.545,R=11.17,z=(F+R)/2,H=7.617;
 b(0,-.084,0,57.32,.042,84.19,0x566735);
 b(0,-.051,33.618,55.96,.064,16.35,sand);
 b(13.494,-.045,15.462,2.876,.066,20.28,0xae9e80);
 b(0,-.02,9.575,24.136,.107,3.302,putty);
 b(0,-.034,40.037,4.969,.069,4.61,putty);
 for(const s of both){
  b(s*28.52,1.04,0,.296,2.38,84.03,white);
  b(s*28.52,2.225,0,.423,.122,84.03,slate);
  b(s*15.553,1.035,41.946,26.066,2.38,.314,cream);
  b(s*15.553,2.207,41.946,26.206,.162,.493,slate);
  b(s*2.826,1.352,41.92,.614,2.845,.621,white);
  b(s*2.826,2.765,41.92,.86,.196,.814,slate);
  h.ball(s*2.826,3.074,41.92,.247,.256,.247,night?lit:ivory,night?'glow':'paint');
  // Both iron leaves lie back against the piers. The five metre
  // opening is clear all the way between the forecourt and road.
  for(let i=0;i<15;i++)b(s*2.558,1.024,41.86-i*.162,.073,1.886,.041,pine);
  for(const y of [.143,1.444,1.86])b(s*2.558,y,40.723,.107,.089,2.408,iron);
 }
 b(0,1.042,-41.94,57.046,2.38,.323,white);
 b(0,2.213,-41.94,57.142,.137,.454,slate);
 wing(0,z,X*2,F-R,H,2,5);
 wing(-16.312,20.279,8.736,16.296,4.322,1,3);
 wing(18.671,34.898,10.359,7.369,3.672,1,3);
 pitched(h,0,z,2*X,F-R,H,4.323,clay);
 for(const s of both){
  b(s*7.953,10.715,z-.431,.89,3.064,1.227,cream);
  b(s*7.953,12.278,z-.431,1.056,.211,1.382,putty);
  for(let j=-28;j<=28;j++)b(j*.432,H-.157,z+s*7.668,.156,.271,.53,wood);
  b(s*4.438,1.837,26.687,.447,3.804,.441,cream);
  for(const t of [-1,1])b(s*4.438,1.912+t*1.698,26.687,.692,.36,.663,sand);
  h.cyl(s*1.615,1.829,26.756,.238,3.641,white,'paint',16,.188);
  for(const y of [.235,3.37])b(s*1.615,y,26.756,.617,.347,.631,putty);
 }
 b(0,3.739,26.337,9.634,.465,1.91,cream);
 b(0,4.025,26.337,10.042,.143,2.161,sand);
 for(let j=0;j<3;j++)b(0,.069+j*.093,27.079-j*.288,5.117,.168,1.284,putty);
 h.ball(0,3.24,26.262,.21,.226,.21,night?lit:ivory,night?'glow':'paint');
 b(0,3.663,10.394,14.422,.274,1.837,cream);
 for(const y of [3.89,4.573,4.778])b(0,y,9.567,14.33,.068,.079,iron);
 for(let i=-35;i<=35;i++)b(.202*i,4.267,9.567,.044,1.033,.049,iron);
 for(const x of [-7.091,-2.394,2.394,7.091]){
  b(x,1.871,9.653,.312,3.717,.324,cream);
  b(x,4.289,9.621,.105,1.041,.106,iron);
 }
 // The curved dormer heads and the tile vault behind them are
 // visible from the upstairs rooms and when crossing by air.
 for(const x of [-3.361,0,3.361]){
  const at=(k,d,r=1.09)=>[x+r*Math.cos(k*pi/16),9.414+r*Math.sin(k*pi/16),d];
  const a=13.443;
  for(let i=0;i<16;i++){
   h.quad(at(i,a),at(i+1,a),[x,9.414,a],[x,9.414,a],i%5?iron:0x464c48);
   h.quad(at(i,a-.14,1.216),at(i+1,a-.14,1.216),at(i+1,16.8,1.216),at(i,16.8,1.216),terra);
   h.rod(at(i,a-.131,1.219),at(i+1,a-.131,1.219),.098,clay,'paint',6);
   if(i%4===0)h.rod([x,9.414,a-.031],at(i,a-.031),.041,wood);
  }
  b(x,9.223,a,2.152,.399,.047,iron);
  b(x,9.06,a-.022,2.359,.095,.157,sand);
  for(const s of both)b(x+s*1.14,9.203,a+.634,.182,.52,1.429,terra);
 }
 // Patchy low planting and a few pots only around the perimeter,
 // preserving the broad unbroken centre in the photographic record.
 for(const s of both){
  b(s*8.319,-.011,30.458,9.461,.126,4.745,0x526537);
  for(let i=0;i<31;i++){
   const x=s*(19.543+Math.sin(i*5.32)*2.222);
   h.ball(x,.581,-35+i*1.35,1.48,1.027+.38*Math.cos(i),1.421,i%3?moss:0x244635,'paint',6);
  }
  for(let i=0;i<13;i++){
   const x=(4.312+.66*i)*s;
   h.ball(x,.351,29.05+Math.sin(i*4.1),.788,.643,.82,i%3?moss:0x334d2b,'paint',6);
  }
  for(const x of [4,9]){
   h.cyl(s*x,.296,8.902,.239,.536,terra,'paint',10,.374);
   h.ball(s*x,.679,8.902,.342,.374,.345,moss);
   for(let j=0;j<6;j++)h.ball(s*x+Math.cos(j)*.214,.947+.089*Math.cos(j*2),8.902+Math.sin(j)*.2,.103,.119,.137,j%3?0x9d4136:ivory,'paint',6);
  }
 }
}
function homeGarden(h){
 const b=h.box,x=12.24,f=10.635;
 b(0,-.074,.43,2*x,.053,20.621,0x56663c);
 b(0,-.028,8.498,2.605,.052,4.25,putty);
 for(const s of both){
  const u=(x+1.515)*.5*s;
  b(u,.428,f,x-1.515,1.121,.286,brick);
  b(u,1.018,f,x-1.515,.148,.367,white);
  for(const y of [1.189,1.853])b(u,y,f,x-1.515,.064,.097,iron);
  for(let i=0;i<42;i++)b((1.685+i*.252)*s,1.492,f,.033,1.052,.036,iron);
  b(x*s,.958,.265,.252,2.17,20.694,brick);
  b(x*s,2.056,.265,.319,.114,20.725,slate);
  for(const a of [1.575,6.881,x]){
   b(a*s,1.05,f,.518,2.364,.512,brick);
   b(a*s,2.21,f,.667,.162,.674,putty);
  }
  for(let i=0;i<9;i++)h.ball((2.576+i*1.077)*s,.928,f-1.271,1.114,.928+.35*Math.sin(i*3.93),.946,i%2?0x465739:0x395736,'paint',7);
 }
}
export function villas(h,q,night){
 const {w,d,h:H,seed,angle}=q,X=w*.466,Z=d*.5,shops=q.key==='stores';
 const pt=(x,y,z)=>[q.x+q.a*x-q.b*z,y,q.z+q.b*x+q.a*z];
 const b=(x,y,z,W,T,D,c,k='paint')=>h.box(...pt(x,y,z),W,T,D,c,k,angle);
 const color=coats[seed%5],tile=seed%3?terra:slate;
 const levels=H>10?3:2,Y=shops?H-.156:H-1.736,dy=Y/levels;
 b(0,Y*.5-.053,0,X*2,Y+.106,d,color);
 if(shops)b(0,Y,0,w+.109,.324,d+.606,putty);
 else{
  for(const s of both){
   const end=pt(s*(X-2.64),H,0),start=pt(-s*(X-2.64),H,0),z=s*(Z+.32);
   h.quad(pt(-s*(X+.35),Y,z),pt(s*(X+.35),Y,z),end,start,tile);
   h.quad(pt(s*(X+.35),Y,z),pt(s*(X+.35),Y,-z),end,end,umber);
   b(0,Y-.075,z,2*X+.713,.162,.216,wood);
  }
  b(X*.533,H-.613,-1.816,.76,2.384,1.163,brick);
  const z=Z+q.margin-2.935;
  for(const s of both){
   b(s*(w+3.271)*.25,.897,z,w*.5-1.633,1.976,.335,color);
   b(s*(w+3.271)*.25,1.889,z,w*.5-1.623,.127,.476,tile);
   b(s*1.692,1.234,z,.467,2.594,.499,brick);
  }
  b(0,1.056,z,3.198,2.233,.143,fascia[seed%4]);
 }
 // End walls are visible through side lanes and above the next plot.
 for(const s of both){
  for(const j of [-1,1])for(let k=0;k<levels;k++){
   const z=j*Z*.456,y=(k+.496)*dy,on=night&&(seed+k+j+s)%5===2;
   b(s*(X+.04),y,z,.105,1.782,1.548,on?lit:0x344343,on?'glow':'paint');
   b(s*(X+.112),y+.391,z,.093,.068,1.602,iron);
   b(s*(X+.114),y-.919,z,.241,.103,1.869,putty);
  }
 }
 const n=Math.max(3,Math.floor(w/4.815)),pitch=w*.91/n;
 for(let j=0;j<n;j++){
  const x=(j+.5-n*.5)*pitch;
  for(let k=0;k<levels;k++){
   const y=(k+.511)*dy,a=shops&&!k?pitch*.845:Math.min(2.387,pitch*.56),height=shops&&!k?2.953:1.846;
   const on=night&&(seed+k*5+j*3)%7<(shops&&!k?5:2);
   b(x,y,Z+.049,a+.256,height+.251,.152,putty);
   b(x,y,Z+.151,a,height,.134,on?lit:0x374344,on?'glow':'paint');
   b(x,y,Z+.233,.054,height,.051,iron);
   b(x,y+height*.183,Z+.235,a,.047,.049,iron);
   b(x,y,-Z-.046,1.671,1.741,.152,0x354344);
   if(!shops&&seed%3===1)for(const s of both)b(x+s*(a*.5+.283),y,Z+.167,.395,height+.109,.093,pine);
   if(k===0&&shops){
    const c=fascia[(seed+j)%4];
    b(x,dy-.406,Z+.267,pitch-.069,.705,.352,c);
    b(x,dy-.794,Z+.593,pitch-.195,.078,1.342,c);
    b(x,dy-.936,Z+1.221,pitch-.195,.258,.093,c);
    for(const s of both)b(x+s*pitch*.214,1.689,Z+.218,.098,2.743,.107,wood);
   }
  }
 }
}
export function fergusonFronts(scene,plots,night){
 const groups=new Map();
 for(const q of plots.ferguson.lots){
  const key=q.name||[Math.floor(q.x/133),Math.floor(q.z/133)].join('/');
  if(!groups.has(key))groups.set(key,{x:q.x,z:q.z,rows:[]});
  groups.get(key).rows.push(q);
 }
 return (x,z)=>{
  for(const g of groups.values()){
   const q=g.rows[0],show=(g.x-x)**2+(g.z-z)**2<(q.name?597:397)**2;
   if(show&&!g.root){
    const h=kit();
    if(q.name){
     if(q.key==='mansion')streetArcade(h,q,night);
     else if(q.key==='midan')midget(h,q,night);
     else if(q.key==='guofumen')cornerHouse(h,q,night);
     else if(q.key==='jardin')shipowner(h,night);
     else if(q.key==='bajin')homeGarden(h);
     else residence(h,q,night);
     h.root.position.set(q.x,0,q.z);h.root.rotation.y=q.key==='bajin'?-1.7875:q.angle;
    }else for(const a of g.rows)villas(h,a,night);
    g.root=finish(h,q.name||'福开森路 · 花园住宅与街铺');scene.add(g.root);
   }
   if(g.root)g.root.visible=show;
  }
 };
}
