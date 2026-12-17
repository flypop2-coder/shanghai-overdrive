// Bounds use the same Shanghai metre grid as the street network. Only the
// loader table is included in the city bundle; geometry is fetched on approach.
import ancillaryIds from './pvg-ancillary-ids.json' with {type:'json'};
import { mapAsset } from './course.js';

const base='assets/routes/pudong-airport/';
export const pvgNativeHalls=new Map([
  ['pudong-airport-site-0',41128791],['pudong-airport-site-3',39023151],
]);
const replaced={
  ground:ancillaryIds,
  terminals:[41128791,39023151,469939227,727016358,469352130,469352132,469352134,326267137,958378356],
  south:[1447982936,1447982772,1447988739],
};
const specifications=[
  ['airfield','浦东机场跑道与滑行区',[26957,5869,33900,13618],3200],
  ['terminals','浦东机场航站楼、廊桥与塔台',[27800,7050,32100,11150],3200],
  ['aircraft','浦东机场机坪客机',[27300,7100,31100,11450],2400],
  ['ground','机场地表与货运维修建筑',[25530,4659,35097,13873],2800],
  ['south','浦东机场南区与航空维修园区',[28800,10900,33950,14000],2400],
];
export const pvgVenues=specifications.map(([part,name,bounds,radius])=>({
  id:'pvg-'+part, pvg:part, name, bounds, radius, replaceIds:replaced[part],
}));
const factories={
  ground:async()=> (await import('./pvg-ground.js')).createPvgGround,
  airfield:async()=> (await import('./pvg-airfield.js')).createPvgAirfield,
  terminals:async()=> (await import('./pvg-terminals.js')).createPvgTerminals,
  aircraft:async()=> (await import('./pvg-aircraft.js')).createPvgAircraft,
  south:async()=> (await import('./pvg-south.js')).createPvgSouth,
};
let airfield;
export const insidePvg=(x,z)=>{
  const [west,north,east,south]=specifications[0][2];
  return x>=west && x<=east && z>=north && z<=south;
};
export function airportLayout(){
  return airfield??=fetch(mapAsset(base+'airfield.json')).then(r=>{
    if(!r.ok)throw Error('浦东机场平面数据未载入');
    return r.json();
  }).catch(error=>{airfield=null;throw error});
}

function releaseGroup(group){
  if(group.userData.dispose) {group.userData.dispose();return;}
  const geometry=new Set(), materials=new Set(), textures=new Set();
  group.traverse(n=>{
    if(n.isInstancedMesh)n.dispose();
    if(n.geometry)geometry.add(n.geometry);
    if(n.material)for(const m of [].concat(n.material))materials.add(m);
  });
  for(const m of materials){
    for(const v of Object.values(m))if(v?.isTexture)textures.add(v);
    m.dispose();
  }
  for(const g of geometry)g.dispose();
  for(const t of textures){t.dispose();t.source?.data?.close?.();}
}

export async function loadPvgPart(e,night,wanted,renderer){
  const [create,data]=await Promise.all([factories[e.pvg](),airportLayout()]);
  if(!wanted())return null;
  const group=await create({airfield:data,night,renderer});
  if(e.pvg==='terminals'||e.pvg==='south'){
    group.userData.flightStructure=true;
    group.userData.walkSurface='paving';
  }
  if(!wanted()){releaseGroup(group);return null;}
  return {group,update:group.userData.update,setNight:v=>group.userData.setNight?.(v),release:()=>releaseGroup(group)};
}
