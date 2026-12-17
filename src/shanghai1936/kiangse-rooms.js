// The stained-glass patterns, furniture and class exercise are reconstructions.
// Based on the surviving architectural details, not on a known 1936 service.
import * as T from 'three';
import {illustration} from './hall.js';
import {brass,walnut,black,ivory,clock,desk,bulb,sides,moving} from './fittings.js';
import {close} from './east-rooms.js';
const pi=Math.PI,tau=2*pi,red=0xa34f33,copper=0xb67040,brick=0x853a28,stone=0xc7ac83,
 dark=0x361f19,oak=0x834024,linen=0xe4d5af,green=0x214137,azure=0x235274;
function picture(h,pos,w,H,angle,W,D,paint,onFloor=false){
 if(typeof document==='undefined')return;
 const map=illustration(W,D,paint);
 const o=new T.Mesh(new T.PlaneGeometry(w,H),new T.MeshBasicMaterial({map,toneMapped:false,alphaTest:.48}));
 o.position.set(...pos);o.rotation.y=angle;if(onFloor)o.rotation.x=-pi/2;h.root.add(o);
}
function tesserae(h){
 picture(h,[0,.015,0],16.4,44,0,512,1408,(c,W,H)=>{
  c.fillStyle='#b39973';c.fillRect(0,0,W,H);
  for(let i=0;i<W;i+=16)for(let j=0;j<H;j+=16){
   c.fillStyle=(i+j)%32?'#dac8a4':'#cdb589';c.fillRect(i,j,15.5,15.5);
   c.fillStyle='#674436';c.save();c.translate(i+8,j+8);c.rotate(pi/4);c.fillRect(-2.6,-2.6,5.2,5.2);c.restore();
  }
  for(const s of sides)for(const d of [46,55,184,192]){
   c.fillStyle='#482c26';c.fillRect(W/2+s*d-2,0,4,H);
  }
 },true);
}
function stained(h,x,z,a,index){
 // Tall pointed lights, leaded diamonds, stars and coloured medallions.
 picture(h,[x,5.36,z],1.83,7.31,a,224,896,(c,W,H)=>{
  c.beginPath();c.moveTo(0,H);c.lineTo(0,161);c.quadraticCurveTo(3,70,112,0);
  c.quadraticCurveTo(221,70,224,161);c.lineTo(W,H);c.closePath();c.clip();
  c.fillStyle='#251d20';c.fillRect(0,0,W,H);
  const palette=h.night?['#704c2f','#734037','#294868','#476959','#62665d']:['#f7cc73','#e37556','#426da7','#74afaa','#d9e8e4'];
  for(let i=0;i<9;i++)for(let j=0;j<21;j++){
   c.save();c.translate(i*28,44*j+22*(i%2));c.scale(1,1.57);c.rotate(pi/4);
   c.fillStyle=palette[((i*j+index+2*i+j)%7+2)%5];c.fillRect(-18.13,-18.13,36.26,36.26);c.restore();
  }
  for(const y of [148,372,596,820]){
   c.strokeStyle='#291c21';c.lineWidth=5;
   c.beginPath();c.arc(112,y,65,0,tau);c.fillStyle=palette[2];c.fill();c.stroke();
   for(let i=0;i<8;i++){
    c.save();c.translate(112,y);c.rotate(i*pi/4);
    c.fillStyle=palette[(index+i%2)%3];c.beginPath();c.ellipse(0,30,11,24,0,0,tau);c.fill();c.stroke();c.restore();
   }
   c.beginPath();c.arc(112,y,12,0,tau);c.fillStyle=palette[4];c.fill();
  }
  for(let y=0;y<H;y+=112)c.fillRect(0,y,W,3);
 });
}
function sanctuary(h){
 const b=h.box;
 const p=(i,t)=>[5.62*Math.cos(pi*i/7)*Math.cos(t),9.58+4.923*Math.sin(t),-15.94-5.61*Math.sin(pi*i/7)*Math.cos(t)];
 for(let i=0;i<7;i++){
  const l=p(i,0),r=p(i+1,0);
  const x=(l[0]+r[0])*.5,z=(l[2]+r[2])*.5,angle=pi*(i+.5)/7-pi/2;
  b(x,4.8,z,2.541,9.63,.33,red,'paint',angle);
  b(x+.17*Math.sin(angle),5.29,z+.17*Math.cos(angle),2.066,7.85,.19,brick,'paint',angle);
  stained(h,x+.28*Math.sin(angle),z+.28*Math.cos(angle),angle,i);
  b(x,1.243,z,2.54,.174,.69,stone,'marble',angle);
  h.cyl(l[0],4.8,l[2],.169,9.63,stone,'marble',9);
  for(let j=0;j<8;j++){
   const a=pi*j/16,d=a+pi/16;
   h.quad(p(i,a),p(i+1,a),p(i+1,d),p(i,d),j%2?azure:0x215071);
   h.rod(p(i,a),p(i,d),.101,brass,'metal',6);
   if(i===6)h.rod(p(i+1,a),p(i+1,d),.101,brass,'metal',6);
   if(j<7){
    const [A,B,C]=p(i+.45,a+.084);
    h.ball(A*.94,9.5+(B-9.58)*.94,-15.94+(C+15.94)*.94,.059,.063,.06,0xffdc88,'glow',6);
   }
  }
 }
 h.solid(0,-18.55,16.42,6.09);
 for(let i=0;i<3;i++)b(0,.071+i*.145,-18.24-i*.31,9.1-.42*i,.151,5.31,stone,'marble');
 b(0,.937,-17.94,4.53,1.07,1.3,walnut,'wood');
 b(0,1.442,-17.94,4.79,.158,1.46,ivory,'marble');
 b(0,.969,-17.28,3.86,.842,.033,0x853927,'velvet');
 b(0,2.451,-18.096,.102,2.03,.101,brass,'metal');
 b(0,2.82,-18.096,1.05,.104,.102,brass,'metal');
 for(const s of sides)for(let i=0;i<3;i++){
  const x=s*(1+i*.48);
  h.cyl(x,1.764,-18,.059,.529,brass,'metal',8);h.cyl(x,2.103,-18,.043,.36,linen);
  h.ball(x,2.33,-18,.049,.118,.049,0xffc261,'glow',8);
 }
 h.lamp(0,5.863,-16.43,0xffdda0,48,16);
}
function arcades(h){
 const b=h.box;
 for(let j=0;j<10;j++){
  const z=-16+j*4.11;
  for(const s of sides){
   const x=s*4.989;
   h.cyl(x,2.91,z,.248,5.87,stone,'marble',12,.209);
   for(const y of [.326,5.596])h.cyl(x,y,z,.38,.407,ivory,'marble',12);
   b(x,5.856,z,.853,.222,.858,stone,'marble');
   h.solid(x,z,.642,.642);
   if(j===9)continue;
   for(let i=0;i<16;i++){
    const pt=(k,r)=>[x,5.93+r*1.38*Math.sin(pi*k/16),z+2.055-r*Math.cos(pi*k/16)];
    h.rod(pt(i,2.049),pt(i+1,2.049),.213,i%2?brick:stone,'paint',7);
    const p=pt(i,2.13),q=pt(i+1,2.13);
    h.quad(p,q,[x,9.014,q[2]],[x,9.014,p[2]],red);
   }
   b(x,11.69,z+2.055,.39,5.422,4.119,red);
   for(const y of [9.12,13.973])b(x,y,z+2.05,.65,.23,4.114,stone);
   for(const u of [-.945,.945]){
    const v=z+2.055+u;
    b(x-.24*s,11.51,v,.092,3.21,1.417,brick);
    b(x-.31*s,11.476,v,.076,2.89,1.091,h.night?0x29394c:0xffe8bb,h.night?'paint':'glow');
    b(x-.387*s,11.48,v,.04,3.01,.04,dark);
    for(let k=-1;k<=1;k++)b(x-.363*s,11.46+k*.747,v,.069,.059,1.127,dark);
   }
  }
 }
 for(let i=0;i<=9;i++){
  const z=-16+i*4.11;
  for(const s of sides){
   const r=(x,y,X,Y,w)=>h.rod([x*s,y,z],[X*s,Y,z],w,walnut,'wood',7);
   r(5,13.811,0,18.279,.236);r(4.701,12.637,2.089,16.162,.17);
   r(4.9,14.26,1.78,14.26,.19);r(2.059,14.26,2.059,16.381,.135);
   b(4.637*s,10.2,z,.231,8.68,.379,walnut,'wood');
  }
  b(0,16.049,z,5.007,.26,.255,walnut,'wood');
  if(i%2===1&&i<9){
   bulb(h,0,6.89,z,9.12,1.35);
   for(let j=0;j<12;j++){
    const t=tau*j/12,x=1.013*Math.cos(t),v=z+1.013*Math.sin(t);
    h.rod([0,6.915,z],[x,7.21,v],.034,brass,'metal',6);
    h.ball(x,7.289,v,.118,.176,.123,0xffda87,'glow',8);
   }
  }
 }
}
function choir(h){
 const b=h.box;
 // Two banks of pipes flank a recessed central rank on the north side.
 b(7.352,4.382,-10.792,1.4,8.77,7.963,walnut,'wood');
 b(6.62,4.758,-10.792,.16,6.692,7.537,dark);
 h.solid(7.142,-10.792,2.154,7.963);
 for(let j=-16;j<=16;j++){
  const z=-10.792+.217*j,k=Math.abs(j);
  const H=3.091+.32*Math.abs(k-6)+.624*Math.max(0,1-k/7);
  h.cyl(6.385,1.911+H/2,z,.101,H,k%4?0xc6b593:brass,'metal',10);
  h.cyl(6.385,1.612,z,.028,.608,brass,'metal',8,.104);
  b(6.286,2.133,z,.024,.118,.125,black);
  if(k<5)b(6.109,1.209,z,.405,.089,.164,ivory);
 }
 for(let k of [-17,-8,8,17]){
  const z=-10.792+.217*k;
  b(6.19,4.379,z,.384,8.702,.227,oak,'wood');
  b(6.189,8.834,z,.544,.381,.426,brass,'metal');
 }
 for(const y of [1.53,8.47])b(6.231,y,-10.792,.39,.287,7.791,oak,'wood');
 for(let i=-1;i<=1;i++)for(const s of sides){
  b(4.052*s,1.021,-11.4+i*1.48,.178,2.07,1.41,oak,'wood');
  b(3.729*s,.52,-11.4+i*1.48,.629,.201,1.384,walnut,'wood');
  h.solid(3.81*s,-11.4+i*1.48,.887,1.41);
 }
 h.lamp(4.021,4.621,-9.187,0xffd58d,18,9);
 // Raised pulpit and steps across the aisle from the eagle lectern.
 h.cyl(-2.89,1.384,-6.11,1.098,2.72,walnut,'wood',8);
 for(const y of [.916,1.56,2.727])h.cyl(-2.89,y,-6.11,1.179,.097,oak,'wood',8);
 for(let j=0;j<8;j++){
  const a=tau*j/8;
  h.cyl(-2.89+1.074*Math.sin(a),2.111,-6.11+1.074*Math.cos(a),.06,1.167,copper,'wood',8);
  b(-2.831,.097*(j+1),-3.29-j*.263,1.27,.194*(j+1),.267,oak,'wood');
 }
 h.solid(-2.89,-5.06,2.34,4.07);
 h.cyl(2.6,.57,-5.19,.128,1.138,brass,'metal');
 h.cyl(2.6,.139,-5.19,.51,.248,brass,'metal',12,.208);
 h.ball(2.6,1.29,-5.19,.174,.32,.193,brass,'metal');
 h.ball(2.6,1.58,-5.08,.11,.118,.185,brass,'metal');
 h.rod([2.6,1.57,-4.931],[2.6,1.515,-4.782],.063,0xeabd64,'metal',8,.017);
 for(const k of sides){
  h.ball(2.6+k*.095,1.621,-5.031,.018,.018,.018,black);
  for(let j=0;j<6;j++)b(2.6+.233*k,1.589,-5.493+j*.06,.313,.003,.008,dark,'paint',-.154*k);
 }
 for(const s of sides){
  for(let j=0;j<8;j++)h.rod([2.61,1.356,-5.161],[2.61+s*(.657-j*.032),1.49-j*.055,-5.303],.047,brass,'metal',6);
  b(2.6+.237*s,1.546,-5.32,.447,.083,.496,linen,'paint',-s*.155);
 }
 h.solid(2.6,-5.19,1.129,.67);
}
export function trinity(h){
 h.width=8.013;h.depth=21.41;h.entry=17.896;h.pitch=.169;
 const b=h.box;
 b(0,-.154,0,16.72,.31,44,stone);tesserae(h);
 for(const s of sides){
  b(s*8.21,5.103,0,.32,10.23,44,red);
  b(s*8.043,.781,0,.177,1.572,44,walnut,'wood');
  b(s*7.971,1.579,0,.21,.139,44,stone);
  h.quad([s*8.33,10.16,-22],[s*8.33,10.16,22],[s*4.934,12,22],[s*4.934,12,-22],dark);
  h.quad([s*5.26,14.04,-22],[s*5.26,14.04,22],[0,18.42,22],[0,18.42,-22],dark);
  for(let j=-4;j<=4;j++){
   const z=j*4.1+2.191;
   if(s===1&&z< -6)continue;
   b(s*8.015,5.27,z,.134,7.826,2.155,brick);
   stained(h,7.911*s,z,-s*pi/2,j+4);
  }
  for(let j=0;j<15;j++){
   const x=2.866*s,z=-1.71+j*1.199;
   h.solid(x,z,3.451,.634);
   b(x,.462,z,3.439,.122,.495,oak,'wood');
   b(x,.759,z+.262,3.48,.671,.097,walnut,'wood');
   b(x,1.121,z+.255,3.511,.083,.132,copper,'wood');
   b(x,.806,z+.319,3.103,.46,.029,0x995b37,'wood');
   b(x-s*1.447,.91,z+.346,.233,.095,.037,brass,'metal');
   for(const k of sides)b(x+k*1.638,.553,z,.162,1.054,.608,walnut,'wood');
  }
 }
 b(0,9.21,21.653,16.72,18.45,.25,brick);
 b(0,9.21,-21.962,16.72,18.45,.25,brick);
 for(let j=-3;j<=3;j++)b(j*1.613,9.6,21.481,1.091,4.586,.149,h.night?azure:0xffedc4,h.night?'paint':'glow');
 for(const k of sides)b(.916*k,2.12,21.424,1.784,4.24,.213,walnut,'wood');
 // Font beside the north entrance. Interior local +X is geographic north.
 h.cyl(5.93,.619,17.691,.257,1.194,stone,'marble',8);
 for(const y of [.081,.95])h.cyl(5.93,y,17.691,.398,.162,ivory,'marble',8);
 for(let j=0;j<8;j++){
  const a=j*pi/4+pi/8;
  b(5.93+.386*Math.sin(a),1.191,17.691+.386*Math.cos(a),.156,.111,.018,brass,'metal',a);
 }
 h.cyl(5.93,1.44,17.691,.637,.092,stone,'marble',8);
 h.cyl(5.93,1.237,17.691,.351,.421,ivory,'marble',8,.685);
 h.cyl(5.93,1.492,17.691,.555,.025,0x65888f,'metal',8);
 for(let j=0;j<8;j++){
  const pt=i=>[5.93+.611*Math.sin(pi*i/4),1.526,17.691+.611*Math.cos(pi*i/4)];
  h.rod(pt(j),pt(j+1),.083,ivory,'marble',8);
 }
 h.solid(5.93,17.691,1.33,1.33);
 arcades(h);sanctuary(h);choir(h);
 h.actor(5,-6.53,2.23,pi*.5,'idle');
 close(h,'font','洗礼池',4.937,17.921,'看东门旁的洗礼池','八角石盆设在东北入口旁。',[4.15,2.188,18.992],[5.93,1.16,17.69],42);
 close(h,'eagle','读经台',1.71,-4.115,'看鹰形读经台','木讲台与黄铜读经台分立在中间过道两边。',[1.491,1.897,-3.72],[2.604,1.286,-5.2],47);
 close(h,'organ','听琴',5.753,-8.534,'听管风琴','1914 年教堂装设电动鼓风管风琴。这里演奏的是游戏原创短曲。',[2.427,3.794,-8.941],[6.35,4.336,-10.83],87);
 close(h,'apse','穹顶',0,-13.526,'看蓝金穹顶和彩窗','西端半圆龛的蓝底饰金星，玻璃图案按史料推绘。',[.04,2.2,-8.873],[0,6.754,-17.868],81);
}

function lesson(h){
 const chart=h.venue?.lesson;
 if(!chart)return;
 picture(h,[3.274,2.153,-5.231],2.42,1.929,0,1120,890,(c,W,H)=>{
  c.fillStyle='#f3e7c7';c.fillRect(0,0,W,H);
  c.save();c.beginPath();c.rect(17,78,W-34,H-96);c.clip();
  c.translate(852,521);c.scale(.146,.146);
  const stroke=(p,start,line,w,fill=false)=>{
   c.beginPath();for(let j=start;j<p.length;j+=2)c.lineTo(p[j],p[j+1]);
   if(fill){c.closePath();c.fillStyle=line;c.fill();}
   else{c.strokeStyle=line;c.lineWidth=w;c.stroke();}
  };
  for(const p of chart.water)stroke(p,0,'#77a6ab',1,true);
  for(const p of chart.roads)stroke(p,3,p[1]>=12?'#95533b':'#997556',p[1]>=12?15:6);
  for(const p of chart.rail)stroke(p,0,'#36322b',13);
  c.restore();
  c.fillStyle='#352a21';c.font='600 35px Georgia';c.textAlign='center';
  c.fillText('SHANGHAI     ·     1936',W/2,52);
  c.strokeStyle='#61472c';c.lineWidth=3;c.strokeRect(16,77,W-32,H-95);
  c.font='italic 24px Georgia';
  for(const [x,z,t]of [[-1400,-1400,'Cathedral School'],[-2370,-988,'Race Course'],[-3420,-2510,'Soochow Creek'],[370,-970,'Pootung'],[-554,589,'Whangpoo']]){
   const X=852+.146*x,Y=521+.146*z;
   c.lineWidth=6;c.strokeStyle='#fff4d9';c.strokeText(t,X,Y-15);c.fillText(t,X,Y-15);
   c.beginPath();c.arc(X,Y,6,0,tau);c.fillStyle='#a8321f';c.fill();c.fillStyle='#352a21';
  }
 });
}
export function cathedralSchool(h){
 h.width=5.31;h.depth=5.224;h.entry=4.211;h.pitch=.044;
 const b=h.box;
 for(let i=-13;i<=13;i++)b(i*.407,-.064,0,.404,.126,11.09,i%3?0xb58153:0x996944,'wood');
 b(0,4.538,0,11.3,.266,11.28,linen);
 for(const s of sides){
  b(5.552*s,2.18,0,.25,4.528,11.2,linen);
  b(0,2.18,s*5.535,11.3,4.53,.24,ivory);
  for(const [y,d,H]of [[.583,.13,1.175],[1.177,.211,.103],[.094,.205,.154],[4.223,.232,.277]]){
   b(5.426*s,y,0,d,H,11.02,y>4?stone:walnut,'wood');
   b(0,y,5.422*s,11.02,H,d,y>4?stone:walnut,'wood');
  }
  for(const z of [-3.429,0,3.429]){
   b(s*5.389,2.676,z,.111,2.649,2.721,dark);
   b(s*5.286,2.669,z,.11,2.437,2.553,h.night?azure:0xd2ecff,h.night?'paint':'glow');
   for(let j=-2;j<=2;j++)b(s*5.189,2.664,z+j*.498,.081,2.51,.057,dark);
   for(const y of [2.113,2.792,3.447])b(s*5.187,y,z,.082,.055,2.602,dark);
   b(s*5.226,1.372,z,.47,.079,2.802,oak,'wood');
   bulb(h,s*1.891,3.69,z,.74,.764);
  }
 }
 h.lamp(0,3.49,-1.2,h.night?0xffd593:0xffeac2,h.night?33:21,11);
 b(0,1.471,5.307,1.72,2.99,.18,walnut,'wood');
 b(-1.281,2.414,-5.346,5.821,2.07,.136,walnut,'wood');
 b(-1.281,2.439,-5.261,5.66,1.89,.07,green);
 b(-1.281,1.359,-5.252,5.887,.1,.282,oak,'wood');
 for(const [y,H,W,t]of [[3.023,.338,4.19,'G E O G R A P H Y'],[2.491,.32,4.382,'The Whangpoo River'],[1.967,.246,4.19,'Kiangse Road   ·   Kiukiang Road']])
  h.sign(-1.281,y,-5.213,W,H,t,linen,null);
 clock(h,-1.28,3.938,-5.206,.394);
 b(3.274,2.153,-5.293,2.431,1.937,.106,linen);lesson(h);
 for(const y of [1.16,3.161])h.rod([1.963,y,-5.204],[4.606,y,-5.204],.045,walnut,'wood');
 desk(h,-1.67,-3.735,3.187,1.028,.927);
 for(let j=0;j<4;j++){
  b(-2.578,.995+j*.082,-3.712,.49,.076,.374,j%2?green:brick,'paint',j*.069);
  b(-2.57,.995+j*.082,-3.698,.477,.054,.377,linen,'paint',j*.069);
 }
 for(let j=0;j<5;j++)for(const s of sides){
  const x=s*2.05,z=-1.59+j*1.171;
  desk(h,x,z,2.642,.584,.741,oak);
  b(x,.423,z+.496,2.471,.092,.354,walnut,'wood');
  h.solid(x,z+.495,2.47,.36);
  for(const k of sides){
   b(x+1.108*k,.199,z+.493,.115,.41,.275,dark,'wood');
   b(x+k*.662,.747,z,.419,.019,.295,linen,'paint',s*.089);
   for(let i=0;i<6;i++)b(x+k*.662,.758,z-.083+i*.027,.282,.004,.004,stone);
   h.cyl(x+k*.949,.795,z-.129,.053,.124,black,'paint',8);
   h.cyl(x+k*.949,.873,z-.129,.029,.038,0x313436,'metal',8);
   b(x+k*.949,.798,z-.074,.053,.046,.01,linen);
   h.rod([x+k*.714,.767,z-.086],[x+k*.784,.767,z-.161],.011,brass,'metal',6,.001);
   h.rod([x+k*.52,.767,z+.13],[x+k*.714,.767,z-.086],.011,walnut,'wood',6);
  }
 }
 // Ring the handbell from the teacher's desk.
 let last=-10;
 moving(h,-.673,.942,-3.691,k=>{
  k.cyl(0,.125,0,.151,.226,brass,'metal',18,.054);k.cyl(0,.337,0,.038,.197,walnut,'wood',10);
  k.ball(0,.441,0,.054,.051,.054,black);
 },(o,t)=>{const u=t-last;o.rotation.z=.49*Math.sin(31*u)*Math.exp(-2.9*u);o.position.y=.942+.185*Math.max(0,1-u);});
 h.actor(5,-3.671,-4.331,.347,'clerk');
 close(h,'ink','课桌',.326,2.848,'看墨水瓶和练习簿','桌上备有蘸水笔和墨水瓶。课堂物件为场景推演。',[.992,1.279,3.496],[1.427,.763,3.056],41);
 close(h,'board','黑板',-.053,-2.518,'读地理课板书','读一读两条街的旧英文拼法，江西路与九江路。',[-.749,2.273,-1.023],[-1.281,2.526,-5.17],47);
 close(h,'lesson','挂图',3.298,-3.827,'在图上找学校','取自游戏中的 1936 年上海地图。沿苏州河向东，到河口后向南找学校。',[3.274,2.153,-2.981],[3.274,2.153,-5.22],52,{boardHalfWidth:1.28});
 close(h,'handbell','摇铃',-.517,-2.466,'摇响手铃','拿起教员桌上的手铃，听铃声渐渐消散。',[-.196,1.484,-2.87],[-.673,1.191,-3.67],38,{
  use({audio,inspect,t}){last=t;audio.schoolBell();inspect();}
 });
}
