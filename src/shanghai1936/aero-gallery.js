// 申報, 13 April and 6 May 1936. The same rooms served different
// exhibitions. Layout within each hall and the illustrative panels are inferred.
import * as T from 'three';
import {illustration} from './hall.js';
import {close,landing,plaque} from './east-rooms.js';
import {sides,clock,desk,counterLamp,bulb,pot} from './fittings.js';
import {books} from './weihai-house.js';
import {scaleModel,apron} from './aero-models.js';
import {plane as P,fore} from './aero-plan.js';
import {rotunda} from './aero-rotunda.js';
const pi=Math.PI,cream=0xf0dfc2,stone=0xbbafa1,ivory=0xf6eada,blue=0x1b4456,green=0x315d59,
 red=0x893428,ink=0x25302e,gold=0xc29b51,wood=0x673822,dark=0x4e2f25,brass=0xb48c4e;

// Original diagram, not a facsimile of an exhibit. Orthographic and
// elevation views share the same period drafting conventions.
export function exhibitPlate(h,x,y,z,w,caption,kind,rot=0){
 const H=w*.681;
 h.box(x,y,z,w+.13,H+.13,.115,dark,'wood',rot);
 const face=(t,dW,dH,tint)=>h.box(x+t*Math.sin(rot),y,z+t*Math.cos(rot),dW,dH,.024,tint,'paint',rot);
 face(.068,w,H,ivory);
 if(typeof document==='undefined')return;
 const blueprint=kind==='truss'||kind==='wing',W=768,D=524;
 const map=illustration(W,D,c=>{
  const dye=blueprint?'#e0e6df':'#4a3429';
  c.fillStyle=blueprint?'#21465c':'#f4e6c7';c.fillRect(0,0,W,D);
  c.strokeStyle=dye;c.lineWidth=3;c.fillStyle=dye;
  c.strokeRect(12,12,W-24,D-24);c.lineWidth=1.5;c.strokeRect(20,20,W-40,D-40);
  c.font='bold 38px "Songti SC",serif';c.textAlign='center';c.fillText(caption,384,77,648);
  c.lineWidth=2.5;
  const path=(...pts)=>{c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.stroke();};
  path(32,99,736,99);
  if(kind==='bridge'){
   path(48,331,117,301,215,263,322,243,446,243,553,263,651,301,720,331);
   for(let k=0;k<3;k++){
    c.beginPath();c.ellipse(384,509,266+k*11,209+k*9,0,pi+.39,2*pi-.39);c.stroke();
   }
   for(const s of [-1,1]){
    for(const [u,v,r] of [[271,355,27],[216,317,15]]){
     c.beginPath();c.arc(384+s*u,v,r,pi,2*pi);c.stroke();
    }
   }
   for(let i=0;i<=28;i++){
    const X=65+i*22.8,Z=237+(X-384)**2*.00085;
    path(X,Z,X,Z-35,X+22.8,202+(X+22.8-384)**2*.00085);
   }
   for(let i=0;i<6;i++)path(92,428+6*i,666,428+6*i);
  }else if(kind==='tower'){
   for(const x of [224,545]){
    for(let i=0;i<5;i++){
     const r=127-12*i,v=421-59*i;
     c.strokeRect(x-r*.713,v-45,r*1.426,45);
     for(let j=-2;j<=2;j++)path(x+j*r*.312,v,x+j*r*.312,v-40);
     path(x-r,v-33,x-r*.79,v-36,x-r*.413,v-61,x+r*.413,v-61,x+r*.79,v-36,x+r,v-33,x-r,v-33);
     if(x>300)path(x-r*.713,v,x+r*.713,v-45,x-r*.713,v-45,x+r*.713,v);
    }
    path(x-80,151,x,125,x+80,151);path(x,126,x,110);
    c.strokeRect(x-134,421,268,9);
   }
  }else if(kind==='truss'){
   for(let j=0;j<3;j++){
    const X=63+j*224;
    c.strokeRect(X,305,195,115);
    for(let k=0;k<7;k++)c.strokeRect(X+6+k*27,318,22,74);
   }
   for(let i=0;i<14;i++){
    const X=64+i*46;
    path(X,295,X,201+Math.abs(X-384)*.23,X+46,295);
   }
   path(47,279,384,194,721,279);path(47,295,721,295);
  }else{
   c.save();c.translate(383,303);
   if(kind==='fete'){
    for(let i=0;i<6;i++){const u=-293+i*115;path(u,90,u,37,u+17,47,u+38,38,u+38,58,u+15,66,u,58);}
    path(-312,96,312,96);
    for(let i=0;i<21;i++){const u=-310+i*31;c.beginPath();c.arc(u,109,9,0,2*pi);c.fill();c.fillRect(u-11,121,22,23);}
    c.translate(0,-25);c.scale(.77,.7);
   }
   for(const r of [-1,1]){
    path(19*r,-68,270*r,-41,286*r,-20,277*r,8,22*r,18);
    path(12*r,85,106*r,104,111*r,133,12*r,129);
    for(let i=0;i<10;i++)path((35+i*24)*r,-64+i*2.6,(35+i*24)*r,15-i*.85);
    path(22*r,-105,29*r,-53,13*r,125,0,144);
   }
   c.beginPath();c.ellipse(0,-104,22,29,0,pi,2*pi);c.stroke();
   path(-57,-138,57,-138);path(0,-149,0,157);
   c.restore();
  }
  c.font='20px Georgia';c.fillText('S H A N G H A I      ·      1 9 3 6',384,489);
 });
 const mesh=new T.Mesh(new T.PlaneGeometry(w*.934,H*.923),new T.MeshBasicMaterial({map,toneMapped:false}));
 mesh.position.set(x+.084*Math.sin(rot),y,z+.084*Math.cos(rot));mesh.rotation.y=rot;h.root.add(mesh);
}
function wing(h,s){
 const b=h.box,x=s*13.21;
 b(x,-.107,0,14.21,.214,9.18,0xb58c68,'wood');
 b(x,4.069,0,14.397,.18,9.26,ivory);
 for(const t of sides){
  b(x,1.99,t*4.596,14.231,4.137,.164,cream);
  b(x,.545,t*4.429,14.215,1.091,.166,green);
  b(x,1.101,t*4.325,14.215,.063,.092,brass);
  b(s*6.103,1.992,t*2.895,.209,4.124,3.317,cream);
  if(t===1)for(let j=0;j<4;j++){
   const X=s*(7.85+3.478*j);
   b(X,2.397,4.438,2.592,1.536,.161,blue);
   b(X,2.397,4.337,2.458,1.388,.082,h.night?0x3a566a:0xc6e1f5,'glow');
   for(let k=-1;k<2;k++)b(X+.614*k,2.39,4.27,.051,1.394,.086,ink);
   b(X,2.684,4.27,2.473,.046,.086,ink);
   b(X,1.612,4.23,2.696,.119,.502,stone);
  }
  for(let i=-2;i<=2;i++)b(x+i*2.722,.016,t*3.985,.152,.031,.477,dark);
 }
 b(s*20.328,2.022,0,.166,4.18,9.23,cream);
 for(let j=-1;j<=1;j++){
  const X=x+j*4.41;
  b(X,3.863,0,.237,.276,9.044,ivory);
  bulb(h,X,3.218,0,.558,1.247);
 }
 for(let j=-2;j<=2;j++)b(x,.005,j*1.86,14.198,.009,.019,wood);
 pot(h,s*19.169,0,3.44,.311);
}
function reading(h){
 for(const z of [-2.176,2.133])for(let i=0;i<3;i++){
  const x=9.1+3.876*i;
  desk(h,x,z,2.856,1.092,.865);
  counterLamp(h,x-.957,.866,z);books(h,x+.796,.866,z,3+i);
  for(const t of sides){
   const v=z+t*.887;
   h.box(x,.436,v,2.36,.096,.392,wood,'wood');h.solid(x,v,2.344,.394);
   for(const j of sides)h.box(x+j*.957,.219,v,.102,.461,.296,dark);
  }
 }
 for(const z of [-2.8,0,2.8]){
  h.box(19.71,1.328,z,.764,2.675,2.486,dark,'wood');h.solid(19.71,z,.769,2.488);
  for(let j=0;j<5;j++)for(let i=0;i<14;i++){
   h.box(19.279,.354+.478*j,z-1.03+i*.161,.259,.37-(i%5)*.016,.144,[red,cream,blue,wood,green][(i*7+j)%5]);
  }
 }
 h.actor(3,11.326,1.504,-1.84,'idle');
}
function gallery(h,upper){
 for(const s of sides)wing(h,s);
 for(let i=0;i<3;i++){
  const x=9.151+i*4.076;
  exhibitPlate(h,-x,2.301,-4.362,3.492,upper?['機 翼','機 身','尾 翼'][i]:['徵 募','命 名','飛 行'][i],upper?'wing':i===1?'fete':'wing');
  if(upper)continue;
  scaleModel(h,x,-.207,i,i===1);
  plaque(h,x,2.873,-4.315,2.375,['機 翼','教 練','飛 行'][i],blue);
  desk(h,-x,1.147,2.762,.994,.893);
  for(const t of sides){
   h.box(-x+.638*t,.923,1.151,.914,.059,.638,green,'wood');
   h.box(-x+.638*t,.962,1.151,.847,.022,.588,ivory);
   for(let j=0;j<8;j++)h.box(-x+.638*t,.979,.944+.055*j,.57-.082*(j%3),.008,.012,ink);
  }
 }
 h.actor(1,-11.02,-1.845,-2.653,'idle');h.actor(7,-15.037,.028,1.854,'idle');
 if(upper)reading(h);
 else h.actor(5,15.443,-1.247,1.712,'idle');
}
export function airGallery(h){
 const k=h.level||1;
 if(k===4)return apron(h);
 const april=k===5;
 const level=april?1:k;
 h.width=20.192;h.depth=6.021;h.entry=level===1?4.008:4.635;h.pitch=.106;
 h.title=april?'四月建筑展 · 航空协会材料部':['五月开幕回看 · 圆厅与两翼','五月开幕回看 · 二楼回廊','机首三层 · 纪念堂'][level-1];
 rotunda(h,level);
 if(level===3){
  h.width=h.depth=6;
  close(h,'names','纪念堂',4.451,-1.523,'看环形铭牌','记载提到大理石纪念名牌。铭牌在游戏中只表现分格，未补写不确定的姓名。',[4.072,1.622,-.752],[1.16,2.395,-5.823],56);
  close(h,'well','俯看圆厅',1.137,4.748,'沿天井看底楼','入口门厅直通顶部的彩色玻璃。',[0,1.729,3.665],[.005,-6.619,-.843],59);
  close(h,'roof','屋顶石栏',-4.203,1.947,'从屋顶看三层石栏','圆厅屋顶的石栏做成三层，中间有一圈蓝玻璃。装饰纹样按旧照简化。',[3.267,17.692,-9.357],[0,13.9,.71],62,
   {outlook:{...fore(0,P.nose),y:.085,angle:-pi/2,omit:[]}});
  landing(h,'down','二层回廊',-4.49,-1.521,'下到二楼',2,-4.632,-.096,[0,1.51,-3.941],pi*.5);
  return;
 }
 if(april){materials(h);return;}
 gallery(h,k===2);
 if(k===1){
  close(h,'oculus','仰望天井',0,-.456,'看十二道天窗','入口上方有三层井式挑空。采光窗和四盏小灯参考1936年纪念册内的穹顶照片。',[.216,1.59,.287],[0,12.331,-.045],58);
  close(h,'plates','命名展室',-13.283,-2.598,'看命名展室','《申报》记载左室有征募及命名照片。这里用新绘图示交代题材，原件内容未能核实。',[-12.735,1.427,-.462],[-13.162,2.261,-4.334],47);
  close(h,'models','模型展室',13.487,1.921,'转看教练机模型','开幕展的右室陈列机模。这里用同期民用教练机外形演示，比例和涂装为推绘。',[14.323,2.079,2.127],[13.228,1.527,-.232],42);
  landing(h,'up','二层回廊',3.449,-2.287,'沿旋梯上楼',2,4.648,.008,[2.671,2.444,-3.911],pi*.5);
  landing(h,'grass','草坪展机',-2.129,3.188,'看五月草坪展机',4,0,-7.452,[0,1.413,5.145],0);
  landing(h,'april','四月建筑展',-3.575,-2.063,'回到四月材料展',5,0,3.8,[-2.715,2.35,-4.072]);
 }else{
  close(h,'charts','航空图表',-9.563,-2.471,'看图表展室','楼上的图表以航空为题。现有图样按当时制图形式重绘。',[-9.355,1.639,-.616],[-9.061,2.245,-4.231],50);
  close(h,'reading','航空图书室',12.397,.224,'看图书与阅览桌','报纸记有三间陈列室及一间图书室。二楼图书室在哪一翼尚无定论。',[11.165,1.592,.342],[13.216,1.095,2.143],52);
  landing(h,'higher','纪念堂',4.463,-1.616,'登三楼纪念堂',3,4.517,-1.324,[3.246,2.014,-4.642],0);
  landing(h,'down','入口圆厅',-4.578,-1.674,'回到底楼圆厅',1,-2.895,-2.06,[0,1.211,-4.315],0);
 }
}

function materials(h){
 for(const s of sides){
  wing(h,s);
  const x=13.228*s;
  desk(h,x,-.21,6.354,1.337,.823);
  h.actor(s===1?11:5,s*15.537,-1.779,.04,'idle');
  for(let j=-1;j<2;j++)exhibitPlate(h,x+j*4.073,2.267,-4.348,3.41,
   s===1?['玻 璃 磚','材 料','窓 格'][j+1]:['瓦 當','畫 像 磚','古 建 築'][j+1],s===1?'truss':'tower');
 }
 for(let j=0;j<5;j++){
  const x=-15.711+j*1.247;
  const c=[0x42584c,0x445150,0x995c44,0x656052,0x6b7c74][j];
  h.box(x,.893,-.208,1.075,.141,.932,dark);
  h.rod([x,1.428,-.452],[x,1.428,-.11],.471,c,'paint',28);
  h.rod([x,1.428,-.101],[x,1.428,-.058],.369,stone,'paint',24);
  for(let k=0;k<8;k++){
   const a=k*pi*.25;
   h.rod([x+.08*Math.sin(a),1.428+.08*Math.cos(a),-.047],[x+.311*Math.sin(a+.21*j),1.428+.311*Math.cos(a+.21*j),-.047],.046,c);
  }
  h.ball(x,1.428,-.025,.126,.126,.036,c);
 }
 for(let j=0;j<4;j++)for(let i=0;i<6;i++){
  const x=11.343+i*.312,z=-.151,y=.994+j*.301;
  h.box(x,y,z,.304,.294,.196,0x9dbebe,'glass');
  h.box(x,y,z-.109,.228,.223,.032,(j+i)%3===2?0xa9d3d8:0xd6e1e4);
  for(const t of sides){
   h.box(x+t*.147,y,z,.02,.296,.21,0x679190);
   h.box(x,y+t*.144,z,.303,.016,.216,0xa4c9c3);
  }
 }
 for(let j=0;j<5;j++)for(let i=0;i<3;i++)
  h.box(13.821+i*.724+(j%2)*.187,.931+j*.207,-.127,.698,.198,.417,(j+i)%2?0x777771:0x969286);
 close(h,'tiles','瓦当',-13.192,1.522,'看旧式瓦当','4月的材料展有各式瓦当与画像砖。展台上的圆形纹样为示意。',[-14.428,1.862,1.437],[-13.539,1.371,-.158],55);
 close(h,'brick','玻璃砖',12.392,1.643,'看玻璃砖与水泥砖','《申报》参观记把玻璃砖、水泥煤屑砖和传统材料并列记下。样品的颜色、纹理为推绘。',[11.742,1.614,1.97],[12.867,1.455,-.159],56);
 landing(h,'may','五月开幕展',0,1.571,'回到五月开幕展',1,0,3.986,[0,2.141,-3.17]);
}
