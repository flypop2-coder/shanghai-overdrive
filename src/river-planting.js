import * as T from 'three';
import {Batch,WHITE} from './city-geometry.js';

// A cutout leaf pattern breaks up the silhouette of each cluster. Generate
// once per streamed garden and mipmap it to avoid shimmer at driving speeds.
function leafPattern(){
  if(typeof document==='undefined')return null;
  const el=document.createElement('canvas');el.width=el.height=256;
  const ctx=el.getContext('2d');
  let state=15401;
  const random=()=>((state=state*16807%2147483647)/2147483647);
  for(let i=0;i<1670;i++){
    const x=random()*256,y=random()*256;
    const theta=random()*Math.PI*2,shade=100+Math.round(random()*150);
    const r=4+random()*8;
    ctx.fillStyle='rgb('+shade+','+Math.min(255,shade+6)+','+(shade-8)+')';
    for(const u of x<12?[x,x+256]:x>244?[x,x-256]:[x]){
      for(const v of y<12?[y,y+256]:y>244?[y,y-256]:[y]){
        ctx.beginPath();ctx.ellipse(u,v,r,.41*r,theta,0,2*Math.PI);ctx.fill();
      }
    }
  }
  const map=new T.CanvasTexture(el);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

// One batch for the foliage, one for the corollas. Distribute the same
// stems in every lighting mode and after a neighbourhood has streamed out.
export function planting(seed=48876367){
  const shrubs=[],flowers=[];
  function rand(){seed=seed*16807%2147483647;return seed/2147483647;}
  const leaf=(p,y,r,h,col,width=r)=>shrubs.push([p[0],y,p[1],r,h,width,rand()*Math.PI,0,col]);
  const bloom=(p,y,r,col,tilt=rand()*1.16)=>flowers.push([p[0],y,p[1],r,r,r,rand()*Math.PI*2,tilt,col]);
  function install(model,prefix=''){
    const {group,release}=model;
    const mats=[];
    function place(name,geo,samples){
      if(!samples.length){geo.dispose();return;}
      const mat=new T.MeshLambertMaterial({side:T.DoubleSide});
      mats.push(mat);
      const mesh=new T.InstancedMesh(geo,mat,samples.length);
      const tr=new T.Object3D(),tint=new T.Color();
      samples.forEach(([x,y,z,w,h,d,a,b,col],i)=>{
        tr.position.set(x,y,z);tr.scale.set(w,h,d);
        tr.rotation.set(b,a,0,'YXZ');tr.updateMatrix();
        mesh.setMatrixAt(i,tr.matrix);mesh.setColorAt(i,tint.setHex(col));
      });
      mesh.name=prefix+name;mesh.receiveShadow=true;
      mesh.computeBoundingSphere();group.add(mesh);
    }
    const hedge=new T.IcosahedronGeometry(1,shrubs.length<1800?1:0);
    const leaves=leafPattern();
    const p=hedge.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const f=.98+.103*Math.cos(21*x+6*y+11*z);
      p.setXYZ(i,x*f,y*f,z*f);
    }
    // Keep the smooth radial normals through the small surface irregularities.
    place('绿篱与叶簇',hedge,shrubs);
    if(leaves&&shrubs.length){
      const m=mats[0];
      m.map=leaves;m.alphaTest=.38;
    }
    if(flowers.length){
      const b=new Batch();
      const pt=(t,r,h)=>[Math.cos(t)*r,h,Math.sin(t)*r];
      for(let i=0;i<6;i++){
        const t=i*Math.PI/3,low=pt(t,.06,0);
        const rim=pt(t,1,.44+.16*Math.cos(i*4.21));
        const l=pt(t-.52,.73,.27),r=pt(t+.52,.73,.27);
        b.tri(low,l,rim,WHITE);b.tri(low,rim,r,[.86,.77,.81]);
        b.tri(pt(t,.05,.42),l,r,[1,.77,.38]);
      }
      const g=new T.BufferGeometry();
      for(const [key,arr] of [['position',b.p],['color',b.c]])g.setAttribute(key,new T.Float32BufferAttribute(arr,3));
      g.computeVertexNormals();
      place('花簇',g,flowers);
      mats.at(-1).vertexColors=true;
    }
    model.release=()=>{for(const m of mats)m.dispose();leaves?.dispose();release();};
    return night=>{
      for(const [i,m] of mats.entries()){
        m.emissive.setHex(night?(i?0x5a2926:0x0a180a):0);
        m.color.setScalar((night?.91:1)*(i===0&&leaves?1.66:1));
      }
    };
  }
  return {rand,leaf,bloom,install};
}

// Cull garden detail by small patches while retaining one instanced draw.
// Matrix and tint move together. Reuse the allocated buffers, with the
// original full bounds, so a previously hidden patch can always reappear.
export function plantPatches(mesh,reach,size=38){
  const transform=mesh.instanceMatrix,tint=mesh.instanceColor;
  const matrices=transform.array.slice(),colors=tint.array.slice(),cells=new Map();
  transform.setUsage(T.DynamicDrawUsage);
  tint.setUsage(T.DynamicDrawUsage);
  for(let i=0;i<mesh.count;i++){
    const x=matrices[16*i+12],z=matrices[16*i+14];
    const u=Math.floor(x/size),v=Math.floor(z/size),key=u+','+v;
    let cell=cells.get(key);
    if(!cell)cells.set(key,cell={x:(u+.5)*size,z:(v+.5)*size,indices:[]});
    cell.indices.push(i);
  }
  return (x,y,z)=>{
    let changed=false;
    for(const c of cells.values()){
      const distance=Math.hypot(Math.max(Math.abs(x-c.x)-size/2,0),y,Math.max(Math.abs(z-c.z)-size/2,0));
      const visible=distance<reach+(c.visible?size*.27:0);
      if(visible===c.visible)continue;
      c.visible=visible;
      changed=true;
    }
    if(!changed)return;
    let n=0;
    for(const c of cells.values()){
      if(!c.visible)continue;
      for(const i of c.indices){
        for(let j=0;j<16;j++)transform.array[16*n+j]=matrices[16*i+j];
        for(let j=0;j<3;j++)tint.array[3*n+j]=colors[3*i+j];
        n++;
      }
    }
    mesh.visible=!!n;
    mesh.count=n;
    if(!n)return;
    for(const attr of [transform,tint]){
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,n*attr.itemSize);
      attr.needsUpdate=true;
    }
  };
}
