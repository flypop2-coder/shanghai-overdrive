// Distance-based circuits. The footbridge has straight, opposed lanes. A
// curved turnaround at each landing keeps the feet within the railings.
import {campus,bridge,bridgeAt,loc,crossLength,trackRadius,trackStraight} from './jessfield-plan.js';
import {parkDrives} from './jessfield-green.js';
import {gait} from './citizens.js';
const pi=Math.PI;
function trail(points,count,speed,offset=0){
 const legs=[];
 let length=0;
 for(let i=0;i<points.length;i++){
  const {x,z}=points[i],q=points[(i+1)%points.length],dx=q.x-x,dz=q.z-z,L=Math.hypot(dx,dz);
  if(L<.001)continue;
  legs.push({x,z,u:dx/L,v:dz/L,d:length});length+=L;
 }
 function sample(distance){
  const s=(distance%length+length)%length;
  let a=0,b=legs.length;
  while(a+1<b){const i=(a+b)>>1;if(s<legs[i].d)b=i;else a=i;}
  const {x,z,u,v,d}=legs[a];
  return {x:x+(s-d)*u,z:z+(s-d)*v};
 }
 function point(s){
  const {x,z}=sample(s),a=sample(s-.813),b=sample(s+.813);
  return {x:x*.62+.19*(a.x+b.x),z:z*.62+.19*(a.z+b.z)};
 }
 const pose=s=>{
  const {x,z}=point(s),a=point(s-.354),b=point(s+.354);
  return {x,z,heading:Math.atan2(b.x-a.x,b.z-a.z)};
 };
 return {length,count,speed,pose,offset};
}
export function circuits(map){
 const bridgeWalk=[],oval=[],stadium=map.byKey.get('athletic');
 for(const side of [1,-1])for(let j=0;j<=16;j++){
  const a=pi*j/16;
  bridgeWalk.push(bridgeAt((side>0?crossLength+4:-4)+side*.812*Math.sin(a),side*.812*Math.cos(a)));
  oval.push(loc(stadium,(trackRadius+1)*side*Math.cos(a),side*(trackStraight/2+(trackRadius+1)*Math.sin(a))));
 }
 const quad=[[.83,82],[.83,4],[.813,-12],[0,-13],[-.812,-12],[-.83,50],[-.83,82],[0,83]].map(([x,z])=>campus(x,z));
 // Follow the actual garden drives. Substrings are delimited by shared
 // junctions, not indices in the tessellated spline.
 function leg(n,x,z,X,Z){
  const p=parkDrives[n][1],at=(a,b)=>p.findIndex(q=>q.x===a&&q.z===b),i=at(x,z),j=at(X,Z);
  if(i<0||j<0)throw Error('missing Jessfield junction');
  return i<j?p.slice(i,j+1):p.slice(j,i+1).reverse();
 }
 const pond=parkDrives[0][1];
 const pondRing=pond.slice(pond.findIndex(q=>q.x===-7607&&q.z===424));
 const zoo=[...leg(7,-8021,146,-8127,151),...leg(9,-8127,151,-7988,135),...leg(7,-7988,135,-8021,146)];
 return [trail(quad,6,1.127,.091),trail(bridgeWalk,6,1.279,.209),trail(oval,6,3.25,.119),
  trail(pondRing,22,1.134,.023),trail(zoo,9,1.091,.047),trail(parkDrives[6][1],7,1.06,.116),
  trail([...leg(7,-8127,151,-8024,178),...leg(7,-8024,178,-8021,146),...leg(7,-8021,146,-8127,151)],8,1.147,.136)];
}
export function localVisitors(root,map,clone,feet){
 const paths=circuits(map),pool=[];
 return (p,t)=>{
  let n=0;
  if((p.x+7828)**2+(p.z+119)**2<782**2&&(p.alt||0)<62){
   for(const [k,path]of paths.entries()){
    for(let j=0;j<path.count&&n<13;j++){
     const speed=path.speed*(1+.025*(j%3)),d=(path.offset+j/path.count)*path.length+t*speed;
     const {x,z,heading}=path.pose(d),r=(p.x-x)**2+(p.z-z)**2;
     if(r>79**2||r<1.18**2)continue;
     // Keep each visitor's appearance as the camera moves past.
     const id=k===2?[2,5,10][j%3]:(k*3+j*5+7)%16;
     let a=pool.findIndex((o,i)=>i>=n&&o.id===id);
     if(a<0){
      const model=clone('person',id);
      a=pool.length;pool.push({model,id});root.add(model);
     }
     [pool[n],pool[a]]=[pool[a],pool[n]];
     const {model}=pool[n++],y=bridge(x,z)?.y??(k===2?.009:-.049),phase=4.45*d/model.scale.y;
     model.visible=true;model.position.set(x,y+.004,z);model.rotation.y=heading;gait(model,phase,speed);
     if(r<37**2)feet(x,y,z,heading,.31*Math.cos(phase)*model.scale.y,model.userData.legOffset*model.scale.y);
    }
   }
  }
  for(let i=n;i<pool.length;i++)pool[i].model.visible=false;
 };
}
