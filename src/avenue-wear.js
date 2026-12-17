// Metres east/south from the game origin. The coverage includes Century
// Avenue, both approaches to the central green and the Dongchang junction.
export const pavementExtent=[-294,-2080,1728];
export const laneWear={value:null};

// Scanned 2 m mineral surface, two large, decorrelated scales of patch
// variation and a separate survey-registered, minified wheel-track layer.
// Do not displace vertices: the tyres should stay on their fitted plane.
const roadFragment=`
#ifdef USE_MAP
  if(shAtmosphere>.001){
    vec2 roadPlan=(shWorld.xz-vec2(${pavementExtent[0]}.,${pavementExtent[1]}.))/${pavementExtent[2]}.;
    vec2 margin=min(roadPlan,1.-roadPlan);
    float coverage=smoothstep(0.,.018,min(margin.x,margin.y));
    float streetLevel=1.-smoothstep(.87,3.8,abs(shWorld.y));
    float wheel=0.;
    if(textureSize(shWheelTrack,0).x>1&&coverage>.001){
      wheel=(texture2D(shWheelTrack,roadPlan).r-.50196)*coverage*streetLevel;
    }
    vec2 asphaltPoint=shWorld.xz;
    float streetDistance=length(shToWorld);
    vec2 drift=mat2(.76,.65,-.65,.76)*asphaltPoint;
    vec3 binder=texture2D(map,drift*.0331).rgb;
    vec3 gravel=texture2D(map,asphaltPoint*.1263+vec2(.51,.28)).rgb;
    vec3 ground=texture2D(map,drift*.00983+gravel.xy*.014).rgb;
    float low=clamp((ground.g-binder.r)*2.44,-.111,.106);
    float mid=clamp((gravel.r-ground.b)*1.94,-.094,.094);
    float vibrance=1.-smoothstep(59.,196.,streetDistance);
    float surface=1.+(low+mid)*(.29+.71*vibrance);
    float polished=saturate(-wheel*2.48);
    float chips=clamp((gravel.r-gravel.b)*3.6,-.024,.029);
    vec3 matrix=vec3(1.+chips,1.,1.-chips);
    // The worn binder is darker face-on. At low grazing angles a rough
    // lobe returns some of the sky, strongest on the running strips.
    float fresnel=pow(1.-saturate(abs(dot(normal,geometryViewDir))),4.);
    vec3 topFilm=reflectedLight.indirectDiffuse*vec3(.71,.864,1.);
    float open=mix(.47,1.,shSun);
    vec3 adjusted=outgoingLight*matrix*surface*(1.+wheel*.83);
    adjusted+=topFilm*open*(.014+(.17+polished*.38)*fresnel);
    #if NUM_DIR_LIGHTS > 0
      float forwardLobe=saturate(dot(reflect(-geometryViewDir,normal),directionalLights[0].direction));
      adjusted+=reflectedLight.directDiffuse*(.058+polished*.18)*pow(forwardLobe,6.);
    #endif
    outgoingLight=mix(outgoingLight,adjusted,shAtmosphere*mix(.47,1.,shDay)*(.74+.26*vibrance));
  }
#endif
`;
export function applyRoadFilm(shader){
  shader.uniforms.shWheelTrack=laneWear;
  shader.fragmentShader='uniform sampler2D shWheelTrack;\n'+shader.fragmentShader
    .replace('#include <opaque_fragment>',roadFragment+'\n#include <opaque_fragment>');
}
