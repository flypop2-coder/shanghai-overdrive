import * as T from 'three';
// A single palette of repeated limbs. Feet are posed in enclosure
// coordinates and the elbows and hocks fold on opposite sides of the leg.
// Only active animals write transforms when close to the player.
const pi=Math.PI,cream=0xf7e5c1,black=0x221c1a,bark=0x4f3421,white=0xebede5;
const pens=[
 [-116.43,19.91,'bear'],[-106.54,19.92,'tiger'],[-96.76,19.91,'lion'],[-86.77,19.49,'leopard'],
 [-26.71,46.42,'doe'],[-21.53,46.69,'stag'],[-16.18,46.27,'doe'],[-11.04,46.37,'stag']
];
export function stock(group,exhibit){
 const animals=new T.Group(),up=new T.Vector3(0,1,0);
 group.add(animals);
 const matrix=new T.Matrix4(),p=new T.Vector3(),s=new T.Vector3(),rot=new T.Quaternion(),delta=new T.Vector3();
 const paint=new T.Color(),mat=new T.MeshLambertMaterial(),mesh=new T.InstancedMesh(new T.SphereGeometry(1,12,9),mat,1490);
 mesh.name=exhibit?'兆丰公园 · 动物园':'市立动物园 · 兽棚、鹿棚与鸟亭';mesh.frustumCulled=false;
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.castShadow=mesh.receiveShadow=true;animals.add(mesh);
 let written=0,baseX=0,baseZ=0,A=1,B=0,halfSin=0,halfCos=1;
 const origin=(x,z,a)=>{baseX=x;baseZ=z;A=Math.cos(a);B=Math.sin(a);halfSin=Math.sin(a*.5);halfCos=Math.cos(a*.5);};
 function part(x,y,z,w,h,d,tint,tilt){
  p.set(baseX+A*x+B*z,y,baseZ-B*x+A*z);
  s.set(w,h,d);
  if(tilt)rot.setFromUnitVectors(up,tilt);
  else rot.set(0,halfSin,0,halfCos);
  matrix.compose(p,rot,s);
  mesh.setMatrixAt(written,matrix);mesh.setColorAt(written++,paint.setHex(tint));
 }
 function bone(x,y,z,X,Y,Z,r,tint){
  delta.set(A*(X-x)+B*(Z-z),Y-y,A*(Z-z)-B*(X-x));
  const l=delta.length();
  part((x+X)*.5,(y+Y)*.5,(z+Z)*.5,r,l*.546+r*.53,r,tint,delta.normalize());
 }
 function beast(x,z,kind,t,id){
  const deer=kind==='stag'||kind==='doe',bear=kind==='bear',cat=!deer&&!bear;
  const coat=deer?0xad7241:bear?0x392923:kind==='tiger'?0xd67e2a:kind==='lion'?0xc59351:0xbc945a;
  const pace=t*.371+1.822*id,r=deer?.851:2.259;
  const step=Math.sin(pace),a=r*Math.cos(pace),b=.757*Math.sin(pace);
  const stride=deer?.106:.216,cycle=pace*(deer?14:26),y=(deer?.906:.717)+.019*Math.cos(cycle*2);
  origin(x+a,z+b,Math.atan2(-r*step,.757*Math.cos(pace)));
  const W=deer?.184:bear?.371:.269,L=deer?.427:.584;
  part(0,y,0,W,bear?.424:W*1.134,L*1.451,coat);
  part(0,y-.136,.092,W*.88,W*.638,L*.905,deer?0xdab580:bear?coat:cream);
  for(const side of [-1,1]){
   part(0,y+.023,side*L*.838,W*.976,W*1.124,W*1.2,coat);
   for(const end of [-1,1]){
    const theta=cycle+(side===1?pi:0)+(end===1?pi*.67:0),f=Math.sin(theta);
    const X=side*W*.668,Z=end*L*.797,foot=Z+stride*Math.cos(theta),ankle=.013+Math.max(0,f)*.105;
    const knee=(foot+Z)*.5-end*.087,heel=(foot+knee)*.5+end*.042;
    bone(X,y,Z,X,y*.51,knee,W*.423,coat);
    bone(X,y*.51,knee,X,y*.254,heel,W*.29,coat);
    bone(X,y*.254,heel,X,ankle+.064,foot,W*.226,coat);
    part(X,ankle+.015,foot+.034,W*.29,.062,W*.453,deer?black:coat);
   }
  }
  const bow=Math.pow(.5+.5*Math.cos(.647*t+id),7),top=deer?y+.495-.548*bow:y+.059-.068*bow;
  const reach=L+.247+(deer?.292*bow:0),R=deer?.137:bear?.269:.225;
  bone(0,y,L*.82,0,top,reach,W*.731,coat);
  if(kind==='lion')part(0,top,reach-.132,.339,.424,.291,0x79502e);
  part(0,top,reach,R,R*.963,R*1.041,coat);
  part(0,top-.081,reach+R*.85,R*.668,R*.579,R*.838,bear?0x85664b:cream);
  part(0,top-.042,reach+R*1.651,R*.289,R*.19,.035,black);
  for(const side of [-1,1]){
   part(side*R*.527,top+.03,reach+R*.868,R*.113,R*.118,R*.086,black);
   part(side*R*.688,top+R*.865,reach-.035,R*.307,deer?.117:R*.32,.061,coat);
   if(kind==='stag'){
    const root=R*.477*side,Y=top+R*.69;
    bone(root,Y,reach,.176*side,Y+.225,reach-.112,.014,0x77563d);
    bone(.176*side,Y+.225,reach-.112,.241*side,Y+.389,reach-.038,.012,bark);
    bone(.176*side,Y+.219,reach-.11,.134*side,Y+.303,reach+.014,.012,bark);
   }
   if(kind==='tiger'||kind==='leopard')for(let j=0;j<10;j++){
    const u=W*side*(.956-.118*Math.cos(j*1.328)),v=(j-4.5)*L*.189;
    if(kind==='tiger')bone(.088*side,y+W*1.033,v-.056,u,y-.043,v+.011,.031,black);
    else for(let i=-1;i<=1;i++)part(W*side*(i?.867:.988),y+i*.148,v,.023,.037,.043,black);
   }
   if(deer)for(let j=0;j<8;j++)part(W*.942*side,y+.038+.062*(j%2),.067*(j-4),.016,.02,.022,cream);
  }
  if(cat)for(let i=0;i<8;i++){
   const d=j=>[.249*Math.sin(phase+j*.336),y-.061*j,-.695-.083*j],phase=t*.768+id;
   bone(...d(i),...d(i+1),.042,i===7||kind==='tiger'&&i%2?black:coat);
  }
 }
 function fowl(x,z,t,id){
  const c=id%2?0x13748f:0x285583,y=1.481+.094*Math.sin(t*1.475+id);
  origin(x,z,.793*Math.sin(t*.693+id)+id);
  part(0,y,0,.149,.161,.212,c);
  bone(0,y,.132,0,y+.182,.162,.069,c);
  part(0,y+.222,.186,.08,.083,.089,c);
  part(0,y+.215,.286,.057,.032,.088,0xe2a743);
  for(const k of [-1,1]){
   part(.065*k,y+.229,.226,.019,.019,.022,black);
   part(.104*k,y+.026,-.049,.064,.086,.197,0x36544c);
  }
  if(id%2===0)for(let i=-8;i<=8;i++){
   const a=i*.143,p=.911*Math.sin(a),q=y+.964*Math.cos(a);
   bone(0,y-.076,-.181,p,q,-.228,.056,i%2?0x387857:0x387165);
   part(p,q,-.201,.054,.056,.026,goldFeather);
   part(p,q,-.182,.032,.034,.027,c);
  }
 }
 const goldFeather=0xd8ac5b;
 function pond(t){
  for(let j=0;j<5;j++){
   const a=t*.186+j*1.205,X=-57.78+j*1.871+1.476*Math.sin(a),Z=17.272+.778*Math.cos(a);
   origin(X,Z,Math.atan2(1.476*Math.cos(a),-.778*Math.sin(a)));
   part(0,.028,0,.127,.11,.238,j%2?white:0x8b7969);
   part(0,.162,.165,.081,.085,.089,j%2?white:0x245743);
   part(0,.141,.267,.054,.023,.072,0xecaa47);
   for(const k of [-1,1])part(k*.063,.183,.194,.012,.013,.012,black);
  }
 }
 // All visible animals, down to eye highlights, share one draw call.
 let previous=-1;
 return (u,v,t)=>{
  const dist=exhibit?u*u+v*v:(u+65)**2+(v-34)**2;
  animals.visible=dist<163**2;if(!animals.visible||t===previous||t>previous&&t-previous<(dist>80**2?.102:.025))return;
  previous=t;written=0;
  if(exhibit){
   exhibit.beasts.forEach(([x,z,k],i)=>beast(x,z,k,t,i));
   exhibit.birds.forEach(([x,z],i)=>fowl(x,z,t,i));
  }else{
   pens.forEach(([x,z,k],i)=>beast(x,z,k,t,i));
   fowl(-29.08,31.46,t,0);fowl(-40.26,24.53,t,1);pond(t);
   for(let i=0;i<12;i++){
    const x=(i<6?-119.13:-93.13)+(i%6)*(i<6?3.463:2.83);
    origin(x+.376*Math.sin(i+1.492*t),i<6?40.732:41.449,.961*Math.cos(t*.905+i));
    const fur=i%3===0?cream:0x966748;
    part(0,.136,0,.162,.159,.213,fur);
    part(0,.276,.139,.117,.113,.109,fur);
    for(const s of [-1,1]){
     part(s*.053,.42,.114,.033,.12,.036,fur);part(s*.081,.302,.21,.019,.018,.021,black);
    }
   }
  }
  mesh.count=written;mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
 };
}
