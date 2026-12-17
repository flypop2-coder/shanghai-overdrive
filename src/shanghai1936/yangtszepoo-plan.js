// Period survey, WGS84 metres registered to the surviving street junctions.
// https://gis.sinica.edu.tw/shanghai/ 1932 (1:12000), 1936 (1:31580),
// 1937 (1:20000), all show the power station WEST of Tongting Road.
// The plans distinguish industrial parcels, not every internal wall.
// Internal dimensions and yard lanes are estimates based on archival views.
function survey(x,z,X,Z,lo,hi){
 const angle=Math.atan2(z-Z,X-x),a=Math.cos(angle),b=Math.sin(angle);
 return {x,z,angle,lo,hi,
  world:(u,v)=>({x:x+u*a+v*b,z:z-u*b+v*a}),
  local:(X,Z)=>[(X-x)*a-(Z-z)*b,(X-x)*b+(Z-z)*a],
  rows:[],walks:[]};
}
export const west=survey(2346,-3198,2730,-3233,-181,378);
export const east=survey(5042,-5019,5307,-5255,6,602);
export const yards=[west,east];
export const station={u:244,v:316},gate={u:126,v:43};
// Existing landmark meshes have their front in +Z. The common frame used
// for the yard and pedestrian survey has the river in +Z instead.
export function worksLot(id,parcel,info){
 const [s,{u,v},w,d]=id==='turbine'?[east,station,160,85]:[west,gate,108,66];
 const {x,z}=s.world(u,v);
 return parcel(x,z,s.angle-Math.PI,w,d,{...info,id,works:true});
}

function row(s,key,u,v,w,d,h,name=''){
 const q={key,u,v,w,d,h,name};
 s.rows.push(q);return q;
}
const w=(...args)=>row(west,...args),e=(...args)=>row(east,...args);
// The mill on the other side of Ward Road was a separate compound.
// https://m.thepaper.cn/newsDetail_forward_29331184
w('ewo',-108,44,130,35,17.5,'怡和纱厂');
w('waste',-151,104,44,54,9.5);
w('store',-81,103,77,49,13.4);
w('shed',-110,174,116,45,9.2);
w('shed',-114,229,112,46,9.2);
w('quarters',-73,288,24,28,12.2);
w('store',-130,294,81,51,13.4);
w('cotton',-116,352,107,38,9.2);
w('cottage',33,45,38,29,11.8);
w('redhall',245,35,91,43,15.3,'水厂工场');
w('store',331,41,53,50,13.4);
w('engine',207,318,66,54,18.7,'水厂引擎间');
w('flue',245,331,7.8,7.8,32.68);
w('redhall',81,347,85,38,15.3);
w('redhall',307,322,77,39,15.3);
w('pump',145,358,23,18,8.84);
w('pump',226,362,24,16,8.84);
// The pre-war inventory in the Yangpu district gazetteer. Counts describe
// the transition to rapid filters, not a measured December 1936 survey.
// https://szb.shyp.gov.cn/dqw/zzlt/20140122/56869.html
for(let i=0;i<7;i++)w('settler',34+50.5*i,254,44,47,1.15);
for(let i=0;i<3;i++)w('rapid',57+110*i,199,95,35,1.32);
for(let i=0;i<5;i++)w('covered',19+31*i,303,26,28,1.61);
for(let j=0;j<2;j++)for(let i=0;i<13;i++)
 w('sand',22+27.1*i,109+j*41,23.62,36.8,.81);

// Power-house, belt trestles and low stacks as seen from the Whangpoo.
// https://www.hpcbristol.sjtu.edu.cn/visual/ro-n0742
// The 105 m flue and the later concrete stacks are excluded.
e('office',179,40,56,44,14.2,'上海电力公司');
e('switch',281,46,89,50,14.65,'电厂值班室');
e('store',195,119,74,67,13.4);
e('service',298,130,60,72,12.82);
e('service',192,217,63,71,12.82);
e('enginehall',292,221,62,75,26.68,'老汽机房');
e('coal',86,218,106,187,5.4,'煤场');
for(const x of [46,108])e('crane',x,365,52,37,26.4);
for(const u of [43,111])e('kiln',u,57,54,76,12);
// https://www.thepaper.cn/newsDetail_forward_25860790
// South sheds have north lights, the 1935 additions across Yangtszepoo
// Road have a different enclosed construction.
e('yarn',406,38,61,53,12.9,'裕丰纱厂');
e('tower',388,88,10,10,29.56);
e('milloffice',512,32,94,38,13.2);
e('store',582,55,33,77,13.4);
e('weave',482,114,145,84,10.5,'织布工场');
e('weave',409,223,87,96,10.5);
e('weave',515,223,96,96,10.5);
e('cotton',433,318,127,61,9.2);
e('north',505,-87,162,117,12.7,'裕丰北厂');
west.walks=[
 [6,126,8.1,126,83,371,83],[4,126,83,-3,83,-3,380],
 [6,373,7,373,283,8,283],[5,160,283,160,376,249,372,350,356],
 [5,160,376,-3,380],[4,2,173,372,173],[4,2,222,372,222],
 [4,191,9,191,83],[4,-34,17,-37,135,-48,257,-58,379],
 [4,-101,14,-101,22],[4,-34,70,-178,70],[5,-37,138,-180,138],
 [5,207,283,207,290],[4,351,281,351,356]
];
east.walks=[
 [6,220,7.9,220,77,248,77,248,268,151,268,151,381],[3.6,220,17,281,17,281,20],
 [5,248,77,335,77,335,367,151,387],[4,145,37,145,183,145,316,7,316],
 [5,335,173,144,173],[4,25,105,145,105],
 [6,450,7.9,450,65,400,65,400,165,579,165],
 [4,458,165,458,279,364,279],[5,364,99,400,99],
 [4,408,165,365,165],[4,518,279,458,279],[4,573,164,573,100],
 [4,417,-24,417,-152,589,-152],[4,360,352,459,354]
];

// Wall piers flank walkable entrances. The gaps are shared by the
// model, map and foot collision, including the cross streets.
for(const [s,z,spans]of [
 [west,20.6,[[-176,-108],[-94,-49]]],
 [west,13,[[8,68],[184,187],[196,367]]],
 [east,12,[[14,99],[113,211],[230,321]]],
 [east,10,[[368,442],[461,592]]],
 [east,-23,[[427,512],[523,591]]]
])for(const [l,r] of spans)row(s,'wall',(l+r)*.5,z,r-l,.86,2.31);
const abs=Math.abs;
export function worksTop(q,x,z,pad=0){
 const a=abs(x);
 if(q.id==='waterworks'){
  if(Math.hypot(a-12.36,z-27)<5.7+pad)return 12.98;
  if(abs(z-27)<1.12+pad&&a>5.42-pad)return a>15?6.43:6.53;
  if(abs(x-23)<3.6+pad&&abs(z+23)<3.6+pad)return 28.91;
  if(a>30.8-pad&&a<47.1+pad&&abs(z-1)<19.66+pad)return 10.91;
  if(a>6.4-pad&&a<31+pad&&abs(z+1)<8.1+pad)return 13.54;
  if(abs(x+8)<27.51+pad&&a>6.4-pad&&abs(z+21)<10.1+pad)return 16.18;
  return 0;
 }
 if(q.id==='turbine'){
  for(const [u,v,w,d,H]of [[42,13,68,46,40],[-34,9,80,42,33]]){
   if(abs(x-u)>w/2+pad||abs(z-v)>d/2+pad)continue;
   const step=(w-6)/4;
   for(let j=0;j<4;j++)if(Math.hypot(x-u-(j-1.5)*step,z-v-(j%2===0?8:-5))<3.51+pad)return H===40?69.96:56.96;
   return H+(abs(z-v+6)<3.41+pad?4.22:.34);
  }
  if(abs(z+26)<12.3+pad&&abs(x+12)<60.5+pad)return abs(z+32)<3.43+pad?25.23:21.32;
  if(abs(x-45)<11.51+pad&&z<-37.5+pad)return 15.35;
  if(x<0&&abs(z-34)<2.4+pad)return 10.4+(x+76)*.325;
  return 0;
 }
 if(q.key==='weave'||q.key==='shed'){
  const pitch=q.d/Math.round(q.d/6);
  const f=((z+q.d*.5)/pitch)%1;
  return q.h-2.5*Math.max(0,Math.min(1,f));
 }
 if(q.key==='ewo'){
  if(z< -q.d/2+3&&[q.w/2-5.2,q.w/4].some(k=>abs(a-k)<4.9+pad))return q.h;
  return q.h-2.912;
 }
 if(q.key==='crane')return q.h;
 return q.h;
}
// Limit paving, pedestrian support and the paper map to the same strips.
// Land tapers towards the Tinghai crossing. No new ground over the river.
export function edge(s,u){
 if(s===west)return u< -24?396:395-.091*u-(u>266?.043*(u-266):0);
 return Math.min(404-.094*u,895-1.098*u);
}
export function shoreline(s){
 const row=[];
 for(let u=s.lo;u<s.hi;u+=6)row.push([u,edge(s,u)]);
 row.push([s.hi,edge(s,s.hi)]);return row;
}
function upper(s,u){
 if(s===west)return u<0?17-.028*u:10;
 if(u>=416&&u<=596)return -155;
 return 9;
}
function ground(net,slots,x,z,best){
 const s=x>4300?east:west;
 if(s===east?(x<4980||x>5720||z> -4640||z< -5570):(x<2145||x>2790||z< -3260||z> -2770))return best;
 const [u,v]=s.local(x,z);
 if(u<s.lo-3||u>s.hi+3||v<upper(s,u)-6||v>edge(s,u)+2)return best;
 if(net.wet(x,z))return best;
 best=Math.max(best,Math.min(1,edge(s,u)+1-v));
 for(const q of slots.at(x,z)){
  if(!q.works)continue;
  const a=(x-q.x)*q.a+(z-q.z)*q.b,b=(z-q.z)*q.a-(x-q.x)*q.b;
  if(q.id){
   if(abs(a)<q.w/2+.27&&abs(b)<q.d/2+.27&&worksTop(q,a,b,.2))return -1;
  }else best=Math.min(best,Math.max(abs(a)-q.w/2,abs(b)-q.d/2));
 }
 return best;
}
export function shipyards(net,parcel,slots,barriers){
 const lots=[],places=[];
 for(const s of yards){
  for(const o of s.rows){
   const {x,z}=s.world(o.u,o.v),q=parcel(x,z,s.angle,o.w,o.d,{...o,reserved:true,works:true});
   lots.push(q);slots.add(q,x,z,x,z,Math.hypot(q.w,q.d)*.5+10);
  }
  // These keep procedural blocks out of courtyards. They are not walls.
  for(let a=s.lo;a<s.hi;a+=36){
   const b=Math.min(s.hi,a+36),u=(a+b)*.5,l=upper(s,u),r=edge(s,a);
   const {x,z}=s.world(u,(l+r)*.5);
   const q=parcel(x,z,s.angle,b-a,r-l,{});
   barriers.add(q,x,z,x,z,Math.hypot(q.w,q.d)*.5+17);
  }
 }
 function stop(s,label,alias,desc,park,[u,v,U,V,pitch,lookUp=0],road='杨树浦路'){
  const a=s.world(...park),hit=net.nearest(a.x,a.z,road),{e}=hit;
  const b=s.world(u,v),c=s.world(U,V);
  const sign=Math.sign((b.x-hit.x)*e.v-(b.z-hit.z)*e.u)||1;
  const o={...net.place(hit,sign),label,name:road,road,alias,desc,boulevard:true,works:true,
   facade:c,siteCenter:b,stroll:{...b,pitch,lookUp,heading:Math.atan2(c.x-b.x,c.z-b.z)}};
  places.push(o);return o;
 }
 function inside(o,s,id,key,mark,event,u,v,approach){
  const front=s.world(u,v),door=s.world(u,v-1.79);
  Object.assign(o,{id,front,door:{...door,heading:s.angle},exit:{...s.world(u,v-2.44),heading:s.angle+Math.PI},
   angle:s.angle+Math.PI,reach:0,title:o.label,mark,event,approach:approach.map(p=>s.world(...p)),
   siteCenter:lots.find(q=>q.key===key)});
 }
 stop(west,'怡和纱厂','怡和紗廠 英商 怡和纺织 Ewo Cotton Mill 杨树浦路670号','华盛路西侧的大工场，沿街立面设成排高窗和角塔。',[-116,3],[-100,17,-139,33,-.68,.221]);
 stop(west,'怡和棉栈','怡和纱厂仓库 废纺车间 棉花 英商','从栈房北面看棉包和纺织厂的锯齿形天窗。',[-24,191],[-96,330,-74,347,.026],'华盛路');
 stop(west,'水厂门楼','杨树浦路830号 上海自来水公司 洋泾水厂 上海自来水厂','从两座门塔间步入水厂。院落向南通往引擎间和江岸。',[126,0],[126,8.67,126,31,-.983,.287]);
 stop(west,'水厂慢滤池','英式慢滤池 滤水池','从北场望向成排水池，快滤工场和沉淀池在南面。',[370,0],[276,130,204,79,2.08,.153]);
 stop(west,'水厂快滤池','美式快滤池 三组二十四格','沿池边走道看快滤池组与金属栏杆。',[393,174],[316,176,285,227,2.01,.153],'威妥玛路');
 stop(west,'水厂沉淀池','沉淀蓄水池 清水池','横向排列的七座沉淀池。水池数参考地方志记载的战前改扩建规模，具体排列为推绘。',[393,233],[244,282,204,229,1.946,.203],'威妥玛路');
 stop(west,'水厂江岸','上海自来水厂 取水房 黄浦江','站在水厂临江一侧看垛口、引擎间与高砖烟囱。',[390,270],[160,378,234,303,-.754,.167],'威妥玛路');
 inside(stop(west,'水厂引擎间','机器间 蒸汽机 飞轮 活塞 供水 水厂','沿水池西侧向南，到引擎间看蒸汽机带动大飞轮。',[126,0],[207,288,207,300,-.728,.2]),
  west,'pumping','engine','水','飞轮 · 长轴与往复活塞',207,291,[[126,8],[126,83],[-3,83],[-3,283],[207,283]]);
 stop(east,'电厂锅炉房','江边电站 锅炉间 钢烟囱 美商上海电力公司 上海电力厂','在洞庭路西侧的厂内通道看高钢窗、锅炉房和烟囱群。',[350,243],[147,231,192,284,-1.242,.373],'洞庭路');
 stop(east,'电厂煤场','电厂堆煤场 码头 桁架','从煤场西边看堆煤和临江的桥式卸煤设备。',[0,107],[27,133,79,354,.366,.107],'腾越路');
 stop(east,'江边电站码头','杨树浦发电所 黄浦江 卸煤机 输煤 码头','从江岸看卸煤桁架，身后是黄浦江。',[0,298],[179,383,58,372,-.918,.203],'腾越路');
 stop(east,'上海电力公司江岸','上海電力公司 Shanghai Power Company 江边电站','从江边看英文厂牌和汽机房。没有加入战后高烟囱。',[346,277],[236,378,190,337,-1.06,.26],'洞庭路');
 inside(stop(east,'电厂值班室','电气控制室 上海电力公司 值班簿 电表','走进仿照旧照片布置的值班室，看表盘、长明灯与交班簿。',[221,0],[281,18.11,281,47,-.67,.237]),
  east,'meters','switch','电','读表 · 交班记录',281,21,[[220,17],[281,17]]);
 stop(east,'裕丰纱厂','裕豐紗廠 东洋纺织 裕丰纺织 十七棉 Toyo Cotton Mill','洞庭路以东、定海路以西，隔街是三十年代增建的北厂。',[451,0],[456,6.7,395,38,-.618,.215]);
 stop(east,'裕丰纱厂北厂','裕丰北厂 十七棉 北部封闭式厂房','杨树浦路以北的封闭式厂房，位于内江路与定海路之间。',[463,0],[428,-13,521,-71,-.64,.11]);
 stop(east,'裕丰锯齿屋顶','锯齿天窗 玻璃天窗 裕丰纱厂车间','从厂内通道看天窗与山墙的连续起伏。',[350,174],[362,164,428,191,-.89,.151],'洞庭路');
 inside(stop(east,'裕丰织布工场','纱厂织机 织布车间 棉纱 织样 经纱 纬纱','从北面进入厂房，沿天窗下的过道观看织布，领取织样。',[450,0],[448,68.99,450,82,-.52,.22]),
  east,'weaving','weave','纱','织机 · 经线与纬线',448,72,[[450,3],[450,64]]);
 return net.works={lots,places,ground:(x,z,best)=>ground(net,slots,x,z,best)};
}
