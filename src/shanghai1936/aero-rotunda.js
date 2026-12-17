// The light well, paired gallery doors and stairs are based on sheets
// 29–30 and the ceiling photograph (12) in the May 1936 opening book.
import {frame} from './foochow-street.js';
import {plaque} from './east-rooms.js';
import {crest} from './aero-street.js';

const pi=Math.PI,cell=pi/28,cream=0xf0dec4,stone=0xc5b8a3,blue=0x183f53,green=0x315d59,
 red=0x863021,black=0x25302e,gold=0xe4b56d,wood=0x673822,dark=0x4e2f25,brass=0xbc9254;
const origin={x:0,z:0,a:1,b:0,angle:0};
const point=(r,y,a)=>[r*Math.sin(a),y,r*Math.cos(a)];
function ring(h,r,R,y,c){
 for(let j=0;j<56;j++){
  const a=j*cell,b=a+cell;
  h.quad(point(r,y,a),point(R,y,a),point(R,y,b),point(r,y,b),c);
 }
}
function lantern(h,y){
 // Four points of light ring the blue and white radial glass. All three
 // floors share the same centre and soffit, viewed from different heights.
 h.cyl(0,y+.228,0,6.011,.19,green,'paint',56);
 ring(h,3.941,5.91,y+.098,cream);
 ring(h,3.68,3.863,y+.087,gold);
 ring(h,1.477,3.637,y+.076,blue);
 for(const r of [1.514,3.614,4.101,5.329])for(let i=0;i<56;i++)
  h.rod(point(r,y+.056,i*cell),point(r,y+.056,(i+1)*cell),.039,gold,'metal',6);
 h.cyl(0,y+.023,0,1.497,.079,h.night?0x355473:0x85bfe9,'glow',48);
 h.cyl(0,y-.079,0,.801,.082,h.night?0x9abbce:0xd5f1ff,'glow',36);
 for(let i=0;i<12;i++){
  const a=i*pi/6;
  for(const s of [-1,1]){
   const l=point(.827,y-.043,a+pi*s/12),r=point(1.49,y-.043,a);
   h.quad(point(0,y-.04,a),l,r,r,0xd6efff,'glow');
   h.rod(l,r,.034,brass);
  }
 }
 for(let i=0;i<4;i++){
  const a=i*pi/2;
  h.ball(...point(2.536,y-.049,a),.166,.159,.166,0xfff4d6,'glow');
  for(const s of [-1,1]){
   const p=j=>point(2.593+.532*Math.sin(j*.256),y-.003,a+s*(.135+j*.0231));
   for(let j=0;j<26;j++)h.rod(p(j),p(j+1),.049,gold,'metal',5);
   for(let j=0;j<7;j++){
    const u=a+s*(.187+j*.089);
    h.rod(point(3.432,y-.016,u),point(3.179,y-.015,u+.057*s),.053,red);
    h.rod(point(1.696,y-.023,u),point(1.883,y-.01,u+.072*s),.047,cream);
   }
  }
 }
}
function staircase(h,Y){
 for(let i=0;i<24;i++){
  const p=(k,r,y)=>point(r,y,2.231+k*.076);
  const y=Y+(i+1)*.17;
  h.quad(p(i,4.681,y),p(i,5.86,y),p(i+1,5.86,y),p(i+1,4.681,y),stone);
  h.quad(p(i,4.681,y-.17),p(i,5.86,y-.17),p(i,5.86,y),p(i,4.681,y),green);
  h.quad(p(i,4.681,y-.316),p(i,4.681,y),p(i+1,4.681,y),p(i+1,4.681,y-.316),blue);
  h.rod(p(i,4.711,y+.83),p(i+1,4.711,y+1),.048,dark);
  h.rod(p(i,4.711,y),p(i,4.711,y+.83),.022,black);
 }
}
export function inGallery(level,x,z,r){
 const R=Math.hypot(x,z);
 if(level>1&&R<3.79+r)return false;
 if(level<3){
  if(Math.abs(z)<1.208-r)return Math.abs(x)<20.08-r;
  if(Math.abs(x)>6.202+r)return Math.abs(z)<4.458-r&&Math.abs(x)<20.08-r;
 }
 // Transfers at either end of the winding flights keep users on a full tread.
 if(z<0&&Math.abs(x)<3.87+r&&R>4.622-r)return false;
 return R<5.677-r;
}
export function rotunda(h,level){
 const Y=(level-1)*4.08,b=h.box;
 h.access=(x,z,r)=>inGallery(level,x,z,r);
 h.cyl(0,-Y-.086,0,6.018,.172,0xd0bd98,'marble',56);
 for(const [r,R,c]of [[1.86,1.95,blue],[2.086,2.132,gold],[4.396,4.48,green],[5.416,5.625,stone]])ring(h,r,R,.007-Y,c);
 for(let i=0;i<12;i++){
  const a=i*pi/6;
  h.quad(point(0,.011-Y,a),point(.85,.011-Y,a-.194),point(1.756,.011-Y,a),point(.85,.011-Y,a+.194),i%2?brass:green);
 }
 for(let k=0;k<3;k++){
  const base=4.08*k-Y;
  for(let j=0;j<56;j++){
   const a=(j+.5)*cell,x=6*Math.sin(a),z=6*Math.cos(a);
   const passage=k<2&&Math.abs(z)<1.264;
   if(!passage){
    b(x,base+2.04,z,.689,4.087,.123,cream,'paint',a);
    b(.984*x,base+.531,.984*z,.687,1.058,.122,green,'paint',a);
    b(.978*x,base+1.086,.978*z,.702,.066,.123,brass,'metal',a);
   }else if(k!==level-1){
    b(x,base+1.951,z,.686,3.91,.124,blue,'paint',a);
   }
   if(k){
    const t=a-cell/2;
    const outer=t>2.226&&t<4.012?4.69:6.045;
    h.quad(point(3.64,base,t),point(outer,base,t),point(outer,base,t+cell),point(3.64,base,t+cell),stone);
    b(...point(3.686,base-.114,a),.426,.24,.156,blue,'paint',a);
    b(...point(3.676,base+.495,a),.044,1.044,.046,black,'paint',a);
    for(const y of [.216,.778,.996])b(...point(3.689,base+y,a),.428,.057,.076,y>.8?wood:brass,'paint',a);
   }
   for(const y of [3.783,3.966])b(.972*x,base+y,.972*z,.687,.102,.168,y>3.9?brass:green,'paint',a);
  }
 }
 for(let i=-5;i<=5;i++){
  const a=pi+i*.279;
  const g=frame(h,origin,5.823*Math.sin(a),5.823*Math.cos(a),a+pi);
  g.box(0,10.422-Y,0,1.314,2.246,.122,dark);
  g.box(0,10.408-Y,.076,1.141,2.088,.055,0x465360);
  for(let j=-3;j<=3;j++)for(let t=0;t<4;t++)
   g.box((t-1.5)*.268,10.416-Y+j*.237,.113,.132,.021,.019,gold);
 }
 for(const s of [-1,1])for(const z of [-1.322,1.322]){
  for(const y of [0,4.08])b(s*5.874,1.871+y-Y,z,.405,3.744,.306,wood);
 }
 for(let j=-3;j<=3;j++){
  const a=j*.285;
  const g=frame(h,origin,5.785*Math.sin(a),5.785*Math.cos(a),pi+a);
  g.box(0,6.054-Y,0,.96,2.448,.114,blue);
  g.box(0,6.054-Y,.064,.829,2.295,.038,h.night?0x435979:0xc6e5fa,'glow');
  for(const y of [5.496,6.641])g.box(0,y-Y,.112,.864,.052,.054,black);
  g.box(0,6.054-Y,.112,.038,2.292,.04,black);
 }
 staircase(h,-Y);staircase(h,4.08-Y);
 for(const d of [-1,1]){
  b(1.221*d,1.701-Y,5.747,.157,3.474,.153,brass);
  b(.575*d,1.649-Y,5.797,1.112,3.243,.102,wood);
  b(.575*d,2.109-Y,5.701,.96,1.916,.125,blue);
 }
 crest(h,frame(h,origin,0,-5.593),2.551-Y,.033,.802,brass);
 plaque(h,0,1.462-Y,-5.354,2.716,'館 列 陳',blue);
 h.lamp(0,4.369-Y,0,0xfff8e5,9.21,9.484);
 lantern(h,12.3-Y);
}
