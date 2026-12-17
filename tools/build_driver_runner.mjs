// Rebuild the wearable Shopify running shoe from the Khronos MaterialsVariantsShoe GLB.
// Usage: PYTHON=python-with-Pillow node tools/build_driver_runner.mjs input.glb output.glb
import {readFile,writeFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {MeshoptSimplifier} from 'meshoptimizer/simplifier';
const [input,output]=process.argv.slice(2);
if(!input||!output) throw Error('Specify the source and destination GLBs');
const source=await readFile(input), headLength=source.readUInt32LE(12);
const sourceDoc=JSON.parse(source.subarray(20,20+headLength)), bytes=source.subarray(28+headLength);
const primitive=sourceDoc.meshes[0].primitives[0];
function bufferView(id) {
  const view=sourceDoc.bufferViews[id],offset=view.byteOffset??0;
  return bytes.subarray(offset,offset+view.byteLength);
}
function attribute(id) {
  const acc=sourceDoc.accessors[id],view=bufferView(acc.bufferView);
  const Type=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array})[acc.componentType];
  const size=({SCALAR:1,VEC2:2,VEC3:3})[acc.type];
  return new Type(view.buffer,view.byteOffset+(acc.byteOffset??0),acc.count*size);
}
const pos=attribute(primitive.attributes.POSITION),norm=attribute(primitive.attributes.NORMAL),uv=attribute(primitive.attributes.TEXCOORD_0);
const attrs=new Float32Array(pos.length/3*5);
for(let i=0;i<pos.length/3;i++) attrs.set([...norm.subarray(i*3,i*3+3),...uv.subarray(i*2,i*2+2)],i*5);
await MeshoptSimplifier.ready;
const [indices]=MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(attribute(primitive.indices)),pos,3,attrs,5,[.04,.04,.04,.10,.10],null,3000*3,.045,['Permissive']);
const [remap,count]=MeshoptSimplifier.compactMesh(indices);
const position=new Float32Array(count*3), normal=new Float32Array(count*3), texcoord=new Float32Array(count*2);
const box=sourceDoc.accessors[primitive.attributes.POSITION];
for(let i=0;i<remap.length;i++){
  const j=remap[i]; if(j>=count)continue;
  // Heel at z=0, toes along +z, sole on y=0, nominal length 28 cm.
  position.set([-.14*pos[i*3+2],.14*(pos[i*3+1]-box.min[1]),.14*(pos[i*3]-box.min[0])],j*3);
  normal.set([-norm[i*3+2],norm[i*3+1],norm[i*3]],j*3);
  texcoord.set(uv.subarray(i*2,i*2+2),j*2);
}
const doc={asset:{version:'2.0',copyright:'© 2021 Shopify, CC BY 4.0. Reduced geometry, resized maps, reoriented for the driver rig.'},
  scene:0,scenes:[{nodes:[0]}],nodes:[{name:'跑鞋',mesh:0}],meshes:[],accessors:[],bufferViews:[],buffers:[{}],materials:[],textures:[],images:[]};
const chunks=[];let offset=0;
function addView(chunk){
  const i=doc.bufferViews.length;doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:chunk.length});
  const padding=Buffer.alloc((4-chunk.length%4)%4);
  chunks.push(chunk,padding);offset+=chunk.length+padding.length;return i;
}
function addAttribute(data,stride){
  const view=addView(Buffer.from(data.buffer,data.byteOffset,data.byteLength));
  const a={bufferView:view,componentType:data instanceof Uint16Array?5123:5126,count:data.length/stride,type:['','SCALAR','VEC2','VEC3'][stride]};
  for(const [name,fn] of [['min',Math.min],['max',Math.max]]){
    a[name]=Array.from({length:stride},(_,i)=>{
      let bound=data[i];for(let k=i;k<data.length;k+=stride)bound=fn(bound,data[k]);return bound;
    });
  }
  return doc.accessors.push(a)-1;
}
doc.meshes.push({primitives:[{attributes:{POSITION:addAttribute(position,3),NORMAL:addAttribute(normal,3),TEXCOORD_0:addAttribute(texcoord,2)},indices:addAttribute(Uint16Array.from(indices),1),material:0}]});
doc.extensionsUsed=['EXT_texture_webp'];doc.extensionsRequired=['EXT_texture_webp'];
function texture(sourceId,width,quality,white=false){
  const image=sourceDoc.images[sourceDoc.textures[sourceId].source];
  const recolor=white?'g=im.convert("L"); paper=g.point(lambda n: round(138+105*((n/255)**.39))); im=Image.merge("RGB",(paper,paper,paper.point(lambda n:n-3))); ':'';
  const cmd='import io,sys;from PIL import Image; im=Image.open(io.BytesIO(sys.stdin.buffer.read())); im.thumbnail(('+width+','+width+'),Image.Resampling.LANCZOS); '+recolor+'im.save(sys.stdout.buffer,format="WEBP",quality='+quality+',method=6)';
  const run=spawnSync(process.env.PYTHON??'python3',['-c',cmd],{input:bufferView(image.bufferView),maxBuffer:8<<20});
  if(run.status!==0)throw Error(run.stderr.toString());
  const id=doc.images.push({bufferView:addView(run.stdout),mimeType:'image/webp'})-1;
  return doc.textures.push({extensions:{EXT_texture_webp:{source:id}}})-1;
}
const variants=[sourceDoc.materials[2],sourceDoc.materials[1],sourceDoc.materials[0]];
const normalMap=texture(variants[0].normalTexture.index,512,90), orm=texture(variants[0].occlusionTexture.index,256,85);
for(const [i,m] of variants.entries()){
  const map=texture(m.pbrMetallicRoughness.baseColorTexture.index,512,89,i===2);
  doc.materials.push({name:['黑色运动鞋','雾粉跑鞋','白色跑步鞋'][i],pbrMetallicRoughness:{baseColorTexture:{index:map},metallicRoughnessTexture:{index:orm}},
    normalTexture:{index:normalMap},occlusionTexture:{index:orm}});
}
doc.buffers[0].byteLength=offset;
const json=Buffer.from(JSON.stringify(doc)),pad=Buffer.alloc((4-json.length%4)%4,32),body=Buffer.concat(chunks);
const prefix=Buffer.alloc(20),bin=Buffer.alloc(8);
prefix.write('glTF');prefix.writeUInt32LE(2,4);prefix.writeUInt32LE(28+json.length+pad.length+body.length,8);
prefix.writeUInt32LE(json.length+pad.length,12);prefix.write('JSON',16);
bin.writeUInt32LE(body.length);bin.write('BIN\0',4);
await writeFile(output,Buffer.concat([prefix,json,pad,bin,body]));
console.log(count,'vertices,',indices.length/3,'triangles,',body.length,'buffer bytes');
