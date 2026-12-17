import {liftHall as hall,magnolia,polar,stageLevel,blueAt,blueRun,greenAt as g,lookout,lookoutWidth,
  projection,blueHead,blueFoot,greenGate,lobbyLevel,transferLevel} from './magnolia-site.js';
import {stationPlan as plan,platformAxis,stationStairs,stationPlace,streetWell,hotelWell,lowerWell,atrium} from './magnolia-station.js';
import {atriumLocation,screenCenter,ringPath,hotelPath,courtPath as courtFromRing} from './magnolia-atrium-site.js';
import {arcade,arcadeLocation,arcadeStairs,arcadeEdge,arcadePath,balcony,streetBridges,stairSide,stairWay} from './magnolia-arcade-site.js';
import {stageLifts} from './magnolia-lift.js';
import {play as f,indoor,outdoor,roofRing,airRing,airStair,playAisle,courtPath,loungePath,
  loungeOutline,stairTread,sportRoof,slideEnd,terraceStair,playLocation,gardenLevel} from './playground-site.js';
import {court,westStreet as street,courtLocation,plazaStairs,courtWalk,courtBridge} from './magnolia-court-site.js';

export const floorGuides={
  gallery2:['商业外街 · 二层','沿东侧连廊向北下到地面，向南换扶梯上三层',[-269,-2811,82,103,67]],
  gallery3:['商业外街 · 三层','两座连桥通往对面的店铺，沿金色扶梯回二层',[-269,-2811,82,103,67]],
  playground:['白玉兰 · 五楼','从北侧电梯回地面，沿青线去室内球馆，金色楼梯通往外场和休息露台',[-140.1,-2841.5,98,124,75]],
  concourse:['LG1 · 地下导览','沿青色线去观景台和地铁站，向南到下沉广场',[-243,-2841,246,262,92]],
  lowerCourt:['LG2 · 环屏中庭与下沉广场','沿青线从中庭到下沉广场，两处金色楼梯都可上到 LG1',[-285,-2758,105,102,66]],
  transfer:['白玉兰 · 换乘厅','走到对面的电梯门前，按上行或下行',[-226,-2810,28,19,23]],
  crown:['白玉兰 · 屋顶电梯厅','沿蓝色楼梯上露台，回程走绿色楼梯到下行电梯',[-225,-2810,47,43,48]],
  stage:['白玉兰 · 露台','向南看陆家嘴，沿绿色楼梯下楼返回商场',[-225,-2810,48,44,49]],
};
export function magnoliaFloor(player){
  if(!player?.parked)return 0;
  const {x,z,y}=player;
  if(x< -397||x> -81||z< -2986||z> -2690)return 0;
  if(y>=gardenLevel-.36&&y<gardenLevel+5.45&&playLocation(x,z,y))return 'playground';
  if(y>.36&&y<12&&arcadeLocation(x,z,y))return y>8.19?'gallery3':'gallery2';
  if(y<-.18){
    if(courtLocation(x,z,y)||atriumLocation(x,z,y))return y< -5.49?'lowerCourt':'concourse';
    if(stationPlace(x,z,y)||arcadeLocation(x,z,y))return 'concourse';
  }
  if(y<40||Math.hypot(x-magnolia[0],z-magnolia[1])>21.4)return 0;
  if(y>=stageLevel-.14)return 'stage';
  return y>=(lobbyLevel+transferLevel)*.5?'crown':'transfer';
}
export function magnoliaMapView(floor,w,h){
  const [x,z,width,height]=floorGuides[floor][2];
  return {x,z,scale:Math.max(.65,Math.min(22,(w-62)/width,(h-43)/height))};
}

const blue='#75bdff',green='#62e6b0',turquoise='#62d9e3',gold='#ffc673',line='#a8d6e6';
const ring=(r,n=80)=>Array.from({length:n},(_,i)=>polar(i*360/n,r));
const curve=Array.from({length:33},(_,i)=>blueAt(blueRun*i/32));
const steps=[polar(greenGate,13.63),g(18.4,-3),g(18.4,3),g(16.71,3),g(16.71,-3),g(14,-3)];
const lifts=stageLifts.map(l=>l.approach);
const route=(a,b,d,D,f)=>[...arcadePath(a,b,s=>f(s,d)),...arcadePath(b,a,s=>f(s,D))];
const walkways=[-1,1].map(side=>{
  const {start,end,inside,edge}=balcony;
  return route(start,end,inside,edge,arcadeEdge(side));
});
const throughBridges=streetBridges.map(([a,b])=>route(a,b,1,-1,(s,d)=>arcade(s,d*(arcade.half(s)-balcony.edge+.16))));

export function drawMagnoliaMap(c,view,w,h,compact,level,player){
  const {x,z,scale}=view;
  const [X,Z,sx,sz]=floorGuides[level][2];
  if((!compact&&scale<.58)||Math.abs(x-X)>w/(2*scale)+sx*.5||Math.abs(z-Z)>h/(2*scale)+sz*.5)return false;
  const xy=([a,b])=>[w/2+(a-x)*scale,h/2+(b-z)*scale];
  const path=(points,fill,tint,width=1.2)=>{
    c.beginPath();
    for(const [i,p]of points.entries())i?c.lineTo(...xy(p)):c.moveTo(...xy(p));
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(tint){c.strokeStyle=tint;c.lineWidth=width;c.stroke();}
  };
  const spot=(p,tint,r)=>{
    c.beginPath();c.arc(...xy(p),r,0,Math.PI*2);
    c.fillStyle=tint;c.fill();c.lineWidth=1;c.strokeStyle='#0d2c37';c.stroke();
  };
  const pad=compact?8:16,[px,py]=xy([player.x,player.z]);
  const occupied=[[px-pad,py-pad,px+pad,py+pad]];
  if(!compact)occupied.push([0,0,59,67],[0,h-45,164,h],[w-58,h-180,w,h]);
  const font=compact?10:w<620?11:13;
  function label(text,p,tint,small){
    if(compact&&!small)return;
    const [u,v]=xy(p),span=c.measureText(text).width*.5+4,hh=font*.5+3;
    for(const [dx,dy]of [[0,-hh-5],[0,hh+6],[-span-7,0],[span+7,0],[0,-hh*3],[0,hh*3]]){
      const a=u+dx,b=v+dy;
      if(a<span+1||b<hh||a+span>w-1||b+hh>h||occupied.some(([l,t,r,B])=>a+span>l&&a-span<r&&b+hh>t&&b-hh<B))continue;
      c.strokeStyle='#08232e';c.lineWidth=3.75;c.strokeText(text,a,b);
      c.fillStyle=tint;c.fillText(text,a,b);
      occupied.push([a-span,b-hh,a+span,b+hh]);return;
    }
  }
  c.save();c.fillStyle='rgba(6,23,32,.89)';c.fillRect(0,0,w,h);
  c.lineCap='round';c.lineJoin='round';
  c.textAlign='center';c.textBaseline='middle';c.font='600 '+font+'px system-ui,sans-serif';
  const stepsOnMap=stair=>{
    const {at,half,length}=stair;
    path(at.rect(0,-half,length,half),'#685538',gold);
    const n=scale>4?10:6;
    for(let i=1;i<n;i++)path([at(length*i/n,-half),at(length*i/n,half)],null,gold,.88);
  };
  const deck=shapes=>{
    for(const [outer,...holes]of shapes){
      path(outer,'#214754',line);
      for(const hole of holes)path(hole,'#0a2530',line);
    }
  };
  if(level==='gallery2'||level==='gallery3'){
    const upper=level==='gallery3';
    for(const ring of walkways)path(ring,'#1b4c59',line);
    for(const ring of throughBridges)path(ring,'#326e71',turquoise);
    for(const [a,b]of streetBridges)label('连桥',arcade((a+b)/2),turquoise,true);
    const {inside,edge,landing}=stairSide;
    for(const [i,{start:a,end:b}]of arcadeStairs.entries()){
      if(upper&&!i)continue;
      path(route(a-(i?landing:0),b+landing,inside,edge,stairWay),'#765732',gold);
      for(let j=0;j<11;j++){
        const s=a+(b-a)*j/10;
        path([stairWay(s,inside),stairWay(s,edge)],null,gold,.86);
      }
      const p=stairWay(i&&!upper?a-.82:b+.83,(inside+edge)/2);
      spot(p,gold,compact?2.4:4.4);
      label(!i?'下到地面':upper?'下到二层':'上到三层',p,gold,true);
    }
    label('北广场',arcade(21),line);
    label('下沉广场方向',arcade(116),line);
    label('玻璃拱顶',arcade(38),line);
  }else if(level==='playground'){
    path(roofRing,'#204654',line);
    path(f.rect(-31.46,19.87,11.28,32.71),'#142e38');
    path(loungeOutline(),'#355b50',green);
    path(f.rect(-26.8,86.1,-16.22,107.3),'#2f5076',line);
    const {left,right,deep,count,run}=airStair,d=-outdoor.l*.5;
    path(outdoor.f.rect(left-count*run,d-deep,right,d),'#80613a',gold);
    path(f.rect(terraceStair.left,stairTread(0),terraceStair.right,terraceStair.head),'#80613a',gold);
    for(const court of [outdoor,indoor]){
      const {f:p,w:W,l:L}=court;
      const air=court===outdoor;
      path(air?airRing():p.rect(-W/2,-L/2,W/2,L/2),air?'#524888':'#245681',line);
      if(scale>=1.85){
        path(p.rect(-7.5,-14,7.5,14),'#10273333','#d5edeb88',.86);
        path([p(-7.5,0),p(7.5,0)],null,line,.89);
        for(const t of [-1,1])path(p.rect(-2.45,t*14,2.45,t*8.2),'#d8eee52e','#d3ebeb92',.82);
      }
    }
    for(const a of [loungePath,courtPath])path(a,null,gold,Math.max(1.3,scale*.431));
    path(playAisle,null,turquoise,Math.max(1.44,scale*.49));
    spot(sportRoof,gold,compact?2.71:4.18);
    label('下行电梯',sportRoof,gold,true);
    label('露天球场',outdoor.f(0,0),'#ded9ff',true);
    label('室内球馆',indoor.f(0,0),line,true);
    label('休息露台',f(-22.37,66.7),green,true);
    label('江景滑梯',slideEnd,line);
  }else if(level==='lowerCourt'){
    deck(court.bottom);deck(atrium.bottom);
    stepsOnMap(plazaStairs[1]);
    stepsOnMap({at:lowerWell.at,length:lowerWell.run,half:lowerWell.width});
    path(atrium.well,'#4b354f','#ff8ba7',2.1);
    path([lowerWell.at(lowerWell.run,0),...courtFromRing,street(-4.241,-22.916),courtWalk.at(-1)],null,turquoise,Math.max(1.8,scale*.42));
    path(courtWalk.slice(4),null,gold,Math.max(1.8,scale*.28));
    label('环屏中庭',screenCenter,'#ffbbc7',true);
    label('上至 LG1',lowerWell.foot,gold,true);
    label('上至 LG1',courtWalk[4],gold,true);
    label('下沉广场 LG2',street(3.68,-16.42),turquoise,true);
    label('西区',street(-6.82,-6.21),line);
  }else if(level==='concourse'){
    deck(court.mid);
    deck(plan.floor);
    for(const e of plazaStairs)stepsOnMap(e);
    path(courtWalk.slice(0,5),null,gold,Math.max(1.24,scale*.62));
    path(courtBridge,null,turquoise,Math.max(1.58,scale*.99));
    path(platformAxis.rect(-101,-19.3,19,-13.7),'#344d84');
    for(const e of [...stationStairs,streetWell,hotelWell,lowerWell]){
      const strip=e.at.rect(-.94,-e.width,e.run+1.08,e.width);
      path(strip,'#907149',gold);
      for(let j=0;j<6;j++)path([e.at(e.run*j/6,-e.width),e.at(e.run*j/6,e.width)],null,gold,.94);
      path([e.foot,e.at(e.run,0)],null,gold,1.18);
    }
    for(const line of plan.links)path(line,null,gold,Math.max(1.22,scale*.64));
    for(const [i,row]of plan.retail.entries())path(row,null,i===2?'#588c93':turquoise,Math.max(1.6,scale*1.08));
    path(streetWell.link,null,green,Math.max(1.62,scale*1.08));
    for(const link of [hotelPath,[streetWell.link[5],...ringPath]])path(link,null,green,Math.max(1.44,scale*.87));
    path([streetWell.foot,streetWell.link[2]],null,gold,Math.max(1.3,scale*.64));
    for(const [i,p]of [[0,plan.retail[0]],[3,plan.retail[1]]]){
      const v=i===0?-5.35:5.35;
      path(hall.rect(v-2.56,-1.8,v+2.56,12.15),i===0?'#883540':'#667982',line);
      path([p.at(-1),hall(v,i===0?18:21),lifts[i]],null,i===0?'#ff9092':green,Math.max(1.22,scale*.93));
      spot(lifts[i],i===0?'#ff9092':green,3.3);
    }
    label('观景台入口',lifts[0],'#ffb0a6',true);
    label('出口',lifts[3],green,true);
    label('下沉广场',street(-3,-11),turquoise,true);
    label('上至地面',courtWalk[0],gold,true);
    label('下至 LG2',courtWalk[4],gold,true);
    label('上至商业外街',streetWell.at(.6,0),gold,true);
    label('上至酒店广场',hotelWell.at(-1.4,0),gold,true);
    label('环屏中庭',screenCenter,'#ffbbc7',true);
    for(const e of stationStairs){
      const p=e.at(-.52,0);
      spot(p,gold,compact?2.2:3.9);
      label(compact?String(e.id):e.id+' 号口',p,gold,true);
    }
    label('国际客运中心站',platformAxis(-49,-16.5),'#e2f3ff');
    label('白玉兰广场',platformAxis(-31,43),turquoise);
    label('双狮汇',stationStairs[3].face(-18,-16),line);
    if(scale>2.85){
      label('The Stage Shop',hall(-11.4,5),line);
      label('The Stage Coffee',hall(11.4,5),line);
    }
  }else if(level==='transfer'){
    path(hall.rect(-8,-1.8,8,3),'#234454',line);
    for(let i=0;i<4;i++){
      const {x,d}=stageLifts[i];
      path([hall(x,d),lifts[i]],null,i<2?blue:green,scale*1.06);
      spot(hall(x,d),i<2?blue:green,compact?2.2:4.2);
      label(['来自 LG1','上行 · 观景台','来自露台','下行 · 商场'][i],hall(x,d),i<2?blue:green,i===1||i===3);
    }
  }else{
    const roof=level==='stage';
    path(ring(roof?15.8:14.92),roof?'#395261':'#214756',line);
    if(roof){
      path(ring(11.6),'#2462a5',blue);
      path(ring(10.51),'#c3d9e2');
      path(lookout.rect(projection,-lookoutWidth,projection+2.38,lookoutWidth),'#468a98',turquoise);
    }else{
      path(hall.rect(-8.05,3,8.05,6.9),'#102932',line);
      path([lifts[1],polar(blueFoot,13.7)],null,blue,1.88);
      path([lifts[2],polar(greenGate,13.6)],null,green,1.88);
      for(const i of [1,2])spot(lifts[i],i===1?blue:green,3.46);
    }
    path([polar(blueFoot,13.7),...curve,polar(blueHead,13.8)],null,blue,Math.max(2.1,1.33*scale));
    path(steps,null,green,Math.max(2,1.23*scale));
    label('回程楼梯',g(16.7,-2.88),green,true);
    label('上行楼梯',polar(roof?blueHead:blueFoot,16),blue,true);
    if(roof){
      label('玻璃挑台',lookout(projection+1,0),turquoise,true);
      label('The Stage',magnolia,'#ffffff');
    }else{
      label('下行电梯',lifts[2],green,true);label('上行电梯',lifts[1],blue);
    }
  }
  c.restore();
  return true;
}
