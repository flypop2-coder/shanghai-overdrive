import {courts} from './passage-courts.js';
import {transitHall} from './passage-hall.js';
import {publicStreet} from './public-street.js';

export const passageSigns=['地下通道  ↓','Underground passage','地下交通大厅','Pedestrian concourse',
  '上海中心 · 公共大街','Shanghai Tower · Public Street','国金中心方向','To Shanghai IFC',
  '金茂大厦方向','To Jin Mao Tower','地下二层  ↓','B2   Concourse','上海中心方向','To Shanghai Tower',
  '环球金融中心方向','To Shanghai World Financial Center','环球金融中心 ↑　上海中心 →','SWFC ↑    Shanghai Tower →',
  '上海中心 ←　国金中心 ↑','← Shanghai Tower    IFC ↑'];

// Simulate diffuse ceiling spill locally. Keep the outdoor pavement,
// handrails and trees on the regular lighting clock.
function ambient(group){
  const night={value:0};
  for(const m of group.children){
    const mat=m.material;
    if(!mat.isMeshLambertMaterial||!m.layers.mask)continue;
    const paving=m.userData.walkSurface==='paving';
    mat.onBeforeCompile=shader=>{
      shader.uniforms.passageNight=night;
      shader.vertexShader='varying vec3 interior;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          interior=(instanceMatrix*vec4(position,1.)).xyz;
        #else
          interior=position;
        #endif`);
      shader.fragmentShader='varying vec3 interior;uniform float passageNight;\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float depth=1.-smoothstep(-4.,-.23,interior.y);
        vec2 uv=interior.xz;
        float station=uv.x>420.?uv.x:uv.y;
        float ceilingGlow=.55+.31*pow(.5+.5*cos(station*1.721),3.);
        float lane=1.-smoothstep(0.,.6,abs(interior.y+10.666));
        float lamp=pow(.5+.5*cos(uv.x*1.7),9.)*pow(.5+.5*cos(uv.y*1.06),7.);
        vec2 radius=(uv-vec2(383.8,-1233.42))/vec2(18.42,13.33);
        float ring=exp(-abs(length(radius)-1.)*6.8);
        float wash=.54+ceilingGlow*.42+.2*ring+lane*(.09+.16*lamp);
        totalEmissiveRadiance+=depth*diffuseColor.rgb*vec3(1.,.94,.87)
          *max(.13,wash-.54*(1.-passageNight));
        `);
      if(!paving)return;
      // A polished tile floor under the oval ceiling. Project the three
      // light rings onto its virtual image, attenuating distant highlights.
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        if(abs(interior.y+10.666)<.002 && uv.x>355.2 && uv.x<414. && uv.y>-1259.7 && uv.y<-1207.2){
          vec2 p=uv-vec2(383.8,-1233.42);
          vec2 grid=p/vec2(1.2,.8);
          vec2 widths=clamp(fwidth(grid),.0001,.065);
          vec2 joints=smoothstep(vec2(.001),widths+.004,min(fract(grid),1.-fract(grid)));
          vec3 tile=vec3(.61,.565,.514)*(.822+.14*ring+.023*cos(floor(grid.x)*11.+floor(grid.y)*1.77));
          float d=abs(length(radius)-.928)*15.;
          float band=smoothstep(.018,.043,abs(d-.231))*smoothstep(.048,.073,d);
          tile*=mix(.48,1.,band)*(.89+.11*joints.x*joints.y);
          tile*=.76+.24*smoothstep(.0,3.,min(25.85-abs(p.y),29.1-abs(p.x)));
          vec3 toEye=cameraPosition-interior;
          vec2 q=p-toEye.xz*(8.88/max(.15,toEye.y));
          float blur=.097+min(.82,length(fwidth(q))*.6);
          float rim=abs(length(q/vec2(15.92,11.41))-1.)*13.;
          float inner=abs(length(q/vec2(13.25,9.31))-1.)*11.;
          float spill=exp(-rim/blur)+.67*exp(-inner/blur);
          float light=.63+.051*cos(q.y*2.);
          tile+=vec3(1.,.922,.742)*spill*light/(1.+blur*2.);
          outgoingLight=mix(outgoingLight,tile,.81);
        }
        #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey=()=>'lujiazui-concourse-'+paving;
  }
  return n=>night.value=Number(!!n);
}
export function passageModel(k,night){
  const buildings=courts(k);
  const disposeHall=transitHall(k);
  const dispose=publicStreet(k);
  const model=k.finish(night,false),phase=model.setNight,close=model.release;
  model.group.name='陆家嘴 · 地下公共大街与交通大厅';
  const fill=ambient(model.group);
  model.buildings=buildings;
  model.setNight=v=>{phase(v);fill(v)};
  model.release=()=>{disposeHall();dispose();close()};
  model.setNight(night);
  return model;
}
