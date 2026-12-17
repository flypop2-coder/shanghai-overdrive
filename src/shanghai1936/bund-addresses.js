// River sequence and occupancies from the address history and historic lot captions.
// https://mzj.sh.gov.cn/lnb-wsws/20200518/MZ_LNB12_9104.html
// https://www.virtualshanghai.net/Texts/Appendices?ID=6
// Dimensions are fitted to the 1936 street sheet. Fillet radii and ornamental
// details are inferred. Do not use modern street numbers as building dates.
export const bundStreet='黄浦滩路';
// Number, model, frontage station (northing), model envelope, street name, Latin alias, observation.
export const ledger=[
 [1,'asiatic',1056,[37,52,32],'亚细亚大楼','Asiatic Petroleum','爱多亚路转角的双柱门廊，上部半圆的断山花。1939 年增建第八层以前，主楼只有七层。'],
 [2,'club',1087,null,'上海总会','Shanghai Club','面朝江面的石柱与两座角塔。沿英国侨民俱乐部的门廊可以看到电车经过。'],
 [3,'union',1132,[42,43,38],'有利大楼','Union Building','广东路南侧的钢框架办公楼。注意转角的弧形窗带和顶上的穹顶。'],
 [5,'nisshin',1185,[39,48,30],'日清大楼','Nisshin Kisen','广东路北侧，底下三层较为简洁，上方三层的浮雕与出挑的檐口更加繁复。'],
 [6,'commercial',1215,[24,35,23],'中国通商银行','Imperial Bank of China','元芳弄南侧的尖顶山墙、尖券窗与坡屋面，低于相邻的航运大楼。'],
 [7,'northern',1249,[27,39,26],'大北电报公司旧址','Former Great Northern Telegraph','两座弧顶下是旧电报大楼。1922 年大北公司已迁往爱多亚路，现可去新址交发电报。'],
 [9,'steam',1280,[31,44,20],'轮船招商局','China Merchants Steam Navigation','福州路口的红砖三层楼，外廊用浅色石线收边。'],
 [12,'hsbc',1335,null,'汇丰银行','Hongkong and Shanghai Banking Corporation','汇丰银行大楼占了十至十二号地块。江边可以看到宽阔的柱廊和中央穹顶。'],
 [13,'customs',1403,null,'江海关','Custom House','汉口路口，石质门廊上方矗立着四面钟塔。'],
 [14,'communications',1467,[32,39,29],'交通银行旧楼','Bank of Communications','汉口路北侧仍为原德华银行的转角塔楼。今天所见的交通银行大楼在战后重建。'],
 [15,'central',1498,[27,44,21],'中央银行','Russo Chinese Bank','原华俄道胜银行的三层石砌立面，中央银行于 1928 年迁入。'],
 [16,'taiwan',1528,[27,38,23],'台湾银行','Bank of Taiwan','九江路南侧，东立面四根大柱朝江，厚重的基座托起上层。'],
 [17,'press',1570,[31,50,43],'字林西报大楼','North China Daily News','九江路北侧石材报馆，深窗、竖向石柱和高处的雕饰沿街展开。'],
 [18,'chartered',1597,[25,46,27],'麦加利银行','Chartered Bank','汇中饭店以南，五层楼，入口上方的柱廊与石栏组成横向分层。'],
 [19,'palace',1631,null,'汇中饭店','Palace Hotel','南京路南侧，沿江的窄立面向南京路转折。'],
 [20,'cathay',1691,null,'华懋饭店','Cathay Hotel Sassoon House','南京路北侧，沙逊大厦的铜皮屋顶与街对面的汇中饭店相望。'],
 [23,'piling',1737,[38,68,29],'中国银行工地','Bank of China','1936 年 10 月奠基。两座桩架与临街工棚依据施工照片推绘，未能确定十二月当日的施工进度。'],
 [24,'yokohama',1769,null,'横滨正金银行','Yokohama Specie Bank','古典柱式门廊，南边是中国银行的建设用地。'],
 [26,'yangtze',1794,[21,39,32],'扬子保险大楼','Yangtsze Insurance','夹在横滨正金银行与怡和洋行之间的窄地块，成组窗洞直达上层。'],
 [27,'jardine',1828,null,'怡和洋行','Jardine Matheson','北京路南侧的石柱办公楼，沿江展开横向三段式立面。'],
 [28,'glen',1877,[29,43,40],'格林邮船大楼','Glen Line','北京路北侧的邮船公司大楼。顶层的塔楼可从江岸辨认。'],
 [29,'indochine',1903,[25,42,25],'东方汇理银行','Banque de l Indochine','东方汇理银行的石雕窗楣和檐口，北侧转入领事署花园。'],
 [33,'consulate',1993,[58,44,17],'英国领事署','British Consulate','领事署掩映在树木之间，清水砖墙，底层五孔券廊，上层为内阳台。']
];
export const newLots=ledger.filter(row=>row[3]);
export const bundIds=new Map(ledger.map(row=>[row[1],row]));
export const bundSizes={...Object.fromEntries(newLots.map(([,id,,size])=>[id,size])),cable:[35,31,34]};
// Survey anchors refer to the street centreline. Use the corresponding
// straight segment for both the facing angle and the curb offset.
export function station(net,north){
 const z=-north;
 const e=net.edges.find(e=>e.name===bundStreet&&e.Z<=z&&z<=e.z);
 return {e,x:e.x+(z-e.z)*e.u/e.v,z};
}
export const bundEntries=newLots.map(([,id,n,,name,,desc])=>[id,bundStreet,0,-n,1,0,name,desc]);
// Name and anchor on the historical building layer. Numbering differs in
// the Shanghai Telecom Museum and Virtual Shanghai records (4 vs 34).
bundEntries.push(['cable','爱多亚路',-942,-1021,0,1,'大北电报局',
 '大北公司于 1922 年迁入爱多亚路。沿巨柱间的入口进营业厅，可在填报台写一份家电。']);
