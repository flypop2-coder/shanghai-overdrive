import {sides,walnut,ivory,black,brass,pot,clock,teapot,moving,stop} from './fittings.js';
import {clamp} from './network.js';

// A traversable interpretation of the tea rooms, not a surviving floor plan.
// https://www.shda.gov.cn/dawh/csjy/202509/t20250919_75917.html
const cinnabar=0x7f2b1e,rose=0x55251a,tea=0x2b453a,ochre=0xb58a55,dark=0x301b15;
const upper=3.22,top=6.79,landing=-2.5,run=6.08,n=19,pi=Math.PI;
function pendant(h,x,y,z,drop){
 const red=0xb53825;
 h.rod([x,y+.37,z],[x,top,z],.014,dark);
 for(const d of sides){
  h.cyl(x,y+.337*d,z,.204,.108,dark,'wood',8);
  h.cyl(x,y+.283*d,z,.23,.028,brass,'metal',8);
 }
 h.cyl(x,y,z,.267,.571,h.night?0xffae61:0xffd194,'glow',8);
 for(let j=0;j<8;j++){
  const a=j*pi/4;
  h.box(x+.269*Math.sin(a),y,z+.269*Math.cos(a),.028,.596,.028,rose);
 }
 for(let j=0;j<5;j++)h.cyl(x,y-.442-j*.054,z,.041-j*.004,.056,j?red:brass);
 if(drop)h.lamp(x,y-.51,z,0xffc288,drop,5.6);
}
function screen(h,x,z,w,dir,y=0){
 const across=dir===0;
 const open=y>2&&z< -8&&x<0&&across;
 function bar(u,k,l,t,v=.097,c=rose){
  h.box(x+(across?u:0),y+k,z+(across?0:u),across?l:v,t,across?v:l,c,'wood');
 }
 bar(0,.394,w,.78,.144,walnut);bar(0,.831,w+.1,.121,.238);
 bar(0,3.04,w,.416,.211);
 for(const s of sides){
  bar(s*w/2,1.74,.108,3.21,.144);
  bar(s*w*.415,1.862,.047,2.076);
 }
 for(const v of (open?[2.43,2.74]:[1.21,2.43,2.74]))bar(0,v,w,.047);
 for(let j=-4;j<=4;j++){
  for(const v of (open?[2.589]:[1.016,2.589]))bar(w*.088*j,v,.032,.355);
  if(!open&&j%3===0)bar(w*.088*j,1.82,.035,1.27);
 }
}
function waterfront(h){
 // Beyond the open wooden lattice the south bank remains visible from both floors.
 h.sky=h.night?0x182539:0xa4cad7;
 h.box(0,-.73,0,94,.12,90,h.night?0x173332:0x506e60,'mirror');
 for(let i=0;i<170;i++){
  const x=35*Math.sin(i*2.4),z=(i*23%47)-23;
  h.box(x,-.661,z,.55+.85*(i%4),.013,.055,h.night?0x7b6636:0x98aca1);
 }
 for(const s of sides){
  h.box(s*32,1.37,-4,6,4.5,78,0x806e50);
  for(let i=0;i<11;i++){
   const z=-29+i*5;
   h.cyl(27*s,3,z,.29,7,walnut);
   h.ball(27*s,4+i%4,z,4,3,3.81,i%2?0x395138:0x344939);
  }
 }
 for(let i=-3;i<4;i++){
  const x=i*7.2,y=i%2?6.86:7.28;
  const k=h.night?0x553021:0x5b3024;
  for(let j=-2;j<3;j++){
   const u=x+j*1.34;
   for(const t of [.96,2.31,4.33,5.54])h.box(u+.59,t,-19.234,1.29,.059,.44,k);
   for(let q=1;q<=3;q++)h.box(u+q*.311,3.18,-19.36,.054,5.16,.21,k);
   for(let q=0;q<6;q++)h.box(u+q*.215,3.842,-18.51,.045,.974,.055,k);
   h.box(u,3.86,-18.51,.13,1.06,.128,k);
   if(j%2===0)h.ball(u,2.518,-18.416,.18,.279,.18,h.night?0xff932d:cinnabar,h.night?'glow':'paint');
  }
  h.box(x,4.301,-18.51,7.2,.086,.15,k);
  h.box(x,3.1,-18.37,7.22,.296,.46,k);
  if(Math.abs(i)<3)h.sign(x,3.103,-18.105,2.22,.55,['樓水映','樓意得','堂芬清','閬圃樂','齋香素'][i+2],0xffda87,tea);
  h.quad([x-3.61,y+.26,-21],[x+3.61,y+.26,-21],[x+3.61,y-.86,-17.71],[x-3.61,y-.86,-17.71],0x434941);
  h.box(x,y-.91,-17.71,7.31,.197,.187,k);
  h.box(x,2.71,-24,7.21,7.34,9,0xb89a72);
  h.box(x,3.32,-19.16,7.3,.29,1.29,walnut);
  h.box(x,y-.63,-24,7.37,1.31,10.32,0x444a48);
  for(let j=-2;j<=2;j++){
   const xx=x+j*1.34;
   h.box(xx,3.26,-19.132,.147,6.41,.176,rose);
   for(const k of [1.7,4.91])h.box(xx+.6,k,-19.427,1.028,2.26,.113,h.night&&(j+i)%3===0?0xe69b54:0x263632,h.night?'glow':'paint');
   for(const k of [.84,4.1])h.box(xx+.51,k,-19.024,1.365,.091,.135,walnut);
  }
  h.box(x,.19,-18.48,7.3,1.78,2.53,0x887e6c);
  h.box(x,1.061,-17.137,7.3,.217,.32,0xa99c85);
  for(let j=0;j<8;j++){
   const xx=x+(j-3.5)*.9;
   for(let k=0;k<4;k++)h.box(xx+k%2*.45,.807-k*.407,-17.183,.887,.398,.106,(i+k+j)%3?0x756e5c:0x676457);
   h.box(xx,1.62,-17.247,.066,.96,.063,dark);
  }
  h.box(x,2.046,-17.247,7.28,.087,.093,walnut);
  if(i%2===0){
   h.box(x,1.992,-17.674,2.9,.114,1.54,0x9b7347);
   h.quad([x-1.72,3.81,-18.62],[x+1.72,3.81,-18.62],[x+1.72,3.27,-16.782],[x-1.72,3.27,-16.782],i?tea:cinnabar);
   for(const s of sides){
    h.box(x+s*1.365,2.221,-16.88,.084,2.233,.083,walnut);
    h.cyl(x+s*.833,2.22,-17.235,.31,.33,0xc59456);
   }
  }
  for(let j=0;j<18;j++){
   const xx=x+Math.sin(13*i+2.41*j)*3.52;
   h.box(xx,-.659,-16.8+((5.66*j)%8.1),.58+.22*(j%4),.008,.054,(j%3?0x433d24:h.night?0xb3904d:0x8d8465),'mirror');
  }
 }
 for(let i=-5;i<=5;i++){
  const x=i*3,hue=0x9c5242;
  h.box(x,.5,11.71,.185,1.29,.195,hue);
  for(let j=0;j<10;j++)h.box(x+j*.3,.533,11.71,.07,.94,.07,hue);
 }
 h.box(0,1.021,11.71,34,.126,.168,0x914437);
 h.box(0,-.212,11.571,34,.45,2.55,0x7f6f5b);
}
function shell(h){
 h.width=7.16;h.depth=8.48;h.entry=7.24;
 waterfront(h);
 h.box(0,-.154,0,14.64,.308,17.16,0x86614a,'wood');
 for(let j=0;j<45;j++)h.box(0,.003,j*.38-8.36,14.34,.005,.013,dark);
 h.box(0,upper/2,-5.59,14.5,upper-.02,6.18,rose,'wood');
 for(let i=-16;i<=16;i++)h.box(i*.442,upper-.049,-5.57,.437,.10,6.14,0x956040,'wood');
 h.box(0,top+.14,0,14.84,.32,17.5,0x835738,'wood');
 for(let j=-11;j<=11;j++)h.box(.646*j,top-.065,0,.128,.18,17.1,dark,'wood');
 for(let j=-2;j<=2;j++){
  const z=j*4.26;
  h.box(0,top-.24,z,14.63,.32,.273,walnut,'wood');
  h.box(0,top-.431,z,14.63,.052,.251,ochre);
  for(const s of sides){
   const x=s*6.94;
   h.cyl(x,top*.5,z,.156,top,cinnabar,'wood');
   h.cyl(x,.24,z,.246,.48,0x8d806a,'marble',12,.17);
   for(const d of sides)h.rod([x,top-1.36,z],[x-s*.952,top-.38,z+.367*d],.086,walnut,'wood',6);
  }
 }
 for(const y of [0,upper]){
  for(let i=-2;i<=2;i++)for(const s of sides)screen(h,i*2.876,s*8.514,2.877,0,y);
  for(let j=0;j<8;j++)for(const s of sides)screen(h,s*7.18,(j-3.5)*2.13,2.13,1,y);
 }
 // Scalloped lintel and framed central door on the bridge side.
 h.box(0,1.48,8.327,2.65,2.956,.12,dark,'wood');
 for(const s of sides){
  h.box(s*.641,1.42,8.23,1.21,2.811,.089,walnut,'wood');
  h.cyl(s*.153,1.33,8.146,.045,.23,brass,'metal');
 }
 h.sign(0,2.55,8.136,1.74,.38,'橋 曲 九',ivory,tea,pi);
}
function stairs(h){
 const w=1.24;
 h.elevation=(x,z)=>z<=landing?upper:Math.abs(x)<w?upper*clamp((landing+run-z)/run,0,1):0;
 for(let j=0;j<n;j++){
  const y=upper*(j+1)/n,z=landing+run*(1-(j+.5)/n);
  h.box(0,y/2,z,w*2,y,run/n+.006,walnut,'wood');
  h.box(0,y-.015,z+.026,w*2,.032,.332,0x956043,'wood');
  h.box(0,y-.022,z+.196,w*2,.019,.017,brass,'metal');
  for(const s of sides)h.cyl(w*s,y+.418,z,j%3?.023:.053,.893,rose,'wood',8);
 }
 for(const s of sides){
  const x=s*w;
  h.solid(x,landing+run/2,.113,run+.26);
  h.solid(s*4.192,landing,5.92,.188);
  for(const a of [.297,.922])h.rod([x,upper+a,landing],[x,a,landing+run],.052,rose,'wood',10);
  for(let j=0;j<=6;j++){
   const u=x+s*j*.97;
   h.box(u,upper+.467,landing,.136,1.066,.137,walnut,'wood');
   h.ball(u,upper+1.035,landing,.083,.078,.083,brass,'metal');
   if(j<6)for(let k=1;k<=4;k++)h.box(u+s*k*.194,upper+.41,landing,.046,.702,.046,walnut);
  }
  for(const y of [.09,.72,.92])h.box(s*4.186,upper+y,landing,5.94,.078,.119,rose,'wood');
  h.cyl(x,.541,landing+run,.092,1.12,walnut,'wood');
  h.ball(x,1.127,landing+run,.127,.108,.127,brass);
  h.box(s*4.175,upper-.2,landing+.076,5.83,.264,.16,walnut,'wood');
  for(let i=0;i<16;i++)h.box(s*(1.48+i*.36),1.37,landing+.035,.068,2.63,.072,0x97643f,'wood');
 }
 h.box(0,5.97,-3.97,4.24,1.1,.21,brass,'metal');
 h.sign(0,5.97,-3.849,4.132,.994,'軒  在  宛',0xf3cf82,0x162e2b);
 for(const s of sides)pot(h,s*1.99,0,3.94,.312);
}

function scroll(h,x,verse){
 const z=landing+.167;
 h.box(x,1.675,z,.623,2.112,.045,tea,'velvet');
 h.box(x,1.675,z+.028,.505,1.921,.015,0xead5a1);
 for(const s of sides)h.rod([x-.392,1.675+s*1.06,z],[x+.392,1.675+s*1.06,z],.031,walnut,'wood');
 for(const [i,c] of [...verse].entries())h.sign(x,2.402-i*.332,z+.045,.318,.341,c,dark);
 h.box(x+.126,.827,z+.048,.11,.116,.008,cinnabar);
}
function furniture(h){
 function table(x,y,z,w,d){
  h.solid(x,z,w,d);
  h.box(x,y+.785,z,w,.105,d,rose,'wood');
  h.box(x,y+.842,z,w-.146,.018,d-.12,0xcaac86,'marble');
  h.box(x,y+.708,z,w-.04,.041,d-.051,ochre);
  for(const i of sides)for(const j of sides){
   const u=x+(w/2-.114)*i,v=z+(d/2-.114)*j;
   h.box(u,y+.39,v,.107,.78,.108,rose,'wood');
   h.box(u,y+.067,v,.132,.114,.132,walnut,'wood');
  }
 }
 function seat(x,y,z,id){
  h.box(x,y+.439,z,.594,.077,.527,rose,'wood');
  for(const i of sides)for(const j of sides){
   h.box(x+i*.212,y+.212,z+j*.196,.046,.424,.047,walnut);
  }
  for(const j of sides)h.box(x+j*.212,y+.76,z-.272,.054,.718,.051,walnut);
  h.box(x,1.102+y,z-.273,.58,.067,.08,walnut);
  h.solid(x,z,.56,.53);
  if(id!=null)h.actor(id,x,z,0,'audience',y);
 }
 for(const s of sides){
  table(s*4.625,0,1.786,2.15,1.33);
  seat(s*4.12,0,.646,s===1?6:13);seat(s*5.12,0,.646,s===1?11:0);
  teapot(h,s*4.625,.85,1.786);
  table(s*4.75,upper,-5.141,2.63,1.286);
  teapot(h,s*4.75,upper+.85,-5.141);
  seat(s*4.13,upper,-6.27,s===1?9:2);seat(s*5.37,upper,-6.27,null);
  for(const x of [3.17,6.32])pendant(h,s*x,5.53,-4.827,x<4?11:0);
  for(const z of [1.31,5.17])pendant(h,s*4.51,3.37,z,18);
 }
 pendant(h,0,4.347,6.18,12);
 h.lamp(0,5.77,-.671,0xffe5c2,32,8.45);
 h.lamp(0,5.54,-5.41,0xffdd9e,9,4.66);
 table(-4.925,0,5.163,3.24,1.198);
 h.box(-4.926,.414,5.67,3.114,.637,.119,walnut,'wood');
 teapot(h,-4.111,.852,5.286);
 for(let i=0;i<5;i++){
  const x=-6.197+i*.316;
  h.cyl(x,1.041,4.98,.119,.38,i%2?tea:0x73392a);
  h.cyl(x,1.241,4.98,.126,.036,brass,'metal');
  h.sign(x,1.064,5.11,.174,.107,['眉珍','舌雀','井龍','片香','峰毛'][i],ivory,cinnabar);
 }
 h.actor(3,-4.318,4.13,.32,'clerk');
 clock(h,-4.351,2.014,-2.178,.441);
 // Original hanging panels inspired by the recorded calligraphy and paintings.
 scroll(h,-2.411,'曲橋通市井');scroll(h,2.411,'一盞聽湖聲');
 for(const x of [-5.797,4.03,5.558]){
  const z=landing+.161;
  h.box(x,1.69,z,1.026,2.14,.038,0x9e814e,'velvet');
  h.box(x,1.69,z+.028,.901,1.832,.023,0xe3d2ad);
  for(let i=0;i<4;i++){
   const a=x-.273+i*.176,b=1.266+.147*i;
   h.quad([a-.138,.97,z+.05+i*.008],[a-.016,b+.64,z+.05+i*.008],[a+.066,b+.541,z+.05+i*.008],[a+.17,.97,z+.05+i*.008],i%2?0x818771:0x5f6959);
  }
  h.ball(x-.206,2.313,z+.052,.083,.083,.012,cinnabar);
 }
 for(let j=0;j<3;j++)moving(h,-4.11,.985,5.286,k=>k.ball(0,0,0,.026,.056,.024,0xffe7c8,'glass'),
  (o,t)=>{const age=(t*.547+j/3)%1;o.position.x=-4.102+.035*Math.sin(t*3+age*5);o.position.y=1.082+.35*age;o.scale.setScalar(Math.sin(pi*age));});
 table(4.89,0,5.428,3.22,1.27);
 for(const x of [4.17,5.097,5.995]){
  const layers=x>5.9?3:1;
  h.cyl(x,.852,5.421,.386,.024,ivory);
  for(let j=0;j<layers;j++){
   const y=.951+j*.144;
   h.cyl(x,y,5.421,.339,.151,0xb5763d,'wood',26);
   for(const s of sides)h.cyl(x,y+.046*s,5.421,.351,.016,0xefd092,'paint',28);
   if(j!==layers-1)continue;
   for(let k=0;k<6;k++){
    const u=x+.208*Math.cos(k*pi/3),v=5.421+.207*Math.sin(k*pi/3);
    h.ball(u,y+.098,v,.103,.076,.105,x>4.8?ivory:0xc18a4d);
    for(let l=0;l<7;l++)h.rod([u+.048*Math.cos(l*.899),y+.148,v+.048*Math.sin(l*.899)],[u,y+.186,v],.014,ivory);
   }
  }
 }
 h.actor(7,5.13,4.351,-.33,'clerk');
}
export function silkAndBamboo(h,stage=upper,z=-7.428){
 const y=stage+.17;
 h.box(0,stage+.075,z,5.02,.186,1.86,0x844532,'wood');
 h.box(0,y,z,4.75,.016,1.57,0x8c271d,'velvet');
 h.solid(0,z,5.02,1.86);
 for(const s of sides)h.box(s*.864,y+.213,z,.441,.429,.37,rose,'wood');
 h.actor(4,-.864,z,0,'erhu',y);
 h.actor(10,.864,z,0,'yangqin',y);
 const a=-.758,b=z+.319;
 h.rod([a,y+.552,b-.121],[a,y+.552,b+.076],.076,rose,'wood',6);
 h.rod([a,y+.552,b+.076],[a,y+.552,b+.082],.062,ochre);
 h.rod([a,y+.552,b],[a+.12,y+1.463,b],.02,dark,'wood');
 for(const k of [1.267,1.369])h.rod([a+.066,k+y,b],[a+.198,k+y,b],.017,walnut);
 h.rod([a,y+.574,b+.056],[a+.112,y+1.251,b+.029],.003,ivory);
 moving(h,a,y+.663,b+.051,k=>k.box(0,0,0,.736,.014,.015,brass),
  (o,t,dt,state)=>{o.position.x=a-.174+(state.playing?.145*Math.sin(4.8*t):0);});
 const x=.864,d=z+.48;
 h.box(x,y+.702,d,1.12,.16,.429,walnut,'wood');
 h.box(x,y+.787,d,1.07,.019,.39,ochre);
 for(const s of sides)h.box(x+s*.401,y+.337,d,.055,.671,.35,walnut);
 for(let j=-6;j<=6;j++)h.box(x,y+.823,d+j*.025,.983,.006,.005,brass,'metal');
 for(const s of sides)moving(h,x,y,d,k=>k.rod([s*.246,.983,-.113],[s*.103,.831,0],.012,ochre),
  (o,t,dt,state)=>{o.position.y=y+(state.playing?.079*Math.max(0,Math.sin(14.4*t)*s):0);});
}
export function wanzai(h){
 shell(h);stairs(h);furniture(h);silkAndBamboo(h);
 h.hint=()=> '一楼点茶和茶食，沿木梯上楼可听曲、看莲花池。';
 stop(h,'brew','茶柜',-3.982,6.594,'沏一壶茶','柜上有茶罐和青花茶具',[-4.156,1.126,5.141],{
  use({book,receipt}){book.brew=(book.brew||0)+1;receipt('宛 在 軒 茶 樓',book.brew===1?'龙井一壶':'添水续茶','青花壶一把　茶盏一对');},
  caption:b=>b.brew?'添水续茶':'沏一壶茶'
 });
 stop(h,'pastry','茶食',4.656,6.851,'取一笼点心','掀开竹屉，热气还在往外冒',[4.683,1.031,5.477],{
  use({book,receipt}){book.dimsum=true;receipt('宛 在 軒 茶 食','小笼馒头','一笼六只　请趁热用');}
 });
 stop(h,'silk','听曲',0,-5.45,'请乐师奏一曲','楼上雅座 · 二胡与扬琴合奏',[0,4.273,-7.421],{
  caption:b=>b.sizhu?'歇一歇':'请乐师奏一曲',
  use({book,message}){book.sizhu=!book.sizhu;message(book.sizhu?'丝竹起奏':'曲终，茶未凉');}
 });
 stop(h,'south','临窗',-3.244,-7.44,'坐到窗边','南窗外是莲花池和沿岸茶肆',[-4.15,4.573,-10.56],{
  camera:[[-3.59,4.873,-8.083],[-2.642,2.791,-18.136],67],note:'向南望莲花池　·　按 E 起身'
 });
}
