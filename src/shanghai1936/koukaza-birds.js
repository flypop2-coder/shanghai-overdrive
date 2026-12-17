import {kit,finish} from './nanking-street.js';
import {bench} from './garden-works.js';
// Songjiang News, 11 Oct 2024, 复兴公园二三事. Cranes and swans
// precede the wartime transfers from the municipal zoo. The number
// of birds, the timber house and the swans' routes are interpretive.
const iron=0x292c29,white=0xf5efdc,grey=0xc9c6b9,red=0xc64925,wood=0x64472f;
export function birdhouse(h,rng){
 const b=h.box,x=245,z=87.58;
 b(x,1.066,z,6.634,2.246,3.475,wood);
 for(let i=-16;i<=16;i++)b(x+i*.202,1.153,z+1.762,.172,2.078,.061,i%3?0x987047:0x825e40);
 for(const s of [-1,1]){
  const u=x+s*1.626;
  b(u,.861,z+1.803,1.393,1.773,.061,iron);
  for(const t of [-1,1])b(u+.705*t,.857,z+1.886,.105,1.775,.146,white);
  b(u,1.739,z+1.864,1.528,.116,.16,white);
  const v=z+s*2.228;
  h.quad([x-3.742,2.142,v],[x+3.742,2.142,v],[x+3.742,3.466,z],[x-3.742,3.466,z],0x69573e);
  h.quad([x+s*3.317,2.136,z-2.171],[x+s*3.317,2.136,z+2.171],[x+s*3.317,3.466,z],[x+s*3.317,3.466,z],wood);
  b(x,2.157,v,7.597,.107,.183,iron);
  for(let i=0;i<5;i++)b(u,.017,z+2.256+.343*i,1.684,.128,.331,0x98754c);
 }
 b(x,3.51,z,7.638,.172,.199,iron);
 for(let i=0;i<20;i++){
  const a=(i-5)*.23;
  if(a>.31&&a<2.42)continue;
  const u=240+12.053*Math.cos(a),v=110+8.329*Math.sin(a);
  for(let j=0;j<7;j++){
   const X=u+rng()-.5,Z=v+rng()-.5,Y=.32+rng()*.642;
   h.rod([X,-.106,Z],[X+.06,Y,Z-.04],.026,j%2?0x556336:0x73783f,'paint',5);
   if(j%3===0)h.ball(X+.06,Y,Z-.04,.041,.106,.041,wood,'paint',6);
  }
 }
 bench(h,248.9,127.182,Math.PI-.654);
}
function model(crane){
 const h=kit(),a=kit(),y=crane?.837:.112,z=crane?.239:.369;
 h.ball(0,y,0,crane?.139:.246,crane?.181:.219,crane?.356:.459,white);
 for(const s of [-1,1]){
  if(crane){
   const d=s*.065,x=.068*s;
   h.rod([x,y-.085,d],[x,.353,d-.045],.02,iron);
   h.rod([x,.353,d-.045],[x,-.044,d],.014,iron);
   for(const t of [-1,1])h.rod([x,-.036,d],[x+t*.043,-.044,d+.116],.012,iron);
  }
  for(let i=0;i<6;i++){
   const r=i*.023;
   h.ball(s*(crane?.084:.149),y+.063-r,-.043-r,
    crane?.082:.141,.083,(crane?.275:.399)-r*.41,crane&&i>2?iron:i%2?0xe1decd:white,'paint',8);
  }
 }
 const neck=crane?[[0,0],[.128,.073],[.217,.03],[.346,-.045],[.477,-.026],[.605,.074]]:
  [[0,0],[.101,.082],[.243,.095],[.328,.051],[.45,-.038],[.566,-.044],[.631,.012],[.644,.102]];
 for(let i=1;i<neck.length;i++){
  const [v,w]=neck[i],[u,d]=neck[i-1],r=crane?.037:.052,c=crane&&i>3?iron:white;
  a.rod([0,u,d],[0,v,w],r,c);a.ball(0,v,w,r,r,r,c,'paint',8);
 }
 const [Y,Z]=neck.at(-1);
 a.ball(0,Y,Z+.023,.071,.071,.098,white);
 if(crane)a.ball(0,Y+.056,Z,.051,.022,.066,red);
 for(const s of [-1,1])a.ball(s*.061,Y+.004,Z+.067,.014,.017,.016,iron,'paint',7);
 a.rod([0,Y-.004,Z+.098],[0,Y-.048,Z+(crane?.299:.234)],.039,crane?0x93773c:red,'paint',7,.006);
 const body=finish(h,crane?'鹤':'天鹅'),head=finish(a,'颈部');
 head.position.set(0,y+.022,z);body.add(head);
 return {body,head};
}
export function waterfowl(group){
 const flock=[[231.51,116.763,-1.604],[234.02,117.784,1.176],[237.461,119.123,2.651],[0,0,0],[0,0,0]].map(([x,z,yaw],i)=>{
  const bird=model(i<3);
  group.add(bird.body);bird.body.position.set(x,0,z);bird.body.rotation.y=yaw;
  return bird;
 });
 return (u,v,t)=>{
  const near=(u-240)**2+(v-110)**2<115**2;
  for(let i=0;i<flock.length;i++){
   const {body,head}=flock[i];body.visible=near;
   if(!near)continue;
   if(i>=3){
    // Face the derivative of the ellipse. A slow pair with a fixed gap.
    const a=t*.133+(i-3)*.546;
    body.position.set(240+7.746*Math.sin(a),-.068+.012*Math.sin(t*2+i),110+5.33*Math.cos(a));
    body.rotation.y=Math.atan2(7.746*Math.cos(a),-5.33*Math.sin(a));
   }
   head.rotation.x=.096+.939*Math.pow(.5+.5*Math.sin(.803*t+i*1.63),6);
   head.rotation.y=.361*Math.sin(.921*t+i);
  }
 };
}
