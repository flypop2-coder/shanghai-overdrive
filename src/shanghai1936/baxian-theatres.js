import {shell,plaque,close,landing} from './east-rooms.js';
import {sides,brass,ivory,walnut,casement,clock,moving,desk,counterLamp,stop} from './fittings.js';
import {player} from './foochow-rooms.js';

const stone=0xe9cfb2,vein=0xbb9578,navy=0x20374b,ox=0x602027,red=0x9a242d,ink=0x241714,pi=Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x));

function arch(h,x,y,z,r,trim){
 const pt=i=>[x+r*Math.cos(pi*i/18),y+r*Math.sin(pi*i/18),z];
 for(let j=0;j<18;j++)h.rod(pt(j),pt(j+1),.097,trim,'marble');
 for(const s of sides)h.rod([x+s*r,y,z],[x+s*r,y-2.646,z],.124,trim,'marble');
}
function rail(h,A,B,n){
 const [x,y,z]=A,[X,Y,Z]=B;
 for(const k of [0,.885,.962])h.rod([x,y+k,z],[X,Y+k,Z],k===.962?.052:.113,k===.962?brass:stone,k===.962?'metal':'marble');
 for(let i=0;i<=n;i++){
  const t=i/n,u=x+(X-x)*t,v=y+(Y-y)*t,w=z+(Z-z)*t;
  if(i===0||i===n){
   h.box(u,v+.49,w,.32,1.056,.316,vein,'marble');
   h.ball(u,v+1.103,w,.109,.121,.109,brass,'metal');continue;
  }
  h.cyl(u,v+.423,w,.089,.848,stone,'marble',8,.072);
  h.cyl(u,v+.349,w,.138,.357,stone,'marble',8,.073);
  h.cyl(u,v+.696,w,.078,.168,ivory,'marble',8,.126);
 }
}
function stairHall(h){
 const b=h.box;
 shell(h,11,10.7,11.82,0xe1c5a6);
 h.title='南京大戏院 · 大理石门厅';h.pitch=.207;h.entry=9.71;
 // A single flight up to the half landing, then two shorter flights at
 // right angles. Smooth the eye height over each tread, not over the rail.
 h.elevation=(x,z)=>z>-.93&&Math.abs(x)>2.25?0:
  2.4*clamp((4.08-z)/5.08)+(z<-.92?2.24*clamp((Math.abs(x)-2.25)/4.76):0);
 h.access=(x,z,r)=>{
  const u=Math.abs(x);
  if(z>=4.08)return true;
  if(z>=-1+r){
   const edge=z>3.058?2.866:2.332;
   return u<2.146-r||z>-.669+r&&u>edge+r;
  }
  return z>=-4.5+r&&u<10.38&&(z<=-1-r||u<2.146-r);
 };
 b(0,1.2,-2.75,4.5,2.4,3.5,stone,'marble');
 for(let i=1;i<=15;i++){
  const z=4.08-5.08*(i-.5)/15,y=.16*i,w=4.5+Math.max(0,4-i)*.384;
  b(0,y/2,z,w,y,.341,stone,'marble');
  b(0,y-.029,z+.154,w+.04,.056,.067,vein,'marble');
  b(0,y+.006,z+.064,w-.156,.012,.016,ivory);
 }
 for(const s of sides){
  for(const j of [1.772,5.769,9.274]){
   casement(h,10.582*s,6.237,j,2.478,4.917,h.night,-s);
   b(10.471*s,3.608,j,.432,.249,2.884,vein,'marble');
   b(10.391*s,1.904,j,.234,.839,.313,ivory,'glow');
  }
  for(const k of [3.392,4.18,9.533,9.761])b(s*k,.009,3.213,.079,.026,14.77,ink);
  for(const z of [-.31,4.837,8.627])for(let i=-1;i<=1;i++)
   b(s*6.85,.014,z+i*.262,5.018,.026,.062,i===0?brass:ink);
  for(let i=1;i<=14;i++){
   const u=s*(2.25+.34*(i-.5)),y=2.4+i*.16;
   b(u,y/2,-2.75,.341,y,3.5,stone,'marble');
   b(u-s*.158,y-.026,-2.75,.074,.053,3.51,vein,'marble');
  }
  b(8.94*s,2.32,-2.75,3.86,4.64,3.5,stone,'marble');
  b(8.938*s,4.409,-1.027,3.854,.32,.492,vein,'marble');
  b(8.938*s,4.58,-1.027,3.854,.121,.527,ivory,'marble');
  rail(h,[s*2.18,.32,3.44],[s*2.18,2.4,-1],12);
  rail(h,[s*2.25,2.4,-1],[s*7.01,4.64,-1],13);
  rail(h,[s*7.01,4.64,-1],[s*10.451,4.64,-1],10);
  b(s*6.49,1.58,-.948,2.772,3.171,.137,walnut,'wood');
  for(const j of sides){
   b(s*6.49+j*.65,1.668,-.849,1.232,2.77,.093,ink);
   b(s*6.49+j*.132,1.1,-.778,.048,.418,.052,brass,'metal');
  }
  arch(h,s*6.49,2.338,-.73,1.563,ivory);
  b(s*8.532,6.167,-4.493,2.726,3.046,.178,walnut,'wood');
  for(const j of sides)b(s*8.532+j*.604,6.37,-4.387,1.126,2.158,.079,navy);
  plaque(h,s*8.532,8.257,-4.368,2.91,'觀　眾　廳',navy);
  for(const j of [2.188,5.779,6.57,10.145]){
   h.cyl(s*j,7.895,-3.928,.329,6.805,ivory,'marble',18,.292);
   for(const y of [4.653,4.868,10.869,11.057]){
    h.cyl(s*j,y,-3.928,.483,.164,y>8?brass:vein,'marble');
    if(y>8)for(const v of sides)h.ball(s*j+v*.31,y,-3.641,.178,.154,.12,brass,'metal');
   }
  }
 }
 b(0,5.739,-4.733,21.629,11.478,.395,0xe6c9a9,'marble');
 b(0,4.275,-4.4,13.37,.348,.32,vein,'marble');
 for(let i=-1;i<=1;i++){
  const x=i*4.061;
  b(x,6.51,-4.423,3.041,3.527,.182,0x4c433c);
  h.rod([x,8.252,-4.442],[x,8.252,-4.358],1.523,navy,'paint',24);
  for(let k=1;k<12;k++)h.rod([x,8.252,-4.255],[x+1.519*Math.cos(k*pi/12),8.252+1.519*Math.sin(k*pi/12),-4.255],.029,brass,'metal');
  arch(h,x,8.252,-4.214,1.634,ivory);
  for(let j=-4;j<=4;j++)b(x+j*.318,6.531,-4.221,.066,3.455,.075,vein,'marble');
  rail(h,[x-1.514,4.616,-4.058],[x+1.514,4.616,-4.058],8);
 }
 b(0,4.701,-4.408,21.71,.236,.485,ivory,'marble');
 clock(h,0,3.678,-4.249,.445);
 for(let i=-2;i<=2;i++)for(let j=0;j<3;j++){
  b(i*3.985,11.563,j*4-1,3.918,.269,3.905,vein,'marble');
  b(i*3.985,11.4,j*4-1,3.625,.132,3.649,ivory);
  h.cyl(i*3.985,11.283,j*4-1,.313,.14,0xffedbf,'glow');
 }
 desk(h,-6.372,5.047,4.254,1.103,1.048);
 for(const k of [-1,0,1])h.cyl(-6.372+k*2.042,1.921,5.363,.062,1.829,brass,'metal');
 plaque(h,-6.372,2.928,5.374,4.39,'售　票　處　　BOX OFFICE',navy);
 counterLamp(h,-7.75,1.053,5.262);h.actor(5,-6.614,4.021,0,'clerk');
 for(let i=-3;i<=3;i++)b(-6.376+i*.25,1.065,5.25,.236,.031,.266,i%2?ivory:stone);
 h.actor(1,5.26,6.908,-1.774);h.actor(9,6.034,6.612,1.936);
 close(h,'nankTicket','领票',-6.29,6.53,'取一张电影票','沿正面楼梯登上平台，从右侧进入观众厅。',[-5.518,1.753,8.692],[-6.412,1.888,5.1],55,{
  use({book,receipt,inspect}){book.nankTicket=true;inspect();receipt('南 京 大 戲 院','申城一日　·　壹席','沿大楼梯上行　右转入场');}
 });
 close(h,'stair','大楼梯',0,4.878,'仰看门厅','乳白色石柱之间，正梯在平台上向两旁分开。',[0,1.63,8.96],[0,4.91,-2.93],66);
 close(h,'dial','中平台',0,-2.697,'看挂钟','从平台向左、向右都可以登上楼厅。',[.067,4.183,-1.339],[0,3.639,-4.181],41);
 close(h,'wing','左楼厅',-8.469,-2.57,'回望大楼梯','从左侧俯看门厅、两道石栏和票房。',[-8.561,6.231,-1.642],[1.459,2.976,.106],63);
 landing(h,'auditorium','观众厅',8.547,-2.47,'进观众厅',2,0,14.15,[8.532,6.286,-4.412]);
}

// Counted in blocks for pathfinding, but each back, cushion and arm
// remains a separate instance. Row splits are reconstructed, not seat plans.
export function tiers(h,opera,singleHall=false){
 const b=h.box,tone=opera?ox:navy,frame=opera?walnut:0xb88d58;
 const levels=singleHall?[[0,25,44]]:opera?[[0,25,35],[4.01,10,35],[7.88,10,35]]:[[0,25,40],[5.397,15,36]];
 h.rows=[];
 for(const [base,rows,n]of levels){
  const start=base?13.476-rows*.941:-8.457;
  if(base){
   b(0,base-.272,(start+15.78)/2,26.3,.548,15.78-start,stone,'marble');
   b(0,base+.345,start,26.451,.864,.229,tone,'velvet');
   for(const d of [-.535,-.12,.765])b(0,base+d,start-.11,26.475,.098,.183,brass,'metal');
   for(let k=-22;k<=22;k++)b(.576*k,base+.31,start-.152,.111,.709,.14,brass);
  }
  h.rows.push({base,rows,n});
  for(const s of sides){
   const count=s>0?Math.floor(n/2):Math.ceil(n/2);
   if(!base)h.solid(s*(.911+.268*count),start+24*.826/2,count*.536,.826*24+.763);
   for(let i=0;i<rows;i++){
    const z=start+i*(base?.941:.826),y=base+(base?.146*i:0);
    if(base)b(s*(.928+.268*count),base+.073*i-.06,z,.536*count,.146*i+.134,.949,frame,'wood');
    for(let k=0;k<count;k++){
     const x=s*(1.187+.536*k);
     b(x,y+.666,z+.233,.502,.733,.162,tone,'velvet');
     b(x,y+.431,z-.062,.48,.15,.494,tone,'velvet');
     b(x+s*.256,y+.539,z+.068,.046,.297,.499,frame,'wood');
     b(x,y+.188,z,.335,.394,.269,ink);
     b(x,y+1.027,z+.234,.489,.032,.148,frame);
    }
    if((i+(s>0?1:3))%5===0)h.actor((i+(s>0?4:1))%15,s*(1.187+(.536*(i%8+2))),z-.04,pi,'audience',y);
   }
  }
 }
 for(const s of sides){
  for(const z of [-10,-6,-2,2,6,10,14]){
   b(s*12.833,6.731,z,.515,13.461,.52,stone,'marble');
   for(const y of [3.336,8.689,12.789]){
    b(s*12.461,y,z,.283,1.17,.35,ivory,'glow');
    for(const k of sides)b(s*12.436,y+k*.587,z,.396,.086,.47,brass,'metal');
   }
  }
  for(const y of [2.923,9.792])b(s*12.789,y,0,.548,.22,35.7,vein,'marble');
 }
 b(0,.014,.865,1.802,.026,32.39,tone,'velvet');
 for(const s of sides)b(.832*s,.032,.86,.032,.021,32.352,brass);
}
function cinema(h){
 shell(h,13.244,18.037,14.342,0xd6b294);
 h.title='南京大戏院 · 观众厅';h.pitch=.142;h.entry=14.15;
 tiers(h,false);
 const b=h.box;
 for(const s of sides){
  for(let k=0;k<=15;k++){
   h.cyl(s*(6.122+k*.321),5.832,-15.117+.119*Math.sin(k),.287,11.63,k%2?navy:0x354a59,'velvet',9);
  }
  for(const x of [6.298,6.932,11.419,12.054]){
   h.cyl(x*s,6.717,-14.28,.309,12.383,ivory,'marble',20);
   for(const y of [.782,1.038,12.682,12.894])h.cyl(x*s,y,-14.28,.409,.16,brass,'metal');
  }
 }
 b(0,.713,-15.476,23.62,1.415,4.63,walnut,'wood');
 b(0,1.444,-15.476,23.875,.132,4.886,brass,'metal');
 b(0,6.291,-16.331,14.608,10.301,.322,ink);
 h.solid(0,-15.497,24.716,5.224);
 b(0,11.861,-15,21.725,1.89,.802,navy,'velvet');
 for(let j=-20;j<=20;j++)b(j*.51,10.978-.29*Math.abs(Math.sin(j*.301)),-14.51,.561,.231,.169,brass);
 for(let j=0;j<=7;j++){
  const r=10.246-j*1.249;
  h.cyl(0,13.786-j*.082,-2.899,r,.172,[vein,ivory,brass,stone][j%4],j===1||j===6?'glow':'marble',64);
 }
 for(let j=0;j<36;j++){
  const p=r=>[Math.cos(j*pi/18)*r,13.275,Math.sin(j*pi/18)*r-2.899];
  h.rod(p(3.158),p(7.66),.066,brass,'metal');
  h.ball(...p(8.43),.132,.154,.132,ivory,'glow');
 }
 h.screen(0,5.7,-15.944,11,8.03);
 h.seat=[[0,2.292,-1.727],[0,5.7,-15.944]];
 stop(h,'film','放映',0,-1.04,'看电影','原创短片《申城一日》',h.seat[1]);
 close(h,'dome','穹顶',0,-10.828,'仰看穹顶','回望楼上、楼下两层观众席。座席分区和顶灯按照片推绘。',[0,2.642,-12.657],[0,7.908,1.68],74);
 close(h,'circle','楼座',0,5.65,'从楼座看银幕','楼座前排的视野。',[1.316,7.249,1.69],[0,5.1,-15.922],66);
 landing(h,'foyer','回门厅',0,16.143,'回到大楼梯',1,8.547,-2.47,[0,1.621,17.712],-pi/2);
}
export function nanking(h){
 if(h.level===2)cinema(h);
 else stairHall(h);
}
export function golden(h){
 const b=h.box;
 shell(h,13.242,18.538,13.831,0xbc8c68);
 h.title='黄金大戏院 · 三层戏场';h.score='tienchan';h.entry=3.122;h.pitch=.171;
 tiers(h,true);
 b(0,.589,-15.512,25.192,1.178,5.982,walnut,'wood');
 b(0,1.214,-15.512,25.529,.1,6.146,0xbc8d58,'wood');
 h.solid(0,-15.533,25.5,6.246);
 b(0,6.522,-18.061,22.954,10.685,.294,ox,'velvet');
 for(let i=-10;i<=10;i++){
  const x=i*.856;
  b(x,5.836,-17.671,.764,8.773,.183,i%2?0x2b6d64:0x194d48);
  for(const y of [2.621,7.233,9.914])b(x,y,-17.518,.81,.103,.13,brass);
  for(const s of sides)h.rod([x,4.973,-17.555],[x+s*.391,6.257,-17.555],.035,brass);
 }
 plaque(h,0,11.918,-12.689,5.875,'黃　金　大　戲　院',ox);
 for(let k=-17;k<=17;k++){
  h.cyl(k*.509,10.659,-12.931,.338,2.393+.628*Math.abs(Math.cos(k*.391)),red,'velvet',9);
  h.ball(k*.509,9.284-.304*Math.abs(Math.cos(k*.391)),-12.985,.183,.237,.176,brass);
 }
 for(const s of sides){
  for(let i=0;i<4;i++){
   const x=s*(8.783+.835*i);
   h.cyl(x,6.824,-12.861,.397,11.534,i%2?ox:red,'marble',14);
   for(const y of [1.54,1.786,11.897,12.145])h.cyl(x,y,-12.861,.457,.145,brass,'metal');
  }
  for(const k of [-1,1]){
   const x=s*6.661+k*.529;
   b(x,2.335,-16.452,.107,2.12,.094,brass);
  }
  b(s*6.66,3.471,-16.452,1.733,.211,1.321,walnut,'wood');
  b(s*6.66,2.686,-15.882,1.736,1.481,.106,red,'velvet');
  h.rod([s*6.66,3.481,-15.783],[s*6.66,2.469,-15.783],.052,brass);
  player(h,s);
  moving(h,s*4.275,5.77,-13.184,k=>{
   k.box(0,0,0,8.561,9.129,.148,ox,'velvet');
   for(let j=-13;j<=13;j++)k.cyl(j*.32,0,0,.222,9.07,j%2?0x7c1926:red,'velvet',9);
   k.box(0,-4.404,.184,8.578,.197,.124,brass);
  },(o,t,dt,state)=>{
   const a=state.activity==='opera'?clamp(state.elapsed*.492):0;
   const u=.5-.5*Math.cos(pi*a);o.position.x=s*(4.275+3.83*u);o.scale.x=1-.881*u;
  });
 }
 desk(h,-5.562,15.116,3.703,1.224,.977);
 h.actor(5,-5.768,16.424,pi,'clerk');
 for(let i=-3;i<=3;i++)b(-5.54+.336*i,1.021,14.854,.316,.076,.473,i%2?ivory:stone);
 counterLamp(h,-7,.979,14.836);
 close(h,'playbill','取戏单',-5.702,13.609,'取一张戏单','一九三六年下半年，黄金大戏院有京剧演出。戏单和动作是游戏创作。',[-5.257,1.672,13.228],[-5.671,1.19,15.247],52,{
  use({book,inspect,receipt}){book.playbill=true;inspect();receipt('黃 金 大 戲 院','京戲　·　開場鑼鼓','由池座中间过道走近台口');}
 });
 close(h,'opera','看开场',0,-10.389,'听锣鼓看开场','幕启，演员亮相。身段和锣鼓为原创演示。',[.156,2.456,-7.121],[0,2.531,-14.682],37);
 close(h,'upper','三楼',0,6.877,'从三楼看戏台','三层席位间设有挑台和金属压栏。',[.164,9.767,5.931],[0,4.638,-13.174],66);
 close(h,'stalls','池座',0,-6.51,'回看观众席','戏场分三层，座席总数按史料，排布为推绘。',[.112,2.043,-10.092],[0,4.383,.452],68);
 close(h,'frame','台口',-7.667,-10.724,'看台口彩饰','绛色帷幔、织金缘边，红漆台柱立在两侧。',[-4.517,2.314,-6.59],[-9.387,5.417,-12.842],71);
}
