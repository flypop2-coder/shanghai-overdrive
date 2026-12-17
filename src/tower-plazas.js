import {publicRoom} from './culture-finishes.js';
import {planting} from './river-planting.js';
import {jinMaoPlaza} from './jin-mao-plaza.js';
import {shanghaiEntry} from './shanghai-tower-entry.js';
import {worldCenter} from './swfc-entry.js';
import {plazaStreet} from './plaza-street.js';
import {platforms} from './tower-sites.js';
import {groundRise} from './street-elevation.js';

export const towerCaptions=[
  '金茂大厦','JIN MAO TOWER','上海金茂君悦大酒店','GRAND HYATT SHANGHAI','金茂时尚生活中心',
  '上海中心','SHANGHAI TOWER','上海中心大厦会议中心','SHANGHAI TOWER CONFERENCE CENTER','J 酒店 上海中心',
  'SWFC','上海环球金融中心','SHANGHAI WORLD FINANCIAL CENTER','上海柏悦酒店','PARK HYATT SHANGHAI',
  '东泰路','Dongtai Rd.','花园石桥路','Huayuan Shiqiao Rd.',
  ...platforms.flatMap(p=>[p.name,p.routes]),
  '银城中路','Yincheng Rd. (M)',
];
const elevations={
  name:'三座塔楼 · 入口玻璃与裙房格栅',
  entrances:[[546,-1250,18],[382,-1086,16],[494,-1019,19],[675,-1248,18],[634,-1173,16],[648,-1128,13]],
  fragment:`
    vec2 grid=moduleUV;
    vec2 p=fract(grid);
    vec2 fw=clamp(fwidth(grid),.001,.22);
    vec2 mullion=smoothstep(vec2(.012),vec2(.029)+fw,min(p,1.-p));
    float room=fract(sin(dot(floor(grid*vec2(.38,1.)),vec2(72.81,17.36)))*7632.7);
    float pane=mullion.x*mullion.y;
    float light=pane*smoothstep(.024,.132,p.y)*(1.-smoothstep(.801,.855,p.y));
    float white=step(.71,room);
    vec3 warm=mix(vec3(.76,.48,.24),vec3(.52,.71,.92),white);
    float farField=smoothstep(.16,.44,length(fw));
    diffuseColor.rgb*=mix(.55+pane*(.49+.35*room)-.24*light,.9,farField);
    // Ray/box intersections in the projected city frame, restricted to the
    // neighbouring tower envelopes. No new reflection camera on a mobile GPU.
    vec3 V=normalize(plazaP-cameraPosition);
    vec3 dir=reflect(V,normalize(plazaN));
    dir.xz+=vec2(.004,.002)*(room-.5);
    vec3 inv=sign(dir+vec3(.000001))/max(abs(dir),vec3(.0001));
    vec3 env=mix(vec3(.126,.158,.151),mix(vec3(.52,.61,.65),vec3(.071,.21,.39),
      smoothstep(.01,.78,dir.y)),smoothstep(-.07,.16,dir.y));
    float distanceToWall=1800.;
    for(int i=0;i<3;i++){
      vec3 c=i==0?vec3(513.14,210.25,-1251.11):i==1?vec3(669.46,246.,-1176.09):vec3(501.,316.,-1062.33);
      vec3 h=i==0?vec3(27.,210.25,27.):i==1?vec3(30.,246.,30.):vec3(38.,316.,38.);
      vec3 q=(c-plazaP)*inv, delta=h*abs(inv);
      vec3 nearWall=q-delta, farWall=q+delta;
      float t=max(nearWall.y,max(nearWall.x,nearWall.z));
      if(t>7. && t<distanceToWall && min(farWall.y,min(farWall.x,farWall.z))>t){
        distanceToWall=t;
        vec3 hit=plazaP+t*dir-c;
        float floorLine=step(.16,fract((hit.y+c.y)/4.22));
        float side=step(nearWall.x,nearWall.z);
        float rib=step(.1,fract(mix(hit.z,hit.x,side)/2.1));
        env=(vec3(.054,.102,.136)+.049*side+.061*floorLine+.048*rib);
        if(i==0)env+=vec3(.12,.091,.073);
      }
    }
    float fill=mix(pane,.68,farField);
    float view=1.-abs(dot(V,normalize(plazaN)));
    float fade=1.-smoothstep(145.,490.,distance(cameraPosition,plazaP));
    totalEmissiveRadiance+=(1.-evening)*env*fill*(.19+.18*view)*fade;
    totalEmissiveRadiance+=evening*(vec3(.009,.017,.024)+warm*mix(.033+.26*light,.20,farField)*step(.48,room));
  `
};

export function towerPlazas(k,night){
  const r=publicRoom(k,elevations),plants=planting(167061959),walls=[];
  const context={k,r,plants,walls};
  jinMaoPlaza(context);shanghaiEntry(context);worldCenter(context);plazaStreet(context);
  // The south approaches join the elevated datum of the race course.
  for(let b of [k.deck,k.solid])for(let i=0;i<b.p.length;i+=3){
    if(b.p[i+1]<.31&&b.p[i]>565&&b.p[i+2]>-1050)b.p[i+1]+=groundRise(b.p[i],b.p[i+2]);
  }
  const model=r.install(k.finish(night,false),night,[513,-1215],22);
  const skin=model.group.getObjectByName(elevations.name).material;
  const baseCompile=skin.onBeforeCompile;
  skin.onBeforeCompile=(shader,renderer)=>{
    baseCompile(shader,renderer);
    const declarations='varying vec3 plazaP; varying vec3 plazaN;\n';
    shader.vertexShader=declarations+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nplazaP=position; plazaN=normal;');
    shader.fragmentShader=declarations+shader.fragmentShader;
  };
  model.buildings=walls;
  const flowers=plants.install(model),phase=model.setNight;
  model.setNight=v=>{phase(v);flowers(v)};
  model.setNight(night);
  return model;
}

