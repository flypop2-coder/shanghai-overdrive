import { SHAPE_GROUPS, WONYOUNG_SHAPE } from './driver-sculpt-controls.js';
import { referenceDrivers } from './driver-profiles.js';
import { maleDesigns } from './driver-male-studio.js';

export const APPEARANCE_OPTIONS = {
  gender: [['male','男'],['female','女']],
  periodOutfit: [['formal','正装'],['day','日常'],['evening','晚装']],
  outfit: [['sport','运动装'],['street','街头装'],['racing','赛车服'],['mini','超短裙'],['jk','JK 百褶制服'],['chrome','克罗心风格'],['tee','T 恤'],['puffer','绗缝棉袄'],['jacket','夹克外套'],['denim','牛仔裤'],['leather','紧身皮衣'],['yoga','瑜伽裤'],['crop','露腰半袖'],['stockings','半腿丝袜'],['tights','全腿黑丝'],['leatherPants','黑皮裤'],['blackLeather','黑皮衣'],['redLeather','红皮衣']],
  skirtTop: [['default','原上衣'],['blackLeather','黑皮衣'],['redLeather','红皮衣']],
  hosiery: [['default','原搭配'],['black','全腿黑丝']],
  shoes: [['original','原搭配'],['runner','黑色运动鞋'],['whiteRunner','白色跑步鞋'],['roseRunner','雾粉跑鞋'],['gyakusou','Gyakusou 竞速跑鞋'],['euphoria','Euphoria 厚底潮鞋'],['whisper','XT-Whisper 越野鞋'],['pearlSkate','Old Skool 珍珠板鞋'],['jordan41','AJ 41 篮球鞋'],['ballet','Speedcat 芭蕾鞋'],['raceBoot','高帮赛车鞋'],['loafer','皮革乐福鞋'],['highHeel','漆皮高跟短靴']],
  skinTone: [['original','原肤色'],['porcelain','冷白'],['ivory','暖白'],['honey','小麦'],['bronze','古铜'],['deep','深棕']],
  helmet: [['none','不戴'],['white','珍珠白'],['black','曜石黑'],['red','竞速红'],['carbon','碳纤维赛车盔'],['moto','摩托全盔'],['endurance','耐力赛涂装']],
  visor: [['smoke','烟色镜片'],['clear','透明镜片'],['raised','掀起镜片'],['gold','金色镀膜'],['cracked','通风微开']],
  faceProfile: Object.entries(referenceDrivers).map(([id,driver])=>[id,driver.name]),
  hair: [['scan','低发髻'],['long','中分长发'],['straight','黑长直'],['bangs','空气刘海'],['bob','齐颌短发']],
};
const shapeEntries = SHAPE_GROUPS.flatMap(([, , controls]) => controls);
const portraitGender={studioLong:'female',studioSport:'female'};
for(const [id,driver] of Object.entries(referenceDrivers))portraitGender[id]=driver.gender;
export const studioProfiles={long:'studioLong',athletic:'studioSport'};
for(const [id] of maleDesigns){
  studioProfiles[id]=id;
  portraitGender[id]='male';
}
export const SHAPE_KEYS = shapeEntries.map(([key]) => key);
// Each scan is measured wearing its native shoes. The foot anchor on the
// cropped-trousers scan already includes a raised heel.
export const driverHeight=look=>1.8+.12*(look.stature||0);
export const shoeElevation=(scan,style)=>style==='original'?0:
  (style==='highHeel'?.066:0)-(scan==='cropped-trousers'?.018:0);
export const DEFAULT_APPEARANCE = Object.freeze({
  gender:'male', outfit:'sport', skirtTop:'default', hosiery:'default', periodOutfit:'formal', shoes:'original', skinTone:'original', helmet:'none', visor:'smoke', faceProfile:'scan', hair:'scan',
  ...Object.fromEntries(SHAPE_KEYS.map(key => [key,0])),
});

export function normalizeAppearance(input) {
  const value = { ...DEFAULT_APPEARANCE };
  if (!input || typeof input !== 'object') return value;
  for (const [key, options] of Object.entries(APPEARANCE_OPTIONS)) {
    if (options.some(([id]) => id === input[key])) value[key] = input[key];
  }
  // The studio buttons have their own atlas, separate from the legacy cards.
  if(Object.values(studioProfiles).includes(input.faceProfile))value.faceProfile=input.faceProfile;
  if (value.faceProfile !== 'scan' && portraitGender[value.faceProfile] !== value.gender) value.faceProfile='scan';
  if (value.gender === 'male') value.hair='scan';
  for (const key of SHAPE_KEYS) {
    const n = Number(input[key]);
    if (Number.isFinite(n)) value[key] = Math.max(key==='stature'?-1.75:-1, Math.min(1, n));
  }
  return value;
}

export function applyFacePreset(current, id) {
  const preset=id==='wonyoung'?WONYOUNG_SHAPE:referenceDrivers[id]?.face;
  const value = { ...current, faceProfile:id };
  for (const [area,,controls] of SHAPE_GROUPS) {
    if (area === 'face') for (const [key] of controls) value[key] = preset?.[key] ?? 0;
  }
  if (portraitGender[id]) {
    value.gender=portraitGender[id];
    if (value.gender==='female') value.hair='long';
  }
  return normalizeAppearance(value);
}

// Original adult driver designs. The two panels can either set a full
// character or just fit a build to the player's current face and wardrobe.
// Store the editable parameters themselves, so a reload never reapplies a
// preset over a custom slider or changes proportions on a wardrobe switch.
const silhouettes={
  neutral:{},
  long:{legLength:.61,legShape:.08,legGap:-.14,thigh:-.23,calf:-.17,calfHeight:.22,
    ankleWidth:-.15,achilles:.43,kneeContour:.34,calfDepth:-.12,hips:-.07,hipDepth:.07,
    shoulders:-.15,shoulderSlope:-.11,neckWidth:-.21,armLength:.28,upperArm:-.17,forearm:-.14,
    waist:-.15,chestWidth:-.07,chestDepth:-.04,lumbar:.17,pelvicTilt:.09,scapula:.07},
  athletic:{legLength:.26,legShape:.16,legGap:-.07,thigh:.03,calf:.02,calfHeight:.39,
    ankleWidth:-.06,achilles:.64,calfDepth:.16,kneeContour:.27,hips:.015,hipDepth:.13,
    waist:-.10,shoulders:.15,shoulderSlope:.25,chestWidth:.075,chestDepth:.035,neckWidth:-.08,
    backWidth:.14,lumbar:.24,pelvicTilt:.16,scapula:.21,upperArm:.035,armLength:.075},
};
const faces={
  long:{faceWidth:-.24,faceLength:.26,cheekDepth:.27,cheekWidth:-.13,cheekRise:.08,
    foreheadWidth:.16,temples:.22,chinLength:-.05,chinWidth:-.17,chinDepth:.12,jaw:-.25,
    jawAngle:.11,eyeOpen:.21,eyeTilt:-.1,eyeSpacing:.08,eyeWidth:.13,browArch:.14,
    noseLength:-.12,noseTip:.16,alarWidth:-.15,mouthWidth:.13,mouthCorner:.29,upperLip:.13,
    skullWidth:-.10,crown:.35,occiput:.45,foreheadSlope:.24},
  athletic:{faceWidth:-.08,faceLength:-.12,cheekRise:.32,cheekWidth:.14,cheekDepth:-.16,
    jaw:-.21,chinWidth:-.31,chinDepth:.23,chinLength:.25,jawAngle:.39,temples:.07,
    eyeTilt:.19,eyeOpen:.035,eyeDepth:.14,eyeSpacing:-.1,eyeWidth:.12,browHeight:-.09,
    browArch:.3,bridgeHeight:.23,bridgeWidth:-.22,nose:.18,nasion:.16,alarWidth:-.28,
    mouthCorner:.035,lowerLip:.07,lipBow:.22,crown:.13,skullWidth:.12,occiput:.31,foreheadSlope:-.2},
};
for(const [id,design] of maleDesigns){
  faces[id]=design.face;
  silhouettes[id]=design.shape;
}
const bodyFields=SHAPE_GROUPS.filter(([area])=>area==='body').flatMap(([, ,items])=>items.map(([k])=>k));
export function selectedBuild(value){
  return Object.keys(silhouettes).find(id=>bodyFields.every(k=>value[k]===(silhouettes[id][k]??0)));
}
export function fitBuild(current,id,whole=false){
  if(!Object.hasOwn(silhouettes,id))return current;
  const next={...current};
  for(const key of bodyFields)next[key]=silhouettes[id][key]??0;
  if(whole && faces[id]){
    return normalizeAppearance({...applyFacePreset(next,studioProfiles[id]),...faces[id]});
  }
  return normalizeAppearance(next);
}

// Apply the build only on an explicit character selection. Saved appearances
// already contain all the editable weights, including intentional zeroes.
export function applyDriverPreset(current,id,keepBuild=false){
  if(!Object.hasOwn(referenceDrivers,id))return current;
  const face=applyFacePreset(current,id);
  if(face.gender==='female')face.hair=keepBuild&&current.gender==='female'
    ? current.hair??face.hair : referenceDrivers[id].hair??face.hair;
  return keepBuild?face:applyReferenceBuild(face);
}

export function applyReferenceBuild(current){
  const driver=referenceDrivers[current.faceProfile];
  if(!driver||current.gender!==driver.gender)return current;
  const next={...current};
  for(const key of bodyFields)next[key]=driver.body[key]??0;
  next.stature=(driver.height-180)/12;
  return normalizeAppearance(next);
}

// Only migrate complete, untouched builds saved before local muscle
// controls existed. Never reapply a profile during a live edit or undo.
const earlierLengths={
  scan:[0,0,0],sehun:[.48,.14,.24],wonyoung:[.32,-.40,.16],
  irene:[-.18,-.28,-.09],yifei:[.045,-.32,.09],karina:[.18,-.24,.19],
};
export function restoreDriverAppearance(saved){
  const look=normalizeAppearance(saved);
  const old=earlierLengths[look.faceProfile];
  if(!old||!saved||saved.faceProfile!==look.faceProfile||look.gender!==referenceDrivers[look.faceProfile].gender)return look;
  const added=['thighTone','gluteTone','abdomenTone'];
  if(added.some(k=>Object.hasOwn(saved,k)))return look;
  const [legLength,kneeHeight,armLength]=old;
  const next=applyReferenceBuild(look);
  const expected={...next,legLength,kneeHeight,armLength};
  if(look.faceProfile==='scan')expected.calfHeight=0;
  return bodyFields.every(k=>added.includes(k)||saved[k]===expected[k])?next:look;
}

export function appearanceScan(appearance) {
  return appearance.gender==='female'?'cropped-trousers':'male-tee';
}
