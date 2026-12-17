// The three junctions bounding the Lujiazui X3 block. Centre lines
// follow OSM. Ends of the crosswalks and kerb returns are a visual fit
// across the Shanghai 2020, 2023, 2025 and 2026 orthophotos in metres.
// The first two junctions have no complete OSM crossing geometries.
// Each short internal way owns a single junction, even at a tile edge.
const ringWest={
  owner:168949174,
  center:[104.5,-1131.6],
  boundary:[
    [72.51,-1144.46],[94.17,-1163.31],[98.47,-1160.94],[103.01,-1159.12],
    [106.41,-1158.6],[110.35,-1159.02],[116.58,-1161.14],[123.7,-1164.58],
    [135.61,-1143.12],[130.45,-1138.37],[127.87,-1134.23],[127.09,-1130.67],
    [127.35,-1126.46],[129.4,-1122.98],[104.28,-1104.51],[100.82,-1106.45],
    [96.28,-1106.89],[92.61,-1105.69],[89.94,-1103.88],[73.39,-1122.12],
    [77.82,-1127.32],[79.03,-1131.48],[78.4,-1135.47],[76.6,-1139.53]],
  crossings:[
    [[76.83,-1142.44],[98.51,-1160.6],6.22],
    [[101.06,-1157.74],[127.45,-1136.15],5.36],
    [[123.32,-1127.63],[99.42,-1109.96],6.63],
    [[99.82,-1107.53],[77.26,-1137.08],5.66]],
};
const shibu={
  owner:1126658977,
  center:[242.4,-944.8],
  boundary:[
    [215.71,-956.3],[237.88,-973.04],[243.79,-966.51],[248.42,-962.68],
    [253.18,-960.26],[261.3,-959.45],[270.18,-960.06],[271.56,-932.57],
    [259.88,-931.88],[253,-930.8],[245.31,-927.87],[238.74,-922.35],
    [233.96,-919.77],[218.53,-932.2],[221.28,-936.67],[222.37,-940.56],
    [221.51,-945.19],[219.12,-950.09]],
  crossings:[
    [[220.81,-951.51],[241.43,-967.46],6.36],
    [[263.21,-958.91],[265.12,-932.72],6.67],
    [[237.95,-922.45],[224.05,-933.75],5.93]],
};
const ringEast={
  owner:1298040455,
  center:[362.3,-951.91],
  boundary:[
    [337.16,-966.14],[342.44,-969.97],[344.95,-974.51],[377.18,-977.51],
    [378.96,-973.11],[381.67,-970.54],[386.81,-968.86],[392.04,-968.94],
    [394.06,-942.28],[390.32,-940.48],[385.43,-936.92],[382.85,-932.41],
    [382.17,-925.38],[349.86,-922.68],[347.47,-928.31],[343.44,-931.92],
    [337.76,-933.34],[332.58,-933.82],[330.51,-962.3]],
  crossings:[
    [[341.35,-967.11],[378.52,-970.22],5.26],
    [[384.41,-968.66],[386.97,-935.56],6.05],
    [[380.13,-931.07],[347.05,-927.63],5.26],
    [[343.91,-934.73],[341.51,-965.47],5.77]],
};
export const southJunctions=[ringWest,shibu,ringEast];
export const southBoxes=Object.fromEntries(southJunctions.map(b=>[b.owner,b]));

// Incoming OSM way, distance to the junction node, centre of stop bar,
// travelling direction, width, estimated phase and movements. Course
// stations refer to the corresponding approach on the original race axis.
function arm(way,back,x,z,dx,dz,width,phase,lanes,race,sign=1){
  const m=Math.hypot(dx,dz);
  return {way,back,x,z,dx:dx/m,dz:dz/m,width,phase,lanes,race,sign};
}
ringWest.arms=[
  arm(1211164730,26.2,81.54,-1153.63,.621,.784,9.44,35,['left','straight','through;right']),
  arm(40784707,19.73,121.73,-1149.47,-.912,.41,8.35,1,['through;left','through;right'],-12129),
  arm(1192341089,13.65,121.21,-1118.9,-.586,-.81,10.83,35,['left','straight','through;right'],12095.64),
  arm(40784697,18.46,91.69,-1109.95,.736,-.677,11.88,1,['left','straight','straight','right']),
];
shibu.arms=[
  arm(1211164735,27.26,223.24,-959.35,.622,.783,9.32,1,['straight','straight','through;right'],-11906.72),
  arm(1211164736,23.46,268.63,-951.7,-.997,.071,10.48,1,['through;left','straight','straight'],11862.52),
  arm(10211620,17.82,231.64,-921.98,.682,-.731,5.79,35,['left','right'],null,-1),
];
ringEast.arms=[
  arm(1192341082,14.1,351.39,-972.01,.096,.995,9.26,40,['left','straight','through;right']),
  arm(1192417723,20.14,389.7,-961.184,-.996,.088,10.63,6,['left','straight','through;right'],11741.04),
  arm(10639415,21.22,372.48,-926.12,-.077,-.997,9.27,40,['left','straight','through;right']),
  arm(1192341094,15.89,338.75,-944.75,.998,-.063,9.25,6,['left','straight','through;right'],-11793.07),
];
const arms=new Map(southJunctions.flatMap(j=>j.arms.map(a=>[a.way,a])));
// Repeaters above the far side of each forward race approach. The turn
// tangent would otherwise place the post in the middle of the side road.
const repeater={
  1192341089:[93.11,-1157.43,99.85,-1164.22],
  1211164736:[246.9,-950.3,248.04,-963.18],
  1192417723:[340.23,-957.86,337.55,-967.78],
};
export function southRepeater({way,phase,plan}){
  if(!repeater[way])return;
  const [x,z,mx,mz]=repeater[way],{dx,dz,lanes}=arms.get(way);
  return {x,z,dx,dz,mast:{x:mx,y:.45,z:mz},count:lanes.length,phase,plan};
}
const interior=new Set([168949174,1192417721,1192341090,1211164734,1126658977,1192341083,1192341093,1298040455,1298040456]);
const leaving={289722806:24,168949178:23,803292726:24,1211164735:18,
  1192341089:32,1192341094:28,1126658978:24,1192341095:18,164957801:25,964451983:21};

// Keep junction furniture at the far ends of the same ways (notably
// both arms of Middle Yincheng that also reach Huayuan Shiqiao).
export function southPaint(way,length,data){
  const a=arms.get(way);
  if(interior.has(way))return {gaps:[0,length],stops:[],crossings:[]};
  const lo=a?.sign===-1?a.back:leaving[way]??0;
  const hi=a?.sign===1?length-a.back:length;
  if(lo===0&&hi===length)return data;
  const keep=([dm])=>(!lo||dm/10>lo+3)&&(!a||a.sign<0||dm/10<hi-3);
  const gaps=lo?[0,lo]:[];
  for(let i=0;i<data.gaps.length;i+=2){
    const first=Math.max(lo,data.gaps[i]),last=Math.min(hi,data.gaps[i+1]);
    if(last>first+.01)gaps.push(first,last);
  }
  if(hi<length)gaps.push(hi,length);
  return {...data,gaps,stops:data.stops.filter(keep),crossings:data.crossings.filter(keep)};
}

export function nearSouthJunction(x,z,extra=0){
  if(x<53-extra||x>406+extra||z< -1184-extra||z> -901+extra)return false;
  return southJunctions.some(({center:[a,b]})=>Math.abs(x-a)<34+extra&&Math.abs(z-b)<33+extra);
}
export const southGaps=[[11740.98,11793.2],[11862.5,11906.9],[12089.8,12139.6]];
export function onSouthCourse(d){
  return d.id==='bund-lujiazui'||!d.id&&d.sourceWayIds?.includes(1192341089);
}
export function southMainStop(id,s){
  return id==='bund-lujiazui' && southGaps.some(([l,h])=>s>=l-1&&s<=h+1);
}
export function southSignals(road,marks){
  if(road.id==='bund-lujiazui'){
    for(let i=marks.length-1;i>=0;i--)if(southMainStop(road.id,marks[i].s))marks.splice(i,1);
    for(const {race,phase,way} of arms.values())if(race && Math.abs(race)<road.length)
      marks.push({s:Math.abs(race),sign:Math.sign(race),phase,plan:0,way,nearSide:race<0});
    return;
  }
  const way=road.local&&road.data?.osmWays?.[0],a=arms.get(way);
  if(!a&&!interior.has(way)&&!leaving[way])return;
  for(let i=marks.length-1;i>=0;i--){
    const p=road.at(marks[i].s);
    if(nearSouthJunction(p.x,p.z))marks.splice(i,1);
  }
  if(!a||road.length<=a.back)return;
  const s=a.sign>0?road.length-a.back:a.back,p=road.horizontalPoint(s);
  const shift=way===10211620?3.05:0;
  if(Math.hypot(p.x-a.x-a.dz*shift,p.z-a.z+a.dx*shift)<2.3)
    marks.push({s,sign:a.sign,phase:a.phase,plan:0});
}
