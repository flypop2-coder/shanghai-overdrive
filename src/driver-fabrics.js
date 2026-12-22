// Shared hosiery response. The skin contribution falls off as the optical
// path through the knit increases. Keep depth writes on for both legs.
export const blackHoseGLSL=`
  vec3 blackHose(vec3 skin, float grazing, float y) {
    float fibre=cos(y*1220.)*clamp(1.-fwidth(y)*250.,0.,1.);
    float transmission=.103*(1.-.84*pow(grazing,1.25));
    return mix(vec3(.005,.0046,.0062),skin,transmission)*(1.+.035*fibre);
  }
`;

export function hosieryMaterial(material){
  material.roughness=.55;
  material.sheen=.17;
  material.sheenColor.set(0x99969d);
  material.sheenRoughness=.38;
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 _fitRest; varying float knitY;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nknitY=_fitRest.y;');
    shader.fragmentShader='varying float knitY;\n'+blackHoseGLSL+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float grazing=1.-abs(dot(normalize(vViewPosition),normalize(vNormal)));
        diffuseColor.rgb=blackHose(diffuseColor.rgb,grazing,knitY);`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor-=.082*grazing;');
  };
  material.customProgramCacheKey=()=> 'driver-black-hosiery';
  return material;
}

// New cuts share the same metric pattern coordinates as the studio garments.
const twill=`
  float ax=abs(fitP.x);
  float pocketArc=length(vec2(ax-.172,belowWaist-.002))-.101;
  float pocket=front*seam(pocketArc)*smoothstep(.015,.04,belowWaist);
  float fly=seam(ax-.012)*front*(1.-smoothstep(.139,.16,belowWaist));
  float binding=1.-smoothstep(.009,.014,edge);
  float wash=(1.-smoothstep(.014,.085,abs(ax-.097)))*front*smoothstep(.21,.5,fitP.y)*(1.-smoothstep(.71,.92,fitP.y));
  dye*=1.-.12*top*binding+low*(.29*wash-.34*pocket-.22*fly-.21*seam(belowWaist-.035));
  dye+=vec3(.08,.047,.022)*low*front*seam(pocketArc+.005)*stitchDash();
  rough=.85;`;
const jacket=`
  float zip=front*(1.-smoothstep(.001,.005,ax))*(1.-arm);
  float hem=1.-smoothstep(.031,.043,edge);
  float entry=seam(ax-.155+.44*(u-.075)) * smoothstep(.11,.16,u)*(1.-smoothstep(.31,.34,u))*front;
  dye*=1.-top*(.28*hem+.48*entry+.15*seam(fitP.y-1.31-.21*ax));
  dye=mix(dye,vec3(.23,.24,.21),zip*top);
  metalSurface=.7*zip*top;rough=mix(.84,.53,top);`;
export const sportswear={
  sport:`
    float side=smoothstep(.097,.116,abs(fitP.x)-.041*arm);
    float insert=abs(abs(fitP.x)-.104+.041*arm);
    float tape=seam(insert)+seam(insert-.006);
    dye=mix(dye,vec3(.063,.083,.11),side*top);
    dye=mix(dye,vec3(.56,.66,.28),top*clamp(tape,0.,1.));
    dye*=1.-.24*(1.-smoothstep(.009,.013,edge))-.26*low*seam(belowWaist-.041);
    rough=.83;`,
  racing:`
    float stripe=abs(fitP.x)+.16*(fitP.y-1.27);
    float insert=smoothstep(.085,.092,stripe);
    float tape=1.-smoothstep(.003,.005,abs(stripe-.091));
    float cuff=arm*(1.-smoothstep(.05,.09,edge));
    float zip=seam(fitP.x)*front;
    dye=mix(dye,suitLower,top*max(cuff,insert));
    dye=mix(dye,vec3(.72,.72,.70),tape*top);
    dye*=1.-.50*zip-.29*seam(u*.48-.074);
    rough=.67;`,
  tee:twill,
  denim:twill,
  chrome:twill+`
    vec2 motif=front>.5?(fitP.xy-vec2(-.081,1.32))/vec2(.032,.051):(fitP.xy-vec2(0.,1.245))/vec2(.078,.118);
    float blade=.12+.30*pow(min(abs(motif.y),1.),2.7);
    float shape=min(max(abs(motif.x)-blade,abs(motif.y)-1.),max(abs(motif.y+.07)-(.075+.17*pow(min(abs(motif.x),1.),2.)),abs(motif.x)-.95));
    float aa=max(.028,fwidth(shape));
    float printMask=1.-smoothstep(-aa,aa,shape);
    dye=mix(dye,vec3(.46,.47,.49),printMask);
    metalSurface=.61*printMask; rough-=.43*printMask;`,
  jacket:twill+jacket,
  puffer:twill+jacket+`
    float band=abs(fract((fitP.y+.12*ax-.065*fitP.z)*9.4)-.5);
    dye*=1.-top*(.36*(1.-smoothstep(.01,.15,band))+.19*smoothstep(1.326,1.332,fitP.y+.09*ax));
    rough=mix(.84,.63,top);`,
  tights:`
    float grazing=1.-abs(dot(normalize(vViewPosition),normalize(vNormal)));
    dye=mix(dye,blackHose(suitSkin,grazing,fitP.y),hose);
    dye*=1.-.28*low*seam(belowWaist-.035)-.12*top*(1.-smoothstep(.007,.012,edge));
    rough=mix(.84,.55-.082*grazing,hose);`,
};

// Only the metal trims conduct. The base leather is a dielectric with a
// broader, softer highlight on the relaxed jacket than on the trousers.
export function motoFinish(style,zipper){
  const pantsOnly=style==='leatherPants', relaxed=style==='redLeather';
  return (pantsOnly?'':zipper)+`
    float outseam=abs(abs(fitP.x)-(.15+.034*smoothstep(.42,.83,fitP.y)));
    float yoke=seam(belowWaist-.105+.23*abs(fitP.x))*(1.-front);
    float stitch=seam(outseam-.005)*stitchDash();
    float knee=exp(-pow(abs(fitP.y-.50)*14.,2.));
    dye*=1.-low*(.33*yoke+.27*seam(outseam)-.10*stitch+.07*knee*sin(fitP.y*149.+13.*fitP.x));
    rough=mix(${pantsOnly?'.86':relaxed?'.442':'.378'},.347,low)+grain*.028;
    rough=mix(rough,.23,metalSurface);
    ${relaxed?`
      float sleeveTrim=arm*(1.-smoothstep(.026,.033,edge));
      float beltTrim=(1.-arm)*(1.-smoothstep(.053,.069,u));
      float trim=max(sleeveTrim,beltTrim);
      float stripe=arm*(1.-smoothstep(.007,.011,abs(sleeve-.127)));
      dye=mix(dye,vec3(.010,.009,.011),top*trim);
      dye=mix(dye,vec3(.73,.64,.55),stripe*top);
      rough+=.12*trim;`:''}`;
}

// The skin, textile, coatings and metal trims share a draw call. Mask the
// individual physical lobes after Three constructs its light parameters.
export function fabricResponse(style){
  const stretch=style==='yoga'||style==='racing', twill=style==='denim'||style==='tee'||style==='street';
  return `
    float textileArea=(top+low-leatherArea)*(1.-metalSurface);
    float fibreLight=textileArea*${stretch?'.21':twill?'.25':'.32'}+hose*.17;
    #ifdef USE_SHEEN
      material.sheenColor=(.20+.80*sqrt(max(dye,vec3(0.))))*fibreLight*(.97+.035*wale);
      material.sheenRoughness=mix(${stretch?'.48':twill?'.75':'.67'},.38,hose);
    #endif
    #ifdef USE_CLEARCOAT
      material.clearcoat*=leatherArea*(1.-metalSurface)*mix(${style==='redLeather'?'.57':'.81'},1.,low);
      material.clearcoatRoughness=clamp(rough*.73+geometryRoughness,.21,.55);
      clearcoatNormal=normalize(mix(nonPerturbedNormal,normal,.46));
    #endif
  `;
}

// Bunching at bent elbows, waistbands and knees has a much longer
// wavelength than leather grain or the knit. Filter both at screen scale.
export const foldRelief=`
  float elbowFold=arm*exp(-pow(abs(sleeve-.285)*13.,2.));
  float waistFold=exp(-pow(abs(u-.17)*8.,2.))*(1.-arm);
  float kneeFold=exp(-pow(abs(fitP.y-.499)*16.,2.))*(1.-front*.74);
  float foldZone=top*(elbowFold+.63*waistFold)+low*kneeFold;
  float creasePhase=fitP.y*158.+fitP.z*40.+sin(fitP.x*38.+fitP.y*31.)*1.8;
  float slope=sin(creasePhase)+.46*sin(1.67*creasePhase+.83);
  float crease=foldZone*slope*(1.-smoothstep(.5,2.3,fwidth(creasePhase)));
`;
