// From the project root run node tools/bake_shanghai_daylight.mjs.
// World-space lighting cache for the fixed afternoon sun. No photos, web
// access, GL context or DOM are required to rebuild it. X east, Z south.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {MeshBasicMaterial,Matrix4,Vector2,Vector3,ShapeUtils} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {shores,riverCatalog} from '../src/pujiang-sites.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import elevations from '../src/lujiazui-elevations.json' with {type:'json'};
import {sunSlope,lightExtent,encodeCityHeight} from '../src/shanghai-daylight-grid.js';
import {distanceField} from './tower_distance_field.mjs';

const root=fileURLToPath(new URL('../dist/assets/',import.meta.url));
const read=p=>JSON.parse(readFileSync(root+p,'utf8'));
const [left,north,span]=lightExtent;
const intersects=([l,t,r,b])=>l<left+span+200&&r>left-480&&t<north+span+480&&b>north-200;
const bands=[2048,1024].map(n=>({
  n,scale:n/span,top:new Float32Array(n*n),sun:new Float32Array(n*n),finish:new Uint8Array(n*n)
}));
const volumes=[4,8].map(distanceField);
const PROJECT=1,PLAN=0;
let walls=0,models=0,polys=0;
function fill(grid,a,b,c,mode,finish){
  const {n,scale,top,sun}=grid;
  const offsetX=mode===PROJECT?sunSlope[0]:0,offsetZ=mode===PROJECT?sunSlope[1]:0;
  const x=(a.x-left-a.y*offsetX)*scale-.5,z=(a.z-north-a.y*offsetZ)*scale-.5;
  const u=(b.x-a.x-(b.y-a.y)*offsetX)*scale,v=(b.z-a.z-(b.y-a.y)*offsetZ)*scale;
  const m=(c.x-a.x-(c.y-a.y)*offsetX)*scale,k=(c.z-a.z-(c.y-a.y)*offsetZ)*scale;
  const det=u*k-v*m;
  if(Math.abs(det)<1e-7)return;
  const x0=Math.max(0,Math.ceil(x+Math.min(0,u,m))),x1=Math.min(n-1,Math.floor(x+Math.max(0,u,m)));
  const z0=Math.max(0,Math.ceil(z+Math.min(0,v,k))),z1=Math.min(n-1,Math.floor(z+Math.max(0,v,k)));
  const buffer=mode===PROJECT?sun:top;
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
    const s=((i-x)*k-(j-z)*m)/det,t=((j-z)*u-(i-x)*v)/det;
    if(s< -1e-6||t< -1e-6||s+t>1.000001)continue;
    const h=a.y+s*(b.y-a.y)+t*(c.y-a.y),idx=j*n+i;
    if(h<=buffer[idx]||h<1.1)continue;
    buffer[idx]=h;
    if(mode===PLAN)grid.finish[idx]=finish;
  }
}
function triangle(a,b,c,finish){
  if(Math.max(a.y,b.y,c.y)<1.1)return;
  for(const level of bands){
    fill(level,a,b,c,PLAN,finish);
    fill(level,a,b,c,PROJECT,finish);
  }
  for(const v of volumes)v.triangle(a,b,c);
  walls++;
}
function envelope(poly,h,base,finish){
  if(!Number.isFinite(h)||h<2||!poly[0]?.length)return;
  const rings=poly.map(row=>row.map(p=>new Vector2(...p)));
  const tris=ShapeUtils.triangulateShape(rings[0],rings.slice(1));
  const points=rings.flat().map(p=>new Vector3(p.x,h,p.y));
  for(const [i,j,k]of tris)triangle(points[i],points[j],points[k],finish);
  for(const row of rings)for(let i=0;i<row.length;i++){
    const p=row[i],q=row[(i+1)%row.length];
    const a=new Vector3(p.x,base,p.y),b=new Vector3(q.x,base,q.y);
    const c=new Vector3(q.x,h,q.y),d=new Vector3(p.x,h,p.y);
    triangle(a,b,c,finish);
    triangle(c,d,a,finish);
  }
  polys++;
}
function model(group,finish){
  group.updateMatrixWorld(true);
  const mat=new Matrix4(),a=new Vector3(),b=new Vector3(),c=new Vector3();
  group.traverseVisible(o=>{
    if(!o.isMesh||o.userData.excludeFromRiverReflection||o.isInstancedMesh||
      /花簇|绿篱|灌木|灯光|门窗|字标|台阶边缘|标线/.test(o.name))return;
    const {attributes:{position},index}=o.geometry;
    const point=(p,i)=>p.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(mat);
    mat.copy(o.matrixWorld);
    // The roof channel is a conservative envelope. A spire thinner than
    // a texel should still reach its summit. Do not give the same spire
    // a four-metre-wide opaque shadow in the light-space depth channel.
    for(let i=0;i<position.count;i++){
      a.fromBufferAttribute(position,i).applyMatrix4(mat);
      if(a.y<200)continue;
      for(const level of bands){
        const {scale,n,top}=level;
        const x=Math.floor((a.x-left)*scale),z=Math.floor((a.z-north)*scale);
        if(x<0||z<0||x>=n||z>=n)continue;
        if(top[x+z*n]<a.y){
          top[x+z*n]=a.y;
          level.finish[x+z*n]=finish;
        }
      }
    }
    for(let i=0;i<(index?.count??position.count);i+=3){
      point(a,i);point(b,i+1);point(c,i+2);
      triangle(a,b,c,finish);
    }
  });
  models++;
}

const catalog=riverCatalog(read('city-world/landmarks/catalog.json').entries);
const done=new Set(),idOf=n=>n<0?'r'+(-n):'w'+n;
const painted=new Set(['oriental-pearl','shanghai-tower','jin-mao','world-financial-center',
  'bank-of-china','super-brand-mall','convention-center']);
// Decode only geometry. The silhouettes include the opening in SWFC, the
// narrowing Jin Mao terraces, Pearl spheres and the twisted outer skin.
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const neutral=new MeshBasicMaterial();
loader.register(()=>({name:'DAYLIGHT_GEOMETRY_ONLY',loadMaterial:()=>Promise.resolve(neutral)}));
for(const entry of catalog){
  if(!painted.has(entry.id))continue;
  const buf=readFileSync(root+'../'+entry.url);
  const {scene}=await loader.parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length),'');
  scene.position.set(...entry.position);
  scene.rotation.y=entry.rotationYRadians??0;
  scene.scale.setScalar(entry.scale??1);
  model(scene,entry.id==='jin-mao'?185:232);
  for(const id of entry.replaceIds)done.add(idOf(id));
}
for(const site of shores){
  if(!intersects(site.bounds)||!site.replaceIds.length||!['plazas','mall','x3','aia','ring',
    'dongyuan','dongcheng','yincheng','fucheng','magnolia','changzhi','ferry','passage'].includes(site.shoreScene))continue;
  const record=shoreModel(site.shoreScene,false);
  model(record.group,189);
  record.release();
  for(const id of site.replaceIds)done.add(idOf(id));
}
const survey=read('shanghai/districts.json');
const registered=new Set(catalog.filter(e=>e.id.startsWith('waterfront-')).flatMap(e=>(e.surveyIds??e.replaceIds??[]).map(idOf)));
const custom=new Set(done);
for(const b of survey.buildings){
  if(b.covered||!registered.has(b.id)||custom.has(b.id)||custom.has(b.parent))continue;
  const h=elevations[b.id]?.h??b.h;
  for(const p of b.poly)envelope(p,h,elevations[b.id]?.base??b.base??0,h>76?211:123);
  done.add(b.id);
}
for(let j=Math.floor((north-200)/1024);j<=Math.floor((north+span+480)/1024);j++)
  for(let i=Math.floor((left-480)/1024);i<=Math.floor((left+span+200)/1024);i++){
    const name='city-world/tiles/'+i+'_'+j+'.json';
    if(!existsSync(root+name))continue;
    for(const [h,r,y,style,holes,id] of read(name).b){
      if(done.has(idOf(id)))continue;
      envelope([r,...(holes??[])],h,y??0,style===1?204:h>63?134:67);
    }
  }

// Cosine-weighted hemispherical sky visibility at street level. The
// maximum slope, rather than a sum, prevents a row of overlapping roofs
// from darkening the same part of the sky multiple times.
function bake({n,scale,top,sun,finish}){
  const pixels=Buffer.alloc(4*n*n),directions=16;
  const sectors=Array.from({length:directions},(_,k)=>{
    const a=(k+.37)*Math.PI*2/directions,points=[];
    let last;
    for(let d=1.82;d<510;d*=1.53){
      const x=Math.round(d*scale*Math.cos(a)),z=Math.round(d*scale*Math.sin(a));
      const key=x+z*n;
      if(key!==last&&key!==0)points.push([x,z,key,scale/Math.hypot(x,z)]);
      last=key;
    }
    return points;
  });
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    const i=x+z*n,h=top[i],start=h+1.7;
    let sum=0;
    for(const sector of sectors){
      let horizon=0;
      for(let j=0;j<sector.length;j++){
        const p=sector[j];
        if(x+p[0]<0||x+p[0]>=n||z+p[1]<0||z+p[1]>=n)break;
        const tangent=(top[i+p[2]]-start)*p[3];
        if(tangent>horizon)horizon=tangent;
      }
      sum+=1/(1+horizon*horizon);
    }
    pixels[i*4]=encodeCityHeight(h);
    pixels[i*4+1]=encodeCityHeight(sun[i]);
    pixels[i*4+2]=Math.round(255*sum/directions);
    pixels[i*4+3]=finish[i];
  }
  const packed=gzipSync(pixels,{level:9});
  writeFileSync(root+'shanghai/daylight-'+n+'.bin.gz',packed);
  console.log(n,packed.length,'bytes');
}
console.log(models,'models',polys,'survey footprints',walls,'triangles');
for(const level of bands)bake(level);

for(const field of volumes){
  const bytes=field.finish();
  const packed=gzipSync(bytes,{level:9});
  writeFileSync(root+'shanghai/curtain-rays-'+field.step+'.bin.gz',packed);
  console.log('3D',field.step,bytes.length,packed.length);
}
