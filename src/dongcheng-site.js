import {axis} from './river-culture-sites.js';

// OSM w965047362, w1573403796, w164901930, w1573403814 and w164901940.
// Both local v axes face the ring, but the two street fronts differ by 45°.
export const huaneng=axis(689.222,-1702.184,34.212,53.707);
export const finance=axis(772.318,-1635,-14.691,62.847);
export const energyId=1573403796,energyBase=164901930,financeId=1573403814,financeBase=164901940;
export const energyRoof=188,financeRoof=212,energySkirt=23.85,financeSkirt=16.24;
export const dongchengSite={id:'dongcheng-east',name:'陆家嘴 · 东城路天桥与世界金融大厦',
  bounds:[627,-1756,826,-1463],radius:4200,shoreScene:'dongcheng',replaceIds:[energyId,energyBase,financeId,financeBase]};
export const energyFoot=huaneng.rect(17.12,-61.21,53.93,-24.19);
export const energyWing=huaneng.path([[17.12,-32.88],[17.12,-24.19],[53.93,-24.19],[53.93,-53.99],
  [63.68,-53.99],[63.68,0],[0,0],[0,-32.88]]);
export const financeFoot=finance.path([[0,0],[8.02,.74],[14.58,6.93],[22.4,10.36],[31.63,12.64],[43,10.89],
  [50.42,6.81],[55.11,1.27],[64.54,0],[61.1,-10.36],[52.64,-16.41],[43.79,-20.46],[32.87,-22.35],
  [21.43,-21.13],[13.51,-18.35],[8.17,-15.41],[2.68,-9.27]]);
export const financeWing=finance.path([[0,0],[-19.76,-16.21],[-11.55,-25.39],[1.34,-33.26],[16.75,-38.23],
  [27.59,-39.07],[43.06,-39.2],[51,-37.86],[61.94,-32.95],[70.89,-25.02],[79.89,-12.81],[64.54,0],
  [61.1,-10.36],[52.64,-16.41],[43.79,-20.46],[32.87,-22.35],[21.43,-21.13],[13.51,-18.35],[8.17,-15.41],[2.68,-9.27]]);

// Original landings and intermediate survey points of w166332796.
// The last node of the existing ground trail is underneath the west landing.
export const spanY=6.48;
export const highRoute=[[672.867,-1620.823],[689.146,-1621.168],[704.959,-1623.725],
  [714.905,-1627.039],[726.125,-1631.887],[735.053,-1636.979]];
export const parkToe=[661.523,-1642.939],eastToe=[749.24,-1647.776];
export const crossing=[parkToe,...highRoute,eastToe];
export const parkAccess=[[630.4,-1614.3],[637.9,-1614],[636.2,-1620.1],[633.4,-1623.6],[630.4,-1631.3],
  [631.6,-1637.1],[641.2,-1640.8],[653.1,-1645.8],[659.7,-1646.1],parkToe];
export const pavement=[[659.73,-1723.2],[663.007,-1718.007],[691.998,-1672.718],[698.864,-1661.998],
  [715.675,-1635.734],[724.48,-1620.133],[733.836,-1599.851],[765.082,-1532.234],[788.511,-1479.494],[794.986,-1464.939]];
export const eastCorner=[pavement[4],[719.28,-1631.84],[722.66,-1632.53],[727.82,-1635.64],[733.03,-1639.93],
  [746.57,-1650.22],[749.38,-1651.41],[751.998,-1649.389]];
export const eastLink=[eastToe,eastCorner.at(-1),[754.765,-1650.034],[758.074,-1649.355],[760.613,-1647.899]];
export const platform=[769.864,-1660.308];
export const busWalk=[eastLink[2],[763.15,-1656.19],[769.34,-1661.22],[776.11,-1666.07],[793.15,-1678.57]];
export const energyLoop=[[786.923,-1696.702],[774.01,-1688.674],[777.88,-1682.781],[778.384,-1679],[776.368,-1676.22],
 [726.391,-1643.584],[722.35,-1642.15],[719.155,-1643.751],[705.225,-1666.335],[698.74,-1676.854],
 [683.146,-1702.129],[682.899,-1705.909],[685.504,-1709.356],[736.318,-1739.813],[739.77,-1740.068],
 [742.546,-1737.789],[745.912,-1732.496],[759.091,-1740.647]];
export const energyBack=[energyLoop[16],[750.914,-1724.69],[771.576,-1692.477],energyLoop[1]];
export const financeLoop=[[771.072,-1535.77],[744.334,-1593.413],[742.432,-1599.651],[742.28,-1606.468],
  [743.602,-1612.272],[746.682,-1618.065],[750.533,-1623.636],[755.259,-1628.629],[764.426,-1636.557],[804.267,-1664.567]];
export const bankPath=[pavement[6],financeLoop[3],finance(32,18),finance(32,13.35)];
export const energyPath=huaneng.path([[32.45,13.5],[32.45,5.6],[32.45,0],[32.45,-11.5]]);
export const accessWays=new Set([166332792,166332794,166332796,965030368,965047361,965047376,965047377]);
export const parkBypass=[[653.1,-1645.8],[658.37,-1641.77],[663.45,-1631.51],[668.7,-1621.21],[661.4,-1621.2]];
export const toSpan=[...eastCorner,eastToe];
export const toBank=[eastLink[2],...eastLink.slice(3),...financeLoop.slice(3,9).reverse(),...bankPath.slice(2)];
export const walkLines=[pavement,crossing,eastCorner,eastLink,busWalk,energyPath,bankPath,
  [pavement[2],energyLoop[9]],[pavement[3],energyLoop[8]],parkBypass,toBank];
export const dongchengLabels=[['华能联合大厦',huaneng(35,-43)],['世界金融大厦',finance(32,-7)],['东城路天桥',highRoute[2]],
  ['东城路陆家嘴环路站',platform]];
export const dongchengStops=[
 {id:'dongcheng-span',district:'浦东 · 陆家嘴',name:'陆家嘴 · 东城路天桥（步行出发）',
  center:[689.146,-1621.168],heading:Math.atan2(26,-5.87),orbitDistance:3.08,orbitY:.18,level:spanY,
  street:'东城路',arrival:{way:1192341085,point:[752.976,-1642.032]},launch:'从东城路天桥出发',
  via:'沿弧形天桥往东城路下桥，向西返回陆家嘴中心绿地'},
 {id:'huaneng-union',district:'浦东 · 陆家嘴',name:'陆家嘴 · 华能联合大厦（步行出发）',
  center:huaneng(32.45,12.42),heading:Math.atan2(53.707,-34.212),orbitDistance:3.1,orbitY:.23,level:.19,
  street:'陆家嘴环路',arrival:{way:1298040499,point:[682.11,-1674.58]},launch:'从华能联合大厦出发',
  via:'从陆家嘴环路958号走进门厅，出门向左沿人行道前往东城路天桥'},
 {id:'world-finance-tower',district:'浦东 · 陆家嘴',name:'陆家嘴 · 世界金融大厦（步行出发）',
  center:finance(32.1,18.09),heading:Math.atan2(62.847,14.691),orbitDistance:2.98,orbitY:.2,level:.17,
  street:'陆家嘴环路',arrival:{way:666886088,point:[743.99,-1561.995]},launch:'从世界金融大厦出发',
  via:'从陆家嘴环路900号门前沿弧形车道向北到东城路，过街前往公交站和天桥'}];
export function dongchengLocation(x,z,y){
  if(x<644||x>825||z< -1756||z> -1505)return '';
  if((y==null||y>.32)&&x>658&&x<752&&z> -1651&&z< -1616){
    for(let i=1;i<crossing.length;i++){
      const [a,b]=crossing[i-1],u=crossing[i][0]-a,v=crossing[i][1]-b;
      const s=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v)));
      if(Math.hypot(a+s*u-x,b+s*v-z)<2.95)return '陆家嘴环路 · 东城路天桥';
    }
  }
  if(Math.hypot(x-platform[0],z-platform[1])<6.5)return '东城路陆家嘴环路站';
  const [a,b]=huaneng.local(x,z),[u,v]=finance.local(x,z);
  if(a> -5.69&&a<66.8&&b<15.1&&b> -64)return '陆家嘴环路 · 华能联合大厦';
  if(u> -17&&u<78&&v<24.6&&v> -39&&v<32-.77*Math.abs(u-32))return '陆家嘴环路 · 世界金融大厦';
  return '';
}
