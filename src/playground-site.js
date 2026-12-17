import contours from '../tools/surveys/magnolia-fronts.json' with {type:'json'};
import {axis} from './river-culture-sites.js';
import {insideRing} from './acoustic-reflections.js';

// East podium as seen from above. Latitude/longitude origin is the
// registered centre of station gate 2, independent of the tower grid.
// The two pitches keep the published gross areas (~700 and ~750 m²).
export const play=axis(-162.692,-2912.798,.909,-.417);
export const gardenLevel=25.749,airLevel=27.678;
export const roofRing=contours.playground;
const court=(x,z,w,l,y)=>{
  const f=(u,v)=>play(x+u,z+v);
  f.rect=(a,b,c,d)=>play.rect(x+a,z+b,x+c,z+d);
  f.local=(a,b)=>{const [s,t]=play.local(a,b);return [s-x,t-z];};
  return {x,z,w,l,y,f};
};
export const indoor=court(-4.886,101.342,21.262,35.274,gardenLevel);
export const outdoor=court(5.427,64.263,20.387,34.973,airLevel);
export const courtRadius=3.629;
// On the end-line photograph the flight runs across the court, turning
// through a small blue landing to the west of the basket support.
export const airStair={left:-3.466,right:.983,deep:4.149,count:12,run:.397};
export function airDoor(u=0,v=0){
  return outdoor.f(airStair.left+u,-outdoor.l*.5-airStair.deep*.5+v);
}
export function airRing(inset=0){
  const {w,l,f}=outdoor,r=courtRadius-inset;
  const x=w*.5-courtRadius,z=l*.5-courtRadius;
  return Array.from({length:36},(_,i)=>{
    const corner=Math.floor(i/9),t=corner*Math.PI/2+(i%9)*Math.PI/16;
    return f((corner===3||corner===0?x:-x)+r*Math.cos(t),(corner<2?z:-z)+r*Math.sin(t));
  });
}
// Both doors face into open floor space on their own level. A single
// vertical cabin joins the two approaches. The shaft, doorway setback
// and lift timing are inferred, not published operating details.
export const courtDoor=axis(...play(15.75,42.09),.417,.909);
export const sportGround=courtDoor(0,-3.26),sportRoof=courtDoor(0,3.26);
export const skyStand=play(-10.196,59.782);
export const playgroundStart={
  id:'smp-playground',name:'白玉兰广场 · 空中球场（步行出发）',district:'虹口 · 北外滩',
  street:'新建路',center:skyStand,level:gardenLevel,
  heading:Math.atan2(indoor.f(0,0)[0]-skyStand[0],skyStand[1]-indoor.f(0,0)[1]),
  orbitY:.183,orbitDistance:3.28,
  via:'沿五楼露台前往透明球馆，北侧可乘电梯回到地面',
  arrival:{way:1533388567,point:[-50.27,-2910.827]},launch:'从空中球场出发',
};
export function playLocation(x,z,y){
  if(x< -199||x> -81||z< -2931||z> -2781)return '';
  // A map lookup has no altitude. Keep the podium address distinct
  // from the floor and room names used on foot.
  if(y==null&&insideRing(roofRing,x,z))return '白玉兰广场 · 东区';
  y??=0;
  const [s,v]=play.local(x,z);
  if(s>10.62&&s<23.71&&v>37&&v<46.86&&y<gardenLevel-.34)
    return y<-.1?'':y<1?'白玉兰广场 · 运动空间入口':'白玉兰广场 · 五楼电梯';
  if(y<gardenLevel-.42||y>gardenLevel+15.26||s< -42.1||s>17.68||v<12.93||v>121.1)return '';
  for(const [name,r]of [['室内篮球馆',indoor],['空中球场',outdoor]]){
    if(Math.abs(s-r.x)<r.w*.5&&Math.abs(v-r.z)<r.l*.5)return '白玉兰广场 · '+name;
  }
  if(s< -16&&v>85.46&&v<106)return '白玉兰广场 · 江景滑梯';
  if(s< -11.68&&v>=50&&v<85.52)
    return y<loungeLevel-.38&&s>club.west&&s<club.east&&v>club.north&&v<club.south?
      '白玉兰广场 · 球员休息室':'白玉兰广场 · 休息露台';
  return '白玉兰广场 · 五楼活力舞台';
}

// The upper level sweeps around the corner of the bar and returns
// to the straight landing of the stairs facing the northern garden.
export const loungeLevel=gardenLevel+4.326;
export const terraceStair={left:-16.122,right:-13.507,head:59.652,run:.31,count:26,landing:1.48};
export function loungeOutline(){
  const {left,right,head}=terraceStair;
  const pts=[[left,head],[right,head]];
  function curve(x,z,u,v,X,Z,n=9){
    const [a,b]=pts.at(-1);
    for(let i=1;i<=n;i++){
      const t=i/n,s=1-t;
      pts.push([s*s*s*a+3*s*s*t*x+3*s*t*t*u+t*t*t*X,s*s*s*b+3*s*s*t*z+3*s*t*t*v+t*t*t*Z]);
    }
  }
  curve(-10.886,60.416,-11.514,69.121,-12.932,74.547);
  curve(-14.522,82.356,-18.615,85.435,-24.245,85.435);
  curve(-28.763,85.402,-29.416,82.873,-30.228,75.112);
  curve(-31.292,65.624,-33.448,55.991,-25.969,55.975);
  curve(-20.09,55.74,-19.778,59.574,left,head,7);
  return play.path(pts.slice(0,-1));
}
export function stairTread(i){
  const {run,count,head,landing}=terraceStair;
  return head-(count-i)*run-(i<count*.5?landing:0);
}
export const club={west:-28.768,east:-14.255,north:69.378,south:80.423};
export const slideStart=play(-23.436,84.98),slideEnd=play(-22.248,98.52);
export const playAisle=[sportRoof,...play.path([[7,41.272],[-4.489,41.733],[-10.382,46.263]]),
  skyStand,...play.path([[-10.06,68.432],[-8.29,77.649]]),indoor.f(-2.817,-19.426),indoor.f(-2.817,-11.42)];
export const courtPath=[playAisle[2],airDoor(-6.356,0),airDoor(.419,0),outdoor.f(-2.56,-16.22),
  outdoor.f(-2.76,-12.1)];
export const loungePath=[playAisle[3],...play.path([[-14.81,48.681],[-14.81,60.772],[-14.814,68.702],
  [-15.9,73.777],[-16.617,76.512],[-16.895,78.236],[-19.22,80.544],[-21.116,82.836],[-23.49,83.673]])];
