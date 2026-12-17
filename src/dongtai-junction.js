// OSM crossing w1300193605 anchors the northern arm. Tangency points on
// the other corners follow the painted edges in Shanghai's 2026 imagery.
export const dongtaiApron=[
  [596,-986.6],[600,-987.4],[603,-990.8],[605.8,-998.4],[604.6,-1008.3],
  [603.1,-1012.2],[634.3,-1020.5],[636.5,-1011.3],[641,-1005.9],[648,-1002.9],
  [655,-1002.2],[664.8,-1004.3],[667,-992.2],[655.9,-984.3],[660,-976.5],
  [653.4,-974.6],[648,-970.4],[644.5,-965.9],[643.7,-960.5],[646.9,-949.1],
  [649.7,-942.5],[625,-935.5],[620.3,-949.1],[617,-954.8],[612.6,-958.5],
  [606.7,-960.8],[599.2,-959.6]];
// Each axis uses one simulated 68 second programme. Dimensions of the
// southern crossing are inferred where the tower shadow obscures the bars.
export const dongtaiCrossings=[
  [[603.89,-1007.85],[634.93,-1015.94],5.34],
  [[653.57,-1001.18],[661.27,-975.56],5.83],
  [[646.02,-946.81],[622.79,-939.61],4.34],
  [[606.47,-960.31],[601.54,-989.81],5.56]];
const southbound=1255166881,northbound=1192417731;
export function dongtaiStops(road){
  if(road.id==='bund-lujiazui' && road.length>11535)return [
    {s:11467.4,sign:1,phase:4,plan:0},{s:11531.8,sign:-1,phase:4,plan:0}];
  if(!road.local)return [];
  const id=road.data?.osmWays?.[0];
  if(id!==northbound&&id!==southbound)return [];
  const north=id===northbound,end=road.at(road.length);
  if(Math.hypot(end.x-(north?632.2:617.9),end.z+(north?971.6:984.4))>.3)return [];
  return [{s:road.length-(north?34.15:30.69),sign:1,phase:38,plan:0}];
}

// Move the old flat tile's poles onto the real kerb or the retaining wall
// between the surface lane and the mouth. The two street lamp catalogues
// use quarter-metre world positions, independent of OSM edge splitting.
const posts=[
 [631.75,-1001.75,636.4,-1015.18,.45],[640.75,-997.5,646.05,-1006.36,.45],
 [609,-996,601.8,-996,.45],[622,-992.75,630.69,-1024.8,.45],
 [603.25,-989.75,597.4,-989.38,.45],[635,-980,657.85,-1006.35,.45],
 [616.25,-977.25,596.64,-957.32,.45],[647.5,-968.75,653.02,-968.51,.45],
 [627.25,-965.25,609.29,-955.29,.45],[606.75,-963.75,603.1,-957.21,.45],
 [641,-960.25,646.85,-959,.45],[622.5,-953,617,-946,.45],
 [675.5,-1615.5,674.15,-1614.96],[687.75,-1589.5,686.45,-1588.87],
 [700.75,-1564.5,699.46,-1563.82],[713.5,-1540,712.26,-1539.46],
 [724.5,-1514.5,723.46,-1514.07],[735,-1488.5,734.04,-1488.1],
 [745.5,-1462.5,744.67,-1462.17],[703.25,-1611.25,704.35,-1611.76],
 [708,-1600.5,709.71,-1601.44],[777,-1455.5,777.79,-1456.37],
 [827.5,-1152,828.18,-1152.03,1.16],[828.75,-1125,829.11,-1125.05,1.16],
 [832.5,-1071,833.07,-1071.12],[827,-1072.5,826.87,-1053.9,.32]];
export function ringLamp(p){
  if(p.underDeck||p.y>1||p.x<590||p.x>834||p.z< -1617||p.z> -935)return p;
  const move=posts.find(row=>row[0]===p.x&&row[1]===p.z);
  return move?{...p,x:move[2],z:move[3],y:move[4]??.08}:p;
}
