import * as T from 'three';
import {createDriverAvatar} from '../driver-avatar.js';
import {appearanceScan,normalizeAppearance,driverHeight} from '../driver-appearance.js';
import {headLandmarks} from '../driver-head-landmarks.js';
import {appearanceSkinTone,skinColor} from '../driver-skin.js';
import {SHAPE_GROUPS} from '../driver-sculpt-controls.js';
import {resident,gait} from './citizens.js';

// Keep the custom face and its original UVs, independent of modern shoes,
// helmet or outerwear. This is an indexed view of the editable head, not a
// second full driver. Position and normal edits propagate to both views.
function cutPortrait(actor,scan){
  const source=actor.root.getObjectByProperty('isSkinnedMesh',true);
  const g=source.geometry,p=g.attributes._driverRest;
  const [cx,,tip,eyes,,,chin]=headLandmarks[scan];
  const bob=scan==='tied-knit';
  const male=scan.startsWith('male');
  const cropped=new T.BufferGeometry(),indices=[];
  const groups=g.groups.length?g.groups:[{start:0,count:g.index.count,materialIndex:0}];
  const keep=i=>{
    const y=p.getY(i),x=Math.abs(p.getX(i)-cx);
    if(g.attributes._garment?.getX(i)>.4)return false;
    if(y>chin+.022)return x<.15;
    // Cut the old shirt off below the jaw. Leave an overlap inside the
    // standing collar, and a longer edge along the outer hairline.
    return x<(bob?.142:.075)&&y>chin-(bob?.071:.022);
  };
  for(const {start,count,materialIndex} of groups){
    const begin=indices.length;
    for(let i=start;i<start+count;i+=3){
      const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);
      if(keep(a)&&keep(b)&&keep(c))indices.push(a,b,c);
    }
    if(indices.length>begin)cropped.addGroup(begin,indices.length-begin,materialIndex);
  }
  for(const key of ['position','normal','uv','_driverRest','_garment'])
    if(g.attributes[key])cropped.setAttribute(key,g.attributes[key]);
  cropped.setIndex(indices);
  const posed=g.attributes.position.clone();
  cropped.setAttribute('position',posed.setUsage(T.DynamicDrawUsage));
  const active=new Set(indices);
  cropped.morphAttributes=g.morphAttributes;
  cropped.morphTargetsRelative=true;
  const frame=new T.Group(),mesh=new T.Mesh(cropped,source.material);
  frame.name='车手面容';frame.add(mesh);
  mesh.position.set(-cx,-eyes,.119-tip);
  mesh.castShadow=mesh.receiveShadow=true;
  const anchor=source.skeleton.bones.findIndex(b=>b.name==='Head');
  const corneas=actor.root.getObjectByName('车手双眼').clone();
  corneas.position.setFromMatrixPosition(source.skeleton.boneInverses[anchor].clone().invert());
  mesh.add(corneas);
  function refresh(){
    mesh.material=source.material;
    mesh.morphTargetInfluences=source.morphTargetInfluences;
    for(const i of active){
      const x=g.attributes.position.getX(i)-cx;
      const y=g.attributes.position.getY(i)-chin;
      const z=g.attributes.position.getZ(i)+.119-tip;
      if(y>.036){posed.setXYZ(i,cx+x,chin+y,tip-.119+z);continue;}
      // Turn the lowest locks under the bob. Taper the donor neck inside
      // the period neck so overlapping two skin surfaces cannot flicker.
      const hair=bob?T.MathUtils.smoothstep(Math.abs(x),.048,.072):0;
      const turn=T.MathUtils.smoothstep(-y,-.018,.068)*hair;
      const tuck=T.MathUtils.smoothstep(-y,-.031,.014)*(1-hair)*(1-T.MathUtils.smoothstep(z,.048,.074));
      const drop=Math.max(0,-y-.046);
      posed.setXYZ(i,cx+x*(1-.35*tuck-.39*turn),chin+y+drop*.91+.021*turn,
        tip-.119+z*(1-.38*tuck-.19*turn)-.018*turn+(male?.005:0)*tuck);
    }
    posed.needsUpdate=true;
    const original=actor.root.getObjectByName('车手双眼');
    corneas.children.forEach((m,i)=>{
      const n=original.children[i];
      m.position.copy(n.position);m.quaternion.copy(n.quaternion);m.scale.copy(n.scale);m.visible=n.visible;
    });
  }
  refresh();
  return {actor,frame,refresh,dispose(){frame.removeFromParent();cropped.dispose();actor.dispose();}};
}
const bodyKeys=SHAPE_GROUPS.filter(([area])=>area==='body').flatMap(([, ,fields])=>fields.map(([key])=>key));
function portraitLook(a){
  return {...a,outfit:appearanceScan(a)==='male-vest'||appearanceScan(a)==='cropped-trousers'?'street':'sport',
    shoes:'original',helmet:'none',hair:'scan',stature:0};
}
function releaseParts(parts){
  parts.removeFromParent();
  parts.traverse(n=>{if(n.isMesh){n.geometry.dispose();n.material.dispose();}});
}

// One set of materials for the showroom, the pedestrian and the saloon.
// The underground portion of a long garment must never show beneath a car.
export function seatPeriodDriver(walker){
  const {hip,headAnchor,armLength}=walker.userData;
  const seated=new T.Group();
  seated.name='chauffeur';
  const body=walker.getObjectByName('body').clone();
  const g=body.geometry,indices=[],c=g.attributes.position;
  for(let i=0;i<g.index.count;i+=3){
    const a=g.index.getX(i),b=g.index.getX(i+1),d=g.index.getX(i+2);
    if(Math.min(c.getY(a),c.getY(b),c.getY(d))>-.15)indices.push(a,b,d);
  }
  const top=new T.BufferGeometry();
  for(const [key,att] of Object.entries(g.attributes))top.setAttribute(key,att);
  top.setIndex(indices);body.geometry=top;body.updateMorphTargets();
  const lift=1.37-headAnchor[1];
  body.position.set(0,lift,0);body.rotation.set(0,0,0);seated.add(body);
  for(const part of walker.children)if(part.name==='arm'){
    const arm=part.clone(),d=Math.sign(arm.position.x);
    arm.position.y+=lift-hip+.004;
    const elbow=arm.children[0];
    const dy=arm.position.y-1.066,dz=.339;
    const b=armLength*.833+.059;
    const flex=Math.acos(T.MathUtils.clamp((dy*dy+dz*dz-armLength**2-b*b)/(2*armLength*b),-1,1));
    arm.rotation.set(-Math.atan2(dz,dy)+Math.atan2(b*Math.sin(flex),armLength+b*Math.cos(flex)),0,-d*.064);
    elbow.rotation.set(-flex,0,-d*.08);
    seated.add(arm);
  }
  seated.position.set(-.33,0,-.244);
  return seated;
}

export async function createPeriodDriver(initial,preview=false){
  const root=new T.Group(),look=normalizeAppearance(initial),scan=appearanceScan(look);
  let portrait;
  try{portrait=cutPortrait(await createDriverAvatar(portraitLook(look)),scan);}
  catch(error){console.warn('使用市民面容，车手扫描暂时无法加载',error);}
  let walker,last;
  const feet=[[0,0,0],[0,0,0]];
  const eye=new T.Vector3();
  function setAppearance(value){
    const a=normalizeAppearance(value);
    if(appearanceScan(a)!==scan)return false;
    if(last&&portrait){
      portrait.actor.setAppearance(portraitLook(a));
      portrait.refresh();
    }
    const refit=!last||['periodOutfit','skinTone','faceProfile',...bodyKeys].some(k=>last[k]!==a[k])||!portrait;
    last=a;
    if(!refit)return true;
    if(walker){portrait?.frame.removeFromParent();releaseParts(walker);}
    const skin=skinColor(scan,appearanceSkinTone(scan,a.skinTone,a.faceProfile));
    walker=resident(0,{...a,skinHex:skin.getHex()});
    const data=walker.userData;
    if(portrait){
      const head=walker.getObjectByName('head');
      head.visible=false;head.parent.add(portrait.frame);
      portrait.frame.position.fromArray(data.headAnchor);
      portrait.frame.scale.setScalar(data.female?.97:.99);
    }
    gait(walker,0,0);
    const scale=driverHeight(a)/(data.hip+data.headAnchor[1]+.125);
    walker.scale.setScalar(scale);root.userData.height=driverHeight(a);
    root.add(walker);root.userData.appearance=a;
    eye.set(0,(data.hip+data.headAnchor[1])*scale,-.11);
    for(const [i,f] of feet.entries())f[0]=(i===0?-1:1)*data.legOffset*scale;
    return true;
  }
  setAppearance(look);
  if(preview)root.rotation.y=Math.PI;
  return {root,period:true,setAppearance,standingFeet:feet,
    getEyePoint:out=>out.copy(eye),walk:(phase,v)=>gait(walker,phase,v),seated:()=>seatPeriodDriver(walker),
    dispose(){root.removeFromParent();portrait?.dispose();releaseParts(walker);}};
}
