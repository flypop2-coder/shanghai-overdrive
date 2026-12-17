import * as T from 'three';
import {illustration} from './hall.js';
import {pair,pi,plate,light,wood,brass,green,iron,wall,cream} from './rail-buildings.js';
import {lancet,rose,cross} from './zikawei.js';

// The surviving building and the period photographs establish the arcades
// and volumes. Furniture positions and the guided views are reconstructions.
const ivory=0xe5d6b9,sand=0xc2a984,russet=0x974e37,dark=0x462c21,ink=0x272333,oak=0x8a542e;
function station(h,id,short,x,z,label,note,camera,look){
 h.action(id,x,z,1.74,label,note);
 const a=h.actions.at(-1);
 Object.assign(a,{short,note,camera,look});
 return a;
}
function colonnade(h,x,z){
 const k=Math.sign(x);
 h.solid(x,z,1.46,1.46);
 for(const [r,y,d,c]of [[.88,.2,.4,sand],[.79,.55,.32,ivory],[.66,.87,.38,sand],[.52,5.2,8.4,ivory],
  [.64,9.34,.38,sand],[.83,9.71,.34,ivory],[.87,9.98,.18,russet],[.73,10.2,.24,sand]]){
  h.cyl(x,y,z,r,d,c,'marble',12);
 }
 for(let i=0;i<8;i++){
  const a=i*pi/4,u=x+.51*Math.sin(a),v=z+.51*Math.cos(a);
  h.cyl(u,5.09,v,.119,8.53,wall,'marble',8);
  h.ball(u,9.67,v,.223,.23,.222,sand);
 }
 // Clustered shafts continue above the lower aisle arcade.
 h.cyl(x,12.48,z,.39,5.17,sand,'marble',10);
 h.cyl(x-k*.34,12.48,z,.17,5.17,ivory,'marble',10);
 h.cyl(x,15.01,z,.68,.32,ivory,'marble',12);
}
function vaultedBay(h,z){
 for(const s of pair){
  const x=s*5.8;
  colonnade(h,x,z);
  // Two transverse arches, two diagonal ribs and a high clerestory.
  const p=(i,j=0)=>{
   const a=i*pi/27;
   return [x*(2*Math.cos(a)-1),14.97+6.47*Math.sin(a),z+j];
  };
  const spring=(i,k)=>[x,10+4.81*Math.sin(i*pi/27),z+4+k*4*(2*Math.cos(i*pi/27)-1)];
  for(let i=0;i<9;i++){
   const a=p(i),b=p(i+1);
   h.quad(a,b,p(i+1,8),p(i,8),i===0?sand:ivory);
   h.rod(a,b,.193,russet);h.rod(p(i,.34),p(i+1,.34),.095,sand);
   for(const j of pair){
    const c=spring(i,j),d=spring(i+1,j);
    h.quad(c,d,[x,17,d[2]],[x,17,c[2]],wall);
    h.rod(c,d,.28,sand);
    h.rod([x-s*.19,c[1]-.2,c[2]],[x-s*.19,d[1]-.2,d[2]],.089,russet);
    const diag=t=>[...p(t).slice(0,2),z+(j===1?0:8)+j*4*t/9];
    h.rod(diag(i),diag(i+1),.116,sand);
   }
  }
  if(z!==-20&&z!==-12){
   h.box(s*13.5,5.89,z+4,.54,11.87,8.01,wall);
   lancet(h,s*13.15,1.83,z+4,1.78,8.31,-s*pi/2,ivory,0x4a677e,'glow',true);
   h.box(s*13.13,.71,z+4,.23,1.47,8,0x887259,'marble');
   h.box(s*9.68,11.6,z+4,7.57,.46,8.03,ivory);
   h.rod([s*13.25,9.41,z],[s*9.62,11.29,z],.17,sand);
   h.rod([s*9.62,11.29,z],[x,9.98,z],.17,sand);
  }
  // Close the spandrels between the side-aisle ceiling and high lights.
  h.box(x,15.82,z+4,.25,4.55,8.01,ivory);
  if(z!==-20&&z!==-12){
   h.box(s*12.92,10.83,z+4,.67,.33,8.04,sand);
   h.box(s*12.78,5.37,z,.83,10.77,.79,sand,'marble');
   for(const k of pair)h.rod([s*12.78,8.43,z],[s*12.78,10.63,z+k*2.43],.098,russet);
  }
  for(const k of pair)lancet(h,x-.16*s,14.52,z+4+k*1.42,.939,3.53,-s*pi/2,sand,0xd4b579,'glow',true);
 }
 h.ball(0,20.42,z,.39,.31,.45,brass,'metal');
}
function pew(h,x,z){
 h.solid(x,z,3.78,.77);
 h.box(x,.51,z,3.72,.15,.58,oak,'wood');
 h.box(x,.88,z+.294,3.69,.33,.136,wood,'wood');
 h.box(x,1.08,z+.292,3.71,.077,.18,oak,'wood');
 for(const k of pair){
  h.box(x+k*1.82,.58,z,.146,1.19,.72,wood,'wood');
  h.ball(x+k*1.82,1.26,z+.15,.135,.21,.17,dark,'wood');
 }
}
function sanctuary(h){
 for(let i=0;i<4;i++)h.box(0,.108+i*.167,-32.82-i*.55,15.3-.53*i,.205,8.89-i*1.1,ivory,'marble');
 h.solid(0,-33.1,15.38,9.38);
 for(let i=-4;i<=4;i++){
  const x=i*1.24,y=6.11-.59*Math.abs(i);
  h.box(x,1.62,-34.73,1.24,1.78,1.04,sand,'marble');
  h.box(x,2.02+y/2,-34.93,1.15,y,.72,ivory,'marble');
  lancet(h,x,2.94,-34.46,.45,y-.99,0,brass,russet);
  h.cyl(x,2.36+y,-34.87,.69,2.01,sand,'marble',6,0);
  for(const k of pair)h.cyl(x+.55*k,2.83+y,-34.46,.098,2.91,brass,'metal',8,0);
 }
 h.box(0,1.44,-30.85,4.15,1.59,1.51,ivory,'marble');h.box(0,2.25,-30.85,4.63,.22,1.79,light,'marble');
 for(const s of pair){
  h.box(s*5.76,1.19,-30.65,3.63,.151,.38,sand,'marble');
  for(let j=0;j<10;j++)h.cyl(s*(4.1+j*.37),.68,-30.65,.102,1.01,ivory,'marble');
  for(let j=0;j<4;j++){
   const x=s*(2.26+j*.85),y=2.52-j*.238;
   h.cyl(x,y/2+.74,-32.59,.083,y,brass,'metal');
   for(const d of [.85,y+.74])h.cyl(x,d,-32.59,.214,.19,brass,'metal');
   h.cyl(x,y+1.15,-32.59,.095,.68,ivory);
   h.ball(x,y+1.53,-32.59,.073,.139,.073,0xffca68,'glow');
  }
 }
 cross(h,0,6.61,-33.86,2.06,0xe2bd65);
 for(const i of [-2,-1,0,1,2])lancet(h,i*4.5,6.9,-37.89,1.64,10.84-Math.abs(i)*1.86,0,sand,0x466895,'glow',true);
}
// Shared panes of coloured glass with grisaille borders and painted
// roundels. The patterns are new artwork, not a claim about lost glass.
function leadedLights(h){
 const panes=[];
 h.glazing=(position,w,d,yaw)=>panes.push({position,w,d,yaw});
 return ()=>{
  if(!panes.length||typeof document==='undefined')return;
  const glass=illustration(512,1024,c=>{
   const blue='#325880',lead='#241e2c',gold='#eebb65',pearl='#ffe8b2';
   c.fillStyle=lead;c.fillRect(0,0,512,1024);c.lineWidth=3;c.strokeStyle=lead;
   function oval(x,y,r,d,colour,a=0){
    c.beginPath();c.ellipse(x,y,r,d,a,0,2*pi);c.fillStyle=colour;c.fill();c.stroke();
   }
   for(let i=-1;i<15;i++)for(let j=-1;j<9;j++){
    const x=64*j+32*(i%2),y=i*79;
    c.beginPath();c.moveTo(x,y-79);c.lineTo(x+32,y);c.lineTo(x,y+79);c.lineTo(x-32,y);c.closePath();
    c.fillStyle=['#346d9b',blue,'#355a77','#4c82a1','#4b678e'][Math.abs(i*2+j)%5];c.fill();c.stroke();
   }
   for(let i=0;i<2;i++){
    const x=128+256*i;
    for(let j=0;j<3;j++){
     const y=169+341*j;
     oval(x,y,116,147,gold);oval(x,y,107,137,'#792935');oval(x,y,86,111,'#34577b');
     for(let n=0;n<8;n++){
      const a=pi*n/4,p=x+51*Math.cos(a),q=y+63*Math.sin(a);
      oval(p,q,32,12,n%2?gold:pearl,a);
      oval(x+97*Math.cos(a),y+125*Math.sin(a),6,7,pearl);
     }
     oval(x,y,24,27,'#b66040');oval(x,y,12,14,gold);
    }
   }
   for(const x of [1,256,511]){
    c.fillStyle=gold;c.fillRect(x-9,0,18,1024);
    for(let i=0;i<30;i++)oval(x,i*35,7,11,'#b24d32');
   }
  });
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:glass,toneMapped:false}),panes.length);
  const tmp=new T.Object3D();
  for(const [i,{position,w,d,yaw}] of panes.entries()){
   tmp.position.fromArray(position);tmp.rotation.y=yaw;tmp.scale.set(w,d,1);tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);
  }
  h.root.add(mesh);
 };
}
export function ignatius(h){
 const glaze=leadedLights(h);
 h.width=21.44;h.depth=37.87;h.entry=32.12;
 h.access=(x,z,r)=>Math.abs(x)<13.04-r||Math.abs(z+12)<7.73-r;
 h.hint=()=>'沿中廊前行，或点左上角的地点前往参观';
 h.box(0,-.132,0,27.1,.26,76.74,0xb09b81,'marble');
 h.box(0,-.14,-12,43.71,.265,16.13,sand,'marble');
 for(let i=-19;i<19;i++)for(let j=-6;j<=6;j++)if((i+j)%2===0)h.box(j*2,.003,2*i+1,1.994,.013,1.994,0xd1c2a6,'marble');
 h.box(0,.019,3.89,2.97,.018,67.91,0x772c23,'velvet');
 for(const s of pair){
  for(const edge of [1.31,1.403])h.box(s*edge,.031,3.89,.039,.012,67.91,brass);
  for(const x of [5.8,11.08])h.box(s*x,.015,0,.26,.012,75.9,0x52473a,'marble');
  h.box(s*21.72,9,-12,.49,18.18,16.31,wall);
  h.box(s*13.97,17.92,-12,15.68,.45,16.19,ivory);
  h.box(s*21.25,.64,-12,.7,1.37,16.1,sand,'marble');
  for(const j of [-1.5,-.5,.5,1.5]){
   const z=-12+j*4.32;
   h.cyl(s*21.32,8.3,z,.27,16.65,sand,'marble');
   for(const y of [1.32,14.21,15.91])h.cyl(s*21.32,y,z,.45,.26,ivory,'marble');
   h.rod([s*21.28,14.4,z],[s*17.6,17.78,z],.14,russet);
  }
  for(const k of pair)h.box(s*17.62,9,-12+k*8.1,8.61,18.16,.46,ivory);
  for(let i=-1;i<=1;i++)lancet(h,s*21.41,2.1,-12+4.32*i,1.6,12.54,-s*pi/2,ivory,0x477094,'glow',true);
  for(let j=0;j<19;j++){
   const z=27.76-j*1.56;pew(h,s*3.61,z);pew(h,s*9.43,z);
  }
  for(let j=0;j<4;j++)pew(h,s*3.56,-22.19-j*1.56);
 }
 for(let i=-36;i<36;i+=8)vaultedBay(h,i);
 for(const k of pair){
  colonnade(h,k*5.8,36);h.box(k*13.45,8,37,.5,16,2.43,wall);
  h.box(k*13.45,8,-37,.5,16,2.43,wall);
  h.box(0,11,38.22*k,27,22,.44,wall);
  h.box(0,20.82,37.17*k,26.8,.532,2.4,ivory);
 }
 for(const k of [-1,0,1])lancet(h,k*6.3,.13,37.93,2.25,7.36,pi,sand,dark);
 h.box(0,8.62,36.2,26.5,.36,3.78,sand,'marble');
 h.box(0,9.76,34.42,26.5,.126,.17,dark,'wood');
 for(let i=-40;i<=40;i++)h.cyl(i*.32,9.26,34.42,.048,1.06,dark,'wood',6);
 rose(h,0,14.81,37.85,4.47,sand,true);
 sanctuary(h);glaze();
 for(const z of [-29,-7,16,32])h.lamp(0,6.12,z,0xffd89c,z===-29?105:68,18);
 h.actor(5,7.27,12.51,pi);h.actor(1,-9.18,-8.31,pi*.66);
 station(h,'rose','玫瑰窗',0,28.77,'回望玫瑰窗','入口上方的圆窗与唱经楼',[[0,6.81,19.7],[0,13.82,37.94],46],[0,14.7,37.7]);
 station(h,'vault','肋拱',0,6.73,'仰望穹顶','束柱上的拱肋在中廊上方交汇',[[.31,2.43,9],[0,18,-3],77],[0,14,-8]);
 station(h,'transept','横厅',8.54,-12,'细看彩窗','两翼横厅与中廊相交，构成十字形平面',[[6.47,3.12,-10.7],[21.36,8.46,-12],59],[21,6.8,-12]);
 station(h,'altar','祭台',0,-26.18,'眺望祭台','经中廊至祭台前。陈设按历史资料推绘',[[.43,2.18,-19.03],[0,6.37,-33.6],58],[0,4.96,-33.55]);
}

// The lower floor and the Western collection are unfolded about the
// stair so a visitor can climb continuously, without loading another room.
// 1936, 聖教雜誌 25(6), 徐家匯天主堂藏書樓參觀記, scans 48–49.
const upper=4.32,volumeColours=[0x96402c,0x503224,0x354538,0x524038,0x703526,0xcba56f,0x2c394c,0x593430];
function libraryGuide(h){
 const steps=['introduce','cardfile','blind','gazetteer'];
 const orders=['请先到门房递交介绍函','先查书名、著者或分类卡','请往史部书橱，卷起竹帘','到长案翻阅地方志','可循木梯上楼参观西文部'];
 h.hint=b=>orders[b.introduced||0];
 h.admit=(x,z,b)=>z>12.61||b.introduced>0;
 h.route=(key,b,message)=>{
  const progress=b.introduced||0;
  if(!progress||steps.indexOf(key)>progress){
   if(key!==steps[progress])message(orders[progress]);
   return steps[progress];
  }
  return key;
 };
 const actions=[
  ['introduce','门房',-2.51,14.59,'递交介绍函','获准入内参观。平日书楼不对外开放',null,[-3.04,1.23,12.65]],
  ['cardfile','目录卡',3.08,9.46,'检索《上海县志》','打开书名、著者与分类目录，查到史部地方志',[[3.27,1.64,9.03],[3.27,1.33,8.014],41],[3.27,1.28,7.94]],
  ['blind','竹帘',-3.14,5.12,'卷起书橱竹帘','史部 · 地方志。书橱前垂有防尘的竹帘',[[-3.11,1.47,6.06],[-3.11,1.62,2.55],52],[-3.11,1.34,2.62]],
  ['gazetteer','阅志',3.71,1.94,'翻阅县志','长案上摆着线装县志。翻开的目录为游戏重排',[[3.76,1.69,1.16],[3.76,.933,.49],37],[3.76,.92,.48]],
  ['gallery','西文部',0,-10.96,'环顾西文书库','楼上收藏西文书刊，沿木廊可见两层书墙',[[.22,upper+2.2,-9.07],[0,upper+3.1,-16.11],64],[0,upper+3,-17.62]]
 ];
 for(const [idx,row] of actions.entries()){
  const a=station(h,...row);
  a.use=({book,receipt,walkTo,message,inspect})=>{
   const next=h.route(a.id,book,message);
   if(next!==a.id)return walkTo(next);
   if(idx===(book.introduced||0))book.introduced=idx+1;
   if(!idx)return receipt('徐家匯天主堂藏書樓','承蒙引見','可入中文書部參觀　·　請勿攜書出樓');
   inspect();
  };
  if(!idx)a.caption=b=>b.introduced?'出示介绍函':row[4];
  if(idx===2)a.caption=b=>b.introduced>=3?'细看藏书':row[4];
 }
}
function boards(h,x,z,w,d,y,across=false){
 const n=Math.ceil((across?d:w)/.26);
 for(let i=0;i<n;i++){
  const u=(i+.5)/n-.5;
  h.box(x+(across?0:u*w),y-.059,z+(across?u*d:0),across?w:w/n-.004,.117,across?d/n-.004:d,
   [0x9d6e47,0x96623d,0xa4714c,0x976741][i%4],'wood');
 }
}
function desk(h,x,z,w,y=0){
 h.box(x,y+.845,z,w,.118,1.39,oak,'wood');
 h.solid(x,z,w,1.4);
 for(const s of pair)for(const k of pair){
  h.box(x+s*(w/2-.18),y+.413,z+k*.49,.117,.816,.143,dark,'wood');
  h.cyl(x+s*(w/2-.18),y+.192,z+k*.49,.095,.1,oak,'wood');
 }
}
function deskLight(h,x,z,y){
 h.cyl(x,y+.042,z,.139,.078,brass,'metal');h.cyl(x,y+.253,z,.021,.443,brass,'metal');
 h.rod([x,y+.448,z],[x,y+.448,z+.154],.023,brass,'metal');
 h.rod([x-.211,y+.435,z+.15],[x+.211,y+.435,z+.15],.109,green,'paint',14);
 h.box(x,y+.363,z+.162,.388,.067,.174,cream,'glow');
}
function bookcase(h,x,z,y,angle,western,id,curtain){
 const c=Math.cos(angle),s=Math.sin(angle);
 const X=(u,v)=>x+c*u+s*v,Z=(u,v)=>z-s*u+c*v;
 const part=(u,b,v,w,d,k,col,kind='wood')=>h.box(X(u,v),y+b,Z(u,v),w,d,k,col,kind,angle);
 const rows=western?7:6,spacing=western?.386:.431,top=spacing*rows+.24;
 part(0,top/2,-.19,3.22,top,.16,dark);
 for(const j of [-1.59,0,1.59])part(j,top/2,0,.094,top,.62,oak);
 for(let i=0;i<=rows;i++){
  const base=.17+i*spacing;
  part(0,base,0,i===rows?3.41:3.27,i===rows?.166:.058,.597,oak);
  if(i===rows)break;
  for(let k=0;k<(western?23:6);k++){
   const j=(k+i*11+id*7)%8;
   if(western){
    const u=(k-11)*.128;
    if(!u)continue;
    const d=.247+.012*j;
    part(u,base+.031+d/2,.064,.122,d,.28+(j%3)*.035,volumeColours[j]);
    if(k%2===0)part(u,base+d-.029,.241,.101,.018,.021,brass);
   }else{
    const u=(k<3?k-2.62:k-2.38)*.483;
    part(u,base+.204,.079,.404,.318,.38,j%3===1?0x2e3b4c:0x6a5442,'velvet');
    part(u,base+.202,.27,.362,.278,.018,0xe2c690,'paint');
    for(const t of [-1,1])part(u+.102*t,base+.202,.285,.026,.307,.021,0x634936);
   }
  }
 }
 part(0,top+.066,0,3.39,.126,.714,dark);
 if(western)return;
 if(!curtain){
  part(0,top-.128,.381,3.19,.18,.18,0xad773d);return;
 }
 if(curtain==='roll'){
  // Pivot at the head of the case. The tightly wound roll follows the fringe.
  const blind=new T.Group(),slats=new T.InstancedMesh(new T.BoxGeometry(3.19,.039,.042),new T.MeshLambertMaterial({color:0xbf9256}),62);
  for(let i=0;i<62;i++)slats.setMatrixAt(i,new T.Matrix4().makeTranslation(0,-.046-i*.041,0));
  const roll=new T.Mesh(new T.CylinderGeometry(.084,.084,3.23,12),new T.MeshLambertMaterial({color:0x996632}));
  roll.rotation.z=pi/2;blind.add(slats);blind.position.set(x,y+top-.12,z+.384);roll.position.set(x,y+.142,z+.38);
  h.root.add(blind,roll);
  h.animate((t,dt,{book})=>{
   const target=book.introduced>=3?.019:1;
   blind.scale.y+=(target-blind.scale.y)*-Math.expm1(-4.21*dt);
   roll.position.y=blind.position.y-2.58*blind.scale.y;
  });
 }else{
  part(0,top*.48,.368,3.15,2.5,.048,0xb68748);
  for(let i=0;i<35;i++)part(0,.131+i*.073,.395,3.15,.012,.014,0x8d6139);
  for(const u of [-1.29,-.39,.39,1.29])part(u,1.39,.408,.021,2.53,.019,dark);
 }
}
function readingRoom(h){
 boards(h,0,8.53,16.43,19.16,0,true);
 h.box(0,4.44,8.56,16.68,.36,19.17,ivory);
 h.box(0,2.29,18.23,16.7,4.71,.36,wall);
 h.box(0,1.66,17.99,2.26,3.27,.26,dark,'wood');
 for(const s of pair){
  h.box(s*8.32,2.29,8.53,.31,4.71,19.17,wall);
  h.box(s*4.95,2.31,-.98,6.77,4.84,.29,wall);
  h.box(s*4.84,3.71,12.37,6.8,1.37,.31,ivory);
  h.box(s*1.62,1.83,12.39,.21,3.77,.29,dark,'wood');
  h.solid(s*4.92,12.36,6.85,.34);
  for(let i=0;i<5;i++){
   const z=1.34+i*3.44;
   lancet(h,s*8.11,.83,z,.96,3.12,-s*pi/2,oak,h.night?0x415164:0xe2d9b7,'glow');
   h.box(0,4.116,z,16.4,.22,.222,dark,'wood');
   h.cyl(0,3.72,z,.026,.832,iron);
   h.cyl(0,3.25,z,.38,.24,green,'metal',16,.17);h.ball(0,3.13,z,.226,.12,.226,cream,'glow');
  }
 }
 desk(h,-4.21,12.85,5.17);deskLight(h,-2.2,12.62,.91);
 for(let i=0;i<3;i++)h.box(-3.09,.926+i*.046,13.07,.57,.034,.37,ivory);
 plate(h,0,3.53,12.65,2.63,.672,'中文書部',0,cream,green);
 h.actor(4,-3.28,11.98,0,'clerk');h.actor(7,3.18,14.92,pi);
 for(const z of [2.44,7.86]){
  for(const x of [-6.44,-3.09])bookcase(h,x,z,0,0,false,z|0,x>-5&&z<4?'roll':x<-5);
  h.solid(-4.74,z,6.65,.84);
 }
 for(const x of [-6.44,-3.09])bookcase(h,x,-.74,0,0,false,x|0,false);
 for(const x of [4.71,7.14]){
  bookcase(h,x,4.76,0,pi/2,false,x|0,true);
  h.solid(x,4.76,.79,3.31);
 }
 h.box(4.87,1.27,7.36,5.83,2.54,.96,dark,'wood');h.solid(4.87,7.36,5.84,1.1);
 for(let i=0;i<9;i++)for(let j=0;j<7;j++){
  const x=2.33+i*.637,y=.29+j*.316;
  h.box(x,y,7.881,.599,.278,.082,oak,'wood');
  h.box(x,y,7.931,.296,.112,.034,brass,'metal');
  h.box(x,y,7.952,.239,.073,.018,ivory);
  h.ball(x,y-.09,7.974,.039,.035,.044,brass,'metal');
 }
 for(const [i,t]of ['書名','著者','分類'].entries())plate(h,2.99+1.91*i,2.77,7.986,1.58,.43,t,0,cream,green);
 desk(h,4.51,.39,4.69);deskLight(h,4.69,.27,.91);
 for(let i=0;i<4;i++){
  h.box(5.72,.972+.123*i,.58,.64,.119,.45,0x304560,'velvet');
  h.box(5.72,.972+.123*i,.592,.611,.089,.469,ivory);
 }
 h.actor(6,2.52,4.22,pi*.61);
}

function gallery(h){
 boards(h,0,-13.34,16.43,9.54,upper);
 const z1=-1,z2=-8.58,L=z1-z2;
 h.elevation=(_,z)=>Math.min(upper,Math.max(0,(z1-z)*upper/L));
 h.access=(x,z,r)=>z>z1+r||z<z2-r||Math.abs(x)<1.364-r;
 for(let i=0;i<27;i++)h.box(0,(i+.5)*upper/27,z1-(i+.5)*L/27,2.904,upper/27+.009,L/27+.005,oak,'wood');
 h.box(0,upper+3.6,-18.22,16.7,7.4,.34,ivory);
 for(const s of pair)h.box(s*4.93,upper+3.63,z2,6.85,7.35,.38,wall);
 h.box(0,upper+4.95,z2,3.1,4.52,.38,wall);
 // Above the head of the stair only.
 h.box(0,upper+7.11,-13.35,16.71,.319,9.91,ivory);
 h.box(0,upper+2.63,-4.71,3.12,.18,7.43,ivory);
 for(const s of pair){
  const x=1.35*s;
  h.box(x*1.135,3.26,-4.76,.262,7.21,L+.1,wall);
  for(let i=0;i<14;i++)h.box(x,i*upper/13+.49,z1-i*L/13,.083,1.01,.087,dark,'wood');
  h.rod([x,1.034,z1],[x,upper+1.034,z2],.086,oak,'wood',10);
  h.box(s*8.32,upper+3.55,-13.35,.31,7.3,9.74,wall);
  h.box(s*6.9,upper+3.17,-13.35,2.59,.26,9.45,dark,'wood');
  for(let k=0;k<3;k++){
   const z=-10.16-k*3.176;
   for(const y of [upper,upper+3.23])bookcase(h,s*7.67,z,y,-pi/2*s,true,k);
   h.solid(s*7.67,z,.78,3.28);
   h.box(s*5.81,upper+3.18,z,.192,6.71,.198,dark,'wood');h.solid(s*5.81,z,.229,.231);
   h.box(0,upper+6.76,z,16.53,.263,.28,dark,'wood');
   h.rod([s*5.81,upper+5.62,z],[s*4.56,upper+6.76,z],.131,oak,'wood');
  }
  h.box(s*5.72,upper+4.27,-13.35,.14,.137,9.5,oak,'wood');
  for(let i=0;i<36;i++)h.cyl(s*5.72,upper+3.77,-8.91-i*.253,.046,1.02,oak,'wood',6);
  for(const y of [upper,upper+3.21])bookcase(h,s*4.54,-17.75,y,0,true,3+s);
  h.solid(s*4.54,-17.72,3.35,.85);
  desk(h,3.61*s,-13.99,3.12,upper);deskLight(h,3.08*s,-14.39,upper+.91);
  for(let i=0;i<4;i++){
   const z=-13.88+.072*i;
   h.box(4.18*s,upper+.954+.093*i,z,.51,.086,.43,volumeColours[i+1],'wood');
   h.box(4.18*s,upper+.954+.093*i,z+.016,.49,.059,.439,ivory);
  }
 }
 for(let i=0;i<3;i++){
  const z=-10.16-i*3.174;
  h.cyl(0,upper+5.93,z,.024,1.66,brass,'metal');
  h.ball(0,upper+5.06,z,.322,.39,.321,cream,'glow');
 }
 for(const k of pair)h.rod([4.66+.03*k,upper,-15.78+k*.31],[5.82,upper+3.7,-15.78+k*.31],.056,wood,'wood');
 for(let j=1;j<12;j++)h.box(4.66+j*.096,upper+j*.304,-15.78,.124,.067,.62,wood,'wood');
 h.solid(5.18,-15.78,1.34,.82);
 lancet(h,0,upper+.59,-17.99,1.83,5.83,0,oak,h.night?0x363d54:0xd9d3ae,'glow',true);
 h.actor(7,-2.85,-14.97,0,'clerk',upper);
}
// Specimen finding aids, not reproductions of original accession records.
function documents(h){
 function sheet(x,y,z,w,d,flat,draw){
  const map=illustration(960,620,c=>{
   c.fillStyle='#ecd8ad';c.fillRect(0,0,960,620);c.lineWidth=4;
   c.strokeStyle='#693a28';c.strokeRect(22,22,916,576);
   c.textAlign='center';c.textBaseline='middle';
   draw(c,(text,a,b,size=46,color='#382620')=>{
    c.fillStyle=color;c.font='bold '+size+'px "Songti SC", STSong, serif';c.fillText(text,a,b);
   });
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,toneMapped:false}));
  mesh.position.set(x,y,z);if(flat)mesh.rotation.x=-pi/2;
  h.root.add(mesh);
 }
 sheet(3.27,1.33,8.042,.736,.475,false,(c,line)=>{
  line('樓 書 藏 堂 主 天 匯 家 徐',480,93,55);
  for(const [i,fields]of [['書　名','上海縣志'],['著　者','應寶時 修　俞樾等 纂'],['分　類','史部　地理類　方志']].entries()){
   const y=166+i*131;c.strokeRect(61,y,831,128);c.strokeRect(61,y,223,128);
   line(fields[0],168,y+65,43,'#84382b');line(fields[1],581,y+65,49);
  }
 });
 h.box(3.76,.921,.49,.949,.03,.634,0x253d59,'velvet');
 sheet(3.76,.942,.49,.9,.598,true,(c,line)=>{
  c.fillStyle='#a67745';c.fillRect(474,17,7,582);c.strokeRect(505,45,403,530);c.strokeRect(50,45,398,530);
  for(const [j,name] of ['上海縣志','同治十年刊本','目錄','沿革','疆域','山川','橋梁','學校','人物'].entries()){
   const x=j<3?828-j*117:413-(j-3)*62;
   if(j>2)c.strokeRect(x-31,45,62,529);
   [...name].forEach((v,i)=>line(v,x,104+i*(j?53:76),j?41:63));
  }
  c.strokeStyle='#873324';c.strokeRect(552,411,92,91);line('藏書',598,458,34,'#873324');
 });
}
export function bibliotheca(h){
 h.width=8.02;h.depth=17.89;h.entry=16.51;
 libraryGuide(h);readingRoom(h);gallery(h);
 if(typeof document!=='undefined')documents(h);
 for(const z of [13.44,4.73])h.lamp(0,3.02,z,0xffd391,33,10);
 h.lamp(0,upper+4.23,-13.6,0xffdeae,57,12);
}
