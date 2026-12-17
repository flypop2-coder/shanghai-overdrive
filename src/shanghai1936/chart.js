import {chartPlane} from './aero-plan.js';
import {lawn,paths as campusPaths,lawns as collegeGreens,plank as schoolSpan,gardenSpan} from './fudan-plan.js';
import {clubGrid as countryGrid} from './weihai-plan.js';
import {cupolas} from './joffre-plan.js';
import {campusGrass} from './jessfield-green.js';
import {trackRadius,trackStraight} from './jessfield-plan.js';
import {yards} from './yangtszepoo-plan.js';
import {drives as mercierDrives} from './mercier-plan.js';
import {pathsOnMap} from './wenmiao-plan.js';
import {ways,basins,ellipse,outline} from './koukaza-park.js';
import {westPaths,gardenSpans} from './west-gardens.js';
import {rowPlan,northWalks} from './hongkew-plan.js';
import {gasHolders} from './suzhou-quarter.js';
import {cross,newWorld,localCorner,signedMargin} from './nanking-plan.js';
import {raceBase,courseRibbon,turfLots,games,toStreet} from './race-plan.js';
import {oldLungPin,airstrip,runwayLength,bank,temple} from './lunghwa-plan.js';
import {townBlocks,campusMarker} from './zikawei-plan.js';
import {pool,bends,structures} from './market-plan.js';
import {consulateGreen,drives,gauge,gardenEdge,lawns,stand,basin,pavilions} from './garden-plan.js';
import {bounds,address,directory} from './directory.js';
import {clamp} from './network.js';
import {hallWidth} from './east-plan.js';
import {passageGuide} from './venues.js';

const paper='#e8dfc9',ink='#2b3937',water='#96b6b4',accent='#962e20';
const font='"Songti SC",STSong,"Noto Serif CJK SC",serif';
const regions=[
 [-625,-16453,'吴 淞 镇'],[1120,-17350,'吴 淞 口'],[3421,-13891,'高 桥 沙'],[7991,-13562,'高 桥 镇'],
 [7218,-7415,'东 沟 市'],[1168,-9326,'江 湾'],[4731,-10775,'殷 行'],
 [-2770,-1530,'公 共 租 界'],[-3650,988,'法 租 界'],[-1862,-2640,'虹 口'],[-3261,-3634,'闸 北'],
 [-965,356,'老 城 厢'],[713,-1249,'浦 东'],[-6119,3178,'徐 家 汇'],[-4805,5476,'龙 华 镇'],[-3848,6260,'飞 行 场'],[2552,-3730,'杨 树 浦'],
 [-833,1662,'南 市'],[-6171,-1013,'沪 西'],[-388,-2480,'黄 浦 江'],[-3721,-1896,'苏 州 河']
];
const accents=['南京路','静安寺路','霞飞路','黄浦滩路','福开森路','华德路','中华路','法华民国路',
 '北四川路','海格路','法兰西外滩','熙华德路','爱多亚路','外白渡桥','民国路','外马路','虞洽卿路'];
const dyes=['#145c58','#91402e'];
export function chart(net,parcels,venues=[],directoryData=directory(net,parcels,venues)){
 const paths={};
 const lanes=[[-8.7,'#6d844f'],[8.7,'#c9bd9e'],[10.4,'#ae8960'],[19.1,'#999f70'],[35.3,'#acb889']].map(([offset,color])=>{
  const line=new Path2D();
  for(const [u,v]of courseRibbon(offset))line.lineTo(u,v);
  line.closePath();return {line,color};
 });
 function drawRace(c){
  c.save();c.translate(raceBase.x,raceBase.z);c.rotate(-raceBase.angle);
  for(const {line,color}of lanes){
   c.fillStyle=color;c.fill(line);c.strokeStyle='#74664b';c.lineWidth=.54;c.stroke(line);
  }
  for(const [kind,u,v,d,h]of games){
   c.fillStyle=kind==='tennis'?'#ba9b76':'#92a373';c.strokeStyle='#e1dcbd';c.lineWidth=1.46;
   c.beginPath();
   if(kind==='cricket')c.arc(u,v,61,0,Math.PI*2);
   else c.rect(u-d/2,v-h/2,d,h);
   c.fill();c.stroke();
   if(kind==='tennis'||kind==='football'){
    c.beginPath();
    if(kind==='tennis')for(const k of [-11,11]){
     c.moveTo(u+k,v-h*.5);c.lineTo(u+k,v+h*.5);
    }
    if(kind==='football'){
     c.moveTo(u,v-h/2);c.lineTo(u,v+h/2);
    }else{
     c.moveTo(u-d/2,v);c.lineTo(u+d/2,v);
    }
    c.stroke();
   }
  }
  for(const [kind,u,v,d,h]of turfLots){
   c.fillStyle=kind==='tower'?'#61261b':kind==='stand'?'#bd865d':'#914b35';c.fillRect(u-d/2,v-h/2,d,h);
  }
  c.restore();
 }
 function path(k,p,i=0){
  const q=paths[k]??=new Path2D();
  q.moveTo(p[i],p[i+1]);for(i+=2;i<p.length;i+=2)q.lineTo(p[i],p[i+1]);
 }
 for(const [i,p] of net.plan.limits.entries()){path('limit'+i,p);paths['limit'+i].closePath();}
 for(const [i,,p] of net.plan.blocks){path('district'+i,p);paths['district'+i].closePath();}
 for(const [line,roads] of Object.entries(net.plan.services))for(const i of roads)path(line,net.plan.roads[i],3);
 for(const p of net.plan.water)path('sea',p);
 path('lotus',pool);path('nineTurns',bends.flat());
 for(const p of net.greens)path('parks',p);
 for(const p of campusGrass)path('grounds',p);
 path('parks',consulateGreen);path('gravel',gardenEdge);
 for(const p of lawns)path('parterres',p);
 for(const p of drives)path('drive',p);
 for(const p of northWalks)path('drive',p);
 for(const p of westPaths)path('drive',p);
 for(const p of ways)path('drive',p.path);
 for(const s of yards)for(const [, ...a] of s.walks){
  const line=[];
  for(let j=0;j<a.length;j+=2){
   const p=s.world(a[j],a[j+1]);line.push(p.x,p.z);
  }
  path('drive',line);
 }
 for(const {line}of parcels.jess.routes)path('drive',line);
 for(const line of parcels.huxi.routes)path('drive',line);
 for(const line of parcels.ward.routes)path('drive',line);
 for(const line of parcels.pootung.routes)path('drive',line);
 for(const line of parcels.foochow.routes)path('drive',line);
 for(const line of parcels.trinity.routes)path('drive',line);
 for(const line of mercierDrives)path('drive',line);
 for(const [,line]of pathsOnMap)path('drive',line);
 for(const [x,z,r] of basins)path('sea',outline(ellipse(x,z,r)));
 for(const p of gardenSpans)path('spans',p);
 for(const {x,z,u,v,len,hongkew,nantao,westEnd,ferguson,koukaza} of net.forecourts)if(hongkew||nantao||westEnd||ferguson||koukaza)path('drive',[x,z,x+len*u,z+len*v]);
 for(const {x,z,u,v,len,walk} of net.gates){
  path('drive',[x,z,x+u*len,z+v*len,...walk.stations]);
  for(const p of walk.beds)path('parterres',p);
 }
 for(const p of net.plan.rail)path('rails',p);
 for(const p of net.plan.roads){
  path(p[1]>=12?'major':'minor',p,3);
  if(p[2])path('trams',p,3);
 }
 const labels=[...net.edges].sort((a,b)=>(accents.includes(b.name)-accents.includes(a.name))||b.w-a.w||b.len-a.len);
 function draw(c,w,h,x,z,s,player,focus,mini=false,car=null,route=null,options={}){
  const W=w*.5,H=h*.5;
  c.fillStyle=paper;c.fillRect(0,0,w,h);
  c.save();c.translate(W,H);c.scale(s,s);c.translate(-x,-z);
  const fill=(n,k)=>{c.fillStyle=k;c.fill(paths[n]);};
  const line=(n,k,l)=>{c.strokeStyle=k;c.lineWidth=l;c.stroke(paths[n]);};
  const borders=options.limits!==false,lineName=options.line||'all';
  const specific=lineName!=='all'&&lineName!=='none'&&lineName!=='ferries';
  const routeIndex=route?.line?.index??focus?.ferry?.index;
  const showFerry=lineName==='ferries'||lineName==='all'||route?.line;
  if(borders)for(let i=0;i<2;i++)fill('limit'+i,i===0?'#8dbbb683':'#da92796b');
  fill('grounds','#acb98b');fill('parks','#a9b285');
  if(s>.044&&Math.abs(x+2570)<W/s+359&&Math.abs(z+762)<H/s+439)drawRace(c);
  if(s>=.42){
   c.save();c.translate(cross.x,cross.z);c.rotate(-cross.angle);
   c.fillStyle='#834331';
   for(const o of newWorld){
    c.beginPath();for(const [u,v] of o.ring)c.lineTo(u,v);c.closePath();c.fill();
   }
   c.restore();
   fill('lotus',water);line('lotus','#5d8584',.83/s);
   line('nineTurns','#864939',Math.max(2.6,2/s));line('nineTurns','#feeadd',Math.max(1.44,.9/s));
   fill('gravel','#ddcdae');fill('parterres','#93a06c');line('drive','#d5c7a8',5);
   for(const [[a,b],w,d,yaw] of pavilions){
    c.save();c.translate(a,b);c.rotate(-yaw);c.fillStyle='#865940';c.fillRect(-w/2,-d/2,w,d);c.restore();
   }
   for(const [[a,b],r,tint] of [[stand,5.96,'#51665c'],[basin,3.22,water]]){
    c.beginPath();c.arc(a,b,r,0,2*Math.PI);c.fillStyle=tint;c.fill();c.strokeStyle=ink;c.lineWidth=.6;c.stroke();
   }
   if(Math.hypot(x-countryGrid.x,z-countryGrid.z)<420+Math.hypot(W,H)/s){
    c.save();c.translate(countryGrid.x,countryGrid.z);c.rotate(-countryGrid.angle);
    c.fillStyle='#99ad7a';c.fillRect(-55,102,123,178);c.fillStyle='#6c9ea0';c.fillRect(-39.54,97.14,14.3,29.6);
    for(const xx of [-19,11])for(const zz of [147,187]){
     c.strokeStyle='#e7d8ac';c.lineWidth=.6;c.strokeRect(xx,zz,11,24);
    }
    c.restore();
   }
   for(const a of parcels.slots.near(x,z,Math.hypot(W,H)/s+20)){
    if(a.reserved&&!a.weihai&&!a.joffre&&!a.baxian&&!a.museum&&!a.jess&&!a.huxi&&!a.wayside&&!a.pootung&&!a.foochow&&!a.kiangse&&!a.works&&!a.mercier&&!a.wen&&!a.hongkew&&!a.ferguson&&!a.koukaza&&!a.westEnd&&!a.nantao&&!a.stream&&!a.east&&!a.merchant&&!a.wharf&&(!a.market||a.key==='wan')||Math.abs(a.x-x)>W/s+45||Math.abs(a.z-z)>H/s+45)continue;
    c.save();c.translate(a.x,a.z);c.rotate(-a.angle);
    c.fillStyle=a.id||a.hongkew||(a.futan||a.weihai||a.joffre||a.baxian||a.museum||a.jess||a.huxi||a.wayside||a.pootung||a.foochow||a.kiangse||a.works||a.mercier||a.wen||a.nantao||a.westEnd||a.ferguson||a.koukaza)&&a.name||a.stream&&a.name||a.market&&a.name?'#834331':a.type==='factory'||a.wharf?'#a19b87':'#bba78c';
    if(a.works&&['rapid','sand','settler'].includes(a.key))c.fillStyle='#7aacae';
    if(a.lawn){
     const tint=c.fillStyle;c.fillStyle='#a1b07b';c.fillRect(-a.w/2,-a.d/2,a.w,a.d);
     c.fillStyle='#e8d5ac';c.fillRect(-2.35,27,4.7,15);c.fillRect(-17,29,35,3);
     c.fillRect(12.1,5,2.8,25);c.fillStyle=tint;
     c.fillRect(-20.68,12.131,8.79,16.296);c.fillRect(13.49,31.21,10.36,7.37);
    }
    if(a.foochow&&a.key==='burial')c.fillStyle='#8a9c74';
    if(a.jess&&a.key==='scholar'){
     for(const k of [-1,1]){
      c.fillRect(k*a.w/2-(k>0?11.8:0),-a.d/2,11.8,a.d);
      for(const sign of [-1,1])c.fillRect(k>0?2.7:-a.w/2,sign>0?a.d/2-12.54:-a.d/2,a.w/2-2.7,12.54);
     }
    }else if(a.jess&&['athletic','football','courts'].includes(a.key)){
     c.fillStyle='#859760';c.fillRect(-a.w/2,-a.d/2,a.w,a.d);
     c.strokeStyle='#e8ddbc';c.lineWidth=.67;
     if(a.key==='athletic'){
      c.beginPath();c.arc(0,trackStraight/2,trackRadius+3,0,Math.PI);
      c.arc(0,-trackStraight/2,trackRadius+3,Math.PI,Math.PI*2);c.closePath();
      c.strokeStyle='#b0714e';c.lineWidth=5.8;c.stroke();
     }else if(a.key==='courts'){
      for(const i of [-1,1])for(const k of [-1,1])c.strokeRect(i*7.77-5.48,k*13.42-11.88,10.96,23.76);
     }else c.strokeRect(-29.5,-46,59,92);
    }else if(a.id==='municipal'){
     c.scale(a.w/120,a.d/96);c.fillRect(-59,-46.8,118,93.6);
     c.fillStyle='#e7d8b7';c.fillRect(-38,-30,76,60);
     c.fillRect(.2,29.5,3.8,17.5);
     c.fillStyle='#834331';c.fillRect(-15,-18,40,26);
    }else if(a.westEnd&&a.key==='ching'){
     c.fillRect(-16,-29,32,19);c.fillRect(-14,23,28,12);
     for(const u of [-32,23])c.fillRect(u,-30,10,59);
     c.fillRect(17,-28,17,16);
    }else if(a.nantao&&a.key==='guild'){
     c.fillRect(-31,-39,17,78);c.fillRect(-14,-28,41,18);
     c.fillRect(-3,17,20,18);
     for(const u of [-12,20])c.fillRect(u,-13,7,45);
    }else if(a.hongkew&&a.key==='baths'){
     c.fillStyle='#a9b285';c.fillRect(-31.5,-42.5,63,85);
     c.fillStyle='#834331';
     for(const v of [-31.12,3.74])c.fillRect(-27.32,v,11.44,27.38);
    }else if(a.hongkew&&rowPlan(a.key)){
     const [,n,N,step,w,d]=rowPlan(a.key);
     for(let j=0;j<n;j++)c.fillRect(-N*w/2,a.d/2-step*(j+.5)-(a.key==='dalu'?1.77:1.06)-d/2,N*w,d);
    }else if(a.weihai&&a.row){
     c.fillRect(-a.w/2,-a.d/2,a.w,a.d-a.yard);
     if(s>.72){
      c.fillStyle=a.villa?'#89965f':'#bd9c75';c.fillRect(-a.w/2,a.d/2-a.yard,a.w,a.yard);
      c.fillStyle='#ead4ac';
      for(let j=1;j<a.n;j++)c.fillRect(j*a.pitch-a.w/2-.125,-a.d/2,.25,a.d);
     }
    }else if(a.joffre&&a.house){
     c.fillRect(-a.w/2,-a.d/2,a.w,a.d-3.31);
     if(s>=.78){
      c.fillStyle='#b3b690';c.fillRect(-a.w/2,a.d/2-3.31,a.w,3.31);
      c.fillStyle='#ebd6ad';
      for(let j=1;j<a.n;j++)c.fillRect(j*a.pitch-a.w/2-.122,-a.d/2,.244,a.d);
      if(a.entry){
       c.fillStyle='#fff7db';c.fillRect(a.entry.u-.693,a.d/2-3.31,1.386,3.31);
      }
     }
    }else if(a.joffre&&a.key==='mother'){
     c.fillRect(-13.21,-13.21,26.42,26.42);
     c.fillRect(-5.18,-17.48,10.36,34.96);
     c.fillRect(-17.414,-5.18,34.828,10.36);
     c.fillStyle='#465f70';
     for(const [x,z,r] of cupolas){c.beginPath();c.arc(x,z,r,0,Math.PI*2);c.fill();}
    }else if(a.joffre&&a.key==='coal'){
     c.fillStyle='#c4ad8c';c.fillRect(-a.w/2,-a.d/2,a.w,a.d);
     c.fillStyle='#615843';c.fillRect(-a.w/2,-a.d/2+4,18,a.d-9);
     for(const x of [0,22.54])c.fillRect(x-8.62,-21.74,17.24,35.52);
    }else if(a.polygon){
     c.beginPath();for(const [u,v] of a.polygon)c.lineTo(u,v);c.closePath();c.fill();
     if(a.upper){
      c.clip();
      // Keep the through lane, temple court, gas holders and two halls
      // legible on the paper plan even at street level.
      if(a.key==='shenyu'){
       c.fillStyle='#ecdcb4';c.fillRect(-2.45,-59,4.9,118);
       for(let j=0;j<7;j++)c.fillRect(-36,-46.72+j*15.04,72,3.55);
      }else if(a.key==='tianhou'||a.key==='assembly'||a.key==='gas'){
       c.fillStyle='#d5bf98';c.fillRect(-a.w/2,-a.d/2,a.w,a.d);
       c.fillStyle='#834331';
       if(a.key==='gas'){
        c.fillRect(-65,-34,129,26);
        for(const [u,v,r]of gasHolders){c.beginPath();c.arc(u,v,r,0,Math.PI*2);c.fill();}
       }else if(a.key==='assembly'){
        c.fillRect(-26,-57.5,52,22);c.fillRect(-22,-22,44,32);c.fillRect(-5.9,60,11.8,4);
       }else{
        for(const v of [-37.8,-21.8,24.6])c.fillRect(-13,v,26,v===-21.8?16.1:12.5);
        for(const u of [-14,9.9])c.fillRect(u,6.2,4.1,18.3);
       }
      }
     }
     if(a.key==='continent'){
      c.clip();c.fillStyle='#ecdcb4';
      c.fillRect(-hallWidth,-42,2*hallWidth,84);c.fillRect(0,-hallWidth,29,2*hallWidth);
     }
    }
    else if(a.alley){
     const count=a.id==='bourgogne'?4:5;
     if(count===4)for(let j=0;j<4;j++)c.fillRect(-a.w/2+j*a.w/4+2,-a.d/2,a.w/4-4,a.d);
     else for(let j=0;j<5;j++)for(const k of [-1,1])c.fillRect(k>0?3:-a.w/2,-a.d/2+j*a.d/5+2,a.w/2-3,a.d/5-4);
    }else c.fillRect(-a.w/2,-a.d/2,a.w,a.d);
    c.restore();
   }
  }
  if(s>.068){
   function at(q,fn){c.save();c.translate(q.x,q.z);c.rotate(-q.angle);fn();c.restore();}
   at(airstrip,()=>{
    c.fillStyle='#aaaf80';c.fillRect(-85,-619,170,1238);
    c.fillStyle='#af946b';c.fillRect(-36,-runwayLength/2,72,runwayLength);
    c.fillStyle='#eed6aa';for(const j of [-1,1])c.fillRect(-12,567*j,24,2.3);
   });
   at(bank,()=>{c.fillStyle='#a0835a';c.fillRect(-2,-4,4,21);c.fillRect(-18,13,36,8);});
   at(temple,()=>{
    c.fillStyle='#b6b883';c.fillRect(-48,-201,96,155);
    c.fillStyle='#9c8463';c.fillRect(-3.6,-49,7.2,30);
   });
   for(const q of parcels.lung.properties)at(q,()=>{
    c.fillStyle=q.region==='temple'?'#95492f':q.region==='field'?'#757e79':'#925d47';
    if(q.lung==='pagoda'){
     c.beginPath();c.arc(0,0,9,0,2*Math.PI);c.fill();
    }else c.fillRect(-q.w/2,-q.d/2,q.w,q.d);
   });
  }
  if(s>.1)for(const {siteCenter:q,walk,facade,annex} of parcels.sicca){
   c.save();c.lineWidth=walk.width*1.75;c.strokeStyle='#c5ae8c';
   c.beginPath();c.moveTo(walk.x,walk.z);c.lineTo(facade.x,facade.z);c.stroke();
   if(annex){
    c.save();c.translate(annex.x,annex.z);c.rotate(-annex.angle);c.fillStyle='#a0674a';c.fillRect(-20,-6.5,40,13);c.restore();
   }
   c.translate(q.x,q.z);c.rotate(-q.angle);
   if(q.sicca==='paul'){
    c.fillStyle='#91a277';c.fillRect(-36,-37,72,74);
    c.fillStyle='#546b48';c.beginPath();c.arc(0,-13,9,0,2*Math.PI);c.fill();
   }
   if(q.sicca==='sicca'){c.fillStyle='#887e70';c.fillRect(-90,-25,180,5.5);}
   for(const [a,b,w,d,e] of townBlocks[q.sicca]){
    c.fillStyle=e>16?'#803e2b':'#a0674a';c.fillRect(a-w/2,b-d/2,w,d);
   }
   c.restore();
  }
  if(s>.105)for(const {base,siteCenter:q,railway} of parcels.tracks.stops){
   c.save();c.translate(base.x,base.z);c.rotate(-base.angle);
   if(railway==='north'||railway==='south'){
    c.fillStyle='#d0b998';
    if(railway==='north')c.fillRect(-210,-79,285,109);
    else c.fillRect(-212,-81,263,116);
    c.fillStyle='#977351';
    for(const z of [-53,-32,-11])c.fillRect(railway==='north'?-213:-206,z-3,railway==='north'?169:227,6);
    if(railway==='north'){
     c.fillRect(-41,16,23,14);c.fillRect(-26,-46,14,11);
     c.fillStyle='#9ca77b';c.fillRect(32,-6,11,38);
    }else c.fillRect(7,-66,5,57);
   }
   c.rotate(base.angle-q.angle);c.fillStyle='#8c4633';
   c.fillRect(-q.w*.5,-q.d*.5,q.w,q.d);c.restore();
  }
  if(s>.058)for(const {siteCenter:a,walk,facade} of parcels.civic){
    if(Math.abs(a.x-x)>W/s+a.w+walk.len||Math.abs(a.z-z)>H/s+a.w+walk.len)continue;
    c.save();
    c.beginPath();c.moveTo(walk.x,walk.z);c.lineTo(facade.x,facade.z);
    c.lineWidth=walk.width*1.6;c.strokeStyle='#cbb99b';c.stroke();
    c.translate(a.x,a.z);c.rotate(-a.angle);c.fillStyle='#8c5140';
    if(a.civic==='turf'){
     for(const [r,color] of [[256,'#9a9e6e'],[241,'#bda174'],[212,'#9aab79']]){
      c.fillStyle=color;c.beginPath();c.roundRect(-183-r,-r,366+2*r,2*r,r);c.fill();
     }
     c.fillStyle='#874935';
     for(const s of [-1,1])c.fillRect(67*s-52,275,104,32);
    }else if(a.civic==='arena'){
     for(const [r,color] of [[96,'#99745d'],[74,'#c0bc80'],[49,'#ac7350'],[39,'#9aa469']]){
      c.fillStyle=color;c.beginPath();c.roundRect(-64-r,-r,128+2*r,r*2,r);c.fill();
     }
    }else if(a.civic==='library'||a.civic==='museum'){
     if(a.civic==='museum'){
      c.fillStyle='#cbb99b';c.fillRect(0,54.04,76.85,4.28);
      for(const s of [-1,1]){
       c.fillStyle='#739a9a';c.beginPath();c.arc(s*24,29,4.12,0,Math.PI*2);c.fill();
      }
     }
     c.fillStyle='#884632';
     for(const side of [-1,1])c.fillRect(side*(a.w/2-5)-5,-a.d/2,10,a.d);
     if(a.civic==='museum'){
      c.fillRect(-19,-20,38,28);c.fillRect(-10,8,20,12);
      c.fillStyle='#be913b';c.fillRect(-9.3,-3,18.6,19.8);
     }else{
      c.fillRect(-a.w/2+10,-8,a.w-20,16);c.fillRect(-10,-9,20,a.d/2+9);
     }
    }else if(a.civic==='aviation'){
     chartPlane(c);
    }else if(a.civic==='pool'){
     c.fillStyle='#9c896e';
     for(const k of [-1,1])c.fillRect(k*49-10.5,-34,21,68);
     c.fillStyle=water;c.fillRect(-25,-10,50,20);
    }else if(a.civic==='fudan'){
     c.fillRect(-12,-.48,24,.96);c.fillRect(-5.38,-1.68,10.76,3.36);
    }else c.fillRect(-a.w/2,-a.d/2,a.w,a.d);
    c.restore();
  }
  if(s>.058&&Math.hypot(lawn.x-x,lawn.z-z)<460+Math.hypot(W,H)/s){
   c.save();c.translate(lawn.x,lawn.z);c.rotate(-lawn.angle);
   c.fillStyle='#9daa74';
   for(const [u,v,w,d] of collegeGreens)c.fillRect(u-w/2,v-d/2,w,d);
   c.fillStyle='#b59d78';
   for(const [u,v,w,d] of campusPaths)c.fillRect(u-w/2,v-d/2,w,d);
   c.restore();
   for(const q of parcels.futan.lots){
    c.save();c.translate(q.x,q.z);c.rotate(-q.angle);
    c.fillStyle=q.style==='ionic'?'#93826b':'#894733';
    for(const [u,v,w,d] of q.parts)c.fillRect(u-w/2,v-d/2,w,d);
    c.restore();
   }
  }
  if(s>=.42){c.fillStyle='#81392b';c.fillRect(-811,-370.6,15,17.8);}
  fill('sea',water);line('sea','#5d8584',.85/s);
  if(s>.058&&Math.hypot(lawn.x-x,lawn.z-z)<460+Math.hypot(W,H)/s){
   c.save();c.translate(lawn.x,lawn.z);c.rotate(-lawn.angle);
   c.fillStyle='#814f34';c.fillRect(schoolSpan.u-schoolSpan.half,schoolSpan.v-schoolSpan.r,schoolSpan.half*2,schoolSpan.r*2);
   const b=gardenSpan;c.fillStyle='#776651';c.fillRect(b.u-b.r,b.v-b.half,2*b.r,2*b.half);
   c.restore();
  }
  if(s>.34)line('spans','#dac6a0',3.71);
  if(s>.22){
   c.fillStyle='#b78e5e';c.fillRect(-1749.35,-5176,4.7,32);
   c.strokeStyle='#637748';c.lineWidth=1.21;c.strokeRect(-1789.5,-5347,61,102);
  }
  if(s>=.42){
   c.beginPath();c.moveTo(...gauge[0]);c.lineTo(...gauge[1]);c.strokeStyle='#5d483b';c.lineWidth=1.5;c.stroke();
  }
  c.lineCap='round';c.lineJoin='round';
  line('rails',ink,2.3/s);c.setLineDash([5/s,4/s]);line('rails',paper,1.2/s);c.setLineDash([]);
  for(const [k,n]of [['minor',7.6],['major',13]]){
   const smallScale=s<.11;
   if(!smallScale)line(k,'#766756',Math.max(n,1.35/s)+.88/s);
   line(k,smallScale?(k==='minor'?'#7468505a':'#fbf5e3'):'#fff9e8',Math.max(n,(smallScale?(k==='minor'?.54:.95):1.35)/s));
  }
  if(borders)for(let i=0;i<2;i++){
   if(!mini&&s>.09){
    c.setLineDash([1/s,3/s]);line('district'+i,dyes[i]+'9e',1.06/s);
   }
   c.setLineDash([]);line('limit'+i,'#fffae2ca',3.6/s);
   c.setLineDash([8/s,3.7/s]);line('limit'+i,dyes[i],2.08/s);c.setLineDash([]);
  }
  if(showFerry)for(const ferry of net.ferries.lines){
   const selected=ferry.index===routeIndex;
   c.beginPath();for(const p of ferry.way)c.lineTo(p.x,p.z);
   c.strokeStyle=selected?'#fff3c8':'#d1e1d1';c.lineWidth=(selected?5:2.65)/s;c.stroke();
   c.setLineDash([5/s,3/s]);c.strokeStyle=selected?'#994220':'#195c70';
   c.lineWidth=(selected?2.99:1.5)/s;c.stroke();c.setLineDash([]);
  }
  if(lineName!=='none'&&lineName!=='ferries'){
   if(specific)line(lineName,'#fff5dd',5/s);
   else c.setLineDash([5/s,2.6/s]);
   line(specific?lineName:'trams',specific?'#ad291c':'#ae5034',Math.max((specific?2.7:1.13)/s,1.4));
   c.setLineDash([]);
  }
  if(s>=.42)for(const a of parcels.district?.spans||[]){
   c.beginPath();c.moveTo(a.x,a.z);c.lineTo(a.end.x,a.end.z);
   c.strokeStyle='#91553c';c.lineWidth=Math.max(1.6/s,3.65);c.stroke();
  }
  if((focus?.jess||focus?.exhibition||focus?.futan||focus?.weihai||focus?.joffre)&&focus.id){
   c.save();c.beginPath();c.moveTo(focus.x,focus.z);
   for(const p of [...focus.approach,focus.stroll])c.lineTo(p.x,p.z);
   c.strokeStyle='#fff7db';c.lineWidth=4/s;c.stroke();
   c.setLineDash([4/s,3/s]);c.strokeStyle='#a34b27';c.lineWidth=2/s;c.stroke();c.restore();
  }
  if(route){
   c.beginPath();
   for(const p of route.points)c.lineTo(p.x,p.z);
   c.strokeStyle='#fffae4';c.lineWidth=6/s;c.stroke();
   c.strokeStyle='#075948';c.lineWidth=3.5/s;c.stroke();
  }
  c.restore();
  const X=a=>(a-x)*s+W,Z=a=>(a-z)*s+H;
  const used=[],names=new Set();
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  function label(name,a,b,size,col,angle=0,mark=false){
   const u=X(a),v=Z(b);
   if(u<0||v<0||u>w||v>h||!name||names.has(name))return;
   c.font='bold '+size+'px '+font;
   const m=c.measureText(name).width/2+5;
   const mw=m*Math.abs(Math.cos(angle))+size*.42,mh=m*Math.abs(Math.sin(angle))+size*.6;
   if(u<mw||v<mh||u+mw>w||v+mh>h||used.some(([p,q,f,g])=>Math.abs(u-p)<mw+f&&Math.abs(v-q)<mh+g))return;
   names.add(name);used.push([u,v,mw,mh]);
   c.save();c.translate(u,v);c.rotate(angle);
   c.lineWidth=3.5;c.strokeStyle='#eee4cced';c.strokeText(name,0,0);
   c.fillStyle=col;c.fillText(name,0,0);c.restore();
   if(mark){c.fillRect(u-m-2,v-2,4,4);}
  }
  if(showFerry)for(const l of net.ferries.lines){
   const selected=l.index===routeIndex;
   const a=l.way[0],b=l.way.at(-1),middle=l.long?l.way[Math.floor(l.way.length*.64)]:{x:(a.x+b.x)/2,z:(a.z+b.z)/2};
   if(!mini&&(s>.138||lineName==='ferries'||selected))label(l.name,middle.x,middle.z,14,'#134959');
   for(const q of l.stops){
    const p=q.destination.siteCenter,u=X(p.x),v=Z(p.z);
    if(u<0||v<0||u>w||v>h)continue;
    c.fillStyle='#fcf3d9';c.strokeStyle=selected?'#a74325':'#15576a';c.lineWidth=2;
    c.beginPath();c.arc(u,v,selected?6:4,0,Math.PI*2);c.fill();c.stroke();
    if(!mini&&(s>.24||lineName==='ferries'||selected))label(q.label,p.x,p.z+(q.side===0?-17:18)/s,13,'#154851');
   }
  }
  if(!mini&&lineName!=='none'&&lineName!=='ferries'&&(specific||s>=.22)){
   for(const o of directoryData.stations){
    if(specific&&!o.lines.includes(lineName))continue;
    const u=X(o.platform.x),v=Z(o.platform.z);
    if(u<0||v<0||u>w||v>h)continue;
    c.beginPath();c.arc(u,v,specific?4.6:3.4,0,Math.PI*2);c.lineWidth=1.6;
    c.fillStyle='#fff4d9';c.fill();c.strokeStyle=accent;c.stroke();
    used.push([u,v,5,5]);
   }
  }
  if(!mini&&s<.16&&borders){
   label('公 共 租 界',-3400,-1240,19,dyes[0]);
   label('法 租 界',-3640,1250,19,dyes[1]);
  }
  const mark=focus?.stroll??focus;
  if(!mini&&focus?.label)label(focus.label,mark.x,mark.z-24/s,15,accent);
  if(mini||lineName!=='ferries'&&s>.15)for(const o of venues){
   const u=X(o.door.x),v=Z(o.door.z);
   if(u<0||v<0||u>w||v>h)continue;
   c.beginPath();c.arc(u,v,mini?9:13,0,Math.PI*2);
   c.fillStyle=focus===o?'#13675a':accent;c.fill();
   c.lineWidth=2;c.strokeStyle='#fff6da';c.stroke();
   c.fillStyle='#fff6da';c.font='bold '+(mini?12:15)+'px '+font;c.fillText(o.mark,u,v);
   used.push([u,v,13,13]);
   if(!mini)label(o.label,o.door.x,o.door.z-28/s,15,accent);
  }
  if(!mini&&lineName!=='ferries'){
   for(const [a,b,name]of regions)label(name,a,b,s<.18?18:24,name.includes('江')||name.includes('河')?'#275e67':'#785932');
   if(s>.14)for(const a of parcels.monuments){
    if(s>.15&&venues.some(o=>o.site===a||o.siteCenter===a))continue;
    const u=X(a.x),v=Z(a.z);
    if(u<0||v<0||u>w||v>h)continue;
    if(s<.42){
     c.fillStyle='#fcf5d8';c.fillRect(u-4,v-4,8,8);
     c.fillStyle=accent;c.fillRect(u-3,v-3,6,6);
    }
    label(a.name,a.x,a.z-13/s,14,accent);
   }
   if(s>.64)for(const a of structures)if(a.name&&a.key!=='wan')label(a.name,a.x,a.z,13,ink);
   if(s>.35)for(const o of [...parcels.futan.places,...parcels.weihai.places,...parcels.joffre.places,...parcels.baxian.places,...parcels.museum.places,...parcels.jess.places,...parcels.huxi.places,...parcels.huxi.views,...parcels.ward.places,...parcels.ward.views,...parcels.pootung.places,...parcels.pootung.views,...parcels.foochow.places,...parcels.trinity.places,...parcels.works.places,...parcels.mercier.places,...parcels.wen.places,...parcels.koukaza.places,...parcels.ferguson.places,...parcels.westEnd.places,...parcels.creek.places])if(!o.id&&o.siteCenter)label(o.label,o.siteCenter.x,o.siteCenter.z,13,'#743527');
   if(s>.88)for(const o of directoryData.retail)if(!o.id)label(o.label,o.siteCenter.x,o.siteCenter.z,13,'#743527');
   if(s>.65)for(const o of parcels.corners)if(o.siteCenter&&!o.id)label(o.label,o.siteCenter.x,o.siteCenter.z,13,'#743527');
   if(s>.11){
    for(const o of parcels.turf.sites){
     if(s<1.26&&['hall','lobby','cafe','tennis'].includes(o.turf))continue;
     label(o.label,o.siteCenter.x,o.siteCenter.z-5/s,14,'#743527');
    }
    if(s>.36)for(const [i,[,u,v]]of games.entries()){
     const a=toStreet(u,v);label(['板球','足球','马球','网球','草地滚球','棒球'][i],a.x,a.z+12/s,12,'#324b36');
    }
   }
   if(s>.13)for(const a of parcels.civic.concat(parcels.tracks.stops,parcels.sicca,parcels.lung.sites))if(!a.id)label(a.label,a.siteCenter.x,a.siteCenter.z,14,'#763621');
   if(s>.13)for(const a of parcels.waterside.ports)label(a.label,a.siteCenter.x,a.siteCenter.z,14,'#763621');
   if(s>.38)for(const a of parcels.waterside.stops)label(a.label,a.siteCenter.x,a.siteCenter.z,14,'#663829');
   if(s>.48)for(const a of directoryData.market)label(a.label,a.siteCenter.x,a.siteCenter.z,14,accent);
   if(s>.19)for(const a of directoryData.gardens)label(a.label,a.siteCenter.x,a.siteCenter.z,14,'#365432');
   if(s>.19)for(const a of parcels.scenic)label(a.name,a.x,a.z,15,accent,0,true);
   if(s>.18)for(const a of net.visits)label(a.label,a.x,a.z,16,accent,0,true);
  }
  for(const e of labels){
   if(e.name==='街巷'||e.len*s<e.name.length*(mini?9:13)||names.has(e.name))continue;
   let angle=Math.atan2(e.v,e.u);if(Math.abs(angle)>Math.PI/2)angle-=Math.sign(angle)*Math.PI;
   label(e.name,(e.x+e.X)/2,(e.z+e.Z)/2,mini?12:e.w>=12?15:13,ink,angle);
  }
  if(!mini&&lineName!=='ferries'&&s>.62)for(const [a,b,n]of net.plan.poi){
   if(n==='聖約翰大學'||n==='兆豊公園'||campusMarker(a,b,n)||oldLungPin(a,b,n)||n==='跑馬俱樂部')continue;
   if(!['大世界','國泰大戯院','蘭心大戯院','上海郵政總局','公共租界工部局','華安大廈','步高里','建業里'].includes(n))
    label(n,a,b,12,'#734832',0,true);
  }
  if(car&&player?.foot){
   c.fillStyle='#174949';c.fillRect(X(car.x)-5,Z(car.z)-5,10,10);
  }
  if(player){
   c.save();c.translate(X(player.x),Z(player.z));c.rotate(-player.heading);
   c.beginPath();c.moveTo(0,12);c.lineTo(8,-8);c.lineTo(0,-5);c.lineTo(-8,-8);c.closePath();
   c.lineWidth=3.5;c.strokeStyle='#fffdf4';c.stroke();c.fillStyle=accent;c.fill();c.restore();
  }
  if(focus){
   c.strokeStyle=accent;c.lineWidth=3;c.beginPath();c.arc(X(mark.x),Z(mark.z),10,0,Math.PI*2);c.stroke();
  }
  c.save();c.fillStyle=ink;c.font='bold 14px '+font;c.textAlign='center';
  c.translate(w-17,16);c.fillText('北',0,0);c.beginPath();c.moveTo(0,9);c.lineTo(-4,22);c.lineTo(0,19);c.lineTo(4,22);c.closePath();c.fill();
  c.restore();
  if(!mini){
   const m=[10,20,50,100,200,500,1000,2000,5000].find(d=>d*s>=57)||5000;
   c.fillStyle='#f6eedbd9';c.fillRect(10,h-36,Math.max(85,m*s+22),29);
   c.fillStyle=ink;c.font='bold 13px '+font;c.textAlign='left';c.fillText(m>=1000?m/1000+' 公里':m+' 米',18,h-25);
   c.fillRect(18,h-16,m*s,2);
  }
 }
 return draw;
}
export function mapControls(net,plots,host,player,car,land,signal,venues,enter,back,crossing){
 const find=s=>host.querySelector(s),canvas=find('.old-chart'),mini=find('.old-mini'),out=find('.era-pick');
 const data=directory(net,plots,venues);
 const draw=chart(net,plots,venues,data),routeHint=find('.era-route-hint');
 let guidance,route;
 function guide(to){
  guidance=to?{to,path:passageGuide(net,to)}:null;
  route=null;routeHint.hidden=!to;
 }
 const mode={x:0,z:0,s:.34,focus:null,limits:true,line:'all',area:-1},fingers=new Map();
 const on=(node,n,f)=>node.addEventListener(n,f,{signal});
 function paint(fine=false){
  const el=fine?canvas:mini,w=el.clientWidth,h=el.clientHeight;
  if(!w||!h)return;
  const scale=Math.min(2,devicePixelRatio||1);
  if(el.width!==Math.round(w*scale)||el.height!==Math.round(h*scale)){el.width=Math.round(w*scale);el.height=Math.round(h*scale);}
  if(fine)find('.era-legend').dataset.transit=mode.line;
  const c=el.getContext('2d');c.setTransform(scale,0,0,scale,0,0);
  if(guidance){
   const ride=crossing?.ride,dock=crossing?.berth()?.q;
   route=ride?null:guidance.path(dock?.destination??net.nearest(player.x,player.z));
   const d=route?.distance;
   if(route?.change&&dock===route.change&&guidance.applied!==dock){
    if(crossing.choose(dock,route.to))guidance.applied=dock;
   }
   routeHint.textContent=crossing?.ride?'航行中 · '+crossing.ride.ship.line.name+'　×':route?.change?route.change.label+' · '+(d<16?(player.foot?'转乘':'下车转乘')+route.line.name+(route.line.long?'至'+route.to.label:''):Math.round(d)+' 米')+'　×':guidance.to.label+' · '+(!route?'道路不通':d<10?'已到达':Math.round(d)+' 米')+'　×';
  }
  draw(c,w,h,...(fine?[mode.x,mode.z,mode.s,player,mode.focus,false,car]:[player.x,player.z,.55,player,null,true,car]),route,mode);
 }
 function select(focus,center=true){
  mode.focus=focus;
  find('.era-selection').classList.toggle('at-ferry',!!focus.ferry);
  find('.era-visit').hidden=!focus.label;
  find('[data-old=inside]').hidden=!focus.id;
  find('[data-old=land]').disabled=false;
  find('[data-old=land]').textContent=focus.stroll?'步行至此':focus.id?'停在门前':'传送至此';
  const {road,region,latin,now}=address(net,focus);
  out.textContent=focus.label||road;
  const building=plots.places.find(q=>q.number&&q.label===focus.label);
  const hint=[region,focus.label!==road&&road+(building?building.number+'号':''),now&&'今 '+now].filter(Boolean);
  find('.era-context').textContent=hint.join(' · ');
  find('.era-desc').textContent=focus.desc||[latin,focus.e.lines.join('、')].filter(Boolean).join(' · ')||'车辆将在选中的道路上停稳。';
  for(const b of stops.children)b.classList.toggle('picked',b.textContent===focus.label);
  if(center&&focus.ferry){
   const line=net.ferries.lines[focus.ferry.index];
   const nearest=line.long?focus.siteCenter:line.way[0],other=line.way.at(-1);
   if(!line.long){frame([[Math.min(nearest.x,other.x)-150,Math.min(nearest.z,other.z)-200,Math.max(nearest.x,other.x)+150,Math.max(nearest.z,other.z)+200]]);}
   else {mode.s=.6;mode.x=nearest.x;mode.z=nearest.z;}
  }else if(center){const point=focus.stroll??focus;mode.x=point.x;mode.z=point.z;}
  paint(true);
 }
 function locate(focus){
  if(query.value||mode.area!==-1){query.value='';mode.area=-1;results();}
  lines.value=mode.line='all';mode.s=.36;
  if(focus?.label){
   query.value=focus.label;results();mode.s=focus.id?1.1:.6;select(focus);return;
  }
  if(crossing?.ride||crossing?.berth()){
   const ride=crossing.ride;
   const q=ride?ride.ship.line.stops[ride.to]:crossing.berth().q;
   select(q.destination);
   if(ride?.ship.line.long){mode.x=player.x;mode.z=player.z;paint(true);}
   return;
  }
  const p=net.nearest(player.x,player.z);
  select(net.place(p,Math.sin(player.heading)*p.e.u+Math.cos(player.heading)*p.e.v<0?-1:1));
 }
 function zoom(k,u=0,v=0){
  const old=mode.s;mode.s=clamp(mode.s*k,.022,3.7);
  mode.x+=u*(1/old-1/mode.s);mode.z+=v*(1/old-1/mode.s);paint(true);
 }
 const stops=find('.era-stops'),query=find('.era-search'),lines=find('.era-lines');
 const filters=[...host.querySelectorAll('[data-region]')],border=find('[data-layer=limits]');
 const setLimits=v=>{
  mode.limits=v;border.setAttribute('aria-pressed',String(v));
  find('.era-legend').classList.toggle('no-limits',!v);
 };
 function frame(rings){
  const {x,z,w,h}=bounds(rings);
  mode.x=x;mode.z=z;
  mode.s=Math.min((canvas.clientWidth-40)/Math.max(w,100),(canvas.clientHeight-52)/Math.max(h,100))*.93;
  paint(true);
 }
 function results(){
  stops.replaceChildren();
  for(const b of filters)b.classList.toggle('active',Number(b.dataset.region)===mode.area);
  for(const o of data.search(query.value,mode.area)){
   const b=document.createElement('button');b.textContent=o.label;
   if(o.ferry)b.dataset.dock=o.ferry.index+'-'+o.ferry.side;
   if(o.id){b.dataset.place=o.id;b.title=o.event;}
   if(mode.focus?.label===o.label)b.classList.add('picked');
   b.onclick=()=>{mode.s=o.corner?2.04:o.turf?(o.turf==='recreation'?.7:1.78):o.lung?(o.lung==='airstrip'?.38:1.42):o.sicca?1.27:o.railway?1.44:o.civic?(o.civic==='turf'?.42:.92):o.stroll?1.98:o.garden?1.56:o.id?1.1:o.siteCenter?.36:.55;select(o);};
   stops.appendChild(b);
  }
  if(!stops.childElementCount)stops.textContent='未找到匹配项，可切换到全市再试。';
  stops.scrollTop=stops.scrollLeft=0;
 }
 on(query,'input',results);
 on(query,'keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing&&query.value.trim()){stops.firstElementChild?.click();query.blur();}
 });
 results();
 on(border,'click',()=>{setLimits(!mode.limits);paint(true);});
 for(const b of filters)on(b,'click',()=>{
  mode.area=Number(b.dataset.region);setLimits(true);lines.value=mode.line='all';
  results();frame(mode.area<0?net.plan.limits:[net.plan.limits[mode.area]]);
 });
 for(const name of Object.keys(net.plan.services).sort((a,b)=>a.localeCompare(b,'zh-CN',{numeric:true})))
  lines.add(new Option(name+' 路',name));
 on(lines,'change',()=>{
  mode.line=lines.value;
  const section=net.plan.services[mode.line];
  if(mode.line==='ferries'){
   mode.area=-1;query.value='市轮渡';results();
   frame(net.ferries.lines.map(l=>l.way.flatMap(p=>[p.x,p.z])));
  }else if(section)frame(section.map(i=>net.plan.roads[i].slice(3)));
  else paint(true);
 });
 on(find('[data-old=land]'),'click',()=>{if(mode.focus){guide(null);land(mode.focus);}});
 on(find('[data-old=inside]'),'click',()=>{if(mode.focus?.id){guide(null);land(mode.focus);enter(mode.focus);}});
 on(find('[data-old=guide]'),'click',()=>{if(mode.focus?.label){guide(mode.focus);back();}});
 on(routeHint,'click',()=>guide(null));
 on(find('[data-old=locate]'),'click',locate);
 on(find('[data-old=in]'),'click',()=>zoom(1.55));
 on(find('[data-old=out]'),'click',()=>zoom(1/1.55));
 on(find('[data-old=all]'),'click',()=>{
  mode.area=-1;lines.value=mode.line='all';query.value='';results();
  frame(net.plan.roads.map(r=>r.slice(3)));
 });
 on(canvas,'wheel',e=>{
  e.preventDefault();zoom(Math.exp(-e.deltaY*.002),e.offsetX-canvas.clientWidth/2,e.offsetY-canvas.clientHeight/2);
 });
 on(canvas,'pointerdown',e=>{
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,{x:e.clientX,z:e.clientY,dist:0});
  if(fingers.size>1)for(const f of fingers.values())f.dist=40;
 });
 on(canvas,'pointermove',e=>{
  const f=fingers.get(e.pointerId);
  if(!f)return;
  const dx=e.clientX-f.x,dz=e.clientY-f.z;
  const other=[...fingers.values()].find(g=>g!==f);
  if(other)zoom(Math.hypot(e.clientX-other.x,e.clientY-other.z)/Math.max(1,Math.hypot(f.x-other.x,f.z-other.z)));
  else {mode.x-=dx/mode.s;mode.z-=dz/mode.s;paint(true);}
  f.dist+=Math.hypot(dx,dz);f.x=e.clientX;f.z=e.clientY;
 });
 on(canvas,'pointerup',e=>{
  const f=fingers.get(e.pointerId);fingers.delete(e.pointerId);
  if(f&&f.dist<8){
   const box=canvas.getBoundingClientRect();
   const x=mode.x+(e.clientX-box.left-box.width/2)/mode.s,z=mode.z+(e.clientY-box.top-box.height/2)/mode.s;
   if(mode.line==='all'||mode.line==='ferries'){
    let distance=16,landing;
    for(const q of net.ferries.docks){
     const point=q.destination.siteCenter,d=Math.hypot(x-point.x,z-point.z)*mode.s;
     if(d<distance){landing=q;distance=d;}
    }
    if(landing){select(landing.destination,mode.line==='ferries');return;}
   }
   const v=venues.find(o=>Math.hypot(x-o.door.x,z-o.door.z)*mode.s<17);
   if(v&&mode.line!=='ferries'&&mode.s>.15){select(v,false);return;}
   if(mode.s>.13&&mode.line!=='ferries'){
    const port=plots.waterside.ports.concat(plots.civic,plots.tracks.stops,plots.sicca,plots.lung.sites,plots.corners,plots.turf.sites,plots.creek.places,plots.hk.sites,plots.quay.places,plots.westEnd.places,plots.ferguson.places,plots.futan.places,plots.futan.views,plots.weihai.places,plots.weihai.views,plots.joffre.places,plots.joffre.views,plots.baxian.places,plots.baxian.views,plots.museum.places,plots.museum.views,plots.jess.places,plots.jess.views,plots.huxi.places,plots.huxi.views,plots.ward.places,plots.ward.views,plots.pootung.places,plots.pootung.views,plots.foochow.places,plots.trinity.places,plots.works.places,plots.mercier.places,plots.wen.places,plots.koukaza.places,data.retail).find(o=>[o.siteCenter,o.annex].some(a=>{
     if(!a)return false;
     if(a.weihai&&a.polygon||a.joffre&&a.polygon||a.foochow||a.stream||a.mercier||o.retail||a.bundHotel)return signedMargin(a.polygon,(x-a.x)*a.a+(z-a.z)*a.b,(z-a.z)*a.a-(x-a.x)*a.b)<=1;
     if(a.corner)return signedMargin(newWorld.find(q=>q.kind===a.corner).ring,...localCorner(x,z))<1;
     const u=x-a.x,v=z-a.z;
     return Math.abs(u*a.a+v*a.b)<=a.w/2&&Math.abs(v*a.a-u*a.b)<=a.d/2;
    }));
    if(port){select(port,false);return;}
   }
   if(mode.s>.48){
    const spot=plots.waterside.stops.find(o=>Math.hypot(o.siteCenter.x-x,o.siteCenter.z-z)<Math.max(10,19/mode.s));
    if(spot){select(spot,false);return;}
    const place=data.market.find(o=>Math.hypot(o.siteCenter.x-x,o.siteCenter.z-z)*mode.s<18);
    if(place){select(place,false);return;}
   }
   if(mode.line!=='none'&&(mode.line!=='all'||mode.s>=.22)){
    const platform=data.stations.find(a=>(mode.line==='all'||a.lines.includes(mode.line))&&Math.hypot(x-a.platform.x,z-a.platform.z)*mode.s<10);
    if(platform){select(platform,false);return;}
   }
   if(mode.s>.14){
    const target=plots.places.find(({site:a})=>Math.abs((x-a.x)*a.a+(z-a.z)*a.b)<Math.max(a.w/2,9/mode.s)&&
      Math.abs((z-a.z)*a.a-(x-a.x)*a.b)<Math.max(a.d/2,9/mode.s));
    if(target){select(venues.find(v=>v.site===target.site)||target,false);return;}
   }
   const p=net.nearest(x,z);
   if(p.dist*mode.s>50){out.textContent='请选择道路';find('.era-context').textContent='';mode.focus=null;find('.era-desc').textContent='此处没有可通行道路。';find('.era-visit').hidden=true;find('[data-old=land]').disabled=true;paint(true);}
   else select(net.place(p),false);
  }
 });
 for(const name of ['pointercancel','lostpointercapture'])on(canvas,name,e=>fingers.delete(e.pointerId));
 function destination(name){
  if(!name)return null;
  const results=data.search(name);
  const town=results.find(o=>(o.boulevard||o.creek||o.retail||o.corner||o.turf||o.lung||o.sicca||o.id==='daxin')&&o.alias.split(' ').includes(name));
  return results.find(q=>q.label===name)??town??results.find(q=>q.ferry&&net.ferries.lines[q.ferry.index].name===name)
   ??results.find(q=>q.name==='浦东路'&&address(net,q).now===name);
 }
 return {locate,paint,guide,destination};
}
