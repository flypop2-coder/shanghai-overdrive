import {pi,pair,iron,light} from './rail-buildings.js';

// Local +Z points to the nose. A continuous loft lets the field and
// walk-through versions share the fuselage and glazed flight deck.
// https://www.museumofflight.org/Exhibits-and-Events/Aircraft/douglas-dc-2
// https://aviation.hawaii.gov/wp-content/uploads/2025/06/Sikorsky-S-38.pdf
const aluminium=0xb4b9b8,bright=0xdee0d9,shade=0x858f90,blue=0x233949,rubber=0x1c1f1f,
 stripe=0x224e58,amber=0xc89546;
export const dcSpan=25.908,dcLength=18.89,floatSpan=21.845;
export const rows=Array.from({length:7},(_,i)=>-3.21+1.13*i);

function loft(h,rings,n=20){
 const pt=([z,x,y,w,d],i)=>[x+w*Math.sin(i*2*pi/n),y+d*Math.cos(i*2*pi/n),z];
 for(let i=1;i<rings.length;i++)for(let k=0;k<n;k++){
  const a=rings[i-1],b=rings[i];
  const u=Math.cos((k+.5)*2*pi/n);
  h.quad(pt(a,k),pt(b,k),pt(b,k+1),pt(a,k+1),b[5]??(u<-.41?shade:u>.74?bright:aluminium));
 }
}
function horizontal(h,y,z,w,root,tip,sweep,angle,col=aluminium,start=0){
 for(const s of pair){
  const point=(t,j)=>{
   const d=t*2*pi/16,k=(1-Math.cos(d))*.5,chord=root+(tip-root)*j;
   return [s*(start+(w/2-start)*j),y+j*angle+Math.sin(d)*chord*(.069-.03*k),z+root*.42-k*chord-j*sweep];
  };
  for(let i=0;i<16;i++){
   h.quad(point(i,0),point(i,1),point(i+1,1),point(i+1,0),i<8?(i===0?bright:col):shade);
   h.quad(point(i,1),point(i+1,1),point(0,1),point(0,1),col);
  }
  h.rod(point(0,0),point(0,1),.055,col);
  h.rod(point(6,.24),point(6,.97),.016,iron);
 }
}
function vertical(h,x,y,z,k,accent){
 for(const s of pair){
  const pts=[[0,0],[.43,.77],[1.87,2.43],[2.4,2.87],[2.94,2.95],[3.33,2.81],[3.49,2.56],[3.52,-.27]];
  const p=([v,u])=>[x+.048*s*k,y+u*k,z-v*k];
  for(let i=1;i<pts.length;i++){
   const a=p(pts[i-1]),b=p(pts[i]);
   h.quad(p(pts[0]),a,b,p(pts[0]),aluminium);
   h.quad(a,b,[2*x-b[0],b[1],b[2]],[2*x-a[0],a[1],a[2]],shade);
  }
  h.rod(p([2.66,.09]),p([2.66,2.89]),.025*k,shade);
  for(let i=0;i<3;i++)h.box(x+s*.055*k,y+(1.38-i*.21)*k,z-2.381*k,.014*k,.16*k,2.08*k,i===1?light:accent);
 }
}
function engine(h,x,y,z,k,prop=true){
 const pos=d=>[x,y,z+d*k];
 h.rod(pos(-1.31),pos(-.31),.596*k,shade,'paint',20,.762*k);
 h.rod(pos(-.31),pos(.15),.768*k,bright,'paint',20);
 h.rod(pos(.15),pos(.179),.679*k,rubber,'paint',20);
 for(let i=0;i<9;i++){
  const a=i*pi*2/9,point=u=>[x+Math.cos(a)*k*u,y+Math.sin(a)*k*u,z+.198*k];
  h.rod(point(.18),point(.576),.102*k,iron);
  h.rod(point(.477),point(.512),.132*k,shade);
 }
 h.rod(pos(.2),pos(.553),.181*k,shade,'paint',12,.124*k);
 if(prop)blades(h,x,y,z+.429*k,k);
 h.ball(x,y,z+.57*k,.183*k,.183*k,.18*k,bright);
}
export function blades(h,x,y,z,k=1){
 for(let j=0;j<3;j++){
  const a=pi*.41+j*2*pi/3+.06*x,point=u=>[x+k*Math.cos(a)*u,y+k*Math.sin(a)*u,z];
  h.rod(point(.162),point(.773),.061*k,aluminium,'paint',8,.108*k);
  h.rod(point(.773),point(1.446),.108*k,iron,'paint',8,.065*k);
  h.rod(point(1.446),point(1.528),.064*k,amber);
 }
}
function wheel(h,x,y,z,r){
 h.rod([x-r*.36,y,z],[x+r*.36,y,z],r,rubber,'paint',20);
 h.rod([x-r*.381,y,z],[x+r*.381,y,z],r*.54,shade,'paint',14);
 h.rod([x-r*.396,y,z],[x+r*.396,y,z],r*.229,bright,'paint',12);
}
function deck(h){
 for(const s of pair){
  const a=[s*.048,3.13,8.21],b=[s*.042,3.667,7.48],c=[s*.86,3.491,7.27],d=[s*.96,3.03,7.83];
  const e=[s*1.18,3.39,6.11],f=[s*1.19,2.93,6.01];
  h.quad(a,b,c,d,blue);h.quad(c,d,f,e,blue);
  for(const [p,q] of [[a,b],[b,c],[c,d],[a,d],[e,f],[e,c],[d,f]])h.rod(p,q,.049,bright);
  h.rod([s*1.12,3.01,6.74],[s*1.089,3.45,6.82],.04,bright);
 }
}
export function douglas(h,open=false,prop=true){
 const t=dcLength/2;
 loft(h,[[-t,0,1.62,.041,.044],[-8.6,0,1.73,.374,.48],[-6.43,0,2.047,.77,.931],
  [-5.32,0,2.404,1.199,1.31],[-4.912,0,2.46,1.225,1.345]]);
 loft(h,[[4.93,0,2.46,1.225,1.345],[6.15,0,2.54,1.161,1.26],[7.45,0,2.516,1.001,1.026],
  [8.27,0,2.375,.843,.721],[9.14,0,2.33,.565,.441],[t,0,2.31,.099,.127]]);
 deck(h);
 if(!open)loft(h,[[-4.912,0,2.46,1.225,1.345],[4.931,0,2.46,1.225,1.345]]);
 for(const s of pair){
  if(!open)for(const v of rows){
   h.box(s*1.214,2.633,v,.033,.619,.687,bright);h.box(s*1.241,2.632,v,.032,.545,.607,blue);
  }
  h.box(s*1.185,2.082,.38,.067,.098,8.91,stripe);
  h.sign(s*1.133,3.046,1.39,4.73,.38,'C · N · A · C',blue,null,s*pi/2);
  h.rod([s*3.76,.52,2.61],[s*3.76,2.66,3.44],.103,iron);
  h.rod([s*3.76,.52,2.61],[s*3.76,2.06,1.39],.075,shade);
  h.ball(s*3.76,2.25,2.286,.718,.696,2.35,aluminium,'paint',16);
  engine(h,s*3.76,2.414,4.23,1,prop);
  wheel(h,s*3.76,.532,2.61,.531);
  h.ball(s*12.93,2.218,.596,.07,.06,.077,s===1?0xe4523d:0x36a378,'glow');
 }
 horizontal(h,1.63,1.64,dcSpan,4.54,1.51,2.01,.59,aluminium,1.113);
 horizontal(h,2,-7.8,8.46,2.27,1.1,.98,.047);
 vertical(h,0,1.875,-5.867,1.005,stripe);
 h.rod([0,.24,-7.64],[0,1.91,-7.39],.088,iron);wheel(h,0,.227,-7.64,.222);
 h.rod([0,3.64,4.44],[0,4.53,4.43],.042,iron);
 h.rod([0,4.49,4.42],[0,4.656,-8.65],.008,iron,'paint',4);
}
// S-38: shallow upper wing, short lower wing and tip floats,
// a stepped boat hull well forward of the twin-boom tail.
export function amphibian(h){
 loft(h,[[-3.1,0,.463,.15,.16,iron],[-2,0,.493,.56,.502,iron],[-.75,0,.697,.979,.92,blue],
  [3.4,0,.69,1.03,.967,blue],[4.4,0,.72,.867,.802,blue],[5.73,0,.778,.508,.58,blue],[6.15,0,.997,.031,.06,iron]]);
 h.box(0,1.59,1.86,1.834,1.011,4.95,bright);h.box(0,2.13,1.878,1.91,.113,5.07,shade);
 h.box(0,1.812,4.35,1.538,.541,.067,blue);
 for(const s of pair){
  for(let i=0;i<6;i++)h.box(s*.925,1.753,.048+i*.69,.042,.567,.584,blue);
  h.box(s*.956,1.297,1.82,.08,.128,4.75,amber);
  h.ball(s*5.03,.272,.984,.319,.373,1.741,blue,'paint',14);
  h.rod([s*1.89,3.673,1.87],[s*1.142,2.63,-6.08],.079,shade);
  h.rod([s*1.711,3.76,-.21],[s*1.14,1.86,-5.875],.065,iron);
  h.rod([s*1.11,2.61,-5.91],[0,.64,-2.8],.048,iron);
  vertical(h,s*1.136,1.924,-4.37,.529,stripe);
  for(const d of [-1,1]){
   h.rod([s*5.04,.387,.85+d*.654],[s*4.85,1.521,.79+d*.527],.062,shade);
   h.rod([s*4.85,1.521,.79+d*.527],[s*7.56,3.93,.8+d*1.14],.061,shade);
   h.rod([s*4.85,1.521,.79+d*.527],[s*3.36,3.93,.8+d*1.14],.074,shade);
   h.rod([s*.93,1.06,1.57+d*.742],[s*2.33,3.93,.72+d*1.11],.056,iron);
  }
  wheel(h,s*1.146,1.417,1.71,.417);
  engine(h,s*2.14,2.93,2.55,.611);
 }
 horizontal(h,3.89,.621,floatSpan,3.28,2.36,.211,.015);
 horizontal(h,1.458,.917,11.36,1.79,1.03,.216,.118);
 horizontal(h,2.57,-5.131,5.11,1.32,.69,.414,.03);
}
