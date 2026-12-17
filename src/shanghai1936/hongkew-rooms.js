import * as T from 'three';
import {illustration} from './hall.js';
import {shell,plaque,close,landing} from './east-rooms.js';
import {sides,brass,black,ivory,walnut,desk,counterLamp,teapot,clock,pot,bulb,casement,stop,moving} from './fittings.js';
const pi=Math.PI,iron=0x1b2322,russet=0x91472e,tan=0xc7965f,teak=0x533421,ink=0x263543,
 red=0xa23a2d,green=0x21443e,olive=0x586539,cream=0xe8cea1,white=0xf4e3cd;
const spines=[green,teak,russet,olive,red,ink,cream,tan,walnut];
const titles=[
 ['故事新编','故 事 新 編','一九三六年　·　小说集',red],
 ['木刻纪程','木 刻 紀 程','一九三四年　·　木刻选集',ink],
 ['引玉集','引 玉 集','一九三四年　·　版画集',green]
];

function boards(h,w,d){
 const b=h.box;
 for(let i=0;i<Math.ceil(d*8);i++)
  b(0,.004,-d+.26*i+.13,2*w-.218,.019,.257,[0x794730,0x75452d,0x814f32,0x754128,0x764328][i%5],'wood');
}
function cupboard(h,x,z,W,levels,angle=0){
 const u=Math.cos(angle),v=Math.sin(angle),H=.21+levels*.361;
 const part=(a,y,d,w,t,r,c,m)=>h.box(x+a*u+d*v,y,z+d*u-a*v,w,t,r,c,m||'paint',angle);
 part(0,H/2,-.201,W,H,.092,teak,'wood');
 for(const s of sides)part((W/2-.052)*s,H/2,.022,.115,H,.484,teak,'wood');
 for(let j=0;j<=levels;j++){
  const y=.137+j*.361;
  part(0,y,0,W,.066,.539,walnut,'wood');
  if(j===levels)continue;
  const count=Math.floor((W-.281)/.061),step=(W-.268)/count;
  for(let i=0;i<count;i++){
   const k=i*31+j*13,g=.221+.058*(.5+.5*Math.sin(i*1.295-j*.527)),a=step*(i+.5-count/2);
   const c=spines[(Math.floor(k/6)+j)%spines.length];
   part(a,y+.036+g/2,.048,step*.975,g,.313,c);
   if(k%3===0)part(a,y+.099,.209,step*.838,.024,.01,c===cream?ink:cream);
  }
 }
 h.solid(x,z,Math.abs(W*u)+.53*Math.abs(v),Math.abs(W*v)+.53*Math.abs(u));
}
export function cane(h,x,z,angle,high=false){
 const u=Math.cos(angle),v=Math.sin(angle);
 const p=(a,y,d)=>[x+a*u+d*v,y,z+d*u-a*v];
 const bar=(a,b,r=.023,c=tan)=>h.rod(p(...a),p(...b),r,c,'paint',7);
 const H=high?1.174:.953;
 h.box(x,.452,z,.523,.107,.524,tan,'wood',angle);
 for(const s of sides){
  const X=s*.254;
  bar([X,0,-.212],[X,H,-.317],.031,walnut);bar([X,0,.211],[X,.661,.21],.028,walnut);
  bar([X,.674,.224],[X,.673,-.279],.036);
  bar([X,.249,-.221],[X,.249,.219]);
  for(let j=0;j<6;j++)bar([X,.489,j*.069-.176],[X,.672,j*.069-.176],.01);
 }
 for(let i=-5;i<=5;i++)bar([i*.047,.467,-.261],[i*.047,H+.044*(1-(i/5)**2),-.311],.011);
 for(let j=0;j<=5;j++)bar([-.261,.559+(H-.523)*j/5,-.29],[.261,.559+(H-.523)*j/5,-.29],.013);
 h.solid(x,z,.564,.591);
}
function table(h,x,z,r){
 h.cyl(x,.771,z,r,.079,walnut,'wood',24);
 h.cyl(x,.412,z,.079,.773,teak,'wood',12,.14);
 h.cyl(x,.084,z,r*.549,.146,teak,'wood',16,.123);
 h.solid(x,z,1.823*r,1.823*r);
}
function binding(h,x,y,z,i,angle=0){
 const c=titles[i][3],b=h.box;
 for(const s of sides)b(x,y+s*.147,z,.42,.028,.298,c,'paint',angle);
 b(x,y,z,.401,.282,.281,ivory,'paint',angle);
 b(x,y,z+.147,.416,.308,.018,c,'paint',angle);
 h.sign(x,y+.018,z+.16,.376,.108,titles[i][1],ivory,c,angle);
}
// A circulating game copy. Titles are period publications; the graphic
// bindings and receipts are original, not scans or claimed inventories.
export function bookshop(h){
 shell(h,7.78,5.981,3.952,0xe0c99b);boards(h,7.78,5.981);
 h.title='内山书店 · 施高塔路十一号';h.pitch=-.11;
 h.hint=b=>b.volume!=null?'带书到公啡二楼临窗座翻阅':'到后排书架选书，或坐到茶几旁';
 for(const s of sides){
  for(let j=0;j<3;j++)cupboard(h,7.316*s,-3.58+j*3.411,3.239,7,-s*pi/2);
  casement(h,4.133*s,1.994,5.764,4.57,2.326,h.night);
  baffle(h,4.186*s,5.411);
  for(let j=0;j<2;j++)cupboard(h,s*5.841,-2.986+j*3.337,2.069,3);
 }
 for(let j=-1;j<=1;j++){
  const x=j*4.674,i=j+1;
  cupboard(h,x,-5.538,4.568,7);
  desk(h,x,-4.128,3.279,1.135,1.013);
  plaque(h,x,3.082,-5.724,3.54,titles[i][1],titles[i][3]);
  for(let k=-2;k<=2;k++){
   const u=x+.559*k;
   for(let l=0;l<3+Math.abs(k);l++){
    h.box(u,1.058+l*.069,-3.984,.418,.06,.332,ivory);
    h.box(u,1.09+l*.069,-3.984,.431,.013,.352,titles[i][3]);
   }
  }
  binding(h,x,1.407,-3.847,i);
  stop(h,'pick'+i,titles[i][0],x,-2.927,'挑选《'+titles[i][0]+'》','可带到公啡咖啡馆的临窗座翻看',[x,1.309,-3.91],{
   use:({book,receipt})=>{
    book.volume=i;
    receipt('内 山 書 店　·　遊 戲 擬 單',titles[i][0],titles[i][2]+'　·　见公啡二楼');
   }
  });
 }
 for(const s of sides){
  table(h,s*2.45,.814,.643);
  teapot(h,s*2.45,.817,.819);
  for(const v of sides)cane(h,s*2.45,.814+v*.978,v===1?pi:0);
  pot(h,s*6.84,0,4.77,.318);
 }
 h.actor(5,-2.432,1.774,pi,'audience');
 h.actor(9,-2.473,-.154,0,'audience');
 h.actor(3,-4.312,3.287,1.574,'clerk');
 desk(h,-3.242,3.427,1.023,1.793,.946);
 counterLamp(h,-3.269,.956,3.94);
 clock(h,-6.941,3.199,-4.628,.419);
 h.lamp(0,3.44,-1.56,0xffe6b2,14,9);
 close(h,'tea','茶座',-1.222,.97,'看茶座','书架之间留出藤椅与茶几，来客可在这里谈书。',
  [-.847,1.397,2.822],[-2.528,1.103,.417],57);
}
function baffle(h,x,z){
 desk(h,x,z,4.344,.442,.917);
 for(let i=0;i<7;i++)binding(h,x+(i-3)*.526,1.101,z,i%3);
}

const comments=[
 ['小说集　民国二十五年','古人也会遇见今天的难题。','《理水》写禹治水，','也写那些在纸上谈水的人。','留意古事中突然出现的新词。'],
 ['木刻选集　民国二十三年','黑色的地方是留下的木面，','亮处恰好是刀子经过的地方。','隔着一页纸，也能看清','不同刻刀留下的宽窄和轻重。'],
 ['苏联版画集　民国二十三年','刻版时，画面左右颠倒，','拓印到纸上才恢复方向。','从一张纸上看远方的街道，','也可以试着画下窗外的街角。']
];
function reading(h,i){
 const x=3.085,z=2.446;
 h.box(x,.834,z,.816,.053,.602,titles[i][3]);
 if(typeof document==='undefined')return;
 const map=illustration(1152,832,(c,w,H)=>{
  const tan='#ecd6a7',paper='#faf0cf',ink='#292921',red='#8f2618';
  const g=c.createLinearGradient(0,0,w,0);
  for(const [u,k]of [[0,tan],[.13,paper],[.44,paper],[.5,'#bfa67e'],[.56,paper],[.87,paper],[1,tan]])g.addColorStop(u,k);
  c.fillStyle=g;c.fillRect(0,0,w,H);
  function rule(x,y,W,D,col=ink){c.fillStyle=col;c.fillRect(x,y,W,D);}
  function words(v,x,y,size,colour=ink){
   c.textAlign='center';c.fillStyle=colour;c.font='bold '+size+'px "Songti SC", STSong, serif';c.fillText(v,x,y);
  }
  for(const X of [45,623]){
   c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(X,48,481,717);
   rule(X+8,112,462,2);
  }
  words('沪 上 读 书 札 记',286,94,32);words('遊 戲 導 讀　·　非 原 書 內 頁',861,94,27);
  for(let j=0;j<comments[i].length;j++){
   const a=comments[i][j];[...a].forEach((v,k)=>words(v,466-85*j,182+k*38,32,j?ink:red));
  }
  [...titles[i][1].replaceAll(' ','')].forEach((v,j)=>words(v,950,260+j*111,88));
  rule(685,168,145,511,tan);
  c.fillStyle=red;c.beginPath();c.arc(757,252,51,0,pi*2);c.fill();
  for(let j=0;j<12;j++){
   const H=85+Math.sin(j*2+i)*38;
   rule(684+j*12,551-H,14,H);
   for(let m=0;m<4;m++)rule(687+j*12,567-H+m*11,5,4,paper);
  }
  for(let j=0;j<12;j++)rule(684+5*(j%3),568+j*8,135-6*(j%4),j%3+1);
  c.strokeStyle=red;c.lineWidth=3;c.strokeRect(77,666,92,65);words('虹口',123,712,31,red);
 });
 const book=new T.Mesh(new T.PlaneGeometry(.793,.576),new T.MeshBasicMaterial({map,toneMapped:false}));
 book.position.set(x,.865,z);book.rotation.x=-pi/2;h.root.add(book);
}
// Same stairwell in the two public rooms. Its upper flight turns out
// of view. Crossing the landing changes storey via the indoor controller.
function steps(h,x,z){
 for(let j=0;j<9;j++){
  const y=.181*(j+1);
  h.box(x,y/2,z-.294*j,1.255,y,.303,walnut,'wood');
  h.box(x,y,z-.294*j,1.282,.067,.314,tan);
  for(const s of sides)h.cyl(x+s*.628,y+.456,z-.294*j,.041,.914,walnut);
 }
 for(const s of sides)h.rod([x+s*.628,1.119,z],[x+s*.628,2.559,z-2.352],.054,walnut);
 h.solid(x,z-1.15,1.444,2.791);
}
function tins(h,x,y,z,kind){
 h.cyl(x,y+.126,z,.102,.25,brass,'metal',12);
 h.cyl(x,y+.133,z,.104,.21,[red,green,cream,ink,tan][kind%5]);
 h.cyl(x,y+.247,z,.109,.021,brass,'metal',12);
 h.box(x,y+.137,z+.105,.119,.057,.016,ivory);
}
export function coffee(h){
 if(h.level===2)return upstairs(h);
 shell(h,5.48,6.76,4.223);boards(h,5.48,6.76);
 h.title='北四川路 · 糖果洋货铺';
 h.hint=()=> '左边挑糖，右边看罐头，沿楼梯去二楼公啡';
 const b=h.box;
 for(const s of sides){
  const x=s*3.329;
  desk(h,x,1.472,2.993,1.307,1.015);
  casement(h,s*3.233,2.05,6.55,2.946,2.159,h.night);
  for(let j=0;j<5;j++){
   for(let k=0;k<2;k++){
    const u=x+(j-2)*.519,z=1.27+k*.54;
    if(s>0){
     for(let m=0;m<2+j%2;m++)tins(h,u,1.019+m*.266,z,j+k);
    }else{
     h.cyl(u,1.316,z,.201,.572,0xd9e6cf,'glass',14);
     h.cyl(u,1.611,z,.207,.053,brass,'metal',14);
     h.ball(u,1.673,z,.051,.044,.049,teak);
     for(let l=0;l<26;l++)h.ball(u+.129*Math.sin(l*2.4),1.065+l*.017,z+.132*Math.cos(l*2.4),.054,.047,.053,spines[(l+j*3)%9],'paint',6);
    }
   }
  }
  const X=s*4.627;
  for(let i=0;i<6;i++){
   b(X,.492+i*.432,-1.737,.809,.069,4.489,walnut,'wood');
   for(let k=0;k<12;k++)tins(h,X-.098*s,.531+i*.432,.262-k*.367,k+i);
  }
  h.solid(X,-1.737,.867,4.516);
 }
 h.actor(3,-3.539,.337,0,'clerk');
 plaque(h,-.994,2.827,-6.483,4.074,'樓 二　啡 公',red);
 steps(h,2.422,-3.517);
 landing(h,'up','上二楼',2.428,-2.586,'上楼到公啡',2,3.148,-4.883,[2.411,2.189,-5.411],pi);
 h.actor(6,-1.821,-2.618,-1.721);
 for(const [x,id,name]of [[-3.32,'sweets','玻璃糖罐'],[3.32,'tins','罐头']])
  close(h,id,name,x,2.925,'看'+name,'洋货铺果糖与罐头陈设按当时商店推绘。',[x-.79,1.67,3.192],[x,1.353,1.461],52);
}
function upstairs(h){
 shell(h,5.48,6.76,3.863,0xe2cdb3);boards(h,5.48,6.76);
 h.title='公啡咖啡馆 · 二楼';h.spawn={x:3.161,z:-4.881,heading:0};
 h.hint=b=>b.volume!=null?'到临窗座读《'+titles[b.volume][0]+'》':'隔间有一张十二人长桌';
 for(const x of [-3.397,3.397])casement(h,x,1.946,6.527,3.352,2.333,h.night);
 // The private dining table seats twelve. The smaller public tables
 // remain on the street side of the glazed divider.
 const b=h.box;
 desk(h,-1.572,-3.522,5.771,1.59,.81);
 for(const s of sides){
  for(let i=-2;i<=2;i++)cane(h,-1.561+i*1.101,-3.522+s*1.217,s===1?pi:0);
  cane(h,-1.582+3.302*s,-3.532,-s*pi/2);
  for(let j=-2;j<=2;j++){
   const x=-1.558+j*1.091;
   h.cyl(x,.831,-3.522+s*.497,.138,.015,ivory);
   h.cyl(x,.905,-3.522+s*.497,.062,.127,white);
  }
  counterLamp(h,-1.569+s*1.934,.82,-3.52);
 }
 for(let j=0;j<6;j++)b(-1.509+j*.028,.846+j*.013,-3.483,.616,.019,.396,ivory);
 for(let i=0;i<7;i++){
  const x=-4.758+i*1.078;
  b(x,1.538,-1.033,.987,2.948,.081,0x6c846b,'glass');
  b(x,.636,-1.034,1.074,1.22,.112,green,'wood');
  b(x+.531,1.537,-1.034,.087,3.184,.164,teak);
 }
 h.solid(-1.552,-1.034,7.66,.207);
 b(-1.565,3.109,-1.032,7.764,.352,.209,walnut);
 plaque(h,-1.41,2.833,-6.506,4.072,'館 啡 咖 啡 公',red);
 for(const x of [-3.15,0]){
  table(h,x,3.73,.671);teapot(h,x,.815,3.701);
  for(const s of sides)cane(h,x+.917*s,3.724,-s*pi/2);
 }
 h.actor(5,-2.22,3.727,-pi/2,'audience');h.actor(3,-4.063,3.727,pi/2,'audience');
 desk(h,3.257,2.497,1.832,1.319,.8);
 cane(h,3.24,3.511,pi,true);
 counterLamp(h,3.814,.807,2.867);
 h.cyl(3.929,.822,2.19,.138,.023,ivory);
 h.cyl(3.929,.897,2.19,.072,.125,white);
 h.cyl(3.929,.96,2.19,.066,.009,teak);
 if(h.book?.volume!=null)reading(h,h.book.volume);
 else b(3.114,.832,2.411,.519,.069,.371,red);
 close(h,'read','临窗座',3.252,1.209,'打开随身书册','游戏导读，内页为原创编排。',
  [3.085,1.781,2.528],[3.085,.867,2.446],49,{
   use:({book,inspect,message})=>{
    if(book.volume==null){message('先到施高塔路内山书店选一本书');return;}
    inspect();
   }
  });
 close(h,'private','小间',2.437,-3.127,'看十二人桌','会议长桌和杯盏按史料推绘。',[2.578,1.889,-2.291],[-1.328,1.098,-3.578],59);
 close(h,'coffee','咖啡座',.061,2.43,'看临街茶座','临街的咖啡厅与里面的小间分开。',[.727,1.611,1.178],[-2.43,1.029,3.621],51);
 b(3.448,1.699,-6.517,1.618,3.321,.176,teak);
 landing(h,'down','回一楼',3.161,-5.401,'沿楼梯回洋货铺',1,2.431,-2.619,[3.227,1.696,-6.507],0);
}

// No. 9. +Z south (street and garden), +X east. Room divisions and
// movable furniture follow the restored-house survey and interior photos.
// https://www.shanghai.gov.cn/nw4411/20240925/4d47a4ab740042d4935bebbbed45b3d7.html
// https://www.shhk.gov.cn/xwzx/002006/20200915/635ca3dc-d9da-4642-afe6-0b2a876b0221.html
const plaster=0xeadbc2,doorWhite=0xe1d6bc;
function partition(h,z,open=0){
 for(const s of sides){
  const W=2.34-s*open-.696,x=open+s*(.696+W/2);
  h.box(x,.432,z,W,.82,.106,doorWhite);
  h.box(x,1.807,z,W-.061,1.854,.057,0x9ea89d,'glass');
  for(const u of [-.451,-.153,.153,.451])h.box(x+u*W,1.781,z,.044,1.943,.137,doorWhite);
  for(const y of [.915,1.544,2.138])h.box(x,y,z,W,.028,.149,doorWhite);
  h.box(open+s*.707,1.411,z,.091,2.86,.178,ivory);
  h.solid(x,z,W,.161);
 }
 h.box(0,2.946,z,4.88,.514,.137,doorWhite);
 for(let j=-3;j<=3;j++)h.box(j*.594,2.945,z,.501,.223,.146,0x877f71);
}
function chair(h,x,z,a=0){
 const C=Math.cos(a),S=Math.sin(a);
 const b=(u,y,v,W,H,D)=>h.box(x+u*C+v*S,y,z-u*S+v*C,W,H,D,teak,'wood',a);
 b(0,.452,0,.471,.088,.479);
 for(const s of sides){
  b(s*.19,.235,.193,.041,.452,.042);
  b(s*.193,.546,-.193,.047,1.065,.044);
 }
 for(let k=-2;k<=2;k++)b(k*.061,.766,-.213,.033,.544,.044);
 b(0,1.067,-.207,.471,.095,.066);h.solid(x,z,.463,.464);
}
function cabinet(h,x,z,w,d,H,c){
 const b=h.box;
 b(x,H/2,z,w,H,d,teak,'wood');h.solid(x,z,w,d);
 for(const s of sides){
  b(x+w*.245*s,H/2,z+d/2,w*.439,H-.198,.041,c);
  b(x+s*.06,H*.518,z+d/2+.036,.022,.14,.024,brass,'metal');
 }
 b(x,H,z,w+.077,.064,d+.079,walnut,'wood');
}
function ironBed(h,x,z,canopy){
 const b=h.box,W=canopy?1.576:1.129;
 h.solid(x,z,W,2.186);
 b(x,.529,z,W,.157,2.1,canopy?white:cream);
 b(x,.408,z,W,.089,2.179,canopy?iron:walnut);
 b(x,.634,z+.733,W*.774,.103,.448,ivory);
 b(x,.623,z-.287,W+.032,.094,1.458,canopy?0xe1ceab:0xa8875d);
 for(const s of sides){
  const Z=z+1.053*s;
  for(let a of sides){
   const X=x+a*W*.5,H=canopy?2.476:1.122;
   h.cyl(X,H*.5,Z,.027,H,iron);h.ball(X,H,Z,.063,.072,.063,brass);
  }
  for(const y of [.54,.879,1.051])h.rod([x-W/2,y,Z],[x+W/2,y,Z],.027,iron);
  for(let j=-3;j<=3;j++){
   const u=x+W*.123*j;
   h.cyl(u,.795,Z,.014,.515,iron);
   h.ball(u,.932,Z,.038,.061,.039,iron);
  }
 }
 if(canopy){
  b(x,2.456,z,W+.085,.081,2.172,white);
  for(const s of sides){
   b(x,2.305,z+1.051*s,W,.242,.047,ivory);
   b(x+s*W*.5,2.305,z,.036,.242,2.177,ivory);
   for(let j=0;j<8;j++)h.ball(x+W*((j+.5)/8-.5),2.196,z+1.052*s,W/15,.094,.032,ivory);
   for(let j=0;j<11;j++)h.ball(x+s*W/2,2.196,z+.198*(j-5),.036,.096,.101,ivory);
  }
 }
}
function parlour(h){
 const b=h.box;
 h.entry=6.911;h.pitch=-.038;
 partition(h,2.272);partition(h,-2.399,1.286);
 desk(h,-.017,4.721,1.021,1.624,.814,teak);
 for(const s of sides)for(const k of sides)chair(h,s*.784,4.723+k*.425,-s*pi/2);
 chair(h,0,3.641);
 desk(h,-1.938,4.919,.731,1.576,.857);
 for(let j=0;j<14;j++){
  const a=j*pi/26;
  b(-2.22+.433*Math.sin(a),.86+.46*Math.cos(a),4.912,.063,.069,1.563,0x815131,'wood');
 }
 for(const z of [4.141,5.676])b(-2.016,1.053,z,.534,.403,.056,teak);
 b(-2.213,1.337,4.924,.461,.043,1.641,walnut);
 b(-1.74,.872,4.943,.271,.023,.477,ivory);
 for(let i=0;i<3;i++)b(-1.976,.298+i*.2,5.418,.716,.182,.42,walnut);
 cabinet(h,-1.887,2.92,.833,.527,1.862,green);
 desk(h,-.776,-.146,1.386,1.198,.8);
 teapot(h,-.744,.818,-.119);
 for(const s of sides)chair(h,-.761,-.146+s*.856,s>0?pi:0);
 cabinet(h,-1.719,-1.904,1.116,.517,1.803,0x534c3b);
 steps(h,1.304,-4.42);
 desk(h,-1.484,-6.659,1.496,1.244,.786);
 b(-1.502,.406,-6.619,1.427,.713,1.171,0x64645b);
 b(-1.49,.383,-6.002,.629,.388,.059,iron);
 b(-1.49,.381,-5.96,.495,.269,.028,black);
 b(-1.072,.831,-6.851,.27,.06,.346,iron);
 h.rod([-2.133,.852,-6.035],[-2.133,3.181,-6.035],.089,iron,'metal');
 b(-2.039,.679,-5.201,.536,.189,.988,0x8c8b81);
 b(-2.045,.735,-5.201,.446,.102,.899,0x534c42);
 h.cyl(-2.139,.954,-5.177,.036,.73,iron,'metal');
 h.rod([-2.139,1.317,-5.177],[-1.924,1.317,-5.177],.043,brass,'metal');
 h.solid(-2.046,-5.202,.581,1.032);
 h.cyl(-1.523,.912,-6.513,.246,.251,iron,'metal',16);
 h.cyl(-1.523,1.068,-6.513,.264,.066,teak);
 h.ball(-1.523,1.136,-6.513,.059,.074,.064,iron);
 casement(h,-2.325,1.888,-4.99,2.454,1.743,h.night,1);
 pot(h,-1.885,0,-3.316,.249);
 for(let j=0;j<2;j++)pot(h,-1.833+.556*j,0,7.065,.22);
 close(h,'parlour','会客室',1.552,4.933,'看玻璃屏门和会客室','长方桌周围五把木椅，沿西墙有一张翻盖书桌。',
  [1.689,1.507,6.856],[-.442,1.065,3.684],62);
 close(h,'rolltop','翻盖书桌',-1.259,5.842,'看翻盖写字台','这张写字台是瞿秋白留下的。',
  [-.763,1.572,5.923],[-2.015,1.007,4.877],51);
 close(h,'meal','餐厅',.666,.291,'穿过屏门看餐桌','餐厅通向后天井与灶间。',
  [1.392,1.58,1.61],[-.745,1.052,-.41],54);
 close(h,'kitchen','后灶间',-.625,-4.649,'看灶间','后部保留灶台、采光窗和木楼梯。',
  [.584,1.544,-3.247],[-.988,1.119,-6.781],57);
 landing(h,'study','上二楼',1.263,-3.536,'沿木梯上二楼',2,1.284,-3.551,[1.281,1.788,-5.337],0);
}

function writer(h){
 h.spawn={x:1.284,z:-3.551,heading:0};
 const b=h.box;
 partition(h,.987,.064);partition(h,-2.179,.182);
 ironBed(h,1.411,3.06,true);
 cupboard(h,2.083,5.154,1.351,6,-pi/2);
 cabinet(h,-1.807,1.681,.959,.593,1.984,walnut);
 cane(h,-1.683,2.788,1.477,true);
 cane(h,-1.677,4.092,1.522);
 table(h,-1.736,3.445,.266);
 desk(h,-1.942,5.563,.63,1.416,.756);
 b(-2.143,1.404,5.541,.068,1.268,1.089,teak);
 b(-2.104,1.408,5.542,.032,1.086,.927,0xa8b2b1,'mirror');
 desk(h,.125,6.768,2.342,.924,.859);
 chair(h,.291,6.015,0);
 for(let j=0;j<4;j++)b(.86,.895+j*.053,6.872,.42,.05,.538,j%2?green:cream);
 b(.075,.878,6.727,.683,.012,.568,white);
 for(let j=0;j<11;j++)b(-.22+j*.056,.889,6.727,.004,.002,.518,red);
 for(let j=0;j<10;j++)b(.069,.888,6.486+j*.054,.602,.002,.004,red);
 b(.258,.911,6.96,.202,.041,.044,0x497458,'glass');
 b(.535,.905,6.472,.165,.067,.171,iron);
 h.cyl(.538,.944,6.472,.047,.017,black);
 h.rod([-.217,.907,6.812],[-.052,.907,6.576],.012,teak);
 b(-.644,1.103,6.791,.484,.448,.327,0x9ec4bd,'glass');
 b(-.644,1.039,6.791,.473,.316,.316,0x619588,'glass');
 b(-.644,.881,6.791,.49,.034,.336,ink);
 for(const s of sides)for(const k of sides)b(-.644+s*.239,1.099,6.791+k*.16,.012,.432,.012,iron);
 moving(h,-.637,1.016,6.791,m=>{
  m.ball(0,0,0,.057,.031,.021,russet);m.ball(.04,.009,-.016,.006,.006,.006,black);
  m.rod([-.041,0,0],[-.076,0,0],.013,red,'paint',6,.038);
 },(o,t)=>{
  o.position.set(-.637+.109*Math.sin(t*1.4),1.033+.043*Math.sin(t*.67),6.79+.068*Math.cos(t*1.4));
  o.rotation.y=Math.atan2(.068*Math.sin(t*1.4),.109*Math.cos(t*1.4));
 });
 h.lamp(.041,2.249,6.816,h.night?0xffdd9a:0xffedd3,2.541,3.48);
 steps(h,-1.238,-4.359);
 cabinet(h,-1.77,-1.308,1.078,.631,1.741,olive);
 for(let i=0;i<3;i++)b(1.848,.301+i*.53,-1.395,.854,.529,.651,0x92643d,'wood');
 h.solid(1.848,-1.395,.86,.66);
 close(h,'iron','铁床',-.363,2.565,'看二楼前间','东边是黑铁床和书橱，西边是藤椅、妆台和衣橱。',
  [-.963,1.55,1.433],[.824,1.172,4.73],68);
 close(h,'inkstone','南窗书桌',-.279,5.176,'看窗下书桌','方砚、镇纸和玻璃缸据实物记录布置。纸上格线为推绘。',
  [.295,1.488,5.883],[-.019,.989,6.754],58);
 close(h,'glass','玻璃缸',-1.115,5.836,'看书桌上的玻璃缸','书桌上曾有一只养鱼的方玻璃缸。',[-.315,1.256,6.143],[-.637,1.08,6.76],49);
 close(h,'chairs','藤椅',-.793,3.937,'看西墙家具','藤椅和茶几靠西墙摆放。',
  [.245,1.534,5.261],[-1.762,1.028,3.276],61);
 landing(h,'top','上三楼',-1.219,-3.609,'沿木梯上三楼',3,-1.213,-3.636,[-1.239,1.619,-5.55],0);
 landing(h,'bottom','下一楼',1.277,-3.541,'下楼到餐厅',1,1.265,-3.524,[1.278,.843,-4.876],0);
}
function nursery(h){
 const b=h.box;
 h.spawn={x:-1.213,z:-3.636,heading:0};
 partition(h,1.344);partition(h,-2.319,-.871);
 ironBed(h,1.596,3.529,false);
 desk(h,-1.593,6.536,1.249,.836,.774);
 chair(h,-1.571,5.793);
 b(-1.562,.8,6.441,.472,.04,.36,cream);
 for(let i=0;i<4;i++)b(-1.164,.825+i*.046,6.748,.316,.043,.259,spines[i]);
 desk(h,-1.919,4.658,.749,1.307,.754);
 b(-1.912,.974,4.609,.541,.438,1.108,0x60888b,'glass');
 cabinet(h,1.672,5.934,.887,.614,1.696,tan);
 for(let i=0;i<3;i++){
  const z=2.373+i*.699;
  h.cyl(-1.814,.236,z,.147,.472,walnut,'wood',10);
  h.cyl(-1.814,.464,z,.189,.072,tan);
  h.solid(-1.812,z,.396,.396);
 }
 ironBed(h,1.466,-.484,false);
 cabinet(h,-1.832,.629,.963,.579,1.596,green);
 for(const s of sides){
  b(s*.369,1.171,7.648,.721,2.394,.151,plaster);
  b(s*.364,1.584,7.558,.586,1.146,.054,h.night?ink:ivory,'glow');
  b(s*1.096,1.966,7.537,.243,1.968,.13,0x163d4e,'velvet');
 }
 close(h,'front','朝南卧室',.025,4.814,'看海婴的房间','南窗、阳台门、书桌与木床之间留有空地。',
  [.764,1.396,1.69],[.159,1.25,6.564],66);
 close(h,'rear','后间',-.419,-.586,'看后间','客房位于后间，家具按当年里弄住宅推绘。',
  [-1.85,1.577,-1.742],[1.447,.968,-.183],56);
 landing(h,'middle','下二楼',-1.236,-3.608,'回到二楼',2,-1.221,-3.604,[-1.342,.475,-5.39],0);
}
export function home(h){
 const f=h.level||1,b=h.box,D=7.871;
 h.title='大陆新村九号 · '+['会客室与餐厅','书房与卧室','海婴房间与客房'][f-1];
 h.width=2.392;h.depth=7.731;
 b(0,-.091,0,4.941,.184,15.75,teak);
 b(0,3.317,0,4.964,.163,15.754,white);
 boards(h,2.474,D);
 for(const s of sides){
  b(2.438*s,1.613,0,.153,3.254,15.765,plaster);
  b(0,1.613,D*s,4.889,3.253,.145,plaster);
  for(const y of [.128,2.849]){
   b(2.341*s,y,0,.067,y<1?.26:.075,15.75,walnut,'wood');
   b(0,y,7.759*s,4.76,.071,.088,walnut);
  }
  casement(h,s*1.136,1.95,7.715,2.172,1.753,h.night);
  for(let i=-2;i<=2;i++)b(s*1.136+.538*i,1.95,7.644,.061,1.828,.079,doorWhite);
  for(let i=0;i<4;i++){
   const X=.546+(i%2)*1.093;
   h.rod([s*X,1.112,7.618],[s*(X+(i<2?-.411:.411)),1.494,7.617],.02,doorWhite);
  }
  for(const y of [1.06,2.314,2.811])b(s*1.136,y,7.621,2.212,.072,.076,ivory);
  for(const z of [4.034,6.762]){
   for(const k of sides)h.rod([s*2.304,2.841,z],[s*2.307,2.366,z+k*.263],.006,teak);
   b(s*2.282,2.066,z,.082,.716,.61,teak);
   b(s*2.23,2.066,z,.039,.631,.516,cream);
   b(s*2.201,2.066,z,.023,.447,.376,z>5?0x747053:0x736049);
   for(let m=0;m<5;m++)b(s*2.183,2.098-.034*m,z+.147-.069*m,.018,.166+.024*Math.cos(m),.074,m%2?0x424e43:0x656348);
  }
  casement(h,s*1.184,1.897,-7.712,1.714,1.736,h.night);
 }
 for(let j=0;j<4;j++){
  const z=5.498-j*3.639;
  bulb(h,0,2.443,z,.779,.579);
  if(j<2)h.lamp(0,2.368,z,0xffe0ac,4.44,5.81);
 }
 if(f===1){
  b(1.498,1.294,7.539,1.272,2.632,.157,walnut);
  b(1.493,1.794,7.444,1.026,1.334,.081,0x9aa59b);
  for(const x of [1.191,1.499,1.795])b(x,1.824,7.391,.046,1.366,.041,teak);
  parlour(h);
 }else if(f===2)writer(h);else nursery(h);
}
