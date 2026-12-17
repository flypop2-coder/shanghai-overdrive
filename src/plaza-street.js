import {platforms} from './tower-sites.js';
import {roadName} from './lujiazui-footway.js';
import {cream,steel,slate,white,ink,stone,drive} from './plaza-details.js';
import {frame} from './pujiang-detail.js';

// Waiting areas and street furniture. The service list is a selection,
// not a time-dependent route or arrival board.
export function busBoard(k,{at:f},label,left=1,rise=0){
  k.floor(f.rect(-6,-.71,6.8,.74),.169+rise,stone);
  k.beam(f(-6,.69*left),f(6.8,.69*left),.167+rise,.1,.036,cream);
  k.bench(f(1.88,-.2*left),f(4.46,-.2*left),.17+rise);
  for(const v of [-.69,.69]){
    k.tube(f(v,0),f(v,0),.13+rise,3.21+rise,.064,slate);
    k.tube(f(v,0),f(v,0),.13+rise,.33+rise,.103,steel);
  }
  k.beam(f(-.79,0),f(.79,0),.61+rise,.16,2.55,slate);
  for(const s of [-1,1]){
    const a=(u,d=.099)=>f(u*s,d*s);
    k.face(k.solid,a(-.72),a(.72),.71+rise,1.96,white);
    k.face(k.solid,a(-.735),a(.735),2.68+rise,.4,0x195982);
    k.sign(a(-.668,.111),a(.668,.111),2.766+rise,.201,label);
    k.sign(a(-.666,.111),a(.666,.111),2.35+rise,.184,label+1,ink);
    for(let j=0;j<3;j++){
      const y=rise+2.12-.47*j,col=[0x4b8987,0x296293,0xa55035][j];
      k.beam(a(-.612,.116),a(.609,.116),y,.012,.022,col);
      for(let v=-.51;v<.6;v+=.111)k.beam(a(v-.012,.119),a(v+.012,.119),y-.185,.012,.208,col);
    }
  }
}
function gardenCorner(k,plants){
  // Keep both landing pads behind the stripes. The southeast pad
  // bridges the two angled kerbs on the way to Shanghai Tower.
  k.floor([[354.12,-1145.21],[359.86,-1148.97],[366.71,-1155.96],
    [369.53,-1162.58],[376.81,-1160.82],[383.21,-1136.58],[355.4,-1137.63]],.121,stone);
  k.floor([[357.26,-1213.52],[360.13,-1204.91],[364.48,-1198.37],[370.94,-1191.36],
    [380.19,-1188.13],[376.9,-1181.11],[370.95,-1181.19],[370.23,-1189.14],
    [362.27,-1196.17],[356.04,-1207.19]],.131,stone);
  roadName(k,[358.73,-1144.23],[359.5,-1139.67],25);
  roadName(k,[378.21,-1185.21],[382.99,-1184.52],17);
  // Where the two one-way carriageways separate, continue the low
  // planted dividers, with the crossings kept clear at their ends.
  const island=[[336.44,-1140.33],[337.19,-1142.24],[340.15,-1142.52],[341.17,-1141.2],
    [345.34,-1107.36],[344.77,-1103.98],[342.31,-1106.75]];
  k.block(island,.031,.17,0xb5b0aa);
  k.floor(island,.206,0x57673a,k.solid);
  for(let s=0;s<29;s+=1.13){
    plants.leaf([338.98+s*.145,-1138.03+s],.62,.848,.53,0x4c793c);
    if(s<22)plants.leaf([337.95+s*.157,-1138.03+s],.56,.714,.47,0x719042);
  }
  const median=frame([374.22,-1171.44],[452.27,-1161.3]);
  for(const [l,r]of [[0,31.83],[36.18,median.lengthM]]){
    k.beam(median(l),median(r),.06,.92,.18,0xb2aea1);
    for(let j=l+.56;j<r;j+=1.14)plants.leaf(median(j),.54,.59,.387,0x4d7039);
  }
}
export function plazaStreet({k,plants}){
  gardenCorner(k,plants);
  // The street tiles clip their ground at former building and path
  // perimeters. Follow the three non-parallel kerbs around these voids.
  for(const ring of [
    [[369.99,-1181.31],[370.37,-1193.64],[387,-1188.2],[410,-1188.2],[416,-1187.9],[478,-1182.13],[530.8,-1177.4],[558.16,-1177.49],[558.2,-1156.74],
     [516.7,-1161.55],[424.73,-1173.57],[415.5,-1174.86],[373,-1180.93]],
    [[368.7,-1162.98],[455.18,-1153.11],[474.52,-1150.6],[502.08,-1145.79],[554.32,-1138.96],
     [559.73,-1136.88],[560,-1120.05],[444.62,-1134.3],[369.93,-1140.51]],
    [[354.4,-1145.38],[369.8,-1148.29],[383,-1001.6],[369.98,-1003.14],[367.16,-1024.2],
     [355.8,-1123.18]],
  ])k.floor(ring,.113,0xb9b8b1);
  const seams=[
    [[425,-1173.67],[516.8,-1161.57]],[[516.8,-1161.57],[557.1,-1156.84]],
    [[368.7,-1162.99],[455.19,-1153.04]],[[455.19,-1153.04],[474.52,-1150.53]],
    [[474.52,-1150.53],[502.08,-1145.73]],[[502.08,-1145.73],[554.3,-1138.89]],
    [[354.36,-1145.48],[355.93,-1123.21]],[[355.93,-1123.21],[367.28,-1024.26]]];
  for(const [a,b] of seams){
    const f=frame(a,b);
    for(let s=0;s<f.lengthM-.02;s+=1.28)
      k.beam(f(s),f(Math.min(f.lengthM,s+1.255)),.058,.212,.077,0xd0cabc);
  }
  platforms.forEach((stop,i)=>busBoard(k,stop,19+i*2,i===2?-1:1));
  roadName(k,[567.28,-1180.5],[567.28,-1176.35],15);
  roadName(k,[549.23,-1160.61],[554.26,-1160],17);
  roadName(k,[604.1,-1126.75],[604.81,-1123.5],15);
  // The short crossing at the SWFC forecourt carries no through traffic.
  drive(k,[[598.85,-1154],[611.4,-1155.56],[620.4,-1157.8],[624.6,-1161.23],[625.8,-1165]],10.44,.176);
  const f=frame([458,-1161.31],[555.36,-1148.77]);
  for(const [l,r] of [[.2,50.8],[65.6,95.2]]){
    k.beam(f(l),f(r),.065,.91,.19,0xaea798);
    for(let j=l+.53;j<r;j+=1.11)plants.leaf(f(j),.49,.578,.37,0x566d38);
  }
  // Widened walk at the NW corner. Two paved landings lead away from
  // the zebras. A low planting bed wraps the edge of the Jin Mao plot.
  k.floor([[530,-1178],[569.59,-1183],[569.5,-1171],[568.13,-1165.52],[565.54,-1161.46],
    [561.85,-1159.22],[557.82,-1157.4],[530,-1160.73]],.139,stone);
  const bed=[[525,-1173],[545,-1172],[556,-1173.85],[560.2,-1177.61],[561,-1194],[563.3,-1194],
    [563.04,-1175.66],[558.8,-1169.52],[548,-1167.92],[525,-1168.66]];
  k.block(bed,.142,.18,0x87816f);k.floor(bed,.336,0x648443,k.solid);
  for(const [a,b]of [[[526,-1169.64],[553,-1169]],[[561.26,-1176.3],[562.21,-1193]]]){
    const row=frame(a,b);
    for(let i=0;i<row.lengthM;i+=1.62){
      plants.leaf(row(i),.74,.976,.65,0x496433);
      for(let j=0;j<4;j++)plants.bloom(row(i+.33*j,.73),.78,.157,0xdf4f4c);
    }
  }
}
