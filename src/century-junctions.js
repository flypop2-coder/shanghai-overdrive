// Eastward exit of the northbound Ring slip. The service lane diverges
// before the main carriageway. Its right return is open at OSM 8836021698.
export const serviceMouth=[
  [847.1,-1214.7],[852.4,-1220.1],[858.65,-1224.27],[864.2,-1225.89],
  [872.28,-1226.68],[875.1,-1222.3],[861.2,-1218.99],[865.65,-1217.46],
  [864.31,-1213.46],[858.45,-1215.55],[855.63,-1215.98],[852.4,-1214.8],
  [850.45,-1212.37]];

// Surface intersection of Century Avenue and Lujiazui Ring Road. The
// ring underpass has its own collision deck several metres below. These
// coordinates combine the two mapped zebra ways with the visible paint on
// the 2024–26 SHYX images. The diagonal runs between two corner landings.
export const ringMouth={
  boundary:[
    [778.2,-1253.01],[783.11,-1265.94],[788.36,-1264.92],[793.04,-1266.41],
    [796.27,-1269.32],[799.72,-1274.85],[801.15,-1281.03],[800.45,-1289.84],
    [799.68,-1296.1],[810.05,-1297.69],[811.03,-1291.57],[815.56,-1286.51],
    [820.18,-1287.17],[822.39,-1291.1],[821.78,-1296.73],[831.72,-1298.89],
    [833.21,-1289.16],[835.04,-1281.84],[837.76,-1274.92],[841.32,-1268.12],
    [847.77,-1261.53],[856.32,-1255.34],[863.47,-1252.49],
    [858.91,-1239.86],[853.04,-1240.83],[864.92,-1236.89],[860.53,-1224.08],
    [854.23,-1225.94],[848.42,-1225.67],[844.96,-1223.55],[843.32,-1218.62],
    [844.58,-1208.38],[847.08,-1194.11],[848.19,-1180.94],[837.91,-1180.9],
    [834.97,-1205.73],[831.19,-1213.56],[826.28,-1214.59],[822.17,-1213.9],
    [820.88,-1205.73],[820.7,-1200.75],[811.14,-1200.72],[810.8,-1208.61],
    [808.13,-1220.58],[803.41,-1230.28],[797.83,-1239.11],[791.15,-1245.74],[786.13,-1249.42]],
  crossings:[
    [[795.4,-1287.26],[812.33,-1291.3],5.84],
    [[821.27,-1293.52],[836.21,-1296.96],5.7],
    [[789.85,-1268.76],[785.29,-1250.37],5.26],
    [[788.25,-1250.6],[853.21,-1266.42],9.63],
    [[857.64,-1265.91],[850.12,-1209.11],6.56],
    [[810.3,-1207.71],[848.36,-1205.17],6.12],
  ],
};

// Pudong South Road. Its two long crossings are skewed to both roads.
// The eastern service lane has a separate landing at the southeast tip.
export const pudongMouth={
  boundary:[
    [1159.39,-1134.99],[1163.74,-1148.46],[1167.4,-1148.27],[1170.26,-1148.67],
    [1171.01,-1151.4],[1161.13,-1168.1],[1174.16,-1175.62],[1182.63,-1162.28],
    [1187.05,-1157.7],[1192.79,-1155.39],[1198.09,-1156.17],
    [1206.8,-1151.62],[1209.15,-1152.51],[1216.84,-1149.61],[1220.75,-1146.92],
    [1225.56,-1141.23],[1234.89,-1131.12],[1244.36,-1124.7],[1262.17,-1118.04],
    [1256.75,-1102.08],[1269.02,-1095.23],[1263.54,-1080.54],
    [1260.84,-1083.26],[1256.57,-1083.47],[1256.05,-1080.53],
    [1268.12,-1076.34],[1266.19,-1070.96],[1258.46,-1073.48],
    [1254.28,-1072.71],[1251.7,-1069.07],[1253.94,-1060.1],
    [1240.63,-1052.54],[1231.28,-1058.12],[1225.21,-1067.19],
    [1216.94,-1076.62],[1208.36,-1084.38],[1199.45,-1089.43],
    [1185.1,-1094.45],[1187.44,-1100.56],[1194.85,-1098.49],
    [1194.36,-1102.24],[1187.25,-1107.83],[1177.7,-1112.11],
    [1179.84,-1121.44],[1175.03,-1127.72],[1169.52,-1131.49]],
  crossings:[
    [[1165.41,-1168.1],[1217.06,-1154.64],6.5],
    [[1170.44,-1154.74],[1195.49,-1098.18],6.64],
    [[1226.24,-1139.97],[1267.31,-1066.32],6.85],
    [[1211.68,-1082.74],[1263.77,-1064.88],6.04],
  ],
};

export const centuryJunctions=[ringMouth,pudongMouth];

export const ringOpening=[11050.2,11153.2];
export const southOpening=[10600.1,10716.6];
export const centuryCuts=[...southOpening,...ringOpening];
export function onRingCourse(data,s){
  return data.id==='bund-lujiazui'&&
    (s>=ringOpening[0]&&s<ringOpening[1]||s>=southOpening[0]&&s<southOpening[1]);
}
// Parameterisation of the five groups of incoming lanes. These positions
// and the phase programme are game estimates. Keep the bar, lanterns and
// the stop used by traffic in one coordinate system.
export const ringArms=[
  {way:964451993,s:135.6,x:776.73,z:-1261.16,dx:.93086,dz:.36538,width:13.2,phase:8,
    lanes:['left','through-left','straight','straight']},
  {way:1192417702,s:112.5,x:804.60,z:-1298.63,dx:.15155,dz:.98845,width:9.9,phase:42,
    lanes:['left','through-left','straight']},
  {way:666886089,s:15.79,x:841.24,z:-1197.46,dx:-.11863,dz:-.99294,width:9.9,phase:42,
    lanes:['straight','straight','straight'],mast:-5.89},
  {way:167052883,s:15.77,x:844.57,z:-1197.53,dx:.1867,dz:-.98241,width:6.6,phase:42,
    lanes:['right','right']},
  {way:167052885,s:45.97,main:11049.3,x:866.69,z:-1243.96,dx:-.96949,dz:-.24513,width:13.1,phase:8,
    lanes:['left','left','left','left']},
];
export const pudongArms=[
  {way:1123874586,s:315.8,x:1175.7,z:-1120.875,dx:.9363,dz:.3511,width:13.2,phase:7,
    lanes:['left','straight','straight','through-right']},
  {way:166602809,s:346.1,x:1182.422,z:-1107.231,dx:.9458,dz:.3247,width:3.8,phase:7,
    lanes:['through-right']},
  {way:49233715,s:418.6,x:1165.947,z:-1177.969,dx:.4596,dz:.8881,width:14.5,phase:41,
    lanes:['left','straight','straight','through-right']},
  {way:1192417724,s:273,x:1252.709,z:-1112.531,dx:-.9331,dz:-.3597,width:13.2,phase:7,mast:9.53,
    lanes:['left','straight','straight','through-right']},
  {way:1262057001,s:265.6,x:1248.981,z:-1130.175,dx:-.9272,dz:-.3745,width:3.8,phase:7,mast:4.83,
    lanes:['through-right']},
  {way:666886091,s:41.7,main:10598.96,x:1258.638,z:-1057.821,dx:-.4955,dz:-.8686,width:11.2,phase:41,mast:7.55,
    lanes:['left','straight','through-right']},
];
export const nearRingSignal=(x,z)=>x>767&&x<882&&z>-1308&&z< -1186||
  x>1150&&x<1271&&z> -1188&&z< -1049;
const arms=new Map([...ringArms,...pudongArms].map(a=>[a.way,a]));
const outgoing=new Set([1217052984,1217052985,1262056995,1262056991,1217052982]);

export function centurySignals(road,stops,plan,southPlan){
  if(road.id==='bund-lujiazui'){
    // The raw survey also contains the far-side zebra nodes. They are
    // exits, not a second stop in the middle of the turn. Negative s
    // direction refers to the parallel carriageway on the race profile.
    for(let i=stops.length-1;i>=0;i--){
      const s=stops[i].s;
      if(s>=10595&&s<10724||s>=11048&&s<11157)stops.splice(i,1);
    }
    for(const [s,sign,phase,p]of [[10598.96,1,41,southPlan],[10717.16,-1,7,southPlan],[11049.3,1,8,plan],[11154.41,-1,42,plan]])
      stops.push({s,sign,phase,plan:p,nearSide:true});
    return;
  }
  if(!road.local)return;
  const way=road.data.osmWays?.[0];
  if(outgoing.has(way)){
    for(let i=stops.length-1;i>=0;i--){
      const p=road.at(stops[i].s);
      if(nearRingSignal(p.x,p.z))stops.splice(i,1);
    }
    return;
  }
  const arm=arms.get(way);
  if(!arm||road.length<arm.s)return;
  const p=road.at(arm.s);
  if(Math.hypot(p.x-arm.x,p.z-arm.z)>1.5)return;
  for(let i=stops.length-1;i>=0;i--)if(Math.abs(stops[i].s-arm.s)<18)stops.splice(i,1);
  stops.push({s:arm.s,sign:1,phase:arm.phase,plan:ringArms.includes(arm)?plan:southPlan,nearSide:true});
}

// Footway extents before clipping to the vehicle lanes.
const north=[
  [[811.42,-1294.73],[821.18,-1297.19],[822.52,-1290.51],[812.56,-1287.87]],
  [[832.39,-1301.1],[842.02,-1303.1],[855.67,-1282.21],[863.22,-1273.15],
   [861.69,-1257.2],[849.82,-1263.17],[839.08,-1275.42],[833.08,-1290.62]],
  [[850.77,-1221.06],[856.67,-1218.05],[855.4,-1203.37],[847.32,-1204.31]],
];
const south=[
  [[1156.6,-1175.12],[1163.71,-1179.48],[1179.21,-1155.34],[1171.75,-1147.82],[1164.17,-1157.07]],
  [[1205.91,-1164.09],[1224.47,-1162.14],[1236.91,-1139.66],[1227.56,-1135.07],
   [1216.99,-1145.56],[1205.1,-1151.31]],
  [[1258.42,-1074.64],[1265.21,-1077.05],[1278.64,-1060.66],[1272.22,-1056.43],[1260.28,-1064.88]],
  [[1184.91,-1105.72],[1199.54,-1100.47],[1216.53,-1083.66],[1210.14,-1076.25],[1190.22,-1086.49]],
];
export const centuryLandings=[north,south];
