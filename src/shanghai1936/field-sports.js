import * as T from 'three';
import {Part} from './era-vehicles.js';
const cream=0xe2d9bd,white=0xf1e7ca,shoe=0x372d24,leather=0x844326,skin=0xba7750;
function sportsman(parent,x,z,angle,role,k=0){
 const root=new T.Group();root.position.set(x,.046,z);root.rotation.y=angle;parent.add(root);
 const p=new Part(),jersey=role==='football'?(k%2?0x90352b:0x273e4f):cream;
 const cap=k%3===1?0x1e4137:cream;
 p.rod([0,.865,0],[0,1.383,.048],.159,jersey,.217,10);
 p.rod([0,1.39,.043],[0,1.535,.046],.069,skin);
 p.ball(0,1.595,.071,.109,.144,.112,skin);
 p.ball(0,1.671,.046,.123,.103,.131,shoe);
 if(role!=='football'){
  p.ball(0,1.715,.05,.133,.088,.144,cap);
  p.ball(0,1.699,.093,.161,.021,role==='tennis'?.196:.209,cap);
 }
 p.rod([0,.967,0],[0,.995,0],.171,role==='football'?shoe:cap);
 for(const s of [-1,1]){
  const a=s*.106,b=s*.19;
  p.rod([a,.898,0],[b,.472,.057+s*.125],.104,role==='football'?shoe:white,.083);
  p.rod([b,.473,.057+s*.125],[s*.218,.093,-.081+s*.183],.084,role==='football'?jersey:cream,.064);
  p.ball(s*.218,.062,-.024+s*.183,.079,.071,.149,shoe);
  if(s===1&&role!=='football')continue;
  p.rod([b,1.364,.033],[.27*s,1.114,.091],.074,jersey);
  p.rod([.27*s,1.114,.091],[s*.201,.941,.273],.05,skin);
 }
 p.attach(root);
 if(role==='football')return {root};
 const arm=new Part();
 arm.rod([0,0,0],[.063,-.258,.008],.069,cream);
 arm.rod([.063,-.258,.008],[-.022,-.473,.262],.048,skin);
 arm.ball(-.022,-.483,.261,.061,.055,.067,skin);
 if(role==='tennis'){
  arm.rod([0,-.486,.235],[0,-.543,.71],.018,leather);
  for(let i=0;i<20;i++){
   const pt=t=>[.143*Math.sin(t*Math.PI/10),-.542,.805+.185*Math.cos(t*Math.PI/10)];
   arm.rod(pt(i),pt(i+1),.016,leather);
  }
  for(let i=-3;i<=3;i++)arm.rod([i*.03,-.546,.68],[i*.03,-.546,.93],.005,cream);
 }else if(role==='bat'){
  arm.rod([0,-.442,.261],[0,-.73,.3],.022,leather);
  arm.rod([0,-.726,.299],[0,-1.283,.368],.068,0xca9957,.073);
 }
 const pivot=arm.attach(root);pivot.position.set(.184,1.358,.04);
 return {root,pivot};
}
function ball(parent,color,r){
 const mesh=new T.Mesh(new T.SphereGeometry(r,9,7),new T.MeshLambertMaterial({color}));
 mesh.castShadow=true;parent.add(mesh);return mesh;
}
// Short practice sequences are independent of the race itself.
export function recreationPlayers(parent){
 const root=new T.Group();parent.add(root);
 const pi=Math.PI;
 const bat=sportsman(root,-96.61,252.19,pi/2,'bat');
 const bowl=sportsman(root,-78.24,251.83,-pi/2,'bowl',1);
 for(const [x,z]of [[-101.16,252],[-104,248],[-84,267],[-91,233],[-65,255],[-107,269],[-121,258]])
  sportsman(root,x,z,Math.atan2(-96-x,252-z),'field',1);
 const red=ball(root,0x942e22,.059);
 const tennis=[];
 for(const j of [-22,0,22]){
  const x=-291+j;
  tennis.push({x,near:sportsman(root,x,177,pi,'tennis',1),far:sportsman(root,x,157,0,'tennis'),lob:ball(root,white,.063)});
 }
 for(let i=0;i<13;i++){
  const x=-305+(i%7)*11,z=331+14*Math.sin(i*2.21);
  sportsman(root,x,z,Math.atan2(-275-x,331-z),'football',i);
 }
 ball(root,leather,.132).position.set(-276,.196,331);
 return (u,v,t,on)=>{
  root.visible=on&&u<68&&v>75&&v<480;
  if(!root.visible)return;
  const time=t%6.9;
  bowl.pivot.rotation.x=time<1?-time*pi:time<1.39?-pi-(time-1)*pi/.39:0;
  bat.pivot.rotation.x=.12-1.83*Math.exp(-(((time-2.143)/.156)**2));
  red.visible=time>=1&&time<3.82;
  if(time<1.97){
   const a=(time-1)/.97;
   red.position.set(-78.3-17.74*a,.119+2.02*(1-a)**2,252);
  }else{
   const a=(time-1.97)/1.85;
   red.position.set(-96.04+16.25*a,.145+3.9*a*(1-a),252+14.98*a);
  }
  for(const {x,near,far,lob}of tennis){
   const s=(t+x*.8+250)%3.28/1.64,k=s<1?s:2-s;
   const move=1.74*Math.cos(t*.63+x);
   near.root.position.x=x+move;far.root.position.x=x-move;
   near.pivot.rotation.x=-.38-.91*Math.cos(Math.PI*s)**7;
   far.pivot.rotation.x=-.38+.91*Math.cos(Math.PI*s)**7;
   lob.position.set(x+(move-.29)*(1-2*k),1.065+3.42*k*(1-k),176.23-k*18.46);
  }
 };
}

// A passing drill in the Hongkew recreation ground. Reuse the period kit
// and keep the small moving group separate from the static park batch.
export function practice(root,x,z){
 const positions=[[-17,26],[15,12],[8,-26],[-16,-10],[19,18],[-8,-33],[-22,7],[11,34]];
 const team=positions.map(([a,b],i)=>sportsman(root,x+a,z+b,Math.atan2(-a,-b),'football',i).root);
 const soccer=ball(root,leather,.113);
 return t=>{
  const f=t/3.43,k=Math.floor(f)%positions.length,u=f%1;
  const start=positions[(k*3)%positions.length],end=positions[((k+1)*3)%positions.length];
  const d=Math.min(1,u*1.18),s=d*(1.36-.36*d);
  const X=start[0]*(1-s)+end[0]*s,Z=start[1]*(1-s)+end[1]*s;
  soccer.position.set(x+X,.134+(d<.73?d*(.73-d)*2.793:(d-.73)*(1-d)*4.14),z+Z);
  for(let i=0;i<team.length;i++){
   const [A,B]=positions[i],player=team[i];
   player.rotation.y=Math.atan2(X-A*.978,Z-B*.978);
   player.position.y=.009+.012*Math.cos(4*t+i);
  }
 };
}
