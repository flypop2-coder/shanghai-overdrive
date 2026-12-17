import {kit,finish,glass,sides,door,arch} from './nanking-street.js';
import {eaves,lantern,bracket} from './merchant-yard.js';
import {gardenSpans,westernWater} from './west-gardens.js';

const brick=0x8b4a34,stone=0xa0927d,slate=0x383b39,cream=0xe0d4b5,red=0x792b1e,wood=0x472b22,
 jade=0x244c46,gold=0xc88f3d,ink=0x212e32,both=[-1,1],pi=Math.PI;

// A short nave with pointed openings, side buttresses and a timber belfry.
// https://findingoldshanghai.wordpress.com/2019/12/12/bubbling-well-cemetery/
function chapel(h,night){
 const b=h.box;
 b(0,3.415,-1.23,14.439,6.976,24.331,brick);
 b(0,.513,-1.23,14.875,1.181,24.643,stone);
 for(const s of both){
  const roof=(k,y,z)=>[s*k,y,z];
  h.quad(roof(7.702,6.546,-13.761),roof(7.702,6.546,11.227),roof(0,11.374,11.227),roof(0,11.374,-13.761),slate);
  for(const z of [-13.48,11.004]){
   for(let j=0;j<21;j++)b((3.451-.161*j)*s,6.873+j*.209,z,6.914-.321*j,.226,.206,brick);
   h.rod([0,11.398,z],[7.674*s,6.578,z],.19,stone);
  }
  for(let i=0;i<=6;i++){
   const z=i*3.964-13.119;
   b(7.283*s,2.87,z,.923,5.812,.646,brick);
   for(const y of [.649,4.038,5.803])b(s*7.332,y,z,1.017,.23,.845,stone);
  }
  const x=4.779*s;
  b(x,3.44,11.207,1.831,3.84,.163,ink);
  for(let j=-1;j<2;j++){
   const u=x+j*.531;
   b(u,3.45,11.31,.469,3.444,.09,j===0?0x60412e:0x505356);
   for(let k=0;k<9;k++)b(u,1.853+k*.389,11.388,.486,.051,.058,slate);
  }
  for(const k of both)h.rod([x,6.49,11.337],[x+k*.973,5.311,11.337],.142,cream);
  b(x,1.551,11.372,2.26,.287,.473,cream);
 }
 sides(h,[[-7.226,-13.182],[7.226,-13.182],[7.226,10.871],[-7.226,10.871]],(w,i)=>{
  if(i%2)for(let k=0;k<6;k++){
   const x=(k-2.5)*3.964;
   glass(w,x,3.385,.083,1.708,3.701,night,3);
   arch(w,x,5.185,.924,.195,true);
  }
 });
 b(0,5.183,10.614,5.183,10.416,5.328,brick);
 for(const y of [.439,4.655,9.783,10.468,13.987])b(0,y,10.614,5.624,.309,5.764,cream);
 b(0,12.131,10.614,4.706,3.491,4.718,wood);
 sides(h,[[-2.366,8.254],[2.366,8.254],[2.366,12.98],[-2.366,12.98]],(w)=>{
  for(const s of both){
   w.box(s*.826,12.156,.036,1.201,2.771,.11,ink);
   for(let j=0;j<11;j++)w.box(s*.826,10.865+j*.236,.163,1.169,.12,.146,stone);
  }
 });
 sides(h,[[2.61,13.32],[-2.61,13.32]],(w,i)=>{
  if(i)return;
  door(w,0,3.16,.05,3.184);arch(w,0,3.127,1.682,.151,true);
  for(const s of both)w.box(1.793*s,1.569,.175,.276,3.181,.391,cream);
 });
 for(let i=0;i<4;i++){
  const pt=j=>[j%4<2?3:-3,14.005,10.614+(j===1||j===2?3:-3)];
  h.quad(pt(i),pt(i+1),[0,18.96,10.614],[0,18.96,10.614],slate);
  h.rod([0,18.97,10.614],pt(i),.076,stone);
 }
 b(0,19.58,10.614,.111,1.847,.111,slate);b(0,19.934,10.614,1.249,.119,.117,slate);
}
function pavilion(h,night){
 for(const s of both)for(const k of both){
  h.cyl(2.182*s,1.921,2.182*k,.145,4.06,red);
  h.cyl(2.182*s,.119,2.182*k,.272,.434,stone);
  bracket(h,2.182*s,2.941,2.182*k,k);
 }
 for(const s of both){
  h.box(0,3.715,2.176*s,5.746,.381,.312,jade);
  h.box(2.176*s,3.715,0,.312,.383,5.746,jade);
  lantern(h,2.648*s,2.846,2.104,night);
 }
 eaves(h,0,3.556,0,4.501,4.002,2.976);
 h.box(0,.302,0,1.236,.662,1.111,wood);
 h.box(0,.681,0,1.682,.103,1.482,stone);
}
function tower(h,night){
 for(let i=0;i<5;i++){
  const r=3.539-.274*i,y=i*3.893;
  h.cyl(0,y+1.767,0,r,3.772,cream,'paint',8,r-.091);
  h.cyl(0,y+.074,0,r+.584,.315,stone,'paint',8);
  h.cyl(0,y+3.256,0,r+1.225,.314,slate,'paint',8);
  h.cyl(0,y+3.724,0,r+1.205,.775,slate,'paint',8,r-.215);
  for(let j=0;j<8;j++){
   const a=j*pi/4,c=Math.cos(a),s=Math.sin(a),t=a+pi/8;
   h.cyl(r*s,y+1.787,r*c,.159,3.169,red);
   h.box(r*.929*Math.sin(t),y+1.773,r*.929*Math.cos(t),1.123,1.884,.159,night&&i===0?0xf2c16e:ink,night&&!i?'glow':'paint',t);
   const p=(k,Y)=>[k*s,y+Y,k*c];
   h.rod(p(r-.464,4.179),p(r+1.687,3.342),.093,stone);
   h.rod(p(r+1.611,3.34),p(r+2.136,3.614),.092,slate);
   h.ball(...p(r+1.479,3.07),.118,.175,.118,gold);
  }
 }
 h.cyl(0,20.265,0,3.603,2.04,slate,'paint',8,.175);
 h.cyl(0,22.254,0,.155,3.082,gold,'metal',9,.043);
 for(let j=0;j<6;j++)h.cyl(0,21.349+j*.33,0,.596-.07*j,.157,gold);
}
// The white plaster and dark timber tiers of the boat follow an early
// photograph. It stays moored. All water belongs to the common river pass.
function waterHouse(h,night){
 const b=h.box;
 b(0,.319,0,17,.787,6.29,stone);
 b(0,.758,0,17.174,.162,6.461,cream);
 b(0,1.907,0,14,2.244,5.715,cream);
 b(0,3.044,0,15.25,.227,6.672,slate);
 b(-3.33,4.088,0,6.911,1.981,4.751,wood);
 for(const s of both){
  for(let i=0;i<7;i++)b(5.934-1.537*i,2.175,2.88*s,1.271,.872,.191,ink);
  h.rod([-5.136,2.259,s*2.845],[-5.136,2.259,s*2.993],.523,jade,'paint',16);
  for(let j=-2;j<=2;j++)b(-3.33+j*1.279,4.174,2.409*s,1.127,.797,.174,night?0xffcd7b:cream,night?'glow':'paint');
 }
 b(-3.33,5.216,0,7.612,.279,5.364,slate);
 b(-3.33,5.395,0,7.381,.143,4.223,stone);
}
export function gardenFeature(h,q,night){
 if(q.key==='chapel')return chapel(h,night);
 if(q.key==='tower')return tower(h,night);
 if(q.key==='boat')return waterHouse(h,night);
 if(q.key==='pavilion')return pavilion(h,night);
 const school=q.key==='school',half=q.w/2,deep=q.d/2,H=q.h-3.23;
 h.box(0,H/2-.052,0,q.w,H+.104,q.d,cream);
 sides(h,[[-half,-deep],[half,-deep],[half,deep],[-half,deep]],(w,k)=>{
  const count=Math.floor(w.length/3.111),levels=q.key==='study'?2:3;
  for(let j=0;j<count;j++){
   const x=((j+.5)/count-.5)*w.length;
   w.box(x-1.254,H*.5,.125,.164,H,.222,wood);
   for(let l=0;l<levels;l++){
    if(k===2&&j===Math.floor(count/2)&&!l)door(w,x,2.82,.05,2.427);
    else glass(w,x,H*(l+.566)/levels,.083,1.738,1.91,night&&((j+k*3+l)%5===1),4);
   }
  }
  for(let j=1;j<=levels;j++)w.box(0,H*j/levels,.047,w.length,.304,.512,school?brick:wood);
 });
 eaves(h,0,H-.139,0,half+1.263,deep+1.371,3.369);
 if(school)return;
 h.box(0,3.171,deep+.851,q.w, .228,2.313,slate);
 for(let x=2;x<half;x+=3.477)for(const s of both){
  h.cyl(s*x,1.519,deep+1.652,.131,3.223,red);
  if(x<4)lantern(h,s*x,2.521,deep+2.106,night);
 }
}
function boundary(h,plots,solid){
 for(const {x,z,w,h:y,a,b,angle,privateWall} of plots.westEnd.walls){
  if(privateWall!==solid)continue;
  const pillar=(u,Y,W,H,D,c)=>h.box(x+a*u,Y,z+b*u,W,H,D,c,'paint',angle);
  pillar(-w/2,y*.5-.054,.516,y+.139,.518,solid?cream:brick);
  pillar(-w/2,y,.683,.148,.68,slate);
  if(solid){
   pillar(0,1.111,w,2.489,.339,0xcabc9b);
   pillar(0,.225,w,.621,.395,stone);
   pillar(0,2.351,w,.218,.656,slate);
  }else{
   pillar(0,.152,w,.563,.348,stone);
   for(const y of [.617,1.512])pillar(0,y,w,.064,.077,ink);
   for(let j=1;j<14;j++)pillar(w*(j/14-.5),1.067,.039,1.254,.044,ink);
  }
 }
}
function burialGround(h,plots){
 boundary(h,plots,false);
 const b=h.box;
 for(const {x,z,seed:i,h:y} of plots.westEnd.markers){
  const c=[0xa9a79c,0xd2cdbc,0x81817a,0x89877e,0x777669][i%5];
  b(x,.052,z,1.389,.273,.741,c,'paint',.199);
  if(i%11===0){
   b(x,.621,z,.708,1.132,.603,stone,'paint',.199);
   h.cyl(x,1.071+(y-1.071)/2,z,.492,y-1.071,c,'paint',4,.296);
  }else if(i%3===0){
   b(x,y/2,z,.179,y,.178,c,'paint',.199);
   b(x,y*.734,z,.981,.146,.177,c,'paint',.199);
  }else{
   b(x,y*.478,z,.892,y*.918,.308,c,'paint',.199);
   h.ball(x,y*.89,z,.45,.18,.147,c,'paint',7);
  }
  if(i%8===5){
   const X=x+1.893,Z=z-.449;
   h.cyl(X,1.241,Z,.164,2.657,wood,'paint',6);
   h.ball(X,3.372,Z,1.024,2.962,1.016,0x253d28,'paint',7);
   h.ball(X,5.36,Z,.624,2.051,.683,0x344a2c,'paint',7);
  }
 }
}
function crossings(h,plots){
 boundary(h,plots,true);
 const b=h.box;
 for(const [x,z,X,Z] of gardenSpans){
  const n=Math.hypot(X-x,Z-z),u=(X-x)/n,v=(Z-z)/n,yaw=Math.atan2(-v,u);
  const pt=(d,y,w)=>[x+u*d-v*w,y,z+v*d+u*w];
  for(let j=0;j<n*3;j++)b(...pt((j+.5)/3,-.088,0),.323,.119,3.987,j%4===0?0x81624b:0x96735a,'paint',yaw);
  for(const s of both){
   for(let j=0;j<=n/2;j++)b(...pt(2*j,.418,1.871*s),.167,1.043,.169,wood);
   for(const y of [.356,.749,.88])b(...pt(n/2,y,1.871*s),n,.081,.082,y>.8?red:wood,'paint',yaw);
  }
 }
 for(const edge of westernWater){
  for(let j=0;j<edge.length;j+=2){
   const k=(j+2)%edge.length,x=edge[j],z=edge[j+1],dx=edge[k]-x,dz=edge[k+1]-z;
   const n=Math.ceil(Math.hypot(dx,dz)/1.814);
   for(let i=0;i<n;i++){
    const u=x+dx*i/n,v=z+dz*i/n;
    if(gardenSpans.some(([a,b,A,B])=>u>=Math.min(a,A)-2.471&&u<=Math.max(a,A)+2.471&&v>=Math.min(b,B)-2.471&&v<=Math.max(b,B)+2.471))continue;
    const y=Math.sin(i*6.823+j*.11);
    if(i%6===3){
     for(let t=0;t<7;t++){
      const c=Math.cos(t*2.166),s=Math.sin(t*2.166);
      h.rod([u+.75*c,-.086,v+.75*s],[u+c,.52+.169*y+.324*s,v+s],.05,t%2?0x5c6b36:0x71763d,'paint',5,.01);
     }
    }
    h.ball(u,-.142,v,1.117+.156*y,.358+.171*y,1.094-.186*y,i%3===1?0x666249:0x827b67,'paint',6);
   }
  }
 }
 for(const [x,z] of [[-4583,-154],[-4592,-109],[-4638,-90],[-4623,80],[-4556,-186],[-4662,-139]]){
  for(let i=0;i<17;i++){
   const a=i*2.401,r=Math.sqrt(i)*1.238;
   h.ball(x+r*Math.cos(a),1.057,z+r*Math.sin(a),1.338,4.335-r*.465+Math.sin(a),1.597,i%2?0x797766:0x666555,'paint',6);
  }
 }
}
export function gardenWorks(scene,plots){
 const sites=[[-4580,-94,crossings,'爱俪园 · 池岸'],[-5109,201,burialGround,'静安寺路公墓 · 碑林']];
 return (x,z)=>{
  for(const site of sites){
   const show=(x-site[0])**2+(z-site[1])**2<524**2;
   if(show&&!site.root){
    const h=kit();
    site[2](h,plots);site.root=finish(h,site[3]);scene.add(site.root);
   }
   if(site.root)site.root.visible=show;
  }
 };
}
