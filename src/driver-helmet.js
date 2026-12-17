import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Fit in the photographed scan's unposed metre coordinates. +Z is forward.
// Race shell/air paths: https://www.bellracing.com/p/hp7-evo-iv/
// Moto shield carrier, vents and spoiler: https://www.shoei.com/user-manual/helmet/375-xsprpro.html
const noses = {
  'male-tee': [.001,1.602,.138], 'male-vest': [-.017,1.626,.138],
  'tied-knit':[0,1.571,.066], 'cropped-trousers':[0,1.585,.125],
};

export function helmetKeepsTriangle(pos, a, b, c, neck, scan) {
  const [cx,cy,cz]=noses[scan];
  if(Math.max(pos.getY(a),pos.getY(b),pos.getY(c)) < neck+.035)return true;
  // Retain the scan behind the actual aperture. Tuck the hair and projecting
  // ears into the liner, including long hair below the occipital opening.
  const x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3-cx;
  const y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3-cy;
  const z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3-cz;
  return Math.abs(x)<.103 && y>-.123 && y<.110 && z>-.138;
}

export function helmetFaceGeometry(geometry, neckY, scan) {
  const result=new T.BufferGeometry();
  const pos=geometry.attributes.position, source=geometry.index.array, triangles=[];
  const groups=geometry.groups.length?geometry.groups:[{start:0,count:source.length,materialIndex:0}];
  for(const group of groups){
    const start=triangles.length;
    for(let i=group.start;i<group.start+group.count;i+=3){
      if(helmetKeepsTriangle(pos,source[i],source[i+1],source[i+2],neckY,scan))
        triangles.push(source[i],source[i+1],source[i+2]);
    }
    result.addGroup(start,triangles.length-start,group.materialIndex);
  }
  for(const [name,attr] of Object.entries(geometry.attributes))result.setAttribute(name,attr);
  result.setIndex(triangles);
  result.morphTargetsRelative=geometry.morphTargetsRelative;
  result.morphAttributes=geometry.morphAttributes;
  return result;
}

const pi=Math.PI, tau=2*pi;
const vec=(x,y,z)=>new T.Vector3(x,y,z);
function surface(rows,cols,point){
  const positions=[],uv=[],index=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows;point(u,v).toArray(positions,positions.length);uv.push(u,v);
    if(i&&j){const d=j*(cols+1)+i;index.push(d-cols-2,d-cols-1,d,d-cols-2,d,d-1);}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();return g;
}

// Horizontal sections describe the crown, occiput, temples and projecting
// chin cup. In particular the bottom is open for the neck and neck roll.
const section=[
  [-.145,.074,.094,-.006],[-.121,.098,.129,.001],[-.106,.108,.144,.005],
  [-.083,.116,.150,.007],[-.051,.120,.149,.006],[-.022,.123,.148,.002],
  [.017,.124,.146,0],[.056,.121,.142,-.002],[.088,.114,.134,-.002],
  [.120,.100,.119,-.003],[.144,.076,.096,-.004],[.159,.046,.064,-.005],
  [.167,.020,.030,-.005],[.169,.0003,.0005,-.005]
];
const lerp=T.MathUtils.lerp;
function shellPoint(a,y,offset,moto){
  let k=1;
  while(k<section.length-1 && y>section[k][0])k++;
  const A=section[k-1],B=section[k],t=T.MathUtils.clamp((y-A[0])/(B[0]-A[0]),0,1);
  const rx=lerp(A[1],B[1],t), rz=lerp(A[2],B[2],t),centre=lerp(A[3],B[3],t);
  const ca=Math.cos(a),sa=Math.sin(a);
  // Pinch the cheek/chin transition below the ear and roll the lower shell
  // inward where it meets the neck. Keep the forward noseguard proud.
  const cheek=T.MathUtils.smoothstep(-y,.027,.123);
  const line=.013*cheek*(.65+.35*ca);
  const roll=.012*cheek*(1-Math.max(0,ca)**3);
  const chin=Math.max(0,ca)**3*Math.exp(-((y+.077)**2)/.0011);
  const taper=.012*cheek*Math.max(0,ca)**2;
  return vec(sa*(rx+offset-line),y,centre+ca*(rz+offset-roll)-taper+chin*(moto?.009:.002));
}
function weave(){
  const n=64, pixels=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    // A two-over-two twill, with a shallow highlight along each tow.
    const ax=(x+y)%64,ay=(x-y+64)%64;
    const warp=((Math.floor(ax/8)-Math.floor(ay/8)+16)%4)<2;
    const cross=(warp?ax:ay)%8, length=warp?ay:ax;
    const col=47+(warp?15:2)+10*Math.sin((cross+.5)*pi/8)+4*Math.cos(length*pi*.5);
    const at=4*(y*n+x);
    pixels[at]=col;pixels[at+1]=col+2;pixels[at+2]=col+4;pixels[at+3]=255;
  }
  const texture=new T.DataTexture(pixels,n,n);texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(25,9);
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;
  texture.anisotropy=4;texture.needsUpdate=true;return texture;
}
const mat=(color,roughness=.5,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
const enamel=color=>new T.MeshPhysicalMaterial({color,metalness:.18,roughness:.24,clearcoat:1,clearcoatRoughness:.18,side:T.DoubleSide});
const paints={
  white:enamel(0xe0e2de),black:enamel(0x22262b),red:enamel(0x9c191d),
  carbon:new T.MeshPhysicalMaterial({map:weave(),metalness:.26,roughness:.35,clearcoat:1,clearcoatRoughness:.19,side:T.DoubleSide}),
  moto:enamel(0x9ea5ac),endurance:enamel(0xece6d9)
};
const materials={
  paint:paints.white,rubber:mat(0x222426,.80),lining:mat(0x353336,.94),vent:mat(0x111719,.86),
  metal:mat(0x88949e,.36,.78),graphite:mat(0x424a50,.49,.57),accent:mat(0x9c2426,.40,.20),pin:mat(0xb7b5a9,.27,.75),
  band:enamel(0x1c344a),pinstripe:enamel(0xc54c26),webbing:mat(0x28282b,.94)
};
const lens=tint=>new T.MeshPhysicalMaterial({
  color:tint?0x43515c:0xbdced3,metalness:.08,roughness:tint?.17:.12,
  clearcoat:1,clearcoatRoughness:.11,transparent:true,opacity:tint?.81:.18,depthWrite:false,side:T.FrontSide
});
const lenses={smoke:lens(true),clear:lens(false),gold:new T.MeshPhysicalMaterial({
  color:0xae7931,metalness:.77,roughness:.20,clearcoat:1,iridescence:.32,
  iridescenceIOR:1.42,iridescenceThicknessRange:[170,310],side:T.FrontSide
})};
const models=new Map();
function geometrySet(moto){
  if(models.has(moto))return models.get(moto);
  const shell={},shield={};
  const add=(bucket,kind,g)=>{(bucket[kind]??=[]).push(g);};
  const angle=moto?1.32:1.27;
  function port(a){
    const side=Math.min(1,Math.abs(a)/angle),f=side**1.9;
    const edge=T.MathUtils.smoothstep(side,.83,1);
    return [lerp((moto?-.025:-.018)+.016*f,.022,edge),lerp(.062-.010*f,.040,edge)];
  }
  const under=a=> (moto?-.097:-.093)+.036*(1-Math.cos(a))*.5+.009*Math.sin(a)**2;
  function skin(from,to,v0,v1,rows,cols,gap=0){
    return surface(rows,cols,(u,v)=>{const a=lerp(from,to,u);return shellPoint(a,lerp(v0(a),v1(a),v),gap,moto);});
  }
  const boom=a=>port(a)[0],brow=a=>port(a)[1];
  add(shell,'paint',skin(-pi,pi,under,boom,10,78));
  add(shell,'paint',skin(-pi,pi,brow,()=>.169,20,78));
  for(const [a,b] of [[-pi,-angle],[angle,pi]])add(shell,'paint',skin(a,b,boom,brow,4,32));

  // The lip turns into real cheek and brow padding, leaving light and the
  // driver's own skin visible through the visor on either side of the nose.
  const lower=[],upper=[];
  for(let i=0;i<=64;i++){
    const a=lerp(-angle,angle,i/64);lower.push(shellPoint(a,boom(a),.001,moto));upper.push(shellPoint(a,brow(a),.001,moto));
  }
  function piping(bucket,key,pts,r,steps){
    add(bucket,key,new T.TubeGeometry(new T.CatmullRomCurve3(pts,false,'centripetal'),steps,r,6,false));
  }
  piping(shell,'rubber',[...upper,...lower.reverse(),upper[0]],.0034,140);
  for(const [f,delta] of [[brow,.006],[boom,-.005]]){
    add(shell,'lining',surface(4,46,(u,v)=>{
      const a=lerp(-angle,angle,u);return shellPoint(a,f(a)+delta*v,-.027*v,moto);
    }));
  }
  // Closed rear liner and sculpted temple/cheek cushions. The
  // window narrows behind the weather seal to meet the driver's temples.
  // Looking obliquely across the eye port sees soft padding, not paint.
  add(shell,'lining',surface(9,62,(u,v)=>{
    const a=lerp(1.00,tau-1.00,u);
    return shellPoint(a,lerp(-.087,.100,v),-.0035,moto);
  }));
  for(const side of [-1,1]){
    const first=-.017, last=.076;
    add(shell,'lining',surface(12,24,(u,v)=>{
      const y=lerp(first,last,v),a=side*lerp(.90,1.78,u);
      const round=Math.sin(pi*v)**.58;
      const inset=.010+.009*u+(.024+.010*u)*round*Math.sin(u*pi)**.61;
      return shellPoint(a,y,-inset,moto);
    }));
    add(shell,'rubber',surface(10,4,(u,v)=>{
      const y=lerp(first,last,u);
      return shellPoint(side*lerp(.90,1.01,v),y,-.010-.011*v,moto);
    }));
  }
  add(shell,'lining',surface(5,64,(u,v)=>{
    const a=lerp(-pi,pi,u),p=shellPoint(a,under(a)-.001,0,moto);
    p.x*=1-.24*v;p.z*=1-.25*v;p.y+=.006*v-.005*Math.sin(v*pi);return p;
  }));
  const rim=Array.from({length:64},(_,i)=>{const a=lerp(-pi,pi,i/63);return shellPoint(a,under(a),.001,moto);});
  piping(shell,'rubber',rim,.003,86);

  // The shield reaches past the opening to the two coaxial external pivots.
  // Lower and upper edges curl back into the weather seal at the temples.
  const hingeY=.030, hingeZ=.007;
  function visorPoint(u,v){
    const a=lerp(-1.54,1.54,u),side=Math.abs(a),t=T.MathUtils.smoothstep(side,angle,1.54);
    const [lo,hi]=port(a);
    const y=lerp(lerp(lo-.009,hingeY-.014,t),lerp(hi+.010,hingeY+.013,t),v);
    return shellPoint(a,y,.0042,moto);
  }
  add(shield,'lens',surface(10,64,visorPoint));
  const ledge=Array.from({length:52},(_,i)=>visorPoint(i/51,0));
  piping(shield,'graphite',ledge,.00125,60);
  function peg(bucket,key,position,axis,r,depth,segments=20){
    const g=new T.CylinderGeometry(r,r,depth,segments);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),axis));
    add(bucket,key,g.translate(position.x,position.y,position.z));
  }
  // Pivot carriers, alloy fasteners, six-lobe drive recesses and tear-off posts.
  for(const s of [-1,1]){
    const axis=vec(s,0,0);
    for(const [x,r,h,k] of [[.123,.022,.006,'rubber'],[.127,.018,.006,'graphite'],[.131,.011,.0028,'metal'],[.133,.005,.0014,'vent']])
      peg(shell,k,vec(s*x,hingeY,hingeZ),axis,r,h,k==='vent'?6:28);
    for(const a of [-.8,1.3]){
      const bolt=shellPoint(s*(1.50+a*.09),hingeY+.017*Math.sin(a),.007,moto);
      peg(shell,'pin',bolt,axis,.0022,.002);
    }
    const a=1.02*s,p=shellPoint(a,.022,.007,moto);peg(shield,'graphite',p,vec(Math.sin(a),0,Math.cos(a)),.0037,.004,12);
    if(!moto){
      const a=s*2.07,axis=vec(Math.sin(a),0,Math.cos(a));
      for(const [depth,r,h,key] of [[.001,.009,.004,'rubber'],[.004,.0052,.006,'graphite'],[.008,.0073,.003,'metal'],[.010,.0023,.001,'vent']])
        peg(shell,key,shellPoint(a,-.022,depth,moto),axis,r,h,key==='vent'?6:20);
    }
    // A short length of woven strap peeks out at the angle of the jaw.
    add(shell,'webbing',surface(4,7,(u,v)=>{
      const a=s*(1.74+.15*u-.26*v),p=shellPoint(a,under(a),-.014,moto);
      p.y-=.022*v;p.x*=1-.13*v;return p;
    }));
  }
  for(const offset of [0,.0035]){
    const a=-1.54,p=shellPoint(a,under(a)-.018,-.024,moto);
    const ring=new T.TorusGeometry(.0058,.0010,6,14);
    ring.scale(1.1,.75,1).rotateY(-1.32).translate(p.x+offset,p.y,p.z);add(shell,'metal',ring);
  }
  // The thumb lift is part of the moving shield, as are the tear-off pins.
  add(shield,'graphite',surface(2,8,(u,v)=>{
    const p=visorPoint(.26+.067*u,0);p.y-=.006*v;p.z+=.004*v;return p;
  }));

  // Raised duct surrounds and recessed, louvred mouths follow the compound
  // curvature of the chin and crown instead of using a decal.
  function duct(a,y,w,h){
    const opening=(u,v,factor)=>shellPoint(a+w*u*factor,y+h*v*factor+.002*u*Math.sign(a),.0024,moto);
    const outline=[[-1,-.52],[-.77,-1],[.68,-1],[1,-.50],[.86,.66],[.55,1],[-.73,.86],[-1,.32]];
    add(shell,'rubber',surface(1,outline.length,(u,v)=>{
      const [x,yy]=outline[Math.round(u*outline.length)%outline.length];
      const p=opening(x,yy,1-v*.16);p.z+=.0015*v*Math.cos(a);p.x+=.0015*v*Math.sin(a);return p;
    }));
    add(shell,'vent',surface(1,outline.length,(u,v)=>{
      const [x,yy]=outline[Math.round(u*outline.length)%outline.length];
      return opening(x*v,yy*v,.86);
    }));
    for(const v of [-.38,.18]){
      const pts=[-.65,0,.65].map(u=>opening(u,v,1));piping(shell,'graphite',pts,.00095,4);
    }
  }
  for(const s of [-1,1]){
    duct(s*.23,moto?-.060:-.047,.18,.0078);
    duct(s*.87,-.050,.13,.0045);duct(s*.96,-.064,.09,.0039);
    duct(s*.40,.107,.12,.0072);duct(s*2.66,.070,.15,.0065);
    if(moto){
      const ridge=Array.from({length:11},(_,i)=>{const t=i/10;return shellPoint(s*(.54+1.96*t),.102+.036*Math.sin(pi*t),.0027,moto);});
      piping(shell,'graphite',ridge,.00135,22);
    }
  }
  if(moto){
    add(shell,'paint',surface(5,32,(u,v)=>{
      const a=lerp(pi-.92,pi+.92,u),span=Math.sin(pi*u);
      const p=shellPoint(a,lerp(.054,.104,v),.001,moto);
      p.z-=.031*span*Math.sin(pi*v);return p;
    }));
    add(shell,'graphite',skin(pi-.63,pi+.63,()=>.056,()=>.066,2,18,.003));
  }

  // A thin shoulder accent leaves most of the glossy crown uninterrupted.
  for(const s of [-1,1])add(shell,'stripe',surface(2,36,(u,v)=>{
    const a=s*lerp(.88,3.12,u),width=.004*Math.sin(pi*u)**.55;
    const y=-.041+.014*Math.sin(a*s*1.55)+width*(v-.5);
    return shellPoint(a,y,.00085,moto);
  }));
  for(const side of [-1,1]){
    for(const [part,shift,thickness] of [['band',0,.021],['pinstripe',.014,.0037]]){
      add(shell,part,surface(3,46,(u,v)=>{
        const a=lerp(.36,pi,u),fade=Math.sin(pi*u*.5);
        const y=-.058+.057*fade**2+.010*Math.sin(a*1.23)+fade*(shift+thickness*(v-.5));
        return shellPoint(side*a,y,.0012,moto);
      }));
    }
  }
  function finish(bucket){
    const group=new T.Group();
    for(const [kind,parts] of Object.entries(bucket)){
      const geometry=mergeGeometries(parts);
      for(const g of parts)g.dispose();
      const mesh=new T.Mesh(geometry,materials[kind]??(kind==='lens'?lenses.smoke:materials.accent));
      mesh.name=kind;mesh.castShadow=kind!=='lens';mesh.receiveShadow=true;group.add(mesh);
    }
    return group;
  }
  const templates={shell:finish(shell),visor:finish(shield),hingeY,hingeZ};models.set(moto,templates);return templates;
}

export function createHelmet(bone,scan,top) {
  const [cx,cy,cz]=noses[scan];
  const group=new T.Group(), anchor=bone.getWorldPosition(new T.Vector3());
  group.name='赛用全盔';group.position.set(cx,cy,cz-.098).sub(anchor);
  group.scale.y=T.MathUtils.clamp((top-cy+.013)/.169,.92,1.14);
  let family,shell,arm,shield;
  return {group,set(style,visor='smoke'){
    if(style==='none'){group.visible=false;return;}
    group.visible=true;
    const moto=style==='moto';
    if(family!==moto){
      family=moto;group.clear();
      const t=geometrySet(moto);shell=t.shell.clone();shield=t.visor.clone();arm=new T.Group();
      arm.name='镜片铰链';arm.position.set(0,t.hingeY,t.hingeZ);
      shield.position.copy(arm.position).multiplyScalar(-1);
      arm.add(shield);group.add(shell,arm);
    }
    shell.getObjectByName('paint').material=paints[style]??paints.white;
    shell.getObjectByName('stripe').material=style==='red'?materials.graphite:style==='moto'?materials.accent:materials.metal;
    shell.getObjectByName('stripe').visible=style!=='endurance';
    for(const key of ['band','pinstripe']) shell.getObjectByName(key).visible=style==='endurance';
    shield.getObjectByName('lens').material=lenses[visor]??lenses.clear;
    arm.rotation.x=visor==='raised'?-.80:visor==='cracked'?-.10:0;
  }};
}
