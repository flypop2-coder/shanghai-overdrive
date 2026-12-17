// Modern survey frame. +u east along the long central span, +v into the tea hall.
// OSM way 62072384 has two short approaches on dry land.
export const pondOrigin = [-816.55,-302];
export const pondAngle = Math.atan2(3.4,17.7);
const c=Math.cos(pondAngle), s=Math.sin(pondAngle);
export const pondXZ=(u,v)=>[pondOrigin[0]+u*c+v*s,pondOrigin[1]-u*s+v*c];
export function pondUV(x,z){
  const dx=x-pondOrigin[0],dz=z-pondOrigin[1];
  return [dx*c-dz*s,dx*s+dz*c];
}

export const gardenPlace={
  id:'yuyuan-bridge', name:'豫园商城 · 九曲桥与湖心亭（步行出发）', district:'黄浦区 · 老城厢',
  center:[-838.2,-277.22],arrival:{way:39697252,point:[-953.96,-335.27]},
};
export const gardenHeading=Math.atan2(22,18);
export function gardenLocation(x,z){
  if(x< -849 || x> -787 || z< -336 || z> -268)return '';
  const [u,v]=pondUV(x,z);
  if(Math.abs(u+.46)<6.9 && v>2.45 && v<17)return '湖心亭茶楼';
  if(v>=-22 && v<=22 && u>=-30 && u<=24)return '豫园商城 · 九曲桥';
  return '';
}

// Only these ground-level garden walks replace layer-based viaducts. In
// particular, this is not a rule for pedestrian overpasses outside the garden.
export const gardenBridges=new Set([62072384,341360159,165791698,428179938,428179939,
  428186447,428186449,428186454,428186456,428186461,428186463,760475691,761403179]);
export const teaHouseId=228035340, teaPierId=879207724;
export const gardenHalls=new Map([
  [428179905,'涵碧楼'],[428179901,'三穗堂'],[428179902,'仰山堂'],[428179903,'九狮轩'],[428179909,'萃秀堂'],
  [428179910,'亦舫'],[428179911,'两宜轩'],[428179912,'万花楼'],[428179913,'藏宝楼'],
  [428179914,'点春堂'],[428179916,'学圃'],[428179917,'打唱台'],[428179918,'快楼'],
  [428179920,'听涛阁'],[428179921,'老君殿'],[428179922,'和煦堂'],[428179923,'静宜轩'],
  [428179924,'听鹂亭'],[428179948,'望江亭'],[428186467,'挹秀亭'],[428186468,'鱼乐榭'],
  [428186469,'复廊'],[428186470,'古井亭'],[228035331,'会景楼'],
]);
export const gardenBuildings=new Set([teaHouseId,...gardenHalls.keys(),428202606,553893872,
  553893873,553893874,428179925,428179926,428179906,428202605,428202602,389702030]);
// The Huangpu roof survey also owns the northern half of the garden. Give
// the reduced group its own cache key, leaving the original race intact.
export function gardenCatalog(entries){
  return entries.map(e=>{
    if(!e.surveyIds?.some(id=>gardenBuildings.has(id)))return e;
    return {...e,id:e.id+'-outside-garden',surveyIds:e.surveyIds.filter(id=>!gardenBuildings.has(id)),
      replaceIds:e.replaceIds.filter(id=>!gardenBuildings.has(id))};
  });
}

export function bridgeSections(points,half){
  const path=points.map(p=>pondUV(...p));
  const normals=path.slice(1).map(([x,z],i)=>{
    const dx=x-path[i][0],dz=z-path[i][1],len=Math.hypot(dx,dz);
    return [-dz/len,dx/len];
  });
  return path.map(([x,z],i)=>{
    const [a,b]=normals[i-1]??normals[i], [c,d]=normals[i]??normals[i-1];
    const m=half/Math.max(.32,1+a*c+b*d);
    const at=side=>[x+side*m*(a+c),z+side*m*(b+d)];
    return {left:at(-1),right:at(1),center:[x,z]};
  });
}

// Keep the bridge landings at the ends of the covered gallery open. The
// full building polygons include the walkway beneath the overhanging floor.
export function gardenWall(id,ring){
  if(id===teaHouseId)return null;
  if(id===428179905)return ring.slice(1,-1);
  // Ways 760475692 and 760475693 pass beneath the northern bays of the
  // building south of Nanxiang. Leave the upper floors on the full polygon.
  if(id===553893872)return ring.map(p=>{
    const [u,v]=pondUV(...p);
    return v<22.5?pondXZ(u,22.5):p;
  });
  if(id===228035331)return ring.map(p=>{
    const [u,v]=pondUV(...p);
    return pondXZ(u>55?u-1.23:u,v);
  });
  return ring;
}
