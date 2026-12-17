import {Float32BufferAttribute} from 'three';
import {quay,bankWays} from './dongchang-layout.js';

// Short downward washes. The two sloping ends of a track quad may have
// different widths. Store the lateral distance to each edge at both ends.
// Distances to the LED strips are baked once when the bridge is streamed.
function trackLamps(mesh,material,rails){
  const p=mesh.geometry.attributes.position,data=new Float32Array(2*p.count);
  const grid=new Map(),cell=(x,z)=>Math.floor(x/4)*4096+Math.floor(z/4);
  for(const [a,b,y,Y]of rails){
    const [x,z]=a,u=b[0]-x,v=b[1]-z;
    const n=Math.ceil(Math.hypot(u,v)/.94);
    for(let i=0;i<=n;i++){
      const X=x+u*i/n,Z=z+v*i/n,H=y+(Y-y)*i/n;
      const id=cell(X,Z);
      if(!grid.has(id))grid.set(id,[]);
      grid.get(id).push([X,Z,H]);
    }
  }
  const dist=i=>{
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i),id=cell(x,z);
    let d=16;
    for(let k=-1;k<=1;k++)for(let j=-1;j<=1;j++){
      const row=grid.get(id+k+j*4096);
      if(row)for(const [u,v,h]of row)d=Math.min(d,(x-u)**2+(z-v)**2+3*(y-h)**2);
    }
    return Math.sqrt(d);
  };
  for(let i=0;i<p.count;i+=6){
    for(const [l,r] of [[i,i+5],[i+1,i+2]]){
      const w=Math.hypot(p.getX(l)-p.getX(r),p.getZ(l)-p.getZ(r)),a=dist(l),b=dist(r);
      data[l*2]=a;data[l*2+1]=b+w;
      data[r*2]=a+w;data[r*2+1]=b;
    }
    data[i*2+6]=data[i*2];data[i*2+7]=data[i*2+1];
    data[i*2+8]=data[i*2+4];data[i*2+9]=data[i*2+5];
  }
  mesh.geometry.setAttribute('railDistance',new Float32BufferAttribute(data,2));
  return nightLight(material,'track','attribute vec2 railDistance;','railDistance',`
    float d=min(dockPosition.x,dockPosition.y);
    float bounce=.045+.22/(1.+d*d*1.91);
    totalEmissiveRadiance+=dockNight*vec3(1.,.79,.49)*bounce*
      (vec3(.053)+1.08*diffuseColor.rgb);
  `);
}
function nightLight(mat,key,attrib,value,wash){
  const amount={value:0};
  mat.onBeforeCompile=shader=>{
    shader.uniforms.dockNight=amount;
    const varying='varying vec2 dockPosition; varying float dockY;\n';
    shader.vertexShader=attrib+varying+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ndockY=position.y;dockPosition='+value+';');
    shader.fragmentShader='uniform float dockNight;'+varying+shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\nif (dockNight>.0) {\n'+wash+'\n}');
  };
  mat.customProgramCacheKey=()=>'dongchang-light-'+key;
  return enabled=>amount.value=Number(!!enabled);
}
const vec=([x,z])=>'vec2('+x.toFixed(5)+','+z.toFixed(5)+')';
const origin=quay(0,0);
const along=quay(1,0).map((v,i)=>v-origin[i]),normal=[-along[1],along[0]];
const local='vec2(dot(position.xz-'+vec(origin)+','+vec(along)+'),dot(position.xz-'+vec(origin)+','+vec(normal)+'))';
export const quayLamps=[[11.64,61.36],[46.93,62.22],[65.67,44.29],[105.36,27.32],[155.37,30.27],[181.6,27.8]];
const pools=[...quayLamps,[201.67,34.3],[225.1,34.4],[197.65,58.1],[227.7,58.1],
  ...[165245201,165245204,165245208].map(id=>quay.local(...bankWays[id][0]))];
export function deckLighting(model,path,rubber,rails){
  const paint=trackLamps(path,rubber,rails);
  const steps=model.group.getObjectByName('花岗岩广场与步道');
  const floorLight=nightLight(steps.material,'square','',local,`
    vec2 p=dockPosition;
    float flux=0.;
    if(dockY>.35 && dockY<6.2) {
      if(p.x>149. && p.x<194. && p.y<20.) flux=.124;
      if(p.x> -16. && p.x<21. && p.y>22.) flux=.108;
      if(p.x>20. && p.x<66. && p.y<48. && dockY>4.65) flux=.061;
      if(p.y>76.) flux=.067;
    } else if(p.x> -21. && p.x<242. && p.y>8.){
      float dist=130.;
      vec2 diff;
      ${pools.map(p=>'diff=p-'+vec(p)+';dist=min(dist,dot(diff,diff));').join('\n')}
      flux=.195*max(0.,1.-dist/130.)/(1.+.068*dist);
      if(p.x>185. && p.x<242. && p.y>72.){
        float dx=mod(p.x-186.3+2.28,4.56)-2.28;
        flux+=.126/(1.+.225*dx*dx+.107*(p.y-77.42)*(p.y-77.42));
      }
      if(p.x>180. && p.x<225. && p.y<33.){
        vec2 q=p-vec2(196.52,22.91);
        flux+=.17/(1.+.031*dot(q,q));
      }
    }
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.818,.619)*flux;
  `);
  return night=>{paint(night);floorLight(night);};
}
