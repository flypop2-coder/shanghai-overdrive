import {skullRelief} from './driver-contours.js';
import { BufferGeometry, SkinnedMesh, TextureLoader, RepeatWrapping, SRGBColorSpace,
  Float32BufferAttribute, Uint16BufferAttribute, Vector3, MathUtils } from 'three';
import scalpIndex from './driver-scalp-index.json' with {type:'json'};
import { GameModelLoader } from './game-model-loader.js';

let template, loading, originalFit;

// Refine the silhouette once for close inspection. Project edge midpoints
// onto both tangent planes and use a shared normal at each UV seam so that
// the centre part stays closed at the crown and over the temples.
function smoothLocks(g){
  const {position,normal,uv,_hair_joint:joints,_hair_weight:weights}=g.attributes;
  const points=[],normals=[],weld=new Map(),edges=new Map(),index=[];
  const xyz=Array.from(position.array),st=Array.from(uv.array);
  const bones=Array.from(joints.array),strength=Array.from(weights.array);
  for(let i=0;i<position.count;i++){
    const p=new Vector3().fromBufferAttribute(position,i);
    const id=p.toArray().map(n=>Math.round(n*100000)).join(',');
    if(!weld.has(id))weld.set(id,new Vector3());
    points.push(p);
    normals.push(weld.get(id).add(new Vector3().fromBufferAttribute(normal,i)));
  }
  for(const v of weld.values())v.normalize();
  function mid(a,b){
    const id=Math.min(a,b)*position.count+Math.max(a,b);
    if(edges.has(id))return edges.get(id);
    const n=xyz.length/3,d=points[b].clone().sub(points[a]);
    const p=points[a].clone().lerp(points[b],.5);
    const k=.125*MathUtils.smoothstep(p.y,1.44,1.6);
    p.addScaledVector(normals[a],-k*d.dot(normals[a])).addScaledVector(normals[b],k*d.dot(normals[b]));
    xyz.push(...p.toArray());
    st.push((uv.getX(a)+uv.getX(b))*.5,(uv.getY(a)+uv.getY(b))*.5);
    const mix=new Map();
    for(const i of [a,b])for(let j=i*4;j<i*4+4;j++)mix.set(bones[j],(mix.get(bones[j])||0)+strength[j]);
    const best=[...mix].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=best.reduce((s,e)=>s+e[1],0);
    for(let i=0;i<4;i++){
      bones.push(best[i]?.[0]??0);
      strength.push((best[i]?.[1]??0)/sum);
    }
    edges.set(id,n);return n;
  }
  const raw=g.index.array;
  for(let i=0;i<raw.length;i+=3){
    const a=raw[i],b=raw[i+1],c=raw[i+2],d=mid(a,b),e=mid(b,c),f=mid(c,a);
    index.push(a,d,f,b,e,d,c,f,e,d,e,f);
  }
  const refined=new BufferGeometry();
  refined.setAttribute('position',new Float32BufferAttribute(xyz,3));
  refined.setAttribute('uv',new Float32BufferAttribute(st,2));
  refined.setAttribute('skinIndex',new Uint16BufferAttribute(bones,4));
  refined.setAttribute('skinWeight',new Float32BufferAttribute(strength,4));
  refined.setIndex(index);
  refined.computeVertexNormals();
  return refined;
}
// The scan supplies the volume and UVs. A photographed lock restores the finer
// filament detail that the full-body scan's distant texture cannot resolve.
function addStrands(material) {
  if (typeof document === 'undefined') return;
  const detail = new TextureLoader().load('assets/routes/bund-lujiazui/people/driver-hair-strands.webp',()=>
    globalThis.dispatchEvent?.(new Event('driver-appearance-texture')));
  detail.colorSpace = SRGBColorSpace;
  detail.wrapS = RepeatWrapping;
  detail.anisotropy = 4;
  material.roughness = .76;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 strandBind;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstrandBind=position;');
    shader.uniforms.strands = {value:detail};
    shader.fragmentShader = 'varying vec3 strandBind; uniform sampler2D strands;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      {
        vec3 h=strandBind;
        float drop=max(0.,1.727-h.y);
        float lateral=abs(h.x);
        float frontal=smoothstep(.006,.083,h.z);
        float sweep=lateral-.094*(1.-exp(-drop*20.));
        float flow=mix(h.z+.035*sweep,sweep+.009*sin(drop*12.),frontal);
        float across=flow*7.2+sign(h.x)*.22;
        float along=clamp((drop+.70*lateral)/.65,0.,1.);
        vec3 strand=texture2D(strands,vec2(across,1.-along)).rgb;
        float filament=clamp((strand.r-.038)*5.2,-.16,.34);
        float ribbon=cos(flow*283.+.72*sin(drop*10.))*.055;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.020,.016,.014),.45)*(1.+filament+ribbon);
        float centre=abs(h.x+.005+.045*h.z);
        float part=(1.-smoothstep(.0001,.0014,centre))*smoothstep(1.673,1.722,h.y)*smoothstep(-.11,-.035,h.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.170,.143),part*.21);
      }`);
  };
  material.customProgramCacheKey=()=> 'driver-photographic-strands-v1';
}
function load() {
  return loading ??= new GameModelLoader().loadAsync('assets/routes/bund-lujiazui/people/driver-long-hair.glb')
    .then(({scene}) => {
      template = scene.getObjectByProperty('isMesh',true);
      addStrands(template.material);
      template.geometry=smoothLocks(template.geometry);
      return template;
    }).catch(error => { loading = null; throw error; });
}

// UV-island and colour membership was measured on the two original scans.
// Remove the old bun and lengths while preserving the surrounding neck and ears.
export function longHairBase(base,scan) {
  const scalp = Uint8Array.from(atob(scalpIndex[scan]),x=>x.charCodeAt(0));
  const g = new BufferGeometry(), indices = [], original = base.index.array;
  const bind=base.attributes._driverRest??base.attributes.position;
  // The underside of the tied bun shares the neck's atlas island. Exclude
  // those residual triangles using bind positions, independent of sliders.
  const knot=i=>bind.getY(i)>1.506 && bind.getZ(i)<-.073;
  for (const {start,count,materialIndex} of base.groups) {
    const begin = indices.length;
    for (let i=start;i<start+count;i+=3) {
      const triangle=(i-start)/3;
      if (materialIndex===0 && (scalp[triangle>>3] & (1<<(triangle%8)))) continue;
      if(scan==='cropped-trousers'&&(knot(original[i])||knot(original[i+1])||knot(original[i+2])))continue;
      indices.push(original[i],original[i+1],original[i+2]);
    }
    g.addGroup(begin,indices.length-begin,materialIndex);
  }
  for (const [key,attribute] of Object.entries(base.attributes)) g.setAttribute(key,attribute);
  g.morphTargetsRelative=base.morphTargetsRelative;
  g.morphAttributes=base.morphAttributes;
  g.setIndex(indices);
  return g;
}
export function createDriverHair(driver,scan,onReady) {
  let hair, rest, settings, stamp, wanted = false, pending = false, disposed = false;
  function conform(){
    if(!hair||!settings)return;
    const key=[settings.skullWidth,settings.occiput,settings.crown,settings.foreheadSlope,settings.crownSweep,settings.templeVolume].join('/');
    if(key===stamp)return;
    stamp=key;
    const target=hair.geometry.attributes.position, a=target.array;
    a.set(rest.array);
    let j;
    const move=(name,x,y,z)=>{
      const k=settings[name]||0;
      a[j]+=x*k;a[j+1]+=y*k;a[j+2]+=z*k;
    };
    for(j=0;j<a.length;j+=3)skullRelief(scan,a[j],a[j+1],a[j+2],move);
    target.needsUpdate=true;
    hair.geometry.computeVertexNormals();
    hair.geometry.computeBoundingSphere();
  }
  function mount() {
    if (!wanted || disposed || hair || !template) return;
    let geometry = template.geometry;
    if (scan === 'tied-knit') {
      if (!originalFit) {
        originalFit = geometry.clone();
        originalFit.translate(0,-.012,-.053);
        originalFit.scale(.97,1,.97);
      }
      geometry = originalFit;
    }
    rest=geometry.attributes.position;
    hair = new SkinnedMesh(geometry.clone(),template.material);
    conform();
    hair.name = '扫描中分长发';
    hair.castShadow = true;
    hair.frustumCulled = false;
    hair.position.copy(driver.position);
    hair.quaternion.copy(driver.quaternion);
    hair.scale.copy(driver.scale);
    driver.parent.add(hair);
    hair.bind(driver.skeleton,driver.bindMatrix);
  }
  return {
    get ready() { return Boolean(hair); },
    set(visible,value) {
      settings=value;
      if(visible)conform();
      wanted = visible;
      if (hair) hair.visible = visible;
      else if (visible && template) mount();
      else if (visible && !pending) {
        pending = true;
        load().then(() => {
          if (disposed || !wanted) return;
          mount(); onReady();
          globalThis.dispatchEvent?.(new Event('driver-appearance-texture'));
        })
          .catch(error=>console.warn('车手长发加载失败',error)).finally(()=>{ pending=false; });
      }
    },
    dispose() { disposed=true; hair?.removeFromParent();hair?.geometry.dispose(); },
  };
}
