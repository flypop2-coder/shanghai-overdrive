// Jessfield Park. Figure 2, panels I-ZS (north to the RIGHT on the
// diagrams), large lawn, lake, zoo, refreshment room, bandstand and pergola.
// https://www.jstage.jst.go.jp/article/jila/73/5/73_5_453/_pdf/-char/ja#page=4
// The minor paths, water edges, plantings and cages are interpretations.
// https://zh.wikisource.org/zh-hans/申報/1936/02/11
// https://www.shcn.gov.cn/col7698/20250609/1291565.html
// https://www.meet-in-shanghai.net/cn/district-level-cultural-relics-protection-point/marble-pavilion-028002/
const pi=Math.PI;
export const campusGrass=[
 [-8040,41,-7990,53,-7910,70,-7857,70,-7812,45,-7802,-22,-7720,-47,-7695,-98,-7758,-128,-8058,-438,-8109,-464,-8158,-448,-8110,-344,-8065,-258,-8050,-123,-8055,-29,-8091,19],
 [-8010,-510,-7988,-476,-7725,-187,-7660,-162,-7586,-264,-7595,-392,-7806,-420,-7873,-701,-8014,-726]
];
function line(s,step=4,loop=false){
 const a=[],n=s.length/2,at=(i,k)=>s[(loop?(n+i)%n:Math.max(0,Math.min(n-1,i)))*2+k];
 for(let j=0;j<n-(loop?0:1);j++){
  const m=Math.max(2,Math.ceil(Math.hypot(at(j,0)-at(j+1,0),at(j,1)-at(j+1,1))/step));
  for(let l=0;l<m;l++)for(let k=0;k<2;k++){
   const x=at(j, k),y=at(j+1,k),b=(y-at(j-1,k))*.42,c=(at(j+2,k)-x)*.42,t=l/m;
   a.push(x+(y-x)*t*t*(3-2*t)+b*t*(1-t)*(1-t)-c*(1-t)*t*t);
  }
 }
 if(!loop)a.push(...s.slice(-2));
 return a;
}
export const parkWater=[
 line([-7693,334,-7677,326,-7667,331,-7650,320,-7637,330,-7630,350,-7642,365,-7664,362,-7674,354,-7694,352],3,true),
 line([-7525,286,-7517,304,-7519,329,-7532,355,-7528,369,-7550,397,-7573,393,-7586,374,-7576,357,-7554,349,-7537,331],4,true)
];
export const marble={x:-7621,z:199,w:18,d:7,h:7};
export const parkLots=[
 ['marble',marble.x,marble.z,18,7,7,'大理石亭','','',0],
 ['stage',-7751,30,20.6,12.1,9.6,'露天音乐台','','',.143],
 ['summer',-7757,323,15.3,10.4,6.49,'园中茶室','','',pi/2],
 ['gardenHut',-7745,96,9,8,5.24,'北部茅亭','','',0],
 ['bear',-8106,126,20.65,15.57,6.157,'熊舍','','',.207],
 ['aviary',-8099,168,19.62,12.2,7.416,'鸟舍','','',.162],
 ['deer',-8056,124,37,28,4.4,'鹿苑','','',.166],
 ['kennel',-8051,181,28,13,5.89,'园舍','','',.188],
 ['rockery',-7540,403,18,12,5.96,'假山','','',.182],
 ['shelter',-7700,256,8,7,5.1,'园亭','','',.637]
];
export const parkStops=[
 ['兆丰公园大理石亭','大理石亭 大草坪 中山公园 长宁路780号','一九三五年建成，白石台阶和花架临大草坪。园北另有露天音乐台。',-7631,222,'marble',.08,52],
 ['兆丰公园音乐台','露天音乐台 音乐亭','沿北部园路走到露天音乐台。乐队场景取材于一九三六年《申报》所记的公园演奏。',-7755,55,'stage',.113,55],
 ['兆丰公园湖心','莲池 湖水 兆丰花园湖景','沿池边步行，回看大草坪和茶室。',-7625,366,'summer',-.03,72],
 ['兆丰公园动物园','兆丰动物园 兆丰公园熊舍 熊园','公园西翼的动物园。栏舍依旧照推绘，和南市文庙路的市立动物园分开。',-8101,142,'bear',.074,70],
 ['兆丰公园鸟舍','禽鸟笼','沿动物园小径，隔着网笼看栖架。',-8097,180,'aviary',.066,60],
 ['兆丰公园鹿苑','鹿园 鹿舍','西园草地和围栏，动物及围场布置为推绘。',-8049,145,'deer',.047,54],
 ['兆丰公园北亭','北部茅亭','山径拐角的茅顶小亭。',-7738,108,'gardenHut',.102,55]
];
function knots(w,...s){
 const a=line(s,5);
 return [w,a.flatMap((x,i)=>i%2?[]:[{x,z:a[i+1]}])];
}
export const parkDrives=[
 knots(5.3,-7630,522,-7643,491,-7634,461,-7607,424,-7604,380,-7591,347,-7573,313,-7559,265,-7576,223,-7618,215,-7668,189,-7706,214,-7736,287,-7720,350,-7679,390,-7633,410,-7607,424),
 knots(4,-7643,491,-7655,434,-7679,390),
 knots(3,-7604,380,-7627,369,-7622,328,-7644,299,-7695,307,-7720,350),
 knots(3.5,-7607,424,-7566,438,-7551,423,-7594,390,-7591,347),
 knots(4,-7618,215,-7647,205,-7663,173,-7706,159,-7729,137,-7754,125,-7782,154,-7816,169,-7836,232,-7828,341,-7783,359,-7720,350),
 knots(3.6,-7668,189,-7703,166,-7729,137),
 knots(3.4,-7754,125,-7767,100,-7778,60,-7766,44,-7741,49,-7738,78,-7756,94,-7754,125),
 knots(4.5,-7816,169,-7872,170,-7946,154,-7988,135,-8021,146,-8047,156,-8080,145,-8101,143,-8127,151,-8131,201,-8099,217,-8053,202,-8024,178,-8021,146),
 knots(3.4,-8080,145,-8076,180,-8099,217),
 knots(4.4,-8127,151,-8125,108,-8107,80,-8041,99,-7988,135),
 knots(4,-8024,178,-8010,232,-8026,275,-8060,307,-8105,301,-8109,263,-8099,217)
];
export function parkBed(q,u,v,pad,alt){
 switch(q.key){
  case 'marble':
   if(alt>4)return q.h;
   if(v< -3+pad||Math.abs(u)>8.42-pad)return 4;
   if(Math.abs(v-1.24)<.31+pad&&Math.abs(u-2.64*Math.round(u/2.64))<.312+pad)return 5.97;
   return 0;
  case 'gardenHut':case 'shelter':
   if(alt>3)return q.h;
   return Math.abs(u)>q.w*.5-.94-pad&&Math.abs(v)>q.d*.5-.94-pad?4:0;
  default:return q.h;
 }
}
export function terrace(x,z){
 if(Math.abs(x-marble.x)>9||Math.abs(z-marble.z)>3.5)return;
 return .081+.15*Math.max(0,Math.min(5,Math.floor((3.519-(z-marble.z))/.359)));
}
export function planting(net,lots,routes,park){
 let seed=19361028;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const trees=[];
 // Keep both promenades, sports fields, the forecourt and our sightlines clear.
 function tree(x,z,s){
  if(net.wet(x,z)||net.support(x,z)>-6.1||lots.some(q=>Math.abs((x-q.x)*q.a+(z-q.z)*q.b)<q.w/2+4&&
   Math.abs((z-q.z)*q.a-(x-q.x)*q.b)<q.d/2+4))return;
  for(const {width,line}of routes)for(let j=2;j<line.length;j+=2){
   const u=line[j]-line[j-2],v=line[j+1]-line[j-1],a=x-line[j-2],b=z-line[j-1],
    k=Math.max(0,Math.min(1,(u*a+v*b)/(u*u+v*v||1)));
   if((a-k*u)**2+(b-k*v)**2<(width/2+2.25)**2)return;
  }
  if(trees.some(t=>(t[0]-x)**2+(t[1]-z)**2<15))return;
  trees.push([x,z,s]);
 }
 for(let i=0;i<1610;i++){
  const x=-8166+rnd()*688,z=-8+rnd()*565,s=rnd();
  if(net.garden(x,z)!==park||Math.hypot((x+7642)/105,(z-264)/105)<1.06||z<247&&x> -7671&&x< -7558||x< -7723&&x> -7787&&z<115)continue;
  if(x< -8012&&z<220||x< -7588&&x> -7648&&z>495)continue;
  tree(x,z,.23+s*.75);
 }
 for(let i=0;i<590;i++){
  const x=-8170+rnd()*600,z=-741+rnd()*795;
  if(net.garden(x,z)===park||x> -7811&&z> -123||x< -8051&&z> -443||
   z> -254&&z< -48&&x< -7750||z> -320&&z< -209&&x< -7700&&x> -7908||
   x< -7790&&x> -7846&&z> -75||x> -7723&&z< -275)continue;
  tree(x,z,.392+rnd()*.58);
 }
 // Frame the clearing from behind the colonnade and along the approaches.
 for(const [x,z]of [
  [-7645,186],[-7638,179],[-7625,181],[-7631,181],[-7616,175],[-7610,179],[-7605,184],[-7596,182],[-7637,199],[-7629,191],[-7614,192],[-7610,188],[-7602,192],[-7593,214],
  [-7655,196],[-7648,193],[-7607,201],[-7644,216],[-7656,215],
  [-7767,37],[-7765,20],[-7732,26],[-7734,41],[-7736,91],[-7761,81],
  [-8101,111],[-8120,124],[-8091,130],[-8114,164],[-8083,174],[-8092,160],
  [-8061,103],[-8053,103],[-8039,101],[-8095,110],[-8110,107],[-8086,114],[-8079,118],[-8033,133],[-8047,104],[-8069,103],[-7648,313],[-7661,317],
  [-7847,-133],[-7842,-129],[-7900,-131],[-7909,-127],[-7877,-177],
  [-7869,-211],[-7861,-215],[-7798,-250],[-7788,-263],[-7789,-281],
  [-7811,-299],[-7782,-291],[-7737,-220],[-7743,-216]
 ])tree(x,z,.44+.556*rnd());
 return trees;
}
