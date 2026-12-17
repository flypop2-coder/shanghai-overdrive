import {maleStudio} from './driver-male-studio.js';

// Each scan remains in its own metre-space bind pose. The anchors were measured
// by orthographically rendering its textured head against its original geometry.
export const headLandmarks = {
  'male-tee': [0.001, 1.602, 0.138, 1.6337, 1.6525, 1.5673, 1.5257, 0.03],
  'male-vest': [-0.017, 1.626, 0.138, 1.6554, 1.6745, 1.5914, 1.5511, 0.0285],
  'tied-knit': [0, 1.571, 0.066, 1.602, 1.6219, 1.5356, 1.4977, 0.0289],
  'cropped-trousers': [0, 1.585, 0.125, 1.6145, 1.6388, 1.549, 1.5085, 0.0315],
};

// Median diffuse albedos measured on the UV-mapped cheeks of the four shipped
// bodies and on the registered portraits. Arrays follow the two source scans.
const scanCheeks={
  'male-tee':0xb27463, 'male-vest':0xc17f5e, 'tied-knit':0xc47b5c, 'cropped-trousers':0xb4705a,
};
const portraitCheeks={
  studioLong:[0xd8ac9d,0xd8ac9d],studioSport:[0xc89a84,0xc89a84],
  wonyoung:[0xd1b4ae,0xd1b4ae], irene:[0xc09284,0xbf9183], sehun:[0xcdb0a9,0xceb2aa],
  yifei:[0xd5ab9d,0xd5ab9e], karina:[0xb69088,0xb48e87],
};
export function portraitSkinReferences(scan,profile) {
  const variant=scan==='tied-knit' || scan==='male-vest' ? 1 : 0;
  return { scan:scanCheeks[scan], photo:maleStudio[profile]?.cheek??portraitCheeks[profile][variant] };
}

// Highlights on cheeks and noses can be nearly white. Restrict pigment by
// anatomy as well as chroma so white eyes and worn lip colour stay independent
// from skin. Both the photographic fit and the skin editor use this same mask.
export function withFacePigment(glsl,scan) {
  if (glsl.includes('float driverFacePigment(')) return glsl;
  const [cx,,,eyes,,lips,,eyeSpacing]=headLandmarks[scan];
  return `float driverFacePigment(vec2 bindXY,vec3 albedo) {
    vec2 face=vec2(bindXY.x-(${cx.toFixed(5)}),bindXY.y);
    float eyeDist=length(vec2((abs(face.x)-${eyeSpacing.toFixed(5)})/.0150,(face.y-${eyes.toFixed(5)})/.0042));
    float lipDist=length(vec2(face.x/.0260,(face.y-${lips.toFixed(5)})/.0092));
    float eye=1.-smoothstep(.71,1.21,eyeDist);
    float mouth=1.-smoothstep(.63,1.33,lipDist);
    float sumRGB=dot(albedo,vec3(1.))+.001;
    float light=dot(albedo,vec3(.2126,.7152,.0722));
    float sclera=1.-smoothstep(.10,.39,(albedo.r-min(albedo.g,albedo.b))/max(.03,albedo.r));
    float lipstick=smoothstep(.18,.48,(albedo.r-albedo.g)/sumRGB)*smoothstep(-.082,.020,(albedo.b-albedo.g)/sumRGB);
    return smoothstep(.010,.046,light)*(1.-.85*eye*(.29+.71*sclera))*(1.-.68*mouth*lipstick);
  }\n`+glsl;
}
