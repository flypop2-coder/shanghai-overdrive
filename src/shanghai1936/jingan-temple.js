import {eaves,bracket,lattice,lantern} from './merchant-yard.js';
import {close} from './east-rooms.js';
import {sides,brass,pot} from './fittings.js';

const pi=Math.PI,plaster=0xd8b46f,red=0x8c291f,clay=0x823320,slate=0x454747,
 wood=0x452420,walnut=0x63362a,gold=0xe4b45a,stone=0xa89e88,ash=0x817c71,ink=0x1d2826;
function tablet(h,x,y,z,w,t){
 const b=h.box;
 b(x,y,z,w+.25,w*.252+.199,.19,wood);
 b(x,y,z+.09,w+.158,w*.252+.121,.091,brass);
 h.sign(x,y,z+.147,w,w*.252,t,gold,ink);
}
function doors(h,x,z,w,n,base,Y){
 for(let j=0;j<n;j++){
  const u=x+w*((j+.5)/n-.5);
  lattice(h,u,(Y+base)/2,z,w/n-.044,Y-base);
  h.box(u,base+.819,z+.137,w/n-.197,1.33,.088,wood);
  h.box(u,base+.799,z+.194,w/n-.398,1.042,.063,walnut);
 }
}
function ridge(h,x,z,y,w,d,rise){
 eaves(h,x,y,z,w,d,rise);
 for(const s of sides){
  for(let i=0;i<4;i++){
   const X=x+s*(w-.85-i*.621);
   const Y=y+rise+(i===0?.456:.157);
   h.ball(X,Y,z,.241,.236,.18,slate);
   h.rod([X,Y,z],[X+.118*s,Y+.328,z],.105,ash,'paint',6,.06);
  }
  for(let j=-7;j<=7;j++)h.ball(x+j*w*.123,y+.119+1.362*(j/8)**6,z+s*d,.1,.102,.117,ash,'paint',6);
 }
}
function gateway(h,night){
 const b=h.box;
 for(const s of sides){
  b(s*25.84,1.664,35.176,23.26,3.369,.526,plaster);
  b(s*25.84,.326,35.274,23.3,.694,.571,ash);
  b(s*25.84,3.354,35.23,23.37,.219,.845,slate);
  b(s*8.958,2.824,28.09,10.95,5.787,12.42,plaster);
  b(s*9.346,.526,34.419,10.393,.992,.403,ash);
  doors(h,s*8.77,34.315,5.91,4,1.06,4.446);
  for(const X of [3.516,11.54,14.216]){
   const x=s*X;
   h.cyl(x,2.853,34.829,.235,5.793,red);
   h.cyl(x,.298,34.829,.396,.591,stone);
   bracket(h,x,4.461,34.876,1);
  }
  for(const Z of [22.178,27.981]){
   b(s*3.543,2.253,Z,.513,4.614,.52,wood);
   b(0,4.718,Z,7.432,.727,.621,walnut);
  }
  for(const j of [3.082,9.805])lantern(h,j*s,4.229,35.755,night);
  b(s*2.936,2.31,33.971,.238,4.544,2.371,red);
  for(let j=0;j<6;j++)for(let k=0;k<4;k++)
   h.ball(s*2.807,.698+j*.563,33.211+k*.51,.065,.083,.083,brass,'metal',6);
 }
 b(0,5.394,28.137,28.077,.632,12.769,clay);
 b(0,6.854,28.079,21.471,2.814,9.443,walnut);
 doors(h,0,32.857,20.25,14,6.437,8.028);
 ridge(h,0,28.16,5.623,16.514,8.312,2.93);
 ridge(h,0,28.16,8.181,13.517,6.211,3.149);
 tablet(h,0,4.612,35.487,4.562,'寺 安 靜');
 // The short stone surround predates the tall column erected in 1946.
 b(-9.99,.085,38.695,5.567,.214,3.655,stone);
 b(-9.99,.199,38.695,4.991,.043,3.141,0x494938);
 for(const s of sides){
  b(-9.99,.642,38.695+s*1.441,5.179,.915,.222,ash);
  b(-9.99,.642,38.695+s*1.548,4.841,.707,.053,stone);
  b(-9.99,1.113,38.695+s*1.441,5.31,.123,.381,stone);
  b(-9.99+s*2.489,.663,38.695,.297,.944,2.901,stone);
  b(-9.99+s*2.489,1.127,38.695,.398,.117,2.97,ash);
  for(const k of sides)b(-9.99+2.482*s,.737,38.695+k*1.454,.39,1.107,.418,stone);
 }
 h.sign(-9.99,.721,40.281,2.76,.497,'泉 六 第 下 天',ink,stone);
}
function image(h,x,y,z,scale){
 const round=(a,b,c,u,v,w,col=gold)=>h.ball(x+a*scale,y+b*scale,z+c*scale,u*scale,v*scale,w*scale,col,'metal',14);
 const at=(a,b,c)=>[x+scale*a,y+scale*b,z+scale*c];
 h.cyl(...at(0,.31,0),1.417*scale,.61*scale,clay,'paint',20,1.646*scale);
 for(let j=0;j<16;j++){
  const t=j*pi/8;
  round(1.324*Math.sin(t),.558,1.324*Math.cos(t),.289,.362,.303,brass);
  h.rod(at(.77*Math.cos(t),2.86+.77*Math.sin(t),-.702),at(1.18*Math.cos(t),2.86+1.18*Math.sin(t),-.702),.066*scale,gold,'metal',6,.011*scale);
 }
 round(0,1.023,0,1.398,.467,.93);round(0,1.891,0,.834,1.136,.613);
 round(0,3.107,0,.521,.658,.532);
 round(0,3.516,-.075,.545,.379,.514,ink);round(0,3.906,-.121,.189,.18,.16,ink);
 round(0,3.083,.507,.074,.099,.058);
 for(const s of sides){
  round(s*.528,3.061,0,.112,.256,.128);
  round(s*.196,3.152,.485,.131,.018,.017,wood);
  h.rod(at(s*.676,2.427,0),at(s*.872,1.547,.299),.23*scale,gold,'metal',9,.268*scale);
  h.rod(at(s*.872,1.547,.299),at(.136*s,1.417,.733),.182*scale,gold,'metal',9);
  round(s*.156,1.409,.764,.309,.109,.174);
 }
}
function main(h,x,z,w,night){
 const b=h.box;
 b(x,4.211,z-2,w*1.872,8.45,6.687,plaster);
 b(x,.496,z,w*1.952,.974,15.561,stone);
 for(let j=0;j<5;j++)b(x,.091+.189*j,z+9.578-.411*j,w*1.139,.187,.426,stone);
 for(const s of sides){
  b(x+w*s*.889,4.226,z+2.45,.592,8.467,9.143,clay);
  for(const i of [.31,.859]){
   const X=x+w*s*i;
   h.cyl(X,4.351,z+7.246,.292,7.077,red);
   h.cyl(X,1.237,z+7.246,.411,.517,stone);
   bracket(h,X,6.559,z+7.264,1);
   lantern(h,X-s*.877,6.018,z+8.08,night);
  }
  doors(h,x+s*w*.583,z+6.193,w*.486,w>12?5:3,1.028,6.98);
 }
 for(let j=-2;j<=2;j++)b(x,7.486,z+j*3.806,w*1.903,.593,.456,walnut);
 b(x,7.481,z+7.917,w*1.862,.293,.163,brass);
 b(x,7.878,z,w*1.83,.311,14.729,wood);
 const principal=w>12;
 ridge(h,x,z,8.032,w+1.33,9.343,principal?4:3.448);
 if(principal){
  b(x,10.261,z,21.775,4.513,11.43,clay);
  doors(h,x,z+5.761,20.979,14,9.684,11.958);
  ridge(h,x,z,12.029,13.811,7.514,4.491);
 }
 tablet(h,x,6.47,z+7.451,principal?6.574:4.18,principal?'殿 寶 雄 大':'殿 聖 三');
 for(const j of principal?[0]:[-1,0,1])image(h,x+j*2.427,1.031,z+3.32,principal?1.22:.683);
 b(x,1.604,z+5.469,w*.629,1.331,.836,walnut);
 b(x,2.228,z+5.477,w*.687,.149,1.112,red);
 for(const s of sides)for(let j=0;j<3;j++){
  const X=x+s*(w*.214+j*.36);
  h.cyl(X,2.639,z+5.534,.061,.647,red);
  h.ball(X,3.088,z+5.534,.06,.151,.054,0xffca69,'glow',7);
 }
}

function bell(h){
 const b=h.box,x=-17.97,z=6.882;
 for(const s of sides)for(const k of sides)b(x+s*2.552,2.443,z+k*2.26,.333,5.091,.333,clay);
 b(x,4.727,z,5.36,.515,4.682,walnut);
 ridge(h,x,z,5.017,3.991,3.527,2.387);
 h.rod([x,3.669,z],[x,4.783,z],.098,wood);
 h.cyl(x,2.591,z,1.185,2.608,0x655c3b,'metal',28,.826);
 for(const [y,r]of [[1.237,1.372],[1.379,1.306],[1.558,1.219],[2.407,1.106],[3.429,.991],[3.879,.879]])
  h.cyl(x,y,z,r,.109,0x938153,'metal',28);
 for(let i=0;i<18;i++){
  const t=i*pi/9;h.ball(x+1.043*Math.sin(t),2.769,z+1.043*Math.cos(t),.09,.091,.09,brass,'metal');
 }
 for(const k of sides)h.rod([x+1.526,1.935,z+k*.99],[x+1.526,4.607,z+k*.99],.022,wood);
 h.rod([x+1.526,1.827,z-1.637],[x+1.526,1.827,z+1.637],.125,walnut);
}
function incense(h){
 const x=0,z=3.448,c=0x425249;
 for(const s of sides){
  h.rod([s*.685,.066,z],[s*.439,.981,z],.13,c,'metal');
  h.rod([s*1.139,1.373,z],[s*1.438,1.864,z],.065,c,'metal');
  h.rod([s*1.438,1.864,z],[s*1.131,1.864,z],.061,c,'metal');
 }
 h.cyl(x,1.058,z,.72,.785,c,'metal',24,1.2);
 h.cyl(x,1.523,z,1.312,.151,0x536456,'metal',24);
 h.cyl(x,1.611,z,1.167,.067,0xb6a48d);
 for(let j=-7;j<=7;j++){
  const X=j*.129,Z=z+.36*Math.cos(j*2),Y=2.04+.084*Math.cos(j);
  h.rod([X,1.631,Z],[X*1.149,Y,Z+.056],.017,clay,'paint',5);
  h.ball(X*1.149,Y,Z+.056,.022,.024,.022,0xff9752,'glow',5);
 }
}
export function chingCourt(h,night){
 const b=h.box;
 b(0,-.149,0,75,.291,83,0xb6ad98);
 for(let j=-10;j<=13;j++)b(0,.001,.949*j,48,.011,.022,ash);
 for(let j=-11;j<=11;j++)b(j*1.988,.001,1.47,.024,.013,22.9,ash);
 for(const s of sides){
  b(37.29*s,1.553,-2,.361,3.283,79.18,plaster);
  b(37.21*s,3.228,-2,.516,.262,79.353,slate);
  const x=s*29.861;
  b(x,3.242,8,9.764,6.581,38.124,plaster);
  b(x,6.525,8,12.917,.446,40.171,slate);
  for(let j=0;j<9;j++){
   const Z=-8.1+j*4.041;
   b(x-6.074*s,3.137,Z,.282,6.335,.28,red);
   for(const y of [1.839,4.923]){
    b(x-4.936*s,y,Z,.152,2.062,2.843,wood);
    for(let i=-3;i<=3;i++)b(x-5.046*s,y,Z+.366*i,.091,1.941,.061,plaster);
   }
   if(j%2===0)lantern(h,x-6.476*s,5.716,Z,night);
  }
  b(x-s*4.706,3.301,8,3.782,.313,38.132,walnut);
  for(let j=0;j<52;j++)b(x-s*6.228,3.774,j*.724-10,.117,1.054,.088,red);
  b(x-s*6.259,4.291,8,.176,.147,37.294,walnut);
 }
 b(0,1.619,-41.221,74.909,3.297,.353,plaster);
 b(0,3.296,-41.235,75,.247,.462,slate);
 gateway(h,night);main(h,0,-21.006,16.68,night);
 main(h,26.546,-23.374,8.885,night);bell(h);incense(h);
}
export function ching(h){
 const q=h.venue?.siteCenter;
 h.title='静安寺 · 山门内外';h.width=37.18;h.depth=41.3;
 h.spawn={x:0,z:39.127,heading:pi};h.pitch=.066;
 if(q){h.outside=true;h.outlook={x:q.x,z:q.z,angle:q.angle,y:.085,omit:[q.name]};}
 chingCourt(h,h.night);
 h.access=(x,z,r)=>z> -11.094+r&&(z<21.66-r?Math.abs(x)<23.01-r:z>36.095+r?Math.abs(x)<21:Math.abs(x)<2.59-r);
 h.solid(0,3.448,2.893,2.681);h.solid(-17.97,6.882,5.531,4.912);
 h.solid(-9.99,38.695,5.6,3.774);
 for(const s of sides){
  pot(h,s*11.97,.021,-8.825,.707);h.solid(s*11.97,-8.825,1.63,1.579);
 }
 h.lamp(0,4.461,-13.91,0xffbf78,h.night?78:48,16);
 if(h.night)h.lamp(0,4.084,34.71,0xffd693,45,16);
 h.actor(2,-5.557,12.595,-2.861);h.actor(3,5.252,-5.006,-2.67);
 h.actor(7,18.347,.246,2.583);h.actor(10,-6.037,14.416,2.933);
 close(h,'spring','涌泉',-5.66,38.953,'看天下第六泉','保留石井栏。后来的四狮梵幢到一九四六年才出现。',[-5.72,2.26,40.231],[-10,.748,38.433],53);
 close(h,'court','大雄宝殿',-.301,12.232,'从天井看大殿','两重屋檐、前廊和天井，参考旧照推绘。',[.1,1.782,14.334],[0,6.399,-15.628],56);
 close(h,'altar','殿前',0,-9.323,'从廊下望入殿内','沿明间看木构梁架与供桌。造像、匾额和供器依同期样式推绘。',[.515,2.314,-10.993],[.1,3.674,-17.366],65);
 close(h,'east','三圣殿',20.962,-8.151,'转向东侧三圣殿','一九二〇年，大殿东侧添建三圣殿。',[20.313,2.111,-8.061],[25.591,4.423,-19.537],59);
 close(h,'gong','钟亭',-13.677,6.077,'听钟声','铜钟和撞木按旧照和寺史推绘。此处钟声为游戏合成。',[-17.624,2.517,11.353],[-18.203,2.463,6.827],55,
  {use:({audio,inspect})=>{audio.templeBell();inspect();}});
}
