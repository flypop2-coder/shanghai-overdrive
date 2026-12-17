import {futanStreet} from './fudan-campus.js';
import {weihaiStreet} from './weihai-street.js';
import {joffreStreet} from './joffre-street.js';
import {baxianStreet,trades} from './baxian-street.js';
import {museumStreet} from './museum-street.js';
import {huxiFronts} from './huxi-street.js';
import {waysideFronts,chusanGarden} from './wayside-street.js';
import {cargoTraffic} from './pootung-life.js';
import {factoryFronts} from './pootung-street.js';
import {renderFronts} from './foochow-street.js';
import {block} from './kiangse-plan.js';
import {cathedralClose} from './kiangse-street.js';
import {estate,workday} from './yangtszepoo-street.js';
import {yards} from './yangtszepoo-plan.js';
import * as T from 'three';
import {hall,illustration} from './hall.js';
import {envelope,designs} from './places.js';
import {streetSigns} from './stations.js';
import {random} from './network.js';

const types=['steel','sash','shop','arched','wood','door','factory','french'];
// Eight designs, three variations of each in a single sheet. A single
// indexed draw per property for all the casements, regardless of lighting.
function casements(night){
 const r=random(301);
 const map=illustration(1024,768,c=>{
  for(const [i,kind] of types.entries())for(let k=0;k<3;k++){
   c.save();c.translate(i*128,k*256);
   const warm=k===2,door=i===5,shop=i===2,arched=i===3||door;
   const trim=['#2c3432','#ede1cb','#523423','#514637','#523626','#33261f','#272822','#cab499'][i];
   c.fillStyle=arched?'#171811':trim;c.fillRect(0,0,128,256);
   if(arched){c.beginPath();c.arc(64,68,59,Math.PI,2*Math.PI);c.lineTo(123,255);c.lineTo(5,255);c.clip();}
   const g=c.createLinearGradient(24,0,82,235);
   const shades=warm?['#64361e','#fbd288','#e29a4d','#8a4a2c']
    :night?['#222431','#424450','#2f2d30','#16191b']
    :k===1?['#232830','#5b6d6e','#938f7f','#453f37']:['#1d2626','#495453','#516264','#202423'];
   shades.forEach((a,b)=>g.addColorStop([0,.34,.62,1][b],a));
   c.fillStyle=g;c.fillRect(5,5,118,246);
   if(i!==6){
    c.fillStyle=warm?'#ffedbc60':'#e1ceb02a';
    for(let s of [-1,1])for(let j=0;j<4;j++){
     c.beginPath();c.moveTo(64+s*(30+7*j),9);c.lineTo(64+s*62,8);c.lineTo(64+s*60,250-j*29);c.fill();
    }
   }
   c.fillStyle='#18181671';
   for(let j=0;j<9;j++){const h=15+r()*50;c.fillRect(6+r()*93,253-h,13,h);}
   c.fillStyle=trim;
   const nx=[3,2,3,3,2,2,5,4][i],ny=[4,3,2,4,4,2,6,4][i];
   for(let j=1;j<nx;j++)c.fillRect(64*2*j/nx-2,0,j*2===nx?6:3,256);
   for(let j=1;j<ny;j++)c.fillRect(0,shop||door?55:256*j/ny,128,4);
   if(arched){
    for(let j=0;j<7;j++){
     c.beginPath();c.moveTo(64,68);c.lineTo(64+60*Math.cos(j*Math.PI/6),68-60*Math.sin(j*Math.PI/6));c.strokeStyle=trim;c.lineWidth=3;c.stroke();
    }
   }
   if(door||shop){
    c.fillStyle=trim;c.fillRect(0,191,128,65);
    c.strokeStyle='#9c783e';c.lineWidth=2;c.strokeRect(12,202,44,42);c.strokeRect(72,202,44,42);
    if(door){c.fillStyle='#d4b76c';for(let x of [54,72])c.fillRect(x,141,4,27);}
   }
   c.strokeStyle=trim;c.lineWidth=14;c.strokeRect(0,0,128,256);
   c.strokeStyle='#0e111375';c.lineWidth=5;c.strokeRect(2,2,124,252);
   c.restore();
  }
 });
 return new T.MeshBasicMaterial({map,toneMapped:false});
}
// One contact sheet for all show cards across the theatre canopy.
// Original lettering and decorative motifs on a light paper ground.
function showCards(night){
 const map=illustration(1152,1152,c=>{
  const lines=[['戲曲','京劇','文武'],['堂會','日場','夜場'],['京劇','新戲','獻演'],
   ['衣箱','戲衣','行頭'],['場次','售票','預定'],['鑼鼓','笙簫','胡琴']];
  const dark='#233939',red='#a3291e',cream='#f5e6bd';
  for(let j=0;j<9;j++){
   c.save();c.translate(j%3*384,Math.floor(j/3)*384);
   const ink=j===8||j===3?cream:j%2?dark:red;
   c.fillStyle=j===8?red:j===3?dark:j%2?'#f8eed5':cream;
   c.fillRect(0,0,384,384);c.strokeStyle=c.fillStyle=ink;
   c.lineWidth=6;c.strokeRect(12,12,360,360);
   c.lineWidth=2;c.strokeRect(21,21,342,342);
   c.textAlign='center';c.textBaseline='middle';
   const text=(s,x,y,size,w)=>{
    c.font='bold '+size+'px KaiTi, STKaiti, "Songti SC", serif';
    c.fillText(s,x,y,w);
   };
   text(j===8?'年 五 廿 國 民':j===6?'場 晚 今':'臺 舞 蟾 天',192,64,46,293);
   c.fillRect(40,94,304,4);
   if(j<6){
    for(const [k,line] of lines[j].entries()){
     text(line[0],302-110*k,159,k===1?105:75,99);
     text(line[1],302-110*k,261,k===1?105:75,99);
    }
   }else{
    text(['恨死生','劇 京','臺舞蟾天'][j-6],192,211,j===8?107:124,309);
   }
   c.fillRect(40,317,304,4);
   for(let k=0;k<9;k++){
    c.beginPath();c.arc(56+34*k,341,k%2?4:9,0,Math.PI*2);c.fill();
   }
   c.restore();
  }
 });
 return new T.MeshBasicMaterial({map,color:night?0xffd19b:0xffffff,toneMapped:false});
}
function brickwork(){
 const rng=random(708),map=illustration(512,256,c=>{
  c.fillStyle='#aaa59d';c.fillRect(0,0,512,256);
  for(let j=0;j<16;j++)for(let i=-1;i<11;i++){
   const g=Math.floor(201+50*rng());
   c.fillStyle='rgb('+g+','+(g-4)+','+(g-5)+')';
   c.fillRect((i+.5*(j%2))*51.2,j*16,49.4,14.8);
  }
 });
 map.wrapS=map.wrapT=T.RepeatWrapping;
 const material=new T.MeshLambertMaterial({map});
 // Keep bed joints at a constant pitch even on long factory elevations.
 material.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   #ifdef USE_INSTANCING
    vec3 m=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vMapUv*=vec2(abs(normal.x)>.5?m.z:m.x,abs(normal.y)>.5?m.z:m.y)/vec2(2.6,1.3);
   #endif`);
 };
 return material;
}
function pane(q,x,y,z,w,h,yaw,u,v,U,V){
 const n=q.p.length/3,dx=Math.cos(yaw)*w/2,dz=-Math.sin(yaw)*w/2;
 q.p.push(x-dx,y-h/2,z-dz,x+dx,y-h/2,z+dz,x+dx,y+h/2,z+dz,x-dx,y+h/2,z-dz);
 q.uv.push(u,v,U,v,U,V,u,V);q.i.push(n,n+1,n+2,n,n+2,n+3);
}
function faces(root,q,mat){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(q.p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(q.uv,2));g.setIndex(q.i);
 root.add(new T.Mesh(g,mat));
}
import {jessfieldModel} from './jessfield-campus.js';
export function cityLandmarks(scene,plots,night,net,pavement){
 enamel(scene,net,night);
 const sheet=casements(night),materials=new Map([
  ['glass',new T.MeshStandardMaterial({roughness:.26,metalness:.11})],
  ['brick',brickwork()]
 ]);
 const yardsMaterial=new Map(materials);
 yardsMaterial.set('paving',new T.MeshLambertMaterial({map:pavement||null,side:T.DoubleSide,color:0xbcb8b0}));
 yardsMaterial.set('paint',new T.MeshLambertMaterial({side:T.DoubleSide,color:0xc6bdb0}));
 yardsMaterial.set('marble',new T.MeshLambertMaterial({color:0xe3dccf}));
 const granite=new Map(materials);
 granite.set('marble',new T.MeshLambertMaterial({color:0xc3bdb3,side:T.DoubleSide}));
 granite.set('paint',new T.MeshLambertMaterial({color:0xc7c9c7,side:T.DoubleSide}));
 const quay=new Map(materials);
 quay.set('paint',new T.MeshLambertMaterial({color:0xe7dac9}));
 let tradeBoard;
 function tradeSheet(){
  if(!tradeBoard){
   const map=illustration(1536,1024,ctx=>{
    ctx.font='bold 81px "Songti SC", STSong, "Noto Serif CJK SC", serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(let j=0;j<trades.length;j++){
     const x=(j%3)*512,y=Math.floor(j/3)*128;
     ctx.fillStyle=['#143532','#702c1f','#253439','#52311c'][j%4];ctx.fillRect(x,y,512,128);
     ctx.strokeStyle='#b99859';ctx.lineWidth=4;ctx.strokeRect(x+8,y+9,496,110);
     ctx.fillStyle=night?'#ffdd85':'#f4e4bd';ctx.fillText(trades[j],x+256,y+68,447);
    }
   });
   tradeBoard=new T.MeshBasicMaterial({map,toneMapped:false});
  }
  return tradeBoard;
 }
 function build(surface,draw){
  const h=hall(surface),windows={p:[],uv:[],i:[]};
  const r=random(359);
  h.window=(x,y,z,width,height,style='steel',yaw=0,lit=false)=>{
   const i=types.indexOf(style),j=night&&(lit||style==='shop')?2:r()>.61?1:0;
   pane(windows,x,y,z,width,height,yaw,(i+.013)/8,1-(j+.994)/3,(i+.987)/8,1-(j+.006)/3);
  };
  const signs={p:[],uv:[],i:[]};
  h.shingle=(x,y,z,w,H,a,j)=>{
   const u=(j%3)/3,v=1-Math.floor(j/3)/8;
   pane(signs,x,y,z,w,H,a,u+.001,v-.124,u+.332,v-.001);
  };
  const cards={p:[],uv:[],i:[]};
  h.poster=(x,y,z,w,H,yaw,j)=>{
   const u=(j%3)/3,v=1-Math.floor(j/3)/3;
   pane(cards,x,y,z,w,H,yaw,u+.002,v-.331,u+.331,v-.002);
  };
  draw(h);h.finish();
  if(cards.i.length)faces(h.root,cards,showCards(night));
  h.root.traverse(o=>{if(o.isMesh&&!o.name.includes('glow')&&!o.material.isMeshBasicMaterial)o.castShadow=o.receiveShadow=true;});
  if(signs.i.length)faces(h.root,signs,tradeSheet());
  if(windows.i.length)faces(h.root,windows,sheet);
  scene.add(h.root);
  return h.root;
 }
 const futan=futanStreet(build,granite,plots.futan,night);
 const weihai=weihaiStreet(build,granite,plots.weihai,night);
 const joffre=joffreStreet(build,granite,plots.joffre,night);
 const baxian=baxianStreet(build,granite,plots.baxian,night);
 const museum=museumStreet(build,granite,plots.museum,night);
 const jess=jessfieldModel(build,granite,plots,night);
 const models=plots.monuments.map(a=>{
  const [w,d]=envelope[a.id];
  const root=build(a.id==='municipal'?granite:a.works?yardsMaterial:a.road==='黄浦滩路'||a.id==='cable'?quay:materials,h=>designs[a.id](h,night));
  root.position.set(a.x,-.088,a.z);root.scale.set(a.w/w,1,a.d/d);
  root.rotation.y=a.angle+(a.id==='moliere'?Math.PI:0);
  root.name=a.name;
  // A large, isolated landmark should remain readable behind the nearer
  // blocks in clear daylight. Small properties keep the old draw range.
  const shore=a.road==='黄浦滩路'||a.id==='cable';
  const range=night?(shore?1110:680):Math.max(shore?1710:680,Math.min(1520,8*Math.max(a.w,a.d)+345,a.h*16));
  root.userData.range2=(a.works?(night?1240:1520):range)**2;
  return root;
 });
 // Keep the wharf sheds and public buildings visible across the river.
 const parkGate=net.gates.find(o=>o.label==='舟山公园');
 let parkBeds;
 const clusters=new Map();
 for(const q of [...plots.ward.lots,...plots.huxi.lots]){
  const main=q.name||q.key==='shed'||q.key==='playing'||q.key==='stack'||q.parent&&q.h>14,pitch=main?408:171;
  const a=Math.floor(q.x/pitch),b=Math.floor(q.z/pitch),key=pitch+'/'+a+'/'+b;
  if(!clusters.has(key))clusters.set(key,{west:q.huxi,x:(a+.5)*pitch,z:(b+.5)*pitch,lots:[],main});
  clusters.get(key).lots.push(q);
 }
 for(const group of clusters.values()){
  if(group.main)continue;
  const blocks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),group.lots.length);
  const m=new T.Matrix4(),v=new T.Vector3();
  group.lots.forEach((q,i)=>{
   m.makeRotationY(q.angle).scale(v.set(q.w,q.h-.384,q.d)).setPosition(q.x,q.h/2-.27,q.z);
   blocks.setMatrixAt(i,m);blocks.setColorAt(i,new T.Color(q.key==='store'?0xa59077:0x807069));
  });
  blocks.name=group.west?'沪西 · 远处街坊':'提篮桥 · 远处街坊';group.silhouette=blocks;scene.add(blocks);
 }
 // Batch along the book street. Keep the tall junction group on the
 // skyline after smaller shopfronts have gone out of sight.
 const fronts=new Map();
 for(const q of plots.foochow.lots){
  const k=q.tiers?'towers':Math.floor(q.x/216);
  if(!fronts.has(k))fronts.set(k,{x:q.x,z:q.z,lots:[],range:(q.tiers?(night?1060:1420):745)**2});
  fronts.get(k).lots.push(q);
 }
 // Near sectors include the shop rows, outlying sectors keep
 // chimneys and tall sheds visible to passengers on both channels.
 const shifters=cargoTraffic(scene,plots.pootung,night);
 const port=new Map();
 for(const q of [...plots.pootung.lots,...plots.pootung.boats.map(b=>({...b,type:'barge'}))]){
  const k=Math.floor(q.x/384)+':'+Math.floor(q.z/468);
  if(!port.has(k))port.set(k,{x:q.x,z:q.z,lots:[],far:false});
  const sector=port.get(k);sector.lots.push(q);
  sector.far||=q.type==='stack'||q.type==='tank'||q.type==='landing';
 }
 let trinity;
 const sites=yards.map((s,i)=>({s,centre:s.world(165,158),name:i?'洞庭路两侧厂区':'水厂与怡和纱厂'}));
 return (x,z,t=0,traffic=true)=>{
  futan(x,z,t,traffic);weihai(x,z);joffre(x,z);baxian(x,z);museum(x,z);
  jess(x,z,t,traffic);
  if(parkGate){
   const show=(x-978)**2+(z+3286)**2<317**2;
   if(show&&!parkBeds)parkBeds=build(granite,h=>chusanGarden(h,parkGate));
   if(parkBeds)parkBeds.visible=show;
  }
  for(const group of clusters.values()){
   const d=(group.x-x)**2+(group.z-z)**2;
   const show=d<(group.main?(night?985:1455):382)**2;
   if(show&&!group.mesh){
    const draw=group.west?huxiFronts:waysideFronts;
    group.mesh=build(granite,h=>draw(h,group.lots,night));
    group.mesh.name=group.west?'沪西 · 小沙渡与厂区':'提篮桥 · 街坊与栈房';
   }
   if(group.mesh){
    group.mesh.visible=show;
    if(show)group.mesh.userData.setDial?.(t);
   }
   if(group.silhouette)group.silhouette.visible=!show&&d<(night?1120:1540)**2;
  }
  shifters(x,z,t,traffic);
  for(const group of port.values()){
   const show=(x-group.x)**2+(z-group.z)**2<(group.far?(night?1125:1510):796)**2;
   if(show&&!group.mesh){
    group.mesh=build(granite,h=>factoryFronts(h,group.lots,night));
    group.mesh.name='陆家嘴 · 沿江厂栈';
   }
   if(group.mesh)group.mesh.visible=show;
  }
  for(const group of fronts.values()){
   const show=(x-group.x)**2+(z-group.z)**2<group.range;
   if(show&&!group.mesh){
    group.mesh=build(granite,h=>renderFronts(h,group.lots,night));
    group.mesh.name='四马路与望平街';
   }
   if(group.mesh)group.mesh.visible=show;
  }
  for(const o of models)o.visible=(o.position.x-x)**2+(o.position.z-z)**2<o.userData.range2;
  const visible=(x-block.x)**2+(z-block.z)**2<(night?960:1330)**2;
  if(visible&&!trinity){
   trinity=build(yardsMaterial,h=>cathedralClose(h,night));
   trinity.position.set(block.x,0,block.z);trinity.rotation.y=block.angle;trinity.name='圣三一堂与九江路校舍';
  }
  if(trinity)trinity.visible=visible;
  for(const q of sites){
   const {s,centre}=q,show=(x-centre.x)**2+(z-centre.z)**2<1000**2;
   if(show&&!q.mesh){
    const o=q.mesh=build(yardsMaterial,h=>estate(h,s,night));
    // Sample both paving slabs and turning paths in metres across
    // their seams, using the same aggregate as the rest of the city.
    for(const m of o.children)if(m.material?.map===pavement&&pavement){
     m.material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
       #ifdef USE_INSTANCING
        vMapUv=(instanceMatrix*vec4(position,1.)).xz/6.;
       #else
        vMapUv=position.xz/6.;
       #endif`);
     };
    }
    o.name=q.name;o.position.set(s.x,0,s.z);o.rotation.y=s.angle;
   }
   if(q.mesh)q.mesh.visible=show;
   if(show){
    const [u,v]=s.local(x,z);
    if(!q.life&&(u-164)**2+(v-165)**2<625**2)q.life=workday(q.mesh,s,night);
    q.life?.(u,v,t,traffic);
   }
  }
 };
}

// Compact historical forms for right-to-left enamel street plates. Modern
// search spellings stay in the address index.
const glyphs=Object.fromEntries(('码碼 华華 脑腦 脱脫 极極 忆憶 盘盤 爱愛 尔爾 来來 厦廈 门門 东東 礼禮 弯彎 义義 开開 贝貝 济濟 赛賽 监監 师師 马馬 图圖 汇匯 静靜 黄黃 滩灘 广廣 贾賈 长長 劳勞 丰豐 阳陽 萨薩 齐齊 玛瑪 逊遜 鸣鳴 记記 吴吳 泾涇 宁寧 诺諾 胜勝 桥橋 满滿 恒恆 隶隸 锦錦 岛島 庆慶 伦倫 亚亞 连連 湾灣 邓鄧 国國 吕呂 赵趙 麦麥 当當 毕畢 勋勳 凉涼 泼潑 兰蘭 业業 罗羅 汉漢 纳納 间間 龙龍 热熱 飞飛 树樹 肃肅 兴興 胶膠 陆陸 荆荊 恺愷 岭嶺 临臨 贵貴 莱萊 达達 辽遼 禄祿 园園 边邊 迈邁 闵閔 圣聖 体體 荫蔭 浔潯 内內 奥奧 槟檳 云雲 宝寶 顿頓 蓝藍 维維 霭靄 厅廳 赖賴 钟鐘 关關 顺順 闸閘 苏蘇 复復 头頭 卫衛 温溫 锌鋅 贡貢 腾騰 韬韜 汤湯 铜銅 郑鄭 张張 库庫 欧歐 环環 扬揚 远遠 芜蕪 无無 锡錫 杨楊 圆圓 润潤 场場 乌烏 镇鎮 余餘 竞競 统統 制製 别別 虬虯 鸿鴻 严嚴 阁閣 横橫 婴嬰 协協').split(' ').map(s=>[...s]));
function enamel(scene,net,night){
 const boards=streetSigns(net),q={p:[],uv:[],i:[]};
 const ids=new Map();
 for(const a of boards){
  const key=a.lines?a.lines.join():a.name+a.french;
  if(!ids.has(key))ids.set(key,ids.size);
  a.index=ids.get(key);
 }
 const rows=Math.ceil(ids.size/16);
 const map=illustration(2048,rows*64,c=>{
  const painted=new Set();
  for(const a of boards){
   if(painted.has(a.index))continue;
   painted.add(a.index);c.save();c.translate((a.index%16)*128,(a.index>>4)*64);
   const transit=a.lines,cream='#f3e5c8';
   c.fillStyle=transit?'#832920':a.french?'#263d63':'#12423e';c.fillRect(0,0,128,64);
   c.strokeStyle=cream;c.lineWidth=1.35;c.strokeRect(3,3,122,58);
   c.textAlign='center';c.textBaseline='middle';c.fillStyle=cream;
   const title=transit?'站 車 電':[...a.name].reverse().map(ch=>glyphs[ch]||ch).join(' ');
   c.font='bold 29px "Songti SC",STSong,serif';c.fillText(title,64,23,112);
   c.font='bold 15px Georgia,serif';
   c.fillText(transit?a.lines.map(s=>s.slice(2)).join(' · '):a.latin,64,48,114);
   c.restore();
  }
 });
 const posts=new T.InstancedMesh(new T.CylinderGeometry(.041,.065,3.39,7),new T.MeshLambertMaterial({color:0x39433e}),boards.length);
 const m=new T.Matrix4();
 for(const [i,o]of boards.entries()){
  posts.setMatrixAt(i,m.makeTranslation(o.x,1.655,o.z));
  const u=(o.index%16)/16,v=1-(o.index>>4)/rows;
  const a=o.heading+(o.lines?Math.PI:Math.PI/2),w=o.lines?1.17:1.56;
  for(const k of [0,Math.PI]){
   const yaw=a+k;
   pane(q,o.x+.062*Math.sin(yaw),2.94,o.z+.062*Math.cos(yaw),w,w*.5,yaw,u+.0006,v-.98/rows,u+1/16-.0006,v-.02/rows);
  }
 }
 scene.add(posts);
 faces(scene,q,new T.MeshBasicMaterial({map,color:night?0xc4ab8b:0xffffff}));
}
