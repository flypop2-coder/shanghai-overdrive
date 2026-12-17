// Indirect lighting from the ceiling grid and parapet slots. Only the
// materials owned by this plaza have a below-grade lighting treatment.
export function courtLighting(group){
  const night={value:0};
  for(const mesh of group.children){
    const m=mesh.material;
    if(!m.isMeshLambertMaterial||!mesh.layers.mask)continue;
    m.onBeforeCompile=shader=>{
      shader.uniforms.courtNight=night;
      shader.vertexShader='varying vec3 shopPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          shopPosition=(instanceMatrix*vec4(position,1.)).xyz;
        #else
          shopPosition=position;
        #endif`);
      shader.fragmentShader='varying vec3 shopPosition;uniform float courtNight;\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec2 r=shopPosition.xz-vec2(93.15,-1482.85);
        float rad=length(r);
        float under=1.-smoothstep(-6.35,-5.61,shopPosition.y);
        float pool=.5+.5*cos(2.818*r.x);
        float grid=.61+.13*pool+.04*cos(r.y*2.64);
        float aisle=1.-.22*smoothstep(10.,12.7,max(abs(r.x),abs(r.y)));
        float column=distance(abs(r),vec2(5.1,5.2));
        float ao=.48+.52*smoothstep(.3,1.55,column);
        float indirect=mix(.27,grid,courtNight)*aisle*ao*under;
        float lip=exp(-abs(5.-rad)*.42);
        float rim=exp(-abs(16.8-rad)*.44);
        float lower=exp(-abs(shopPosition.y+5.64)*.18);
        float strip=.11+.11*pow(.5+.5*cos(rad*2.41),6.);
        float light=(1.-under)*courtNight*(.08+lower*(.09+.5*lip+.31*rim)+step(17.46,rad)*strip);
        totalEmissiveRadiance+=vec3(1.,.93,.85)*diffuseColor.rgb*(indirect+light);
        `);
    };
    m.customProgramCacheKey=()=>'ifc-court-fill';
  }
  return value=>night.value=Number(!!value);
}
