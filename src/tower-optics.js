import {mirrorVolume} from './shanghai-daylight-grid.js';
import {atria,exteriorBays} from './shanghai-tower-frame.js';

// The sun is evaluated by Three's direct BRDF. Use a filtered cloud
// field for the other incident directions. A street PMREM by itself would
// make the 500 m crown reflect the same kerbs as the entrance glazing.
export const cloudProbe={value:null},mirrorDistance={value:null};
const glVec=xyz=>'vec3('+xyz.map(v=>v.toFixed(1)).join(',')+')';
const optics=`
uniform samplerCube shClouds;
float towerSeam(float uv,float width,float fw){
  float nearest=abs(fract(uv+.5)-.5);
  float blur=max(.001,fw*.5);
  return mix(1.-smoothstep(width-blur,width+blur,nearest),
    min(1.,2.*width),smoothstep(.18,.69,fw));
}
// World-space sphere tracing against buildings, including overhangs and
// through-holes. The closest fractional cone overlap softens a glancing
// hit instead of popping from sky to wall as the viewpoint moves.
uniform highp sampler3D shDistance3D;
const vec3 shGridBase=${glVec(mirrorVolume.lower)};
const vec3 shGridSize=${glVec(mirrorVolume.size)};
float towerDistance(vec3 uvw){
  return textureLod(shDistance3D,uvw,0.).r*${mirrorVolume.maximum.toFixed(1)};
}
vec3 towerMirror(vec3 origin,vec3 ray,vec3 base,float roughness){
  float floorLight=smoothstep(-.36,.083,ray.y);
  vec3 sky=min(textureLod(shClouds,ray,.7+roughness*5.3).rgb,vec3(2.24));
  vec3 openAir=mix(base,mix(vec3(.464,.581,.678),sky,.83),floorLight*.954);
  int resolution=textureSize(shDistance3D,0).x;
  if(resolution<32)return openAir;
  float pitch=shGridSize.x/float(resolution);
  float cone=.013+roughness*.052;
  float nearest=1.,depth=0.,t=1.65*pitch+2.5;
  vec3 hit=vec3(0.);
  for(int k=0;k<24;k++){
    vec3 p=origin+ray*t;
    vec3 uvw=(p-shGridBase)/shGridSize;
    if(any(lessThan(uvw,vec3(0.)))||any(greaterThan(uvw,vec3(1.))))break;
    float d=towerDistance(uvw);
    float radius=pitch*.57+t*cone;
    float partialHit=max(0.,d-pitch*.39)/radius;
    if(partialHit<nearest){
      nearest=partialHit;
      hit=p;depth=t;
      if(nearest<.04)break;
    }
    t+=max(d*.84,pitch*.61);
    if(t>785.||k>16&&resolution<230)break;
  }
  if(nearest>=1.)return openAir;
  // Estimate the wall orientation from the air side of the intersection.
  vec3 q=(hit-ray*pitch*1.13-shGridBase)/shGridSize;
  vec3 delta=pitch/shGridSize;
  float d0=towerDistance(q);
  vec3 gradient=vec3(towerDistance(q+vec3(delta.x,0.,0.)),
                     towerDistance(q+vec3(0.,delta.y,0.)),
                     towerDistance(q+vec3(0.,0.,delta.z)))-d0;
  vec3 faceN=normalize(gradient-ray*.36);
  vec3 location=hit-faceN*pitch;
  vec4 row=textureLod(shCityGrid,shPlan(location.xz),0.);
  float top=max(hit.y+3.,shSurfaceHeight(row.r));
  float vertical=clamp(hit.y/top,.0,1.);
  float curtain=smoothstep(.33,.86,row.a+smoothstep(24.,67.,hit.y)*.28);
  vec3 sun=normalize(vec3(shSunStep.x,1.,shSunStep.y));
  float facing=max(0.,dot(faceN,sun));
  vec3 wall=mix(vec3(.289,.272,.246),vec3(.084,.149,.201),curtain);
  float decks=smoothstep(.64,.997,cos(hit.y*1.47));
  float fins=smoothstep(.69,.998,cos(dot(hit.xz,vec2(1.95,1.49))));
  wall*=.72+.31*vertical+.89*facing+(.169*decks+.149*fins)*(1.-smoothstep(185.,430.,depth));
  wall+=vec3(.105,.136,.158)*smoothstep(.71,1.,vertical);
  wall=mix(wall,vec3(.472,.585,.677),.42*smoothstep(90.,945.,depth));
  float mask=(1.-smoothstep(.02,1.,nearest))*smoothstep(3.,13.,depth);
  return mix(openAir,wall,mask*(1.-smoothstep(505.,782.,depth)));
}
// A pair of parallel interfaces restores the original ray direction.
// Snell's law gives the displacement inside the laminated panel and the
// path length for absorption. The remaining cavity is air.
vec3 towerRefractedOffset(vec3 ray,vec3 N,float thickness,out vec3 pass){
  vec3 glassRay=refract(ray,N,1./1.52);
  float travelled=thickness/max(.15,-dot(glassRay,N));
  pass=exp(-vec3(4.8,2.22,1.27)*travelled);
  return glassRay*travelled;
}
float towerFresnel(float cosI){
  float transmitted=sqrt(max(.0001,1.-(1.-cosI*cosI)/(1.52*1.52)));
  float r1=(cosI-1.52*transmitted)/(cosI+1.52*transmitted);
  float r2=(1.52*cosI-transmitted)/(1.52*cosI+transmitted);
  return .5*(r1*r1+r2*r2);
}
`;

const cellProfile=atria.map(([bottom,top,r,rows],i)=>
  `${i?'else ':''}if(shWorld.y<${top.toFixed(2)}){
     paneHeight=(shWorld.y-${bottom.toFixed(2)})*${(rows/(top-bottom)).toFixed(8)};
     coreRadius=${r.toFixed(2)};
   }`).join('\n');

// The Shanghai Tower model has a separate inner cylinder and real
// structural rings. Sample the backing cylinder at the displaced ray
// position only where it is geometrically in front of the back of the
// outer winding. Alpha still reveals the real intervening depth.
const shell=`
  float paneHeight=shWorld.y/4.54,coreRadius=18.2;
  ${cellProfile}
  vec2 cell=vec2(vMapUv.x*${(exteriorBays/36).toFixed(6)},paneHeight);
  vec2 fw=fwidth(cell);
  float glassEdge=towerSeam(cell.x,.016,fw.x);
  float horizontal=towerSeam(cell.y,.0095,fw.y);
  float resolved=1.-smoothstep(.16,.85,max(fw.x,fw.y));
  float front=max(glassEdge,horizontal);
  float row=1.-fract(paneHeight);
  float fretWidth=mix(.132,.25,step(.5,fract(floor(paneHeight)*.238)));
  float band=1.-smoothstep(fretWidth-.027,fretWidth+.027+min(.19,fw.y),row);
  // Ceramic dots merge into a low-contrast band beyond the near field.
  float dots=.18+.26*step(.73,cos(cell.x*301.593)*cos(cell.y*728.85));
  float frit=band*mix(.22,dots,1.-smoothstep(.0012,.004,fw.x))*resolved;
  vec3 panelNormal=normalize((vec4(nonPerturbedNormal,0.)*viewMatrix).xyz);
  vec3 normalFlat=normalize(mix(panelNormal,shN,.175));
  if(dot(normalFlat,shEye)>.0)normalFlat=shN;
  vec3 vPass;
  vec3 disp=towerRefractedOffset(shEye,normalFlat,.02552,vPass);
  vec2 site=shWorld.xz-vec2(500.99,-1062.33)+disp.xz;
  float b=dot(shEye.xz,site),a=dot(shEye.xz,shEye.xz);
  float discr=b*b-a*(dot(site,site)-coreRadius*coreRadius);
  float through=max(0.,(-b-sqrt(max(.0,discr)))/max(.0001,a));
  vec2 core=site+through*shEye.xz;
  float y=shWorld.y+disp.y+through*shEye.y;
  vec2 behind=vec2(atan(-core.y,core.x)*.159154943,1.-y/632.);
  vec2 shadowUv=behind*vec2(152.,132.);
  float mullions=towerSeam(shadowUv.x,.043,fw.x)+towerSeam(shadowUv.y,.059,fw.y);
  vec3 interior=mix(vec3(.044,.071,.088),vec3(.172,.215,.232),saturate(mullions));
  float sitsBehind=smoothstep(1.,17.,discr)*step(0.,-b)*step(y,588.)*step(.1,y);
  float incidence=saturate(-dot(normalFlat,shEye));
  float lamination=towerFresnel(incidence);
  vec3 skyRay=reflect(shEye,normalFlat);
  vec3 mirror=towerMirror(shWorld+normalFlat*5.8,skyRay,vec3(.17,.204,.21),.17);
  float reflection=mix(.264,.844,lamination);
  vec3 surface=outgoingLight-reflectedLight.indirectSpecular*.77;
  surface+=mirror*reflection*vec3(.82,.975,1.04);
  surface+=vPass*interior*.59*sitsBehind*resolved*(1.-reflection);
  surface=mix(surface,vec3(.376,.416,.423)*(.48+.52*shSun),frit);
  vec3 edgeTint=mix(vec3(.053,.077,.089),vec3(.325,.379,.402),horizontal);
  surface=mix(surface,edgeTint*(.66+.34*shSun),front*.86);
  diffuseColor.a=mix(diffuseColor.a,saturate(.493+.54*lamination+.33*frit+
     .48*front+.083*(1.-sitsBehind)),shLight);
  outgoingLight=mix(outgoingLight,max(surface,vec3(.002)),shLight);
`;

function insulated(jin){
  return `
  vec2 cell=vMapUv*4.;
  vec2 fw=fwidth(cell);
  float localDetail=1.-smoothstep(.12,.70,max(fw.x,fw.y));
  float sill=towerSeam(cell.y,.025,fw.y);
  float gasket=towerSeam(cell.x,.019,fw.x);
  float transom=max(sill,gasket);
  vec3 vPass;
  vec3 inside=towerRefractedOffset(shEye,shN,.024,vPass);
  float incidence=saturate(-dot(shEye,shN));
  float fresnel=towerFresnel(incidence);
  vec3 texRay=inside+shEye*(.48/max(incidence,.22));
  vec3 tangent=normalize(vec3(shN.z+.0001,0.,-shN.x));
  vec2 rear=fract(cell)+vec2(dot(texRay,tangent)*.64,-texRay.y*.245);
  float shade=fract(sin(dot(floor(cell*vec2(.34,1.)),vec2(23.1,17.9)))*952.11);
  float blind=step(.66,shade)*smoothstep(.51-shade*.36,.54-shade*.36,rear.y);
  float reveal=smoothstep(-.12,.14,min(rear.x,1.-rear.x))*
      smoothstep(-.23,.24,min(rear.y,1.-rear.y));
  float glassMask=clamp(texelRoughness.r+.08,.0,1.)*(1.-transom*.86);
  vec3 transmitted=vec3(.052,.07,.082)*(.41+.59*reveal);
  transmitted+=blind*vec3(.111,.099,.082)*reveal;
  vec3 mirrorN=normalize(mix((vec4(nonPerturbedNormal,0.)*viewMatrix).xyz,shN,.23));
  vec3 mirror=towerMirror(shWorld+mirrorN*5.8,reflect(shEye,mirrorN),
    vec3(.141,.189,.231),${jin?'.22':'.15'});
  vec3 tint=${jin?'vec3(.83,.919,.944)':'vec3(.669,.919,1.15)'};
  float angle=mix(${jin?'.151':'.235'},.785,fresnel);
  vec3 colour=outgoingLight-.71*reflectedLight.indirectSpecular;
  colour+=mirror*tint*angle+transmitted*vPass*localDetail*.51;
  vec3 finish=mix(outgoingLight,colour,glassMask);
  finish=mix(finish,vec3(.076,.099,.108),transom*.61);
  ${jin?`
  // Raised champagne-coloured fins keep narrow lit returns facing the
  // sun and a dark flank on the other side of the same vertical rib.
  vec3 rail=vec3(.465,.422,.334)*(.438+.648*shSun);
  float rib=towerSeam(cell.x*.5,.031,fw.x*.5);
  float flange=towerSeam(cell.x*.5-.019,.009,fw.x*.5);
  finish=mix(finish,rail*(.51+flange*1.63),rib*.84);
  finish=mix(finish,vec3(.204,.21,.209)*(.55+.52*shSun),sill*.58);
  `:`
  finish+=vec3(.045,.054,.067)*sill*shSun;
  `}
  outgoingLight=mix(outgoingLight,max(vec3(.002),finish),shLight);
  `;
}

export function towerFinish(m){
  const g=m?.userData?.lujiazui;
  if(!g||!m.map)return '';
  if(g.landmark==='shanghai-tower'&&g.role==='outer-glass')return 'outer';
  if(g.role!=='curtain-glass'||!m.roughnessMap)return '';
  return g.landmark==='jin-mao'?'jin':g.landmark==='world-financial-center'?'swfc':'';
}
export function towerOptics(shader,finish){
  if(!finish)return;
  shader.uniforms.shClouds=cloudProbe;
  shader.uniforms.shDistance3D=mirrorDistance;
  shader.fragmentShader=optics+shader.fragmentShader.replace('#include <opaque_fragment>',`
    #ifdef USE_MAP
    if(shCityPower>.001){
      vec3 shEye=normalize(shToWorld);
      ${finish==='outer'?shell:insulated(finish==='jin')}
    }
    #endif
    #include <opaque_fragment>`);
}
