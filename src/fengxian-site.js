import { Group } from 'three';
import { insideRing } from './acoustic-reflections.js';
import { fetchRoadSurvey } from './map-tile-json.js';
import { mapAsset } from './course.js';

// East/south metres in the same WGS84 projection as the road atlas.
// The east annex and the residences across Wahong Road share the campus view.
export const campusBounds = [18045,32835,19090,33575];
let layout, grounds;
export function campusLayout() {
  return layout ??= fetch(mapAsset('assets/shanghai/fengxian-campus.json')).then(response => {
    if (!response.ok) throw Error('奉贤校区地图未能载入');
    return response.json();
  }).then(data => {
    grounds = data.grounds;
    return data;
  }).catch(error => { layout = undefined; throw error; });
}

export function campusArea(x,z) {
  const [l,t,r,b]=campusBounds;
  if (!grounds || x<l || x>r || z<t || z>b) return '';
  if (insideRing(grounds[0],x,z)) return '奉贤校区 · 教学区';
  if (insideRing(grounds[1],x,z)) return '奉贤校区 · 生活区';
  return '';
}

export async function loadCampus(night, wanted, materials) {
  const [data, garden, {createFengxianCampus}, {createFengxianCampusGate}, {addFengxianCampusCrossing}] = await Promise.all([
    campusLayout(), campusLandscape().catch(()=>null), import('./fengxian-campus.js'), import('./fengxian-campus-gate.js'), import('./fengxian-campus-crossing.js'),
  ]);
  if (!wanted()) return null;
  const group = new Group();
  const main = createFengxianCampus(data,night,garden,materials);
  let gate, releaseCrossing;
  try {
    gate = createFengxianCampusGate(night);
    group.add(main,gate);
    releaseCrossing = addFengxianCampusCrossing(group,materials?.road);
  } catch (error) {
    main.userData.dispose();
    gate?.userData.dispose();
    throw error;
  }
  return {
    group,
    buildings: [...data.buildings.filter(b=>!b.external),...gate.userData.walls],
    setNight(value) {
      main.userData.setNight?.(value);
      gate.userData.setNight?.(value);
    },
    release() {
      releaseCrossing();
      main.userData.dispose?.();
      gate.userData.dispose?.();
    },
  };
}

let canopy;
function campusLandscape() {
  return canopy ??= fetchRoadSurvey(mapAsset('assets/shanghai/fengxian-canopy.json')).catch(error=>{canopy=undefined;throw error;});
}

export function campusTrees(x,z,size) {
  const [l,t,r,b]=campusBounds;
  // The height survey continues into the streets within 165 metres of the grounds.
  if ((x+1)*size<l-180 || x*size>r+180 || (z+1)*size<t-180 || z*size>b+180) return null;
  return campusLandscape().then(data=>data.cells[x+'_'+z] ?? [],()=>[]);
}
