// The 1935 harbour charts locate the industrial compounds, not individual
// doors. Layouts below are fitted to the reconstructed public streets.
// https://gis.sinica.edu.tw/shanghai/
// https://www.thepaper.cn/newsDetail_forward_15708778
// https://www.jfdaily.com/sgh/detail?id=4022948
// https://paper.xinmin.cn/html/xmwb/2024-03-23/12/181301.html
// Local +Z faces the street. Keep the label, collision plot and renderer
// together even where the closest unnamed alley is behind the building.
export const bankLots=[
 ['rail','吴淞车站','同济南路',-748,-16483,1.549,84,40,9,'吴淞火车站 淞沪铁路 吴淞站 Woosung',
  '同济南路自车站向北折西，通往同济大学。站台、木构候车室与行包房按铁路位置及后来的站房记述推绘。'],
 ['fish','吴淞鱼市','吴淞外马路',-197,-16437,-2.58,60,28,6,'淞浦路 水产码头 鱼行',
  '三四十年代码头贸易集中于外马路。鱼市借沿江水产交易的地方记述推绘，未能核定一九三六年摊位及门牌。'],
 ['coach','天灯口接驳站','高桥码头路',5730,-12424,-2.916,46,22,5.8,'高桥汽车站 天灯口汽车站 高桥港 海高',
  '高桥港口的渡客可在此换乘汽车往镇上及海滨。候车棚、车型、车色及站牌据当年交通形式推绘。'],
 ['guang','光华火油公司','光华栈道',4076,-13489,2.889,116,88,17.2,'光华油栈 高桥沙',
  '高桥沙沿江仓栈。一九三五年港图与一九三七年《高桥区图》可互证厂址，库房、罐位和装卸区按地块推绘。'],
 ['dong','东沟油栈','东沟街',6839,-7337,-.022,146,124,18,'东沟油库 美孚火油栈 美孚石油公司',
  '一九三〇年美孚取得东沟岸线后，建有大小油池十四座。数量按记载，尺寸、排列及临街门房按地形推绘。'],
 ['west','西渡货栈','西渡通道',4818,-3426,-.99,42,20,6.5,'西渡栈房 洋泾',
  '西渡为沪淞长渡沿途停靠点。靠岸的杂货栈与脚行按沿江转运场景推绘，未核定商号。'],
 ['town','唐家桥茶肆','高桥西街',7833,-13213,.72,34,19,8,'高桥茶馆 清溪 唐家桥茶馆',
  '临近高桥港与唐家桥的西街。木板铺门、茶座、老虎灶与沿街市面为时代场景推绘。']
];

export function bankAddress(net,site){
 const {x,z,a,b,d,name,road,alias,desc}=site;
 const facade={x:x-b*d/2,z:z+a*d/2};
 const hit=net.nearest(facade.x,facade.z,road);
 const sign=Math.sign((facade.z-hit.z)*hit.e.u-(facade.x-hit.x)*hit.e.v)||1;
 const at=net.place(hit,sign);
 // The public apron ends just outside the collision footprint. The
 // tank-yard walls and stalls are not an open walkable polygon.
 const dx=facade.x-hit.x,dz=facade.z-hit.z,l=Math.hypot(dx,dz);
 net.forecourts.push({x:hit.x,z:hit.z,u:dx/l,v:dz/l,len:l-.15,width:Math.min(9,site.w*.34)});
 return {...at,label:name,name:road,alias,desc,siteCenter:site,harbour:site,facade};
}
export function riverDistrict(x,z){
 return z<-16180&&z> -17100&&x>-777&&x<165||
  x>7470&&x<8320&&z< -12800&&z> -13662||
  x>6760&&x<7370&&z> -7500&&z< -7040;
}
