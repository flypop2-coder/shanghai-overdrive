import {world,signedMargin} from './nanking-plan.js';

// China, Shanghai 1:31580 (1936), and Academia Sinica shanghai_1939,
// sheet 19/439047–54/214213–16 (nearby-year parcel outlines only).
// Register at the tram stops on Yu Ya Ching Road and Chekiang Road. The
// extracted street centre lines have small doglegs where side streets end.
const frame=(x,z,dx,dz)=>{
 const l=Math.hypot(dx,dz);
 return {x,z,a:dx/l,b:dz/l,angle:Math.atan2(-dz,dx)};
};
export const row=frame(-2511,-1184,380,-100);
export const chekiang=frame(-2131,-1284,106,-40);
export function unproject(q,x,z){
 return [(x-q.x)*q.a+(z-q.z)*q.b,(z-q.z)*q.a-(x-q.x)*q.b];
}
const corrections=[
 [-2434,-1198,78,3.78],[-2334,-1223,170,2.14],[-2314,-1240,206,.14],
 [-2257,-1255,264,-1.49],[-2194,-1268,328,-.94],
 [-2153,-1292,390.41,-13.7],[-2171,-1332,381,-57.1],
 [-2187,-1362,373.96,-90.38],[-2197,-1382,369.68,-111.45]
];
const shifts=new Map(corrections.map(([x,z,u,v])=>{
 const p=world(row,u,v);return [x+':'+z,[Math.round(p.x),Math.round(p.z)]];
}));
// Preserve route indices and shared junctions. Do not mutate cached tiles.
export function registerShoppingStreet(plan){
 const roads=plan.roads.map(p=>{
  let edited;
  for(let i=3;i<p.length;i+=2){
   const next=shifts.get(p[i]+':'+p[i+1]);
   if(next){edited??=p.slice();edited[i]=next[0];edited[i+1]=next[1];}
  }
  return edited||p;
 });
 return {...plan,roads};
}
function lot(id,name,q,ring,h){
 const xs=ring.map(a=>a[0]),zs=ring.map(a=>a[1]);
 const w=Math.max(...xs)-Math.min(...xs),d=Math.max(...zs)-Math.min(...zs);
 const u=Math.min(...xs)+w/2,v=Math.min(...zs)+d/2;
 return {id,name,...q,...world(q,u,v),w,d,h,u,v,ring,polygon:ring.map(([x,z])=>[x-u,z-v])};
}
export const departments={
 sunsun:lot('sunsun','新新公司',row,[
  [214.86,-74.67],[252.19,-75.98],[255.29,-73.26],[255,-14.784],[252.22,-12.125],
  [217.4,-11.36],[214.606,-13.781],[213.98,-72.243]
 ],62.4),
 sincere:lot('sincere','先施公司',row,[
  [275.64,-78.83],[361.88,-80.96],[376.434,-20.43],[375.23,-16.78],[370.63,-11.48],
  [276.51,-12.77],[273.37,-15.96],[273.81,-75.94]
 ],54.32),
 wingon:lot('wingon','永安公司',chekiang,[
  [-54.87,6.53],[-17.89,10.52],[-15.34,10.957],[-12.81,12.21],[-10.83,14.11],
  [-9.71,16.52],[-9.31,19.27],[-9.31,100.32],[-11.27,102.412],[-62.54,98.76],
  [-64.46,96.57],[-54.273,9.02]
 ],43.26),
 // Long plot edge follows Hubeh, not Nanking Road. The west wall is
 // parallel to Chekiang Road and faces the old Wing On across the tracks.
 newwing:lot('newwing','永安新厦',chekiang,[
  [9.327,37.71],[10.21,35.645],[12.5,34.79],[14.715,35.96],
  [63.137,96.684],[64.069,100.15],[62.461,103.47],[59.68,105.03],
  [13.07,103.434],[10.386,102.276],[9.327,99.629]
 ],85.0392)
};
export const galleries=[
 {start:50.71,base:13.67,deck:14.49,top:23.235,width:4.045},
 {start:83.44,base:13.67,deck:14.49,top:19.215,width:3.9}
].map((g,i)=>{
 const p=world(chekiang,-9.79,g.start),end=world(chekiang,9.78,g.start);
 return {...g,...p,u:chekiang.a,v:chekiang.b,len:19.57,end,index:i};
});
// Plan-space approximations of roof access, skylights and the tea
// canopies. Visuals and the aircraft/foot surface share these bounds.
export const terraces={
 sunsun:[[234.72,-49.97,13.4,21.61,1.67,'light'],[221.84,-56.48,7.64,10.13,3.51,'room'],[247.91,-35.46,6.571,11.12,3.16,'room']],
 wingon:[[-35.41,54.28,14.72,33.86,1.97,'light'],[-18.63,66.78,9.875,16.42,3.11,'room'],[-45.21,87.34,15.2,10.18,3.62,'room']],
 newwing:[[43.83,90.97,9.2,8.62,2.86,'room']],
 sincere:[[-22,-10,26.5,15,4.73,'room'],[16.3,-11.978,17,9.46,4.68,'room'],
  [0,3.235,63.74,3.02,3.67,'shade'],[0,12.461,63.74,3.02,3.67,'shade']
 ].map(([x,z,...r])=>[x+departments.sincere.u,z+departments.sincere.v,...r])
};
export const cornice={sincere:30.74,sunsun:28.04,wingon:28.7,newwing:29.12};
export function departmentHeight(q,u,v,pad){
 if(signedMargin(q.polygon,u,v)>pad)return 0;
 const x=u+q.u,z=v+q.v;
 const box=(a,b,w,d)=>Math.abs(x-a)<w/2+pad&&Math.abs(z-b)<d/2+pad;
 const circle=(a,b,r)=>Math.hypot(x-a,z-b)<r+pad;
 for(const [a,b,w,d,h,kind] of terraces[q.id]){
  if(!box(a,b,w,d))continue;
  if(kind==='light'){
   const slope=Math.max(0,Math.abs(x-a)-Math.max(pad,0))/(w*.5);
   return cornice[q.id]+h-(h-.578)*Math.min(1,slope);
  }
  return cornice[q.id]+h;
 }
 switch(q.id){
 case 'newwing':
  if(box(21.83,67.79,6.8,7.3))return q.h;
  if(box(21.83,67.79,12.42,13.11))return 75.92;
  if(box(21.83,67.79,18.46,19.46))return 54.42;
  return cornice[q.id];
 case 'sunsun':
  if(box(234.8,-15.84,3.83,4.26))return q.h;
  if(box(234.8,-15.84,6.84,6.88))return 44.85;
  if(box(234.8,-15.84,9.32,8.37))return 35.12;
  if(circle(218.66,-16.52,2.47)||circle(250.53,-16.8,2.47))return 35.56;
  return cornice[q.id];
 case 'sincere':
  if(circle(367.51,-19.43,4.93))return q.h;
  if(box(367.51,-19.43,11.79,11.89))return 36.74;
  return cornice[q.id];
 case 'wingon':
  if(circle(-16.57,18.89,4.16))return q.h;
  if(box(-16.57,18.89,11.71,11.71))return 32.44;
  return cornice[q.id];
 }
}
