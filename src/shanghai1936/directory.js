import {westGardens} from './west-gardens.js';
import {streetStops} from './east-stops.js';
import {oldLungPin,inLung} from './lunghwa-plan.js';
import {campusMarker,zikaweiDistrict} from './zikawei-plan.js';
import {local} from './ferry-plan.js';
import {marketStops} from './market-plan.js';
import {gardenArrival} from './garden-plan.js';
import {precincts,project} from './network.js';

export function bounds(rings){
 let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
 for(const p of rings)for(let i=0;i<p.length;i+=2){
  l=Math.min(l,p[i]);r=Math.max(r,p[i]);t=Math.min(t,p[i+1]);b=Math.max(b,p[i+1]);
 }
 return {x:(l+r)/2,z:(t+b)/2,w:r-l,h:b-t};
}
export function address(net,focus){
 const p=focus.site||focus.door||focus,region=zikaweiDistrict(p.x,p.z)?'徐家汇':inLung(p.x,p.z)?'龙华':precincts[net.district(p.x,p.z)];
 const road=focus.name||focus.e.name;
 const [latin,alias]=net.plan.book[road]||[];
 const now=road==='浦东路'?today(focus.e):alias;
 return {region,road,latin,now};
}
// The eastbound and southbound legs shared a name until after the war.
const today=e=>(e.z+e.Z)/2< -1954?'浦东大道':'浦东南路';
const normalize=s=>s.toLowerCase().replace(/[ .·'’\-]/g,'');
import {boulevardStops,namedShops} from './arcades.js';
export function directory(net,plots,venues){
 const stops=plots.district?.stops||plots.places;
 const streets=new Map(),destinations=[...venues,...stops.filter(a=>!venues.some(v=>v.label===a.label)),...net.visits];
 const area=q=>{const a=q.site||q.door||q;return net.district(a.x,a.z);};
 for(const e of net.edges){
  if(e.name==='街巷')continue;
  const region=net.district((e.x+e.X)/2,(e.z+e.Z)/2);
  if(!streets.has(e.name))streets.set(e.name,new Map());
  const best=streets.get(e.name);
  if(!best.has(region)||e.len>best.get(region).len)best.set(region,e);
 }
 // Use a street by the park perimeter. A garden, census polygon or an
 // archival point must never become a drivable destination on its own.
 const gardens=net.plan.parks.map(([label,path])=>{
  if(label==='外滩公园')return {label,...gardenArrival(net)};
  const center=bounds([path]);
  const gate=net.gates?.find(g=>g.label===label);
  if(gate&&label==='兆丰公园')return {label,name:gate.stop.e.name,siteCenter:center,facade:gate.entrance,gate:true,
   alias:'中山公园 兆豐公園 兆豊公園 兆丰花园 极司非而公园 Jessfield Park',
   desc:'从白利南路走进大草坪，北有白色大理石亭，西边通往园内动物园。',...gate.stop};
  if(gate&&label==='舟山公园')return {label,name:gate.stop.e.name,siteCenter:center,facade:gate.entrance,gate:true,
   alias:'霍山公园 司德来公园 斯塔德利公园 Studley Park Chusan Park',
   stroll:{...gate.entrance,heading:Math.atan2(gate.u,gate.v),pitch:.047,
    streetView:{heading:Math.atan2(gate.u,gate.v),tilt:-.012,fov:66}},
   desc:'从汇山路进园，隔街就是舟山路。园内采用几何花坛和低篱，沿革与近年纪念设施分开。',...gate.stop};
  if(gate&&label==='顾家宅公园')return {label,name:gate.stop.e.name,siteCenter:center,facade:gate.entrance,gate:true,
   alias:'复兴公园 法国公园 法國公園 顾家宅花园 Koukaza French Park Parc Français',
   desc:'从华龙路入口步行，往南是沉床花坛与喷泉，往西到玫瑰园。莫利爱路与辣斐德路也有步行入口。',...gate.stop};
  if(gate)return {label,alias:label==='爱俪园'?'哈同花园 愛儷園 Hardoon Garden':label==='静安寺路公墓'?'静安公园 静安公墓 Bubbling Well Cemetery':'',name:gate.stop.e.name,siteCenter:center,facade:gate.entrance,gate:true,
   desc:label==='爱俪园'?'哈同路旁的私园。园内游览为游戏安排。可搜索爱俪园湖心、园宅或佛塔。':label==='静安寺路公墓'?'从福煦路一侧步入，通往十字步道与礼拜堂。':label==='虹口公园'?'沿江湾路从南侧步入公园，有圆形散步道、池面和运动场。':'园地按历史范围标绘，步行入口依相邻人行道推绘。下车后可沿小径走入。',...gate.stop};
  let hit;
  for(let i=0;i<path.length;i+=2){
   const road=net.nearest(path[i],path[i+1]);
   if(!road.e.bridge&&(!hit||road.dist<hit.dist))hit=road;
  }
  if(!hit)return;
  return {label,name:hit.e.name,siteCenter:center,desc:'按历史园地轮廓标绘，停车点在邻近街道。',...net.place(hit)};
 }).filter(Boolean);
 const market=marketStops(net);
 const pier=net.ferries.docks.find(q=>q.label==='北京路长渡');
 const {x,z,heading,e,d,sign,name}=pier.destination;
 const siteCenter=local(pier,0,20.65);
 destinations.push(...plots.creek.places.filter(o=>!o.id),...streetStops(net,plots),...boulevardStops(net),...namedShops(net),...plots.corners.filter(o=>!o.id),...plots.turf.sites,...plots.lung.sites.filter(o=>!o.id),...plots.sicca.filter(o=>!o.id),...plots.tracks.stops.filter(v=>!v.id),...plots.civic.filter(v=>!v.id),{label:'五角场',name:'其美路',
  ...net.place(net.nearest(1451,-8406,'其美路')),desc:'其美路、黄兴路、翔殷路、淞沪路和翔殷西路五路交汇，往北进入江湾新市区。'});
 destinations.push(...plots.waterside.ports,{x,z,heading,e,d,sign,name,siteCenter,
  label:'水上饭店',alias:'北京路浮码头 水上餐厅 浮码头餐厅',restaurant:true,
  desc:'北京路双层浮码头。下层设售票、阅报及茶座，上层设水上饭店。抵达候船处后按 F 上楼。室内布置据一九三五年《申报》推绘。',
  stroll:{...siteCenter,heading:pier.angle-Math.PI/2,y:.84}});
 destinations.push(...net.ferries.docks.map(q=>q.destination),...plots.waterside.stops,...market,...gardens,...westGardens(net),...plots.hk.sites.filter(o=>!o.id),...plots.quay.places.filter(o=>!o.id),...plots.westEnd.places.filter(o=>!o.id),...plots.ferguson.places.filter(o=>!o.id),...plots.ferguson.walks,...plots.koukaza.places.filter(o=>!o.id),...plots.walks,...plots.wen.places.filter(o=>!o.id),...plots.mercier.places.filter(o=>!o.id),...plots.works.places.filter(o=>!o.id),...plots.trinity.places.filter(o=>!o.id),...plots.foochow.places.filter(o=>!o.id),...plots.foochow.views,...plots.pootung.places.filter(o=>!o.id),...plots.pootung.views,...plots.ward.places.filter(o=>!o.id),...plots.ward.views,...plots.huxi.places.filter(o=>!o.id),...plots.huxi.views,...plots.jess.places.filter(o=>!o.id),...plots.jess.views,...plots.museum.places.filter(o=>!o.id),...plots.museum.views,...plots.baxian.places.filter(o=>!o.id),...plots.baxian.views,
  ...plots.joffre.places.filter(o=>!o.id),...plots.joffre.views,
  ...plots.weihai.places.filter(o=>!o.id),...plots.weihai.views,
  ...plots.futan.places.filter(o=>!o.id),...plots.futan.views,...plots.aero.views);
 // Retire the loose map pins only where the detailed site now answers to the same name.
 const millNames=new Set(plots.huxi.places.concat(plots.huxi.views).flatMap(s=>[s.label,...s.alias.split(' ')]));
 const aliasesBySite=new Map();
 const catalog=destinations.map(o=>{
  const historic=stops.find(s=>s.number&&s.label===o.label);
  if(historic)aliasesBySite.set(o,normalize(historic.alias));
  const terms=o.gate?' '+(o.alias||''):o.onBridge?' 宛在轩 宛在軒 湖心亭茶楼 Huxinting':o.boulevard||o.retail||o.creek||o.corner||o.turf||o.lung||o.sicca||o.market||o.ferry||o.harbour||o.railway||o.civic||o.restaurant?' '+o.alias:o.id==='daxin'?' '+o.alias:o.id==='cable'?' 大北电报公司 大北電報局 爱多亚路4号 爱多亚路34号 Great Northern Cable Office':historic?' 外滩'+historic.number+'号 黄浦滩路'+historic.number+'号 '+historic.alias:'';
  return {o,region:area(o.siteCenter||o),key:normalize(o.label+' '+o.name+terms+(o.label==='虹口公园'?' 鲁迅公园 虹口公园南门 Hongkew Park':o.garden?' 黄浦公园 公共花园 Public Garden 音乐亭 音乐台':''))};
 });
 const streetsIndex=[...streets].map(([name,choices])=>{
  const aliases=net.plan.book[name]||[];
  return {name,choices,aliases,key:normalize(name+aliases.join(' '))};
 });
 function search(q='',region=-1){
  const term=normalize(q.trim());
  const results=[],seen=new Set();
  const eligible=r=>region<0||r===region;
  for(const {o,key,region:r} of catalog)if(eligible(r)&&key.includes(term)){
   results.push(o);seen.add(o.label);
  }
  if(!term)return results;
  for(const {name,choices,aliases,key} of streetsIndex){
   if(seen.has(name)||!key.includes(term))continue;
   const sector=name==='浦东路'&&(term==='浦东大道'||term==='浦东南路');
   const e=sector?net.edges.filter(e=>e.name===name&&today(e)===term&&eligible(net.district((e.x+e.X)/2,(e.z+e.Z)/2))).sort((a,b)=>b.len-a.len)[0]:
    region<0?[...choices.values()].sort((a,b)=>b.len-a.len)[0]:choices.get(region);
   if(!e)continue;
   const hit=project(e,(e.x+e.X)/2,(e.z+e.Z)/2);
   results.push({name,label:name,...net.place(hit),alias:aliases[1]});
  }
  for(const [x,z,label] of net.plan.poi){
   if(x> -2350&&x< -1200&&z> -1420&&z< -750&&
    ['中華書局','商務印書館','美國總會','美國領事館','中国通商銀行大楼','中央捕房','天蟾舞台','大中華飯店','時報館','呉宮飯店','仁濟醫院','外国坟山','教堂'].includes(label))continue;
   if(['東海電影院','百老匯大戲院','提籃橋監獄','日本海軍俱樂部','匯山碼頭','大阪商船碼頭','光陸大戯院','協和禮拜堂','俄國領事館'].includes(label))continue;
   if(x< -4700&&x> -6530&&z< -1430&&z> -3300&&millNames.has(label))continue;
   if(x> -1400&&x< -1140&&z< -1700&&z> -2190&&
    ['中華基督教女子青年會全体協會','亞州文會','仁記洋行','上海市銀行公會','郵政局','協和禮拜堂','廣學大樓','銀行俱樂部'].includes(label))continue;
   if(label==='聖約翰大學'||label==='兆豊公園')continue;
   if(campusMarker(x,z,label)||oldLungPin(x,z,label))continue;
   // Named yards replace the old point markers, including earlier names.
   if(['跑馬俱樂部','梵王渡站','南火車站','吳淞鐵路上海車站','上海市體育場','江灣跑馬場','復旦大學'].includes(label))continue;
   if(seen.has(label)||!normalize(label).includes(term)||!eligible(net.district(x,z)))continue;
   const hit=net.nearest(x,z);
   if(hit.dist>150)continue;
   seen.add(label);
   results.push({label,name:hit.e.name,...net.place(hit),desc:'史料标注的旧址，前往附近街道。此处建筑为街区推绘。'});
  }
  const priority=a=>normalize(a.label)===term?3:a.id==='airGallery'&&['飞机楼','飛機樓'].includes(term)?2:aliasesBySite.get(a)===term||normalize(a.alias||'')===term?2:normalize(a.label).startsWith(term)?1:0;
  return results.sort((a,b)=>priority(b)-priority(a));
 }
 return {search,gardens,market,retail:destinations.filter(o=>o.retail||o.siteCenter?.bundHotel),stations:net.tram.stations};
}
