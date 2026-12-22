import {MathUtils} from 'three';
import {headLandmarks} from './driver-head-landmarks.js';

const {smoothstep:step,lerp,clamp}=MathUtils;
const bell=t=>Math.exp(-t*t);

// A calf has two unequal heads, a shallow plane over the tibia and a
// much narrower tendon behind the ankle. Work along each actual shin,
// with a separate medial/lateral axis for the left and right leg.
export function shinRelief(side,x,y,z,weight,add){
  const {foot,knee,sign}=side;
  const t=(y-foot.y)/(knee.y-foot.y);
  if(t<=0 || t>=1.27)return;
  const outer=sign*(x-lerp(foot.x,knee.x,t));
  const depth=z-lerp(foot.z,knee.z,t);
  const fade=step(t,0,.14)*(1-step(t,1.04,1.27))*weight;
  const back=1-step(depth,-.029,.008);
  const center=bell((outer+.004)/.013);
  const tendon=back*bell((t-.22)/.205)*fade;
  const muscle=bell((t-.605)/.227)*fade;
  const ankle=bell((t-.14)/.15)*fade;
  const shin=bell((outer+.008)/.018)*step(depth,.011,.037);
  const patella=bell((t-.994)/.115)*step(depth,.018,.055)*bell(outer/.038)*fade;
  add('ankleWidth',sign*outer*.19*ankle,0,depth*.08*ankle);
  add('achilles',-sign*outer*.21*tendon,0,(.005-.013*center)*tendon);
  add('calfHeight',sign*outer*.19*muscle*(t-.60)/.14,0,-.017*muscle*back*(t-.60)/.16);
  add('kneeContour',-.11*sign*outer*bell((t-.98)/.14)*fade,0,.009*patella+.003*shin*muscle);
  add('calfDepth',0,0,-.017*muscle*back);
}

// Follow each femur rather than a vertical cylinder. The medial head of
// the quadriceps ends closer to the knee than the lateral head. Separate
// the two hamstring insertions without moving the joint or the inseam.
export function thighRelief({hip,knee,sign},x,y,z,weight,add){
  const t=(y-knee.y)/(hip.y-knee.y);
  if(t<=-.06||t>=.96)return;
  const out=sign*(x-lerp(knee.x,hip.x,t)),depth=z-lerp(knee.z,hip.z,t);
  const w=step(t,-.06,.13)*(1-step(t,.68,.96))*weight;
  const front=step(depth,.008,.047),back=1-step(depth,-.048,.004);
  const quad=bell((out-.016*t)/.041)*bell((t-.49)/.29);
  const inner=bell((out+.032)/.031)*bell((t-.191)/.141);
  const outer=bell((out-.052)/.035)*bell((t-.397)/.255);
  const tendon=bell((out+.027-.046*t)/.016)*bell((t-.34)/.24);
  const rear=(bell((out-.033)/.033)+.83*bell((out+.034)/.027))*bell((t-.523)/.304);
  add('thighTone',sign*w*(.009*outer-.0038*inner)*step(out,-.055,.019),0,
    w*(front*(.010*quad+.008*inner+.005*outer-.0042*tendon)-.008*back*rear));
}

// Correct the dressed carrier once, before borders and seams are cut.
// This operation never changes hip, knee, ankle or shoulder joint positions.
// Ratios use bind-space lengths, independent of footwear and player height.
export function refineCarrier(p,rig,arm,female){
  if(!female){
    // Round the outer deltoid and slope the cloth from the base of the
    // neck. The carrier's original shoulder was cut like a padded jersey.
    const ax=Math.abs(p.x),dy=p.y-rig.Neck.y;
    const shoulder=step(ax,.075,.248)*bell((dy+.016)/.081);
    p.y-=.028*shoulder+.019*bell((ax-.113)/.052)*step(dy,-.073,.023);
    p.x-=Math.sign(p.x)*.009*step(ax,.191,.243)*bell((dy+.016)/.067);
  }
  // Taper the forearm toward the scanned wrist without narrowing the
  // elbow joint or changing the length of either link.
  if(arm>.12){
    const side=p.x<0?'Right':'Left',elbow=rig[side+'LowerArm'],wrist=rig[side+'Hand'];
    const u=clamp((elbow.y-p.y)/(elbow.y-wrist.y),0,1);
    const fall=step(arm,.12,.75)*step(p.y,wrist.y-.01,wrist.y+.085);
    const amount=fall*((female?.16:.105)*bell((u-.45)/.35)+.056*bell((p.y-elbow.y-.1)/.13));
    p.x+=amount*(lerp(elbow.x,wrist.x,u)-p.x);
    p.z+=amount*(lerp(elbow.z,wrist.z,u)-p.z);
  }
  if(arm>.52)return;
  const sign=p.x<0?-1:1,s=sign<0?'Right':'Left',foot=rig[s+'Foot'],knee=rig[s+'LowerLeg'],hip=rig[s+'UpperLeg'];
  const u=(p.y-rig.Hips.y)/(rig.Neck.y-rig.Hips.y), mask=1-step(arm,.05,.52);
  const x=p.x-rig.Hips.x,z=p.z-rig.Hips.z;
  if(female){
    // The scan already contains a pelvis and chest. Leave room for the
    // shared feminine morph without adding the original projection twice.
    const pelvis=bell((u+.12)/.31),thigh=bell((u+.48)/.27);
    const underarm=1-step(Math.abs(x),.15,.205);
    const rib=bell((u-.64)/.19)*underarm;
    const waist=bell((u-.36)/.18);
    const edge=step(Math.abs(x),.047,.178);
    p.x-=x*mask*(.133*pelvis*edge+.064*thigh*edge+.085*rib-.024*waist);
    const back=1-step(z,-.055,.011),front=step(z,.035,.116);
    // Blend the lumbar hollow into the sacrum. The clothed scan has a
    // folded waistband here, which otherwise creates an abrupt shelf.
    p.z+=mask*(back*(.018*pelvis-.033*bell((u-.26)/.168))
      -front*(.049*rib+.009*pelvis+.011*thigh+.015*bell((u-.20)/.13))-.0045*waist);
  }
  const t=(p.y-foot.y)/(knee.y-foot.y);
  if(t<=0 || t>1.65)return;
  const calf=bell((t-.61)/.246),proximal=bell((t-1.34)/.255);
  const outer=sign*(p.x-lerp(foot.x,knee.x,Math.min(1,t)));
  const depth=p.z-lerp(foot.z,knee.z,Math.min(1,t)),back=1-step(depth,-.041,.012);
  const fade=step(t,0,.18)*(1-step(t,1.23,1.65))*mask;
  const ankle=bell((t-.19)/.21),tip=bell((outer+.003)/.012);
  const medial=bell((outer+.022)/.024)*bell((t-.64)/.195);
  const lateral=bell((outer-.026)/.027)*bell((t-.71)/.153);
  const joint=bell((t-1.046)/.212);
  p.x-=sign*fade*(outer*((female?.062:.038)*calf+.095*ankle*back+.06*proximal+.09*joint)+.0037*bell((t-.79)/.19));
  p.z+=fade*(back*(ankle*(.006-.011*tip)-.0067*medial-.0041*lateral+.003*calf)+
    .003*bell((outer+.006)/.017)*step(depth,.014,.043)*calf+
    .004*bell((t-1.01)/.095)*step(depth,.025,.06)*bell(outer/.037)
    -depth*.135*joint+.008*bell((t-.813)/.1)*step(depth,.005,.027));
}

// Apply the same cranial displacement to the head and the fitted hair.
// The facial mask fades out over the ears. The crown fades before the
// brow, keeping eyelids, eye aim and the helmet mounting point fixed.
export function skullRelief(scan,x,y,z,add){
  const [cx,,nose,eye,brow,,chin]=headLandmarks[scan];
  if(y<chin)return;
  const dx=x-cx, crown=step(y,brow+.004,brow+.091);
  const rear=1-step(z,nose-.157,nose-.059);
  const occiput=rear*bell((y-eye+.005)/.082)*step(y,chin,chin+.057);
  const temple=step(y,chin+.018,eye+.01)*(1-step(z,nose-.086,nose-.044));
  add('skullWidth',dx*.103*Math.max(temple,crown),0,0);
  add('occiput',0,0,-.018*occiput);
  add('crown',0,.014*crown,-.003*crown);
  const forelock=step(y,brow+.02,brow+.105)*step(z,nose-.143,nose-.063);
  const templeHair=step(Math.abs(dx),.043,.071)*step(y,eye+.006,brow+.042)*(1-step(z,nose-.076,nose-.026));
  add('crownSweep',.014*forelock,dx*.13*forelock,dx*.091*forelock);
  add('templeVolume',dx*.15*templeHair,.005*templeHair,-.006*templeHair);
  add('foreheadSlope',0,0,.010*step(z,nose-.105,nose-.064)*bell((y-brow-.042)/.035));
}

// The side plane runs from the temple to the ramus, behind the cheek.
// Shape it in depth around the ear, without pulling the back of the skull
// along with the cheek or applying a jaw correction across the collar.
export function profileRelief(scan,x,y,z,add){
  const [cx,cy,tip,eye,brow,,chin]=headLandmarks[scan];
  if(y<chin-.063 || y>brow+.09)return;
  const dx=x-cx,ax=Math.abs(dx),depth=tip-z,sign=Math.sign(dx);
  const face=step(y,chin-.024,chin+.015)*(1-step(y,brow+.014,brow+.075));
  const lower=bell((y-chin-.024)/.028);
  const corner=bell((ax-.051)/.025)*bell((depth-.069)/.047)*lower;
  const ears=step(ax,.057,.078)*bell((y-eye+.019)/.043)*bell((depth-.126)/.034);
  const nape=(1-step(ax,.052,.076))*bell((y-chin-.016)/.046)*step(depth,.09,.17)*step(y,chin-.004,chin+.02);
  // The lower rim of the nostrils is much further forward on the first
  // scan. Blend that ridge into the philtrum, leaving the lip crease.
  const muzzle=scan==='male-tee'?bell((y-cy+.021)/.013)*bell(dx/.023)*step(z,tip-.045,tip-.012):0;
  add('profileDepth',0,0,.018*face*(1-step(depth,.012,.129))+.014*muzzle);
  add('mandible',sign*.009*corner,-.008*corner,-.014*corner);
  add('earAngle',sign*.011*ears,0,.005*ears);
  add('napeWidth',dx*.16*nape,0,-.009*nape);
}

export function trunkRelief(anatomy,x,y,z,weight,add){
  if(weight<.005)return;
  const {pelvis,points,names}=anatomy,neck=points[names.indexOf('Neck')];
  const h=(y-pelvis.y)/(neck.y-pelvis.y);
  if(h<-.66||h>1.02)return;
  const v=z-lerp(pelvis.z,neck.z,clamp(h,0,1));
  const back=(1-step(v,-.061,.02))*weight;
  const hollow=bell((h-.28)/.185);
  const blade=bell((h-.718)/.178)*bell((Math.abs(x)-.073)/.058);
  // Lower rectus and obliques meet in a shallow V above the iliac
  // crest. Anchor all relief to pelvis depth, away from arms and ribs.
  const a=Math.abs(x-pelvis.x);
  const abdominal=step(v,.016,.082)*weight*step(h,-.02,.11)*(1-step(h,.39,.54));
  const midline=bell(a/.011)*bell((h-.283)/.19);
  const rectus=bell((a-.035)/.033)*bell((h-.251)/.16);
  const inguinal=bell((a-.025-.315*h)/.018)*bell((h-.165)/.128);
  const oblique=bell((a-.103)/.035)*bell((h-.296)/.109);
  add('abdomenTone',0,0,abdominal*(.0065*rectus-.0038*midline-.006*inguinal+.0045*oblique));
  // Continuous sweep from the iliac crest to the back of the thigh.
  const upper=bell((h-.005)/.156)*bell((a-.111)/.056);
  const seat=bell((h+.133)/.174)*bell((a-.074)/.062);
  const fold=bell((h+.318-.49*a)/.066)*bell((a-.069)/.056);
  add('gluteTone',Math.sign(x-pelvis.x)*.004*upper*back,0,
    back*(-.012*seat-.005*upper+.006*fold+.0028*bell(a/.019)*bell((h+.115)/.19)));
  add('lumbar',0,0,.020*hollow*back);
  add('scapula',x*.04*blade*back,0,-.015*blade*back);
  add('pelvicTilt',0,-.105*v*bell((h+.035)/.205)*weight,
    -.014*bell((h+.075)/.205)*back+.006*hollow*weight);
}
