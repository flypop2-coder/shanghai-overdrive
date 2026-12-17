// Dongtai Rd × Huayuan Shiqiao Rd. Three public arms, with a short
// pedestrian crossing of the forecourt access on the east side. Derived
// from Shanghai orthophotos (2021/24/25) in the local OSM frame.
// Offsets are measured from the last node of each arriving graph edge.
// Tapers, turn permissions and the 68 second programme are estimates.
export const huayuanArms={
  47279978:{end:[576.3,-1150.9],before:19.9,phase:41,turns:['straight','straight','right','right'],
    approach:[1,-12435,-12250,4,0],width:13.2},
  803292728:{end:[577.1,-1140.9],before:19.3,phase:7,turns:['left','left;right','right'],
    approach:[0,4750,5020,3,0],width:9.6},
  1192417722:{end:[591.6,-1147.5],before:24.4,phase:41,turns:['left','straight','straight']},
};
export const huayuanApron=[
  [559,-1138.18],[559,-1157.1],[563.9,-1158.6],[566.29,-1161.31],[568.6,-1165],
  [569.82,-1170.8],[595.28,-1170.8],[596.9,-1163.3],[599.5,-1160.3],[600.1,-1148.3],
  [598.13,-1144.38],[598.7,-1138.89],[601.83,-1124.74],[577.3,-1120.24],
  [574.7,-1128.77],[571.83,-1133.75],[566.42,-1137.21]];
export const huayuanCrossings=[
  [[568.25,-1165.52],[597.17,-1165.52],6.16],
  [[563.4,-1158.13],[562.79,-1137.97],6.3],
  [[575.08,-1125.51],[600.93,-1129.71],4.84],
  [[601.24,-1160],[602.96,-1148.97],5.28],
];
export function huayuanStop(road){
  const arm=road.local && huayuanArms[road.data?.osmWays?.[0]];
  if(!arm||road.length<arm.before)return;
  const end=road.horizontalPoint(road.length);
  if(Math.hypot(end.x-arm.end[0],end.z-arm.end[1])<.3)
    return {s:road.length-arm.before,sign:1,phase:arm.phase,plan:0};
}
// One way continues ten metres past the north approach routing node.
export function huayuanPaint(way,length,cuts){
  const arm=huayuanArms[way];
  if(arm){
    const stop=Math.round((length-arm.before-(way===47279978?10.03:0))*10);
    cuts[cuts.length-2]=stop/10;
    return stop;
  }
  if(way===8792644)cuts[1]=22;
  if(way===1192341091)cuts[1]=33.5;
  if(way===1255166881)cuts[1]=20;
}
const relocations=[
  [570.5,-1209.75,569.15,-1209.75],[570.5,-1182.25,569,-1182.25],
  [596.75,-1161.5,598.31,-1168.75],[582.25,-1158,583.81,-1183],
  [562,-1138.5,553,-1137.73],[575,-1126.25,573.25,-1120.82],
  [585.5,-1141.75,588.9,-1118.29],[600.25,-1135.25,601.99,-1136.36]];
export function huayuanLamp(p){
  if(p.x<550||p.x>602||p.z< -1212||p.z> -1124||p.y>1||p.underDeck)return p;
  const row=relocations.find(([x,z])=>x===p.x&&z===p.z);
  return row?{...p,x:row[2],z:row[3],y:.08}:p;
}
