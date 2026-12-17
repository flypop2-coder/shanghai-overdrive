import * as T from 'three';
import {random} from './network.js';

const white=0xffffff,up=new T.Vector3(0,1,0);
export function illustration(w,h,paint){
 const el=document.createElement('canvas');el.width=w;el.height=h;
 paint(el.getContext('2d'),w,h);
 const t=new T.CanvasTexture(el);
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function grain(kind){
 const rng=random(1936);
 const tex=illustration(256,256,(c,w,h)=>{
  const image=c.createImageData(w,h);
  for(let i=0;i<w*h;i++){
   const x=i%w,y=i>>8;
   const wave=Math.sin(.054*x+y*.023)+Math.sin(y*.09-x*.044);
   const base=kind==='wood'?233+7*Math.cos(.78*y+wave*2.5)+5*Math.cos(.2*y+wave)
    :kind==='marble'?242-23*Math.pow(.5+.5*Math.sin(wave*2+.058*(y+x)+Math.sin(.12*x)*.27),12)
    :kind==='metal'?242+4*Math.sin(y*7):239+(x%2?1:-1)*5;
   const shade=base+(rng()-.5)*16;
   image.data.set([shade,shade,shade,255],4*i);
  }
  c.putImageData(image,0,0);
 });
 tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex;
}
function surface(kind){
 if(kind==='glow')return new T.MeshBasicMaterial({toneMapped:false});
 const metal=kind==='metal',mirror=kind==='mirror',glass=kind==='glass';
 const map=typeof document!=='undefined'&&['wood','velvet','marble','metal'].includes(kind)?grain(kind):null;
 return new T.MeshStandardMaterial({
  map,roughness:({paint:.82,metal:.31,wood:.48,marble:.32,velvet:.96,glass:.19,mirror:.23})[kind]??.62,
  metalness:metal?.49:mirror?.52:glass?.16:.025,
  transparent:glass,depthWrite:!glass,opacity:glass?.28:1,
 });
}

export function hall(surfaces=new Map()){
 const root=new T.Group(),animations=[],solids=[],actors=[],actions=[];
 const batches=new Map(),quads=new Map(),labels=new Map();
 const transform=new T.Object3D(),colour=new T.Color(),temp=new T.Vector3();
 function mat(kind){
  if(!surfaces.has(kind))surfaces.set(kind,surface(kind));
  return surfaces.get(kind);
 }
 function add(shape,kind,make,x,y,z,w,h,d,tint,rotation=0){
  const key=shape+':'+kind;
  if(!batches.has(key))batches.set(key,{geo:make(),material:mat(kind),items:[]});
  transform.position.set(x,y,z);
  transform.scale.set(w,h,d);
  if(typeof rotation==='number')transform.rotation.set(0,rotation,0);
  else transform.quaternion.setFromUnitVectors(up,rotation);
  transform.updateMatrix();
  batches.get(key).items.push([transform.matrix.clone(),tint]);
 }
 function cylinder(x,y,z,r,h,color,type,n,end,rot){
  if(r<=0||h<=0)return;
  const taper=Math.round(end/r*100)/100;
  add('cyl'+n+'/'+taper,type,()=>new T.CylinderGeometry(taper,1,1,n),x,y,z,r,h,r,color,rot);
 }
 function finish(){
  for(const [name,{geo,material,items}] of batches){
   const o=new T.InstancedMesh(geo,material,items.length);
   o.name=name;o.receiveShadow=true;
   for(const [i,[matrix,tint]]of items.entries()){o.setMatrixAt(i,matrix);o.setColorAt(i,colour.set(tint));}
   root.add(o);
  }
  batches.clear();
  for(const [kind,q]of quads){
   const g=new T.BufferGeometry();
   for(const [name,source,stride]of [['position',q.p,3],['color',q.c,3],['uv',q.uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(source,stride));
   g.computeVertexNormals();
   const material=mat(kind).clone();material.vertexColors=true;material.side=T.DoubleSide;
   root.add(new T.Mesh(g,material));
  }
  quads.clear();
 }
 return {root,finish,animations,solids,actors,actions,
  animate(fn){animations.push(fn);},
  solid(x,z,w,d){solids.push({x,z,w,d});},
  actor(id,x,z,heading=0,role='idle',floor=0){actors.push({id,x,z,heading,role,floor});},
  action(id,x,z,radius,label,detail=''){actions.push({id,x,z,radius,label,detail});},
  lamp(x,y,z,tint,power,range){
   const lamp=new T.PointLight(tint,power,range,1.84);lamp.position.set(x,y,z);root.add(lamp);
  },
  box(x,y,z,w,h,d,tint,kind='paint',yaw=0){
   add('box',kind,()=>new T.BoxGeometry(),x,y,z,w,h,d,tint,yaw);
  },
  ball(x,y,z,w,h,d,tint,kind='paint',n=10){
   add('ball'+n,kind,()=>new T.SphereGeometry(1,n,Math.max(4,n>>1)),x,y,z,w,h,d,tint);
  },
  cyl(x,y,z,r,h,tint,kind='paint',n=16,end=r){cylinder(x,y,z,r,h,tint,kind,n,end,0);},
  rod(a,b,r,tint,kind='paint',n=8,end=r){
   temp.fromArray(b).sub(new T.Vector3(...a));
   const len=temp.length();
   cylinder((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,tint,kind,n,end,temp.normalize());
  },
  quad(a,b,c,d,tint,kind='paint'){
   if(!quads.has(kind))quads.set(kind,{p:[],c:[],uv:[]});
   const q=quads.get(kind);
   for(const v of [a,b,c,a,c,d]){
    q.p.push(...v);colour.set(tint);q.c.push(colour.r,colour.g,colour.b);
   }
   q.uv.push(0,0,1,0,1,1,0,0,1,1,0,1);
  },
  sign(x,y,z,w,h,text,fg,bg,yaw=0){
   const key=[text,fg,bg,w/h].join(':');
   if(!labels.has(key)){
    const map=illustration(Math.min(1536,Math.max(128,Math.round(144*w/h))),144,(c,W,H)=>{
     if(bg!=null){c.fillStyle=colour.set(bg).getStyle();c.fillRect(0,0,W,H);}
     c.fillStyle=colour.set(fg??white).getStyle();
     c.font='bold 98px Georgia, "Songti SC", STSong, "Noto Serif CJK SC", serif';
     c.textAlign='center';c.textBaseline='middle';c.fillText(text,W*.5,H*.53,W*.96);
    });
    labels.set(key,new T.MeshBasicMaterial({map,transparent:bg==null,toneMapped:false,alphaTest:.05}));
   }
   const mesh=new T.Mesh(new T.PlaneGeometry(w,h),labels.get(key));
   mesh.name=text;mesh.position.set(x,y,z);mesh.rotation.y=yaw;root.add(mesh);
  },
 };
}
