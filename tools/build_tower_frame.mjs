import {BufferGeometry,BufferAttribute,Float32BufferAttribute,Mesh,MeshStandardMaterial,
  DoubleSide,Color} from 'three';

import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {atria,curtainEnd,modules,braces,exteriorBays} from '../src/shanghai-tower-frame.js';

// Recover the vertical generators of the original survey, including the
// asymmetric sill of the media screen and both returns of the V-strike.
function contours(geometry){
  const {position,uv}=geometry.attributes,lines=new Map();
  for(let i=0;i<position.count;i++){
    const t=uv.getX(i);
    if(!lines.has(t))lines.set(t,[]);
    lines.get(t).push([position.getX(i),position.getY(i),position.getZ(i)]);
  }
  const keys=[...lines.keys()].sort((a,b)=>a-b);
  for(const column of lines.values())column.sort((a,b)=>a[1]-b[1]);
  if(keys.length<100||Math.abs(keys.at(-1)-curtainEnd)>.002||
      [...lines.values()].some(c=>c.length<50))return;
  function sample(u,y){
    const c=lines.get(u);
    if(!Number.isFinite(y))return c.at(-1);
    let i=1;
    while(i<c.length-1&&c[i][1]<y)i++;
    const a=c[i-1],b=c[i],t=Math.min(1,Math.max(0,(y-a[1])/(b[1]-a[1]||1)));
    return [a[0]+(b[0]-a[0])*t,y,a[2]+(b[2]-a[2])*t];
  }
  const point=(f,y)=>{
    if(f>=1)return sample(keys.at(-1),y);
    const u=keys.at(-1)*f;
    let i=1;
    while(i<keys.length-1&&keys[i]<u)i++;
    const a=keys[i-1],b=keys[i],p=sample(a,y),q=sample(b,y),t=(u-a)/(b-a);
    return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t];
  };
  return point;
}

// Vertical planar panes. The whole course steps at its sill, including
// the inward and outward shifts of the twisting perimeter. The original
// return at each end, the footprint and the rising media cap stay fixed.
function steppedGlass(at){
  const positions=[],uv=[],indices=[];
  function pane(a,b,c,d,j){
    const i=positions.length/3;
    positions.push(...a,...b,...c,...d);
    const u=j/exteriorBays,v=(j+1)/exteriorBays;
    uv.push(u,1-a[1]/632,v,1-b[1]/632,v,1-c[1]/632,u,1-d[1]/632);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  let courses=0;
  for(const [lo,hi,,n] of atria){
    if(lo>=536)break;
    for(let i=0;i<n;i++){
      const y=lo+(hi-lo)*i/n,h=lo+(hi-lo)*(i+1)/n;
      let p=at(0,y),q=at(0,h);
      for(let j=0;j<modules;j++){
        const f=(j+1)/modules;
        const a=at(f,i===0&&lo===0?0:(h+y)*.5);
        const lower=j===modules-1?at(1,y):[a[0],y,a[2]];
        const upper=j===modules-1?at(1,h):[a[0],h,a[2]];
        pane(p,lower,upper,q,j);
        p=lower;q=upper;
      }
      courses++;
    }
  }
  // The inclined transition into the screen tapers to different heights
  // around the tower. Rejoin it at the roof of the last full atrium.
  const edge=Array.from({length:modules+1},(_,j)=>at(j/modules)[1]);
  for(let k=0;k<10;k++){
    let p,q;
    for(let j=0;j<=modules;j++){
      const a=at(j/modules,536+(edge[j]-536)*k/10);
      const b=at(j/modules,536+(edge[j]-536)*(k+1)/10);
      if(j)pane(p,a,b,q,j-1);
      p=a;q=b;
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.userData.courses=courses;
  return g;
}
const offset=([x,y,z],inset,dy=0)=>{
  const k=1-inset/Math.max(.01,Math.hypot(x,z));
  return [k*x,y+dy,k*z];
};
const radius=([x,y,z],r,dy=0)=>offset([x,y,z],Math.hypot(x,z)-r,dy);

// Indexed metalwork. Use shared radial normals along each pipe instead
// of flat strips. Dropping small rods beyond their pixel resolution avoids
// sparkling dense wires when looking across the river.
function frameBatch(){
  const pos=[],normal=[],color=[],idx=[];
  function vertex(x,y,z,nx,ny,nz,c){
    pos.push(x,y,z);
    normal.push(127*nx,127*ny,127*nz);
    color.push(c.r*255,c.g*255,c.b*255);
  }
  function sheet(a,b,c,d,colour,n=[0,1,0]){
    const i=pos.length/3;
    for(const p of [a,b,c,d])vertex(...p,...n,colour);
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  function tube(path,r,sides,colour,vertical=false){
    let last;
    for(let k=0;k<path.length;k++){
      const p=path[k],a=path[Math.max(0,k-1)],b=path[Math.min(path.length-1,k+1)];
      const length=Math.hypot(b[0]-a[0],b[2]-a[2])||1;
      const dx=(b[2]-a[2])/length,dz=(a[0]-b[0])/length;
      const start=pos.length/3;
      for(let j=0;j<sides;j++){
        const theta=2*Math.PI*j/sides,cos=Math.cos(theta),sin=Math.sin(theta);
        const nx=vertical?cos:dx*cos,ny=vertical?0:sin,nz=vertical?sin:dz*cos;
        vertex(p[0]+nx*r,p[1]+ny*r,p[2]+nz*r,nx,ny,nz,colour);
        if(k){
          const next=(j+1)%sides;
          idx.push(last+j,start+j,start+next,last+j,start+next,last+next);
        }
      }
      last=start;
    }
  }
  function build(name){
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(pos,3));
    geometry.setAttribute('normal',new BufferAttribute(Int8Array.from(normal,Math.round),3,true));
    geometry.setAttribute('color',new BufferAttribute(Uint8Array.from(color,Math.round),3,true));
    geometry.setIndex(idx);
    geometry.computeBoundingSphere();
    const mat=new MeshStandardMaterial({side:DoubleSide,vertexColors:true,metalness:.47,roughness:.36});
    const mesh=new Mesh(geometry,mat);
    mesh.receiveShadow=true;
    mesh.name=name;
    mesh.userData.excludeFromRiverReflection=true;
    return mesh;
  }
  return {sheet,tube,build};
}

// Section dimensions from Gensler, Shanghai Tower Façade Design Process,
// pp. 5–6. The number of ties, their exact bearings and the joint flashing
// are visual approximations. All lengths in the local GLB frame are metres.
function shanghaiTowerFrame(shell,coarse){
  const source=shell?.geometry;
  if(!source?.attributes?.uv||source.attributes.position.count<1000)return null;
  const at=contours(source);
  if(!at)return null;
  const glass=steppedGlass(at),metal=frameBatch(),seals=frameBatch();
  const enamel=new Color(0xb5bfc0),dark=new Color(0x52626a),steel=new Color(0x95a1a3);
  const pitch=coarse?braces*2:braces*3;
  let total=0,previousY=0;
  for(const [lo,hi,r,n] of atria){
    for(let i=0;i<n;i++){
      const y=lo+(hi-lo)*i/n,h=lo+(hi-lo)*(i+1)/n;
      if(y<4||y>536)continue;
      total++;
      // Span each step with a physical metal closure. Leave the clear
      // space between the glazing and the cylindrical offices unfilled.
      const lower=total===1?0:(previousY+y)*.5,upper=y===536?y:(y+h)*.5;
      let a,b;
      for(let j=0;j<=modules;j++){
        const f=j/modules;
        const x=at(f,j===0||j===modules?y:lower),z=at(f,j===0||j===modules?y:upper);
        const p=[x[0],y-.026,x[2]],q=[z[0],y+.026,z[2]];
        if(j)seals.sheet(a,p,q,b,steel);
        a=p;b=q;
      }
      previousY=y;
      if(y===536)continue;
      const path=Array.from({length:pitch+1},(_,j)=>offset(at(j/pitch,y),.69));
      metal.tube(path,.178,coarse?4:6,enamel);
      const rod=.04-.010*y/536;
      for(let j=0;j<braces;j++){
        const f=(j+.5)/braces,k=at(f,y),p=offset(k,.69);
        metal.tube([p,radius(k,r-.04)],.109,coarse?4:5,steel);
        for(const shift of [-.00092,.00092]){
          const bottom=offset(at(f+shift,y),.69),top=offset(at(f+shift,h),.69);
          metal.tube([bottom,top],rod,coarse?3:4,enamel,true);
        }
      }
      const count=coarse?40:64;
      for(let j=0;j<count;j++){
        const angle=(j+.5)*Math.PI*2/count;
        const v=(k,h)=>[r*Math.cos(k*Math.PI*2/count),h,r*Math.sin(k*Math.PI*2/count)];
        metal.sheet(v(j,y-.285),v(j+1,y-.285),v(j+1,y+.084),v(j,y+.084),i===0?steel:dark,
          [Math.cos(angle),0,Math.sin(angle)]);
      }
      if(i===0){
        // Opaque intermediate floors separate the tall, open atria.
        let a=path[0];
        for(const b of path.slice(1)){
          metal.sheet(a,b,radius(b,r-.12),radius(a,r-.12),enamel);
          metal.sheet(a,offset(a,0,-.51),offset(b,0,-.51),b,dark);
          a=b;
        }
      }
    }
  }
  const mesh=metal.build('上海中心 · 中庭环梁、径向钢管与成对吊杆');
  const trim=seals.build('上海中心 · 直立阶梯幕墙层间收口');
  mesh.userData.atriumRings=total-1;
  return {glass,mesh,trim};
}

// Create a normal glTF supplement. Positions are rounded to a 1/256 m
// grid, signed normals to 8 bits, and glazing coordinates to 16 bits.
const directory=new URL('../dist/assets/shanghai/',import.meta.url);
const source=readFileSync(new URL('shanghai-tower.glb',directory));
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(parser=>({name:'GEOMETRY',loadMaterial(id){
  const mat=new MeshStandardMaterial();
  mat.userData=parser.json.materials[id].extras??{};
  return Promise.resolve(mat);
}}));
const gltf=await loader.parseAsync(source.buffer.slice(source.byteOffset,source.byteOffset+source.length),'');
let shell;
gltf.scene.traverse(o=>{if(o.material?.userData.lujiazui?.role==='outer-glass')shell=o;});
for(const coarse of [false,true]){
  const {glass,mesh,trim}=shanghaiTowerFrame(shell,coarse);
  const ext='KHR_mesh_quantization';
  const doc={asset:{version:'2.0',generator:'Shanghai Overdrive · Shanghai Tower facade study'},
    extensionsUsed:[ext],extensionsRequired:[ext],scenes:[{nodes:[0,1,2]}],scene:0,nodes:[],meshes:[],
    materials:[{name:'外层幕墙坐标',alphaMode:'BLEND'},{name:'环梁、吊杆与收口',doubleSided:true,
      pbrMetallicRoughness:{metallicFactor:.47,roughnessFactor:.36}}],
    buffers:[{}],bufferViews:[],accessors:[]};
  const blocks=[];
  let size=0;
  function accessor(data,componentType,count,type,props={},view={}){
    const idx=doc.bufferViews.length;
    const bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
    const padding=Buffer.alloc((4-bytes.length%4)%4);
    doc.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length,target:type==='SCALAR'?34963:34962,...view});
    blocks.push(bytes,padding);
    size+=bytes.length+padding.length;
    return doc.accessors.push({bufferView:idx,componentType,count,type,...props})-1;
  }
  function include(g,name,part,extras={}){
    const mesh=doc.meshes.length,material=mesh===0?0:1;
    const {position,normal,color,uv}=g.attributes;
    const n=position.count;
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    const xyz=Float32Array.from(position.array,(v,i)=>{
      const q=Math.round(v*256)/256;
      lo[i%3]=Math.min(lo[i%3],q);
      hi[i%3]=Math.max(hi[i%3],q);
      return q;
    });
    const normals=new Int8Array(4*n),tint=new Uint8Array(4*n);
    for(let k=0;k<n;k++){
      for(let i=0;i<3;i++)normals[k*4+i]=Math.round(normal.getComponent(k,i)*127);
      if(color)tint.set([color.array[k*3],color.array[k*3+1],color.array[k*3+2],255],k*4);
    }
    const attributes={
      POSITION:accessor(xyz,5126,n,'VEC3',{min:lo,max:hi}),
      NORMAL:accessor(normals,5120,n,'VEC3',{normalized:true},{byteStride:4}),
    };
    if(color)attributes.COLOR_0=accessor(tint,5121,n,'VEC3',{normalized:true},{byteStride:4});
    if(uv)attributes.TEXCOORD_0=accessor(Uint16Array.from(uv.array,v=>Math.round(v*65535)),5123,n,'VEC2',{normalized:true});
    const indices=accessor(g.index.array,g.index.array.BYTES_PER_ELEMENT===4?5125:5123,g.index.count,'SCALAR');
    doc.nodes.push({mesh,name,extras:{part,...extras}});
    doc.meshes.push({primitives:[{attributes,indices,material}]});
  }
  include(glass,'上海中心 · 直立阶梯式外层玻璃','glazing',{bays:modules,courses:glass.userData.courses});
  include(mesh.geometry,mesh.name,'trusses',{internalCurtainPart:true,...mesh.userData});
  include(trim.geometry,trim.name,'flashing',{internalCurtainPart:true,...trim.userData});
  doc.buffers[0].byteLength=size;
  const json=Buffer.from(JSON.stringify(doc)),jsonLength=Math.ceil(json.length/4)*4;
  const header=Buffer.alloc(jsonLength+28,32);
  header.write('glTF');
  header.writeUInt32LE(2,4);
  header.writeUInt32LE(header.length+size,8);
  header.writeUInt32LE(jsonLength,12);
  header.write('JSON',16);
  json.copy(header,20);
  header.writeUInt32LE(size,jsonLength+20);
  header.write('BIN\0',jsonLength+24);
  const file=fileURLToPath(new URL('tower-frame'+(coarse?'-mobile':'')+'.glb',directory));
  writeFileSync(file,Buffer.concat([header,...blocks]));
  execFileSync(process.execPath,[fileURLToPath(new URL('compress_circuit_models.mjs',import.meta.url)),file],{stdio:'inherit'});
}
