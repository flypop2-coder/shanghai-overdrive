import {changzhiLamp} from './changzhi-lamps.js';
import {gardenLamp} from './jinmao-junction.js';
import {fuchengLamp} from './fucheng-lamps.js';
import {huayuanLamp} from './huayuan-junction.js';
import {eastLamp} from './yincheng-junction.js';
import {ringLamp} from './dongtai-junction.js';
import {renminLamp} from './renmin-alignments.js';
import {avenueLamp} from './century-lamp-sites.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { streetLampHalos } from './street-lamp-halos.js';
import { mapAsset } from './course.js';
import { hostedMapAssetURL, surveyBytes } from './map-tile-json.js';
import { isBundLightPosition } from './bund-street-lights.js';
import { nanpuLampPlacement } from './nanpu-lamp-placement.js';

const cell=192, key=(x,z)=>x+','+z;
const colors=[0xffdebc,0xffe8ce,0xffedda], intensities=[190,370,495];
const registered=new WeakMap();
let inventory;

export function decodeLampInventory(buffer) {
  const view=new DataView(buffer), count=view.getUint32(4,true);
  const header=view.getUint32(0,false), city=header===0x53484c32;
  const bytes=city ? 14 : 10;
  if ((!city && header!==0x53484c31) || view.byteLength!==8+bytes*count)
    throw Error('上海道路照明数据不完整');
  const cells=new Map();
  for (let i=0,at=8;i<count;i++,at+=bytes) {
    const x=city ? view.getInt32(at,true)/4 : view.getInt16(at,true)/4;
    const z=city ? view.getInt32(at+4,true)/4 : view.getInt16(at+2,true)/4-4096;
    const floor=at+(city ? 8 : 4);
    const angle=view.getUint8(floor+2)*Math.PI/128;
    const item={x,z,y:view.getInt16(floor,true)/10,ux:Math.cos(angle),uz:Math.sin(angle),
      height:view.getUint8(floor+3)/10,width:view.getUint8(floor+4)/4,tier:view.getUint8(floor+5)&3,
      underDeck:!!(view.getUint8(floor+5)&32)};
    const id=key(Math.floor(x/cell),Math.floor(z/cell));
    if (!cells.has(id)) cells.set(id,[]);
    cells.get(id).push(item);
  }
  return lampCells(cells,count);
}

function lampCells(cells,count) {
  return {cells,count,hasCurb(x,y,z) {
    const gx=Math.floor(x/cell), gz=Math.floor(z/cell);
    for (let i=gx-1;i<=gx+1;i++) for (let j=gz-1;j<=gz+1;j++) {
      const rows=cells.get(key(i,j));
      if (rows?.some(p=>Math.abs(p.y-y)<2.5 && (p.x-x)**2+(p.z-z)**2<26**2)) return true;
    }
    return false;
  }};
}

// The original northbound exit was an at-grade line. Retain the
// measured spacing of its lamp posts on the outside edge of the cut.
const exitLamps=[[373.75,-1610.25,414.49],[389,-1636.75,444.87],
  [408.5,-1659.75,474.95],[429.25,-1681,504.64]];
function exitLamp(p,road){
  if(!road||p.x<373||p.x>430||p.z< -1682||p.z> -1610||p.y>1||p.underDeck)return p;
  const row=exitLamps.find(([x,z])=>x===p.x&&z===p.z);
  if(!row)return p;
  const {x,z,tx,tz}=road.at(row[2],-4.64);
  return {...p,x,z,y:.08,ux:-tz,uz:tx};
}

export function registeredDistrictLamps(inventory,network) {
  if (!inventory || !network) return inventory;
  if (!registered.has(network)) {
    const cells=new Map(),moved=[];let count=0;
    const north=network.roads?.get('yincheng-north');
    const place=nanpuLampPlacement(network.roads?.get('bund-lujiazui'));
    const add=(id,p)=>{
      if(!cells.has(id))cells.set(id,[]);
      cells.get(id).push(p);count++;
    };
    for(const [id,rows] of inventory.cells){
      for(const p of rows){
        if(isBundLightPosition(network,p.x,p.z))continue;
        const base=exitLamp(gardenLamp(huayuanLamp(ringLamp(eastLamp(place(p))))),north);
        const q=avenueLamp(renminLamp(changzhiLamp(fuchengLamp(base))));
        if(q===p)add(id,p);
        else moved.push(q);
      }
    }
    for(const p of moved){
      const gx=Math.floor(p.x/cell),gz=Math.floor(p.z/cell);
      let duplicate=false;
      for(let x=gx-1;x<=gx+1;x++)for(let z=gz-1;z<=gz+1;z++){
        if(cells.get(key(x,z))?.some(q=>p.underDeck===q.underDeck && Math.abs(p.y-q.y)<1.8 &&
          (q.x-p.x)**2+(q.z-p.z)**2<2.8**2))duplicate=true;
      }
      if(!duplicate)add(key(gx,gz),p);
    }
    registered.set(network,lampCells(cells,count));
  }
  return registered.get(network);
}

export function loadDistrictLamps() {
  if (!inventory) inventory=Promise.all(['central-street-lamps.bin','route-street-lamps.bin'].map(async file=>{
    const r=await fetch(hostedMapAssetURL(mapAsset('assets/shanghai/'+file)));
    if(!r.ok)throw Error('无法读取上海道路照明数据');
    return decodeLampInventory(await surveyBytes(r));
  })).then(([district,roads])=>{
    for(const [id,posts] of roads.cells) district.cells.set(id,[...(district.cells.get(id)??[]),...posts]);
    return lampCells(district.cells,district.count+roads.count);
  }).catch(e=>{inventory=null;throw e;});
  return inventory;
}

function fixtureGeometry(underDeck) {
  const pieces=[], steel=0x808784, base=0x666c69, dark=0x394047;
  function piece(g,color,emissive=0) {
    const n=g.attributes.position.count, tone=new T.Color(color), rgb=[], lens=[];
    for (let i=0;i<n;i++) { rgb.push(tone.r,tone.g,tone.b);lens.push(Number(emissive)); }
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setAttribute('lampLens',new T.Float32BufferAttribute(lens,1));
    pieces.push(g);
  }
  function tube(from,to,r0,r1,color) {
    const a=new T.Vector3(...from),b=new T.Vector3(...to),direction=b.clone().sub(a);
    const g=new T.CylinderGeometry(r1,r0,direction.length(),6,1,true);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize()));
    const mid=a.lerp(b,.5);
    piece(g.translate(mid.x,mid.y,mid.z),color);
  }
  const box=(x,y,z,w,h,d,color,lens=0)=>piece(new T.BoxGeometry(w,h,d).translate(x,y,z),color,lens);
  if (underDeck) {
    box(.45,.17,0,.15,.33,.15,base);
    box(.45,0,0,.69,.12,.46,dark);
    box(.45,-.064,0,.51,.014,.328,0xffebcc,2);
  } else {
    box(0,.12,0,.40,.14,.40,base);
    tube([0,.15,0],[0,1.03,0],.168,.136,base);
    tube([0,1.03,0],[0,9.85,0],.133,.057,steel);
    box(.14,.61,0,.013,.48,.138,0x727975);
    tube([0,9.30,0],[.68,9.80,0],.072,.056,steel);
    tube([.68,9.80,0],[1.86,9.96,0],.056,.041,steel);
    box(2.01,9.99,0,.79,.109,.31,dark);
    box(2.06,9.929,0,.59,.023,.234,0xffebcc,1);
  }
  const geometry=mergeGeometries(pieces);
  for (const g of pieces)g.dispose();
  return geometry;
}

// Shared district inventory, separate moving residency for the event and the
// free-drive scene. Every post is drawn once in its geographic cell.
export function districtLampStream(scene,survey,register,night) {
  const root=new T.Group();root.name='黄浦虹口陆家嘴 · 道路照明';
  scene.add(root);
  const pole=fixtureGeometry(false), ceiling=fixtureGeometry(true), gain={value:night?4.6:0};
  const material=new T.MeshLambertMaterial({vertexColors:true});
  material.onBeforeCompile=shader=>{
    shader.uniforms.streetDiodeGain=gain;
    shader.vertexShader='attribute float lampLens; varying float vLampLens;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvLampLens=lampLens;');
    shader.fragmentShader='uniform float streetDiodeGain; varying float vLampLens;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.84,.63)*max(streetDiodeGain,step(1.5,vLampLens)*1.8)*min(1.,vLampLens);');
  };
  const beacons=streetLampHalos(scene,'黄浦虹口陆家嘴 · 灯具光晕',night);
  for(const rows of survey.cells.values()) for(const p of rows) {
    const reach=p.underDeck ? .45 : 2.06*p.height/10;
    beacons.add(p.x+p.ux*reach,p.y+p.height-(p.underDeck ? .09 : .01*p.height)-.035,p.z+p.uz*reach,colors[p.tier]);
  }
  beacons.flush();
  const visible=new Map(), pose=new T.Object3D();
  let cx=Infinity,cz=Infinity;
  function mount(id,posts) {
    const ceilingCount=posts.filter(p=>p.underDeck).length;
    const meshes=[posts.length-ceilingCount ? new T.InstancedMesh(pole,material,posts.length-ceilingCount) : null,
      ceilingCount ? new T.InstancedMesh(ceiling,material,ceilingCount) : null];
    const cursor=[0,0], unregister=[];
    for (const p of posts) {
      const kind=p.underDeck ? 1 : 0, scale=p.underDeck ? 1 : p.height/10;
      const reach=p.underDeck ? .45 : 2.06*scale;
      pose.position.set(p.x,p.y+(p.underDeck ? p.height : 0),p.z);
      pose.rotation.y=Math.atan2(-p.uz,p.ux);
      pose.scale.set(scale,scale,1);
      pose.updateMatrix();
      meshes[kind].setMatrixAt(cursor[kind]++,pose.matrix);
      const x=p.x+p.ux*reach, y=p.y+p.height-(p.underDeck ? .07 : .009*p.height), z=p.z+p.uz*reach;
      unregister.push(register(null,x,y,z,colors[p.tier],intensities[p.tier]*(p.underDeck ? .56 : 1),p.underDeck,
        {surfaceY:p.y,height:p.height,ux:p.ux,uz:p.uz,width:p.width,tier:p.tier,inInventory:true}));
    }
    for (const mesh of meshes) if (mesh) {mesh.computeBoundingSphere();root.add(mesh);}
    visible.set(id,{meshes,unregister});
  }
  function drop(id,{meshes,unregister}) {
    for(const mesh of meshes) if(mesh) {mesh.removeFromParent();mesh.dispose();}
    for (const remove of unregister)remove();
    visible.delete(id);
  }
  function suspend() {
    for (const [id,entry] of visible)drop(id,entry);
    cx=cz=Infinity;
  }
  return {update(p) {
    const gx=Math.floor(p.x/cell),gz=Math.floor(p.z/cell);
    if (gx===cx && gz===cz) return;
    cx=gx;cz=gz;
    const wanted=new Set();
    for(let i=gx-3;i<=gx+3;i++)for(let j=gz-3;j<=gz+3;j++) {
      const id=key(i,j), rows=survey.cells.get(id);
      if (rows) {
        wanted.add(id);
        if(!visible.has(id)) mount(id,rows);
      }
    }
    for (const [id,entry] of visible)if(!wanted.has(id))drop(id,entry);
  },setNight(value) {gain.value=value?4.6:0;beacons.root.visible=value;},
  suspend,dispose(){
    suspend();root.removeFromParent();beacons.dispose();pole.dispose();ceiling.dispose();material.dispose();
  }};
}
