import * as T from 'three';
import {mapAsset} from './course.js';
import {mapTileJSON} from './map-tile-json.js';
import {createPvgAirfield} from './pvg-airfield.js';
import {createPvgAircraft} from './pvg-aircraft.js';
import parking from '../dist/assets/shanghai/hongqiao/parking.json' with {type:'json'};

// Bound the stream by the mapped aerodrome, including the apron and grassy margins.
export const hongqiaoAirfieldBounds=[-16660,633,-14106,5671];
const base='assets/shanghai/hongqiao/';
let layoutPromise, geometryPromise;
async function load(file) {
  const response=await fetch(mapAsset(base+file));
  if (!response.ok) throw Error('虹桥机场地面资料未能载入 '+file);
  return mapTileJSON(response,file.endsWith('.gz'));
}

export function loadHongqiaoLayout() {
  return layoutPromise??=load('airfield.json').catch(error=>{
    layoutPromise=null;
    throw error;
  });
}

function loadGeometry() {
  return geometryPromise??=Promise.all([load('airfield-geometry.json.gz'),load('airfield-infields.json.gz')])
    .then(([geometry,infields])=>({...geometry,infields})).catch(error=>{
      geometryPromise=null;
      throw error;
    });
}

// Bake the 169 stand identifiers onto one shared decal atlas. The gates use
// the survey's actual aircraft bearing, so the board reads on the approach.
function standNumbers(stands) {
  const refs=[...new Set(stands.map(s=>s.ref))].filter(ref=>/^\d+[A-Z]?$/.test(ref));
  if (typeof document==='undefined' || !refs.length) return null;
  const canvas=document.createElement('canvas'),cols=12,w=80,h=40;
  canvas.width=cols*w;canvas.height=Math.ceil(refs.length/cols)*h;
  const c=canvas.getContext('2d'); if(!c)return null;
  c.font='bold 28px sans-serif'; c.textAlign='center'; c.textBaseline='middle';
  const rects=new Map();
  for (let i=0;i<refs.length;i++) {
    const x=i%cols*w,y=Math.floor(i/cols)*h;
    c.fillStyle='#554e29';c.fillRect(x+2,y+2,w-4,h-4);
    c.strokeStyle='#e3c05b';c.lineWidth=1.6;c.strokeRect(x+4,y+4,w-8,h-8);
    c.fillStyle='#f0d274';c.fillText(refs[i],x+w/2,y+h/2+1,w-13);
    rects.set(refs[i],[(x+2)/canvas.width,1-(y+h-2)/canvas.height,
      (x+w-2)/canvas.width,1-(y+2)/canvas.height]);
  }
  const vertices=[],uv=[],indices=[];
  for (const {ref,point:[x,z],heading} of stands) {
    if (!rects.has(ref))continue;
    const rad=heading*Math.PI/180, sn=Math.sin(rad),cs=Math.cos(rad);
    // Stand reference marks sit beyond the aircraft's nose-wheel stop.
    const ox=x+5.7*sn,oz=z-5.7*cs,first=vertices.length/3;
    for(const [side,ahead] of [[-1.7,-.85],[1.7,-.85],[1.7,.85],[-1.7,.85]])
      vertices.push(ox+cs*side+sn*ahead,.284,oz+sn*side-cs*ahead);
    const [u,v,uu,vv]=rects.get(ref); uv.push(u,v,uu,v,uu,vv,u,vv);
    indices.push(first,first+1,first+2,first,first+2,first+3);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(indices);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshBasicMaterial({map:tex,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3});
  const mesh=new T.Mesh(geom,mat);mesh.name='虹桥机场 · 停机位编号';
  return mesh;
}

export async function addHongqiaoPlanes(group,airfield,{night=false,renderer}={}) {
  const aircraft=await createPvgAircraft({airfield,night,renderer,placement:parking,airport:'SHA'});
  const previous={...group.userData};
  group.add(aircraft);
  group.userData.update=position=>{
    previous.update?.(position);
    aircraft.userData.update(position);
  };
  group.userData.setNight=value=>{
    previous.setNight?.(value);
    aircraft.userData.setNight(value);
  };
  group.userData.dispose=()=>{
    // Shared GLB geometry belongs to the parked instances and any flying
    // lease. Remove this subtree before the ground disposes its owned meshes.
    aircraft.removeFromParent();
    aircraft.userData.dispose();
    previous.dispose?.();
  };
  return aircraft;
}

export async function createHongqiaoAirfield({night=false,airfield,geometry,renderer,aircraft=true}={}) {
  const [layout,bed]=await Promise.all([airfield??loadHongqiaoLayout(),geometry??loadGeometry()]);
  const group=await createPvgAirfield({airfield:layout,geometry:bed,night});
  const numbers=standNumbers(layout.stands);
  if(numbers){
    group.add(numbers);
    const lighting=group.userData.setNight,dispose=group.userData.dispose;
    group.userData.setNight=value=>{
      lighting(value);
      numbers.material.color.setScalar(value?.52:1);
    };
    group.userData.dispose=()=>{
      numbers.material.map.dispose();numbers.material.dispose();
      dispose();
    };
    group.userData.setNight(night);
  }
  if(aircraft){
    try {await addHongqiaoPlanes(group,layout,{night,renderer});}
    catch(error){group.userData.dispose();throw error;}
  }
  return group;
}

