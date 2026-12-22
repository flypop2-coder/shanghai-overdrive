import * as T from 'three';
import {refineCarrier} from './driver-contours.js';
import {blackHoseGLSL, sportswear, motoFinish, fabricResponse, foldRelief} from './driver-fabrics.js';
import {skirtDrape,skirtCut} from './driver-skirt-drape.js';
import carriers from './driver-fitted-panels.json' with {type:'json'};
import { createDriverAnatomy, medialLegContacts, resolveMedialLegs } from './driver-anatomy.js';
import { bindGarmentShape } from './driver-sculpt.js';
import { skinColor } from './driver-skin.js';

const moto=new Set(['leather','blackLeather','redLeather']);
const longSleeves=new Set([...moto,'street','jacket','puffer','racing','jk','mini']);
const leatherFinish=style=>moto.has(style)||style==='leatherPants';
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const decode=(encoded,type)=>new type(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)).buffer);
const decoded={};
export function fittedBodySurface(gender) {
  if (decoded[gender]) return decoded[gender];
  const raw=carriers[gender], points=Float32Array.from(decode(raw.position,Int16Array),n=>n/16000);
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.BufferAttribute(points,3));
  const index=decode(raw.index,Uint16Array);
  geom.setIndex(new T.BufferAttribute(index,1));geom.computeVertexNormals();
  const joints=decode(raw.joints,Uint8Array),weights=decode(raw.weights,Uint8Array);
  geom.setAttribute('skinIndex',new T.Uint8BufferAttribute(joints,4));
  geom.setAttribute('skinWeight',new T.Float32BufferAttribute(Float32Array.from(weights,q=>q/255),4));
  return decoded[gender]={geometry:geom,points,index,normals:geom.attributes.normal.array,ankles:raw.ankles,joints,weights};
}

function scanJoints(source) {
  const rig=source.scene?.getObjectByProperty('isSkinnedMesh',true)?.skeleton;
  if (!rig) throw new Error('贴身服装需要原车手的绑定骨架');
  const inv=new T.Matrix4();
  return Object.fromEntries(rig.bones.map((bone,i)=>[bone.name,new T.Vector3().setFromMatrixPosition(inv.copy(rig.boneInverses[i]).invert())]));
}

const registration=new WeakMap();
function retained(source) {
  if(registration.has(source.geometry))return registration.get(source.geometry);
  const joint=scanJoints(source), pos=source.geometry.attributes.position;
  const weights=source.geometry.attributes.skinWeight,slots=source.geometry.attributes.skinIndex;
  const mask=source.geometry.attributes._garment,original=new Uint8Array(pos.count);
  const delta=new T.Vector3(), wristAxes=['Right','Left'].map(side=>joint[side+'Hand'].clone().sub(joint[side+'LowerArm']).normalize());
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),side=x<0?'Right':'Left';
    let arm=0;
    for(let k=0;k<4;k++) {
      const j=slots.getComponent(i,k);
      if(j>=5 && j<=10)arm+=weights.getComponent(i,k);
    }
    // The real neck and wrist continue a short way under the new material.
    // Do not carry the old photographed collar, trousers or shirt silhouette.
    if(y>joint.Neck.y+.007 && arm<.38 && Math.abs(x)<.137)original[i]=1;
    const wrist=joint[side+'Hand'];
    const wristLimit=source.scan==='male-tee'?-.047:.030;
    if(arm>.53 && delta.fromBufferAttribute(pos,i).sub(wrist).dot(wristAxes[x<0?0:1])>wristLimit-.044 && mask.getX(i)===0)original[i]=1;
    if(y<(source.scan==='male-tee'?.103:.164) && mask.getX(i)===0)original[i]=2;
  }
  registration.set(source.geometry,original);
  return original;
}

export function fittedScanCut(base,source) {
  const view=new T.BufferGeometry(), keep=retained(source),idx=base.index.array,result=[];
  const footwear=!base.userData.replacedFootwear;
  const retainedVertex=i=>keep[i]===1 || (footwear && keep[i]===2);
  for(const [key,attribute] of Object.entries(base.attributes))view.setAttribute(key,attribute);
  view.setAttribute('_fitScanRest',source.geometry.attributes.position);
  for(const group of base.groups.length?base.groups:[{start:0,count:idx.length,materialIndex:0}]) {
    const start=result.length;
    for(let j=group.start;j<group.start+group.count;j+=3){
      const a=idx[j],b=idx[j+1],c=idx[j+2];
      if(Number(retainedVertex(a))+Number(retainedVertex(b))+Number(retainedVertex(c))>=2)result.push(a,b,c);
    }
    view.addGroup(start,result.length-start,group.materialIndex);
  }
  view.setIndex(result);
  view.morphAttributes=base.morphAttributes;view.morphTargetsRelative=base.morphTargetsRelative;
  view.boundingSphere=base.boundingSphere;
  return view;
}

// Both halves of the collar join use one longitudinal normal. The end of
// the trimmed shirt would otherwise be lit like a flat cut across the neck.
function neckNormals(shader,scan,rest){
  const male=scan==='male-tee',join=male?'1.518':'1.498';
  shader.vertexShader=shader.vertexShader.replace('#include <morphnormal_vertex>',`#include <morphnormal_vertex>
    {
      vec3 nape=${rest}-vec3(${male?'.002':'0.'},${join},${male?'.007':'.009'});
      float seam=(1.-smoothstep(.003,.028,abs(nape.y)))*(1.-smoothstep(.067,.09,length(nape.xz)));
      vec3 radial=normalize(vec3(nape.x,.006,nape.z));
      objectNormal=normalize(mix(objectNormal,radial,seam));
    }`);
}

// Keep photographed neck, hand and shoe triangles continuous all the way
// across their joins. Removing whole scan triangles leaves long sawteeth
// beside the collar or ankle when the camera is close.
export function fittedScanMaterial(original,source,style,hosiery) {
  if(Array.isArray(original))return original.map(m=>fittedScanMaterial(m,source,style,hosiery));
  const sheer=style==='tights'||hosiery==='black';
  const mat=original.clone(),female=source.scan==='cropped-trousers';
  const joints=scanJoints(source), neck=joints.Neck.y+(female?.041:.050);
  const glsl=v=>'vec3('+v.toArray().map(n=>n.toFixed(7)).join(',')+')';
  const hand=['Left','Right'].map(side=>{
    const origin=joints[side+'Hand'],axis=origin.clone().sub(joints[side+'LowerArm']).normalize();
    return 'dot(fitScanRest-'+glsl(origin)+','+glsl(axis)+')';
  });
  const skin={value:skinColor(source.scan)};
  mat.userData.setFittedSkin=tone=>skin.value.copy(skinColor(source.scan,tone));
  mat.onBeforeCompile=(shader,renderer)=>{
    original.onBeforeCompile.call(original,shader,renderer);
    shader.uniforms.fitScanSkin=skin;
    shader.vertexShader='attribute vec3 _fitScanRest; varying vec3 fitScanRest;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfitScanRest=_fitScanRest;');
    neckNormals(shader,source.scan,'_fitScanRest');
    shader.fragmentShader=(sheer?blackHoseGLSL:'')+'uniform vec3 fitScanSkin; varying vec3 fitScanRest;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
      if(fitScanRest.y>1.30) {
        float join=fitScanRest.y-${neck.toFixed(5)};
        if(join<0.)discard;
        vec3 throat=fitScanSkin*vec3(1.,1.04,.94)*.69;
        diffuseColor.rgb=mix(throat,diffuseColor.rgb,smoothstep(0.,.026,join));
      }
      if(fitScanRest.y<.31) {
        float join=${female?'.137':'.094'}-fitScanRest.y;
        if(join<0.)discard;
        vec3 photographed=diffuseColor.rgb;
        float pigment=smoothstep(.032,.115,photographed.r)*smoothstep(.014,.070,photographed.r-photographed.b);
        diffuseColor.rgb=mix(photographed,fitScanSkin,pigment*(1.-smoothstep(.001,.022,join)));
        ${sheer?`float g=1.-abs(dot(normalize(vViewPosition),normalize(vNormal)));
        diffuseColor.rgb=mix(diffuseColor.rgb,blackHose(fitScanSkin,g,fitScanRest.y),pigment);`:style==='mini'?`diffuseColor.rgb=mix(diffuseColor.rgb,mix(fitScanSkin,vec3(.022,.019,.031),.27),pigment*(1.-smoothstep(.01,.071,join)));`:''}
        ${style==='stockings'?`diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb,vec3(.019,.017,.024),.62),pigment);`:''}
      }
      if(fitScanRest.y>.69 && fitScanRest.y<1.20 && abs(fitScanRest.x)>.155) {
        float along=fitScanRest.x>0.?${hand[0]}:${hand[1]};
        float join=along${female?'-.030':'+.047'};
        if(join<0.)discard;
        float pigment=smoothstep(.034,.13,diffuseColor.r)*smoothstep(.019,.080,diffuseColor.r-diffuseColor.b);
        diffuseColor.rgb=mix(diffuseColor.rgb,fitScanSkin,pigment*(1.-smoothstep(.001,.030,join)));
      }`);
  };
  mat.customProgramCacheKey=()=>original.customProgramCacheKey()+'|fitted-scan-join|'+source.scan+'|'+style+'|'+sheer;
  return mat;
}

const SKIN=0, UPPER=1, LOWER=2, HOSE=3;
const colours={
  sport:{female:[0xedece5,0x262838],male:[0xb9c8cd,0x273044]},
  street:{female:[0x262632,0x918b90],male:[0x3e4854,0x434447]},
  racing:{female:[0xcc2e24,0x202836],male:[0xd13326,0x1a2231]},
  tee:{female:[0xe4ded0,0x3c485d],male:[0xe4ded0,0x3c485d]},
  chrome:{female:[0x222326,0x37373a],male:[0x222326,0x37373a]},
  puffer:{female:[0x516054,0x29303e],male:[0x516054,0x29303e]},
  jacket:{female:[0x2e3841,0x425574],male:[0x2e3841,0x425574]},
  denim:{female:[0x8b919b,0x57738d],male:[0x828d9b,0x57738d]},
  tights:{female:[0x914956,0x232330],male:[0x455768,0x232330]},
  leatherPants:{female:[0xefe5d8,0x17171c],male:[0xe8e6e1,0x17171c]},
  blackLeather:{female:[0x1a1a1e,0x17171c],male:[0x1a1a1e,0x17171c]},
  redLeather:{female:[0x9e2027,0x17171c],male:[0x9e2027,0x17171c]},
  jk:{female:[0xe9e4db,0x30303a],male:[0xe9e4db,0x30303a]},
  mini:{female:[0x414047,0x30303a],male:[0x414047,0x30303a]},
  leather:{female:[0x482731,0x25262a],male:[0x282c30,0x333a40]},
  yoga:{female:[0x72918a,0x543d56],male:[0x516865,0x34424e]},
  crop:{female:[0xd6c6ad,0x344e66],male:[0xa0a397,0x445465]},
  stockings:{female:[0x8f4f53,0x34333f],male:[0x4a5c6a,0x343b46]},
};
const names={sport:'运动装',racing:'赛车服',tee:'T 恤',chrome:'银饰印花',puffer:'绗缝棉袄',jacket:'夹克外套',denim:'牛仔裤',
  blackLeather:'黑皮衣与黑皮裤',leatherPants:'短袖与黑皮裤',redLeather:'宽松红皮衣与黑皮裤',tights:'短裤与全腿黑丝',street:'短西装与格纹九分裤',jk:'水手领制服衬衣',mini:'针织修身上衣',leather:'紧身机车皮衣',yoga:'运动上衣与瑜伽裤',crop:'露腰半袖与高腰长裤',stockings:'短裤与半腿丝袜'};

// Poly Haven's CC0 Brown Leather and Cotton Jersey scans, packed as
// dye value / roughness / relief. A neutral sample covers the loading frame.
const textileUniforms=new Map();
function textileUniform(kind) {
  if(textileUniforms.has(kind))return textileUniforms.get(kind);
  const neutral=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1);
  neutral.needsUpdate=true;
  const uniform={value:neutral};textileUniforms.set(kind,uniform);
  if(typeof document!=='undefined')new T.TextureLoader().load('assets/routes/bund-lujiazui/people/driver-fitted-'+kind+'.webp',texture=>{
    texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4;
    uniform.value=texture;neutral.dispose();
    globalThis.dispatchEvent?.(new Event('driver-appearance-texture'));
  });
  return uniform;
}

// All distances used for cut lines, stitching and pattern repeats are in the
// original driver's metric bind pose, regardless of preview scale and gait.
function pattern(p,arm,j,style,female,replacedShoes,blouse) {
  const leather=moto.has(style), shorts=style==='stockings'||style==='tights';
  const side=p.x<0?'Right':'Left', ax=Math.abs(p.x), hip=j.Hips.y, neck=j.Neck.y;
  const rise=neck-hip, u=(p.y-hip)/rise;
  const shoulder=j[side+'UpperArm'],elbow=j[side+'LowerArm'],wrist=j[side+'Hand'];
  const shoulderToElbow=shoulder.distanceTo(elbow), forearm=elbow.distanceTo(wrist);
  const sleeve=p.y>elbow.y
    ? (shoulder.y-p.y)/Math.max(.1,shoulder.y-elbow.y)*shoulderToElbow
    : shoulderToElbow+(elbow.y-p.y)/Math.max(.1,elbow.y-wrist.y)*forearm;
  const leg=j[side+'UpperLeg'],knee=j[side+'LowerLeg'];
  const stockingTop=knee.y+.54*(leg.y-knee.y);
  const front=smooth(-.015,.069,p.z);
  const opening=style==='street'?.071:(female?.067:.073)*(leather?.83:style==='yoga'?1.23:1);
  const round=Math.sqrt(Math.max(0,1-(ax/opening)**2));
  const drop=style==='street'?.096:leather?.009:style==='yoga'?.083:style==='crop'?.047:.035;
  const neckline=Math.max(ax-opening,neck+(leather?.030:.009)-round*T.MathUtils.lerp(.018,drop,front)-p.y);
  const sleeveLength=longSleeves.has(style) ? shoulderToElbow+forearm+.003
    : shoulderToElbow*(style==='yoga'?.33:style==='crop'?.61:.54);
  const alongWrist=((p.x-wrist.x)*(wrist.x-elbow.x)+(p.y-wrist.y)*(wrist.y-elbow.y)+(p.z-wrist.z)*(wrist.z-elbow.z))/forearm;
  const meetHand=arm>.50?(female?.032:-.045)-alongWrist:1;
  const cuff=longSleeves.has(style)?meetHand-.008:T.MathUtils.lerp(.26,sleeveLength-sleeve,smooth(.07,.46,arm));
  const hem=style==='redLeather'?.025:style==='street'?.012:style==='crop' ? .39 : style==='yoga' ? (female?.33:.165) : shorts?.17:.09;
  // Cut away both fronts below the blazer button. Keep the tails and
  // side seams longer than the centre without moving the hip surface.
  const jacketEdge=style==='street'?-.029+.068*front*(1-smooth(.021,.090,ax)):0;
  const hemDepth=p.y-(hip+hem*rise+.007*Math.cos(p.x*20)+jacketEdge);
  const upperHem=T.MathUtils.lerp(blouse?p.y-hip:hemDepth,Math.max(.10,hemDepth),smooth(.12,.56,arm));
  const highSide=neck+(leather?.014:.007)+Math.max(0,ax-.073)*1.2-p.y;
  const upper=Math.min(neckline,upperHem,cuff,highSide);
  const waistband=style==='yoga'?.225:style==='crop'?.195:shorts?.215:.15;
  const waist=hip+rise*waistband+.006*Math.cos(p.x*20);
  const shortsBottom=knee.y+(female?.797:.745)*(leg.y-knee.y)-.011*front+.006*Math.cos((ax-Math.abs(knee.x))*27);
  const ankle=style==='street'&&female?.237:(female?(replacedShoes?.116:.144):.102)+(leather?-.012:style==='yoga'?.009:0);
  const lower=blouse ? -1 : Math.min(waist-p.y,shorts ? p.y-shortsBottom : p.y-ankle,.15-arm*.43);
  const hose=style==='tights' ? Math.min(waist-p.y,.15-arm*.43) : style==='stockings' ? Math.min(stockingTop-p.y,.15-arm*.43) : -1;
  const meetShoe=blouse ? Math.max(p.y-(hip+.017), arm-.38) : p.y-(!replacedShoes && female?.134:.025);
  const meetHead=neck+(female?.044:.053)-p.y;
  return {cut:[upper,lower,hose,meetShoe,meetHead,meetHand],measurement:[u,arm,sleeve,waist-p.y]};
}

const shaderDetail={
  ...sportswear,
  street:`
    float ax=abs(fitP.x);
    float opening=.028+.061*smoothstep(.15,.86,u);
    float spread=ax-opening, armMask=smoothstep(.13,.54,arm);
    float inside=(1.-armMask)*front*(1.-smoothstep(-.002,.002,spread));
    float notch=(1.-smoothstep(.04,.055,spread))*
      smoothstep(.09,.36,u)*(1.-smoothstep(.88,.99,u))*
      smoothstep(-.002,.002,spread)*front*(1.-armMask);
    notch*=smoothstep(.0,.008,abs(u-.70-.89*spread)+.51*(.022-spread));
    float princess=abs(ax-(.086+.030*sin(3.1*u)));
    float tailoring=seam(princess)*front*(1.-armMask)+seam(ax)*(1.-front);
    vec3 jacket=mix(suitUpper,vec3(.011,.009,.011),inside);
    jacket+=vec3(.021,.019,.022)*notch;
    jacket*=1.-.39*tailoring-.42*seam(spread)*front;
    float welt=seam(u*.47-.052+.14*ax)*smoothstep(.062,.073,ax)*(1.-smoothstep(.152,.16,ax));
    jacket*=1.-.54*welt*front*(1.-armMask);
    float buttons=1.-smoothstep(.004,.006,length(vec2(spread-.009,mod(fitP.y+.016,.071)-.0355)));
    buttons*=front*step(0.,fitP.x)*(1.-armMask)*step(.06,u)*(1.-step(.36,u));
    jacket=mix(jacket,vec3(.44,.32,.16),buttons);
    float grainLine=fitP.x+.5*fitP.z;
    float foldY=fitP.y+.29*(ax-.095)+.051*fitP.z;
    float creases=exp(-pow(abs(foldY-.500)*11.,2.))*(1.-.70*front)
      +.54*exp(-pow(abs(foldY-.315)*16.,2.));
    float tuck=sin(foldY*119.+1.7*cos(25.*ax))+.46*sin(foldY*202.-1.2*front);
    vec2 grid=vec2(grainLine,fitP.y+.0018*tuck*creases)*49.;
    vec2 thread=1.-smoothstep(vec2(.015),vec2(.064)+fwidth(grid)*.53,abs(fract(grid+.5)-.5));
    float weave=clamp(1.-max(fwidth(grid.x),fwidth(grid.y))*1.6,0.,1.);
    vec3 plaid=suitLower*(1.-.22*(thread.x+thread.y)*weave);
    plaid*=1.-.21*seam(edge-.031)-.31*seam(belowWaist-.028);
    float dart=abs(ax-.102-.019*(.51-fitP.y));
    plaid*=1.+.09*(1.-smoothstep(.001,.009,dart))*front;
    float fly=seam(ax-.014)*front*smoothstep(.02,.05,belowWaist)*(1.-smoothstep(.134,.158,belowWaist));
    float openingSeam=seam(ax-.110-.47*belowWaist)*front*(1.-smoothstep(.16,.18,belowWaist));
    plaid*=1.-.19*fly-.34*openingSeam+.12*creases*tuck;
    dye=mix(dye,jacket,top);dye=mix(dye,plaid,low);
    rough=.79-.26*notch;metalSurface=.52*buttons*top;`,
  jk:`
    float v=(u-.74)*.5-abs(fitP.x)*.9;
    float collar=smoothstep(-.003,.003,v)*(1.-smoothstep(.119,.155,abs(fitP.x)))*front*(1.-arm);
    float backCollar=(1.-front)*smoothstep(.73,.75,u)*(1.-smoothstep(.115,.151,abs(fitP.x)))*(1.-arm);
    dye=mix(dye,vec3(.023,.035,.064),top*max(collar,backCollar));
    dye=mix(dye,vec3(.71,.73,.75),collar*top*max(seam(v-.012),seam(v-.022)));
    rough=.85;`,
  mini:`
    float ribbing=cos((fitP.x+.7*fitP.z)*910.)*clamp(1.-fwidth(fitP.x+.7*fitP.z)*220.,0.,1.);
    dye*=1.+.045*top*ribbing;
    rough=.88;`,
  leather:`
    float center=abs(fitP.x-(.005+.042*smoothstep(.46,.89,u)));
    float zip=1.-smoothstep(.0023,.0047,center);
    float tooth=.55+.45*cos(fitP.y*1500.)*clamp(1.-fwidth(fitP.y)*220.,0.,1.);
    float princess=abs(abs(fitP.x)-(.081+.030*sin(u*3.1)));
    float backYoke=abs(u-.81-.64*abs(fitP.x))*.50;
    float pocket=abs(abs(fitP.x)-(.094+.38*(fitP.y-1.02)));
    float entry=(1.-smoothstep(.002,.005,pocket))*smoothstep(.18,.23,u)*(1.-smoothstep(.40,.48,u));
    float padded=smoothstep(.52,.82,arm)*smoothstep(.018,.042,sleeve)*(1.-smoothstep(.155,.180,sleeve));
    float channel=(1.-smoothstep(.035,.16,abs(fract(49.*sleeve+2.*fitP.z)-.5)))*padded;
    float epaulet=smoothstep(.098,.135,abs(fitP.x))*smoothstep(.827,.858,u-.27*abs(fitP.x))*(1.-smoothstep(.55,.86,arm));
    float shoulderPanel=max(padded,epaulet)*top;
    float dart=seam(princess)*front*(1.-arm)+seam(backYoke)*(1.-front)*(1.-arm);
    dye*=1.-.28*shoulderPanel-.36*min(1.,dart+.78*channel);
    float track=seam(center-.0065)*front*(1.-arm)*top;
    dye*=1.-.42*track;
    float pocketZip=entry*top*front*(1.-arm);
    float tab=(1.-smoothstep(.0043,.0063,center))*smoothstep(.754,.764,u)*(1.-smoothstep(.816,.826,u));
    float metal=top*front*(1.-arm)*max(zip,tab);
    dye=mix(dye,vec3(.31,.33,.34)*tooth,clamp(metal+.79*pocketZip,0.,1.));
    metalSurface=clamp(.82*metal+.55*pocketZip,0.,1.);
    rough=mix(top>.5?.41:.57,.29,metal)+grain*.065+shoulderPanel*.075;
    float belt=low*(1.-smoothstep(.028,.032,belowWaist));
    dye*=1.-.32*belt;`,
  yoga:`
    float yoke=abs(belowWaist-.085-.030*cos(abs(fitP.x)*15.));
    float band=low*(1.-smoothstep(.076,.081,belowWaist));
    float gusset=abs(abs(fitP.x)-(.047+.026*smoothstep(-.65,-.17,u)));
    float inset=smoothstep(.088,.154,abs(fitP.x))*smoothstep(.22,.35,belowWaist);
    dye*=1.-.23*band-.39*low*seam(yoke)-.19*low*seam(gusset)*front-.15*inset*low;
    float chestInsert=smoothstep(.075,.147,abs(fitP.x)+.041*smoothstep(.21,.52,u));
    dye*=1.-.13*top*chestInsert*(1.-arm);
    float raglan=abs(abs(fitP.x)-(.091+.29*(1.42-fitP.y)));
    dye*=1.-.28*top*seam(raglan)*smoothstep(.54,.67,u);
    float collar=(1.-smoothstep(.008,.014,edge))*top;
    dye*=1.-.29*collar;
    rough=mix(.89,.78,low)-.06*band;`,
  crop:`
    float binding=(1.-smoothstep(.009,.014,edge))*top;
    float band=low*(1.-smoothstep(.029,.033,belowWaist));
    float fly=(1.-smoothstep(.001,.003,abs(abs(fitP.x)-.012)))*step(.032,belowWaist)*(1.-smoothstep(.120,.143,belowWaist));
    float pocket=abs(abs(fitP.x)-(.095+.50*(.070-belowWaist)));
    float stitch=seam(pocket)*smoothstep(.030,.038,belowWaist)*(1.-smoothstep(.11,.125,belowWaist));
    float twin=(1.-smoothstep(.0008,.0019,abs(pocket-.006)))*stitchDash();
    dye*=1.-.10*binding-.12*band-.42*low*front*(fly+stitch*.6);
    dye+=vec3(.035,.021,.013)*low*front*twin;
    rough=mix(.90,.82,low);`,
  stockings:`
    float welt=hose*(1.-smoothstep(.025,.030,edge));
    float stockingRib=cos(fitP.y*860.)*clamp(1.-fwidth(fitP.y)*210.,0.,1.);
    float grazing=1.-abs(dot(normalize(vViewPosition),normalize(vNormal)));
    float opacity=.57+.25*pow(grazing,1.35)+.17*welt;
    dye=mix(dye,mix(suitSkin,vec3(.019,.017,.024),opacity)*(1.+.022*stockingRib)*(1.-.16*welt),hose);
    float twill=low*seam(abs(belowWaist-.038));
    dye*=1.-.17*twill-.13*top*(1.-smoothstep(.007,.012,edge));
    rough=mix(.85,.67-.10*grazing,hose);`,
};
for(const style of ['blackLeather','redLeather','leatherPants'])shaderDetail[style]=motoFinish(style,shaderDetail.leather);

function material(style,scan,gender) {
  const leather=leatherFinish(style);
  const [upper,lower]=colours[style][gender];
  const mixed=style==='leatherPants';
  const m=new T.MeshPhysicalMaterial({roughness:.8,metalness:0,side:T.DoubleSide,
    sheen:!leather||mixed?1:0,clearcoat:leather?.31:0});
  m.name=names[style];
  const skin={value:skinColor(scan,'original')};
  m.userData.setSkin=tone=>skin.value.copy(skinColor(scan,tone));
  m.onBeforeCompile=shader=>{
    if(mixed)shader.uniforms.suitJersey=textileUniform('jersey');
    Object.assign(shader.uniforms,{suitSkin:skin,suitUpper:{value:new T.Color(upper)},suitLower:{value:new T.Color(lower)},
      suitTextile:textileUniform(leather?'leather':'jersey')});
    shader.vertexShader=`attribute vec3 _fitRest; attribute vec4 _fitPattern; attribute vec2 _fitRegion;
      varying vec3 fitP; varying vec4 fitPattern; varying vec2 fitRegion;\n`+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfitP=_fitRest;fitPattern=_fitPattern;fitRegion=_fitRegion;');
    neckNormals(shader,scan,'_fitRest');
    shader.fragmentShader=(style==='tights'?blackHoseGLSL:'')+`varying vec3 fitP; varying vec4 fitPattern; varying vec2 fitRegion;
      uniform vec3 suitSkin,suitUpper,suitLower; uniform sampler2D suitTextile;
      ${mixed?'uniform sampler2D suitJersey;':''}
      vec3 sampleCloth(sampler2D swatches,vec3 uvw,vec3 weights){
        return weights.x*texture2D(swatches,uvw.zy).rgb+weights.y*texture2D(swatches,uvw.xz).rgb+weights.z*texture2D(swatches,uvw.xy).rgb;
      }
      float seam(float d){return 1.-smoothstep(.0008,.0025+min(.002,fwidth(d)*.4),abs(d));}
      float stitchDash(){return .65+.35*cos(fitP.y*830.)*clamp(1.-fwidth(fitP.y)*160.,0.,1.);}
      float suitNoise(vec2 p){vec2 a=floor(p);
        vec3 h=fract(a.xyx*vec3(.1031,.1030,.0973));h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);}
      \n`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float top=1.-step(.25,abs(fitRegion.x-1.)), low=1.-step(.25,abs(fitRegion.x-2.)),hose=1.-step(.25,abs(fitRegion.x-3.));
        float u=fitPattern.x,arm=fitPattern.y,sleeve=fitPattern.z,belowWaist=fitPattern.w,edge=max(0.,fitRegion.y);
        float front=smoothstep(-.013,.065,fitP.z);
        vec3 dye=mix(mix(suitSkin,suitUpper,top),suitLower,low);
        vec2 textile=vec2(fitP.x+.71*fitP.z,fitP.y);
        vec2 texel=fwidth(textile);
        float grain=(suitNoise(textile*830.)-.5)*clamp(1.-max(texel.x,texel.y)*600.,0.,1.);
        float wale=(.6*cos((textile.x+.23*textile.y)*1930.)+.4*cos((textile.y-.35*textile.x)*1700.)) * clamp(1.-max(texel.x,texel.y)*330.,0.,1.);
        vec3 surface=cross(dFdx(fitP),dFdy(fitP));surface*=surface;surface/=max(dot(surface,vec3(1.)),1.e-20);
        vec3 swatch=sampleCloth(suitTextile,fitP*${leather?'3.8':'6.2'},surface);
        ${mixed?'swatch=mix(swatch,sampleCloth(suitJersey,fitP*6.2,surface),top);':''}
        float leatherArea=${mixed?'low':leather?'(top+low)':'0.'};
        float rough=.77,metalSurface=0.;
        ${shaderDetail[style]}
        ${foldRelief}
        float fabricArea=clamp(top+low,0.,1.)*(1.-metalSurface);
        dye*=1.+fabricArea*(.033*wale+.022*grain+(swatch.r-.5)*.14+.021*crease);
        rough=clamp(rough+(swatch.g-.5)*fabricArea*.12+.018*abs(crease),.22,.97);
        // Recess the stitch beside the bound hem; antialias the subpixel relief.
        dye*=1.-(top+low)*.18*seam(edge-.0034);
        float jawShadow=smoothstep(1.386,1.512,fitP.y)*(1.-smoothstep(.036,.086,abs(fitP.x)));
        float clavicle=exp(-pow(abs(fitP.y-1.401-.18*abs(fitP.x))*126.,2.))*front;
        vec3 flesh=suitSkin*vec3(1.,1.04,.94)*(1.+.018*grain-.32*jawShadow+.05*clavicle);
        flesh=mix(flesh,suitSkin*vec3(1.,1.04,.94)*.69,smoothstep(${gender==='male'?'1.490,1.515':'1.47,1.495'},fitP.y));
        dye=mix(dye,flesh,1.-clamp(top+low+hose,0.,1.));
        diffuseColor.rgb*=dye;`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.76,rough,clamp(top+low+hose,0.,1.));')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=metalSurface;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 right=cross(dFdy(-vViewPosition),normal),up=cross(normal,dFdx(-vViewPosition));
      float det=dot(dFdx(-vViewPosition),right);
      float micro=(swatch.b-.5)*mix(.00016,.000112,leatherArea);
      float relief=(micro+.000011*wale)*fabricArea+crease*${style==='redLeather'?'.00078':leather?'.00036':'.00028'};
      normal=normalize(abs(det)*normal-sign(det)*(right*dFdx(relief)+up*dFdy(relief))+normal*1.e-16);`)
        .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n'+fabricResponse(style));
  };
  m.customProgramCacheKey=()=> 'fitted-driver-'+style+'-'+gender;
  return m;
}

const zero=new T.Vector3();
function matchScannedAnkle(p,ring) {
  const [cx,cz]=ring.center,dx=p.x-cx,dz=p.z-cz,dy=p.y-ring.height;
  if(dy>.079)return;
  const r=Math.hypot(dx,dz),u=T.MathUtils.euclideanModulo(Math.atan2(dz,dx)/(2*Math.PI),1)*ring.radii.length;
  const i=Math.floor(u);
  const radius=T.MathUtils.lerp(ring.radii[i],ring.radii[(i+1)%ring.radii.length],u-i)/10000;
  const blend=(1-smooth(.002,.049,dy))*(1-smooth(.095,.14,r));
  const scale=1+blend*(radius*(.996-.037*(1-smooth(-.006,.001,dy)))/Math.max(.001,r)-1);
  p.x=cx+dx*scale;p.z=cz+dz*scale;
}
// Cache only the neutral survey. Per-outfit cuts and live positions belong
// to the actor so sliders cannot affect a second driver on the same rig.
const surveys=new WeakMap();
function carrierSurvey(data,j,female,shoeFit){
  if(!surveys.has(data))surveys.set(data,new Map());
  const cache=surveys.get(data);
  if(cache.has(shoeFit))return cache.get(shoeFit);
  const n=data.points.length/3,body=[];
  for(let i=0;i<n;i++) {
    const p=new T.Vector3().fromArray(data.points,i*3);
    const normal=new T.Vector3().fromArray(data.normals,i*3);
    let arm=0;
    for(let k=i*4;k<i*4+4;k++)if(data.joints[k]>=5 && data.joints[k]<=10)arm+=data.weights[k]/255;
    refineCarrier(p,j,arm,female);
    body.push({ids:[i],f:[1],p,normal,arm});
  }
  // Relax the registered surface before cutting. Adjacent panels retain
  // the same boundary, including the high-curvature knee and underarm.
  const adjacent=body.map(()=>new Set());
  for(let k=0;k<data.index.length;k++){
    const a=data.index[k],b=data.index[k%3===2?k-2:k+1];
    adjacent[a].add(b);adjacent[b].add(a);
  }
  const means=body.map(()=>new T.Vector3());
  for(let pass=0;pass<3;pass++){
    for(const [i,{p}] of body.entries()){
      const mean=means[i].set(0,0,0);
      for(const other of adjacent[i])mean.add(body[other].p);
      if(adjacent[i].size)mean.divideScalar(adjacent[i].size);
      else mean.copy(p);
    }
    for(const [i,{p,arm}] of body.entries()){
      const w=smooth(.20,.36,p.y)*(1-smooth(1.405,1.47,p.y));
      const joint=1-smooth(.015,.16,Math.abs(p.y-j.LeftLowerLeg.y));
      const roll=smooth(1.10,1.24,p.y)*(1-smooth(1.34,1.44,p.y));
      const strength=w*(.115+.25*joint+.38*roll+.12*arm);
      const mean=means[i];
      p.x+=strength*(mean.x-p.x);p.z+=strength*(mean.z-p.z);
    }
  }
  // Apply the shoe opening after smoothing. Its influence ends at
  // the ankle, so it can never propagate to the calf or knee.
  for(const {p} of body){
    // The photographed pumps retain their full raised instep. The man's
    // original low trainer needs the same descending ankle as a flat shoe.
    if(female && shoeFit==='original' && p.y<.20)matchScannedAnkle(p,data.ankles[p.x<0?'Right':'Left']);
    const heel=shoeFit==='heel';
    if(shoeFit!=='original' && p.y<(heel?.228:.19)) {
      const foot=j[(p.x<0?'Right':'Left')+'Foot'];
      const flat=shoeFit==='flat';
      const inset=1-smooth(heel?.144:flat?.024:.090,heel?.228:flat?.104:.170,p.y);
      p.x=T.MathUtils.lerp(p.x,foot.x,(flat?.32:.24)*inset);
      p.z=T.MathUtils.lerp(p.z,foot.z+(flat?.011:-.005),(flat?.46:.30)*inset);
    }
  }
  cache.set(shoeFit,body);
  return body;
}
function suitGeometry(data,source,outfit,gender,shoeFit,style) {
  const j=scanJoints(source),female=gender==='female',heel=shoeFit==='heel';
  const skirt=outfit==='jk'||outfit==='mini', legFaces=[];
  const waistband=skirt?skirtCut(outfit,j.Hips.y,j.Neck.y).top:0;
  const thicknesses=[], position=[], rest=[], skinIndex=[],skinWeight=[], uvPattern=[],region=[],faces=[];
  const driverBindings=[], driverFraction=[], made=new Map();
  const body=carrierSurvey(data,j,female,shoeFit).map(point=>({...point}));
  for(const point of body){
    const {p,arm}=point;
    const fitted=pattern(p,arm,j,style,female,shoeFit!=='original',skirt);
    const footCut=heel?(female?.119:.106):shoeFit==='original'&&female?.134:.025;
    if(!skirt)fitted.cut[3]=p.y-footCut;
    if(skirt){
      const overlap=outfit==='jk'?.044:.047;
      const {hem}=skirtCut(outfit,j.Hips.y,j.Neck.y);
      fitted.cut.push(hem+overlap-p.y,p.y-footCut);
      if(outfit==='jk'){
        const cuff=j.LeftLowerLeg.y-.051;
        fitted.cut.push(cuff-.001-p.y,cuff+.001-p.y);
      }
    }
    point.pattern=fitted.measurement;point.cut=fitted.cut;
  }
  function between(a,b,t) {
    const mix=new Map();
    for(const [v,w] of [[a,1-t],[b,t]])for(let k=0;k<v.ids.length;k++)mix.set(v.ids[k],(mix.get(v.ids[k])||0)+v.f[k]*w);
    const ids=Array.from(mix.keys()).sort((a,b)=>a-b).filter(k=>mix.get(k)>1e-5);
    const f=ids.map(id=>mix.get(id));
    return {ids,f,p:a.p.clone().lerp(b.p,t),normal:a.normal.clone().lerp(b.normal,t).normalize(),
      pattern:a.pattern.map((x,k)=>T.MathUtils.lerp(x,b.pattern[k],t)),cut:a.cut.map((x,k)=>T.MathUtils.lerp(x,b.cut[k],t))};
  }
  function split(poly,layer){
    const yes=[],no=[];
    let a=poly.at(-1);
    for(const b of poly) {
      const ca=a.cut[layer],cb=b.cut[layer];
      if((ca>0)!==(cb>0)) {
        const cut=between(a,b,ca/(ca-cb));
        yes.push(cut);no.push(cut);
      }
      (cb>0 ? yes : no).push(b);a=b;
    }
    return [yes,no];
  }
  function vertex(v,layer,inside=false) {
    const key=layer+'/'+Number(inside)+'/'+v.ids.map((id,k)=>id+':'+Math.round(v.f[k]*32768)).join('.');
    if(made.has(key))return made.get(key);
    const id=position.length/3;made.set(key,id);
    const edge=layer===SKIN?.1:Math.max(0,v.cut[layer-1]);
    let thickness=layer===HOSE?.0008:layer===UPPER?(moto.has(style)?.0055:.0028):layer===LOWER?(['stockings','tights'].includes(style)?.008:.0032):0;
    // Garment ease follows the displaced surface normal. The body under
    // the blazer and the waistband stays identical to the leather suit.
    if(layer===UPPER){
      const arm=smooth(.16,.72,v.pattern[1]), y=v.p.y;
      const trim=smooth(.005,.04,edge);
      if(style==='redLeather'){
        // Ease at the shoulders, elbow and waist fades into the fitted cuffs.
        const wrinkle=Math.cos(88*y+17*Math.abs(v.p.x)+9*v.p.z);
        const gathered=arm*Math.exp(-(((y-1.13)/.14)**2))+(1-arm)*(1-smooth(1.06,1.23,y));
        thickness+=trim*(.009+.0015*arm+.003*gathered*(1+wrinkle));
      }
      // Tuck only the waist of the leather top under the skirt belt.
      // Wrist and sleeve geometry at the same height stays independent.
      if(skirt&&moto.has(style)){
        const tuck=(1-arm)*(1-smooth(waistband+.005,waistband+.07,y));
        thickness=T.MathUtils.lerp(thickness,.0028,tuck);
      }
      if(style==='puffer')thickness+=trim*(.014+.015*(.5+.5*Math.cos(59*(y+.12*Math.abs(v.p.x)-.065*v.p.z))));
      if(style==='jacket')thickness+=.009*trim;
      if(['tee','denim','chrome','sport'].includes(style))thickness+=trim*.004;
    }
    if(layer===LOWER&&['tee','denim','chrome','jacket','puffer'].includes(style)){
      thickness+=.0025+.006*(1-smooth(.22,.68,v.p.y));
    }
    if(style==='street'){
      if(layer===UPPER)thickness=.006+.004*smooth(.06,.16,Math.abs(v.p.x))
        +.005*(1-smooth(.98,1.115,v.p.y))*(1-smooth(.16,.34,v.pattern[1]));
      if(layer===LOWER){
        const cuff=1-smooth(.23,.43,v.p.y);
        const crease=Math.exp(-(((v.p.y-.51)/.12)**2))*(1-smooth(-.06,.06,v.p.z));
        thickness=.005+.010*cuff+.004*(1-smooth(.006,.04,edge))
          +crease*(.002+.002*Math.sin(119*v.p.y+24*Math.abs(v.p.x)));
      }
    }
    if(!inside && layer!==SKIN)thickness+=.002*(1-smooth(.002,.010,edge));
    if(inside)thickness=0;
    zero.copy(v.p).addScaledVector(v.normal,thickness);
    position.push(zero.x,zero.y,zero.z);rest.push(v.p.x,v.p.y,v.p.z);
    thicknesses.push(thickness);
    uvPattern.push(...v.pattern);region.push(layer,edge);
    const weights=new Map();
    for(let k=0;k<v.ids.length;k++)for(let s=0;s<4;s++){
      const at=4*v.ids[k]+s,bone=data.joints[at];
      weights.set(bone,(weights.get(bone)??0)+v.f[k]*data.weights[at]/255);
    }
    const bones=Array.from(weights).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=bones.reduce((m,b)=>m+b[1],0);
    for(let k=0;k<4;k++){skinIndex.push(bones[k]?.[0]??0);skinWeight.push((bones[k]?.[1]??0)/sum);}
    for(let k=0;k<3;k++){driverBindings.push(v.ids[k]??v.ids[0]);driverFraction.push(v.f[k]??0);}
    return id;
  }
  function panel(poly,layer) {
    if(poly.length<3)return;
    const ids=poly.map(v=>vertex(v,layer));
    for(let k=1;k<poly.length-1;k++)faces.push(ids[0],ids[k],ids[k+1]);
    // Sew a return face at every cut edge. A raised collar/sleeve/waistband
    // stays closed against the carrier even when viewed along its edge.
    if(layer===SKIN) return;
    for(let k=0;k<poly.length;k++) {
      const h=(k+1)%poly.length;
      if(![0,1,2].some(d=>Math.abs(poly[k].cut[d])<.000001 && Math.abs(poly[h].cut[d])<.000001))continue;
      const a=vertex(poly[k],layer,true),b=vertex(poly[h],layer,true);
      faces.push(ids[k],a,b,ids[k],b,ids[h]);
    }
  }
  function legPanel(poly){
    const leg=poly.map(v=>vertex(v,SKIN));
    for(let k=1;k<leg.length-1;k++)legFaces.push(leg[0],leg[k],leg[k+1]);
  }
  for(let i=0;i<data.index.length;i+=3) {
    let poly=[body[data.index[i]],body[data.index[i+1]],body[data.index[i+2]]];
    // Reuse the very same rest triangles and skinning weights below
    // the hem. Cut the leg in the concealed part of the lining so that
    // a raised knee never brings the pelvis through the fabric.
    if(skirt && poly.some(v=>v.cut[6]>0)){
      let lower=split(poly,6)[0];
      if(lower.some(v=>v.cut[7]<0))lower=split(lower,7)[0];
      // Keep the change of colour within a 2 mm band even on long shin
      // triangles. Each seam point inherits the same skinning as the leg.
      if(outfit==='jk')for(const cut of [8,9]){
        if(!lower.some(v=>v.cut[cut]>0)||!lower.some(v=>v.cut[cut]<0))continue;
        const [below,above]=split(lower,cut);
        legPanel(below);lower=above;
      }
      legPanel(lower);
    }
    if(poly.some(v=>v.cut[3]<0))poly=split(poly,3)[0];
    if(poly.some(v=>v.cut[4]<0))poly=split(poly,4)[0];
    if(poly.some(v=>v.cut[5]<0))poly=split(poly,5)[0];
    for(let d=0;d<3 && poly.length;d++) {
      if(poly.every(v=>v.cut[d]<=0))continue;
      if(poly.every(v=>v.cut[d]>0)){panel(poly,d+1);poly=[];break;}
      const [garment,remaining]=split(poly,d);
      panel(garment,d+1);poly=remaining;
    }
    panel(poly,SKIN);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geom.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeight,4));
  geom.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndex,4));
  geom.setAttribute('_fitRest',new T.Float32BufferAttribute(rest,3));
  geom.setAttribute('_fitPattern',new T.Float32BufferAttribute(uvPattern,4));
  geom.setAttribute('_fitRegion',new T.Float32BufferAttribute(region,2));
  geom.setIndex(faces);geom.computeVertexNormals();geom.computeBoundingSphere();
  const surface=new T.BufferGeometry();
  surface.setAttribute('position',new T.Float32BufferAttribute(body.flatMap(v=>v.p.toArray()),3));
  for(const key of ['skinIndex','skinWeight'])surface.setAttribute(key,data.geometry.attributes[key]);
  let legs;
  if(skirt){
    const ids=[...new Set(legFaces)].sort((a,b)=>position[3*a+1]-position[3*b+1]);
    const map=new Map(ids.map((id,i)=>[id,i]));
    const g=new T.BufferGeometry();
    g.setIndex(legFaces.map(i=>map.get(i)));
    for(const name of ['position','skinIndex','skinWeight','_fitRest']){
      const attr=geom.getAttribute(name);
      const copy=new T.BufferAttribute(new attr.array.constructor(ids.length*attr.itemSize),attr.itemSize);
      ids.forEach((id,i)=>copy.copyAt(i,attr,id));
      g.setAttribute(name,copy);
    }
    legs={geometry:g,ids};
  }
  return {geom,surface,legs,refs:new Uint16Array(driverBindings),blend:new Float32Array(driverFraction),thicknesses};
}

export function createFittedOutfit(source,outfit,shoeFit,style=outfit) {
  const gender=source.scan==='cropped-trousers'?'female':'male', data=fittedBodySurface(gender);
  const {geom,surface,legs,refs,blend,thicknesses}=suitGeometry(data,source,outfit,gender,shoeFit,style);
  const mat=material(style,source.scan,gender), deform=bindGarmentShape(source,surface,data.geometry);
  const skeleton=source.scene.getObjectByProperty('isSkinnedMesh',true).skeleton;
  const contacts=medialLegContacts(geom,createDriverAnatomy(skeleton));
  const normalSurface=new T.BufferGeometry();
  normalSurface.setIndex(data.geometry.index);
  const drape=legs && skirtDrape(data);
  let version=-1;
  return {geometry:geom,legs:legs?.geometry,material:mat,name:names[style],
    fitSkirt(geometry){
      drape(normalSurface.attributes.position.array,geometry.attributes.position.array,geometry.userData.skirt);
    },
    fit(value){
    mat.userData.setSkin(value.skinTone);
    const points=deform(value);
    if (version===deform.version) return;
    version=deform.version;
    // Interpolate the live naked triangle for both sides of every sewn edge.
    // Recompute its displaced normal to keep thickness measured in metres
    // even when narrowing a waist or bending the leg axis changes the slope.
    if (!normalSurface.attributes.position) normalSurface.setAttribute('position',new T.BufferAttribute(points,3));
    normalSurface.computeVertexNormals();
    const normals=normalSurface.attributes.normal.array, pos=geom.attributes.position;
    const point=new T.Vector3(), normal=new T.Vector3(), tmp=new T.Vector3();
    for(let i=0;i<pos.count;i++){
      point.set(0,0,0); normal.set(0,0,0);
      for(let k=3*i;k<3*i+3;k++){
        if(!blend[k])continue;
        const j=3*refs[k];
        point.addScaledVector(tmp.fromArray(points,j),blend[k]);
        normal.addScaledVector(tmp.fromArray(normals,j),blend[k]);
      }
      point.addScaledVector(normal.normalize(),thicknesses[i]);
      pos.setXYZ(i,point.x,point.y,point.z);
    }
    // In a narrow stance the outside of the fabric meets before the skin.
    resolveMedialLegs(pos.array,contacts,value);
    pos.needsUpdate=true;geom.computeVertexNormals();geom.computeBoundingSphere();
    if(legs){
      const part=legs.geometry, out=part.attributes.position;
      legs.ids.forEach((id,i)=>out.copyAt(i,pos,id));
      out.needsUpdate=true;part.computeVertexNormals();part.computeBoundingSphere();
    }
  }};
}
