import {close} from './east-rooms.js';
import {sides,brass,walnut,ivory,pot,teapot,stop} from './fittings.js';
const pi=Math.PI,clay=0x763327,frame=0x581e16,red=0x97291a,
 slate=0x434848,ink=0x263338,stone=0xb0a48c,lime=0xe1d5b7,jade=0x204e48,cobalt=0x1c415e,gold=0xd4a74d;

// The street and walkable court share a single hall/stage design.
// http://export.shobserver.com/toutiao/html/423882.html
// https://sghexport.shobserver.com/html/baijiahao/2021/12/12/607605.html
export function eaves(h,x,y,z,w,d,rise){
 const ridge=w-d*.47;
 const p=(s,u,t)=>[x+s*(w-t*(w-ridge))*u,y+rise*t*t+(1-t)**3*(1.371*u**6+.212),z+s*d*(1-t)];
 for(const s of sides){
  for(let j=-24;j<=24;j++){
   const u=j/24;
   for(let k=0;k<7;k++){
    const v=k/7,V=(k+1)/7,a=p(s,u,v),b=p(s,u,V);
    h.rod(a,b,k===0?.079:.051,0x67685f,'paint',5);
    if(j<24){
     const c=p(s,u+1/24,V),d=p(s,u+1/24,v);
     h.quad(a,b,c,d,slate);
    }
    if(Math.abs(j)===24){
     h.rod(a,b,.146,slate);
     const mid=t=>[x+s*u*(w-t*(w-ridge)),y+rise*t*t+.286*(1-t),z];
     h.quad(mid(v),a,b,mid(V),slate);
    }
   }
  }
  for(const v of sides){
   const a=p(s,v,0);
   h.rod(a,[a[0]+s*v*.52,a[1]+.892,a[2]+s*.34],.195,slate,'paint',7,.047);
  }
  h.rod([x+s*ridge,y+rise,z],[x+s*(ridge+.379),y+rise+.91,z],.213,slate);
 }
 h.rod([x-ridge,y+rise,z],[x+ridge,y+rise,z],.251,slate);
}
export function lantern(h,x,y,z,night){
 h.rod([x,y+.741,z],[x,y+.391,z],.021,frame);
 h.ball(x,y,z,.321,.46,.321,night?0xff7631:red,night?'glow':'paint',10);
 for(const s of sides)h.cyl(x,y+s*.417,z,.165,.086,brass);
 h.cyl(x,y-.614,z,.057,.35,red);
}
export function lattice(h,x,y,z,w,H){
 const b=h.box;
 b(x,y,z,w,H,.185,frame);b(x,y+.263,z,w-.169,H-.827,.201,0x88673c);
 for(let i=-1;i<=1;i++)b(x+i*w*.26,y,z,.042,H,.225,frame);
 for(let i=-2;i<=2;i++)b(x,y+.264+i*.458,z,w,.047,.235,frame);
}
export function bracket(h,x,y,z,d){
 const b=h.box;
 for(let i=0;i<4;i++){
  b(x,y+i*.23,z+d*i*.183,.492+i*.412,.167,.331,clay);
  for(const s of sides){
   b(x+s*(.131+i*.188),y+.127+i*.221,z+d*i*.159,.174,.238,.49,i%2?jade:gold);
  }
 }
}
function ceiling(h){
 const P=(i,k)=>{
  const a=i*pi/4+.196*k,r=4.384-.393*k;
  return [7.5+r*Math.cos(a),8.288+.36*k,22.255+r*Math.sin(a)];
 };
 for(let k=0;k<10;k++)for(let i=0;i<8;i++){
  const a=P(i,k),b=P(i+1,k),c=P(i+1,k+1),d=P(i,k+1);
  h.quad(a,b,c,d,k%2?jade:cobalt);
  h.rod(a,b,.079,k%2?brass:red);h.rod(a,d,.084,k%2?red:brass);
  h.ball(a[0],a[1]-.06,a[2],.166,.137,.166,gold,'paint',7);
  h.rod(a,c,.046,k%2?0x4e9991:gold);
 }
 h.cyl(7.5,11.887,22.255,.486,.28,gold);
}
export function courtyard(h,night){
 const b=h.box;
 b(0,-.137,0,62,.269,78,0x9d9480);
 for(let j=-9;j<=21;j++)b(7,.001,j,28,.009,.025,0x847664);
 for(let i=-5;i<=21;i++)b(i,.001,5,.018,.007,30,0x8d806e);
 // Merchant school, service wing and two-storey galleries.
 for(const s of sides){
  b(s*30.819,1.766,0,.359,3.781,78,lime);
  b(s*30.81,3.693,0,.364,.273,78,slate);
  const end=7.5+s*9.98,x=(31*s+end)/2,w=Math.abs(31*s-end);
  b(x,2.175,38.434,w,4.471,.59,stone);
  b(x,4.484,38.45,w+.08,.321,.759,slate);
  b(x,.334,38.755,w,.68,.158,slate);
  const count=Math.round(w/4.1);
  for(let j=0;j<count;j++){
   const u=end+s*(j+.5)*w/count;
   b(u,2.311,38.796,w/count-.4,3.334,.177,lime);
   b(u,3.109,38.899,1.651,.713,.051,ink);
   for(let i=-4;i<=4;i++)b(u+i*.188,3.109,38.949,.069,.718,.065,stone);
  }
  // Stone jambs, tiled cap and two open leaves framing the passage.
  const j=7.5+s*2.056;
  b(j,1.96,38.026,.454,3.911,1.102,frame);
  b(j,.316,38.319,.661,.634,1.056,stone);
  b(j,2.129,36.941,.201,3.883,1.898,clay);
  for(const y of [1.049,2.361,3.536])b(j,y,36.941,.243,.112,1.912,brass);
  b(7.5+4.12*s,3.931,38.106,.683,7.959,.618,stone);
  b(7.5+8.514*s,3.931,38.106,.683,7.959,.618,stone);
  lattice(h,7.5+s*6.31,5.735,38.082,3.441,2.924);
  b(7.5+s*6.31,1.889,38.096,3.467,3.48,.211,stone);
  bracket(h,j,5.566,38.161,1);
  lantern(h,7.5+s*3.133,4.256,38.894,night);
  for(const y of [.316,3.944,7.835])b(7.5+s*6.18,y,38.121,7.766,.227,.546,slate);
 }
 b(-22.5,3.836,-1,16.751,7.746,66.5,0xc9b99c);
 b(-22.5,7.988,-1,17.471,.871,67.224,slate);
 for(let j=0;j<10;j++)for(let k=0;k<2;k++){
  b(-14.055,2.404+3.57*k,-29+j*6.123,.283,1.961,2.461,ink);
  b(-13.908,2.404+3.57*k,-29+j*6.123,.055,1.971,.092,ivory);
 }
 h.sign(-22.54,3.36,32.377,6.537,.974,'校 學 船 商',ivory,ink);
 for(const s of sides){
  const x=7.5+s*15.717;
  b(x,3.511,1,5.837,7.132,58,lime);
  b(x-s*1.07,7.13,1,9.64,.422,58.24,slate);
  for(let j=0;j<14;j++){
   const z=-24.26+j*3.88;
   h.cyl(x-s*5.345,3.366,z,.146,6.754,frame);
   for(const y of [2.228,5.417])b(x-s*2.945,y,z,.197,1.942,2.758,walnut);
   if(!(j%2))lantern(h,x-s*5.4,5.798,z,night);
  }
  b(x-4.061*s,3.671,1,2.876,.186,58,wood);
  for(let k=0;k<140;k++)b(x-5.375*s,4.202,-27+.4*k,.084,1.087,.096,red);
  b(x-5.38*s,4.69,1,.19,.176,57.152,frame);
 }
 // Main hall in the west. The opposite end of the courtyard has
 // a covered passage under the stage, open to the lane.
 b(7.5,3.867,-21.692,22.6,7.841,18.3,lime);
 b(7.5,.434,-12.75,22.372,.951,6.885,stone);
 for(let i=0;i<5;i++)b(7.5,.051+i*.168,-7.958-i*.338,6.584,.214,.36,stone);
 for(let i=-2;i<=2;i++){
  const x=7.5+i*4.223;
  h.cyl(x,3.954,-10.114,.266,6.245,frame);
  h.cyl(x,1.19,-10.114,.372,.589,stone);
  bracket(h,x,6.279,-10.122,1);
  for(let k=-1;k<=1;k++)lattice(h,x+k*1.267,3.279,-12.487,1.252,4.93);
 }
 b(7.5,7.037,-10.461,23.117,.82,1.051,red);
 b(7.5,6.437,-9.364,4.431,1.137,.31,brass);
 h.sign(7.5,6.437,-9.195,4.211,1.009,'安 民 泰 國',gold,cobalt);
 eaves(h,7.5,7.187,-20.49,13.41,11.867,5.348);
 for(const s of sides){
  b(7.5+s*5.84,1.656,28.184,7.381,3.415,16.12,stone);
  b(7.5+s*6.101,4.143,36.146,8.041,8.382,3.77,lime);
  h.cyl(7.5+s*8.617,5.632,18.953,.224,4.887,stone);
  h.cyl(7.5+s*3.72,5.632,18.953,.244,4.887,stone);
  for(const v of [8.617,3.72])bracket(h,7.5+s*v,7.245,18.953,-1);
  for(let j=0;j<3;j++)lantern(h,7.5+s*(2.941+j*2.457),7.063,18.518,night);
 }
 b(7.5,3.335,27.17,19.598,.53,18.174,walnut);
 b(7.5,5.462,26.219,19.157,4.193,.523,frame);
 for(let j=-5;j<=5;j++)lattice(h,7.5+j*1.53,5.451,25.782,1.478,3.803);
 b(7.5,8.258,18.936,19.357,.687,.697,red);
 b(7.5,5.931,36.642,6.026,5.07,3.236,lime);
 b(7.5,3.841,38.413,5.604,.346,.834,frame);
 b(7.5,5.837,38.46,6.537,.236,1.17,slate);
 b(7.5,6.093,38.304,6.071,.267,.822,stone);
 b(7.5,4.834,38.372,4.782,1.279,.213,frame);
 h.sign(7.5,4.817,38.524,4.459,1.111,'館 會 船 商',ink,lime);
 eaves(h,7.5,8.22,23.008,11.755,6.733,4.946);
 eaves(h,7.5,8.383,32.949,11.062,6.014,3.102);
 ceiling(h);
}
const wood=0x532617;
export function guild(h){
 const q=h.venue?.siteCenter;
 h.width=17.18;h.depth=37.9;
 h.access=(x,z,r)=>x> -2.36+r&&z> -7.67+r&&(z<17.6-r||Math.abs(x-7.5)<1.886-r);
 h.spawn={x:7.5,z:16.962,heading:pi};h.pitch=.14;
 if(q){h.outside=true;h.outlook={x:q.x,z:q.z,angle:q.angle,y:.085,omit:[q.name]};}
 courtyard(h,h.night);
 for(const s of sides){
  pot(h,7.5+s*6.071,.03,-6.42,.397);
  h.solid(7.5+s*6.071,-6.42,1.04,1.053);
  for(let j=-1;j<=1;j++){
   const x=7.5+s*5.139,z=4+.51*s+4.461*j;
   h.box(x,.718,z,2.318,.141,.751,walnut);
   h.solid(x,z,2.441,1.377);
   for(const k of sides){
    h.box(x+.871*k,.359,z,.128,.718,.522,walnut);
    h.box(x,.339,z+.627*k,1.718,.147,.354,walnut);
   }
   teapot(h,x,.79,z);
  }
 }
 h.actor(1,1.05,3.38,1.56,'audience');h.actor(5,13.42,5.663,pi,'audience');
 h.lamp(7.5,6,21.4,0xffdf92,h.night?35:17,14);
 if(h.night)h.lamp(7.5,5.401,-6.07,0xffcf8e,68,18);
 close(h,'stage','戏台',7.521,9.783,'看三开间戏台','戏台坐东朝西，与大殿相望。',[7.5,2.076,3.33],[7.5,6.925,21.173],62);
 close(h,'coffer','八角藻井',7.5,20.168,'仰看藻井','彩绘藻井据修复做法推绘，原样已失。',[7.5,4.628,21.783],[7.5,10.729,22.321],103);
 close(h,'main','大殿',7.5,-5.26,'看大殿与匾额','花格长窗、石阶、屋脊与翘角。',[7.5,1.573,1.932],[7.5,5.357,-10],69);
 close(h,'gallery','看楼',-.769,7.183,'看两侧廊楼','侧廊与商船小学的位置参考会馆平面图。',[.34,1.957,13.73],[-3.61,4.233,-5.842],79);
 stop(h,'tea','茶案',4.89,4.442,'领一张货签','在会馆取签，带到大达码头认货。',[2.46,1.04,3.49],{
  use:({book,receipt})=>{if(book.shipping==='claimed'){receipt('商 船 會 館　·　存 根','通州布　壹件','此签已在大达码头核销');return;}
   book.shipping='tag';receipt('商 船 會 館　·　遊 戲 擬 單','通州布　壹件','到十六铺大达码头栈房核对货签');}
 });
}
