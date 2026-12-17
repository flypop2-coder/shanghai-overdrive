import {row} from './arcade-survey.js';
import {world} from './nanking-plan.js';

// Nanking Road, from Lloyd Rd to Fukien Rd. Front widths and passages
// are estimates from the 1939 trade atlas, registered to the 1936 tram line.
// The short gaps in the rows are intentional. Unverified occupants have
// trade signs only. Named businesses and their evidence are kept separate.
export const shops=[];
function rowOf([u,v],[U,V],depth,items){
 const span=Math.hypot(U-u,V-v),du=(U-u)/span,dv=(V-v)/span;
 const yaw=row.angle-Math.atan2(dv,du);
 const scale=span/items.reduce((s,[w])=>s+w,0);
 let cursor=0;
 for(const [width,floors,trade,key]of items){
  const centre=cursor+width*scale*.5;
  cursor+=width*scale;
  if(!trade)continue;
  const w=width*scale-.061,d=depth;
  const a=Math.cos(yaw),b=-Math.sin(yaw);
  const front=world(row,u+du*centre,v+dv*centre);
  const x=front.x+b*d/2,z=front.z-a*d/2;
  // Clockwise when looking down in map space. The shop window is side 2.
  const polygon=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
  const style=shops.length%5,storey=key==='louz'?4.23:key==='taichang'?4.09:3.42+style*.095;
  const h=4.762+storey*(floors-1)+.636;
  shops.push({x,z,front,w,d,a,b,angle:yaw,h,polygon,style,storey,floors,
   name:trade,key,merchant:true,reserved:true});
 }
}
// North side. The rebuilt Louza station had a blanked-off entrance on
// Nanking Road and a courtyard entrance on Kweichow, not two open gates.
rowOf([88,-8.48],[131,-9.2],16,[
 [7,3,'南北貨'],[9,3,'綢緞莊'],[5.6,2,'鐘錶眼鏡'],[2.7],[7,3,'呢絨'],[8,4,'旅館']
]);
rowOf([139,-9.75],[196.3,-10.66],17,[
 [6,3,'食品'],[7,3,'綢布莊'],[4.9,2,'香皂'],[6.3,3,'服裝'],[8,3,'鞋帽'],
 [3],[15,4,'泰昌木器公司','taichang']
]);
rowOf([140,-52.3],[191.6,-52.3],18.2,[[1,3,'老閘巡捕房','louz']]);
rowOf([197,-31.2],[196.83,-47],8.2,[[1,3,'公廨','annex']]);
// Chekiang and Lung Chuen Yuen. The pastry counter opened below the
// Jih Sheng tea house at the north-east corner in 1924.
rowOf([403.7,-10.66],[429.82,-8.932],23,[
 [12,3,'沈大成','shendc'],[7.3,3,'京果'],[8,4,'銀樓']
]);
rowOf([448,-8.38],[563.33,-6.47],19,[
 [13,4,'茶室'],[7.4,3,'綢緞'],[6,3,'眼鏡'],[9,3,'南貨'],[3.1],[11,4,'旅社'],
 [6.2,3,'鞋帽'],[8.7,3,'蘇廣雜貨'],[9.1,2,'綢緞'],[3.4],[9,4,'茶棧'],[11,3,'藥房'],[10,4,'西服']
]);
// South side, east to west. Preserve the openings for Yunnan, Weichow,
// Kwangse and Kinwoka. The diagonal run returns along Hubeh Road.
rowOf([161.2,14.3],[82,15.78],17,[
 [9,3,'綢緞'],[7.3,3,'茶葉'],[11,3,'洋貨'],[7,2,'鞋莊'],[3.4],[10,3,'飯店'],[9,3,'書局'],[10,4,'藥房']
]);
rowOf([197,12.54],[182,13.61],18,[[7,3,'米號'],[8,3,'染坊']]);
rowOf([255,10.636],[216,11.7],18,[
 [10,4,'綢緞'],[8,3,'鞋帽'],[7,3,'鐘錶眼鏡'],[4],[9,3,'綢布莊']
]);
rowOf([318.4,11.09],[274,10.66],19,[
 [8,3,'旅社'],[7,3,'南貨'],[8,3,'茶室'],[9,2,'呢絨'],[9.3,3,'中西茗點']
]);
rowOf([562,18.63],[440.8,16.62],15,[
 [11,4,'百貨'],[9,3,'西服'],[7,3,'絲綢'],[9,3,'茶室'],[3],[7,3,'銀樓'],[8,3,'綢緞'],
 [11,4,'旅館'],[8.8,3,'綢布莊'],[3.1],[9.4,3,'呢絨'],[9,3,'南北貨'],[8,3,'藥房'],[8.4,3,'眼鏡']
]);
rowOf([454.32,43.522],[503.46,95.89],13,[
 [7,3,'鞋莊'],[8,3,'染坊'],[8,3,'南貨'],[3],[8,2,'理髮'],[9,3,'茶棧'],[9,3,'飯店'],[8,3,'書局'],[9,3,'香燭']
]);
export const pastryShop=shops.find(q=>q.key==='shendc');
