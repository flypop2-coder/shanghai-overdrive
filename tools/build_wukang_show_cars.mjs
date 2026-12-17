// Rebuild the street-show fleet from the credited garage meshes. Pillow supplies
// small colour samples from the embedded paint and trim textures during baking.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {Matrix4, Matrix3, Vector3, Quaternion} from 'three';
import {MeshoptDecoder, MeshoptSimplifier} from 'meshoptimizer';

await Promise.all([MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const dest = 'dist/assets/streets/hengfu/show-cars';
mkdirSync(dest,{recursive:true});
const training = process.argv.includes('--training');
const models=training ? ['sf90','su7','visiongt','f488','veyron'] : ['gt3','812','laferrari','revuelto','jesko','p1','p918','chiron','senna','zonda'];
const textureScript = `
import sys, struct, json, io
from PIL import Image
raw=open(sys.argv[1],'rb').read()
n=struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:20+n])
data=raw[28+n:]
for a in doc.get('images',[]):
 v=doc['bufferViews'][a['bufferView']]
 start=v.get('byteOffset',0)
 im=Image.open(io.BytesIO(data[start:start+v['byteLength']])).convert('RGBA').resize((256,256),Image.Resampling.LANCZOS)
 sys.stdout.buffer.write(im.tobytes())
`;
const widths={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
const components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
const read={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'};
const max={5120:127,5121:255,5122:32767,5123:65535};
const toLinear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const toSRGB=v=>Math.round(255*Math.max(0,Math.min(1,v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055)));
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const sampleSize=256;
function importModel(id,meta) {
  const file='dist/assets/models/'+id+'.glb', raw=readFileSync(file), jsonLength=raw.readUint32LE(12);
  const doc=JSON.parse(raw.subarray(20,20+jsonLength)), bin=raw.subarray(28+jsonLength);
  const images=execFileSync('uv',['run','--with','pillow','python','-c',textureScript,file],{maxBuffer:32e6});
  const views=doc.bufferViews.map(v=>{
    const e=v.extensions?.EXT_meshopt_compression;
    let b;
    if(e){b=Buffer.alloc(e.count*e.byteStride);MeshoptDecoder.decodeGltfBuffer(b,e.count,e.byteStride,bin.subarray(e.byteOffset??0,(e.byteOffset??0)+e.byteLength),e.mode,e.filter??'NONE');}
    else b=bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);
    return new DataView(b.buffer,b.byteOffset,b.byteLength);
  });
  function attribute(index) {
    const a=doc.accessors[index],v=views[a.bufferView],k=components[a.type],n=widths[a.componentType],stride=doc.bufferViews[a.bufferView].byteStride??k*n;
    const result = a.type==='SCALAR' ? new Uint32Array(a.count) : new Float32Array(a.count*k);
    for(let i=0;i<a.count;i++)for(let j=0;j<k;j++){
      const x=v[read[a.componentType]]((a.byteOffset??0)+i*stride+j*n,true);
      result[i*k+j]=a.normalized?Math.max(-1,x/max[a.componentType]):x;
    }
    return result;
  }
  const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity],hubs=new Array(4),pieces=[];
  const up=new Matrix4().makeRotationY(({'+Z':Math.PI,'+X':Math.PI/2,'-X':-Math.PI/2})[meta.front]??0);
  function node(i,parent,wheel) {
    const n=doc.nodes[i],m=n.matrix?new Matrix4().fromArray(n.matrix):new Matrix4().compose(
      new Vector3(...(n.translation??[0,0,0])),new Quaternion(...(n.rotation??[0,0,0,1])),new Vector3(...(n.scale??[1,1,1])));
    m.premultiply(parent);
    const wi=meta.wheelNodes.indexOf(n.name);
    if(wi!==-1){wheel=wi+1;hubs[wi]=new Vector3().setFromMatrixPosition(m);}
    if(n.mesh!==undefined){
      const nm=new Matrix3().getNormalMatrix(m),v=new Vector3();
      for(const prim of doc.meshes[n.mesh].primitives){
        if((prim.mode??4)!==4)continue;
        const pos=attribute(prim.attributes.POSITION),norm=prim.attributes.NORMAL!==undefined?attribute(prim.attributes.NORMAL):new Float32Array(pos.length);
        const idx=prim.indices!==undefined?attribute(prim.indices):Uint32Array.from({length:pos.length/3},(_,i)=>i);
        if(m.determinant()<0)for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];
        for(let i=0;i<pos.length;i+=3) {
          v.fromArray(pos,i).applyMatrix4(m).toArray(pos,i);
          for(let k=0;k<3;k++){bounds[k]=Math.min(bounds[k],pos[i+k]);bounds[k+3]=Math.max(bounds[k+3],pos[i+k]);}
          v.fromArray(norm,i).applyNormalMatrix(nm).toArray(norm,i);
        }
        const mat=doc.materials[prim.material]??{},name=mat.name??'',pbr=mat.pbrMetallicRoughness??{},base=pbr.baseColorFactor??[1,1,1,1];
        const glass=meta.windowMaterials?.includes(name)||/^(glasspaint|windows)$/i.test(name);
        const paint=meta.paintMaterials.includes(name)&&!/tricolore|clear resin|darker_parts/i.test(name);
        const tail=/rear led|tail.?light|tail.?lens|brake.?light/i.test(name)&&!/holder|turning/i.test(name);
        const head=/head.?light|projector optic|headlamp|opticlens|opticreflector/i.test(name)&&!/inside|black|holder/i.test(name);
        const tyre=/tire|tyre|tread/i.test(name);
        const alloy=!!wheel && /alloy|rim|spoke|wheel.*chrome|wheel.*metal/i.test(name);
        const finish=paint?1:glass?2:tyre?3:tail?4:head?5:alloy?6:0;
        const texInfo=pbr.baseColorTexture,tex=doc.textures?.[texInfo?.index],image=tex?.extensions?.EXT_texture_webp?.source??tex?.source;
        const transform=texInfo?.extensions?.KHR_texture_transform??{}, scale=transform.scale??[1,1], off=transform.offset??[0,0];
        const cr=Math.cos(transform.rotation??0),sn=Math.sin(transform.rotation??0);
        const sampler=doc.samplers?.[tex?.sampler]??{};
        const wrap=(v,mode)=>mode===33071 ? clamp(v,0,.999999) : mode===33648 ? Math.min(.999999,1-Math.abs((v*.5-Math.floor(v*.5))*2-1)) : v-Math.floor(v);
        const key='TEXCOORD_'+(transform.texCoord??texInfo?.texCoord??0);
        const uv=image!==undefined&&prim.attributes[key]!==undefined?attribute(prim.attributes[key]):null;
        const color=new Uint8Array(pos.length);
        for(let vtx=0;vtx<pos.length/3;vtx++){
          let src=-1;
          if(uv){
            const u=uv[vtx*2]*scale[0],v=uv[vtx*2+1]*scale[1];
            const x=wrap(off[0]+cr*u-sn*v,sampler.wrapS),y=wrap(off[1]+sn*u+cr*v,sampler.wrapT);
            src=(image*sampleSize*sampleSize+Math.floor(y*sampleSize)*sampleSize+Math.floor(x*sampleSize))*4;
          }
          const alpha=src<0?1:images[src+3]/255;
          for(let k=0;k<3;k++){
            let linear=base[k]*(src<0?1:toLinear(images[src+k]/255));
            if(glass)linear=[.033,.059,.075][k];
            else if(tyre)linear=clamp(linear,.009,.058);
            else if(tail&&base[3]<.7)linear=[.32,.009,.015][k];
            else if(head&&base[3]<.7)linear=[.24,.27,.30][k];
            else if(src>=0&&alpha<.4)linear*=alpha;
            color[vtx*3+k]=toSRGB(linear);
          }
        }
        pieces.push({pos,norm,idx,color,finish,wheel,pixels:0});
      }
    }
    for(const c of n.children??[])node(c,m,wheel);
  }
  for(const root of doc.scenes[doc.scene??0].nodes)node(root,up,0);
  const cx=(bounds[0]+bounds[3])*.5,cy=bounds[1],cz=(bounds[2]+bounds[5])*.5;
  for(const p of pieces)for(let i=0;i<p.pos.length;i+=3){p.pos[i]-=cx;p.pos[i+1]-=cy;p.pos[i+2]-=cz;}
  for(const p of hubs)p.sub(new Vector3(cx,cy,cz));
  return {pieces,hubs:hubs.map(v=>[v.y,v.z]),radius:meta.wheelRadiusMeters,dimensions:[bounds[3]-bounds[0],bounds[4]-bounds[1],bounds[5]-bounds[2]]};
}

// Rasterise the original opaque exterior. Use projected visible area as the
// triangle budget for each complete material island, retaining small mirrors,
// wings and wheel spokes while leaving enclosed seats/engine internals on disk.
function visibility(pieces){
  const w=222,h=160,viewScale=39,depth=new Float32Array(w*h),owner=new Int32Array(w*h);
  for(const tilt of [-.08,.18,.73])for(let yaw=0;yaw<2*Math.PI-.01;yaw+=Math.PI/4) {
    depth.fill(-Infinity);owner.fill(-1);
    const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(tilt),b=Math.sin(tilt);
    pieces.forEach(({pos,idx},id)=>{
      const view=new Float32Array(pos.length);
      for(let i=0;i<pos.length;i+=3){
        const x=pos[i],y=pos[i+1]-.65,z=pos[i+2],d=s*x+c*z;
        view[i]=w/2+(x*c-s*z)*viewScale;view[i+1]=h/2-(y*a-d*b)*viewScale;view[i+2]=y*b+d*a;
      }
      for(let i=0;i<idx.length;i+=3){
        const ia=idx[i]*3,ib=idx[i+1]*3,ic=idx[i+2]*3;
        const ax=view[ia],ay=view[ia+1],az=view[ia+2],bx=view[ib]-ax,by=view[ib+1]-ay,bz=view[ib+2]-az,cx=view[ic]-ax,cy=view[ic+1]-ay,cz=view[ic+2]-az;
        const det=bx*cy-by*cx;if(Math.abs(det)<.001)continue;
        const x0=Math.max(0,Math.ceil(ax+Math.min(0,bx,cx))),x1=Math.min(w-1,Math.floor(ax+Math.max(0,bx,cx)));
        const y0=Math.max(0,Math.ceil(ay+Math.min(0,by,cy))),y1=Math.min(h-1,Math.floor(ay+Math.max(0,by,cy)));
        for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
          const u=((x-ax)*cy-(y-ay)*cx)/det,v=(bx*(y-ay)-by*(x-ax))/det;
          if(u<0||v<0||u+v>1)continue;
          const d=az+u*bz+v*cz,k=y*w+x;if(d>depth[k]){depth[k]=d;owner[k]=id;}
        }
      }
    });
    for(const i of owner)if(i>=0)pieces[i].pixels++;
  }
}
function simplify(part,budget){
  const {pos,idx}=part;
  const remap=MeshoptSimplifier.generatePositionRemap(pos,3);
  const welded=Uint32Array.from(idx,i=>remap[i]);
  const flags=['Permissive','Prune'];
  const count=Math.min(idx.length,Math.max(6,Math.round(budget))*3);
  let [result]=MeshoptSimplifier.simplify(welded,pos,3,count,.055,flags);
  if(result.length>count*1.7) [result]=MeshoptSimplifier.simplifySloppy(welded,pos,3,null,count,1);
  return result;
}
function encodeLod(model,budget){
  const pieces=model.pieces.filter(p=>p.pixels>=2),total=pieces.reduce((v,p)=>v+Math.sqrt(p.pixels*p.idx.length),0);
  const vertices=[],indices=[];
  for(const p of pieces){
    const target=budget*Math.sqrt(p.pixels*p.idx.length)/total;
    const simplified=simplify(p,target);
    const lookup=new Map();
    for(const old of simplified){
      if(!lookup.has(old)){
        const i=old*3,v=Buffer.alloc(14);
        for(let k=0;k<3;k++){
          v.writeInt16LE(Math.round(p.pos[i+k]*4000),k*2);
          v.writeInt8(clamp(Math.round(p.norm[i+k]*127),-127,127),6+k);
          v[9+k]=p.color[i+k];
        }
        v[12]=p.finish;v[13]=p.wheel;lookup.set(old,vertices.length);vertices.push(v);
      }
      indices.push(lookup.get(old));
    }
  }
  if(vertices.length>=65536)throw Error('LOD exceeds 16-bit index');
  const header=Buffer.alloc(8);header.writeUint32LE(vertices.length,0);header.writeUint32LE(indices.length,4);
  return {chunk:Buffer.concat([header,...vertices,Buffer.from(Uint16Array.from(indices).buffer)]),triangles:indices.length/3};
}
const credits=[];
for(const id of models){
  const meta=JSON.parse(readFileSync('dist/assets/models/'+id+'.json')),model=importModel(id,meta);
  visibility(model.pieces);
  const near=encodeLod(model,13500),far=encodeLod(model,1650);
  const header=Buffer.alloc(48);header.write('WSC1');header.writeFloatLE(model.radius,4);
  model.hubs.flat().forEach((v,i)=>header.writeFloatLE(v,8+i*4));
  header.writeFloatLE(model.dimensions[0],40);header.writeFloatLE(model.dimensions[2],44);
  const data=gzipSync(Buffer.concat([header,near.chunk,far.chunk]),{level:9});
  writeFileSync(dest+'/'+id+'.bin.gz',data);
  console.log(id,near.triangles,far.triangles,data.length,model.dimensions.map(x=>x.toFixed(2)).join('/'));
  credits.push({id,name:meta.title,author:meta.author,source:meta.source,license:meta.license,licenseUrl:meta.licenseUrl,garageRecord:'../../../models/'+id+'.json',triangles:[near.triangles,far.triangles]});
}
writeFileSync(dest+(training ? '/training-credits.json' : '/credits.json'),JSON.stringify({adaptation:'Traffic LODs derived from the original garage models. Exterior surfaces, material/texture colours and wheel pivots sampled, merged and simplified for instanced rendering.',models:credits},null,2)+'\n');
