import {magnoliaFloor,drawMagnoliaMap,magnoliaMapView} from './magnolia-map.js';
import {artWalk,avenueWidth,streetLength,streetAt,concourse,hallCenter,ifcGate,
  passageLocation,passageCourts,mallWalk,jinGate,rectangle} from './financial-passage.js';

export function passageLevel(player){
  const level=magnoliaFloor(player);
  if(level)return level;
  if(!player?.parked||!(player.y<-.21)||!passageLocation(player.x,player.z,player.y))return 0;
  return player.y<concourse+2.7?2:1;
}
export function passageView(level,w,h){
  if(typeof level==='string')return magnoliaMapView(level,w,h);
  const [x,z,width,height]=level===1?[391,-1234,146,122]:[466,-1185,422,244];
  return {x,z,scale:Math.max(.68,Math.min(6,(w-81)/width,(h-36)/height))};
}
const steps=passageCourts.map(({stairs})=>stairs.slice(1,8));
const eastWall=side=>artWalk.map((_,i)=>{
  const s=streetLength*i/(artWalk.length-1);
  return streetAt(s,side*avenueWidth(s));
});
const gallery=[...eastWall(-1),...eastWall(1).reverse()];
const hall=rectangle(355.2,-1259.7,414,-1207.2);
const compass='#80e3de',gold='#f2bf73';
function pin(c,x,y,tone,r){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);
  c.fillStyle=tone;c.fill();c.strokeStyle='#1a3037';c.lineWidth=1;c.stroke();
}
export function drawPassageMap(c,view,w,h,compact,level,player){
  if(typeof level==='string')return drawMagnoliaMap(c,view,w,h,compact,level,player);
  const scale=view.scale;
  if(!level||(!compact&&scale<.58)||view.x+w/2/scale<276||view.x-w/2/scale>662||
    view.z+h/2/scale< -1304||view.z-h/2/scale>-1078)return false;
  const xy=([x,z])=>[w/2+(x-view.x)*scale,h/2+(z-view.z)*scale];
  const px=(size,min=1)=>Math.max(min,size*scale);
  c.save();
  c.fillStyle=compact?'rgba(6,21,30,.74)':'rgba(6,21,30,.84)';c.fillRect(0,0,w,h);
  const paint=(line,fill,tone,size=1.26)=>{
    c.beginPath();
    for(const [i,point] of line.entries()){
      if(i)c.lineTo(...xy(point));else c.moveTo(...xy(point));
    }
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(tone){c.lineWidth=size;c.strokeStyle=tone;c.stroke()}
  };
  c.lineCap='round';c.lineJoin='round';
  const edge='#97caca';
  if(level===2){
    paint(gallery,'#225e73',edge);
    paint(artWalk,null,'#7cd4ed',px(2));
    paint([[355.2,ifcGate[1]],ifcGate],null,edge,px(5.3,4)+2);
    paint([[355.2,ifcGate[1]],ifcGate],null,'#225e73',px(5.3,4));
    paint(mallWalk,null,edge,px(12.96)+2);
    paint(mallWalk,null,'#245868',px(12.96));
  }
  for(const {outline} of passageCourts)paint(outline,'#24665f',compass);
  paint(hall,'#234d59',edge);
  const [X,Z]=xy(hallCenter);
  c.beginPath();c.ellipse(X,Z,18.42*scale,13.33*scale,0,0,2*Math.PI);
  c.fillStyle=level===1?'#101f26':'#356574';c.fill();
  c.strokeStyle='#7caaa7';c.lineWidth=1;c.stroke();
  if(level===1){
    paint([[414,jinGate[1]],jinGate],null,compass,px(5.26,4));
    pin(c,...xy(jinGate),compass,4);
  }else{
    for(const p of [ifcGate,mallWalk.at(-1),artWalk.at(-1)])pin(c,...xy(p),compass,4);
  }
  for(const path of [...steps,[[406.12,-1224],[406.12,-1244]]]){
    paint(path,null,gold,px(3.1,2));
    pin(c,...xy(path[0]),gold,compact?2.31:4.18);
  }
  if(compact){
    c.textAlign="left";c.textBaseline="alphabetic";c.fillStyle=compass;c.font='bold 10px system-ui';c.fillText('B'+level,5,12);
    c.restore();return true;
  }
  const fonts=w<650?11:13;
  c.font='600 '+fonts+'px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
  const occupied=[[0,0,56,62],[0,h-38,172,h],[w-58,h-171,w,h]];
  for(let p of [player,player.parked]){
    const [a,b]=xy([p.x,p.z]);
    occupied.push([a-16,b-17,a+16,b+17]);
  }
  const label=(text,p,tint='#f4f9fa')=>{
    const [x,z]=xy(p),span=c.measureText(text).width/2+5;
    for(let [u,v] of [[0,-18],[0,19],[-span-11,0],[span+11,0],[0,-34],[0,35]]){
      const a=x+u,b=z+v;
      if(a-span<3||a+span>w-3||b<10||b>h-10||occupied.some(([l,t,r,d])=>l<a+span&&r>a-span&&t<b+10&&d>b-10))continue;
      c.lineWidth=3;c.strokeStyle='#10242d';c.strokeText(text,a,b);
      c.fillStyle=tint;c.fillText(text,a,b);occupied.push([a-span,b-10,a+span,b+10]);return;
    }
  };
  if(level===1)label('金茂大厦方向',jinGate);
  else{
    label('国金中心方向',ifcGate);
    label('上海中心方向',mallWalk.at(-1));
    label('环球金融中心方向',artWalk.at(-1));
    label('地下公共大街',[530,-1133.6],compass);
  }
  label('地下交通大厅  B'+level,hallCenter);
  label('西侧下沉广场',steps[0][0],gold);
  label('东侧下沉广场',steps[1][0],gold);
  label(level===1?'楼梯至 B2':'上楼往金茂',[406,-1230],gold);
  c.restore();
  return true;
}
