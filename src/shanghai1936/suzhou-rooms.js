import {shell,close,landing,plaque} from './east-rooms.js';
import {sides,brass,black,ivory,walnut,milk,clock,pot,desk,counterLamp,teapot,bulb,moving,stop} from './fittings.js';
import {chamber} from './suzhou-street.js';
import {signedMargin} from './nanking-plan.js';
const pi=Math.PI,green=0x214938,red=0x84261d,cream=0xd4bd97,dark=0x39221b,steel=0x495450,
 ink=0x182e36,copper=0xaf6540,porcelain=0xebe7d7,indigo=0x234771,rose=0x933443;

// An unbroken forecourt between the 1915 gateway, south hall and
// exhibition building. Street and room use the very same walls and steps.
export function assemblyRoom(h){
 if(h.level===2)return meeting(h);
 if(h.level===3)return showroom(h);
 h.width=33.747;h.depth=63.914;h.entry=42.261;h.pitch=.119;
 h.title='上海市商会 · 甬道';
 const q=h.venue?.siteCenter;
 if(q){
  h.outside=true;h.outlook={x:q.x,z:q.z,y:.085,angle:q.angle,omit:[q.name]};
  chamber(h,q,h.night);
  h.access=(x,z,r)=>signedMargin(q.polygon,x,z)<-.39-r;
 }
 h.solid(0,-6,44.71,32.796);h.solid(0,-46.5,52.79,22.899);
 h.elevation=(x,z)=>Math.abs(x)<=4.09&&z>=10&&z<15.24?Math.min(4.29,(15.24-z)*.856):0;
 for(const s of sides){
  h.solid(4.062*s,62.187,4.13,2.576);
  h.solid(4.186*s,12.75,.216,5.12);
  h.solid(5.718*s,40.14,2.09,37.08);
  for(const z of [17.569,51.218])h.solid(3.784*s,z,.289,.289);
 }
 h.actor(6,2.146,22.1,-1.417);h.actor(3,.794,22.1,1.521);
 h.actor(10,24.124,-24.235,-.321);h.actor(5,-8.652,14.481,-.436);
 close(h,'gateway','门楼',0,45.874,'回望石门','四根立柱围合拱门，背后是苏州河',
  [1.604,1.71,78.774],[0,4.913,62.21],49);
 landing(h,'south','议事厅',0,11.558,'登阶进议事厅',2,0,10.44,[0,6.935,10]);
 landing(h,'north','陈列所',0,-33.172,'进入中国商品陈列所',3,0,9.171,[0,2.34,-35.7]);
 h.hint=()=> '正前方是议事厅，绕到楼后可去北楼看国货';
}

function bench(h,x,z){
 const b=h.box;
 b(x,.447,z,2.694,.148,.512,walnut,'wood');
 b(x,.532,z,2.591,.085,.453,green,'velvet');
 b(x,.822,z+.249,2.711,.498,.073,walnut,'wood');
 for(const i of sides)for(const j of sides)b(x+1.16*i,.212,z+.181*j,.086,.475,.083,dark);
 h.solid(x,z,2.711,.611);
}
function meeting(h){
 const b=h.box;
 shell(h,9.926,12.71,10.837,cream);
 h.title='上海市商会 · 二楼议事厅';h.pitch=.137;
 // Shallow arch, five inward-sloping skylights per side, U-shaped
 // gallery over the entrance and two side aisles.
 for(const s of sides){
  for(let i=0;i<8;i++){
   const pt=(j,z)=>[s*9.84*j/8,10.571-2.553*(j/8)**2,z];
   h.quad(pt(i,-12.621),pt(i+1,-12.621),pt(i+1,12.641),pt(i,12.641),ivory);
   for(let k=0;k<=5;k++)h.rod(pt(i,-12.153+4.825*k),pt(i+1,-12.153+4.825*k),.115,walnut,'wood');
  }
  for(let j=0;j<5;j++){
   const z=-9.742+4.825*j;
   const P=(x,v)=>[s*x,10.461-(x/9.84)**2*2.553,z+v];
   h.quad(P(5.317,-1.478),P(8.481,-1.478),P(8.481,1.478),P(5.317,1.478),h.night?0x394356:0xc3d4cd,'glow');
   for(let k=-2;k<=2;k++)h.rod(P(5.314,k*.739),P(8.48,k*.739),.05,walnut);
   b(s*9.584,3.841,z,.172,5.614,2.837,walnut,'wood');
   b(s*9.419,3.853,z,.182,5.278,2.441,green,'velvet');
   bulb(h,8.931*s,3.204,z,.527);
  }
  b(8.494*s,4.586,2.396,2.732,.372,20.6,walnut,'wood');
  b(7.212*s,4.948,2.396,.157,.934,20.559,teak);
  for(let i=0;i<67;i++)b(7.113*s,5.296,-7.497+.299*i,.067,.907,.051,brass);
  b(7.107*s,5.794,2.396,.119,.097,20.612,walnut);
  for(const x of [2.338,5.529])for(let j=0;j<6;j++)bench(h,s*x,-4.018+j*1.781);
  for(let j=0;j<4;j++)h.actor(j+2+(s>0?4:0),s*(j%2?5.831:2.822),-4.018+j*1.781,pi,'audience',.057);
  desk(h,s*2.923,-8.973,4.701,1.079,1.329);
  counterLamp(h,s*2.016,1.338,-9.1);teapot(h,s*3.535,1.346,-8.807);
 }
 b(0,4.554,10.937,14.572,.415,3.429,walnut);
 b(0,5.188,9.244,14.59,1.107,.164,teak,'wood');
 b(0,5.734,9.231,14.684,.134,.229,brass,'metal');
 b(0,.225,-9.973,14.139,.463,5.069,dark,'wood');
 h.solid(0,-9.972,14.139,5.069);
 b(0,1.073,-7.912,1.366,1.224,.818,teak,'wood');
 b(0,1.704,-7.883,1.626,.111,1.087,walnut,'wood');
 b(0,1.774,-7.894,.515,.047,.682,ivory);
 h.actor(3,0,-8.761,0,'clerk',.462);
 plaque(h,0,5.97,-12.249,8.163,'會 商 市 海 上',green);
 clock(h,0,7.917,-12.214,.884);
 for(const z of [-5.223,3.106]){
  for(let j=0;j<3;j++)h.cyl(0,6.94+j*.313,z,.46+j*.245,.235,milk,'glow',16);
  h.cyl(0,9.067,z,.047,2.941,brass,'metal');h.lamp(0,6.413,z,0xffda9f,37,14);
 }
 close(h,'vault','天窗',0,4.184,'看弧顶和看台','两侧各五扇天窗，南端为凹字形挑台',
  [2.511,1.615,-6.818],[-1.166,6.94,5.312],68);
 close(h,'minutes','主席台',0,-6.331,'看会议陈设','演讲台和桌上的文件为陈设推绘',
  [-2.991,1.84,-5.811],[.194,1.617,-8.691],51);
 landing(h,'toCourt','回甬道',0,11.406,'出门到南楼台阶',1,0,11.66,[0,1.823,12.663],0);
 landing(h,'toShow','往北楼',-7.96,-6.522,'经侧廊往陈列所',3,0,9.171,[-9.676,1.633,-6.59]);
}
const teak=0x653a26;
const samples=[
 ['绸缎','綢 緞','缎匹'],['茶叶','茶 葉','茶箱'],['瓷器','瓷 器','瓷箱']
];
function sample(h,i,x,z){
 if(i===0){
  for(let k=0;k<7;k++){
   const y=1.114+.165*(k%3),v=z+Math.floor(k/3)*.317-.315;
   const c=[green,red,cream,indigo,rose,copper,porcelain][k];
   h.rod([x-.91,y,v],[x+.883,y,v],.108,c,'velvet',13);
   h.rod([x+.88,y,v],[x+.983,y,v],.056,tea,'wood',8);
  }
 }else if(i===1){
  for(const k of [-1,0,1])for(const s of sides){
   const a=x+k*.596,v=z+s*.244;
   h.cyl(a,1.214,v,.207,.445,k?green:red,'paint',10);
   for(const y of [1.023,1.41])h.cyl(a,y,v,.219,.048,brass,'metal',10);
   h.sign(a,1.231,v+.212,.193,.183,'茶',ivory,red);
  }
 }else{
  for(const k of [-1,0,1]){
   const u=x+.626*k;
   h.cyl(u,1.066,z,.146,.129,porcelain);
   h.ball(u,1.362,z,.25,.304,.25,porcelain);
   h.cyl(u,1.748,z,.094,.315,porcelain,'paint',16,.114);
   for(const [y,r] of [[1.097,.153],[1.356,.253],[1.88,.121]])h.cyl(u,y,z,r,.037,indigo);
   for(let j=0;j<9;j++)h.ball(u+.238*Math.cos(j*.698),1.431,z+.238*Math.sin(j*.698),.043,.044,.047,indigo);
  }
 }
}
const tea=0x7c4c33;
function showroom(h){
 shell(h,10.295,10.833,5.86);
 h.title='上海市商会 · 中国商品陈列所';
 const b=h.box;
 plaque(h,0,4.471,-10.537,8.265,'所 列 陳 品 商 國 中',green);
 for(const [i,[title,label,type]]of samples.entries()){
  const x=(i-1)*5.613,z=-1.803;
  desk(h,x,z,4.152,1.319,1.001,teak);
  b(x,.517,z,3.967,.924,1.203,walnut,'wood');
  for(const s of sides)for(const k of sides)b(x+1.961*s,1.636,z+.56*k,.043,1.302,.047,brass,'metal');
  b(x,2.303,z,4.163,.103,1.314,teak);
  b(x,1.633,z+.561,3.862,1.201,.014,0xc0e0ec,'glass');
  b(x,1.636,z-.578,3.862,1.243,.113,ink);
  plaque(h,x,.672,z+.698,1.283,label,red);
  sample(h,i,x,z);h.actor([8,4,1][i],x+.802,z-1.337,0,'clerk');
  bulb(h,x,3.417,z,2.43,1.417);h.lamp(x,2.883,z+.493,0xffdfb4,8,5);
  stop(h,'goods'+i,title,x,z+1.851,'领取'+title+'提单','凭单可带到光复路四行仓库',[x,1.347,z],{
   use:({book,receipt})=>{
    book.cargo=i;book.shipment=1;
    receipt('國 貨 陳 列　·　遊 戲 擬 單',type+'　样货一件','已领提单　·　到四行仓库过秤');
   }
  });
  desk(h,x,-8.135,3.898,1.237,1.017);sample(h,i,x,-8.135);
  for(const k of sides){
   const v=x+k*2.315;
   h.cyl(v,2.865,-6.785,.203,5.754,cream,'marble',12);
   h.solid(v,-6.785,.429,.429);
  }
 }
 for(const s of sides){
  pot(h,8.071*s,0,6.617,.414);h.solid(8.071*s,6.617,.923,.923);
 }
 h.hint=b=>b.shipment?'带提单离开　·　地图搜索四行仓库':'可在三个展柜任选一件样货';
 landing(h,'leaveShow','回甬道',0,9.218,'离开陈列所',1,0,-33.16,[0,1.58,10.72],0);
 landing(h,'toHall','议事厅',-8.171,-5.373,'经侧廊去议事厅',2,-7.929,-6.522,[-10,1.491,-5.38],0);
}

// Pre-war storage. Flared column capitals carry the flat slab without
// transverse beams. Cargo, accessories and paperwork are representative.
function crate(h,x,y,z,W=1.237,H=1.031,D=1.151){
 const b=h.box;
 b(x,y+H/2,z,W,H,D,tea,'wood');
 for(const s of sides){
  for(const k of sides)b(x+k*.412*W,y+H/2,z+s*D*.507,.085,H,.071,brass);
  for(const k of [.079,.912])b(x,y+H*k,z+s*D*.53,W+.024,.108,.066,walnut,'wood');
 }
 b(x,y+H*.624,z+D*.51,.387,.21,.027,ivory);
}
function sacks(h,x,y,z){
 for(let j=0;j<6;j++)for(let i=0;i<3;i++){
  const X=x+(i-1)*.816+j%2*.124;
  h.ball(X,y+.216+j*.351,z,.456,.237,.673,j%2?0xc09155:0xd6b67f,'paint',9);
  h.box(X,y+.192+j*.351,z+.604,.623,.038,.079,teak);
 }
}
function hoist(h,x,z){
 h.cyl(x,2.542,z,.057,4.027,steel);
 h.rod([x-.125,4.476,z],[x+.125,4.476,z],.31,steel,'metal',14);
 for(const s of sides)h.cyl(x+.197*s,3.31,z,.024,2.47,black);
 moving(h,x,1.621,z,k=>{
  k.box(0,-.086,0,1.787,.123,1.596,teak);
  for(const i of sides)for(const j of sides)k.rod([.833*i,-.04,.672*j],[.189*i,1.619,0],.025,black);
  crate(k,0,0,0);
 },(o,t)=>o.position.y=1.243+.773*Math.sin(t*.513));
 h.solid(x,z,1.931,1.952);
}
export function sihangRoom(h){
 const b=h.box;
 h.width=14.891;h.depth=17.532;h.entry=15.873;h.pitch=.021;
 h.title='四行仓库 · 西库收货处';
 b(0,-.084,0,30.32,.167,35.624,0x817568);
 b(0,4.923,0,30.32,.346,35.624,cream);
 b(0,2.433,-17.681,30.323,4.876,.269,cream);
 const beam=h.night?0x26333a:0xbacbd4;
 for(const s of sides){
  b(15.014*s,2.416,0,.247,4.87,35.684,0xb8ad97);
  b(8.596*s,2.423,17.65,12.946,4.85,.237,0xb8ad97);
  b(1.074*s,2.067,17.638,2.168,4.22,.286,steel);
  b(0,4.515,17.63,4.411,.68,.341,cream);
  b(.167*s,1.617,17.459,.073,.65,.122,brass,'metal');
  for(let k=-3;k<=3;k++){
   const z=k*4.631;
   b(14.796*s,3.132,z,.166,1.973,3.238,steel);
   b(14.681*s,3.132,z,.113,1.724,3.021,beam,'glow');
   for(let j=-3;j<=3;j++)b(14.582*s,3.132,z+.439*j,.123,1.806,.037,steel);
   b(14.582*s,3.132,z,.123,.049,3.163,steel);
  }
  for(const z of [-11.6,-5.8,0,5.8,11.6])for(const d of [3.7,10.7]){
   const x=d*s;
   h.cyl(x,1.965,z,.367,4.137,0xbdb19d,'paint',12);
   h.cyl(x,4.331,z,.395,.852,cream,'paint',12,1.239);
   h.cyl(x,.547,z,.381,1.104,steel,'paint',12);
   h.solid(x,z,.762,.762);
  }
  for(const z of [-14,-7,0,7,14]){
   h.cyl(6.61*s,3.831,z,.383,.343,steel,'metal',12,.115);
   bulb(h,6.61*s,3.662,z,1.13,.696);
   if(z%14===0)h.lamp(6.61*s,3.426,z,0xffdb99,24,11);
  }
 }
 for(let j=0;j<5;j++)for(const s of sides){
  const x=12.727*s,z=j*5.913-12.083;
  h.solid(x,z,2.958,3.973);
  for(let a=-1;a<=1;a++){
   if((s+j)%3===0)sacks(h,x,.035,z+a*1.304);
   else for(const k of sides)for(let i=0;i<(j%2?3:2);i++)crate(h,x+k*.709,.021+i*1.041,z+a*1.289);
  }
 }
 for(let j=0;j<3;j++)for(const s of sides){
  const x=s*6.615,z=-14.258+j*3.427;
  sacks(h,x,0,z);sacks(h,x,0,z-1.282);h.solid(x,z-.634,2.9,2.747);
 }
 plaque(h,0,3.423,-17.481,7.771,'庫 倉 行 四',red);
 for(const z of [-13.4,-5.36,2.68,10.72])b(0,.014,z,3.961,.011,.062,cream);
 for(const s of sides)b(s*1.969,.014,0,.061,.011,34.621,cream);
 hoist(h,-7.283,-1.679);
 h.actor(9,-5.817,-1.851,-1.507);
 close(h,'cargo','吊货处',-6.904,.376,'观察吊运样货','吊索和木托盘往复升降',
  [-4.734,1.578,2.946],[-7.223,2.243,-1.622],51);
 close(h,'slab','柱头',0,-8.756,'看无梁楼盖','柱头向外张开，承接楼板',
  [1.624,1.547,-10.009],[4.009,3.867,-4.33],65);
 desk(h,6.424,7.574,4.863,1.23,1.105);
 h.actor(0,6.119,6.231,0,'clerk');
 counterLamp(h,5.192,1.107,7.574);
 for(let j=0;j<5;j++)b(6.96,1.123+j*.063,7.657,.792,.061,.689,j%2?cream:walnut,'wood');
 b(6.012,1.114,7.762,.623,.015,.436,ivory);
 for(let j=0;j<9;j++)b(6.012,1.125,7.624+j*.036,.554,.009,.004,teak);
 h.cyl(6.514,1.139,7.729,.071,.058,red);h.cyl(6.514,1.236,7.729,.031,.158,teak);
 // Platform scale, index, beam, counterweight and an actual removable load.
 b(-5.836,.139,8.287,2.36,.291,1.698,steel);
 h.solid(-5.835,8.286,2.472,1.865);
 for(const x of [-6.338,-5.33])b(x,.984,7.631,.108,1.591,.151,steel);
 b(-5.836,1.765,7.631,1.716,.101,.257,teak);
 h.sign(-5.836,2.331,7.713,1.913,.479,'秤  貨',ivory,red);
 for(let k=0;k<=20;k++)b(-6.603+k*.076,1.881,7.703,.014,k%5?.062:.139,.041,black);
 moving(h,-6.59,1.844,7.795,k=>k.box(0,0,0,.201,.311,.16,brass,'metal'),
  (o,t,dt,{book})=>{const x=book.shipment>=2?-.957*(1-book.cargo/4)-5.303:-6.59;
    o.position.x+=(x-o.position.x)*(1-Math.exp(-dt*6));});
 moving(h,-5.839,.29,8.416,k=>crate(k,0,0,0,1.31,.916,.901),
  (o,t,dt,{book})=>o.visible=book.shipment===1||book.shipment===2);
 stop(h,'weigh','过秤',-5.775,10.079,'核对样货过秤','从商会陈列所领取提单后可过秤',[-5.875,1.741,7.616],{
  use:({book,message,receipt})=>{
   if(!book.shipment){message('先去上海市商会的陈列所领取提单');return;}
   if(book.shipment===3){message('这批样货已入库，可到收货处看存单');return;}
   book.shipment=2;
   receipt('四行信託部　·　遊戲擬單',samples[book.cargo][2]+'　验讫','到对面收货处办理存栈');
  }
 });
 stop(h,'deposit','收货处',6.179,9.298,'办理存栈','经办人核对提单，盖章后可查看存单',[6.37,1.33,7.663],{
  caption:b=>b.shipment===3?'查看存单':'办理存栈',
  use:({book,message,receipt})=>{
   if(!book.shipment){message('先去上海市商会的陈列所领取提单');return;}
   if(book.shipment<2){message('样货尚未过秤');return;}
   book.shipment=3;
   receipt('光 復 路　·　西 庫',samples[book.cargo][2]+'　一件已入栈','民国二十五年　·　游戏拟制存单');
  }
 });
 h.hint=b=>['到上海市商会领取样货提单','带样货到左边过秤','到右边收货处办理存栈','可在收货处重看存单'][b.shipment||0];
}
