// The lower concourse and restaurant run north/south on the same vessel.
// +u north, +v riverwards. Flat steel decks, counters and room sequence
// follow the 16–17 March 1935 Shanghai Municipal Ferry reports.
// https://zh.wikisource.org/zh-hans/申報/1935/03/16
// https://zh.wikisource.org/zh-hans/申報/1935/03/17
// No measured cross section. Span and orientation fit both berth pins.
export const halfSpan=Math.hypot(47,8.75)/2;
export const firstFloor=.84,upperFloor=4.54,roofLevel=8.27;
export function landing(label){
 const north=label==='北京路长渡';
 if(north||label==='北京路码头')return {
  angle:Math.atan2(47,8.75),offset:north?halfSpan:-halfSpan,
  x:north?-927.5:-936.25,z:north?-1855:-1808
 };
}
export function pierSpace(u,v,up=false){
 const d=Math.abs(u);
 let room=Math.min(39.7-d,v-17,24.86-v);
 if(room<0)return room;
 const exclude=(x,z,w,h)=>{room=Math.min(room,Math.max(Math.abs(u-x)-w/2,Math.abs(v-z)-h/2));};
 exclude(0,18.58,8.62,2.16);
 if(up){
  exclude(27.9,19.24,23.6,4.68);
  exclude(-36.9,19.21,5.7,4.62);
  for(let x=-32;x<=-8;x+=4){
   exclude(x,18.73,2.19,2.34);
   exclude(x,22.44,2.19,1.71);
  }
  exclude(6,18.5,1.85,2.13);
  exclude(13,18.5,1.85,2.13);
  for(const x of [-29,-16,-5,10,22,33])exclude(x,23.54,.12,.12);
 }else{
  for(const s of [-1,1]){
   exclude(s*31.87,18.04,12,2.13);
   exclude(s*31.87,23.52,12,2.22);
   for(const x of [7.45,12.93,18.37])for(const z of [18.68,23.27])exclude(s*x,z,3.92,.76);
  }
 }
 return room;
}
export function upperSupport(k){
 return k?.q.hall?pierSpace(k.u+k.q.hall.offset,k.v,true):-1;
}

// Route from either side of a row of chairs to the common aisle. This
// only runs when a passenger requests the stairs or taps a boarding gate.
export function toAisle(u,v,upper){
 const open=(a,b,c,d)=>{
  const n=Math.ceil(Math.hypot(c-a,d-b)/.106);
  for(let i=1;i<=n;i++)if(pierSpace(a+(c-a)*i/n,b+(d-b)*i/n,upper)<.19)return false;
  return true;
 };
 if(open(u,v,u,20.65))return [[u,20.65]];
 // A partition at the ends of the upper gallery projects past the
 // centreline. Walk past its corner before turning toward the stairs.
 if(upper&&(u>15.4||u< -33.2)){
  const x=u>0?14.45:-33.57;
  if(open(u,v,u,22.3)&&open(u,22.3,x,22.3))return [[u,22.3],[x,22.3],[x,20.65]];
  if(open(u,v,u,24.27)&&open(u,24.27,x,24.27))return [[u,24.27],[x,24.27],[x,20.65]];
 }
 for(let i=1;i<=56;i++)for(const s of [-1,1]){
  const x=u+s*i*.237;
  if(open(u,v,x,v)&&open(x,v,x,20.65))return [[x,v],[x,20.65]];
 }
 return null;
}
export function buildPekingPier(h,night){
 const black=0x1c2424,steel=0x36504e,cream=0xe2d8c0,white=0xffedce,red=0x863427,oak=0x865034,
  teak=0x53341e,brass=0xba8b49,green=0x18443d,lamp=night?0xffcc7c:0xfff8df;
 const both=[-1,1],pi=Math.PI;
 const sign=(x,y,z,w,s)=>h.sign(x,y,z,w,.46,s,white,green,pi);
 h.box(0,.269,21,80,1.1,8,black);
 h.box(0,.76,21,80,.16,8,0x9a8465);
 // Leave a continuous stairwell between the decks.
 h.box(0,4.437,22.27,80,.206,5.46,0xc4a880);
 h.box(0,8.131,21,80.49,.278,8.33,steel);
 h.box(0,7.983,21,79.95,.055,7.94,cream);
 for(const s of both){
  h.box(s*22.12,4.437,18.27,35.76,.206,2.54,0xc4a880);
  h.box(s*39.87,4.41,21,.222,7.32,8,cream);
  for(const z of [17.08,24.93]){
   h.box(0,z>20?4.325:4.342,z,80,.261,.189,green);
   h.box(0,7.782,z,80,.432,.199,cream);
   h.box(0,7.931,z+(z>20?.121:-.121),80,.048,.087,brass);
  }
  for(let i=0;i<8;i++){
   const x=s*(3.8+i*4.7);
   h.cyl(x,8.51,21,.257,.55,black,'paint',8);
   h.cyl(x,8.82,21,.414,.126,steel,'paint',8,.218);
   h.rod([x,7.97,21.21],[x,7.57,21.21],.036,teak);
   for(const y of [4.11,7.46]){
    h.cyl(x,y+.13,21.21,.19,.183,green,'paint',8,.078);
    h.ball(x,y-.036,21.21,.172,.217,.172,lamp,'glow',8);
   }
  }
 }
 // Steel sash grids above panelled spandrels, with four boarding openings.
 for(let i=0;i<=40;i++){
  const x=-40+2*i;
  for(const s of both){
   const z=21+3.93*s;
   const entry=Math.abs(Math.abs(x)-24)<1.6;
   if(!entry)h.box(x,2.649,z,.091,3.598,.126,green);
   h.box(x,6.045,z,.063,3.12,.087,steel);
   if(i===40)continue;
   if(Math.abs(Math.abs(x+1)-24)>1.9){
    h.box(x+1,1.218,z,2,.749,.103,cream);
    for(const y of [1.627,3.294,3.977])h.box(x+1,y,z,2,.067,.134,green);
    h.box(x+1,2.92,z,.033,2.661,.058,steel);
   }
   h.box(x+1,4.859,z,2,.614,.109,cream);
   for(const y of [5.21,5.56,7.156])h.box(x+1,y,z,2,.052,.091,green);
   if(s===-1){
    h.box(x+1,6.487,z,.038,2.44,.095,steel);
    if(i%4===0)h.box(x+1,7.327,z+.089,2,.207,.092,oak);
   }
  }
  if(i%2===0){
   h.box(x,7.91,21,.101,.21,7.91,green);
   if(Math.abs(x)>4.4)h.box(x,4.24,21,.101,.21,7.91,steel);
  }
 }
 for(const s of both){
  const x=halfSpan*s;
  const label=s>0?'渡 長　淞 吳':'渡 江 對　江 春';
  sign(x,3.834,16.915,4.45,label);
  h.sign(x,3.789,25.056,4.1,.56,'頭 碼 路 京 北',cream,green);
  h.sign(x,3.788,24.82,4.023,.5,label,white,green,pi);
  for(let j=0;j<10;j++)h.cyl(s*(1.62+j*4.024),.33,25.025,.071,1.28,black,'paint',8);
 }
 sign(0,7.7,16.91,8.1,'頭 碼 路 京 北　渡 輪 市 海 上');
 h.sign(-19,7.693,25.08,7.6,.89,'店 飯 上 水',lamp,red);
 // Counters 1–5, newspaper rack, tea service, concession and public phone.
 const tickets=['渡 江 對','等 頭　渡 長','等 二　渡 長','等 二　渡 長','票 聯 川 上'];
 for(let j=0;j<5;j++){
  const x=27.16+j*2.32;
  h.box(x,1.34,18.06,2.322,1.12,1.62,teak);
  h.box(x,1.945,18.16,2.324,.096,1.89,oak);
  h.box(x,2.912,17.854,.078,2.53,.082,brass);
  for(let k=0;k<8;k++)h.box(x-.817+k*.228,2.879,18.63,.022,1.182,.026,brass);
  h.sign(x,3.581,18.735,2.203,.555,tickets[j],white,green);
  h.sign(x,1.529,18.899,.414,.405,String(j+1),cream,green);
 }
 for(const s of both)for(const i of [7.45,12.93,18.37]){
  for(const side of both){
   const x=i*s,z=side>0?23.27:18.68;
   h.box(x,1.307,z,3.81,.094,.612,oak);
   for(const j of both)h.box(x+j*1.559,1.061,z,.132,.46,.486,black);
   for(let k=0;k<3;k++)h.box(x,1.467+.146*k,z+.27*side,3.81,.107,.084,oak);
  }
 }
 for(const s of both){
  const z=21+s*2.819;
  h.box(-31.8,1.35,z,11.333,.952,1.237,teak);
  h.box(-31.8,1.85,z,11.446,.104,1.38,oak);
  for(let i=0;i<16;i++){
   const x=-36.71+i*.657;
   if(s>0){
    h.box(x,1.929,z-.245,.511,.055,.652,i%2?0xebdfb4:0xe8dbce);
    for(let j=0;j<8;j++)h.box(x-.19+j*.053,1.964,z-.274,.012,.01,.407,0x635951);
   }else{
    h.cyl(x,2.04,z+.281,.093,.229,white,'paint',8,.123);
    h.cyl(x,2.147,z+.281,.091,.023,0x743e1d,'paint',8);
   }
  }
 }
 sign(-31.8,3.369,23.175,3.12,'處 報 閱');
 h.sign(-31.8,3.269,18.878,3.12,.54,'處 茶 飲',cream,green);
 h.box(30.2,1.401,23.62,7.29,1.09,1.711,oak);
 sign(30.2,3.546,22.652,4.178,'社 費 消');
 for(let j=0;j<10;j++){
  h.box(27.1+j*.68,2.018,23.43,.635,.168,1.039,teak);
  for(let k=0;k<8;k++)h.ball(26.895+j*.68+k%3*.164,2.151,23.08+Math.floor(k/3)*.288,.095,.104,.107,[0xd59137,0x8d3023,0x859035][j%3],'paint',6);
 }
 h.box(36,2.25,23.91,2.43,2.801,1.6,red);
 h.box(36,2.31,23.06,1.716,1.712,.131,green);
 h.box(36,2.134,22.94,.481,.692,.215,black);
 h.box(36,2.513,22.813,.689,.107,.149,black);
 sign(36,3.422,23.065,2.26,'話 電 用 公');
 // Stair rises 3.7 m over 22 treads. The centreline is shared by both floors.
 for(let i=0;i<22;i++){
  h.box(3.9-(i+.5)*7.8/22,.84+(i+.5)*3.7/22,18.58,.363,.17,1.85,oak);
  if(i%3===0)h.box(3.9-i*7.8/22,1.314+i*3.7/22,19.52,.046,.937,.046,brass);
 }
 for(const s of both)h.rod([3.9,1.743,18.58+s*.93],[-3.9,5.443,18.58+s*.93],.048,teak);
 sign(0,3.593,21.15,3.72,'店 飯 上 水　↖');
 // North office, first-class lounge, south dining room and a river-facing walk.
 for(const [x,w,label] of [[27.95,23.55,'處 票 售 等 特　・　室 公 辦'],[-36.917,5.55,'房 廚']]){
  h.box(x,5.951,19.27,w,2.892,4.39,cream);
  for(let a=x-w/2+1;a<x+w/2;a+=1.516){
   h.box(a,6.07,21.481,1.24,1.37,.098,night?0xd59a54:0x414b4b,night?'glow':'paint');
   h.box(a,6.07,21.559,.062,1.43,.073,steel);
  }
  h.sign(x,7.298,21.498,Math.min(w-.68,6.57),.482,label,cream,green);
 }
 for(const x of [6,13]){
  h.box(x,4.853,18.53,1.82,.62,1.15,0x5e3325);
  h.box(x,5.362,17.972,1.82,.442,.169,0x71382c);
 }
 for(let x=-32;x<=-8;x+=4)for(const z of [18.73,22.44]){
  h.cyl(x,4.918,z,.085,.751,teak,'paint',8);
  h.cyl(x,5.289,z,.609,.069,white,'paint',12);
  h.cyl(x,5.423,z,.051,.227,green,'paint',6,.066);
  h.ball(x,5.583,z,.109,.118,.104,red,'paint',6);
  for(const s of both){
   const k=x+.84*s;
   h.cyl(k,4.991,z,.265,.102,0xb08247,'paint',8);
   for(const side of both){
    h.box(k,4.765,z+side*.166,.07,.45,.06,oak);
    h.box(k+s*.219,5.235,z+side*.191,.056,.52,.05,0xb08247);
   }
   h.box(k+s*.218,5.469,z,.072,.25,.49,oak);
   h.cyl(x+.374*s,5.349,z,.142,.023,cream,'paint',10);
   h.cyl(x+.373*s,5.424,z,.071,.118,white,'paint',8);
  }
 }
}
