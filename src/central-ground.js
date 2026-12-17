import {dongtaiPocket,ringCrossingCut} from './century-kerbs.js';
import {stationCuts} from './magnolia-cuts.js';
import {clearRampOverlays} from './portal-terrain.js';
import {trimCourtGround,passageCuts} from './ifc-opening.js';
import {mallStreetCut} from './fucheng-cuts.js';
import * as T from 'three';
import { installDayGrassVariation } from './grass-material.js';
import { Batch, flat, linear, meshInto, WHITE } from './city-geometry.js';
import { mapAsset } from './course.js';
import { mapTileJSON } from './map-tile-json.js';
import { spatialStream } from './scene-stream.js';
import { districtFootwayTile } from './district-footways.js';
import { walkSurface, surfacesChanged } from './walk-surfaces.js';

const colours = {
  urban: linear(0x827f79), built: linear(0x777570), square: WHITE, mixedWalk: WHITE, parking: linear(0x595953),
  park: linear(0x63784c), grass: linear(0x658347), wood: linear(0x45593b),
};
let survey;
function loadGround() {
  const load = file => fetch(mapAsset('assets/city-world/'+file+'.json.gz')).then(response=>{
    if (!response.ok) throw Error('上海地面覆盖资料未载入 '+file);
    return mapTileJSON(response,true);
  });
  return survey ??= Promise.all([load('central-ground'),load('district-footways')])
    .catch(error=>{survey=null;throw error;});
}

export function graniteFootway(maps) {
  const stone = maps['granite-paving'];
  const material = new T.MeshLambertMaterial({map:stone.map,color:0xd3d2cf,side:T.DoubleSide});
  // Imported plazas and individual path polygons share a metre-aligned paving scan.
  material.onBeforeCompile = shader => {
    shader.uniforms.stoneRepeat = {value:new T.Vector2(...stone.repeat)};
    shader.vertexShader = 'uniform vec2 stoneRepeat;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (modelMatrix * vec4(position, 1.0)).xz / stoneRepeat;');
  };
  material.customProgramCacheKey = () => 'metre-aligned-granite-paving';
  return material;
}

export function parkGroundMaterial(maps, night, { overlay = false, mappedAtNight = true, profile = 'lawn' } = {}) {
  const turf = maps['park-ground'];
  const planting = new T.MeshLambertMaterial({
    map:turf.map, vertexColors:true, side:T.DoubleSide, transparent:overlay, depthWrite:!overlay,
  });
  const scanned = {value:true};
  const nightTurf = {value:night};
  planting.onBeforeCompile = shader => {
    shader.uniforms.useTurfScan = scanned;
    shader.uniforms.nightTurf = nightTurf;
    shader.uniforms.plantRepeat = {value:new T.Vector2(...turf.repeat)};
    shader.vertexShader = 'uniform vec2 plantRepeat; varying vec2 plotMetres;\n'+shader.vertexShader.replace(
      '#include <uv_vertex>', '#include <uv_vertex>\nplotMetres = (modelMatrix*vec4(position,1.)).xz; vMapUv = plotMetres/plantRepeat;');
    shader.fragmentShader = 'uniform bool useTurfScan, nightTurf; varying vec2 plotMetres;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
      if (useTurfScan) {
        vec3 blades = texture2D(map, vMapUv).rgb;
        if (nightTurf) {
          float patches = sin(dot(plotMetres, vec2(.37,.18)) + sin(plotMetres.y * .66))
                      * cos(dot(plotMetres, vec2(-.13,.51)));
          blades *= 1.0 + .054 * patches;
        } else {
          // Keep the blade scan close to a driver. Above a lawn the growth
          // patches replace repeating details smaller than a screen pixel.
          vec2 footprint = fwidth(plotMetres);
          float highView = smoothstep(.07,.47,max(footprint.x,footprint.y));
          blades = mix(blades,vec3(.65),highView);
        }
        diffuseColor.rgb *= blades;
      }
    `);
  };
  const setDayGrass = installDayGrassVariation(planting, night, profile);
  planting.userData.setNight = value => {
    setDayGrass(value);
    nightTurf.value = value;
    scanned.value = !value || mappedAtNight;
    if (overlay) planting.opacity = value ? .30 : .69;
  };
  planting.userData.setNight(night);
  return planting;
}

export function centralGround(scene, maps, trenches=[]) {
  const group = new T.Group();
  group.name = '上海街区 · 地面与沿街人行道';
  scene.add(group);
  const slab=maps['slab-paving'] ?? maps['granite-paving'];
  const base = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:slab.map});
  // Close the blank gaps from the surveyed footway edge to the building
  // line with a continuous metre-scale mineral surface. Preserve each
  // polygon's underlying colour and avoid seams on coloured street strips.
  base.onBeforeCompile=shader=>{
    shader.uniforms.slabRepeat={value:new T.Vector2(...slab.repeat)};
    shader.vertexShader='uniform vec2 slabRepeat;\n'+shader.vertexShader.replace(
      '#include <uv_vertex>', '#include <uv_vertex>\n vMapUv=(modelMatrix*vec4(position,1.)).xz/slabRepeat;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 mineral = texture2D(map,vMapUv).rgb;
      float stoneGrey = dot(mineral,vec3(.2126,.7152,.0722));
      diffuseColor.rgb *= clamp(.31+2.32*stoneGrey,.59,1.31);`);
  };
  base.customProgramCacheKey=()=>'street-plinth-mineral';
  scene.userData.streetLighting?.bindSurface?.(base);
  const planting = parkGroundMaterial(maps, scene.userData.night);
  scene.userData.streetLighting?.bindSurface?.(planting);
  const stone = graniteFootway(maps);
  scene.userData.streetLighting?.bindSurface?.(stone);
  const stream = spatialStream(async ({x,z,key}, wanted) => {
    const [data, footways] = await loadGround();
    if (!wanted()) return null;
    if (!data.tiles[key] && !footways.tiles[key]) return {mount() {}, close() {}};
    const batch = [new Batch(), new Batch(), new Batch()];
    for (const [kind, ...contours] of data.tiles[key] ?? []) {
      const [ring,...holes] = contours.map(points => points.map(([a,b]) =>
        [x * data.size + a / data.unitsPerMetre, z * data.size + b / data.unitsPerMetre]));
      const green = kind === 'park' || kind === 'grass' || kind === 'wood';
      // A change of land-cover classification is not an elevation observation.
      // All adjoining cover rings sit on the same ground beneath surveyed relief.
      const paving = kind === 'square' || kind === 'mixedWalk';
      const y = -.10;
      flat(batch[paving ? 2 : green ? 1 : 0],ring,y,colours[kind],holes);
    }
    if(x===0&&z===-2){
      // Under the Century gallery several former service road outlines
      // leave slivers between ground polygons. Keep this infill below
      // the existing -.10 surface and clear it with the same portal cuts.
      flat(batch[0],[[343,-1484],[567,-1450],[708,-1443],[768,-1389],
        [768,-1194],[510,-1194],[348,-1309]],-.149,colours.urban);
      flat(batch[0],[[779,-1388],[1024,-1336],[1024,-1115],[849,-1178],
        [781,-1208]],-.152,colours.urban);
      flat(batch[1],[[359,-1458],[439,-1423],[496,-1401],[556,-1386],[596,-1382],
        [633,-1384],[694,-1393],[697,-1388],[614,-1379],[557,-1378],[495,-1385],
        [421,-1414],[359,-1444]],-.126,colours.grass);
      // Infill below the removed legacy sidewalk at Yincheng, also
      // closing the gaps on the west arm where the old survey stops.
      flat(batch[0],[[219,-1211],[292,-1211],[304,-1240],[359,-1240],
        [378,-1197],[569,-1164],[569,-1126],[363,-1151],[363,-1088],
        [315,-1088],[292,-1161],[219,-1170]],-.148,colours.urban);
      trimCourtGround(batch);
    }
    const tile = new T.Group();
    const cuts=trenches.filter(b=>b.x0<(x+1)*data.size&&b.x1>x*data.size&&b.z0<(z+1)*data.size&&b.z1>z*data.size);
    if(x===-1&&z===-3)cuts.push(...stationCuts);
    if(cuts.length)clearRampOverlays(batch,cuts);
    districtFootwayTile(tile,footways.tiles[key],x,z,stone,base,
      x===0&&z===-2 ? [...cuts,...passageCuts,...dongtaiPocket,ringCrossingCut] : x===-1&&z===-2 ? [...cuts,mallStreetCut] : cuts);
    [base,planting,stone].forEach((material,i) => {
      const mesh = meshInto(tile,batch[i],material);
      if (mesh) {
        mesh.receiveShadow = true;
        walkSurface(mesh,['land','grass','paving'][i]);
      }
    });
    return {mount() { group.add(tile); surfacesChanged(group); }, close() {
      surfacesChanged(group);
      tile.removeFromParent(); for (const mesh of tile.children) mesh.geometry.dispose();
    }};
  }, 2);
  let cellKey;
  function update(p) {
    const ix = Math.floor(p.x/1024), iz = Math.floor(p.z/1024), key=ix+'_'+iz;
    if (key===cellKey) return;
    cellKey=key;
    const entries=[];
    for (let x=ix-1; x<=ix+1; x++) for (let z=iz-1; z<=iz+1; z++)
      entries.push({x,z,key:x+'_'+z,order:Math.hypot(x-ix,z-iz)});
    stream.set(entries.sort((a,b)=>a.order-b.order));
  }
  function suspend() { cellKey=null; stream.set([]); }
  return { grass:planting, stone, update, suspend, ready(p) {
    update(p);
    return stream.ready(cellKey);
  }, close() {
    stream.close(); group.removeFromParent(); base.dispose(); planting.dispose(); stone.dispose();
  }};
}

