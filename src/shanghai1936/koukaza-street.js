import {kit,finish,sides,glass,arch,door,balusters} from './nanking-street.js';
import {pitched,villas} from './ferguson-street.js';
import {archivolt,rose} from './koukaza-tracery.js';
import {globe} from './garden-works.js';

const tile=0x89412d,pale=0xf1e1bc,iron=0x212728,bronze=0xb99753,wood=0x543425,
 stone=0xb5a991,ash=0x81786c,white=0xf4e7d0,ink=0x2e3835,slate=0x454747,cream=0xdbcaab,
 brass=0xeac378,glassBlue=0x3f5458,red=0x773529,both=[-1,1],pi=Math.PI;

// South wall of the former Cercle Sportif Français as a school.
// The photographic sequence distinguishes the 1930 flat side additions
// from the earlier high, red-tiled centre and two hip-roofed bays.
function college(h,night){
 const b=h.box,wall=0x665951;
 b(0,4.651,0,94,9.574,16.28,wall);
 pitched(h,0,0,94,16.28,9.34,2.851,tile);
 for(const s of both){
  const x=s*51.468;
  b(x,4.702,0,9.358,9.532,19.773,0x857569);
  b(x,9.468,0,9.965,.349,20.236,cream);
  for(const z of [-7,0,7])for(let j=0;j<2;j++){
   for(const t of both)b(x+t*4.68,j*4.467+2.481,z,.132,2.86,3.27,glassBlue);
  }
  for(const side of both)for(let i=-1;i<2;i++)for(let j=0;j<2;j++){
   b(x+i*2.722,j*4.407+2.529,side*9.91,2.012,2.766,.119,glassBlue);
   b(x+i*2.722,j*4.407+1.067,side*10.025,2.358,.162,.263,pale);
  }
 }
 for(const j of [-1,0,1]){
  const x=31*j,w=j?12.586:14.321,rise=j?4.197:5.512,H=j?9.985:12.208;
  b(x,H/2,0,w,H,19.092,wall);
  pitched(h,x,0,w,19.092,H,rise,tile);
  for(const s of both){
   for(const y of [.294,4.648,9.106])b(x,y,s*9.624,w+.439,.251,.35,cream);
   b(x,H-.285,s*9.712,w+.963,.294,.66,ink);
   for(let k=-5;k<=5;k++){
    b(x+k*1.156,H-.541,s*9.751,.166,.465,.782,wood);
    b(x+k*1.156,H-.879,s*9.579,.161,.253,.32,pale);
   }
   if(!j){
    b(0,11.225,s*9.784,6.338,1.573,.431,pale);
    for(let i=0;i<8;i++)b(0,12.052+i*.242,s*9.8,6.263-4*i/7,.245,.471,cream);
    h.rod([0,11.516,s*9.97],[0,11.516,s*10.178],.878,pale,'paint',26);
    h.rod([0,11.516,s*10.184],[0,11.516,s*10.207],.696,slate,'paint',24);
    for(const i of both)h.rod([0,11.516,s*10.227],[i*.377,11.516+(i>0?.218:.437),s*10.227],.041,pale);
   }
  }
 }
 for(const s of both){
  // Colonnade and narrow outer balcony to either side of the central bay.
  for(const [cx,width,depth,count,feature] of [[0,14.2,9.546,3,true],[s*15.838,17.193,8.143,5,false],[s*31,12.52,9.546,3,true],[s*42.25,9.414,8.143,3,false]]){
   if(s===1&&!cx)continue;
   sides(h,[[cx-width/2,-depth],[cx+width/2,-depth],[cx+width/2,depth],[cx-width/2,depth]],(w,i)=>{
    if(i%2)return;
    const pitch=width/count;
    for(const y of [.412,4.63,8.821])w.box(0,y,.121,width,.173,.384,stone);
    for(let k=0;k<count;k++){
     const x=(k+.5-count/2)*pitch;
     for(let j=0;j<2;j++){
      const on=night&&(k===2&&i===2||cx===0&&!j);
      if(!cx&&!j&&k===1)door(w,x,3.876,.13,3.019);
      else glass(w,x,j?6.287:2.381,.081,feature?2.893:2.144,j?2.435:3.066,on,feature?5:4);
      if(j||feature)arch(w,x,j?7.405:3.537,feature?1.531:1.201,.214,true);
      for(const a of both)w.box(x+a*pitch*.465,2.477+j*4.286,.139,.186,4.084,.289,cream);
     }
    }
    if(!i||!feature){
     balusters(w,4.677,1.023,width+.04);
     for(let k=0;k<=count*2;k++)w.box((k-count)*pitch*.5,5.157,1.023,.084,.791,.111,pale);
    }
   });
  }
  for(const x of [8.921,21.674,40.114]){
   b(x*s,10.416,-6.436,1.866,1.934,.854,ash);
   b(x*s,10.455,-6.949,1.231,1.43,.161,ink);
   b(x*s,11.485,-6.469,2.341,.266,1.359,wood);
  }
  for(const x of [-5.69,-2.346,2.346,5.69]){
   h.cyl(x,2.239,s*10.483,.191,4.596,white,'paint',12,.137);
   for(const y of [.258,4.275])b(x,y,s*10.483,.51,.4,.517,stone);
  }
  b(0,4.573,s*10.363,12.788,.331,1.37,pale);
  b(0,5.302,s*10.949,12.768,.162,.148,white);
  for(let j=-19;j<=19;j++)h.cyl(j*.319,4.981,s*10.891,.074,.619,white,'paint',7);
 }
 h.sign(0,3.935,10.036,4.499,.444,'COLLÈGE MUNICIPAL FRANÇAIS',white,slate);
 for(const s of both){
  globe(h,4.784*s,12.95,night);
  for(let k=0;k<3;k++){
   b(0,.026+k*.097,s*(11.571-.318*k),12.67,.117,.399,ash);
   b(0,.082+k*.097,s*(11.571-.318*k),12.83,.036,.402,stone);
  }
  // The street falls away at a slight angle. Break the front garden
  // into planted panels, leaving the approach and two cross walks clear.
  for(const z of [17.99,26.772]){
   b(s*23.889,-.066,z,36.285,.035,8.311,0x505e38);
   for(const t of both)b(s*23.889,.131,z+t*4.017,36.1,.359,.474,0x374d31);
   for(const x of [6.083,41.716])b(x*s,.116,z,.458,.38,7.742,0x364d2e);
   for(const x of [9.29,16.438,22.857,30.234,38.573]){
    const r=1.016+.203*Math.sin(x+z);
    h.ball(s*x,.276,z-2.512,r,r*.691,r*.775,0x344e32,'paint',7);
   }
  }
  for(let j=0;j<4;j++){
   const x=(j+2)*1.367*s+2.213;
   b(x,.816,34.013,.279,1.747,.286,stone);
   b(x,1.682,34.013,.374,.135,.37,pale);
   if(j<3)for(const y of [.211,1.373])b(x+s*.687,y,34.013,1.439,.078,.081,iron);
  }
 }
 for(const z of [-1,1])for(let k=0;k<3;k++){
  const x=2.213+z*(3.417+k*1.367);
  b(x,.716,34.011,.067,1.381,.061,iron);
 }
}

function cross(h,x,y,z,d){
 h.box(x,y,z,.086*d,1.763*d,.098*d,bronze);
 h.box(x,y+.296*d,z,1.069*d,.095*d,.096*d,bronze);
}
function drum(h,x,z,y,r,H,c,night){
 const count=12,ring=Array.from({length:count},(_,i)=>[x+r*Math.cos(i*pi/6),z+r*Math.sin(i*pi/6)]);
 h.cyl(x,y+H/2,z,r,H,c,'paint',count);
 sides(h,ring,(w,j)=>{
  glass(w,0,H*.409+y,.055,w.length*.66,H*.578,night&&j%5<2,3);
  arch(w,0,y+H*.67,.367*w.length,.102,true);
  for(const t of [.02,.928])w.box(0,y+H*t,.046,w.length+.083,.199,.316,pale);
 });
}
// The tall square tower and transept roundels belong to the 1934
// university chapel. The much smaller replacement is a later building.
function peter(h,night){
 const b=h.box,tone=0xcbb99d,roof=0x655043;
 b(0,5.423,0,34.1,11.013,46.31,tone);
 b(0,7.773,0,18.714,15.73,46.81,tone);
 const gable=(x,z,a,d,y,r)=>{
  for(const s of both){
   const u=x+s*a;
   h.quad([u,y,z-d],[u,y,z+d],[x,y+r,z+d],[x,y+r,z-d],roof);
   const v=z+s*(d-.19);
   h.quad([x-a,y-.047,v],[x+a,y-.047,v],[x,y+r,v],[x,y+r,v],tone);
   for(const j of both)h.rod([x+j*a,y,v+.16*s],[x,y+r,v+.16*s],.203,ash);
  }
 };
 gable(0,0,9.898,23.59,15.564,4.276);
 for(const s of both){
  b(s*13.126,10.99,0,8.127,.372,46.943,roof);
  h.quad([17*s,10.934,23.477],[9.133*s,15.461,23.477],[9.133*s,10.934,23.477],[17*s,10.934,23.477],tone);
  h.quad([17*s,10.934,23.477],[17*s,10.934,-23.477],[9.132*s,15.461,-23.477],[9.132*s,15.461,23.477],roof);
 }
 drum(h,0,-3.26,16.928,10.62,6.538,cream,night);
 h.cyl(0,24.873,-3.26,11.106,3.149,roof,'paint',12,.41);cross(h,0,27.128,-3.26,1.125);
 rose(h,0,12.316,23.579,4.113,night);
 for(const s of both){
  const x=s*17.044;
  const r=4.12,k=s*pi/2;
  b(x,9.208,-3.26,1.267,18.667,15.571,tone);
  b(x,18.49,-3.26,1.65,.426,15.84,ash);
  rose(h,x+s*.702,12.316,-3.26,r,night,k);
  for(let j of [-18,-13,7,12,17]){
   b(x,4.789,j,.126,6.417,2.074,night?0xbd955a:glassBlue,night?'glow':'paint');
   b(x+s*.076,4.763,j,.22,6.445,.13,iron);
   b(x+s*.078,6.711,j,.218,.131,2.131,iron);
   b(x+s*.319,4.788,j+2.3,.744,10.07,.642,stone);
  }
 }
 // Rose, shaded portico, relief, three entrances and stone risers.
 b(0,3.678,24.341,10.564,7.359,2.006,tone);gable(0,24.865,5.528,1.76,7.321,3.034);
 for(let j=-1;j<=1;j++){
  const x=j*9.872,z=j?23.372:26.462,r=j?1.874:2.929;
  if(!j)b(0,3.676,25.934,10.647,7.362,1.046,cream);
  for(const s of both)h.cyl(x+s*(r+.192),2.101,z,.268,4.27,pale,'paint',12);
  archivolt(h,x,z+.089,r,3.724,pale,night);
  b(x,1.848,z+.113,.109,3.483,.108,bronze);
  b(x,2.663,z+.11,2*r,.099,.107,bronze);
 }
 for(let i=0;i<5;i++)b(0,.054+i*.106,26.659-i*.35,26.647,.153,.59,ash);
 const x=14.452,z=16.748;
 b(x,15.081,z,7.119,30.234,6.803,tone);
 h.cyl(x,31.281,z,5.67,2.001,roof,'paint',4,.284);
 for(const y of [11.946,19.44,23.885,30.151])b(x,y,z,7.572,.304,7.178,ash);
 for(const s of both){
  b(x+s*3.565,26.911,z,.155,5.105,2.25,ink);
  b(x,26.911,z+s*3.391,2.25,5.105,.169,ink);
  for(let i=0;i<13;i++){
   b(x+s*3.67,24.493+i*.39,z,.317,.133,2.29,wood);
   b(x,24.493+i*.39,z+s*3.551,2.29,.133,.317,wood);
  }
  for(let j=0;j<8;j++)b(x,9.15+j*1.779,z+s*3.421,1.488,.913,.168,slate);
 }
 for(const s of both){
  b(s*12.907,-.044,48.046,18.872,.042,41.068,0x6a7745);
  for(let k=0;k<7;k++){
   const x=s*(5.341+k*2.487);
   b(x,1.247,66.611,.472,2.729,.461,pale);
   b(x,2.628,66.611,.629,.149,.631,stone);
   if(k<6){
    b(x+s*1.244,.284,66.611,2.39,.688,.39,stone);
    for(const y of [.716,1.849])b(x+s*1.244,y,66.611,2.42,.061,.068,iron);
    for(let i=0;i<11;i++)b(x+s*(.342+i*.181),1.316,66.611,.033,1.44,.033,iron);
   }
  }
  // Low masonry and a pair of folded gates behind the forecourt piers.
  for(let j=0;j<21;j++)b(s*5.52,1.174,66.3-j*.199,.062,2.274,.046,iron);
  for(const y of [.231,1.91,2.194])b(s*5.52,y,64.234,.097,.065,4.096,iron);
  b(s*5.943,.266,46.063,.81,.623,29.794,0x32452b);
  for(let j=0;j<12;j++){
   const x=s*(8.812+1.061*j);
   h.ball(x,.643,64.397,.917,.893+.258*Math.sin(j*4.115),1.02,j%2?0x28412a:0x394c29,'paint',7);
  }
  for(const z of [30.21,46.338,62.721])globe(h,4.331*s,z,night);
 }
}

// Splayed arches, corbel tables and a stepped drum below a ribbed onion
// cap. The short belfry is on the street, forward of the central dome.
function nicholas(h,night){
 const b=h.box,x=2.29,z=-1.263,cap=0x4c5655;
 b(0,3.652,-2.111,28.833,7.513,12.995,cream);
 b(x,6.05,z,13.11,12.368,14.663,pale);
 for(const s of both){
  const v=z+s*7.35;
  archivolt(h,x,v,5.624,8.266,cream,false,6.98);
  for(let j=0;j<24;j++){
   const p=i=>[x+5.41*Math.cos(pi*i/24),8.205+5.41*Math.sin(pi*i/24),v+.052*s];
   const u=p(j);
   h.quad(u,p(j+1),[x,8.205,v+.05*s],[x,8.205,v+.05*s],pale);
   b(u[0],u[1]-.266,u[2],.153,.276,.247,ash);
  }
  for(const t of both){
   b(x+6.166*t,6.091,v-.199*s,.811,12.455,.742,cream);
   h.cyl(x+6.185*t,12.64,v-.202*s,.941,.665,cap,'paint',8,.147);
  }
 }
 for(const [u,w,v,H] of [[x,1.235,6.458,9.093],[-11.951,1.11,4.549,5.462],[11.975,1.108,4.546,5.463]]){
  archivolt(h,u,v,w,H,white,night,1.643);
  for(const t of [-1,0,1])b(u+.507*t,1.62+(H-1.62)*.5,v+.075,.053,H-1.62,.061,iron);
  for(let i=0;i<6;i++)b(u,1.69+(H-1.67)*i/6,v+.074,2*w,.061,.062,iron);
 }
 for(const s of both){
  b(s*10,7.494,-1.604,9.624,.287,13.349,stone);
  h.cyl(x+4.484*s,9.482,5.926,1.173,4.761,cream,'paint',12);
  h.ball(x+4.484*s,11.91,5.926,1.184,1.06,1.184,cap);
  for(let i=0;i<3;i++)b(14.469*s,3.611,-5.593+3.52*i,.215,3.976,1.442,glassBlue);
 }
 h.cyl(x,12.532,z,7.413,.529,cream,'paint',12,6.98);
 drum(h,x,z,12.677,5.526,4.112,pale,night);
 // Bulb and finial, with a separate tapered profile, not a sphere.
 const shape=[[16.689,4.412],[17.429,5.127],[18.529,5.352],[19.807,4.988],[20.855,3.717],[21.651,1.941],[22.434,.428]];
 for(let k=1;k<shape.length;k++){
  const [a,R]=shape[k-1],[b,r]=shape[k];
  h.cyl(x,(a+b)/2,z,R,b-a,cap,'paint',24,r);
  for(let j=0;j<12;j++){
   const u=Math.sin(j*pi/6),v=Math.cos(j*pi/6);
   h.rod([x+R*u,a,z+R*v],[x+r*u,b,z+r*v],.043,0x7c8980,'paint',5);
  }
 }
 cross(h,x,23.267,z,1.276);
 const U=-6.767;
 b(U,3.686,6.719,6.104,7.541,4.624,pale);
 archivolt(h,U,9.14,1.821,3.482,cream,false);
 for(const t of both){
  b(U+t*.721,1.517,9.227,1.364,2.982,.137,wood);
  b(U+t*.206,1.54,9.324,.084,.531,.054,brass);
  b(U+t*2.268,9.212,6.681,.776,4.261,4.561,pale);
 }
 h.rod([U,9.384,6.762],[U,10.883,6.762],.047,iron);
 h.cyl(U,9.171,6.762,.84,1.327,bronze,'paint',10,.399);
 for(const v of [7.351,11.315])b(U,v,6.719,6.099,.332,4.883,cream);
 h.cyl(U,12.498,6.719,3.64,2.176,cap,'paint',4,.145);
 cross(h,U,14.039,6.719,.674);
}
function villa(h,q,night){
 const b=h.box,counts=q.floorCount,H=counts*3.478,color=q.variant?0x99785d:0x735748;
 // The plot frame faces Massenet. South in the rotated house frame
 // follows the road downhill, so the steps descend into each private garden.
 const w=13.026,d=10.428,X=w*.5,D=d*.5;
 b(0,H/2-.058,-1.701,w,H+.141,d,color);
 for(const s of both){
  const z=-1.701+s*(D+.525);
  h.quad([-X-.593,H,z],[X+.593,H,z],[X+.593,q.h,-1.701],[-X-.593,q.h,-1.701],tile);
  const u=(X+.263)*s;
  h.quad([u,H-.08,z],[u,H-.08,-3.402-z],[u,q.h,-1.701],[u,q.h,-1.701],color);
  b(0,H-.106,z,w+1.321,.209,.281,wood);
  b(u,H+.747,-1.701,.094,.812,.742,iron);
  for(const j of both)h.rod([u,q.h,-1.701],[u,H,-1.701+j*(D+.533)],.137,stone);
 }
 b(0,q.h,-1.701,14.386,.183,.181,tile);
 b(3.481,H+2.283,-2.718,.792,2.012,.717,red);
 b(3.481,H+3.262,-2.718,.974,.181,.955,cream);
 sides(h,[[-X,-1.701-D],[X,-1.701-D],[X,D-1.701],[-X,D-1.701]],(a,k)=>{
  for(let j=0;j<counts;j++){
   const y=.001+j*3.478;
   a.box(0,y+.221,.034,a.length,.179,.219,stone);
   for(let i=-1;i<=1;i++){
    const x=i*a.length*.309;
    if(!i&&j===0&&(k===3||k===2)){door(a,0,2.85,.099,1.825);continue;}
    glass(a,x,y+1.862,.058,k===2?2.287:1.578,1.95,night&&(q.seed+j+i+k)%5===2,3);
    if(q.variant&&j===1)arch(a,x,y+2.81,.833,.142,false);
    a.box(x,y+2.996,.143,2.107,.167,.239,cream);
   }
  }
  if(k===2){
   a.box(-.664,3.448,1.059,9.253,.228,2.134,pale);
   for(const y of [3.797,4.538])a.box(-.664,y,2.071,9.253,.071,.059,iron);
   for(let j=0;j<=40;j++)a.box(-5.259+j*.23,4.02,2.071,.031,1.063,.031,iron);
   for(let j=0;j<3;j++)a.box(-4.942+j*4.284,1.734,1.869,.324,3.428,.324,stone);
   // Straight run of 19 risers with an outer iron handrail.
   for(let j=0;j<19;j++){
    const x=3.564-.469*j,y=3.353-.181*j;
    a.box(x,y,2.872,.493,.179,1.377,ash);
    if(!(j%2))a.box(x,y+.522,3.571,.05,1.068,.05,iron);
   }
   a.line([3.587,4.37,3.557],[-4.923,1.087,3.557],.041,iron);
  }
 });
 b(0,-.081,6.714,16.332,.033,2.875,0x536840);
 for(const s of both){
  for(const j of both){
   b(s*8.355,.439,j*4.614,.268,1.071,6.513,stone);
   b(s*8.355,1.029,j*4.614,.383,.15,6.55,wood);
   b(s*8.355,.849,j*1.52,.488,1.846,.473,stone);
   b(s*8.355,1.825,j*1.52,.59,.132,.571,wood);
  }
 }
}
export function streets(scene,plots,night){
 const byBlock=new Map();
 for(const q of plots.koukaza.lots){
  const id=q.key==='credit'||q.key==='garden'?Math.floor(q.x/112)+'/'+Math.floor(q.z/112):q.key;
  if(!byBlock.has(id))byBlock.set(id,{x:q.x,z:q.z,rows:[]});
  byBlock.get(id).rows.push(q);
 }
 return (x,z)=>{
  for(const a of byBlock.values()){
   const near=(a.x-x)**2+(a.z-z)**2<(a.rows[0].name?633:402)**2;
   if(near&&!a.model){
    const h=kit();
    for(const q of a.rows){
     if(q.key==='garden'){
      villas(h,{...q,margin:q.gap},night);continue;
     }
     if(q.key==='credit'){
      // Bake these into the same instanced batches as the block.
      const ca=q.b,sa=q.a;
      const yaw=q.angle+pi/2;
      const pt=(x,y,z)=>[q.x+ca*x+sa*z,y,q.z-sa*x+ca*z];
      const f={box:(x,y,z,w,H,d,c,k,r=0)=>h.box(...pt(x,y,z),w,H,d,c,k,r+yaw),
       rod:(a,b,...args)=>h.rod(pt(...a),pt(...b),...args),
       quad:(a,b,c,d,...args)=>h.quad(pt(...a),pt(...b),pt(...c),pt(...d),...args)};
      villa(f,q,night);continue;
     }
     ({peter,nicholas,college}[q.key])(h,night);
     h.root.position.set(q.x,0,q.z);h.root.rotation.y=q.angle;
    }
    a.model=finish(h,a.rows[0].name||'马斯南路 · 花园里弄');scene.add(a.model);
   }
   if(a.model)a.model.visible=near;
  }
 };
}
