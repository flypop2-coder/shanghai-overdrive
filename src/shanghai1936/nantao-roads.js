import {wenmiaoStreets} from './wenmiao-plan.js';
// Nantao. Reconcile the 1936 topographic map with the detailed street
// plan published the following year. Trace in the atlas' metre grid,
// fixing the ends at the existing city gates, ferryheads and South Station.
// https://gis.sinica.edu.tw/shanghai/ Shanghai_31580_1936 & Shanghai_20K_1937_1
// z17 x109767–74 y53554–65. Intermediate street widths are estimates.
const east=[
 ['里咸瓜街',5.3,-214,-144,-178,-43,-116,58,-36,182,-34,300],
 ['外咸瓜街',5.3,-136,-167,-91,-74,-36,12,35,107,107,180,173,211],
 ['宝带弄',4.3,-253,22,-178,-43,-91,-74,18,-75],
 ['街巷',4.7,-214,144,-116,58,-36,12,44,-41],
 ['街巷',4.8,-174,271,-36,182,35,107,147,93],
 ['篾竹路',6.4,-182,555,-44,543,91,552,232,546,347,519,448,550,539,543],
 ['万聚街',5.5,-54,351,-44,543,-37,685,-12,819,-22,918],
 ['豆市街',5.8,76,318,82,409,91,552,95,687,107,841],
 ['王家码头路',7.8,-215,680,-37,685,95,687,262,705,408,700,509,707,607,714],
 ['永宁街',5.6,145,300,190,375,210,456,232,546,262,705,284,745,311,850],
 ['街巷',5.1,-44,543,68,413,82,409,190,375,307,334,323,316,372,261],
 ['街巷',5.2,91,552,190,463,210,456,316,421,403,458,419,465,480,423],
 ['万裕街',6.3,307,334,316,421,347,519,408,700,453,801,485,921,491,1102,441,1229,365,1343,239,1455],
 ['新码头街',6,408,700,425,648,488,643,574,624],
 ['丰记码头街',5.1,347,519,410,472,419,465,517,492],
 ['南仓街',7.5,-206,784,-12,819,107,841,311,850,453,801,548,821,645,840],
 ['小南门街',5.6,-263,908,-22,918,83,965,213,997,270,1004,288,1106,300,1186,236,1307,190,1397],
 ['外仓桥街',5.6,107,841,83,965,58,1128,75,1261],
 ['街巷',4.7,-22,918,-59,1057,-87,1208],
 ['街巷',4.6,-59,1057,58,1128,173,1174,288,1106],
 ['竹行街',5.2,311,850,270,1004],
 ['天主堂弄',5.3,311,850,346,930,419,925,485,921,575,941,666,961],
 ['赖义码头街',6.4,288,1106,418,1128,491,1102,572,1088,650,1074],
 ['天主堂弄',5.33,419,925,416,1032,418,1128],
 ['会馆街',6.1,418,1128,398,1232,365,1343],
 ['多稼路',7.1,365,1343,444,1287,542,1197,604,1200],
 ['街巷',4.9,441,1229,542,1197],
 ['街巷',5.2,453,801,538,791,627,781],
 ['街巷',4.9,95,687,134,779,107,841],
 ['街巷',5.4,347,519,404,565,473,600],
 ['街巷',5.2,349,350,406,373,450,379],
 ['街巷',4.6,75,1261,54,1391,106,1570],
 ['大兴街',8.4,-1012,1054,-1123,1111],
 ['黄家阙路',9.9,-1123,1111,-1021,1251],
 ['车站路',11,-1021,1251,-833,1737,-733,1949],
 ['车站路',11,-499,1612,-324,1903],
 ['方浜桥路',9,-1714,537,-1540,542],
 ['沪军营路',10,-41,1693,99,1750,212,1744,343,1738],
 ['高昌庙路',9,-1056,2618,-879,2788],
 ['街巷',5.1,173,1174,121,1316],
 ['街巷',5,173,1174,183,1131,270,1004]
];
// Intermediate junctions on the existing main roads. Keep their original
// endpoints and indices so route ids, terminals and ferry approaches survive.
const cuts=[
 [-68,-187,-136,-167,-214,-144],
 [-320,-121,-253,22,-214,144,-174,271],
 [266,157,354,234,372,261,450,379,480,423,500,453,517,492,539,543,574,624,593,669,607,714,627,781,645,840,662,895,666,961,669,1021,650,1074,604,1200,541,1350,417,1597],
 [-68,-187,18,-75,44,-41,147,93,192,151],
 [219,185,323,316,349,350,403,458,410,472,448,550,473,600,488,643,509,707,538,791,548,821,564,868,575,941,588,1032,572,1088,542,1197,423,1329,239,1455],
 [-646,1618,-499,1612,-332,1605,-298,1585],
 [-180,384,-54,351,76,318,145,300,173,211],
 [-144,1189,-87,1208,75,1261,121,1316,190,1397,239,1455]
];
const mark=p=>[p[0],p[1],p.at(-2),p.at(-1)].join('/');
const byEnds=new Map(cuts.map(p=>[mark(p),p]));

// Track families traced from the two tram sheets in the 1936 Shanghai
// traffic map. The fare-stage names are documented, stop offsets and
// turning geometry approximate. https://m.thepaper.cn/baijiahao_8695011
const stops=[
 [-226,-140,'东门路','12'],[205,104,'关桥','12'],[500,453,'大码头','12'],
 [662,895,'王家码头','12'],[417,1597,'董家渡','12'],[212,1744,'薛家浜','12'],
 [-41,1693,'沪军营','12'],[-589,2136,'南火车站','14'],[-879,2788,'高昌庙','14'],
 [-320,-121,'小东门','123'],[-174,271,'大东门','23'],[-263,908,'小南门','23'],
 [-752,973,'大南门','23'],[-1012,1054,'尚文门','234'],[-1123,1111,'黄家阙路','24'],
 [-833,1737,'地方法院','24'],[-1662,655,'南阳桥','24']
];
export function southStreets(plan,roads,book){
 const firstSouth=roads.length;
 if(plan.services['华商1'])return {...plan,roads,book,firstSouth:plan.firstSouth};
 const services={...plan.services};
 for(let i=1;i<=4;i++)services['华商'+i]=[];
 const halts=plan.halts.map(([x,z,title,lines])=>[x,z,title,[...lines]]);
 for(const [x,z,title,ids] of stops)halts.push([x,z,title,Array.from(ids,k=>'华商'+k)]);
 for(const [x,z,_,lines] of halts){
  if(x===-1540&&z===542)lines.push('华商2','华商3','华商4');
  if(x===-628&&z===-598)lines.push('华商3');
 }
 for(const [n,w,...p] of east)roads.push([n,w,0,...p]);
 Object.assign(book,{
  里马路:['LEE MA LOO','中山南路'],外马路:['WAI MA LOO','外马路'],
  东门路:['TUNG MEN ROAD','东门路'],白渡路:['PAKTOO ROAD','复兴东路'],
  方浜桥路:['方浜路','老西门回车线'],肇周路:['南阳桥','西藏南路'],
  小东门路:['PETITE PORTE DE L’EST','方浜东路'],王家码头路:['WONG KA WOO','王家码头路'],
  车站路:['STATION ROAD','南车站路'],黄家阙路:['','黄家阙路'],康衢路:['','中山南路南段']
 });
 const count=roads.length;
 for(let i=0;i<count;i++){
  const r=roads[i],[old,w,track,x,z]=r;
  const newEnd=byEnds.get(mark(r.slice(3)));
  let name=old,width=w,lines='';
  if(old==='外马路')name='里马路';
  if(old==='中山南路'){
   name=z<1738?'外马路':'康衢路';
   if(z<1738)lines='12';
   if(x===417&&z===1597){
    roads[i]=[name,width,1,x,z,343,1738];
    for(const k of '12')services['华商'+k].push(i);
    roads.push(['康衢路',width,0,343,1738,106,1916]);
    continue;
   }
  }
  if(old==='东门路'){
   // The rebuilt 1930 cross section was 18–20 m including both walks.
   // https://www.thepaper.cn/newsDetail_forward_4211317
   width=11.2;
   if(x!==-1)lines='12';
  }
  if(old==='中华路')lines=x===-1540?'3':x< -1012?'234':'23';
  if(old==='中华路'&&x===-752){
   roads[i]=[old,w,1,x,z,-1012,1054];
   for(const k of '23')services['华商'+k].push(i);
   for(const k of '234')services['华商'+k].push(roads.length);
   roads.push([old,w,1,-1012,1054,-1109,1037,-1262,968]);
   continue;
  }
  if(old==='中华路'&&x===-332)lines='3';
  if(old==='法华民国路')lines='3';
  if(old==='肇嘉浜路'&&x>=-174)name='白渡路';
  if(old==='蓝维霭路'&&x===-1714&&z===537){name='肇周路';lines='24';}
  if(old==='方浜桥路')lines='24';
  if(old==='肇嘉浜路'&&x===-1662){name='和平路';lines='24';}
  if(old==='斜土路'&&x>=-1172&&z>1500){
   name='国货路';
   if(x===-298)lines='12';
  }
  if(old==='车站前路'||old==='高昌庙路')lines=x===-324?'1':'14';
  if(old==='大兴街'||old==='黄家阙路')lines='24';
  if(old==='普育路'&&x===-733&&z===1949){name='车站路';lines='4';width=10.3;}
  if(old==='沪军营路')lines='12';
  const p=newEnd||r.slice(3);
  // The south station and East Gate services split at the courthouse.
  if(old==='斜土路'&&x===-1172&&z===1865){
   roads[i]=[name,width,0,x,z,-833,1737];
   services['华商2'].push(roads.length);
   roads.push([name,width,1,-833,1737,-646,1618]);
   continue;
  }
  if(old==='斜土路'&&x===-646&&z===1618){
   roads[i]=[name,width,1,x,z,-499,1612];
   services['华商2'].push(i);
   services['华商1'].push(roads.length);services['华商2'].push(roads.length);
   roads.push([name,width,1,-499,1612,-332,1605,-298,1585]);
   continue;
  }
  if(old==='车站路'&&x===-499)lines='1';
  if(old==='车站路'&&x===-1021){
   roads[i]=[name,width,1,x,z,-833,1737];
   services['华商2'].push(i);services['华商4'].push(i);
   services['华商4'].push(roads.length);
   roads.push([name,width,1,-833,1737,-733,1949]);
   continue;
  }
  if(name!==old||lines||newEnd||width!==w)roads[i]=[name,width,lines?1:track,...p];
  for(const digit of lines)services['华商'+digit].push(i);
 }
 wenmiaoStreets(roads,book,services);
 return {...plan,roads,book,halts,services,firstSouth};
}
