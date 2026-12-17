import {pose} from './network.js';
import {world} from './nanking-plan.js';
const pi=Math.PI;
const east=pi/2;
// Fixed anchors from the historic point inventory, corrected onto the
// west side of the channel or the lane leading to the main door.
// The church is measured. Guild lot, side courts and lane setbacks are
// fitted to the street plan and pre-/post-war photographs.
const sites=[
 ['tung','董家渡天主堂','天主堂弄',367,1032,east,27.25,52.755,24.98,
  '董家渡天主教堂 董家渡教堂 圣方济各沙勿略堂 董家渡路 圣堂 Saint Francis Xavier',
  '从赖义码头街转进巷子。教堂朝东，正门上有圆钟和两座小钟楼，内堂为三廊式。','堂','前廊与中殿'],
 ['guild','商船会馆','会馆街',343,1238,1.29,62,78,14.6,
  '商船會館 会馆街37号 商船小学 沙船行 天后宫 船商 戏台',
  '会馆街的船商公所，面向黄浦江。进院看西侧的大殿和朝西的戏台，南侧有商船小学。','会','过门楼看戏台与大殿'],
 ['watch','小南门警钟楼','中华路',-287,868,1.102,21.6,19.2,35.2,
  '火警钟楼 望火楼 上海救火联合会 中华路581号 消防 小南门',
  '钢架逐层内收，内部有盘梯。站在中华路弯道仰望瞭望室。'],
 ['dada','大达码头','外马路',62,-67,-.845,44,24,12.28,
  '大達輪步公司 大达轮船公司 大达轮步公司 十六铺码头 大达里 外马路97号 通沪线 上海 南通 天生港',
  '东门路渡口以南，大达轮步公司的江轮码头。到写票处办沪通线客票，去江边候船。','船','写票处与候船栈'],
 ['mission','法国领事馆','法大马路',-807,-898,.29,55.4,36.13,17.6,
  '法国总领事馆 法國領事署 公馆马路 金陵东路2号 法租界 法兰西外滩 CONSULAT',
  '法大马路口北侧的领事署。庭院、两层券廊和瓦屋面依旧照推绘。'],
 ['mail','法国邮船公司','法兰西外滩',-827,-946,2.305,40,25,15.64,
  '法国邮船 法邮大楼 法郵輪船公司 法兰西邮船 Messageries Maritimes',
  '1936 年仍是三层旧楼和相邻低屋。南侧新楼次年才动工。'],
 ['eastfilm','东南大戏院','法华民国路',-416,-416,-.648,23,25,12.14,
  '東南大戲院 影戏院 老城厢 电影 南市',
  '沿民国路电车道的戏院，门廊、票房与海报依同期影戏院推绘。'],
 ['jiang','江海关南市分关','外马路',401,243,-.565,28,15,10.11,
  '江海大关 江海大関 江海关 关桥 南市海关',
  '江岸货栈之间的关卡。图上的江海大关靠近码头，关屋位置沿岸线调整。'],
 ['water','内地自来水公司','外马路',277,111,-.72,29,17,11.43,
  '内地自来水公司 内地自來水公司 关桥',
  '关桥附近的供水业旧址。临江附屋、木百叶和砖柱间距为推绘。']
];
const names={
 东门路:['南 北 貨','參 茸','海 味','銀 樓','茶 莊','果 品','藥 材','綢 緞'],
 法大马路:['鐘 錶','綢 布','茶 葉','行 棧','西 服','樂 器','洋 貨'],
 里咸瓜街:['醬 園','南 貨','海 味'],外咸瓜街:['醬 菜','糧 行','醃 臘'],
 外马路:['行 棧','輪 船','貨 棧','棉 布'],里马路:['木 行','五 金','綢 布','米 行'],
 小东门路:['藥 行','紙 箋','糖 行','食 店'],王家码头路:['米 行','運 輸','竹 行']
};
function face(net,q,u=0){
 const front=world(q,u,q.d/2),{e,d,x,z,dist}=net.nearest(front.x,front.z,q.road);
 const sign=Math.sign((front.x-x)*e.v-(front.z-z)*e.u)||1;
 const angle=Math.atan2(x-front.x,z-front.z);
 const spot={...pose(e,d,sign,e.w/2-1.82),label:q.name,alias:q.alias,desc:q.desc,
  name:q.road,road:q.road,front,facade:front,angle,e,d,sign,reach:dist-e.w/2,
  siteCenter:q,boulevard:true,nantao:true,tilt:q.key==='watch'?.568:.198};
 if(!q.mark)return spot;
 const door={...pose(e,d,sign,dist-1.8),heading:angle+pi},exit={...pose(e,d,sign,dist-2.44),heading:angle-pi/2};
 net.forecourts.push({x,z,u:(front.x-x)/dist,v:(front.z-z)/dist,len:dist,width:q.key==='tung'?6.15:2.35,nantao:true});
 return {...spot,door,exit,id:q.key,mark:q.mark,event:q.event,title:q.name};
}
export function nantao(net,parcel,slots,barriers,clear,dry){
 const lots=[],places=[];
 function put(q){
  lots.push(q);
  slots.add(q,q.x,q.z,q.x,q.z,Math.hypot(q.w,q.d)*.5+26);
 }
 for(const [key,name,road,x,z,angle,w,d,h,alias,desc,mark,event] of sites){
  const q=parcel(x,z,angle,w,d,{key,name,road,h,alias,desc,mark,event,nantao:true,reserved:true});
  put(q);
  const a=face(net,q,key==='guild'?7.5:0);
  places.push(a);
  if(a.reach>6){
   const {x:X,z:Z}=a.front;
   barriers.add(parcel((a.x+X)/2,(a.z+Z)/2,a.angle,q.key==='tung'?21:9,Math.hypot(a.x-X,a.z-Z),{}),a.x,a.z,X,Z,15);
  }
 }

 for(const e of net.edges){
  if(!names[e.name]||e.len<19||e.name==='法大马路'&&Math.max(e.x,e.X)<-1190)continue;
  const arcade=e.name==='法大马路',dock=e.name==='外马路',inner=e.name==='里马路';
  if(e.name==='东门路'&&e.x===-1)continue;
  const n=Math.max(1,Math.round(e.len/(dock||inner?36:24)));
  const setback=(a)=>a.arms.length>2?Math.max(...a.arms.map(t=>t.e.w))*.57+2.98:.251;
  const left=setback(e.a),step=(e.len-left-setback(e.b))/n;
  for(const s of [-1,1])for(let j=0;j<n;j++){
   const d=left+step*(j+.5);
   const key=dock&&s===1?'shed':arcade?'arcade':'shops',seed=(Math.abs(e.x)*37+j+e.id*87+s*4)%257;
   const floors=dock&&s===1?1:arcade||e.name==='东门路'?3:2+(seed%5===0);
   const h=key==='shed'?7.2:4.53+(floors-1)*3.46+.934;
   for(const factor of [1,.844,.65]){
    const depth=(key==='shed'?16.72:key==='arcade'?14.41:11.65)*factor,w=(step-.228)*factor;
    if(w<8)break;
    const a=pose(e,d,s,e.w/2+depth/2+(key==='arcade'?4.144:4.066));
    const q=parcel(a.x,a.z,Math.atan2(-s*e.v,s*e.u),w,depth,{
     reserved:true,nantao:true,road:e.name,key,seed,floors,h,sign:names[e.name][seed%names[e.name].length]});
    if(!clear(q)||!dry(q))continue;
    put(q);break;
   }
  }
 }
 for(const [label,road,x,z,desc]of [
  ['小东门','东门路',-288,-128,'从中华路口沿东门路看双轨电车和两边的三层店屋。'],
  ['法大马路骑楼','法大马路',-964,-813,'从天主堂街口看带廊商铺。骑楼的连续柱廊在铺面前遮蔽雨水。'],
  ['十六铺栈房','外马路',181,82,'沿外马路看货栈、靠泊的江轮和码头装卸。'],
  ['王家码头','王家码头路',576,712,'从里城通往江岸的码头街，江边可见帆船和趸船。']
 ]){
  const hit=net.nearest(x,z,road),e=hit.e;
  const sign=road==='法大马路'||road==='东门路'?-1:1;
  places.push({...net.place(hit,sign),name:road,label,boulevard:true,alias:label+' 南市 '+road,desc});
 }
 return {lots,places};
}
