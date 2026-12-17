import {kit,finish,sides,glass,door,arch} from './nanking-street.js';
import {courtyard} from './merchant-yard.js';
const pi=Math.PI,both=[-1,1],iron=0x273430,ink=0x202826,slate=0x51565a,
 stone=0xc0b29a,ivory=0xe4d5b3,plaster=0xd7c8a9,cream=0xf6deb4,wood=0x633b26,
 copper=0x547367,red=0x8e2920,brick=0x884835,teal=0x164e49,gold=0xd8ae62;
function facade(h,x,z,w,d,y,c,f){
 h.box(x,y/2-.04,z,w,y+.08,d,c);
 sides(h,[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]],f);
}
function roof(h,x,z,w,d,y,H,c=slate,along=false){
 const p=(u,k,v)=>along?[x+v,k,z+u]:[x+u,k,z+v];
 for(const s of both){
  h.quad(p(-w/2,y,s*d/2),p(w/2,y,s*d/2),p(w/2,H,0),p(-w/2,H,0),c);
  const a=p(s*w/2,y,d/2),b=p(s*w/2,y,-d/2),m=p(s*w/2,H,0);
  h.quad(a,b,m,m,stone);
  for(const v of [a,b])h.rod(v,m,.092,c);
 }
 h.rod(p(-w/2,H,0),p(w/2,H,0),.149,c);
}
function dial(h,x,y,z,r){
 const at=(k,R,v)=>[x+r*R*Math.sin(k*pi/6),y+r*R*Math.cos(k*pi/6),z+v];
 h.rod([x,y,z-.2],[x,y,z],r*1.08,slate,'paint',40);
 h.rod([x,y,z],[x,y,z+.042],r,cream,'glow',40);
 for(let j=0;j<12;j++){
  h.rod(at(j,.8,.076),at(j,.96,.076),.039,ink);
  for(let a=1;a<5;a++)h.rod(at(j+a/5,.91,.076),at(j+a/5,.98,.076),.013,iron);
 }
 for(const [k,l]of [[10.11,.63],[1.4,.81]])h.rod(at(k,-.136,.093),at(k,l,.093),.051,ink);
}
// Early photograph and dimensions in Jiang Ming's study of the church.
// The later replacement masonry and equipment are left out.
// https://www.thepaper.cn/newsDetail_forward_33244644
function church(h,q,night){
 const b=h.box,z=q.d/2;
 facade(h,0,0,q.w,q.d,9.67,plaster,(w,i)=>{
  if(i===2)return;
  const n=i===0?5:10;
  for(let j=0;j<n;j++){
   const x=(j+.5-n/2)*w.length/n;
   glass(w,x,4.825,.078,1.36,3.97,night&&j%4===2,3);
   arch(w,x,6.797,.794,.145,true);
   for(const s of both)w.box(x+s*.836,4.82,.129,.157,4.17,.196,ivory);
   w.box(x+2.08,4.812,.126,.571,9.665,.313,stone);
  }
  w.box(0,.5,.161,w.length,1.11,.389,stone);
 });
 roof(h,0,0,q.d+.531,q.w+.742,9.65,14.584,slate,true);
 for(const [y,W,H,d,c]of [[.366,27.55,.806,.56,stone],[9.62,27.61,.5,.58,ivory],[9.99,27.91,.214,.84,brick],[10.35,28.28,.49,1.12,slate],
  [10.837,27.21,.543,.227,plaster],[10.431,11.91,2.05,.722,plaster],[13.012,9.213,6.876,.69,plaster],[16.178,10.013,.49,1,ivory],
  [16.559,10.31,.282,1.35,slate],[16.881,10.749,.29,1.561,slate],[18.512,2.972,4.492,.621,plaster]])
  b(0,y,z,W,H,d*2,c);
 for(const s of both){
  for(const X of [3.19,4.331,10.611,12.61]){
   const x=s*X;
   h.cyl(x,4.964,z+.35,.312,8.602,ivory);
   for(const [y,w,t]of [[.88,.803,.35],[9.06,.799,.287],[9.35,.925,.272]])b(x,y,z+.32,w,t,.773,stone);
   for(const k of both)h.ball(x+k*.283,9.147,z+.7,.122,.135,.085,gold);
  }
  b(4.107*s,13.713,z+.625,.512,4.913,.432,ivory);
  const x=11.581*s;
  b(x,12.51,z,2.773,4.588,3.79,plaster);
  b(x,14.68,z,3.309,.327,4.206,slate);
  b(x,12.401,z+1.911,1.243,2.98,.09,iron);
  for(let i=0;i<13;i++)b(x,11.159+.209*i,z+1.978,1.244,.073,.078,stone);
  h.cyl(x,15.407,z,1.99,1.35,slate,'paint',4,.57);
  h.ball(x,16.284,z,.256,.436,.256,gold);
  b(x,4.736,z+.063,1.07,2.594,.241,ink);
  h.ball(x,4.514,z+.274,.34,.816,.261,ivory);
  h.ball(x,5.39,z+.272,.228,.228,.216,stone);
  b(x,3.46,z+.279,1.229,.166,.614,stone);
  for(const [x,y,X,Y]of [[4.463,15.914,10.346,10.717],[1.161,20.674,3.995,16.995]]){
   const a=t=>[s*(x+(X-x)*t),Y+(y-Y)*(1-t)**2,z+.377];
   for(let j=0;j<18;j++){
    const p=a(j/18),m=a((j+1)/18);
    h.quad([p[0],Y,z+.377],p,m,[m[0],Y,z+.377],plaster);
    h.rod(p,m,.134,ash);
   }
   h.ball(s*X,Y+.46,z+.362,.273,.478,.277,slate);
  }
 }
 sides(h,[[13,z],[ -13,z]],(w,i)=>{
  if(i)return;
  for(const s of both){
   const x=s*7.694;
   door(w,x,3.47,.318,1.799);
   glass(w,x,6.41,.154,1.423,2.163,night,3);
   for(const y of [3.629,5.073,7.873])w.box(x,y,.371,2.379,.243,.789,ivory);
  }
  door(w,0,5.145,.718,3.41);glass(w,0,6.831,.57,2.592,1.726,night,5);
  for(const y of [5.329,5.674,7.725])arch(w,0,y,1.893,.93,false);
 });
 // Clock surround, panelled timber doors and the small pierced crest.
 for(const s of both){
  b(s*1.705,13.342,z+.79,.147,3.341,.191,stone);
  b(0,13.342+s*1.622,z+.834,3.585,.174,.254,stone);
  b(s*2.421,5.995,z+.759,.761,6.584,.193,stone);
  b(s*2.421,5.995,z+.874,.614,6.343,.082,ivory);
  for(let i=0;i<7;i++)b(s*2.421,3.367+i*.873,z+.932,.283,.084,.062,ash);
  for(const X of [4.677,8.776]){
   const y=X>6?11.367:17.294;
   b(s*X,y,z+.28,.38,1.326,.464,stone);
   h.ball(s*X,y+.566,z+.28,.227,.36,.226,slate);
  }
  for(const X of [.409,1.222])for(let i=0;i<5;i++){
   const x=s*X,y=.667+i*.948;
   b(x,y,z+.968,.781,.886,.149,0x452e21);
   b(x,y,z+1.047,.611,.682,.036,wood);
   b(x,y,z+1.074,.494,.528,.042,0x493226);
  }
  h.ball(s*.172,2.149,z+1.157,.076,.089,.104,gold);
  for(const X of [7.7,11.56]){
   b(s*X,9.881,z+.557,3.22,.283,1.131,ash);
   b(s*X,10.191,z+.698,3.36,.202,1.218,stone);
  }
 }
 dial(h,0,13.352,z+.876,1.31);
 for(const i of [-1,0,1])h.sign(0,18.875-i*1.019,z+.686,.941,1.043,'天主堂'[i+1],ivory,iron);
 if(night)for(const s of both)b(s*1.932,3.023,z+1.039,.163,.394,.19,0xffcf83,'glow');
 b(0,22.972,z,.164,4.013,.201,iron);b(0,23.883,z,2.216,.143,.177,iron);
 b(0,20.938,z,2.24,.328,1.99,slate);
 b(0,-.105,z+9.046,23.598,.119,18.254,0xb9ac95);
}
const ash=0x9f9688;
function tower(h,q){
 const b=h.box;
 const leg=(a,c,y)=>[a*(3.85-.077*y),y,c*(3.85-.077*y)];
 b(0,2.576,0,q.w,5.28,q.d,brick);
 b(0,5.23,0,q.w+.391,.29,q.d+.444,stone);
 for(const s of both)for(const t of both){
  h.rod(leg(s,t,5),leg(s,t,33.79),.168,iron,'paint',6);
  for(const y of [5.6,11,17,22,27,32.3]){
   h.rod(leg(s,t,y),leg(-s,t,y),.124,slate);
   h.rod(leg(s,t,y),leg(s,-t,y),.124,slate);
   if(y>=27)continue;
   h.rod(leg(s,t,y),leg(-s,t,y+5.37),.044,iron);
   h.rod(leg(s,t,y),leg(s,-t,y+5.37),.044,iron);
  }
 }
 h.cyl(0,16,0,.163,23,iron);
 for(let i=0;i<109;i++){
  const a=i*.29,y=5.387+.198*i;
  b(.643*Math.sin(a),y,.643*Math.cos(a),.354,.063,1.256,ash,'paint',a);
  h.rod([1.251*Math.sin(a),y,1.251*Math.cos(a)],[1.25*Math.sin(a),y+.83,1.25*Math.cos(a)],.023,iron);
 }
 b(0,29.559,0,3.156,5.103,3.156,0x796544);
 for(let i=0;i<4;i++){
  const a=i*pi/2;
  for(let k=0;k<14;k++)b(1.617*Math.sin(a),27.553+k*.28,1.617*Math.cos(a),2.441,.128,.099,iron,'paint',a);
 }
 b(0,32.495,0,4.769,.38,4.729,slate);
 h.cyl(0,33.59,0,.049,3.22,iron);
 h.sign(0,4.391,q.d/2+.07,7.14,.858,'會 合 聯 火 救 海 上',ivory,iron);
 sides(h,[[10,q.d/2],[-10,q.d/2]],(w,i)=>{
  if(i)return;
  for(const x of [-6,0,6]){door(w,x,3.226,.117,4.44);arch(w,x,2.62,2.223,.383,false);}
 });
}

function frontBlock(h,q,night){
 const {key,w:W,d:D,h:Y}=q,b=h.box,official=key==='mission',post=key==='mail',station=key==='dada';
 const color=official?0xb48359:post?0xd8be96:station?brick:key==='jiang'?0x80604a:0xa68464;
 const levels=official||key==='jiang'||key==='water'?2:3,top=Y-(key==='eastfilm'?1.068:2.74),height=top/levels;
 const label={dada:'司 公 步 輪 達 大',mail:'MESSAGERIES MARITIMES',mission:'CONSULAT DE FRANCE',water:'司 公 水 來 自 地 內',jiang:'關 大 海 江',eastfilm:'院 戲 大 南 東'}[key];
 facade(h,0,0,W,D,top,color,(w,i)=>{
  const n=2*Math.floor(w.length/(official?11:9))+1,L=w.length/n;
  for(let j=0;j<n;j++){
   const x=L*(j-(n-1)/2);
   for(let l=0;l<levels;l++){
    const base=l*height;
    if(i===2&&!l&&j===(n-1)/2)door(w,x,height*.83,.13,L*.669);
    else glass(w,x,base+height*.489,.139,L*.452,height*.518,night&&(j+i+l)%4===0);
    if((i===2||i%2)&&official||post&&i===2){
     w.box(x-L*.5,base+height*.5,1,.567,height,1.819,ivory);
     w.box(x,base+.116,1,L+.05,.324,2.059,stone);
     arch(w,x,base+height*.742,L*.411,1.829,false);
     if(l>0){
      w.box(x,base+1.147,1.768,L,.189,.289,ivory);
      for(let m=-4;m<=4;m++)w.box(x+m*L*.092,base+.651,1.751,.103,.838,.129,ivory);
     }
    }
   }
  }
  for(let k=0;k<=levels;k++)w.box(0,k*height+.011,.115,w.length+.43,.281,.416,stone);
 });
 if(key==='eastfilm'){
  for(let k=-2;k<=2;k++)b(2*k,5.82,D*.5+.223,.663,Y-1.17*Math.abs(k),.581,stone);
  b(0,4.361,D/2+1.325,W*.888,.51,3.057,teal);
  b(0,4.599,D/2+2.694,W*.899,.316,.311,gold);
  b(0,Y-1.073,0,W,.383,D,slate);
  for(let i=-12;i<=12;i++)b(i*.774,4.389,D*.5+2.865,.086,.086,.073,0xffdda3,night?'glow':'paint');
  for(const s of both){
   const x=s*4.674,z=D*.5;
   b(x,1.289,z+.553,2.039,2.578,1.248,teal);
   b(x,1.691,z+1.209,1.817,1.206,.115,iron);
   b(x,1.129,z+1.325,2.235,.092,.366,wood);
   for(let i=-2;i<=2;i++)b(x+i*.333,1.763,z+1.305,.034,1.109,.051,gold);
   h.sign(x,2.636,z+1.271,2.021,.473,'處 票 售',cream,red);
   b(s*8.996,1.959,z+.474,2.451,3.187,.34,wood);
   b(s*8.996,1.944,z+.669,2.214,2.951,.119,ivory);
   h.sign(s*8.996,2.981,z+.746,1.984,.527,s<0?'映 上':'日 今',ink,ivory);
   h.sign(s*8.996,1.901,z+.753,1.843,1.197,s<0?'戲 影':'聲 有',cream,s<0?red:teal);
   for(const y of [.741,1.033])b(s*8.996,y,z+.752,1.881,.063,.046,ink);
  }
 }else roof(h,0,0,W+1.28,D+1.47,top,Y,station?slate:0x6a4034);
 const z=D/2+(official||post?2.112:station?.501:.74);
 b(0,height+.24,z-.139,Math.min(W*.8,15.42),1.31,.297,official?stone:teal);
 h.sign(0,height+.235,z+.048,Math.min(W*.783,15.13),1.225,label,official?ink:cream);
 if(official||post)for(const s of both){
  const x=(W*.5-3.694)*s;
  b(x,top,1,1.28,4.347,1.36,brick);
  b(x,top+2.1,1,1.52,.234,1.576,stone);
 }
 if(station){
  b(0,3.033,z+.798,W*.933,.268,2.7,slate);
  for(let i=-5;i<=5;i++){
   const x=i*3.88;
   h.cyl(x,1.495,z+1.897,.109,3.18,iron);
   if(i%2)h.sign(x,2.52,z+2.065,3.229,.566,i>0?'港 生 天':'通 南',cream,red);
   if(!i)continue;
   for(let j=0;j<3;j++)b(x+.412*j,.36,z+.77,.412,.739,.516,wood);
  }
 }
}
const finishes=[0xc4b392,0x9e8062,0xb08f74,0x986951,0xac987a,0xb69c7e],shades=[teal,red,wood,iron];
function shop(h,q,night){
 const {seed,w,d,h:Y,key,floors}=q;
 const depth=d/2,arc=key==='arcade',shed=key==='shed',wall=finishes[seed%6];
 const shade=shades[seed%4],b=h.box;
 const Z=arc?depth-3:depth;
 b(0,1.96,(Z-depth)/2,w,4.18,Z+depth,wall);
 if(shed){
  b(0,4.36,0,w,.99,d,wall);
  roof(h,0,0,d+.488,w+.16,4.85,7.16,seed%2?slate:0x593d2e,true);
 }else{
  b(0,(Y+4)/2,0,w,Y-4,d,wall);
  b(0,Y,0,w+.086,.244,d+.25,stone);
  b(0,Y-.687,.053,w+.081,.213,d+.352,ivory);
 }
 const n=Math.max(2,Math.round(w/(shed?6:4.29))),span=w/n;
 const frame=(x,y,z,W,H,color)=>b(x,y,z,W,H,.083,color);
 for(let j=0;j<n;j++){
  const x=span*(j+.5-n/2);
  frame(x,1.662,Z+.071,span*.888,3.293,wood);
  frame(x,1.678,Z+.121,span*.78,3.07,shed?iron:night&&j%3!==2?0xf5bd69:0x39382a);
  frame(x,2.398,Z+.183,span*.853,.11,wood);
  for(let k=-1;k<=1;k++)frame(x+k*span*.198,1.635,Z+.207,.098,3.22,wood);
  frame(x,.417,Z+.206,span*.847,.586,wood);
  if(arc){
   const X=x-span/2+.223;
   b(X,2.053,depth-.152,.454,4.17,.619,stone);
   b(X,.528,depth-.152,.633,1.092,.73,ash);
   b(X,3.666,depth-.152,.685,.332,.749,ivory);
   b(x,4.136,depth-1.39,span+.028,.294,3.58,stone);
  }
  if(!shed)for(let l=1;l<floors;l++){
   const y=5.816+(l-1)*3.393;
   frame(x,y,depth+.076,span*.632,2.057,wood);
   frame(x,y,depth+.135,span*.586,1.857,night&&(j*11+l*5+seed)%7===0?0xe0a260:0x47504b);
   frame(x,y,depth+.205,.099,1.92,wood);
   frame(x,y+.383,depth+.214,span*.615,.089,wood);
   b(x,y-1.075,depth+.131,span*.739,.166,.418,ivory);
   frame(x,y,-depth-.109,span*.536,1.764,0x453e34);
  }
  if(!arc&&!shed&&seed%4<2)for(const t of both){
   const X=x+t*span/4;
   b(X,3.196,depth+.936,span*.503,.106,1.897,t===1?shade:stone);
   b(X,3.087,depth+1.846,span*.503,.238,.087,t===1?shade:stone);
  }
 }
 if(arc)b(w/2-.233,2.043,depth-.152,.456,4.141,.619,stone);
 if(q.road==='东门路'||arc||seed%3===0){
  const S=Math.min(6.54,w*.7);
  b(0,3.812,Z+.302,S+.177,1.036,.258,shade);
  h.sign(0,3.819,Z+.451,S,.922,q.sign.split('').reverse().join(''),cream,shade);
 }
 if(!shed&&seed%2===0){
  b(0,4.424,depth+.678,w-.19,.261,1.61,ash);
  for(const y of [4.67,5.413])b(0,y,depth+1.382,w-.13,.099,.096,iron);
  for(let i=0;i<w/.363;i++)b(i*.363-w/2,4.981,depth+1.374,.064,.935,.063,iron);
 }
}
// Fixed landmarks use local axes. Repeated shop rows are batched into
// street sections so a kilometre of arcades doesn't mean thousands of draws.
function basis(h,q){
 const point=(x,y,z)=>[q.x+x*q.a-z*q.b,y,q.z+x*q.b+z*q.a];
 return {
  box:(x,y,z,w,t,d,c)=>h.box(...point(x,y,z),w,t,d,c,'paint',q.angle),
  rod:(a,b,...args)=>h.rod(point(...a),point(...b),...args),
  quad:(a,b,c,d,...args)=>h.quad(point(...a),point(...b),point(...c),point(...d),...args),
  sign:(x,y,z,w,t,str,c,bg)=>h.sign(...point(x,y,z),w,t,str,c,bg,q.angle)
 };
}
export function nantaoBuildings(scene,plots,night){
 const tiles=new Map();
 for(const q of plots.quay.lots){
  const id=q.name||Math.floor(q.x/161)+':'+Math.floor(q.z/161);
  if(!tiles.has(id))tiles.set(id,{x:q.x,z:q.z,items:[]});
  tiles.get(id).items.push(q);
 }
 return (x,z)=>{
  for(const t of tiles.values()){
   const q=t.items[0];
   const near=(x-t.x)**2+(z-t.z)**2<(q.name?588:473)**2;
   if(near&&!t.root){
    const h=kit();
    if(q.name){
     if(q.key==='guild')courtyard(h,night);
     else if(q.key==='watch')tower(h,q);
     else if(q.key==='tung')church(h,q,night);
     else frontBlock(h,q,night);
     h.root.rotation.y=q.angle;h.root.position.set(q.x,0,q.z);
    }else for(const a of t.items)shop(basis(h,a),a,night);
    t.root=finish(h,q.name||'南市 · 临街店铺');
    scene.add(t.root);
   }
   if(t.root)t.root.visible=near;
  }
 };
}
