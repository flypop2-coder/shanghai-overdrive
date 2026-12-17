import {MeshStandardMaterial,DoubleSide} from 'three';
import {Batch} from './city-geometry.js';
import {publicRoom} from './culture-finishes.js';
import {reflectiveSurface} from './plaza-reflections.js';
import {planting} from './river-planting.js';
import {ifcGardens} from './ifc-gardens.js';
import {ifcResidence,ifcTowers} from './ifc-arrivals.js';
import {mallWalls} from './ifc-frontages.js';
import {mallArcade} from './ifc-arcade.js';
import {roofGarden,terraceLighting} from './ifc-terrace.js';
import {ifcMetro} from './ifc-precinct.js';
import {stationBoard} from './lujiazui-station.js';
import {southStation} from './ifc-station.js';
import {gardenCorner} from './ifc-corner.js';

export const mallCaptions=[
  'ifc mall','上海国金中心商场','上海国金中心','Cartier','LOUIS VUITTON','GUCCI','ifc residence','国金汇',
  '上海浦东丽思卡尔顿酒店','HSBC 汇丰银行','上海国金中心二期','SHANGHAI IFC',
  '花园石桥路','Huayuanshiqiao Rd.','银城中路','世纪连廊  ↑  金茂大厦','世纪天桥  ↑  东方明珠',
  '花园石桥路银城中路','583 路 · 939 路 · 金融城 1 路',
  ...ifcMetro.map(({id})=>g=>stationBoard(g,id))
];

const elevation={
  name:'国金汇 · 银白窗格与弧形转角',
  entrances:[[265,-1335,15],[225,-1268,14],[108,-1431,14],[82,-1370,18],[262,-1399,26],
    [190.26,-1272.08,13],[202,-1212,12],[273,-1376,9]],
  fragment:`
    vec2 p=fract(moduleUV),frame=min(p,1.-p);
    vec2 fw=clamp(fwidth(moduleUV),.0001,.25);
    float openX=smoothstep(.016,.04+fw.x*.6,frame.x);
    float openY=smoothstep(.082,.106+fw.y*.58,frame.y);
    float pane=openX*openY;
    float seed=fract(sin(dot(floor(moduleUV*vec2(.5,1.)),vec2(31.03,77.27)))*457.86);
    float lit=step(.63,seed);
    vec3 warm=mix(vec3(.83,.51,.29),vec3(.59,.68,.81),step(.91,seed));
    diffuseColor.rgb=mix(vec3(.48,.52,.53),diffuseColor.rgb*(.42+.88*seed),pane);
    totalEmissiveRadiance+=evening*(vec3(.011,.018,.026)+lit*warm*pane*.46);
    // Reflect the nearby tower envelopes across both residence wings.
    vec3 R=reflect(normalize(ifcPosition-cameraPosition),normalize(ifcNormal));
    R.xz+=vec2(.005,-.002)*(seed-.52);
    vec3 inv=sign(R+.000001)/max(abs(R),vec3(.0001));
    vec3 reflection=mix(vec3(.12,.17,.18),mix(vec3(.51,.65,.79),vec3(.08,.26,.5),smoothstep(.08,.9,R.y)),
                        smoothstep(-.11,.09,R.y));
    float best=850.;
    for(int i=0;i<4;i++){
      vec3 c=i==0?vec3(513.,210.,-1251.):i==1?vec3(501.,316.,-1062.):i==2?vec3(278.,104.,-1123.):vec3(77.,125.,-1400.);
      vec3 h=i==0?vec3(27.,210.,27.):i==1?vec3(39.,316.,39.):i==2?vec3(24.,104.,24.):vec3(22.,125.,23.);
      vec3 hit=(c-ifcPosition)*inv,delta=h*abs(inv),lo=hit-delta,hi=hit+delta;
      float nearD=max(max(lo.x,lo.z),lo.y);
      if(nearD>4. && nearD<best && nearD<min(hi.y,min(hi.x,hi.z))){
        best=nearD;
        vec3 world=ifcPosition+nearD*R;
        float rib=step(.092,fract((world.x+world.z)*.41));
        float storey=step(.13,fract(world.y/4.41));
        reflection=(vec3(.043,.087,.124)+.082*rib*storey+.074*step(lo.x,lo.z));
      }
    }
    float field=(1.-smoothstep(130.,480.,distance(cameraPosition,ifcPosition)))*(1.-evening)*pane;
    diffuseColor.rgb*=1.-field*.69;
    totalEmissiveRadiance+=reflection*field*.59;
  `
};
export function ifcMall(k,night){
  const r=publicRoom(k,elevation),plants=planting(526005642),crystal=new Batch(),walls=[];
  const ctx={k,r,plants,crystal,walls,entryGlass:new Batch()};
  mallWalls(ctx);
  mallArcade(ctx);
  roofGarden(ctx);
  ifcResidence(ctx);
  ifcTowers(ctx);
  ifcGardens(ctx);
  southStation(ctx,mallCaptions.length-ifcMetro.length);
  gardenCorner(ctx);

  const model=r.install(k.finish(night,false),night,[241,-1437],17);
  const terrace=terraceLighting(model.group);
  model.group.name='上海国金中心 · 商场与国金汇';
  model.buildings=walls;
  const windows=model.group.getObjectByName(elevation.name).material,compile=windows.onBeforeCompile;
  windows.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    const declarations='varying vec3 ifcPosition; varying vec3 ifcNormal;\n';
    shader.vertexShader=declarations+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n ifcPosition=position; ifcNormal=normal;');
    shader.fragmentShader=declarations+shader.fragmentShader.replace('#include <lights_fragment_end>',
      '#include <lights_fragment_end>\n reflectedLight.indirectSpecular*=1.-field*.64;');
  };
  const mirror=reflectiveSurface(model,ctx.entryGlass,[271.53,13.62,-1335.15],false,
    {name:'商场东门 · 斜面玻璃倒影',radius:108,ground:.127});
  mirror.userData.flightStructure=true;
  const phase=model.setNight,flowers=plants.install(model),release=model.release;
  const mat=new MeshStandardMaterial({side:DoubleSide,vertexColors:true,metalness:.28,roughness:.26});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance*=vColor.rgb*vColor.rgb;');
  };
  const facets=crystal.mesh(mat);
  facets.name='国金中心商场 · 三角拼花玻璃幕墙';
  facets.userData.flightStructure=true;facets.receiveShadow=true;
  model.group.add(facets);
  model.setNight=value=>{
    phase(value);flowers(value);terrace(value);
    mat.envMapIntensity=value?.29:1.07;
    mat.emissive.setHex(value?0xbccdff:0x4b4e52);
  };
  model.release=()=>{mat.dispose();release()};
  model.setNight(night);
  return model;
}
