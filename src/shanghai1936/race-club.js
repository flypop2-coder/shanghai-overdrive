// The Builder, January 1934, pp. 36-37. North rotunda, side flights,
// coffered rooms, two ticket halls and the fireplace in the club room.
// Historical Photographs of China Bi01-002, JC-s063 for the outlook.
import {desks,clubSteps,loungeTables,frontStep,stairFlight,tread,rise} from './race-plan.js';
import {frame} from './market.js';
import {pi,pair,panes,plate,light,iron,wood,stone,wall,green,slate,brass} from './rail-buildings.js';
import {pot,teapot,bulb} from './fittings.js';

const brick=0x875447,red=0x71322a,bark=0x522d22,cream=0xffdea3,ink=0x222927,
 limestone=0xc9b395,warm=0xa48c6f,pearl=0xe2d5b9,rail=0x473a30,smoke=0x383632;
const turn=(h,x,z,a)=>frame(h,{x,z,angle:a,a:Math.cos(a),b:-Math.sin(a)});
function face(h,x,y,z,r,night){
 for(const [m,d,c] of [[1.19,0,warm],[1.096,.086,rail],[1,.15,brass],[.94,.218,pearl]])
  h.rod([x,y,z+d],[x,y,z+d+.1],m*r,c,night&&m===.94?'glow':'paint',40);
 const tip=(a,t,offset=.348)=>[x+r*t*Math.sin(a),y+r*t*Math.cos(a),z+offset];
 for(let i=0;i<60;i++)h.rod(tip(i*pi/30,.877),tip(i*pi/30,i%5?.829:.704),r*(i%5?.008:.027),ink,'paint',6);
 const m=night?38:12,hour=night?7:3;
 for(const [angle,length,w]of [[(hour+m/60)*pi/6,.56,.039],[m*pi/30,.78,.023]]){
  h.rod(tip(angle,-.132,.391),tip(angle,length,.398),w*r,ink,'paint',8,w*r*.46);
 }
 h.ball(x,y,z+.399,.077*r,.077*r,.074*r,brass);
}
function tuscan(h,x,y,z,H,r){
 h.cyl(x,y+.39,z,r*1.46,.76,warm);
 h.cyl(x,y+H/2,z,r,H-1.14,limestone,'paint',16,.85*r);
 for(const [a,t,k]of [[.69,.21,1.24],[.91,.093,1.11],[H-.77,.127,1],[H-.56,.22,1.26]])
  h.cyl(x,y+a,z,k*r,t,pearl);
 h.box(x,y+H-.204,z,2.83*r,.428,2.83*r,stone);
}
function tower(h,night){
 const x=48.28,z=-6;
 h.box(x,30,z,9.18,25.8,9.18,brick);
 for(const [y,s,k]of [[20.2,11,.8],[22,10,.45],[35.52,9.91,.36],[39.1,10.52,.66],[40.12,10.91,.51],[45.46,10.39,.56]]){
  h.box(x,y,z,s,k,s,warm);h.box(x,y+k*.55,z,s+.26,k*.19,s+.26,light);
 }
 h.box(x,42.74,z,6.63,5.3,6.63,smoke);
 for(let j=0;j<4;j++){
  const a=turn(h,x,z,pi*j/2);
  a.box(0,27.16,4.61,2.621,12.84,.22,slate);
  for(let i=0;i<5;i++)a.box(0,22.22+i*2.46,4.81,2.78,.36,.471,brick);
  for(const k of pair){
   a.box(k*3.78,29.55,4.69,.873,16.9,.542,limestone);
   a.box(k*1.38,27.29,4.75,.19,12.88,.31,warm);
   a.box(k*3.74,38.08,4.93,1.49,.39,.93,pearl);
   for(let i=0;i<7;i++)a.box(k*3.795,23+1.87*i,5,.99,.087,.073,stone);
   // Volutes rise from the corners to the shoulders of the dial.
   let prev;
   for(let i=0;i<26;i++){
    const r=.178+.027*i,t=.351*i;
    const point=[k*(3.25+r*Math.cos(t)),36.72+r*Math.sin(t),5.097];
    if(prev)a.rod(prev,point,.118,warm);
    prev=point;
   }
  }
  face(a,0,36.58,4.76,2.161,night);
  for(const t of [-3.87,-1.29,1.29,3.87])tuscan(a,t,40.36,4.17,4.98,.448);
  a.quad([-5.74,45.72,5.74],[5.74,45.72,5.74],[.48,48.82,.48],[-.48,48.82,.48],0x44413b);
 }
 h.cyl(x,50.46,z,.11,6.08,iron);
 h.ball(x,53.21,z,.207,.287,.207,brass);
 h.rod([x-1.18,51.34,z],[x+1.18,51.34,z],.041,brass);
 h.ball(x,51.976,z,.626,.259,.144,brass,'glow');
 for(const s of pair)h.rod([x+.35*s,51.93,z],[x+.87*s,51.52,z],.071,brass,'glow');
 h.rod([x+.37,52.05,z],[x+.68,52.42,z],.132,brass,'glow');
 h.ball(x+.79,52.41,z,.219,.113,.076,brass,'glow');
}
function shell(h,night){
 // North entrance. Upper storeys recede behind the projecting tower.
 h.box(-.86,16.711,-6,109.72,8.58,30,brick);
 h.box(-.86,6.28,-20.866,109.72,12.65,.38,limestone);
 h.box(-.86,3.114,8.91,109.721,6.18,.31,limestone);
 h.box(-55.54,6.2,-6,.46,12.49,30,limestone);
 const n=turn(h,54,-6,pi/2);
 for(const k of pair){
  n.box(8.6*k,7.51,0,12.74,15.11,.442,limestone);
  n.box(5.32*k,9.67,.61,.983,19.36,1.18,stone);
  n.box(k*2.6,2.32,.31,.517,4.79,.826,stone);
  n.box(k*2.33,2.27,-.98,.173,4.41,2.36,wood,'wood');
  for(let j=0;j<4;j++)panes(n,10.42*k,3.05+j*4.81,.292,4.69,2.91,night);
  for(let j=0;j<8;j++)n.box(k*8.89,.62*j+.42,.25,11.91,.045,.161,warm);
  for(const u of [3.56,13.73])n.box(k*u,9.51,1.17,.72,19,1.07,warm);
  for(const y of [7.89,9.15])n.box(k*3.43,y,.694,1.36,.107,.56,light);
  n.ball(3.45*k,4.674,1.263,.243,.435,.243,cream,night?'glow':'paint');
 }
 n.box(0,10.014,.057,5.24,10.831,.45,stone);
 n.box(0,5.01,1.28,10.9,.44,2.56,limestone);
 n.box(0,5.37,1.31,11.3,.158,2.79,pearl);
 n.box(0,9.7,.41,8.71,.313,1.47,limestone);
 n.sign(0,5.966,.66,9.1,.794,'SHANGHAI RACE CLUB',rail,limestone);
 for(let j=-1;j<=1;j++)panes(n,j*2.49,8,.44,2.075,2.81,night);
 for(const s of pair)n.rod([0,11.41,.97],[s*4.84,9.74,.97],.187,light);
 for(const y of [12.37,17.25,20.49,21.03]){
  h.box(-.86,y,-6,110.85,y===21.03?.28:.461,31.17,y===17.25?warm:stone);
 }
 for(const z of [8.76,-20.76])h.box(-.86,6.09,z,110.85,.461,1.74,stone);
 for(const k of pair){
  const by=k===1?9.39:-21.39;
  for(let j=-10;j<=10;j++){
   const x=j*4.93;
   for(const i of [0,1,2,3]){
    if(i===1&&k>0)continue;
    const y=[3.1,9.33,14.73,18.55][i];
    panes(h,x,y,by,i<2?3.61:2.846,i<2?3.47:2.71,night&&(i<2||j%4!==0),k<0?pi:0);
   }
   h.box(x+2.43,16.3,by,.21,8.384,.24,warm);
  }
  for(const s of [-45,-23,23,45]){
   h.box(s,16.542,by+k*.51,7.96,9.6,1.22,brick);
   for(const j of [-1,0,1])for(const y of [14.71,18.56])panes(h,s+j*2.27,y,by+k*1.176,1.82,2.62,night,k<0?pi:0);
   for(const y of [12.68,20.59,21.45])h.box(s,y,by+.7*k,8.63,.294,1.962,pearl);
  }
 }
 for(let i=-4;i<4;i++)tuscan(h,(i+.5)*9.4,0,-23.32,12.32,.662);
 h.box(0,12.43,-22,70.93,.673,6.163,limestone);
 for(let i=-5;i<=5;i++){
  tuscan(h,i*8,6.46,7.95,5.75,.267);
  for(const y of [13.2,17.97]){
   h.box(i*8,y,11.77,8,.093,.146,iron);
   for(let j=0;j<16;j++)h.box(i*8-3.75+j*.5,y-.433,11.77,.042,.872,.042,iron);
  }
 }
 for(const y of [12.28,17.054])h.box(0,y,10.84,90,.272,3.67,light);
 tower(h,night);
}

function steps(h){
 h.box(-.86,-.064,-6,109.72,.248,30,0xe1d1b6,'marble');
 h.box(-17.36,6.306,-6,76.72,.31,30,0x926542,'wood');
 for(const t of clubSteps){
  for(let j=0;j<stairFlight;j++){
   const x=35-(j+.5)*tread,y=.06+j*rise;
   h.box(x,y-.091,t,tread+.006,.182,3.621,pearl,'marble');
   h.box(x+.155,y+.008,t,.047,.017,3.614,brass);
  }
  for(const s of pair){
   const z=t+1.8*s;
   h.rod([35,1.026,z],[21,7.426,z],.071,wood,'wood');
   h.rod([35,-.01,z],[21,6.39,z],.109,limestone);
   for(let j=0;j<=40;j++){
    const x=35-j*tread,y=.06+j*rise;
    h.cyl(x,y+.461,z,j%5?.022:.072,1.02,iron);
    if(j%5===0)h.ball(x,y+1.018,z,.106,.117,.106,brass);
   }
  }
 }
 for(const [z,d]of [[-17.64,6.72],[-6,9.15],[5.67,6.66]])h.box(28,6.306,z,14,.31,d,0xb98051,'wood');
 for(const s of pair){
  h.box(34.96,7.353,s*8-6,.082,1.76,14,wood,'wood');
  for(const x of [35.7,48.3])tuscan(h,x,.06,-6+s*9.28,12.15,.525);
 }
 h.cyl(42,12.028,-6,9.847,.828,stone,'paint',48);
 for(const [r,y,c]of [[9.03,11.56,bark],[8.72,11.491,brass],[8.53,11.39,red],[8.17,11.302,pearl],
  [7.49,11.197,green],[7.29,11.07,limestone],[2.4,10.98,brass]])h.cyl(42,y,-6,r,.162,c,'paint',56);
 h.cyl(42,.074,-6,7.823,.024,rail,'paint',56);
 h.cyl(42,.096,-6,7.56,.024,0xe2cfad,'marble',56);
 for(let i=0;i<32;i++){
  const a=i*pi/16,x=42+7.81*Math.sin(a),z=-6+7.81*Math.cos(a);
  h.ball(x,11.11,z,.164,.162,.164,brass);
 }
 h.cyl(42,9.595,-6,.04,3.17,brass);
 for(let j=0;j<10;j++){
  const t=j*pi*.2,x=42+1.47*Math.sin(t),z=-6+1.47*Math.cos(t);
  h.rod([42,8.73,-6],[x,8,z],.042,brass);
  h.cyl(x,8.153,z,.044,.41,brass);
  h.ball(x,8.37,z,.19,.284,.19,cream,'glow');
 }
 for(const x of [38,48])for(const z of [-16,4])pot(h,x,.06,z,.714);
}
function hallFloor(h,night){
 steps(h);
 for(let j=0;j<10;j++){
  const x=18-8*j;
  h.box(x,5.866,-6,.32,.492,29.73,pearl);
  for(let i=-2;i<=2;i++){
   const z=i*5.34-6;
   if(j<9)h.box(x-4,5.88,z,8,.48,.355,pearl);
   if(!(j%2)&&!(i%2))bulb(h,x-2,4.571,z,1.23,1.29);
  }
  if(j===9)continue;
  h.box(x-2,.067,-6,.061,.013,29.15,rail);
  for(const s of pair){
   const z=-6+10.17*s;
   h.box(x-2,3.058,z,.679,6.1,.683,limestone,'marble');
   h.box(x-2,.662,z,.791,1.24,.793,bark,'wood');
   for(let i=0;i<6;i++){
    const t=i*pi/12,T=t+pi/12;
    const f=a=>[x-2,3.435+2.36*Math.sin(a),z-2.48*(1-Math.cos(a))*s];
    h.rod(f(t),f(T),.145,light);
   }
  }
 }
 for(const z of [-11.2,-.8])h.box(-17,.072,z,75,.032,.09,rail);
 for(const s of pair){
  const z=-6+7.41*s;
  h.box(-17,.646,z,66.22,1.21,1.34,wood,'wood');
  h.box(-17,1.234,z,66.48,.117,1.53,green);
  h.box(-17,3.111,z,66.5,.114,.21,brass);
  for(let i=-7;i<=7;i++){
   const x=-17+i*4.36;
   h.box(x,1.803,z,.091,2.56,.091,brass);
   h.box(x+1.131,1.33,z,.62,.095,.471,pearl);
   h.box(x+.3,3.59,z,3.6,.807,.17,green);
   if(i%2===0)h.sign(x+.3,3.59,z-s*.099,3.26,.615,s===1?'TICKETS':'PAY OUT',cream,null,s>0?pi:0);
   h.box(x+.652,1.376,z-s*.22,.163,.034,.171,iron);
  }
 }
 for(const [x,z] of desks){
  h.box(x,.64,z,3.17,.13,1.646,wood,'wood');
  for(const s of pair){
   h.box(x+s*1.3,.387,z,.153,.653,1.5,bark);
   h.box(x,.759,z+s*.435,1.61,.117,.531,pearl);
   h.box(x,.823,z+s*.53,1.26,.024,.064,iron);
  }
 }
 const end=turn(h,-52.25,-6,pi/2);
 end.box(0,3.124,0,27.9,6.211,1.03,red);
 face(end,0,4.806,.621,.945,night);
 for(const s of pair){
  plate(end,7*s,3.513,.547,6.5,.841,s<0?'領票處':'售票處',0,cream,green);
  pot(h,-49,.081,-6+s*4,.51);
 }
 for(const x of [10,-24])face(turn(h,x,-6,pi/2),0,4.7,0,.78,night);
 for(const x of [10,-24])h.box(x,5.76,-6,.064,1.22,.064,brass);
 plate(turn(h,35.126,-6,pi/2),0,5.44,0,8.12,.94,'上海跑馬總會',0,cream,green);
}
function cafe(h,night){
 h.box(0,6.47,-6,26.94,.022,10.51,0x83372c,'velvet');
 for(const s of pair){
  h.box(0,6.487,-6+4.83*s,26.174,.014,.19,brass);
  h.box(s*13,6.487,-6,.162,.013,9.691,brass);
 }
 const f=turn(h,-14.27,-6,pi/2);
 f.box(0,9.31,0,4.86,5.69,1.57,red);
 for(let j=0;j<25;j++)f.box(0,6.61+j*.217,.793,4.91,.015,.045,warm);
 f.box(0,7.566,.872,2.66,2.08,.173,ink);
 f.box(0,8.838,.44,5.47,.194,1.64,bark,'wood');
 f.box(0,6.569,.925,3.48,.192,.934,smoke);
 f.box(0,8.583,.937,3.23,.165,.219,rail);
 for(const s of pair){
  f.box(s*1.404,7.582,.934,.165,1.904,.227,rail);
  f.box(s*1.46,7.601,1.062,.048,1.883,.081,brass);
  for(const y of [6.99,7.849]){
   for(let j=0;j<6;j++)f.box(s*(1.595+.15*j),y,.794,.027,1.16,.029,red);
  }
  f.cyl(s*1.61,9.084,.756,.191,.368,brass,'metal',12,.43);
  f.ball(s*1.61,9.338,.756,.161,.158,.16,brass);
 }
 for(const y of [6.72,6.94])f.box(0,y,1.286,2.44,.051,.04,rail);
 for(let j=-5;j<=5;j++)f.box(j*.222,6.895,1.304,.038,.424,.038,rail);
 for(const s of pair)f.rod([-1,6.82+s*.131,1.147],[.91,6.82-s*.118,1.133],.082,0x351f18);
 face(f,0,10.19,.807,.77,night);
 for(const x of [-43,-32,-22]){
  h.box(x,7.32,-6,6.554,.207,4.61,bark,'wood');
  h.box(x,7.422,-6,6.23,.056,4.27,green,'velvet');
  for(const s of pair)for(const k of pair)h.cyl(x+2.94*s,6.91,-6+1.92*k,.14,.863,bark);
  for(let i=0;i<6;i++)h.ball(x+Math.sin(i*12),7.516,-6+Math.cos(i*2),.067,.067,.067,[red,ink,pearl][i%3]);
  h.rod([x-2,7.51,-7.4],[x+2.1,7.51,-7.67],.032,wood);
 }
 for(const [x,z]of loungeTables){
  h.cyl(x,6.843,z,.114,.762,bark);
  h.cyl(x,7.242,z,.849,.137,walnut,'wood',20);
  teapot(h,x,7.31,z);
  for(const s of pair){
   h.box(x+s*1.467,6.747,z,.91,.481,2.78,0x4f5341,'velvet');
   h.box(x+s*1.848,7.122,z,.273,1.24,2.82,green,'velvet');
   for(const k of pair)h.box(x+s*1.43,6.982,z+k*1.248,1.147,.676,.239,green);
   h.cyl(x+s*.46,7.332,z,.155,.028,pearl);
   h.cyl(x+s*.46,7.422,z,.095,.15,light);
  }
 }
 for(let i=-6;i<=4;i++){
  const u=i*5.37;
  h.box(u,12.011,-6,.281,.26,29,wood,'wood');
  for(const j of [-17,-11,-5,1,7])h.box(u,12.025,j,5.59,.262,.269,wood,'wood');
  if(i%2===0)for(const s of pair)bulb(h,u,10.73,-6+s*4.81,1.28,1.39);
 }
 for(const s of pair){
  const u=6.22+2.48*s;
  h.box(u,7.026,-19.9,4.76,1.12,.64,wood,'wood');
  for(let i=0;i<15;i++)h.box(u-1.95+i*.28,7.73,-19.9,.23,.49+.11*Math.abs(Math.sin(i*37)),.47,i%3===1?red:green,'wood');
 }
 for(const x of [17,-11])pot(h,x,6.46,5,.496);
}
const walnut=0x794329;


function stand(h,x,half,publicSeats){
 if(publicSeats){
  h.box(x,9.814,-1,114,19.77,19.9,brick);
  h.box(x,5.811,-11,114,11.9,.614,limestone);
  for(const s of pair){
   for(let j=-12;j<=12;j++)for(let i=0;i<4;i++)panes(h,x+j*4.42,2.43+i*4.72,-1+s*10.34,3,2.81,false,s>0?0:pi);
   for(const j of [-43,43]){
    h.box(x+j,19.78,-1,12.22,4.28,15.74,warm);
    for(let k=-1;k<=1;k++)panes(h,x+j+k*3.04,20.01,-1+s*7.88,2.25,2.77);
    h.box(x+j,22.29,-1,13.26,.73,16.39,smoke);
   }
  }
 }
 h.box(x,6.25,9.47,half*2,.42,1.1,wall);
 for(let j=0;j<40;j++){
  const v=25.8-j*.4,y=frontStep(v);
  h.box(x,y-.093,v,half*2,.186,.401,j%2?stone:limestone);
  h.box(x,y+.003,v+.184,half*2,.014,.038,pearl);
 }
 const aisles=[-half,-41,-16,9,34,half];
 for(let j=0;j<aisles.length-1;j++){
  const a=x+aisles[j]+1.46,c=x+aisles[j+1]-1.46;
  for(let i=0;i<10;i++){
   const v=11.58+1.2*i,y=frontStep(v);
   h.box((a+c)/2,y+.358,v,c-a,.122,.429,wood,'wood');
   h.box((a+c)/2,y+.043,v,c-a,.548,.203,rail);
   h.box((a+c)/2,y+.631,v-.273,c-a,.329,.099,wood,'wood');
  }
 }
 for(const s of pair){
  const u=x+s*(half-.21);
  h.rod([u,7.433,10],[u,1.06,26],.079,iron);
  for(let j=0;j<21;j++)h.box(u,6.859-j*.32,10+j*.8,.124,1.06,.123,iron);
 }
 h.box(x,12.536,15.094,half*2+.09,.342,12.84,rail);
 h.box(x,12.522,21.612,half*2+.29,.462,.18,light);
 for(let i=-6;i<=6;i++){
  const u=x+i*half/6.08;
  h.rod([u,11.938,9.456],[u,12.446,21.591],.144,stone);
  h.rod([u,8.643,9.456],[u,12.346,17.96],.081,iron);
 }
}
export function clubShell(h,night){
 shell(h,night);stand(h,-2,49,false);stand(h,-126,57,true);
}
export function clubRooms(h,night){
 hallFloor(h,night);cafe(h,night);readingRoom(h,night);
}
export function seatedCrowd(h){
 const coats=[0x1e2824,0x323644,0x6a523a,0x383435,0xc6b097,0x6b3038,0x525762];
 let j=0;
 for(const [x,half]of [[-2,49],[-126,57]]){
  for(let i=0;i<10;i++){
   const z=11.58+1.2*i;
   for(let k=-half+2;k<half-2;k+=.934){
    if([ -41,-16,9,34 ].some(a=>Math.abs(a-k)<1.62))continue;
    const hash=Math.sin(31.02*k+8.61*i)*939.81;
    if(hash-Math.floor(hash)<.791)continue;
    const u=x+k,y=frontStep(z),color=coats[(j+i)%coats.length];j++;
    h.cyl(u,y+.68,z,.197,.593,color,'paint',6,.238);
    h.ball(u,y+.427,z+.229,.224,.127,.34,color);
    h.ball(u,y+1.112,z+.063,.135,.172,.129,j%2?0xb77c5b:0xc99274);
    h.ball(u,y+1.135,z+.004,.14,.137,.123,j%3?ink:bark);
    h.box(u,y+.877,z+.21,.102,.211,.032,pearl);
    h.ball(u,y+1.106,z+.181,.023,.035,.028,0xc88a6d);
    for(const k of pair)h.box(u+k*.047,y+1.133,z+.181,.037,.015,.011,ink);
    if(j%7)h.cyl(u,y+1.252,z+.063,j%3?.202:.252,.037,j%3?smoke:wall,'paint',9);
    if(j%7)h.cyl(u,y+1.319,z+.063,.138,.114,j%3?smoke:wall,'paint',9);
    for(const s of pair){
     h.rod([u+.104*s,y+.444,z+.45],[u+.124*s,y-.086,z+.599],.082,ink,'paint',5);
     h.rod([u+.203*s,y+.914,z],[u+.174*s,y+.53,z+.361],.071,color,'paint',5);
    }
   }
  }
 }
}

// The folds, rug pattern and newspapers are period dressing. Maintain
// clear aisles to both stairs, the tea tables and the gallery.
function readingRoom(h,night){
 for(let i=-10;i<=6;i++){
  const u=i*4.93;
  h.box(u,7.104,-20.61,4.93,1.28,.19,bark,'wood');
  h.box(u,7.69,-20.47,4.93,.123,.23,walnut,'wood');
  for(let j=-2;j<=2;j++)h.box(u+.941*j,7.071,-20.505,.831,.927,.067,wood,'wood');
  panes(h,u,9.53,-20.593,3.5,3.32,!night);
  for(const s of pair){
   h.box(u+s*2.24,9.585,-20.22,.183,4.41,.2,bark,'wood');
   for(let j=0;j<6;j++){
    const z=-20.24+.079*(j%2);
    h.box(u+s*(1.51+j*.112),9.459,z,.129,3.91,.21,j%2?0x84402d:0x68291e,'velvet');
   }
   h.rod([u+1.45*s,8.675,-20.016],[u+2.218*s,8.76,-20.016],.049,brass);
  }
  for(const y of [7.79,11.47])h.box(u,y,-20.13,4.91,.161,.497,bark,'wood');
 }
 const f=turn(h,-14.27,-6,pi/2);
 f.box(0,11.32,0,28.72,1.57,.473,bark,'wood');
 f.box(0,11.86,.23,28.82,.119,.226,brass);
 for(const s of pair){
  for(const [c,width,panels] of [[3.76,2.78,2],[11.17,6.37,5]]){
   f.box(c*s,8.58,0,width,4.23,.47,walnut,'wood');
   for(const y of [6.58,7.74,10.34,10.56])
    f.box(c*s,y,.27,width,.109,.135,bark,'wood');
   for(let i=0;i<panels;i++){
    const u=s*(c+width*((i+.5)/panels-.5)),w=width/panels;
    for(const [y,tall] of [[9.039,2.28],[7.173,.855]]){
     f.box(u,y,.249,w-.138,tall,.054,bark,'wood');
     f.box(u,y,.284,w-.226,tall-.121,.04,0x613421,'wood');
    }
   }
  }
  for(const z of [2.43,5.117,8.019]){
   f.box(s*z,9.06,.371,.284,5.26,.371,bark,'wood');
   for(const y of [6.59,7.54,10.335,10.57,11.6])f.box(s*z,y,.378,.377,.095,.41,brass);
  }
  for(const x of [3.71,9.03,13.16]){
   f.rod([s*x,8.98,.31],[s*x,9.23,.833],.049,brass,'metal');
   f.cyl(s*x,9.389,.828,.27,.421,cream,'glow',14,.654);
   f.cyl(s*x,9.187,.828,.28,.037,brass,'paint',14);
  }
  // Folding newspaper stands to either side of the mantel.
  const a=turn(h,-13.41,-6+3.63*s,pi/2);
  for(const k of pair){
   a.box(.785*k,7.116,0,.097,1.308,.428,walnut,'wood');
   a.rod([.79*k,6.463,.59],[.79*k,7.73,0],.044,bark);
   a.ball(.786*k,7.808,0,.083,.083,.083,brass);
  }
  for(let i=0;i<3;i++){
   const y=7.361-i*.268,z=.164+i*.132;
   a.box(0,y,z,1.535,.11,.125,bark,'wood');
   for(const k of pair){
    const u=k*.349;
    a.box(u,y+.182,z+.077,.666,.458,.037,i===0?0xe9d9b7:limestone);
    for(let j=0;j<7;j++)a.box(u,y+.208-.042*j,z+.104,.603,.018,.012,warm);
    if(i===0)plate(a,u,7.669,z+.105,.564,.162,k>0?'申報':'新聞報',0,ink,pearl);
   }
   a.box(0,y-.037,z+.148,1.56,.065,.03,brass);
  }
  for(let j=-10;j<=10;j++){
   const x=j*1.19;
   h.box(x,6.492,-6+s*4.34,.323,.007,.323,0xc58549,'paint',pi/4);
   h.box(x,6.497,-6+s*4.34,.188,.005,.188,0x5f2a22,'paint',pi/4);
  }
  for(const v of [3.95,4.09,4.63])h.box(0,6.491,-6+v*s,25.58,.011,.05,0xc28b52);
  const v=-6+s*7.39;
  h.cyl(-10.82,6.524,v,.325,.09,bark);
  h.cyl(-10.82,7.493,v,.048,1.957,brass,'metal');
  h.cyl(-10.82,8.36,v,.456,.527,0xffcf88,'glow',14,.56);
  h.cyl(-10.82,8.104,v,.468,.035,brass,'paint',14);
  h.ball(-10.82,8.672,v,.081,.1,.081,bark);
 }
 for(const [x,z] of loungeTables){
  for(const s of pair){
   for(let j=-1;j<=1;j++){
    h.box(x+s*1.403,6.997,z+j*.744,.829,.162,.697,0x5c6351,'velvet');
    h.box(x+s*1.704,7.39,z+j*.744,.125,.597,.693,0x3e5139,'velvet');
    h.ball(x+s*1.627,7.374,z+j*.744,.031,.035,.035,brass);
   }
   h.box(x+s*1.866,7.749,z,.29,.08,2.84,bark,'wood');
  }
 }
}
