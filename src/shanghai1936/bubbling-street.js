import {kit,finish,sides,arch,door,glass,polygon} from './nanking-street.js';
import {eraVehicle} from './era-vehicles.js';
import {eaves,lantern,lattice} from './merchant-yard.js';
import {gardenFeature,gardenWorks} from './garden-features.js';
import {chingCourt} from './jingan-temple.js';

const slate=0x484744,teal=0x214943,red=0x852820,slab=0xb4a288,cream=0xf3dfbb,brick=0x8e4a35,
 timber=0x563023,white=0xffecd6,iron=0x262a28,sand=0xc9b089,mint=0x416857,gold=0xd7a451,
 both=[-1,1],pi=Math.PI;
const row=(count,w,fn)=>{for(let j=0;j<count;j++)fn(w*((j+.5)/count-.5),j,w/count);};
function front(h,z,w,build){
 sides(h,[[w/2,z],[-w/2,z]],(f,i)=>{if(!i)build(f);});
}
function block(h,x,z,w,d,H,c,n,night,omit=false){
 const b=h.box;
 b(x,H*.5-.042,z,w,H+.084,d,c);
 b(x,H,z,w+.473,.329,d+.481,slab);
 sides(h,[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]],(f,i)=>{
  if(i===2&&omit)return;
  const count=Math.max(2,Math.floor(f.length/4.317));
  row(count,f.length,(u,j,W)=>{
   for(let k=0;k<n;k++)glass(f,u,H*(k+.512)/n,.066,Math.min(2.91,W*.617),2.034,night&&(j+i+k*2)%5===1);
  });
  f.box(0,.531,.07,f.length,1.136,.217,slab);
 });
}
// Three doors and a square lookout, before the later storeys.
function fire(h,q,night){
 const b=h.box,z=q.d/2;
 block(h,0,0,q.w,q.d,12.82,slab,3,night,true);
 front(h,z,32,w=>{
  for(const x of [-7.257,0,7.257]){
   w.box(x,2.221,.137,6.173,4.572,.25,timber);
   for(let j=-6;j<=6;j++)w.box(x+j*.451,2.228,.294,.084,4.47,.085,iron);
   w.box(x,3.313,.372,5.921,.141,.105,slab);
   for(const y of [6.608,10.192]){
    glass(w,x,y,.18,6.112,2.455,night&&y<8,8);
    for(const s of both)w.box(x+s*3.286,y,.292,.691,3.694,.681,brick);
   }
   for(const s of both)w.box(x+2.213*s,6.746,.301,.127,2.48,.099,cream);
  }
  for(const y of [4.453,8.313,12.12,12.741])w.box(0,y,.319,32.391,.237,1.224,cream);
  for(let i=0;i<8;i++)for(const s of both)w.box(s*13.772,.552+i*.638,.222,4.124,.057,.346,ash);
  w.label(0,8.327,.99,10.48,.641,'會 火 救 寺 安 靜',iron,cream);
  w.label(0,12.072,1.008,13.318,.577,'BUBBLING WELL FIRE STATION',ink,cream);
 });
 const u=2.32,v=-6.37;
 b(u,21.164,v,5.417,17.416,5.42,brick);
 for(const y of [13.57,17.744,23.194,27.82,29.961])b(u,y,v,6.027,.346,6.069,cream);
 for(const s of both){
  for(const y of [16.042,20.491,24.68,28.832]){
   b(u+s*1.239,y,v+2.753,.643,1.797,.135,iron);
   b(u+2.753,y,v+s*1.239,.158,1.784,.633,iron);
  }
  for(const k of both)b(u+s*2.698,30.613,v+k*2.655,.173,1.667,.171,iron);
 }
 b(u,30.51,v,5.2,1.239,5.171,iron);
 h.cyl(u,31.552,v,4.566,1.116,slate,'paint',4,.63);
}
const ink=0x1b231f,ash=0x807366;
function depot(h,q,night){
 const b=h.box;
 b(0,-.183,0,q.w,.297,q.d,ash);
 for(let i=-3;i<=3;i++){
  const x=i*18.1;
  b(x,3.956,-16.783,18.11,7.972,76.3,brick);
  b(x,4.413,7.352,17.887,8.8,56.41,iron);
  for(const s of both){
   const edge=x+9.05*s;
   b(edge,4.433,-13.12,.673,8.881,97.887,brick);
   h.quad([edge,8.779,-62.11],[edge,8.779,35.871],[x,12.664,35.871],[x,12.664,-62.11],s===1?slate:ash);
   h.quad([edge,8.779,35.713],[x,12.664,35.713],[x,8.779,35.713],[edge,8.779,35.713],brick);
   h.rod([edge,8.764,35.929],[x,12.678,35.934],.154,slab);
   b(x+s*4.39,3.543,35.729,8.257,7.173,.348,teal);
   for(let j=-3;j<=3;j++)b(x+s*4.39+j,4.919,35.922,.843,1.666,.081,night&&i%2===0?0xc6864d:iron);
   for(const k of both){
    const X=x+4.361*s+k*.727;
    b(X,.012,48.662,.086,.031,26.257,iron);
    b(X,5.883,48.662,.027,.02,26.279,slate);
   }
  }
  for(const j of [-1,0,1])b(x+j*1.364,9.989,35.796,1.143,1.428,.283,iron);
  b(x,7.793,35.834,17.985,1.671,.55,slab);
  h.sign(x,7.921,36.191,i?3.587:15.248,1.063,i?'庫　'+(4+i):'庫 車 司 公 車 電 海 上',cream,teal);
 }
 for(const x of [-54.3,0,54.3]){
  h.cyl(x,3.156,59.51,.116,6.622,teal);
  if(x<54)b(x+27.15,5.993,59.52,54.3,.093,.114,iron);
 }
 // Reuse the very same electric cars that run through the intersection.
 for(const [j,x] of [-49.939,-22.461,4.361,31.839].entries()){
  const o=eraVehicle('tram',j,false,['英电1','英电2','英电12','英电1'][j]);
  o.position.set(x,.041,44.6+2.36*(j%3));h.root.add(o);
 }
}
function post(h,q,night){
 const b=h.box,z=q.d/2;
 block(h,0,0,q.w,q.d,8.374,cream,2,night,true);
 front(h,z,q.w,w=>{
  door(w,0,3.525,.117,2.654);arch(w,0,3.701,2.42,.486,false);
  for(const s of both){
   for(const x of [4.894,8.792]){
    glass(w,s*x,2.273,.148,1.851,2.567,night,5);
    glass(w,s*x,6.968,.165,1.884,1.981,false,4);
   }
   w.box(s*1.818,1.866,.246,.367,3.766,.441,slab);
   w.box(s*2.342,1.905,.173,.432,1.542,.166,slate);
   w.label(s*6.471,4.699,.251,7.642,.778,s<0?'BUBBLING WELL':'POST OFFICE',iron,null);
  }
  glass(w,0,6.528,.141,4.781,2.917,night,7);
  w.box(0,5.196,.157,q.w+.428,.273,.597,slab);
  for(let i=0;i<19;i++)w.box((i-9)*.289,5.448,.824,.052,.821,.065,iron);
  w.box(0,5.871,.917,5.348,.071,.105,iron);
 });
 const x=4.24;
 h.cyl(x,.665,z+1.292,.339,1.283,mint);
 for(const y of [.12,1.183,1.426])h.cyl(x,y,z+1.292,.378,.117,teal);
 b(x,1.127,z+1.616,.373,.078,.082,iron);
}
function hotel(h,q,night){
 const b=h.box;
 // Three arcaded levels under dormers, two wings framing a lawn.
 block(h,0,-9.64,78,16.642,12.813,sand,3,night,true);
 for(const s of both)block(h,33.069*s,6.022,11.814,18.267,12.832,sand,3,night,true);
 const ring=[[-39,15.157],[-27.162,15.157],[-27.162,-1.31],[27.162,-1.31],[27.162,15.157],[39,15.157]];
 sides(h,ring.slice().reverse(),(f,i)=>{
  if(i>4)return;
  row(Math.round(f.length/4.543),f.length,(x,j,w)=>{
   for(let k=0;k<3;k++){
    const y=.059+4.253*k;
    if(i===2&&Math.abs(x)<4&&!k)door(f,x,3.37,.19,w*.809);
    else glass(f,x,y+2.314,.147,w*.731,2.856,night&&(j+k+i)%4===0);
    f.box(x-w*.5,y+2.037,1.048,.312,4.222,.315,cream);
    f.box(x,y+.151,.576,w,.296,1.521,cream);
    arch(f,x,y+2.901,w*.431,1.161,false);
    f.box(x,y+1.076,1.144,w,.092,.119,cream);
    if(k)for(let m=-4;m<=4;m++)f.box(x+m*w*.103,y+.636,1.141,.067,.95,.063,slab);
   }
   f.box(x,13.307,.131,2.126,1.947,.84,slab);
   glass(f,x,13.464,.61,1.236,1.543,false);
   for(const s of both)f.line([x,15,.79],[x+s*1.334,14.08,.79],.149,slate);
  });
 });
 b(0,14.002,-9.575,78.32,2.512,16.749,slate);
 b(0,4.161,1.839,13.35,.439,6.474,teal);
 h.sign(0,4.273,5.121,12.86,.927,'BURLINGTON HOTEL',white,teal);
 for(const s of both){
  b(s*14.444,-.102,18.289,21.772,.162,32.692,0x48572c);
  b(s*14.444,.283,34.586,21.773,.731,.616,0x38532e);
  for(const x of [4.031,25.471]){
   b(s*x,1.272,34.547,.883,2.691,.891,slab);
   h.ball(s*x,2.891,34.547,.274,.312,.277,night?0xfbd38b:cream,night?'glow':'paint');
  }
 }
 b(0,-.105,19,7.278,.197,32.661,ash);
}

function plaza(h,q,night){
 const ring=Array.from({length:8},(_,i)=>[18*Math.cos(pi*(i-.5)/4),18*Math.sin(pi*(i-.5)/4)]);
 polygon(h,ring,8.973,slate);
 for(let j=0;j<8;j++){
  const [x,z]=ring[j],[X,Z]=ring[(j+1)%8];
  h.quad([x,8.973,z],[X,8.973,Z],[X*.315,12.57,Z*.315],[x*.315,12.57,z*.315],slate);
  h.rod([x,9.076,z],[.315*x,12.675,.315*z],.121,gold);
 }
 h.cyl(0,12.631,0,6.161,.596,teal,'paint',8);
 sides(h,ring,(f,i)=>{
  f.box(0,4.479,-.27,f.length,9,.58,brick);
  for(const u of [-4.523,0,4.523]){
   if(i===2&&!u)door(f,0,3.746,.067,3.16);
   else glass(f,u,2.279,.09,3.678,3.199,night);
   glass(f,u,6.207,.09,3.678,2.278,night,5);
   f.box(u-2.26,4.483,.231,.452,9.124,.653,cream);
  }
  for(const y of [4.283,8.477])f.box(0,y,.201,f.length,.444,.833,cream);
  if(i===2||!i)f.label(0,4.623,.691,13,1.414,'廳 舞 園 花 會 都 大',cream,red);
 });
}
function funeral(h,q,night){
 block(h,0,-4,42.52,29.51,11.73,sand,2,night);
 const b=h.box;
 for(const x of [-9,-5,-1,3,7,11]){
  h.cyl(x,4.261,15.474,.514,8.557,cream);
  for(const y of [.487,8.167])b(x,y,15.474,1.33,.861,1.352,slab);
 }
 b(1,8.799,13.495,23.191,.675,6.69,stone);
 h.sign(1,8.836,16.92,10.481,.866,'館 儀 殯 國 萬',ink,cream);
 front(h,10.926,41,f=>door(f,1,5.172,.1,4.714));
}
const stone=0xa99a88;
function shrine(h,q,night){
 const b=h.box;
 b(0,2.944,-.67,15.26,6.024,13.847,sand);
 for(const s of both){
  lattice(h,5.13*s,2.777,6.306,3.892,3.331);
  for(const u of [2.488,6.931])h.cyl(s*u,2.951,6.758,.217,6.036,red);
  lantern(h,3.047*s,4.191,7.499,night);
 }
 b(0,1.916,6.31,4.496,3.921,.217,timber);
 b(0,4.861,6.773,15.26,.726,.626,red);
 h.sign(0,4.778,7.162,4.67,1.131,'廟 帝 關',gold,ink);
 eaves(h,0,5.805,-.333,8.784,8.842,3.717);
 b(5.234,.516,9.287,4.214,1.061,1.39,teal);
 for(let j=-5;j<=5;j++)h.cyl(5.234+j*.326,1.376,9.286,.11,.677,j%3?red:gold);
}
const shops=[0xae8d69,0x953f2b,0x966b59,0x8d6747,0xa1815d],shades=[red,teal,iron,timber];
function terrace(h,q,night){
 const {w,d,h:Y,seed}=q,villa=q.key==='villa',depth=d/2,width=villa?w*.914:w;
 const palette=shops[seed%5],shade=shades[seed%4];
 const pt=(x,y,z)=>[q.x+q.a*x-q.b*z,y,q.z+q.b*x+q.a*z];
 const b=(x,y,z,W,H,D,c)=>h.box(...pt(x,y,z),W,H,D,c,'paint',q.angle);
 b(0,Y*.5-.06,0,width,Y+.12,d,palette);
 if(villa){
  for(const s of both){
   const X=width*.5+.298,D=s*(depth+.378);
   h.quad(pt(-X,Y,D),pt(X,Y,D),pt(X-2.273,Y+2.731,0),pt(-X+2.273,Y+2.731,0),brick);
   const apex=pt(s*(X-2.273),Y+2.731,0);
   h.quad(pt(s*X,Y,D),pt(s*X,Y,-D),apex,apex,0x713b2e);
   b(s*(w+3.492)/4,1.058,depth+2.786,(w-3.51)/2,2.283,.318,sand);
   b(s*(w+3.492)/4,2.179,depth+2.785,(w-3.51)/2,.243,.516,slate);
   b(s*1.882,1.391,depth+2.761,.578,2.871,.672,brick);
  }
  b(0,1.243,depth+2.768,3.214,2.577,.211,teal);
  for(let j=-4;j<=4;j++)b(j*.375,2.678,depth+2.751,.047,.592,.057,iron);
 }else{
  b(0,Y,0,w+.097,.307,d+.26,cream);
  b(0,4.266,depth+.56,w,.197,1.48,shade);
  b(0,4.136,depth+1.201,w,.359,.117,shade);
 }
 const count=2*Math.floor(width/9)+1;
 row(count,width,(x,j,W)=>{
  if(!villa){
   b(x,1.85,depth+.084,W*.921,3.815,.191,timber);
   b(x,2.021,depth+.172,W*.864,2.843,.095,night&&(seed+j)%3?0xf3ba62:iron);
   for(const k of both)b(x+k*W*.145,2.026,depth+.239,.06,2.852,.09,timber);
  }
  for(let k=villa?0:1;k<(Y>9?3:2);k++){
   const y=Y-1.831-3.426*((Y>9?2:1)-k);
   b(x,y,depth+.051,W*.57,2.011,.137,cream);
   b(x,y,depth+.126,W*.508,1.879,.084,night&&(seed+j+3*k)%7===1?0xf2c078:0x303a38);
   b(x,y,depth+.183,.064,1.838,.054,wood);
   b(x,y+.348,depth+.181,W*.541,.052,.086,wood);
   b(x,y-1.012,depth+.171,W*.66,.137,.415,slab);
   b(x,y,-depth-.052,W*.512,1.769,.107,ink);
  }
 });
 if(!villa)h.sign(...pt(0,3.587,depth+.39),4.253,.894,q.sign.split('').reverse().join(''),cream,shade,q.angle);
}
const wood=0x553022;
const models={ching:(h,q,night)=>chingCourt(h,night),guandi:shrine,office:post,brigade:fire,depot,burlington:hotel,plaza,salvation:funeral};
export function westFronts(scene,plots,night){
 const groups=new Map(),green=gardenWorks(scene,plots);
 for(const q of plots.westEnd.lots){
  const id=q.name||Math.floor(q.x/155)+'/'+Math.floor(q.z/155);
  if(!groups.has(id))groups.set(id,{x:q.x,z:q.z,items:[]});
  groups.get(id).items.push(q);
 }
 return (x,z)=>{
  green(x,z);
  for(const g of groups.values()){
   const q=g.items[0],visible=(x-g.x)**2+(z-g.z)**2<(q.name?584:431)**2;
   if(visible&&!g.root){
    const h=kit();
    if(q.name){
     if(q.park)gardenFeature(h,q,night);
     else models[q.key](h,q,night);
     h.root.position.set(q.x,0,q.z);h.root.rotation.y=q.angle;
    }else for(const item of g.items)terrace(h,item,night);
    g.root=finish(h,q.name||'静安寺路 · 街屋');scene.add(g.root);
   }
   if(g.root)g.root.visible=visible;
  }
 };
}
