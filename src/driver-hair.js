import {hairCut,cutMaterial} from './driver-hair-cuts.js';
import {skullRelief} from './driver-contours.js';
import { BufferGeometry, SkinnedMesh, TextureLoader, RepeatWrapping, SRGBColorSpace,
  Float32BufferAttribute, Uint16BufferAttribute, Vector3, MathUtils } from 'three';
import scalpIndex from './driver-scalp-index.json' with {type:'json'};
import { GameModelLoader } from './game-model-loader.js';

let template, loading, originalFit, cutFinish, strands;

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
  const degree=new Uint16Array(position.count);
  for(const v of raw)degree[v]++;
  for(let i=0;i<raw.length;i+=3){
    const a=raw[i],b=raw[i+1],c=raw[i+2];
    // The scan includes an isolated triangle detached from the long ends.
    if(degree[a]+degree[b]+degree[c]===3)continue;
    const d=mid(a,b),e=mid(b,c),f=mid(c,a);
    index.push(a,d,f,b,e,d,c,f,e,d,e,f);
  }
  // Complete the inner rim of the scanned locks between temple and
  // collar. Taper each strip and blend its root from Head to Neck so a
  // turn cannot expose the angular cut at the edge of the old hair.
  const rootCount=xyz.length/3;
  const locks=new Array(rootCount).fill(0);
  for(const side of [-1,1])for(let k=0;k<3;k++){
    for(let row=0;row<=34;row++){
      const t=row/34,y=1.685-t*(.275+.017*k);
      const curve=.043+.026*Math.sin(3.8*t)+.017*t+.006*k;
      const wave=.006*Math.sin(t*7+.46*side+.38*k);
      const depth=.063+.010*Math.cos(5*t)+.034*t;
      const width=(.014-.003*k)*(.05+Math.sin(Math.PI*t)**.55);
      const neck=MathUtils.smoothstep(t,.48,.96);
      for(let i=0;i<=4;i++){
        const u=i/2-1,at=xyz.length/3;
        xyz.push(side*(curve+wave+width*u),y,depth+.005*(1-u*u)-.006*u-.003*k);
        bones.push(4,3,2,0);strength.push(1-neck,.72*neck,.28*neck,0);
        st.push(i/4,t);locks.push(1);
        if(row&&i)index.push(at-6,at-1,at,at-6,at,at-5);
      }
    }
  }
  const refined=new BufferGeometry();
  refined.setAttribute('_lock',new Float32BufferAttribute(locks,1));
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
function strandMap(){
  if (typeof document === 'undefined') return null;
  if(strands)return strands;
  const detail = new TextureLoader().load('assets/routes/bund-lujiazui/people/driver-hair-strands.webp',()=>
    globalThis.dispatchEvent?.(new Event('driver-appearance-texture')));
  detail.colorSpace = SRGBColorSpace;
  detail.wrapS = RepeatWrapping;
  detail.anisotropy = 4;
  strands=detail;
  return strands;
}
function addStrands(material) {
  const detail=strandMap();
  if(!detail)return;
  material.roughness = .76;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float _lock;varying float lockMask;varying vec3 strandBind;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstrandBind=position;lockMask=_lock;');
    shader.uniforms.strands = {value:detail};
    shader.fragmentShader = 'varying float lockMask;varying vec3 strandBind; uniform sampler2D strands;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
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
        float filterWidth=fwidth(flow);
        float threads=(.052*sin(flow*2367.)+.075*cos(flow*907.+sin(flow*411.)))*clamp(1.-filterWidth*380.,0.,1.);
        float filament=clamp((strand.r-.038)*5.2,-.16,.34)+threads;
        float ribbon=cos(flow*283.+.72*sin(drop*10.))*.055;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.013,.011,.011),lockMask);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.020,.016,.014),.45)*(1.+filament+ribbon);
        float centre=abs(h.x+.005+.045*h.z);
        float part=(1.-smoothstep(.0001,.0014,centre))*smoothstep(1.673,1.722,h.y)*smoothstep(-.11,-.035,h.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.170,.143),part*.21);
      }`);
  };
  material.customProgramCacheKey=()=> 'driver-photographic-strands-v1';
}
export function preloadDriverHair() {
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
  // Sample the forward envelope of the fitted top in centimetre slices.
  // Use neighbouring rows as well so long triangles clear a raised collar.
  // Only move hair, never the body mesh or the skeleton.
  function clearClothing(geometry){
    if(!hair?.visible||!geometry||scan!=='cropped-trousers')return;
    const pos=geometry.attributes.position,pattern=geometry.attributes._fitPattern;
    const stampKey=stamp+'/'+geometry.id+'/'+pos.version;
    if(hair.userData.clearance===stampKey)return;
    hair.userData.clearance=stampKey;
    const depth=new Float32Array(55),back=new Float32Array(55);
    for(let i=0;i<pos.count;i++){
      if(pattern.getY(i)>.42||Math.abs(pos.getX(i))>.145)continue;
      const row=Math.round(pos.getY(i)*100)-100;
      if(row<0||row>=depth.length)continue;
      for(let k=Math.max(0,row-4);k<=Math.min(row+4,depth.length-1);k++){
        depth[k]=Math.max(depth[k],pos.getZ(i)-.002*Math.abs(row-k));
        back[k]=Math.min(back[k],pos.getZ(i)+.002*Math.abs(row-k));
      }
    }
    const point=hair.geometry.attributes.position, {smoothstep}=MathUtils;
    for(let i=0;i<point.count;i++){
      const y=point.getY(i),x=Math.abs(point.getX(i)),z=rest.getZ(i);
      if(y>1.51||y<1.02)continue;
      const row=Math.floor(y*100)-100;
      if(z<.001){
        if(!hair.userData.cut)continue;
        const base=hair.userData.baseZ[i];
        const behind=(back[row-1]+2*back[row]+back[row+1])/4;
        const fade=smoothstep(-z,.01,.063)*(1-smoothstep(y,1.42,1.51));
        point.setZ(i,MathUtils.lerp(base,Math.min(base,behind-.009+.32*(z+.085)),fade));
        continue;
      }
      const top=(depth[row-1]+2*depth[row]+depth[row+1])/4;
      const weight=smoothstep(z,.001,.032)*(1-smoothstep(y,1.405,1.51));
      const fringe=hair.geometry.attributes._lock?.getX(i)??0;
      const outside=hair.userData.cut?top+.006+.25*(z-.085)-.017*smoothstep(x,.096,.135):top+.007+.38*(z-.037)-.022*smoothstep(x,.095,.154)-.011*fringe;
      const base=hair.userData.baseZ[i];
      point.setZ(i,MathUtils.lerp(base,Math.max(base,outside),weight));
    }
    point.needsUpdate=true;
    hair.geometry.computeVertexNormals();
  }
  function conform(){
    if(!hair||!settings)return;
    const jacket=['mini','jk'].includes(settings.outfit)?settings.skirtTop:settings.outfit;
    const key=[settings.skullWidth,settings.occiput,settings.crown,settings.foreheadSlope,settings.crownSweep,settings.templeVolume,settings.chestDepth,jacket,settings.faceProfile].join('/');
    if(key===stamp)return;
    stamp=key;
    const target=hair.geometry.attributes.position, a=target.array;
    a.set(rest.array);
    let j;
    const move=(name,x,y,z)=>{
      const k=settings[name]||0;
      a[j]+=x*k;a[j+1]+=y*k;a[j+2]+=z*k;
    };
    // Keep the photographed part and ears registered. Shape the locks
    // below the temples independently of the head and neck measurements.
    const {smoothstep,lerp}=MathUtils;
    const [length,sweep,wave]=({
      wonyoung:[.098,-.014,.006],irene:[-.035,.016,.012],
      karina:[.057,.019,.002],yifei:[.034,-.024,.013],
    })[settings.faceProfile]??[0,0,.005];
    const ease=jacket==='puffer'?.021:jacket==='redLeather'?.012:.003;
    for(j=0;j<a.length;j+=3){
      skullRelief(scan,a[j],a[j+1],a[j+2],move);
      if(scan!=='cropped-trousers'||hair.userData.cut)continue;
      if(hair.geometry.attributes._lock.getX(j/3)){
        const fall=1-smoothstep(a[j+1],1.44,1.60);
        const cheek=1-smoothstep(Math.abs(a[j+1]-1.54),.010,.086);
        a[j]+=Math.sign(a[j])*(-.017*fall-(a[j]<0?.014:.005)*cheek+.002*settings.faceWidth);
        a[j+2]+=.008*cheek;
        a[j+2]+=fall*.004;
        continue;
      }
      const x=a[j],y=a[j+1],z=a[j+2],ax=Math.abs(x);
      const fall=1-smoothstep(y,1.26,1.55), front=smoothstep(z,.001,.060);
      const side=Math.sign(x);
      // Bring the back fall toward the spine. Keep the roots off the
      // photographed scalp so it cannot cut through the crown.
      const crown=smoothstep(y,1.636,1.71);
      a[j]*=1+.04*crown;
      a[j+2]+=.008*crown*front;
      if(settings.faceProfile==='wonyoung'||settings.faceProfile==='yifei'){
        // Leave the outer canthus clear in profile. Bring the part down
        // toward the temples and sweep the lower locks past the jaw.
        const temple=smoothstep(y,1.475,1.566)*(1-smoothstep(y,1.62,1.687));
        const bridge=smoothstep(ax,.035,.071);
        a[j+2]-=.022*temple*bridge*smoothstep(z,.004,.084);
        const jaw=1-smoothstep(Math.abs(y-1.538),.014,.076);
        a[j]-=side*.012*jaw*smoothstep(ax,.021,.07);
        a[j+2]+=.012*jaw*smoothstep(z,-.02,.044);
        a[j]-=side*.002*temple*front;
        a[j+1]-=.007*smoothstep(y,1.645,1.679)*(1-smoothstep(y,1.686,1.728))*front;
      }
      const contour=smoothstep(y,1.62,1.70)*(1-smoothstep(y,1.70,1.74));
      a[j]+=side*.004*contour*smoothstep(ax,.045,.085);
      const faceFrame=smoothstep(y,1.44,1.54)*(1-smoothstep(y,1.60,1.69));
      a[j]-=side*.008*faceFrame*smoothstep(ax,.042,.094);
      a[j+2]+=.012*faceFrame*front;
      const tip=1-smoothstep(y,1.24,1.39);
      a[j]+=fall*(sweep+wave*Math.sin((1.44-y)*37+side))+
        (side*.106-x)*front*(.12*fall+.37*tip)+.005*side*tip;
      a[j+1]-=fall*(length+front*tip*(.016+.018*Math.sin(85*x+side)));
      const neck=1-smoothstep(y,1.32,1.51);
      const depth=.041+.009*Math.cos((y-1.28)*21)+.024*(settings.chestDepth||0)+ease;
      a[j+2]+=neck*lerp(.021*tip,depth,front)-.023*front*tip*fall;
    }
    hair.userData.baseZ??=new Float32Array(target.count);
    for(let i=0;i<target.count;i++)hair.userData.baseZ[i]=target.getZ(i);
    hair.userData.clearance=null;
    target.needsUpdate=true;
    hair.geometry.computeVertexNormals();
    hair.geometry.computeBoundingSphere();
  }
  function mount() {
    if (!wanted || disposed || hair) return;
    const cut=settings.hair!=='long';
    if(cut)cutFinish??=cutMaterial(strandMap());
    let geometry = cut?hairCut(settings.hair):template.geometry;
    if (scan === 'tied-knit') {
      if (!originalFit) {
        originalFit = geometry.clone();
        originalFit.translate(0,-.012,-.053);
        originalFit.scale(.97,1,.97);
      }
      geometry = originalFit;
    }
    rest=geometry.attributes.position;
    hair = new SkinnedMesh(geometry.clone(),cut?cutFinish:template.material);
    hair.userData.cut=cut;
    hair.userData.style=settings.hair;
    conform();
    hair.name = {long:'扫描中分长发',straight:'黑长直',bangs:'空气刘海',bob:'齐颌短发'}[settings.hair];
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
    clearClothing,
    set(visible,value) {
      if(hair&&hair.userData.style!==value.hair){
        hair.removeFromParent();
        hair.geometry.dispose();
        hair=rest=stamp=null;
      }
      settings=value;
      if(visible)conform();
      wanted = visible;
      if (hair) hair.visible = visible;
      else if (visible && (template || value.hair!=='long')) mount();
      else if (visible && !pending) {
        pending = true;
        preloadDriverHair().then(() => {
          if (disposed || !wanted || hair) return;
          mount(); onReady();
          globalThis.dispatchEvent?.(new Event('driver-appearance-texture'));
        })
          .catch(error=>console.warn('车手长发加载失败',error)).finally(()=>{ pending=false; });
      }
    },
    dispose() { disposed=true; hair?.removeFromParent();hair?.geometry.dispose(); },
  };
}
