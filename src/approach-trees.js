import ring from '../tools/surveys/ring-approach-crowns.json' with {type:'json'};
import yincheng from '../tools/surveys/yincheng-median-crowns.json' with {type:'json'};

// The CHM omits the continuous row in the shadow of the towers beside
// Central Green. Follow the visible band in the orthophoto, centred
// between the modelled walls. Spacing and crown dimensions are estimates.
const northMedian=[
  [348.6,-1536.1,6.2,5.1],[349.8,-1542,7.8,6.5],[351,-1547.9,8.3,7.2],
  [352.2,-1553.8,7.7,6.6],[353.4,-1559.7,8.1,6.9],[354.7,-1565.7,7.1,6.2],
  [356,-1571.7,7.3,5.9],[357.5,-1577.7,6.8,5.8],[359.1,-1583.8,7.4,6],
  [360.9,-1589.7,6.8,5.8],[362.9,-1595.5,7.1,5.9],[365.1,-1601.3,6.4,5.3],
  [367.4,-1606.9,6.9,5.5],[369.9,-1612.6,7.3,5.7],[372.6,-1618.2,6.4,5.4],
  [375.4,-1623.6,7.8,6.5],[378.5,-1629.1,7.2,5.7],[381.6,-1634.4,6.9,5.8],
  [385,-1639.7,7.2,5.8],[388.6,-1644.8,7.7,6.8],[392.4,-1649.8,6.8,5.7],
  [396.4,-1654.6,6.6,5.5],[400.5,-1659.2,6.2,5.1],[405.9,-1664.9,5.5,4.9],
];
export const yinchengTrees=[...yincheng,...northMedian];
export const approachTrees=[...ring,...yinchengTrees];
