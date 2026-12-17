import * as T from 'three';
import { createFittedOutfit, fittedScanCut, fittedScanMaterial, fittedStyles, fittedBodySurface } from './driver-fitted-clothing.js';
import { waistRadius } from './driver-cloth-fit.js';
import { bindGarmentShape } from './driver-sculpt.js';
import { skinColor } from './driver-skin.js';
import skirtPanel from './driver-skirt-panel.json' with {type:'json'};

// Skirt carrier preserves the original Marvelous Designer pleats, belt and UVs.
// Both rigs name their 17 joints identically; never bind a second skeleton.
const skirtKinds = new Set(['mini','jk']);
export const clothingStyles = ['tee','chrome','denim','jacket','puffer','mini','jk',...fittedStyles];
const styles = new Set(clothingStyles);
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
    idx:readArray(skirtPanel.index,Uint16Array),plain:readArray(skirtPanel.plain,Uint16Array)};
}
function clothMap(){
  if (!pattern && typeof document!=='undefined') {
    pattern=new T.TextureLoader().load('assets/routes/bund-lujiazui/people/driver-skirt-tartan.webp',()=>globalThis.dispatchEvent?.(new Event('driver-appearance-texture')));
    pattern.colorSpace=T.SRGBColorSpace;pattern.flipY=false;pattern.anisotropy=4;
  }
  return pattern;
}
function makeCloth(original,style,scan) {
  const m=original.clone();
  const upper=({tee:0xe4ded0,chrome:0x222326,puffer:0x516054,jacket:0x2e3841,denim:0x828d9b})[style];
  const lower=style==='denim'?0x57738d:style==='chrome'?0x37373a:0x3c485d;
  const waist=scan==='cropped-trousers'?1.036:.956;
  m.name='驾驶员 · '+style+' · '+original.name;
  const clothRoughness=style==='jacket'?.53:style==='puffer'?.67:.86;
  m.onBeforeCompile=(shader,renderer)=>{
    original.onBeforeCompile.call(original,shader,renderer);
    shader.uniforms.wearUpper={value:new T.Color(upper)};
    shader.uniforms.wearLower={value:new T.Color(lower)};
    shader.vertexShader='attribute vec3 _wearRest; attribute vec4 _wearZone; varying vec3 wearP; varying vec3 wearZone;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwearP=_wearRest; wearZone=_wearZone.rgb;');
    const upperCode=style==='puffer'||style==='jacket'?`
      float front=smoothstep(.018,.083,wearP.z), center=abs(wearP.x);
      float aa=max(.0009,fwidth(center)*.77);
      float height=wearP.y-${waist.toFixed(4)};
      float zip=(1.-smoothstep(.007,.011+aa,center))*front;
      float welt=abs(center-.145+.47*(height-.04));
      float entry=(1.-smoothstep(.004,.007+aa,welt))*smoothstep(.037,.046,height)*(1.-smoothstep(.155,.161,height))*front;
      float hem=(1.-smoothstep(.038,.048,height))*(1.-smoothstep(.167,.21,center));
      float rib=cos(1340.*wearP.x)*clamp(1.-aa*275.,0.,1.);
      color*=1.-.62*entry-hem*(.29+.055*rib);
      float tooth=cos(1850.*wearP.y)*clamp(1.-aa*310.,0.,1.);
      color=mix(color,vec3(.018,.022,.023),zip);
      color+=vec3(.136,.131,.115)*zip*(1.-smoothstep(.001,.003+aa,center))*(1.+tooth*.58);
      ${style==='puffer'?`float band=abs(fract((wearP.y+.12*center-.065*wearP.z)*9.4)-.5);
      color*=(.60+.42*smoothstep(.006,.16,band))*(1.+.069*cos(band*10.));
      float yoke=smoothstep(1.326,1.332,wearP.y+.09*center);
      color*=1.-.26*yoke;`:`float seam=abs(1.325-wearP.y+.27*center);
      color*=1.-.42*(1.-smoothstep(.001,.004+aa,seam));
      color*=1.+.20*smoothstep(1.326,1.333,wearP.y-.27*center);`}`:
      style==='chrome'?`
      vec2 chest=(wearP.xy-vec2(-.081,1.32))/vec2(.032,.051);
      vec2 back=(wearP.xy-vec2(0.,1.245))/vec2(.078,.118);
      vec2 motif=wearP.z>.0?chest:back;
      float blade=.12+.30*pow(min(abs(motif.y),1.),2.7);
      float shape=min(max(abs(motif.x)-blade,abs(motif.y)-1.),max(abs(motif.y+.07)-(.075+.17*pow(min(abs(motif.x),1.),2.)),abs(motif.x)-.95));
      float aa=max(.028,fwidth(shape));
      color=mix(color,vec3(.30,.31,.32),1.-smoothstep(-aa,aa,shape));
      color=mix(color,vec3(.63,.63,.61),1.-smoothstep(aa,2.*aa,abs(shape+.08)));`:'';
    shader.fragmentShader='varying vec3 wearP; varying vec3 wearZone; uniform vec3 wearUpper,wearLower;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float up=smoothstep(.34,.66,wearZone.r),low=smoothstep(.34,.66,wearZone.g),arm=smoothstep(.34,.66,wearZone.b);
      float albedo=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      vec3 color=wearUpper*(.52+.70*sqrt(albedo));
      ${upperCode}
      float cottonThread=wearP.x*1480.-wearP.y*1250.;
      color*=1.+.027*cos(cottonThread)*clamp(1.-fwidth(cottonThread)*.3,0.,1.);
      diffuseColor.rgb=mix(diffuseColor.rgb,color,up);
      float warp=wearP.x*1130.+wearP.y*610.;
      float weave=1.+.045*cos(warp)*clamp(1.-fwidth(warp)*.26,0.,1.);
      vec3 jeans=wearLower*(.54+1.15*sqrt(albedo))*weave;
      float fly=(1.-smoothstep(.0018,.0047,abs(wearP.x-.011)))*smoothstep(.063,.11,wearP.z)*smoothstep(.82,.88,wearP.y);
      jeans*=1.-.25*fly;
      float frontDenim=smoothstep(.015,.08,wearP.z);
      float absX=abs(wearP.x);
      float wash=smoothstep(.25,.48,wearP.y)*(1.-smoothstep(.73,.89,wearP.y));
      wash*=1.-smoothstep(.022,.079,abs(absX-.11));
      jeans+=vec3(.051,.057,.059)*wash*frontDenim;
      float pocket=abs(length((vec2(absX,wearP.y)-vec2(.162,${waist.toFixed(4)}))*vec2(1.,.96))-.104);
      float stitch=1.-smoothstep(.0007,.0026+fwidth(absX),abs(pocket-.003));
      float thread=cos(810.*(wearP.x+wearP.y))*clamp(1.-fwidth(wearP.y)*250.,0.,1.);
      jeans=mix(jeans,vec3(.31,.19,.102),(.21+.095*thread)*stitch*frontDenim);
      diffuseColor.rgb=mix(diffuseColor.rgb,jeans,low);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.165,.114)*(.87+.20*sqrt(albedo)),arm);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,'+clothRoughness+',max(wearZone.r,wearZone.g));');
  };
  m.customProgramCacheKey=()=> 'driver-tailoring-v2-'+style+'-'+scan+'-'+original.customProgramCacheKey();
  return m;
}

// Preserve the actor's sculpted bind positions, grip morphs, skin attributes
// and face/cockpit choice. Only the actor's garment wrapper owns these arrays.
function tailor(base,source,mesh,style){
  const geom=new T.BufferGeometry(),rest=source.geometry.attributes.position,pos=base.attributes.position;
  const slots=base.attributes.skinIndex, weights=base.attributes.skinWeight,mask=base.attributes._garment;
  const zone=new Float32Array(pos.count*4);
  const padded=style==='puffer',jacket=style==='jacket',shortSleeve=style==='tee'||style==='chrome';
  const bulky=padded||jacket||shortSleeve||style==='denim';
  const xy=bulky?new Float32Array(pos.count*3):null;
  const names=mesh.skeleton.bones.map(b=>b.name);
  const arms=[['RightUpperArm','RightLowerArm','RightHand'],['LeftUpperArm','LeftLowerArm','LeftHand']]
    .map(row=>row.map(n=>joint(mesh,n).point));
  const torso=joint(mesh,'Hips').point,neck=joint(mesh,'Neck').point;
  const female=source.scan==='cropped-trousers',waist=torso.y+.052;
  const delta=vec(), ab=vec(), offset=vec();
  for(let i=0;i<pos.count;i++){
    const x=rest.getX(i),y=rest.getY(i),z=rest.getZ(i);
    const g=mask?.getX(i)??0;
    let arm=0, hand=0;
    for(let k=0;k<4;k++){
      const name=names[slots.getComponent(i,k)],w=weights.getComponent(i,k);
      if(name.endsWith('Arm'))arm+=w;
      if(name.endsWith('Hand'))hand+=w;
    }
    const limb=arms[x<0?0:1],cuff=limb[2].y+.009, elbow=limb[1].y;
    // The old scan labels coarse triangles by atlas colour. Derive the
    // hem from a single bind-space surface across all its material groups.
    const body=arm+hand<.42, lowerEnd=female?.24:.103;
    const waistLine=waist+.013*Math.cos(x*21);
    const neckLine=neck.y-.008-.060*smooth(.012,.09,z)*(1-smooth(.036,.115,Math.abs(x)));
    let value=g;
    if(body && y>lowerEnd && y<neckLine && Math.abs(x)<.228) value=y>=waistLine?1:2;
    if(body && y<=lowerEnd && y<.3)value=0;
    if(smooth(.25,.72,arm)>.4 && y>cuff && hand<.34 && (padded||jacket)) value=1;
    if(shortSleeve && female && g===1 && arm>.55 && y < elbow+.086)value=3;
    if(shortSleeve && female && arm>.38 && y<elbow+.09 && hand<.36 && y>cuff) value=3;
    if(style==='denim' && value===1) value=0;
    zone[4*i]=Number(value===1);zone[4*i+1]=Number(value===2);zone[4*i+2]=Number(value===3);zone[4*i+3]=Number(body);
    if(!xy)continue;
    if(value===2 && body && y>lowerEnd){
      const fall=smooth(lowerEnd,lowerEnd+.12,y)*(1-smooth(.55,.81,y));
      const spread=style==='denim'?.24:padded?.125:.054;
      const stack=.0019*Math.sin(89*y+15*x)*fall;
      xy[i*3]=(x-Math.sign(x)*(.093+.02*y))*spread*fall+stack;
      xy[i*3+2]=(z-torso.z)*spread*fall+stack;
      continue;
    }
    if(!(value===1 || value===3))continue;
    if(arm>.33){
      const s=y>elbow?0:1,a=limb[s],b=limb[s+1];ab.subVectors(b,a);
      offset.set(x,y,z).sub(a);delta.copy(ab).multiplyScalar(T.MathUtils.clamp(offset.dot(ab)/ab.lengthSq(),0,1));
      delta.subVectors(offset,delta);
    } else delta.set(x,0,z-torso.z);
    if(delta.lengthSq()<.000001)continue;
    const band=.5+.5*Math.cos((y+Math.abs(x)*.12-z*.065)*Math.PI*18.8);
    const fade=smooth(cuff-.045,cuff+.055,y)*(1-smooth(1.412,1.493,y));
    const hem=smooth(waist-.01,waist+.043,y);
    const puff=arm>.33?.86:.82+.29*hem;
    const amount=padded?(.013+.014*Math.pow(1-band,.82))*fade*puff:jacket?(.009+.005*hem)*fade:
      value===3?-Math.min(.011,Math.max(0,delta.length()-.046)):(arm>.45?.002:.0015);
    delta.normalize();
    xy[i*3]+=delta.x*amount;xy[i*3+1]+=delta.y*amount;xy[i*3+2]+=delta.z*amount;
    if((padded||jacket)&&body)xy[i*3+1]-=.017*(1-hem);
  }
  for (const [key,attr] of Object.entries(base.attributes))geom.setAttribute(key,attr);
  geom.setAttribute('_wearZone',new T.BufferAttribute(zone,4));
  geom.setAttribute('_wearRest',rest);
  if(xy)geom.setAttribute('position',pos.clone().setUsage(T.DynamicDrawUsage));
  geom.setIndex(base.index);geom.groups=base.groups.map(row=>({...row}));
  if(xy) {
    geom.deleteAttribute('normal');
    // The cutting pattern and index never change during a drag. Apply its
    // local seam allowances to the current sculpt, reusing the GPU buffers.
    geom.userData.refit=()=>{
      const live=geom.attributes.position;
      for(let i=0;i<live.array.length;i++)live.array[i]=pos.array[i]+xy[i];
      live.needsUpdate=true;
      geom.computeVertexNormals();
      const n=geom.attributes.normal, q=base.attributes.normal;
      for(let i=0;i<pos.count;i++)if(!zone[i*4] && !zone[i*4+1] && !zone[i*4+2])n.setXYZ(i,q.getX(i),q.getY(i),q.getZ(i));
      geom.computeBoundingSphere();
    };
    geom.userData.refit();
  }
  geom.morphAttributes=base.morphAttributes;geom.morphTargetsRelative=base.morphTargetsRelative;
  geom.computeBoundingSphere();return geom;
}

function fabric(color,options={}){
  return new T.MeshStandardMaterial({color,metalness:0,roughness:.85,side:T.DoubleSide,...options});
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
  const data=skirtData(),p=[],j=[],w=[],uv=[];
  const length=style==='jk'?.388:.291;
  const width=Math.max(1.,Math.abs(l.point.x-r.point.x)/.224);
  for(let i=0;i<data.pos.length;i+=3){
    const x=data.pos[i]/30000*width,fromY=data.pos[i+1]/30000+1;
    const y=hips.point.y+.055-(1.035-fromY)*length/.495;
    const z=data.pos[i+2]/30000 + hips.point.z-.006;
    p.push(x,y,z);
    const side=smooth(-.104,.104,x);
    const thigh=smooth(.008,.123,hips.point.y+.055-y);
    j.push(hips.index,l.index,r.index,0);w.push(1-thigh,thigh*side,thigh*(1-side),0);
  }
  for(const n of data.uv)uv.push(n/65535);
  const indices=Array.from(style==='jk'?data.plain:data.idx);
  // The gothic donor has open sides underneath detachable straps. A bias-cut
  // plaid lining forms a complete skirt in motion, even above both thighs.
  const top=hips.point.y+.052,hem=hips.point.y+.055-length+.011,segments=64,rows=9;
  const start=p.length/3;
  for(let row=0;row<rows;row++){
    const t=row/(rows-1), y=T.MathUtils.lerp(top,hem,t);
    for(let s=0;s<=segments;s++){
      const angle=Math.PI*2*s/segments,pleat=(1-Math.cos(16*angle))*.5;
      const rx=(.157+.043*Math.sin(.5*Math.PI*t))*(1-.022*t*pleat)*width;
      const rz=(.103+.031*Math.sin(.5*Math.PI*t))*(1-.050*t*pleat);
      const x=rx*Math.cos(angle),z=hips.point.z-.010+rz*Math.sin(angle);
      p.push(x,y,z);const side=smooth(-.104,.104,x);
      const thigh=smooth(.008,.123,hips.point.y+.055-y);
      j.push(hips.index,l.index,r.index,0);w.push(1-thigh,thigh*side,thigh*(1-side),0);
      uv.push(.11+.72*(1-Math.abs(2*((s/segments*2)%1)-1)),.032+.225*(1-Math.abs(2*t-1)));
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
      uv.push(.936+.02*radius*Math.cos(angle),.556+.02*radius*Math.sin(angle));
      if(row && s){const k=liningStart+row*(segments+1)+s;indices.push(k-segments-2,k,k-1,k-segments-2,k-segments-1,k);}
    }
  }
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
  const material=fabric(style==='jk'?0xffffff:0x303039,{map:clothMap()??null});
  if(style==='mini' && material.map) {
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        '#ifdef USE_MAP\nvec4 sampleCloth=texture2D(map,vMapUv); diffuseColor.rgb*=.76+.40*sqrt(dot(sampleCloth.rgb,vec3(.2126,.7152,.0722)));\n#endif');
    };
    material.customProgramCacheKey=()=> 'driver-graphite-skirt';
  }
  const geometry=skinGeometry(p,indices,j,w,{uv});
  geometry.userData.skirt={panelEnd:start,liningStart,segments,liningRows};
  return [geometry,material,'百褶裙与腰带'];
}

// Colour the actual carrier between the shoe opening and skirt lining.
// A change of hosiery must not move the ankle, knee or calf.
function makeLegs(geometry,mesh,style,scan){
  const pos=geometry.attributes._fitRest;
  const knee=joint(mesh,'LeftLowerLeg').point.y,top=knee-.051;
  const hem=joint(mesh,'Hips').point.y+.055-(style==='jk'?.388:.291);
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
      if(style==='mini')color.lerp(dye,.27);
      else if(y<top)color.copy(sock).multiplyScalar(y>top-.024?.74:1);
      // Soft occlusion under the hem and behind the knee. Work in bind
      // space so the shading remains attached when the driver bends a leg.
      const fold=Math.exp(-(((y-knee)/.038)**2))*(1-smooth(-.042,.003,pos.getZ(i)));
      color.multiplyScalar(1-.12*fold-.38*smooth(hem-.084,hem+.03,y));
      attribute.setXYZ(i,color.r,color.g,color.b);
    }
    attribute.needsUpdate=true;
  };
  geometry.userData.setSkin('original');
  return [geometry,fabric(0xffffff,{vertexColors:true}),'针织袜与腿部'];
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
    const street=style==='street'&&source.scan==='cropped-trousers';
    if(!street&&!styles.has(style)){dropWrapper();dropStyle();lastStamp='';return;}
    const base=mesh.geometry===wrapper?baseGeometry:mesh.geometry;
    const original=mesh.material===styledMaterial?originalMaterial:mesh.material;
    const stamp=JSON.stringify(value),version=base.attributes.position.version;
    const skirt=skirtKinds.has(style), tailored=street||skirt||fittedStyles.has(style);
    if(style===lastStyle && base===baseGeometry && version===lastVersion && stamp===lastStamp){
      mesh.geometry=wrapper;mesh.material=styledMaterial;return;
    }
    const shoeFit=base.userData.replacedFootwear?(value.shoes==='highHeel'?'heel':value.shoes==='raceBoot'?'boot':'flat'):'original';
    const changed=style!==lastStyle || original!==originalMaterial || (tailored && fittedShoes!==shoeFit);
    if(changed || base!==baseGeometry)dropWrapper();
    if(changed){
      dropStyle();
      if(tailored){
        fittedShoes=shoeFit;
        fitted=createFittedOutfit(source,style,shoeFit);
        if(skirt){
          attach(makeLegs(fitted.legs,bindMesh,style,source.scan),true);
          attach(makeSkirt(bindMesh,style,source.scan));
        }
        attach([fitted.geometry,fitted.material,fitted.name],true);
        styledMaterial=fittedScanMaterial(original,source,style);
      } else styledMaterial=Array.isArray(original)?original.map(m=>makeCloth(m,style,source.scan)):makeCloth(original,style,source.scan);
      if(style==='jk')attach(makeRibbon(bindMesh,source));
      if(style==='jacket'||style==='puffer')attach(makeCollar(bindMesh,style,source.scan));
    }
    if(!wrapper)wrapper=tailored?fittedScanCut(base,source):tailor(base,source,bindMesh,style);
    else if(version!==lastVersion)wrapper.userData.refit?.();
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
    baseGeometry=base;originalMaterial=original;lastStyle=style;lastVersion=version;lastStamp=stamp;
  }
  return {group,set,dispose(){dropWrapper();dropStyle();group.removeFromParent();}};
}
