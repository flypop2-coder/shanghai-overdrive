// Companion to tools/build_modern_blocks.py. All dimensions in the packed
// layer are decimetres. IDs use the same way / negative relation convention
// as the game tiles. No integer bit operations on 64-bit OSM identifiers.
import { fetchSurveyBuffer } from './map-tile-json.js';
import { mapAsset } from './course.js';

export function decodeBlock(bytes,index,[x,z,start,length]){
  let pos=start,u=x*index.size*10,v=z*index.size*10,id=0;
  const end=start+length,rows=[];
  if(end>bytes.length)throw Error('街区文件不完整');
  function uint(){
    let n=0,scale=1;
    while(pos<end && scale<Number.MAX_SAFE_INTEGER){
      const value=bytes[pos++];
      n+=(value%128)*scale;
      if(value<128 && Number.isSafeInteger(n))return n;
      scale*=128;
    }
    throw Error('街区坐标无效');
  }
  const signed=()=>{const n=uint();return n%2?-(n+1)/2:n/2;};
  while(pos<end){
    id+=signed();
    const height=uint()/10,base=uint()/10,code=uint();
    const rings=[],count=uint();
    for(let i=0;i<count;i++){
      const ring=[],n=uint();
      for(let j=0;j<n;j++){
        u+=signed();v+=signed();ring.push([u/10,v/10]);
      }
      if(n<3)throw Error('建筑轮廓不完整');
      rings.push(ring);
    }
    if(!count || height<=base)throw Error('建筑数据无效');
    const row=[height,rings[0],base,code%4,rings.slice(1),id];
    row.push({roof:index.roofs[Math.floor(code/4)%8-1],
      heightSource:index.sources[Math.floor(code/32)%8],use:index.uses[Math.floor(code/256)-1]});
    rows.push(row);
  }
  return rows;
}

export function blockName(index,x,z){
  return Math.floor(x/index.group)+'_'+Math.floor(z/index.group)+'.bin.gz';
}
const url=file=>mapAsset('assets/city-world/blocks/'+file);
const readJson=async file=>JSON.parse(new TextDecoder().decode(await fetchSurveyBuffer(url(file))));
const groups=new Map();
let survey;
export function blockSurvey(){
  return survey??=readJson('index.json.gz').then(index=>{
    index.byKey=new Map(index.tiles.map(row=>[row[0]+'_'+row[1],row]));
    return index;
  }).catch(e=>{survey=null;throw e;});
}

export async function extraBlock(x,z,mapOnly=false){
  const index=await blockSurvey();
  const tile=index.byKey.get(x+'_'+z);
  if(!tile)return null;
  const [l,t,r,b]=index.extent;
  if(!mapOnly && (x*index.size<l || z*index.size<t || (x+1)*index.size>r || (z+1)*index.size>b))return null;
  const name=blockName(index,x,z);
  let request=groups.get(name);
  if(request)groups.delete(name);
  else request=fetchSurveyBuffer(url(name)).then(bytes=>new Uint8Array(bytes)).catch(e=>{
    if(groups.get(name)===request)groups.delete(name);
    throw e;
  });
  groups.set(name,request);
  if(groups.size>8)groups.delete(groups.keys().next().value);
  return {b:decodeBlock(await request,index,tile),r:[],w:[],g:[]};
}

export const blockNames=()=>readJson('names.json.gz');
