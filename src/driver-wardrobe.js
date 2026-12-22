import * as T from 'three';
import { createFittedOutfit, fittedScanCut, fittedScanMaterial, fittedBodySurface } from './driver-fitted-clothing.js';
import { hosieryMaterial } from './driver-fabrics.js';
import { skirtCut } from './driver-skirt-drape.js';
import { waistRadius } from './driver-cloth-fit.js';
import { bindGarmentShape } from './driver-sculpt.js';
import { skinColor } from './driver-skin.js';
import skirtPanel from './driver-skirt-panel.json' with {type:'json'};

// Skirt carrier preserves the original Marvelous Designer pleats, belt and UVs.
// Both rigs name their 17 joints identically; never bind a second skeleton.
const skirtKinds = new Set(['mini','jk']);
const smooth = (a,b,x) => T.MathUtils.smoothstep(x,a,b);
const vec = () => new T.Vector3();
const restMatrix = new T.Matrix4();
function joint(mesh,name) {
  const index=mesh.skeleton.bones.findIndex(b=>b.name===name);
  return {index, point:vec().setFromMatrixPosition(restMatrix.copy(mesh.skeleton.boneInverses[index]).invert())};
}
function readArray(value,Type) {
  return new Type(Uint8Array.from(atob(value), c=>c.charCodeAt(0)).buffer);
}
let pattern, panel;
function skirtData() {
  return panel??={pos:readArray(skirtPanel.positions,Int16Array),uv:readArray(skirtPanel.uv,Uint16Array),
    plain:readArray(skirtPanel.plain,Uint16Array)};
}
function clothMap(){
  if (!pattern && typeof document!=='undefined') {
    pattern=new T.TextureLoader().load('assets/routes/bund-lujiazui/people/driver-skirt-tartan.webp',()=>globalThis.dispatchEvent?.(new Event('driver-appearance-texture')));
    pattern.colorSpace=T.SRGBColorSpace;pattern.flipY=false;pattern.anisotropy=4;
  }
  return pattern;
}
function fabric(color,options={}){
  return new T.MeshPhysicalMaterial({color,metalness:0,roughness:.83,side:T.DoubleSide,
    sheen:.22,sheenColor:0xb0aeb2,sheenRoughness:.68,...options});
}
function skinGeometry(points,indices,joints,weights,extras={}){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  geometry.setIndex(indices);
  if(extras.uv)geometry.setAttribute('uv',new T.Float32BufferAttribute(extras.uv,2));
  if(extras.colors)geometry.setAttribute('color',new T.Float32BufferAttribute(extras.colors,3));
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  return geometry;
}

// Raised collar and a folded ribbed lining. The lower ring follows the
// shoulders, the top follows the neck without inheriting a helmet turn.
function makeCollar(mesh,style,scan){
  const p=[],idx=[],j=[],w=[],colors=[];
  const chest=joint(mesh,'Chest'),neck=joint(mesh,'Neck');
  const padded=style==='puffer',female=scan==='cropped-trousers',n=64;
  const rows=[
    [-.084,.126,.111,.76],[-.048,.115,.108,1.12],[-.015,.101,.097,1],
    [.013,.095,.087,1.23],[.019,.089,.083,1.13],[.016,.077,.075,.58],
    [.001,.074,.071,.48],[-.042,.078,.081,.55],
  ];
  for(const [r,[dy,rx,rz,shade]] of rows.entries()){
    const bend=smooth(-.07,.014,dy);
    for(let i=0;i<=n;i++){
      const a=i/n*Math.PI*2,s=Math.sin(a),c=Math.cos(a);
      const front=Math.max(0,c),radius=1-.057*Number(female)-.069*Number(!padded);
      const x=rx*s*radius,z=rz*c*radius+.004;
      const y=neck.point.y+dy-(padded?.012:.028)-Math.pow(front,5)*(.035+(padded?0:.024));
      p.push(x,y,z);j.push(chest.index,neck.index,0,0);
      const part=.09+.55*bend;w.push(1-part,part,0,0);
      const dye=new T.Color(padded?0x454e46:0x293039).multiplyScalar(shade);
      if(i===0||i===n)dye.multiplyScalar(.43);
      colors.push(dye.r,dye.g,dye.b);
      const k=p.length/3-1;
      if(r&&i)idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
    }
  }
  return [skinGeometry(p,idx,j,w,{colors}),fabric(0xffffff,{vertexColors:true,roughness:padded?.68:.83}),'夹克翻领与里衬'];
}

function makeSkirt(mesh,style,scan){
  const hips=joint(mesh,'Hips'),l=joint(mesh,'LeftUpperLeg'),r=joint(mesh,'RightUpperLeg');
  const data=style==='jk'?skirtData():null,p=[],j=[],w=[],uv=[];
  const mini=style==='mini', {top,hem:bottom}=skirtCut(style,hips.point.y,joint(mesh,'Neck').point.y);
  const length=top-bottom;
  const width=Math.max(1.,Math.abs(l.point.x-r.point.x)/.224);
  if(!mini)for(let i=0;i<data.pos.length;i+=3){
    const x=data.pos[i]/30000*width,fromY=data.pos[i+1]/30000+1;
    const y=top-(1.035-fromY)*length/.495;
    const z=data.pos[i+2]/30000 + hips.point.z-.006;
    p.push(x,y,z);
    const side=smooth(-.104,.104,x);
    const thigh=smooth(.002,.145,hips.point.y-y);
    j.push(hips.index,l.index,r.index,0);w.push(1-thigh,thigh*side,thigh*(1-side),0);
  }
  if(!mini)for(const n of data.uv)uv.push(n/65535);
  const indices=mini?[]:Array.from(data.plain);
  // The gothic donor has open sides underneath detachable straps. A bias-cut
  // plaid lining forms a complete skirt in motion, even above both thighs.
  const hem=bottom+(mini?0:.011),segments=mini?96:64,rows=mini?27:15;
  const start=p.length/3;
  for(let row=0;row<rows;row++){
    const t=row/(rows-1), y=T.MathUtils.lerp(top,hem,t);
    for(let s=0;s<=segments;s++){
      const angle=Math.PI*2*s/segments,pleat=(1-Math.cos(16*angle))*.5;
      const rx=(.157+.043*Math.sin(.5*Math.PI*t))*(1-.022*t*pleat)*width;
      const rz=(.103+.031*Math.sin(.5*Math.PI*t))*(1-.050*t*pleat);
      const x=rx*Math.cos(angle),z=hips.point.z-.010+rz*Math.sin(angle);
      p.push(x,y+(mini?.007*(1-t)*Math.sin(-angle):0),z);const side=smooth(-.104,.104,x);
      const thigh=smooth(.002,.145,hips.point.y-y);
      j.push(hips.index,l.index,r.index,0);w.push(1-thigh,thigh*side,thigh*(1-side),0);
      if(mini)uv.push(s/segments,t);
      else uv.push(.11+.72*(1-Math.abs(2*((s/segments*2)%1)-1)),.032+.225*(1-Math.abs(2*t-1)));
      if(row && s){const k=start+row*(segments+1)+s;indices.push(k-segments-2,k,k-1,k-segments-2,k-segments-1,k);}
    }
  }
  // A dark inset facing closes the underside. Both lobes follow their
  // corresponding thigh, including when the knees spread in a bucket seat.
  const liningStart=p.length/3,liningRows=5;
  for(let row=0;row<=liningRows;row++){
    const radius=row/liningRows;
    for(let s=0;s<=segments;s++){
      const angle=2*Math.PI*s/segments,x=.196*width*radius*Math.cos(angle);
      const y=hem+.030+.041*(1-radius),z=hips.point.z-.010+.129*radius*Math.sin(angle);
      p.push(x,y,z);const side=smooth(-.104,.104,x);
      j.push(hips.index,l.index,r.index,0);w.push(0,side,1-side,0);
      if(mini)uv.push(s/segments,2);
      else uv.push(.936+.02*radius*Math.cos(angle),.556+.02*radius*Math.sin(angle));
      if(row && s){const k=liningStart+row*(segments+1)+s;indices.push(k-segments-2,k,k-1,k-segments-2,k-segments-1,k);}
    }
  }
  if(!mini){
    // Register the waistband to the actor's own scanned waist profile. Carry its
    // adjustment into the first pleats and keep their relative depth and seams.
    const band=Array.from({length:48},()=>[]);
    for(let i=0;i<data.pos.length;i+=3){
      if(p[i+1]<top-.014)continue;
      const dx=p[i]-hips.point.x,dz=p[i+2]-hips.point.z;
      const bin=T.MathUtils.euclideanModulo(Math.round(Math.atan2(dz,dx)*48/(2*Math.PI)),48);
      band[bin].push(Math.hypot(dx,dz));
    }
    const adjustment=band.map((r,i)=>{
      const around=[...r,...band[(i+47)%48],...band[(i+1)%48]].sort((a,b)=>a-b);
      return around.length ? waistRadius(scan,i*2*Math.PI/48)+.004-around[Math.floor(around.length/2)] : 0;
    });
    for(let i=0;i<p.length;i+=3){
      const influence=smooth(top-.18,top-.012,p[i+1]);
      if(!influence)continue;
      const dx=p[i]-hips.point.x,dz=p[i+2]-hips.point.z, r=Math.hypot(dx,dz);
      const u=T.MathUtils.euclideanModulo(Math.atan2(dz,dx)/(Math.PI*2),1)*48, at=Math.floor(u)%48;
      const shift=influence*T.MathUtils.lerp(adjustment[at],adjustment[(at+1)%48],u-Math.floor(u))/Math.max(.02,r);
      p[i]+=dx*shift;p[i+2]+=dz*shift;
    }
  }
  const material=mini?fabric(0x292932,{roughness:.69}):fabric(0xffffff,{map:clothMap()??null});
  if(mini){
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 skirtUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nskirtUV=uv;');
      shader.fragmentShader='varying vec2 skirtUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float v=skirtUV.y;
        float belt=1.-smoothstep(.092,.10,v);
        float edge=min(abs(v-.09),abs(v-.981));
        float thread=1.-smoothstep(.001,.004+fwidth(v),edge);
        float stitch=.65+.35*cos(skirtUV.x*1100.)*clamp(1.-fwidth(skirtUV.x)*240.,0.,1.);
        diffuseColor.rgb*=1.-.49*belt+.64*thread*stitch-.78*step(1.01,v);
        float buckle=max(abs(skirtUV.x-.25)-.019,abs(v-.048)*.42-.012);
        float trim=1.-smoothstep(.001,.002+fwidth(buckle),abs(buckle));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.41,.37,.31),trim);`)
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor-=.29*belt;')
        .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.sheenColor*=1.-belt;')
        .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=trim*.82;');
    };
    material.customProgramCacheKey=()=> 'driver-tailored-mini';
  }
  const geometry=skinGeometry(p,indices,j,w,{uv});
  geometry.userData.skirt={panelEnd:start,liningStart,segments,liningRows,mini};
  return [geometry,material,'百褶裙与腰带'];
}

// Colour the actual carrier between the shoe opening and skirt lining.
// A change of hosiery must not move the ankle, knee or calf.
function makeLegs(geometry,mesh,style,scan,hosiery){
  const pos=geometry.attributes._fitRest;
  const knee=joint(mesh,'LeftLowerLeg').point.y,top=knee-.051;
  const {hem}=skirtCut(style,joint(mesh,'Hips').point.y,joint(mesh,'Neck').point.y);
  const sock=new T.Color(0x292b33),dye=new T.Color(0x292633),color=new T.Color();
  const attribute=new T.Float32BufferAttribute(new Float32Array(pos.count*3),3);
  geometry.setAttribute('color',attribute);
  let lastTone;
  geometry.userData.setSkin=tone=>{
    if(tone===lastTone)return;
    lastTone=tone;
    const skin=skinColor(scan,tone);
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i);
      color.copy(skin);
      if(hosiery!=='black'){
        if(style==='mini')color.lerp(dye,.12);
        else if(y<top)color.copy(sock).multiplyScalar(y>top-.024?.74:1);
      }
      // Soft occlusion under the hem and behind the knee. Work in bind
      // space so the shading remains attached when the driver bends a leg.
      const fold=Math.exp(-(((y-knee)/.038)**2))*(1-smooth(-.042,.003,pos.getZ(i)));
      color.multiplyScalar(1-.12*fold-.38*smooth(hem-.084,hem+.03,y));
      attribute.setXYZ(i,color.r,color.g,color.b);
    }
    attribute.needsUpdate=true;
  };
  geometry.userData.setSkin('original');
  const material=fabric(0xffffff,{vertexColors:true,sheen:0});
  return [geometry,hosiery==='black'?hosieryMaterial(material):material,'针织袜与腿部'];
}

function makeRibbon(mesh,source){
  const p=[],j=[],w=[],idx=[],chest=joint(mesh,'Chest'),neck=joint(mesh,'Neck');
  const y=neck.point.y-.062;
  const body=fittedBodySurface(source.scan==='cropped-trousers'?'female':'male');
  function frontAt(x,y){
    // Intersect the frontal collar ray with its registered body triangles.
    const p=body.points,faces=body.index;let front=-Infinity;
    for(let i=0;i<faces.length;i+=3){
      const a=3*faces[i],b=3*faces[i+1],c=3*faces[i+2];
      const u=p[b]-p[a],v=p[c]-p[a],m=p[b+1]-p[a+1],n=p[c+1]-p[a+1],det=u*n-v*m;
      if(Math.abs(det)<1e-9)continue;
      const t=((x-p[a])*n-(y-p[a+1])*v)/det, h=(u*(y-p[a+1])-m*(x-p[a]))/det;
      if(t>=0 && h>=0 && t+h<=1)front=Math.max(front,p[a+2]+t*(p[b+2]-p[a+2])+h*(p[c+2]-p[a+2]));
    }
    return Number.isFinite(front)?front:neck.point.z+.067;
  }
  function patch(coordinates,triangles){
    const first=p.length/3;
    for(const [x,dy,dz] of coordinates){p.push(x,y+dy,frontAt(x,y+dy)+.004+dz);j.push(chest.index,neck.index,0,0);w.push(.89,.11,0,0);}
    idx.push(...triangles.map(v=>v+first));
  }
  for(const sign of [-1,1]){
    patch([[.003*sign,.001,.006],[.046*sign,.019,0],[.049*sign,-.007,.003],[.029*sign,.004,.014],[.006*sign,-.007,.009]],
      [0,1,3,1,2,3,2,4,3,4,0,3]);
    patch([[.004*sign,-.002,.003],[.016*sign,-.012,.004],[.031*sign,-.053,0],[.021*sign,-.047,.004],[.014*sign,-.056,0]],
      [0,1,3,1,2,3,0,3,4]);
  }
  patch([[-.008,.007,.010],[.008,.007,.010],[.010,-.005,.014],[-.008,-.006,.014],[0,.001,.018]], [0,1,4,1,2,4,2,3,4,3,0,4]);
  return [skinGeometry(p,idx,j,w),fabric(0x79323d,{roughness:.66}),'织物领结'];
}

export function createDriverWardrobe(mesh,source){
  const group=new T.Group();group.name='驾驶员衣片';mesh.parent.add(group);
  const bindMesh=source.scene?.getObjectByProperty('isSkinnedMesh',true) ?? mesh;
  let wrapper=null,baseGeometry=null,originalMaterial=null,styledMaterial=null,lastStyle=null,lastStamp='',lastVersion=-1;
  let pieces=[],fitted=null,fittedShoes='original';
  function dropWrapper(){
    if(mesh.geometry===wrapper)mesh.geometry=baseGeometry;
    wrapper?.dispose();wrapper=null;
  }
  function dropStyle(){
    if(mesh.material===styledMaterial)mesh.material=originalMaterial;
    if(styledMaterial!==originalMaterial)for(const m of [].concat(styledMaterial??[]))m.dispose();
    fitted=null;
    for(const {child,rest} of pieces){group.remove(child);rest?.dispose();child.geometry.dispose();child.material.dispose();}
    pieces=[];styledMaterial=null;lastStyle=null;
  }
  function attach([geometry,material,name],fittedPiece=false){
    const child=new T.SkinnedMesh(geometry,material);child.name=name;
    child.position.copy(mesh.position);child.quaternion.copy(mesh.quaternion);child.scale.copy(mesh.scale);
    child.bindMode=mesh.bindMode;child.bind(mesh.skeleton,mesh.bindMatrix);
    child.frustumCulled=false;child.castShadow=mesh.castShadow;child.receiveShadow=mesh.receiveShadow;
    group.add(child);
    if(fittedPiece){pieces.push({child});return;}
    const rest=new T.BufferGeometry();
    for(const key of ['position','skinIndex','skinWeight'])rest.setAttribute(key,geometry.getAttribute(key));
    const gender=source.scan==='cropped-trousers'?'female':'male';
    const fit=bindGarmentShape(source,rest,fittedBodySurface(gender).geometry);
    geometry.setAttribute('position',rest.attributes.position.clone().setUsage(T.DynamicDrawUsage));
    pieces.push({child,rest,fit});
  }
  function set(value){
    const style=value.outfit;
    const skirt=skirtKinds.has(style), hosiery=skirt?value.hosiery:'default';
    const top=skirt&&value.skirtTop!=='default'?value.skirtTop:style;
    const patternKey=style+'/'+hosiery+'/'+top;
    const base=mesh.geometry===wrapper?baseGeometry:mesh.geometry;
    const original=mesh.material===styledMaterial?originalMaterial:mesh.material;
    const stamp=JSON.stringify(value),version=base.attributes.position.version;
    if(patternKey===lastStyle && base===baseGeometry && version===lastVersion && stamp===lastStamp){
      mesh.geometry=wrapper;mesh.material=styledMaterial;return;
    }
    const shoeFit=base.userData.replacedFootwear?(value.shoes==='highHeel'?'heel':value.shoes==='raceBoot'?'boot':'flat'):'original';
    const changed=patternKey!==lastStyle || original!==originalMaterial || fittedShoes!==shoeFit;
    if(changed || base!==baseGeometry)dropWrapper();
    if(changed){
      dropStyle();
      fittedShoes=shoeFit;
      fitted=createFittedOutfit(source,style,shoeFit,top);
      if(skirt){
        attach(makeLegs(fitted.legs,bindMesh,style,source.scan,hosiery),true);
        attach(makeSkirt(bindMesh,style,source.scan));
      }
      attach([fitted.geometry,fitted.material,fitted.name],true);
      styledMaterial=fittedScanMaterial(original,source,style,hosiery);
      if(top==='jk')attach(makeRibbon(bindMesh,source));
      if(style==='jacket'||style==='puffer')attach(makeCollar(bindMesh,style,source.scan));
    }
    if(!wrapper)wrapper=fittedScanCut(base,source);
    mesh.geometry=wrapper;mesh.material=styledMaterial;
    if(fitted) {
      fitted.fit(value);
      fitted.legs?.userData.setSkin(value.skinTone??'original');
      for(const m of [].concat(styledMaterial))m.userData.setFittedSkin(value.skinTone);
    }
    if(pieces.length) {
      for(const piece of pieces){
        if(!piece.fit)continue;
        const {child,fit}=piece, geometry=child.geometry;
        const points=fit(value);
        if(piece.version!==fit.version){
          geometry.attributes.position.array.set(points);
          if(geometry.userData.skirt)fitted.fitSkirt(geometry);
          geometry.attributes.position.needsUpdate=true;
          geometry.computeVertexNormals();geometry.computeBoundingSphere();
          piece.version=fit.version;
        }
        geometry.userData.setSkin?.(value.skinTone??'original');
      }
    }
    baseGeometry=base;originalMaterial=original;lastStyle=patternKey;lastVersion=version;lastStamp=stamp;
  }
  return {group,set,get top(){return fitted?.geometry;},dispose(){dropWrapper();dropStyle();group.removeFromParent();}};
}
