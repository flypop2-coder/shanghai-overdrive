// The registered geometry, navigation shell and acoustic boundary share a
// single footprint for each side of the Wukang / Huaihai junction.
import * as T from 'three';
import { Batch, meshInto, UV } from './city-geometry.js';
import { huaihaiPodium, huaihaiTower } from './wukang-huaihai.js';
import { cafeRing, wukangCafe } from './wukang-cafe.js';
import { tianpingHouse, tianpingSites } from './wukang-tianping.js';
import { neighbour } from './wukang-neighbours.js';

function junctionBoards(sign) {
  // Blue blades on the same poles as the two street lamps. Each face has
  // its own winding so characters remain readable from the opposite curb.
  function blade(x,z,angle,cn,en){
    const p=(u,y,v)=>[x+u*Math.cos(angle)-v*Math.sin(angle),y,z+u*Math.sin(angle)+v*Math.cos(angle)];
    const print=(ctx,w,h)=>{
      ctx.fillStyle='#f0f2f1';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#125198';ctx.fillRect(9,9,w-18,h-18);
      ctx.fillStyle='#f2f4f3';ctx.textAlign='center';
      ctx.font='bold 132px "PingFang SC",sans-serif';
      ctx.fillText([...cn].join('  '),w/2,147);
      ctx.font='bold 64px Arial';ctx.fillText(en,w/2,224);
    };
    for(const side of [1,-1]){
      const a=1.08*side,d=.108*side;
      sign('wk-'+en,print,p(-a,2.95,d),p(a,2.95,d),p(a,3.49,d),p(-a,3.49,d));
    }
  }
  blade(-5972.5,2272.9,-.47,'天平路','TIANPING RD.');
  blade(-5946.1,2242.5,-.62,'淮海中路','HUAIHAI RD. (M)');
  blade(-5978.4,2242.6,-.62,'兴国路','XINGGUO RD.');
}

const lots=new Map([
  [1117538713,{ring:huaihaiPodium(),make:huaihaiTower}],
  [480095311143059,{ring:cafeRing,make:wukangCafe}],
  ...Array.from(tianpingSites,([id,site])=>[id,{...site,make:tianpingHouse}]),
]);

export function wukangRow(row) {
  const lot=lots.get(row[5]);
  if(!lot)return row;
  const result=row.slice();
  if(lot.ring)result[1]=lot.ring;
  if(lot.height)result[0]=lot.height;
  return result;
}

// Only keep sign descriptions until a tile is assembled. Mesh, artwork and
// release are all local to the same tile, even across a day/night switch.
const batches=new WeakMap();
export function wukangBuilding(data,solid,windows) {
  const lot=lots.get(data[5]);
  if(!lot)return neighbour(data,solid,windows);
  if(!windows?.wall)return false;
  function sign(key,draw,a,b,c,d,uv=UV){
    if(!batches.has(solid))batches.set(solid,new Map());
    const boards=batches.get(solid);
    if(!boards.has(key))boards.set(key,{draw,planes:[]});
    boards.get(key).planes.push({a,b,c,d,uv});
  }
  if(data[5]===480095311143059)junctionBoards(sign);
  return lot.make(data,solid,windows,sign);
}

export function installWukangShops(group,solid) {
  const boards=batches.get(solid);
  if(!boards || typeof document==='undefined')return;
  batches.delete(solid);
  const canvas=document.createElement('canvas'),meshData=new Batch();
  const width=1024,height=256,cols=boards.size>6?2:1,rows=Math.ceil(boards.size/cols);
  canvas.width=cols*width;canvas.height=rows*height;
  const ctx=canvas.getContext('2d');
  let slot=0;
  for(const {draw,planes} of boards.values()){
    const x=slot%cols,y=Math.floor(slot/cols);
    ctx.save();
    ctx.translate(x*width,y*height);
    ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();
    draw(ctx,width,height);
    ctx.restore();
    for(const {a,b,c,d,uv} of planes)
      meshData.quad(a,b,c,d,undefined,uv.map(([u,v])=>[(x+.002+.996*u)/cols,1-(y+.994-.988*v)/rows]));
    slot++;
  }
  const map=new T.CanvasTexture(canvas);
  map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshStandardMaterial({map,roughness:.57,side:T.DoubleSide,
    emissiveMap:map,emissive:0xfff0d6,emissiveIntensity:.19});
  const mesh=meshInto(group,meshData,material);
  mesh.name='武康大楼路口 · 店招与转角灯箱';
  mesh.onBeforeRender=(_,scene)=>{material.emissiveIntensity=scene.userData.night?1.35:.19;};
  mesh.geometry.addEventListener('dispose',()=>{map.dispose();material.dispose();});
}

