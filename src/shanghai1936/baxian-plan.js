// Re-register the east end of the French Concession against the street
// intersections, not the present concert hall, expressway or Renmin Square.
// https://gis.sinica.edu.tw/showwmts/index.php?l=Shanghai_31580_1936&s=shanghai
// https://gis.sinica.edu.tw/showwmts/index.php?l=shanghai_1939&s=shanghai
// The later trade sheet supplies alignments only. Widths and missing bays
// are fitted estimates. No timetable index or route endpoint is renumbered.
import {pose} from './network.js';
import {point} from './foochow-plan.js';
import {signedMargin} from './nanking-plan.js';
const A='爱多亚路',M='敏体尼荫路',K='恺自尔路',N='宁波路',P='八里桥路',W='华格皋路',
 F='法大马路',Y='虞洽卿路',I='宁兴街',B='麦高包禄路',J='霞飞路',V='维尔蒙路',X='西自来火街';
const PI=Math.PI;
export function boulevards(roads,book){
 for(const r of roads){
  if(r[0]===M&&r[4]>=-500&&r[4]<-84)r[1]=Math.max(r[1],r[4]<-289?12.8:13.4);
  if(r[0]===K&&r[3]>=-2163)r[1]=Math.max(r[1],r[3]>=-2057?12:10.6);
 }
 // Ningpo Road east of Boulevard de Montigny should not be incorporated
 // into Avenue Joffre in 1936. There is a second Ningpo Road further north.
 for(const [name,extra] of [[W,'华格臬路'],[K,'恺自迩路'],[M,'敏体尼蔭路'],[I,'宁海东路'],[F,'公馆马路']]){
  const labels=book[name]||[];
  if(!labels.includes(extra))book[name]=[...labels,extra];
 }
}
// The lantern occupies only the corner. The old single height caused
// airborne visitors to stand above empty space across the entire roof.
export function worldRoof(u,v,pad=0){
 const r=Math.hypot(u-35,v-27);
 if(r<.405+pad)return 55.3;
 if(r<3.433+pad)return 53.42;
 for(const [w,h]of [[4.82,51.18],[6.41,46.28],[7.92,40.89],[9.41,34.63],[10.98,27.9],[12,19.94]])if(r<w+pad)return h;
 if(Math.abs(u)>48+pad||Math.abs(v)>40+pad||u>35&&v>27&&r>13.75+pad)return 0;
 // The shell turns around an open court with two crossing galleries.
 if(Math.abs(u)<25.92-pad&&Math.abs(v)<21.6-pad&&
   (u<18.9-pad||v<14.58-pad||Math.hypot(u-18.9,v-14.58)<7.02-pad)){
  const rail=Math.abs(Math.abs(v)-9);
  if(Math.abs(rail-1.68)<.07+pad)return 7.015;
  return rail<1.765+pad?6.185:0;
 }
 if(Math.abs(u+36)<6.21+pad&&Math.abs(Math.abs(v)-28)<4.15+pad)return 20.22;
 return 17.51;
}
export const soffit=4.617;
export const arcadeDepth=3.413;
export function colonnade(q,u,v,pad=0){
 const bay=q.w/q.n,dx=Math.abs(bay*Math.round((u+q.w/2)/bay)-u-q.w/2);
 return dx<.251+pad&&Math.abs(v-q.d/2+.33)<.309+pad;
}
export function yard(q,u,v,pad=0){
 // The teaching block has three wings projecting towards the playground.
 const d=q.d/2,w=q.w/2;
 if(v< -d+13.864+pad)return q.h;
 if(v< -d+24.15+pad&&(Math.abs(u)>w-14.07-pad||Math.abs(u)<7.415+pad))return q.h;
 if(Math.abs(u)>w-.34-pad||v>d-.356-pad&&Math.abs(u)>3.578-pad)return 2.034;
 return 0;
}
export function outline(q){
 const w=q.w/2,d=q.d/2,r=q.cut;
 if(q.key==='ecole'){
  const a=w-14.07,b=-d+13.864,c=-d+24.15,k=7.415;
  return [[-w,-d],[w,-d],[w,c],[a,c],[a,b],[k,b],[k,c],[-k,c],[-k,b],[-a,b],[-a,c],[-w,c]];
 }
 if(q.key==='baxMarket')return [[-w+r,d],[-w,d-r],[-w,-d+r],[-w+r,-d],[w-r,-d],[w,-d+r],[w,d-r],[w-r,d]];
 if(r)return [[-w+r,d],[-w,d-r],[-w,-d],[w,-d],[w,d]];
}
export function height(q,u,v,pad=0,y=Infinity){
 const w=q.w/2,d=q.d/2;
 if(Math.abs(u)>w+pad||Math.abs(v)>d+pad)return 0;
 if(q.key==='ecole')return yard(q,u,v,pad);
 if(q.cut&&signedMargin(q.polygon,u,v)>pad)return 0;
 if(q.arcade&&y<soffit&&v>d-arcadeDepth+pad&&!colonnade(q,u,v,pad))return 0;
 if(q.key==='baxYM')return Math.abs(u)<w-3.05+pad&&v<d-1.626+pad?q.h:32.391;
 if(q.key==='empire'){
  const r=Math.hypot(u,v+1.67);
  return q.h+Math.sqrt(Math.max(0,11.55**2-r*r))*.586;
 }
 if(q.key==='baxMarket'&&Math.abs(u)<4.872+pad&&Math.abs(v)<d-5.2+pad)return q.h+1.851;
 if(q.key==='nanking'&&Math.abs(v+5.1)<13.12+pad&&Math.abs(u)<12.264+pad)return q.h+2.25;
 if(q.lane)return q.h+1.66*Math.max(0,1-Math.abs(v)/d);
 return q.h;
}
const programmes={
 nanking:['南京大戏院 · 门厅','大理石分岔楼梯和电影','映'],
 golden:['黄金大戏院 · 观众厅','戏牌、京戏与三层观众席','戏'],
 baxYM:['八仙桥青年会 · 二楼','会客厅、九楼木刻展与印刷','会'],
 baxMarket:['八仙桥菜场 · 一楼','称菜、看鱼、楼上选果','市']
};
// Street, reference point along the curb, normal at the door, frontage,
// depth, floor count, cornice, bays. Conserve the courtyard as one parcel.
const anchors=[
 // https://www.thepaper.cn/newsDetail_forward_13364237
 ['nanking',A,-2267,-406,'N',31.163,59.72,4,19.164,4,'南京大戏院','南京大戯院 南京大戲院 南京电影院 北京电影院 上海音乐厅 上海音樂廳 延安东路523号 爱多亚路523号 NANKING THEATRE',
  '爱多亚路与麦高包禄路口的西南角。三道券窗、石栏与屋顶英文招牌朝向爱多亚路，保留平移前的朝向与位置。',4.4],
 // https://export.shobserver.com/toutiao/html/306347.html
 ['golden',K,-2027,-276,'N',34.366,36.272,3,16.287,5,'黄金大戏院','黃金大戲院 黄金大戯院 金陵中路1号 大众剧场 恺自迩路 CRYSTAL PALACE THEATRE',
  '恺自尔路转角的三层戏院。一九三六年下半年这里常演京戏，进门领戏单，沿中间过道走近舞台。',8.521],
 // https://www.sohu.com/a/531950840_121124387
 ['baxMarket',B,-2133,-265,'E',54.596,25.719,2,10.646,10,'八仙桥菜场','华洋菜场 八仙桥小菜场 八仙桥菜市场 八仙橋 永善路 龙门路 金陵中路 八仙桥市场',
  '麦高包禄路与孟神父路夹着的独立市场，一九三一年二月开业。楼上还没有后来开设的八仙商场。',3.509],
 // https://www.meet-in-shanghai.net/cn/shanghai-cultural-relics-protection-unit/eight-immortals-bridge-ymca-256985/
 ['baxYM',M,-2034,-351,'W',38.528,43.268,10,40.164,9,'八仙桥青年会','八仙桥基督教青年会 上海基督教青年会 西藏南路123号 青年会宾馆 八仙橋青年會 第二届全国木刻流动展览会 YMCA Baxianqiao',
  '门厅临敏体尼荫路。下部为浅色石面，中段褐色面砖，上有两重蓝瓦出檐。楼内可回顾十月的木刻展。'],
 // https://whb-oss.oss-cn-shanghai.aliyuncs.com/zhuzhan/xinwen/20220125/445741.html
 ['ecole',N,-1896,-210,'S',86.811,63.78,3,15.701,16,'中法学堂','中法學堂 法公董局中法学校 中法中学 光明中学 法文书馆 淮海东路 宁波路操场 ECOLE FRANCO CHINOISE',
  '一九二三年扩建后形成山字形教学楼。从宁波路一侧进操场，可走到三翼之间。',0,3.71],
 ['empire',J,-2163,-83,'N',30.43,44.15,2,14.863,5,'恩派亚大戏院','恩派亞大戲院 嵩山电影院 淮海中路85号 EMPIRE THEATRE',
  '霞飞路南侧的戏院，西班牙式立面与大穹顶依旧影推绘。'],
 ['exchange',P,-1913,-411,'E',22.305,48.16,4,18.811,5,'上海电话公司八里桥分站','上海电话公司 八里桥电话局 八里橋路 电话交换局 云南南路 SHANGHAI TELEPHONE CO',
  '青年会后面，机房沿弄堂延伸。地点核对行号图，窗列、设备和层高为推绘。'],
 ['grandOpera',I,-2017,-417,'S',60.297,21.45,2,12.918,9,'大世界大京班剧场','平顶大京班剧场 大世界京剧场 宁海东路 露天电影场',
  '大世界南缘的平顶剧场，靠宁兴街一侧。后场、门窗和广告参考同时期戏院推绘。'],
 ['farEast',Y,-2204,-641,'W',28.28,25.614,6,24.721,7,'远东饭店','遠東飯店 远东旅馆 西藏中路 虞洽卿路',
  '从爱多亚路往北走，在虞洽卿路东面。按旧图定位，檐线和层数为推绘。'],
 ['orient',Y,-2228,-678.172,'W',18.18,16.667,5,20.752,7,'东方饭店','東方飯店 西藏中路 东方旅社',
  '虞洽卿路北段的饭店。沿街门廊、窗式依同时期旅社推绘。'],
 ['central', '北海路',-2159,-707,'N',26.517,32.352,3,15.307,6,'中央大戏院','中央大戯院 中央大舞台 云南中路',
  '北海路、云南路附近的戏院。位置参照旧地标记录，戏牌、门楼为同类推绘。'],
 ['charity','云南路',-2095,-666,'E',24.64,26.95,3,12.867,5,'仁济善堂','仁濟善堂 云南中路',
  '云南路西侧的慈善机构，旧址据地标索引，前门与砖墙为推绘。']
];

const toward={E:[1,0],W:[-1,0],N:[0,-1],S:[0,1]};
function locate(net,parcel,row){
 const [key,road,X,Z,face,w,d,f,h,n,name,alias,desc,cut=0,gap=4.05]=row;
 const {e,d:t}=net.nearest(X,Z,road),[u,v]=toward[face],s=Math.sign(e.v*u-e.u*v);
 const {x,z}=pose(e,t,-s,e.w/2+gap+d/2);
 const q=parcel(x,z,Math.atan2(s*e.v,-s*e.u),w,d,{key,road,f,h,n,name,alias,desc,cut,baxian:true,reserved:true});
 q.polygon=outline(q);
 return q;
}
export function baxian(net,slots,parcel,clear,dry,world){
 const lots=[],places=[],views=[],byKey=new Map();
 function reserve(q){
  lots.push(q);byKey.set(q.key,q);
  slots.add(q,q.x,q.z,q.x,q.z,Math.hypot(q.w,q.d)/2+18);
 }
 function entrance(q,front=point(q,0,q.d/2)){
  const {e,d,x,z,dist}=net.nearest(front.x,front.z,q.road);
  const sign=Math.sign((front.x-x)*e.v-(front.z-z)*e.u);
  const angle=Math.atan2(x-front.x,z-front.z),near=pose(e,d,sign,e.w/2+1.702);
  const stroll={...near,heading:angle+PI,pitch:-.398,lookUp:.219};
  const site={...pose(e,d,sign,e.w/2-2.095),e,d,sign,reach:dist-e.w/2,angle,stroll,facade:front,siteCenter:q,front,
    label:q.name,name:q.road,road:q.road,desc:q.desc,alias:q.alias,approach:[],baxian:true,boulevard:true};
  if(programmes[q.key]){
   const [title,event,mark]=programmes[q.key];
   Object.assign(site,{title,id:q.key,event,mark,door:stroll,exit:{...stroll,heading:angle}});
  }
  places.push(site);return site;
 }
 for(const row of anchors){
  const q=locate(net,parcel,row);
  reserve(q);
  entrance(q,q.key==='golden'?point(q,-q.w/2+q.cut*.5,q.d/2-q.cut*.5):undefined);
 }
 // A separate ticket frontage in the existing four-storey building.
 const shared={...world,key:'commonStage',name:'荣记共舞台',alias:'榮記共舞臺 共舞台 齐天舞台 八里桥路口',
  desc:'大世界原有的戏台分开售票，入口另开在爱多亚路。'};
 byKey.set(shared.key,shared);
 entrance(shared,point(world,-32.45,world.d/2));
 const arcadeLots=[];
 rows(net,slots,parcel,clear,dry,reserve,arcadeLots,byKey);
 function ceiling(x,z,r){
  if(x< -2035||x> -1178||z< -812||z> -218)return Infinity;
  for(const q of slots.at(x,z))if(q.arcade&&q.baxian){
   const u=(x-q.x)*q.a+(z-q.z)*q.b,v=(z-q.z)*q.a-(x-q.x)*q.b;
   if(Math.abs(u)<q.w/2+r&&Math.abs(v-q.d/2+arcadeDepth/2)<arcadeDepth/2+r)return soffit;
  }
  return Infinity;
 }
 function ground(x,z,best){
  if(x< -2520||x> -1100||z< -891||z>107)return best;
  for(const q of slots.at(x,z)){
   if(!q.baxian)continue;
   const u=(x-q.x)*q.a+(z-q.z)*q.b,v=(z-q.z)*q.a-(x-q.x)*q.b;
   if(height(q,u,v,.234,0))return -1;
   if(q.key==='ecole'&&Math.abs(u)<q.w/2-.33&&v>=-q.d/2&&v<q.d/2+.765)
    best=Math.max(best,Math.min(3,q.w/2-.33-Math.abs(u)));
   if(q.arcade&&Math.abs(u)<q.w*.5+.36&&v<=q.d/2+.342&&v>=q.d/2-arcadeDepth)
    best=Math.max(best,Math.min(2,v-q.d/2+arcadeDepth));
  }
  return best;
 }
 overlooks(net,byKey,views,world,arcadeLots);
 return net.baxian={places,views,lots,byKey,ground,ceiling,arcadeLots};
}

// The strip east of Montigny follows the north and south pavements of
// Rue du Consulat. Divide each straight frontage between intersections,
// then fill the deep blocks with short terraces, leaving the alleys open.
// https://www.thepaper.cn/newsDetail_forward_25099165
const directions=new Set([F,M,A,K,W,I,P,B,N,J,V,Y,X,'云南路','自来火东街','孟神父路','格洛克路','北海路']);
function rows(net,slots,parcel,clear,dry,reserve,arcades){
 let serial=0;
 const roads=net.edges.filter(e=>{
  const x=(e.x+e.X)/2,z=(e.z+e.Z)/2;
  if(e.name===F)return Math.max(e.X,e.x)<-1190&&e.x>=-2030;
  if(!directions.has(e.name)||x< -2369||x> -1710||z>0||z< -764||e.len<23)return false;
  return !(e.name===Y&&z< -730||e.name===A&&x> -1800);
 }).sort((a,b)=>(b.name===F)-(a.name===F)||(b.track-a.track)||b.w-a.w||a.id-b.id);
 const kerb=node=>node.arms.length<3?1.16:Math.max(...node.arms.map(a=>a.e.w))*.57+3.84;
 for(const e of roads){
  const arcade=e.name===F,first=kerb(e.a),end=e.len-kerb(e.b),length=end-first;
  if(length<8)continue;
  const count=Math.max(1,Math.round(length/(arcade?23.33:18.841))),step=length/count;
  for(const s of [-1,1]){
   if(e.name===Y&&s===1&&e.x<=-2247)continue;
   const angle=Math.atan2(s*e.v,-s*e.u);
   for(let j=0;j<count;j++){
    const t=first+step*(j+.5),seed=Math.abs(73*e.x+j*197+137*e.z+61*s)%353;
    const f=arcade?3+(seed%9===3?1:0):e.name===M||e.name===A||e.name===Y?3+seed%3:2+seed%2;
    const h=arcade?5.041+3.524*(f-1):3.521*f+.811;
    const gap=arcade?2.325:3.701;
    // Leave short spaces open when a shop would project into the corner.
    fit:for(const scale of [1,.72,.48])for(const d of [17+(seed%4),13.435,10.151]){
     const w=step*scale-.457;
     if(w<6.421)break;
     const {x,z}=pose(e,t,-s,e.w/2+gap+d/2);
     const lot=parcel(x,z,angle,w,d,{key:'bazaar'+serial,baxian:true,reserved:true,arcade,shop:true,
       f,n:Math.max(2,Math.round(w/(arcade?4.441:4.907))),h,seed,road:e.name});
     if(!clear(lot)||!dry(lot))continue;
     if(arcade)arcades.push(lot);
     reserve(lot);serial++;break fit;
    }
   }
  }
 }
 // Intra-block houses in parallel files at the rear of the shops.
 for(const [ax,az,bx,bz,distance] of [
  [-2238,-425,-2123,-500,126],[-2165,-326,-2058,-393,116],[-2353,-350,-2238,-425,119],
  [-2058,-393,-1944,-461,121],[-1944,-461,-1880,-501,125],[-2057,-263,-1999,-289,119],
  [-1878,-353,-1813,-402,119],[-2030,-569,-1961,-614,122],[-2306,-241,-2165,-326,112],
  [-2267,-156,-2163,-209,105],[-2123,-500,-2030,-569,125]
 ]){
  const len=Math.hypot(bx-ax,bz-az),u=(bx-ax)/len,v=(bz-az)/len;
  for(let j=0;j<5;j++)for(const t of [.5,.25,.75]){
   const y=distance*.5+(j-2)*11.67,x=ax+u*len*t-v*y,z=az+v*len*t+u*y;
   for(const w of [len*.587,len*.329,18.24]){
    const q=parcel(x,z,Math.atan2(-v,u),w,8.91,{key:'courts'+serial,lane:true,f:2,n:Math.round(w/4.212),h:7.485,
      seed:serial*31%271,baxian:true,reserved:true});
    if(!clear(q)||!dry(q))continue;
    reserve(q);serial++;break;
   }
  }
 }
}
// Use the same chainage for the facing pavement and the parallel curb.
// A car left on the approach must not mask a ticket window at street level.
function overlooks(net,byKey,views,world,arcades){
 function add(label,alias,road,X,Z,key,tilt,fov,inset=1.41,side=0,aim=null){
  const {e,d,x,z}=net.nearest(X,Z,road),target=key==='world'?world:byKey.get(key);
  const focus=aim||target,sign=side||-Math.sign((target.x-x)*e.v-(target.z-z)*e.u);
  const step=pose(e,d,sign,e.w/2+inset),heading=Math.atan2(focus.x-step.x,focus.z-step.z);
  const k=(focus.x-x)*e.u+(focus.z-z)*e.v;
  const offset=d-Math.sign(k||1)*17;
  const bay=offset>6&&offset<e.len-6?offset:Math.min(e.len-6,Math.max(6,d+Math.sign(k||1)*17));
  views.push({...pose(e,bay,sign,e.w/2-2.052),e,d:bay,sign,name:road,road,baxian:true,boulevard:true,
    label,alias,siteCenter:target,facade:focus,desc:'在'+road+'一侧看'+target.name+'，可步行沿街参观。',
    stroll:{...step,heading,streetView:{heading,tilt,fov}}});
 }
 add('八仙桥街景','八仙桥路口 金陵中路 西藏南路 八仙橋',K,-2009,-285,'golden',.265,63,1.78,0,point(byKey.get('golden'),-10.24,13.875));
 add('爱多亚路东望','大世界路口 荣记大世界 爱多亚路东段',A,-2174,-467,'world',.268,48,1.795,0,point(world,35,27));
 add('南京大戏院正面','上海音乐厅旧址 南京大戏院街景',A,-2246,-420,'nanking',.295,61);
 add('八仙桥青年会街景','青年会飞檐 西藏南路北望',M,-2019,-325,'baxYM',.481,73,1.986,0,point(byKey.get('baxYM'),0,18.81));
 add('八仙桥菜场街景','菜市街景 龙门路南望',B,-2151,-298,'baxMarket',.158,60);
 add('中法学堂操场','光明中学操场 中法学校操场',N,-1896,-210,'ecole',.138,58,10.375,-1,point(byKey.get('ecole'),0,-18.783));
 add('淮海东路','淮海东路街景 法租界宁波路 Rue de Ningpo',N,-1862,-225,'ecole',.104,68,1.635,1,point(byKey.get('ecole'),-17,-14.58));
 add('霞飞路东口','恩派亚街景 淮海中路东段',J,-2133,-95,'empire',.318,67);
 add('共舞台门前','大世界东门 荣记共舞台街景',A,-2044,-561,'commonStage',.359,67,1.2,0,point(world,-32.45,world.d/2));
 const q=arcades.find(a=>a.w>16&&a.x>-1900&&a.x<-1740);
 if(q){
  const step=point(q,0,q.d/2-1.92),{e,d,x,z}=net.nearest(step.x,step.z,F);
  const sign=Math.sign((step.x-x)*e.v-(step.z-z)*e.u),heading=q.angle+PI/2;
  views.push({...pose(e,d,sign,e.w/2-2.1),e,d,sign,name:F,road:F,baxian:true,boulevard:true,siteCenter:q,
    label:'八仙桥骑楼',alias:'金陵东路骑楼 公馆马路骑楼 云南南路骑楼',facade:point(q,10,q.d/2-1.92),
    desc:'站在法大马路有顶的柱廊里。沿橱窗走，到横路口才走出廊下。',
    stroll:{...step,heading,streetView:{heading,tilt:.026,fov:67}}});
 }
}
