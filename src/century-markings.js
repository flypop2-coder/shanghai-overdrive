import {linear,flat,WHITE} from './city-geometry.js';
import {mix,frame,pt,len} from './pujiang-detail.js';
import {forkGore,serviceGore,recoveryGore,mergeGore} from './century-fork.js';

// The inner and outer OSM ways partially share the same pavement on
// approach. Keep a single set of lane dividers before the painted vee.
export function duplicateCenturyStripe(way,x,z){
  if(way===1192417702&&z> -1298.52)return true;
  if(way===964451993&&x>776.72)return true;
  if(way===666886089&&z< -1197.42)return true;
  if(way===167052883&&z> -1219.5)return true;
  if(way===1196008695||way===1217052980||way===1192417701||way===967985515)return true;
  if(way===1232879430&&x>405.5)return true;
  if(way===1232879431)return true;
  if(way===1192417730&&x>486&&x<532&&z< -1381+.21*(x-486))return true;
  if(way===40784645&&x<530&&z> -1374+.17*(x-501))return true;
  if(way===8792644&&x>615&&z< -1312)return true;
  return false;
}
const white=linear(0xdcdcd2);
function bar(batch,a,b,w,h,tone=white){
  if(len(a,b)<.015)return;
  const f=frame(a,b),end=f.lengthM;
  batch.quad(pt(f(0,-w/2),h),pt(f(end,-w/2),h),pt(f(end,w/2),h),pt(f(0,w/2),h),tone);
}
function gore(asphalt,paint,[nose,left,right],y,count){
  flat(asphalt,[nose,left,right],y-.004,WHITE);
  for(const target of [left,right])bar(paint,nose,target,.163,y+.024);
  const span=len(nose,left),step=2.2/span;
  for(let i=1;i<=count;i++){
    const t=(i+.17)/(count+.45);
    const a=mix(nose,left,t),b=mix(nose,right,t);
    const tip=mix(nose,mix(left,right,.5),Math.min(.999,t+step*t*.55));
    bar(paint,a,tip,.278,y+.025);
    bar(paint,b,tip,.278,y+.025);
  }
}
function strip(paint,points,h,width=.16,tone=white){
  for(let i=1;i<points.length;i++)bar(paint,points[i-1],points[i],width,h,tone);
}
export function centuryMarkings(way,asphalt,paint,y,first){
  if(way!==1192417730||!first)return;
  gore(asphalt,paint,forkGore,y,16);
  gore(asphalt,paint,serviceGore,y,6);
  gore(asphalt,paint,recoveryGore,y,4);
  gore(asphalt,paint,mergeGore,y,10);
  // Edge lines run up to the island noses. Stop them before the
  // pedestrian crossings at either end and before the Dongtai mouth.
  const kerb=linear(0xe5ba56);
  strip(paint,[[538.6,-1366.9],[553,-1367.11],[583,-1367.51],[612,-1368.25],
    [634,-1369.2],[655,-1371.55],[675,-1374.13],[694,-1377.5],[718,-1383.4],[736,-1388.83]],y+.021,.143);
  strip(paint,[[537.5,-1363.44],[574,-1348.02],[611,-1332.86],[647,-1318.06],
    [689,-1301.56],[741,-1281.12],[774,-1268.1]],y+.021,.148,kerb);
  strip(paint,[[439.65,-1388.57],[476,-1373.48],[534,-1350.13],[598.9,-1323.55]],y+.022);
  strip(paint,[[439.76,-1387.08],[452,-1379.37],[519.9,-1350.23],[563,-1334.53],[569,-1333.99],[575,-1330.51],[598.54,-1322.94]],y+.022);
  strip(paint,[[432,-1391.8],[475,-1374.67],[524,-1354.91],[598.4,-1324.52]],y+.02,.094);
}
