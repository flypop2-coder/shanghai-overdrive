// Values run from -1 to +1. Positive values follow the names shown by the editor.
export const SHAPE_GROUPS = [
  ['face','脸型',[
    ['faceWidth','脸部宽度'],['faceLength','脸部长度'],['foreheadWidth','额头宽度'],
    ['cheekWidth','颧弓宽度'],['cheekDepth','面颊饱满度'],['jaw','下颌宽度'],
    ['chinWidth','下巴宽度'],['chinLength','下巴长度'],['chinDepth','下巴前突'],
    ['temples','太阳穴饱满度'],['cheekRise','颧骨高度'],['jawAngle','下颌角高低'],
    ['chinSide','下巴左右偏移'],
  ]],
  ['face','眼眉',[
    ['eyeSpacing','眼距'],['eyeWidth','眼裂宽度'],['eyeOpen','眼睛开合'],
    ['eyeTilt','外眼角上扬'],['eyeHeight','眼位高低'],['eyeDepth','眼窝深度'],
    ['browHeight','眉毛高度'],['browArch','眉峰高度'],
    ['browInner','眉头高低'],['eyeCorner','内眼角高低'],['eyeBalance','双眼高低差'],
  ]],
  ['face','鼻部',[
    ['nose','鼻尖前突'],['bridgeHeight','鼻梁高度'],['bridgeWidth','鼻梁宽度'],
    ['noseLength','鼻部长度'],['alarWidth','鼻翼宽度'],['noseTip','鼻尖上翘'],
    ['nasion','山根深浅'],['tipWidth','鼻尖宽度'],
  ]],
  ['face','唇部',[
    ['mouthWidth','唇宽'],['mouthHeight','嘴唇位置'],['upperLip','上唇厚度'],
    ['lowerLip','下唇厚度'],['mouthCorner','唇角上扬'],['lipDepth','嘴唇前突'],
    ['lipBow','唇峰深浅'],['smileBalance','嘴角高低差'],
  ]],
  ['face','头型',[
    ['skullWidth','头骨宽度'],['crown','颅顶高度'],['occiput','后脑弧度'],['foreheadSlope','额头弧度'],
    ['profileDepth','侧脸纵深'],['mandible','下颌转折'],['earAngle','耳廓外展'],['napeWidth','后颈宽度'],
    ['crownSweep','额发偏向'],['templeVolume','鬓角厚度'],
  ]],
  ['body','躯干',[
    ['stature','身高 (cm)'],['shoulders','肩宽'],['shoulderSlope','端肩程度'],['neckWidth','颈围'],
    ['chestWidth','胸廓宽度'],['chestDepth','胸廓厚度'],['waist','腰围'],
    ['hips','胯宽'],['hipDepth','臀部厚度'],['gluteTone','臀部线条'],['build','体格'],
    ['abdomen','腹部厚度'],['abdomenTone','小腹线条'],['backWidth','背部宽度'],
  ]],
  ['body','腿型',[
    ['legLength','腿长比例'],['kneeHeight','膝盖高度'],['legShape','膝位 · 内收至外展'],['legGap','两腿间距'],
    ['thigh','大腿围'],['thighTone','大腿肌线'],['calf','小腿围'],['kneeContour','膝部轮廓'],['calfHeight','小腿肌峰高低'],
    ['calfDepth','腿肚厚度'],['ankleWidth','脚踝宽度'],['achilles','跟腱轮廓'],
  ]],
  ['body','侧背',[
    ['lumbar','腰背弧度'],['scapula','肩胛轮廓'],['pelvicTilt','骨盆倾角'],
  ]],
  ['body','手臂',[
    ['armLength','手臂长度'],['upperArm','上臂围'],['forearm','前臂围'],
  ]],
];
export const LEGACY_SHAPE_KEYS = ['faceWidth','jaw','nose','shoulders','waist','build'];
export const EXTRA_SHAPE_KEYS = SHAPE_GROUPS.flatMap(([, ,group])=>group.map(([key])=>key))
  .filter(key=>!LEGACY_SHAPE_KEYS.includes(key));
// A starting point on top of the registered portrait, deliberately kept away from
// slider extremes so the reference face remains editable in either direction.
export const WONYOUNG_SHAPE = Object.freeze({
  faceWidth:-.125,faceLength:.115,foreheadWidth:.09,cheekWidth:-.065,cheekDepth:.065,
  cheekRise:.14,temples:.06,jaw:-.19,jawAngle:.18,chinWidth:-.13,chinLength:.13,chinDepth:.11,
  eyeSpacing:-.055,eyeWidth:.21,eyeOpen:.32,eyeTilt:.16,eyeDepth:.065,browHeight:.04,browArch:.07,
  nose:-.045,noseLength:.065,bridgeHeight:.12,bridgeWidth:-.145,alarWidth:-.145,noseTip:.045,
  mouthWidth:.045,mouthHeight:.14,upperLip:-.035,lowerLip:-.045,mouthCorner:.31,lipDepth:-.32,
  crown:.25,occiput:.15,foreheadSlope:.095,skullWidth:-.065,mandible:.06,templeVolume:-.06,
});
