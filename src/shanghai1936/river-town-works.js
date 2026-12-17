// North of Yangshupu. Small shared construction details, but separate
// silhouettes for each berth. Dimensions are in metres in the plot frame.
const both=[-1,1],ink=0x1d2524,wood=0x754832,oak=0xa67140,pine=0xc08f54,brick=0x995443,
 lime=0xd7c7a3,cream=0xffedc8,red=0x9c301f,green=0x154338,slate=0x41494b,iron=0x343233,glass=0x344447;
function roof(h,x,z,y,w,d,rise,tile=slate){
 const e=w/2,l=d/2;
 for(const s of both){
  h.quad([x-e,y,z+s*l],[x+e,y,z+s*l],[x+e,y+rise,z],[x-e,y+rise,z],tile);
  h.box(x,y-.054,z+s*l,w,.154,.166,wood);
  h.rod([x+e*s,y,z-l],[x+e*s,y+rise,z],.104,wood);
  h.rod([x+e*s,y,z+l],[x+e*s,y+rise,z],.104,wood);
  for(let a=-e+.28;a<e;a+=.39)h.rod([x+a,y,z+s*l],[x+a,y+rise,z],.037,0x5a5b55,'paint',5);
 }
 h.box(x,y+rise,z,w+.27,.19,.24,slate);
}
function crate(h,x,y,z,w=1.1){
 h.box(x,y+.381,z,w,.748,.85,oak);
 for(const s of both){
  h.box(x+s*(w/2-.072),y+.38,z,.104,.774,.934,pine);
  h.box(x,y+.38+.3*s,z+.437,w,.075,.052,pine);
 }
 h.rod([x-w*.43,y+.07,z+.456],[x+w*.43,y+.69,z+.456],.055,pine,'paint',4);
}
function lamp(h,x,y,z,night){
 h.cyl(x,y+.167,z,.028,.345,ink);
 h.cyl(x,y+.026,z,.244,.148,green,'paint',10,.063);
 h.ball(x,y-.099,z,.093,.127,.093,night?0xffc666:cream,'glow');
}
function lightBay(h,x,y,z,w,d,night){
 h.box(x,y,z,w,d,.11,wood);
 h.box(x,y,z+.065,w-.145,d-.14,.037,night?0xc98945:glass,night?'glow':'paint');
 for(let k=-1;k<=1;k++)h.box(x+k*w/4,y,z+.096,.049,d,.05,wood);
 h.box(x,y+d*.141,z+.096,w,.055,.05,wood);
 h.box(x,y-d*.5,z+.075,w+.16,.101,.246,pine);
}
function shed(h,x,z,length,y,depth,night){
 h.box(x,y*.5,z,length,y,depth,brick);
 const face=z+depth*.5;
 h.box(x,.36,face,length,.67,.34,slate);
 h.box(x,y-.15,face,length,.29,.32,lime);
 for(const s of both)h.quad([x+s*length/2,y,z-depth/2],[x+s*length/2,y,z+depth/2],
  [x+s*length/2,y+1.53,z],[x+s*length/2,y+1.53,z],brick);
 roof(h,x,z,y,length+.53,depth+1.2,1.7);
 for(let i=-1;i<=1;i++){
  const a=x+i*length*.31;
  h.box(a,1.56,face,3.5,3.12,.31,wood);
  for(let k=-4;k<=4;k++)h.box(a+k*.38,1.56,face+.16,.047,3.12,.037,oak);
  for(const s of both){
   h.rod([a+s*1.64,.2,face+.19],[a,2.89,face+.19],.063,iron);
   h.box(a+s*1.867,1.59,face,.176,3.18,.46,lime);
  }
  lightBay(h,a,3.61,face+.091,3.39,.76,night&&i===0);
 }
}
function jetty(h,night){
 shed(h,0,-4.54,36.5,4.55,8.08,night);
 for(const s of both){
  for(let i=0;i<5;i++)for(let j=0;j<=i%3;j++)crate(h,s*(7.4+1.49*i),.066+j*.777,2.34+i%2);
  for(let i=0;i<6;i++)h.cyl(s*(14+i%3),.605,4+Math.floor(i/3),.461,1.15,i%2?red:green);
 }
 h.box(0,4.06,1.49,19.5,.18,4.27,wood);
 for(let i=-3;i<=3;i++){
  const x=i*3;
  if(i){
   h.box(x,2,3.42,.176,4,.176,wood);
   h.rod([x,3.09,3.4],[x,4,2.23],.096,oak);
  }
  lamp(h,x,3.664,1.85,night);
 }
 h.sign(0,3.866,3.611,5.9,.93,'棧 貨 渡 西',cream,green);
 // Two-wheeled flatbed and tied bundles waiting on the apron.
 h.box(0,.766,6.4,3.22,.16,1.31,oak);
 for(const s of both){
  const z=6.4+s*.788;
  h.rod([.41,.617,z-.066],[.41,.617,z+.066],.61,iron,'paint',16);
  for(let j=0;j<8;j++){
   const k=j*Math.PI/4;
   h.rod([.41,.617,z+s*.09],[.41+.56*Math.cos(k),.617+.56*Math.sin(k),z+s*.09],.027,pine);
  }
  h.rod([-1.4,.69,6.4+s*.54],[-3.3,.17,6.4+s*.54],.073,wood);
 }
 for(let j=-1;j<=1;j++){
  h.ball(j*.86,1.172,6.4,.491,.366,.526,0xab8d62);
  h.box(j*.86,1.184,6.4,.043,.712,.911,wood);
 }
}
function market(h,night){
 shed(h,0,-7,47,4.3,10,night);
 for(let k=-2;k<=2;k++){
  const x=k*9.78,z=6.39;
  const awning=k%2?0x706b50:0x345954;
  for(const s of both){
   const u=x+s*4.64;
   h.cyl(u,1.526,z+3.24,.082,3.052,wood);
   h.cyl(u,1.866,z-3.24,.082,3.732,wood);
   h.rod([u,3.729,z-3.24],[u,3.049,z+3.24],.075,oak);
   h.rod([u,2.22,z+3.24],[u-s*.93,3.04,z+3.24],.053,oak);
   h.rod([u,2.22,z+3.24],[u,3.24,z+1.63],.053,oak);
   crate(h,u-s*.785,.031,z+.76);
   crate(h,u-s*.785,.808,z+.76);
  }
  for(let j=0;j<10;j++){
   const a=x-4.865+j*.973;
   h.quad([a,3.79,z-3.67],[a+.973,3.79,z-3.67],[a+.973,3.046,z+3.7],[a,3.046,z+3.7],j%5===0?lime:awning);
   h.box(a+.486,2.959,z+3.7,.973,.19,.04,j%5===0?lime:awning);
  }
  lamp(h,x,2.791,z+1.93,night);
  for(let j=-2;j<=2;j++){
   const u=x+j*1.366,v=z+2.72;
   h.cyl(u,.363,v,.494,.691,wood,'paint',10,.406);
   h.cyl(u,.769,v,.582,.21,pine,'paint',14,.63);
   h.cyl(u,.86,v,.548,.058,0x726244,'paint',14);
   for(let i=-1;i<=1;i++){
    const Z=v+i*.22;
    h.ball(u,.951,Z,.321,.088,.097,i===1?0xacb8b2:0x768e95);
    h.ball(u-.217,1.017,Z,.028,.02,.024,ink,'paint',6);
    h.quad([u+.24,.96,Z],[u+.461,.96,Z-.094],[u+.416,.968,Z],[u+.461,.96,Z+.094],0x697578);
   }
  }
  const a=x-3.92;
  h.rod([a,3.06,z+3],[a,1.957,z+3],.013,iron);
  h.rod([a-.495,1.889,z+3],[a+.482,2.018,z+3],.024,oak);
  h.cyl(a-.3,1.35,z+3,.162,.098,0xc39b58,'paint',10,.256);
  for(const s of both)h.rod([a-.3+s*.23,1.38,z+3],[a-.3,1.915,z+3],.009,ink);
  h.sign(x,2.445,z+3.728,2.32,.614,['貨 海','鮮 江','行 魚','蟹 蝦','魚 黃'][k+2],ink,lime);
 }
 h.box(0,3.96,9.74,.11,1.74,.11,wood);
 h.sign(0,4.56,9.868,6.81,1.09,'市 魚 淞 吳',cream,0x442b22);
}

// Bonneted single-decker parked broadside to the road. A separate mesh
// from the double-deck buses in the International Settlement.
function motorCoach(h,x,z,night){
 const paint=0x113f39,tyre=0x141411,brass=0xd4a152;
 h.box(x,.642,z,7.41,.237,2.036,iron);
 h.box(x-.586,1.189,z,6.26,1.034,2.162,paint);
 h.box(x-.586,2.137,z,6.26,1.035,2.134,lime);
 h.box(x-.586,2.716,z,6.537,.158,2.334,slate);
 h.box(x-.586,2.803,z,6.29,.13,2.139,0x64675f);
 h.box(x+3.169,1.28,z,1.35,.91,1.63,paint);
 h.box(x+3.85,1.364,z,.094,1.053,1.263,brass);
 for(let k=-6;k<=6;k++)h.box(x+3.91,1.364,z+k*.09,.047,.93,.06,ink);
 for(const s of both){
  h.box(x+s*3.865,.56,z,.136,.17,2.364,iron);
  const f=z+1.081*s;
  h.box(x-.586,1.446,f,6.269,.065,.038,brass);
  h.box(x+2.551,2.151,z+.479*s,.043,.823,.91,glass);
  for(let j=0;j<7;j++){
   const a=x-3.188+.862*j;
   h.box(a,2.138,f,.754,.823,.038,night?0xc5884a:glass,night?'glow':'paint');
   h.box(a,2.395,f+.028*s,.754,.044,.043,pine);
   if(j===5){
    h.box(a,1.121,f+.047*s,.78,1.04,.066,wood);
    h.box(a,.476,f+s*.06,.92,.084,.293,ink);
   }
  }
  h.box(x+3,1.13,z+s*.926,1.667,.136,.483,ink);
  h.rod([x+3.627,1.389,z+.852*s],[x+3.93,1.389,z+.852*s],.199,brass);
  h.rod([x+3.923,1.389,z+.852*s],[x+3.962,1.389,z+.852*s],.151,cream,'glow');
  for(const c of [-2.443,2.844]){
   const a=x+c;
   h.rod([a,.562,z+.853*s],[a,.562,z+1.185*s],.542,tyre,'paint',18);
   h.rod([a,.562,z+1.179*s],[a,.562,z+1.204*s],.339,lime,'paint',14);
   h.rod([a,.562,z+1.193*s],[a,.562,z+1.23*s],.232,paint,'paint',14);
   for(let j=0;j<8;j++){
    const t=j*Math.PI/4;
    h.rod([a,.562,z+1.237*s],[a+.25*Math.sin(t),.562+.25*Math.cos(t),z+1.237*s],.023,iron);
   }
   h.rod([a,.562,z+1.224*s],[a,.562,z+1.276*s],.112,brass);
   for(let j=0;j<11;j++){
    const p=i=>[a+.629*Math.cos(i*Math.PI/11),.562+.629*Math.sin(i*Math.PI/11),z+s*1.218];
    h.rod(p(j),p(j+1),.071,ink);
   }
  }
  for(const y of [2.971,3.206])h.box(x-1,y,z+s*.872,4.25,.044,.042,ink);
  for(let j=-3;j<=1;j++)h.box(x+j,3.016,z+s*.87,.04,.408,.042,ink);
 }
 for(let j=-2;j<=0;j++)crate(h,x+j,2.88,z,.92);
 h.sign(x-.571,1.154,z+1.124,2.46,.411,'口燈天　橋高',cream,green);
}
function coachStop(h,night){
 h.box(1,.03,-.87,36,.17,15.35,0x9a8c73);
 h.box(-5,1.953,-2.395,23,3.872,6.46,lime);
 h.box(-5,.51,.853,23,1,.207,green);
 for(let j=-2;j<=2;j++){
  const x=-5+4.46*j;
  lightBay(h,x,2.041,.881,3.04,1.973,night);
  h.box(x,1.838,3.61,.151,3.61,.151,wood);
  for(const s of both)h.rod([x,2.64,3.61],[x+s*1.04,3.624,3.61],.071,oak);
  if(j)h.box(x,.531,1.942,3.89,.192,.592,wood);
  if(j)for(const s of both)h.box(x+s*1.46,.28,1.937,.136,.43,.49,iron);
  lamp(h,x,3.139,2.86,night);
 }
 roof(h,-5,-1,3.7,24,10.67,1.47);
 h.box(-5,3.49,4.43,9.228,1.068,.213,wood);
 h.sign(-5,3.49,4.552,8.923,.876,'站 車 汽　口 燈 天',cream,0x243c32);
 h.cyl(.5,1.56,7,.083,3.12,iron);
 h.box(.5,2.619,7,1.82,1.12,.126,red);
 h.sign(.5,2.619,7.07,1.656,.96,'橋高往',ink,lime);
 motorCoach(h,6.743,6.542,night);
}
function railway(h,night){
 h.box(0,.214,-7,79,.585,18,0x746c5f);
 h.box(0,.128,7.62,56,.391,14.14,0x9e9178);
 h.box(0,2.39,0,31,4.49,11.62,lime);
 h.box(0,.639,5.919,31,.711,.29,brick);
 for(const s of both){
  const a=15.5*s;
  h.quad([a,4.59,-5.82],[a,4.59,5.82],[a,6.53,0],[a,6.53,0],wood);
  h.box(s*26,1.961,-6.77,14,3.7,8.28,brick);
  roof(h,s*26,-6.77,3.817,15,9.13,1.64);
  for(let j=0;j<3;j++){
   const x=s*(22+j*4);
   lightBay(h,x,2.03,-2.562,2.48,1.906,night&&j===0);
   crate(h,x,.435,.34);
   crate(h,x,.435,1.246);
   crate(h,x,1.211,.86);
  }
 }
 roof(h,0,0,4.63,32.68,13.6,2.16);
 for(let i=-4;i<=4;i++){
  const x=i*3.57;
  if(!i||Math.abs(i)===3){
   h.box(x,1.824,5.89,2.81,3.11,.216,wood);
   for(const s of both)lightBay(h,x+s*.651,2.299,6.03,1.157,1.683,night);
   h.box(x,.155,10.575,3.51,.279,10.157,0xa69980);
   h.sign(x,3.318,6.16,2.11,.484,i===0?'室車候':i<0?'處票售':'房包行',cream,green);
  }else lightBay(h,x,2.244,5.957,2.392,2.027,night&&i%2);
  if(i%2===0)lamp(h,x,3.241,8.38,night);
 }
 h.quad([-17,4.541,5.93],[17,4.541,5.93],[17,3.84,10.59],[-17,3.84,10.59],slate);
 h.box(0,3.76,10.584,34,.276,.223,wood);
 for(let i=0;i<=9;i++){
  const x=(i-4.5)*3.62;
  h.box(x,2.01,9.84,.214,3.789,.214,wood);
  for(const s of both)h.rod([x,2.65,9.84],[x+s*1.161,3.841,9.84],.079,oak);
 }
 h.box(0,4.7,10.761,7.56,1.833,.199,wood);
 h.sign(0,4.943,10.88,7.21,1.116,'站　淞　吳',ink,lime);
 h.sign(0,4.161,10.88,7.21,.479,'W O O S U N G',ink,lime);
 for(const s of both){
  h.box(s*15,.615,13.826,24,.15,.127,wood);
  h.box(s*15,1.26,13.826,24,.15,.127,wood);
  for(let j=0;j<=52;j++)h.box(s*(3+j*.46),.84,13.92,.184,1.273,.121,oak);
  h.box(s*3,1.191,13.83,.349,1.992,.36,wood);
  lamp(h,s*3,2.38,13.83,night);
 }
 // Platform porters' trolley and stacks of checked bags.
 for(let i=0;i<3;i++)crate(h,7.131+i*1.32,.332,11.5);
 h.box(-8,.806,11.614,2.841,.161,1.354,oak);
 for(const s of both){
  h.rod([-8+s,.602,10.871],[-8+s,.602,12.388],.292,iron,'paint',12);
  h.box(-8+s*.65,1.159,11.62,1.22,.549,.982,0x472918);
  for(const t of both)h.box(-8+s*.65+t*.349,1.159,11.62,.075,.58,1.011,pine);
 }
}

function oilYard(h,night,q){
 const east=q.kind==='dong',w=q.w/2,d=q.d/2;
 // Fourteen separate basins are reported at Tung-Kow. Number and
 // positions at Kwang Hwa are estimates, not a surviving plant plan.
 const rows=east?[5,5,4]:[4,3];
 let index=0;
 for(const [j,count] of rows.entries())for(let k=0;k<count;k++){
  const spacing=(q.w-16)/count,x=(k-(count-1)/2)*spacing,z=-d+17+32*j;
  const r=Math.min(13,spacing*.413)*[.9,1,.72,.78,1][index%5],y=6.7+r*.55;
  const tint=[0x9b9683,0xbcb8a7,0x897f6d,0xb3aba0,0x867f77][index++%5];
  h.cyl(x,.32,z,r+.52,.89,slate,'paint',24);
  h.cyl(x,y*.5+.612,z,r,y,tint,'paint',24);
  h.cyl(x,y+1.41,z,r+.214,1.616,slate,'paint',24,.56);
  for(let i=0;i<=5;i++)h.cyl(x,.714+i*y/5,z,r+.067,.116,0x555549,'paint',24);
  for(const s of both)h.box(x+.357*s,y/2+1.27,z+r+.235,.076,y+1.732,.076,ink);
  for(let i=.79;i<y+2.05;i+=.414)h.box(x,i,z+r+.235,.784,.054,.083,iron);
  h.cyl(x,y+2.471,z,.514,.865,ink);
  h.cyl(x,y+3.011,z,.817,.25,slate,'paint',10,.27);
 }
 for(const s of both){
  h.box(s*w,1.049,0,.35,2.38,q.d,brick);
  h.box(s*(w+5)/2,1.036,d-.5,w-5,2.34,.427,brick);
  h.box(s*(w+5)/2,2.181,d-.5,w-5,.164,.619,lime);
  for(let i=5;i<w;i+=5.8)h.box(s*i,1.22,d-.5,.57,2.566,.669,brick);
  h.box(s*4.97,2.36,d-.5,1,4.76,.941,brick);
  h.box(s*4.97,4.64,d-.5,1.19,.277,1.21,lime);
  lamp(h,s*4.97,3.34,d+.19,night);
  h.box(s*4.04,1.331,d-.52,1.9,2.82,.16,green);
  for(let j=0;j<9;j++)h.box(s*(3.168+j*.209),2.634,d-.52,.049,1.54,.059,ink);
  h.box(s*4.018,2.972,d-.52,1.854,.088,.097,ink);
 }
 h.box(0,4.24,d-.5,9.11,1.163,.301,wood);
 h.sign(0,4.244,d-.327,8.811,.928,east?'棧油溝東　孚美':'司公油火華光',cream,green);
 shed(h,-22,d-12.61,25,4.861,12,night);
 h.box(10,2.35,d-6,9.982,4.85,7.93,lime);
 lightBay(h,9,2.39,d-2.03,5.81,1.757,night);
 roof(h,10,d-6,4.83,11,9,1.07);
 for(let i=0;i<8;i++)crate(h,-3.986+1.15*(i%4),.055,d-8+Math.floor(i/4));
}
function teaHouse(h,night){
 h.box(0,3.087,-2.52,31.09,6.43,11.99,lime);
 roof(h,0,-2.52,6.27,32.53,13.22,1.61);
 for(let i=-4;i<=4;i++){
  const x=i*3.375;
  lightBay(h,x,4.946,3.52,2.733,1.965,night&&i%2===0);
  h.box(x,1.562,3.554,3.283,3.151,.228,wood);
  lightBay(h,x,2.121,3.716,2.969,1.914,night);
  h.box(x-1.699,3.178,3.628,.188,6.354,.216,wood);
  if(i%2)continue;
  h.box(x,1.621,7.729,.161,3.323,.154,wood);
  for(const s of both)h.rod([x,2.382,7.726],[x+s*.86,3.29,7.726],.065,oak);
  h.cyl(x,2.737,7.999,.294,.476,red,night?'glow':'paint');
  for(const s of both)h.cyl(x,2.736+s*.298,7.999,.158,.174,oak);
  h.cyl(x,2.24,7.999,.042,.353,red);
 }
 h.quad([-16,3.91,3.458],[16,3.91,3.458],[16,3.276,8.251],[-16,3.276,8.251],slate);
 h.box(0,3.168,8.248,32,.207,.167,wood);
 h.sign(0,3.213,8.346,4.189,.827,'樓 茶 溪 清',pine,0x301f19);
 for(let j=-2;j<=2;j++){
  const a=j*3.331+1.668;
  h.cyl(a,.771,6.23,.682,.083,oak);
  h.cyl(a,.386,6.23,.116,.777,wood);
  h.ball(a,.915,6.23,.126,.122,.126,brick);
  h.cyl(a,1.037,6.23,.097,.038,brick);
  for(const s of both){
   h.cyl(a+s*.373,.869,6.31,.055,.102,cream,'paint',8,.092);
   h.box(a+.926*s,.46,6.238,.381,.111,1.074,pine);
   for(const t of both)h.box(a+.926*s,.241,6.238+t*.407,.243,.46,.103,wood);
  }
 }
 h.box(-10,.643,6.38,2.67,1.27,1.59,brick);
 h.box(-10,1.337,6.38,2.77,.161,1.66,slate);
 h.cyl(-11.08,4.18,5.852,.17,6.31,iron);
 for(const s of both){
  h.cyl(-10+s*.528,1.598,6.438,.364,.5,ink,'paint',12,.302);
  h.cyl(-10+s*.528,1.885,6.438,.319,.109,iron,'paint',12,.098);
 }
}
const builders={rail:railway,fish:market,coach:coachStop,dong:oilYard,guang:oilYard,west:jetty,town:teaHouse};
export function buildTown(h,q,night){
 h.box(0,-.097,0,q.w,.207,q.d,q.kind==='fish'?0x7b7466:0x958369);
 builders[q.kind](h,night,q);
}
