import {huayuanNorth} from './huayuan-pavement.js';
import {groundRise,streetGradeEdges} from './street-elevation.js';
import {joinedEdges} from './street-plan.js';
import {frame,circle,edges,mix,len} from './pujiang-detail.js';
import {ifcDrives,ifcFootways,ifcPlot,turningCentre,turningLoop,southPaths,southBeds} from './ifc-precinct.js';
import {mark} from './ifc-frontages.js';
import {bollards,loop,silver,steel} from './plaza-details.js';

function island({k,plants},points,tone=0x5b743c){
  k.block(points,.095,.214,tone,k.foliage);
  loop(k,points,.138,.178,.174,0xbab4a3);
  edges(points,(a,b)=>{
    const n=Math.ceil(len(a,b)/.85);
    for(let j=0;j<n;j++){
      const p=mix(a,b,j/n);
      plants.leaf(p,.42,.46,.32,j%3?0x3b5f29:0x4b6926);
      if(j%5===0)plants.bloom(p,.733,.11,0xd77491);
    }
  });
}

// OSM models the last few metres of a drop-off and the main road with
// a shared centre-line node. Trim the visual driveway at the outside
// edge of the through road, retaining the measured interior vertices.
const driveAprons={
  166128034:[0,[27.92,-1439.79]],
  964451995:[0,[29.81,-1344.66]],
  964446772:[0,[295.97,-1365.39]],
  964446773:[-1,[295.85,-1309.59]],
  964446768:[-1,[33.3,-1298.23]],
  964446778:[-1,[310.19,-1223.86]],
};
function insideKerb(id){
  const line=ifcPlot[id],end=driveAprons[id];
  return end?line.with(...end):line;
}
function dropoff({k}){
  for(const id of ifcDrives){
    const width=id===964446766?7.47:id===964446770?6.35:id===803292727?6.18:id===166128034?6.27:5.94;
    const source=insideKerb(id),grade=id===803292727;
    // Drape the Residence drive over the same raised approach as the
    // main street. Finish just inside the public shoulder, not on its lane.
    const line=grade?streetGradeEdges(joinedEdges([...source.slice(0,-2),[235.04,-1197.38]],width)).map(e=>e.p):source;
    const y=.122+ifcDrives.indexOf(id)*.002;
    const level=delta=>grade?([x,z])=>y+groundRise(x,z)+delta:y+delta;
    const ends=k.ribbon(line,width+.39,level(-.013),0xbeb7a9);
    k.ribbon(line,width,level(0),0x727576);
    for(let j=1;j<ends.length;j++){
      for(const side of ['left','right']){
        const a=ends[j-1][side],b=ends[j][side];
        if(grade&&a[1]>-1217)continue;
        if(id===964446766&&side==='right')continue;
        if(id===166128034&&j===1||id===964446770&&j===1)continue;
        k.beam(a,b,y,.12,.026,0xe3dbc4);
      }
    }
  }
  for(const id of ifcFootways){
    const path=insideKerb(id);
    k.ribbon(id===964446768?[mix(path[0],path[1],.78),...path.slice(1)]:path,
      id===964446768?3.56:2.47,.152,0xdfd9cf);
  }
  const hotel=circle([83.69,-1346.17],9.74,44);
  k.block(hotel,.14,.38,0x857d70);
  loop(k,hotel,.43,.24,.18,0xd0c9b6);
  k.floor(circle([83.69,-1346.17],9.42,44),.53,0x526b45,k.foliage);
  for(let i=0;i<38;i++){
    const a=i*Math.PI/19,p=[83.69+9.58*Math.cos(a),-1346.17+9.58*Math.sin(a)];
    k.box(p,.48,.21,.21,.08,0xf7deb1);
  }
  const g=frame([51,-1373],[101,-1374.74]);
  k.floor([g(3,1),g(49,1),g(49,10.7),g(3,10.7)],.149);
  for(let s=6;s<48;s+=1.63)k.beam(g(s,1.3),g(s,10.7),.15,.034,.012,0xada395);
  bollards(k,g(5,6.43),g(17,6.43),6);
  bollards(k,g(35,6.43),g(46,6.43),5);
}

function residenceCourt({k,plants,walls}){
  // Join the open end of w803292727. Use concentric paving so the rings
  // meet cleanly even at the throat of the driveway.
  const p=turningCentre,disc=(r,y,col,batch)=>k.floor(circle(p,r,48),y,col,batch);
  disc(13.12,.109,0xdcd3c2);
  disc(12.85,.118,0x727576);
  for(const [d,col] of [[12.27,0xaca697],[12.12,0x727576],[7.45,0xaca697],[7.25,0x727576]])
    loop(k,circle(p,d,48),.119,.089,.005,col);
  for(let i=0;i<48;i++){
    const t=i*Math.PI/24;
    if(t<.64||t>5.93)continue;
    const end=frame(p,turningLoop[i]);
    k.beam(end(7.49),end(12.09),.119,.025,.006,0x939389);
  }
  const kerb=circle(p,6.35,48);
  walls.push({ring:kerb,height:.69});
  k.block(kerb,.115,.213,0x807b71);
  loop(k,kerb,.28,.284,.14,0xe0d5bd);
  disc(6.13,.39,0x394d42,k.solid);
  disc(4.89,.4,0x1d3334,k.solid);
  disc(2.82,.41,0xd0c6b4,k.solid);
  disc(2.33,.42,0x445b40,k.solid);
  for(const [r,h,v]of [[5.58,.67,.51],[2.07,.63,.44],[1.47,.78,.53],[.59,.88,.74]]){
    for(const [i,q] of circle(p,r,Math.ceil(r*8)).entries()){
      plants.leaf(q,h,v,v*.94,i%3?0x38502b:0x5c6a36);
      if(i%2===1)plants.bloom(q,h+.79*v,.114,i%4===1?0xe7c498:0xad3940);
    }
  }
  for(const q of circle(p,6.28,16)){
    k.tube(q,q,.413,.451,.094,0xffdaa4,k.lights,8);
  }
  for(const path of southPaths)k.ribbon(path,2.85,.146,0xd9d4ca);
  // Low retaining edge and hedge where the garden drops to the plaza.
  const line=[[166.11,-1297],[168.33,-1284.42],[168.87,-1250.39],[176.84,-1250.49],[201.77,-1250.62]];
  for(let j=1;j<line.length;j++){
    const a=line[j-1],b=line[j];
    k.beam(a,b,.09,.44,.67,0x7b7773);
    k.beam(a,b,.76,.56,.09,0xd7d0bc);
    for(let s=.24;s<len(a,b);s+=.73)
      plants.leaf(mix(a,b,s/len(a,b)),1.15,.55,.51,0x3d582f);
  }
}

export function ifcGardens(ctx){
  const {k,plants}=ctx;
  // No new surface across the sunken Apple court, either subway stair
  // or the service traffic on the southbound Yincheng frontage road.
  let base=.088;
  for(const ring of [
    [[38,-1457],[87,-1458],[110,-1452],[140,-1475],[145,-1496],[166,-1491],
      [280,-1439],[295,-1422],[291,-1371],[278,-1332],[166,-1331],[39,-1387]],
    [[40,-1387],[217,-1388],[248,-1277],[275,-1233],[285,-1228],[277,-1204],
      [240,-1209],[228,-1247],[186,-1282],[177,-1293],[54,-1289]],
    [[155,-1296],[214,-1282],[251,-1231],[251,-1200],[217,-1197],
      [196,-1190],[165,-1180],[145,-1221],[165,-1249]],
    [[244,-1419],[292,-1403],[293,-1356],[298,-1316],[302,-1279],[308,-1212],
      [283,-1200],[236,-1201],[213,-1251],[212,-1372]]])
    k.floor(ring,base+=.003,0xddd4c6);
  dropoff(ctx);
  residenceCourt(ctx);huayuanNorth(ctx);
  const plots=[
    [[273.4,-1336.1],[275.6,-1349.7],[280.3,-1361.3],[282.4,-1360.8],
     [283.5,-1343.3],[282.8,-1334.8],[280.9,-1332.5],[276.7,-1332.7]],
    [[273.9,-1318.7],[284.3,-1309.2],[293.5,-1305.3],[282,-1304.6],[272.9,-1313.1]],
    [[285.3,-1296.3],[296.2,-1298.4],[299.6,-1273.2],[297.6,-1269.4],[288.5,-1272.3],[281.1,-1282.4]],
    [[250.9,-1214.4],[275.3,-1212],[288.7,-1214],[298.4,-1218.6],[305,-1218.2],
     [305.4,-1209.2],[296.3,-1203.2],[266.5,-1200.3],[247.5,-1205]],
    ...southBeds,
    [[112.8,-1309.5],[170.2,-1311],[167,-1307.8],[161,-1306],[113.7,-1304.5]],
    [[118.8,-1468],[127,-1479.3],[135.6,-1483.9],[127.3,-1464.2],[117.6,-1456.2]],
    [[244,-1440.1],[246.7,-1448.2],[273.1,-1435.2],[278.3,-1428.3],[273.1,-1421.7]],
    [[292.6,-1422.9],[295.2,-1420.4],[293,-1402.3],[291.3,-1405.3]]];
  for(const points of plots)island(ctx,points);
  // The name wall faces west across the stair, outside the circular lip.
  const sign=frame([76.17,-1467.23],[66.69,-1474.73]);
  const wall=[sign(0),sign(10.6),sign(10.6,-1.55),sign(0,-1.55)];
  k.block(wall,.13,4.28,0x223e2c,k.foliage);
  edges(wall,(a,b)=>k.face(k.walls,a,b,.14,4.29,steel));
  for(let i=0;i<14;i++)plants.leaf(sign(.4+i*.75,-.69),4.34,.668,.327,0x31542c);
  mark(k,sign,5.36,2.64,1.58,.078);
  for(const [x,z]of [[123,-1463],[130,-1475],[116,-1481],[74,-1464],[65,-1469],
        [61,-1475],[246,-1443],[266,-1432],[280,-1351],[208,-1257],[244,-1206]]){
    const p=[x,z];
    k.tube(p,p,.135,2.21,.105,0x665442);
    plants.leaf(p,2.82,1.42,1.32,0x375b31);
  }
  for(const [x,z] of [[278,-1321],[283,-1328],[287,-1305],[280,-1217],[270,-1216],
       [211,-1261],[206,-1263],[62,-1365],[96,-1366],[127,-1449],[54,-1444]]){
    const p=[x,z];
    k.tube(p,p,.13,.83,.086,0x5a574f);
    k.tube(p,p,.81,.97,.083,0xffe9ba,k.lights);
    k.tube(p,p,.97,1.01,.11,silver);
  }
  k.ribbon([[303.686,-1223.49],[301,-1257],[296,-1273]],1.92,.174,0xe5e1d2);
  for(let j=0;j<3;j++){
    const f=frame([272,-1300],[287,-1285]),s=j*4.34;
    k.bench(f(s,3),f(s+2.61,3),.11);
  }
}
