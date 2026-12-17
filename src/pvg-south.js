import * as T from 'three';
import { Batch, flat, meshInto, linear } from './city-geometry.js';
import { mapAsset } from './course.js';

const wall=linear(0xd0d4d2), frame=linear(0xa8b3b7), jamb=linear(0x687478);
const concrete=linear(0xaaa9a1), workDeck=linear(0x9c9d93), soil=linear(0x938877);
const steel=linear(0x727e81), red=linear(0xb44d33), craneSteel=linear(0xd9a04f);
const ground=.18;
function beam(batch,a,b,width,color) {
  const dir=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
  const up=Math.abs(dir.y)>.94 ? new T.Vector3(1,0,0) : new T.Vector3(0,1,0);
  const u=dir.clone().cross(up).normalize().multiplyScalar(width/2),v=dir.clone().cross(u);
  const corners=p=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([s,t])=>p.map((n,i)=>n+s*u.getComponent(i)+t*v.getComponent(i)));
  const p=corners(a),q=corners(b);
  for(let i=0;i<4;i++)batch.quad(p[i],p[(i+1)%4],q[(i+1)%4],q[i],color);
}
function hangar(item,mat,glassMat) {
  const group=new T.Group(), shell=new Batch(), glass=new Batch();
  group.name=item.name;
  const {ring,front,height,doors}=item, a=ring[front], b=ring[(front+1)%ring.length];
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]), dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length;
  const avg=ring.reduce((p,q)=>p.map((n,i)=>n+q[i]/ring.length),[0,0]);
  const sign=Math.sign((avg[0]-a[0])*(-dz)+(avg[1]-a[1])*dx);
  const at=(u,v,h)=>[a[0]+u*dx-v*dz*sign,h,a[1]+u*dz+v*dx*sign];
  const face=(batch,l,r,lo,hi,v,col)=>batch.quad(at(l,v,lo),at(r,v,lo),at(r,v,hi),at(l,v,hi),col);
  for(let i=0;i<ring.length;i++){
    if(i===front)continue;
    const [x,z]=ring[i],[xx,zz]=ring[(i+1)%ring.length];
    shell.quad([x,ground,z],[xx,ground,zz],[xx,height,zz],[x,height,z],wall);
  }
  flat(shell,ring,height,wall);
  // The deep head rail conceals the top of each independently sliding door.
  face(shell,0,length,ground,2,0,jamb);face(shell,0,length,height*.76,height,0,wall);
  const leaf=length/doors, glazed=linear(item.id===1447988739?0x667a80:0x637d85);
  for(let i=0;i<doors;i++){
    const l=i*leaf,r=(i+1)*leaf;
    face(glass,l,r,2,height*.76,.15,glazed);face(shell,l,l+.44,2,height*.76,-.02,wall);
    for(let j=1;j<5;j++)face(shell,l+leaf*j/5,l+leaf*j/5+.14,2,height*.76,-.02,frame);
  }
  for(let z=4.6;z<height*.76;z+=4.7)face(shell,0,length,z,z+.22,-.03,frame);
  const depth=Math.max(...ring.map(([x,z])=>sign*(-dz*(x-a[0])+dx*(z-a[1]))));
  const span=depth*.67;
  // Long roof arrays and pale maintenance aisles are visible from above.
  for(let i=0;i<Math.floor(length/17)-1;i++){
    const u=7+17*i;
    for(let v=7;v+8<span;v+=10) shell.quad(at(u,v,height+.08),at(u+15,v,height+.08),
      at(u+15,v+8,height+.08),at(u,v+8,height+.08),linear(item.id===1447988739?0x39494c:0xafbdbe));
  }
  meshInto(group,shell,mat);meshInto(group,glass,glassMat);
  return group;
}

// Site and incomplete deck contours traced on the 2026 municipal orthoimage.
// Local orthophoto sample origin and square metres per pixel are recorded here
// so that updates can be registered to the same Shanghai survey coordinates.
const world=(x,z)=>[28811.0823+2.55*x,10396.7325+2.55*z];
const slab=(batch,outline,h,tint)=>flat(batch,outline.map(p=>world(...p)),h,tint);
function worksite(mat) {
  const group=new T.Group(), batch=new Batch();
  group.name='浦东机场四期 · T3 在建航站区';
  slab(batch,[[406,196],[627,143],[681,178],[743,342],[749,414],[778,492],[831,546],[875,621],[838,686],[708,729],[675,764],[549,795],[511,715],[483,601],[478,498],[439,385]],ground+.03,soil);
  const road=(points,width,h)=>{
    for(let i=1;i<points.length;i++){
      const a=world(...points[i-1]),b=world(...points[i]),d=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const nx=-(b[1]-a[1])/d*width/2,nz=(b[0]-a[0])/d*width/2;
      const rim=(p,sign,y)=>[p[0]+sign*nx,y,p[1]+sign*nz];
      batch.quad(rim(a,1,h),rim(b,1,h),rim(b,-1,h),rim(a,-1,h),concrete);
      for(const side of [-1,1])batch.quad(rim(a,side,h),rim(b,side,h),rim(b,side,h-1.4),rim(a,side,h-1.4),frame);
      beam(batch,[a[0],ground,a[1]],[a[0],h,a[1]],2.8,concrete);
    }
  };
  road([[509,531],[499,482],[498,449],[507,424],[526,409],[552,400],[583,393],[619,391],[637,400],[652,419],[661,448],[678,513]],13,12);
  road([[546,537],[536,498],[529,463],[534,448],[549,435],[579,424],[608,420],[625,428],[637,448],[645,484]],12,12);
  road([[596,743],[579,695],[581,668],[594,641],[617,626],[653,615],[679,613],[697,623],[711,643],[729,701]],14,11);
  road([[624,733],[609,685],[615,660],[633,645],[662,635],[683,642],[695,667],[709,708]],13,11);
  // North domestic and south international halls share a central interchange.
  const roof=(cx,cz,halfW,halfD,covered)=>{
    const [x,z]=world(cx,cz);
    const pt=(u,v,h)=>[x+.952*u+.306*v,h,z-.306*u+.952*v];
    const top=(u,v)=>27+11*(1-(u/halfW)**2)+6*Math.abs(v/halfD);
    const n=20,m=8;
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const u=-halfW+2*halfW*i/n,v=-halfD+2*halfD*j/m,du=2*halfW/n,dv=2*halfD/m;
      const edge=a=>1-.32*(1-Math.abs(a/halfW));
      const pos=(a,b,h)=>pt(a,b*edge(a),h);
      const P=(a,b)=>pos(a,b,top(a,b));
      beam(batch,P(u,v),P(u+du,v),.55,steel);
      beam(batch,P(u,v),P(u,v+dv),.52,steel);
      if((i+j)%2===0)beam(batch,P(u,v),P(u+du,v+dv),.34,frame);
      batch.quad(pos(u,v,10),pos(u+du,v,10),pos(u+du,v+dv,10),pos(u,v+dv,10),workDeck);
      if(i%2===0 && j%2===0)beam(batch,pos(u,v,ground),P(u,v),1.65,concrete);
      if(covered && Math.abs(u)>.22*halfW && j>0 && j<m-1)
        batch.quad(P(u,v),P(u+du,v),P(u+du,v+dv),P(u,v+dv),wall);
    }
  };
  roof(549,326,213,76,false);roof(637,563,223,76,true);
  for(const [ix,iz,h,turn] of [[704,551,62,1.9],[546,585,54,.4],[473,317,50,-.6]]){
    const [x,z]=world(ix,iz),along=(d,y)=>[x+Math.cos(turn)*d,y,z+Math.sin(turn)*d];
    for(const [dx,dz] of [[-1,-1],[-1,1],[1,-1],[1,1]])
      beam(batch,[x+dx,ground,z+dz],[x+dx,h,z+dz],.35,craneSteel);
    for(let y=1;y<h-2;y+=4)beam(batch,[x-1,y,z-1],[x+1,y+4,z-1],.25,red);
    beam(batch,along(-14,h),along(55,h),.75,craneSteel);
    beam(batch,along(-14,h),along(0,h+9),.3,steel);
    beam(batch,along(0,h+9),along(47,h),.3,steel);
  }
  meshInto(group,batch,mat);return group;
}
export async function createPvgSouth({night}){
  const response=await fetch(mapAsset('assets/routes/pudong-airport/south-survey.json'));
  if(!response.ok)throw Error('浦东机场南区建筑读取失败');
  const {hangars}=await response.json();
  const root=new T.Group(), material=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide}),
    glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.45,metalness:.2,side:T.DoubleSide});
  for(const h of hangars)root.add(hangar(h,material,glass));
  root.add(worksite(material));
  root.userData.setNight=on=>{
    glass.emissive.setHex(on?0x343a37:0);
    glass.roughness = on ? .45 : .19;
    glass.metalness = on ? .2 : .34;
  };
  root.userData.setNight(night);
  return root;
}
