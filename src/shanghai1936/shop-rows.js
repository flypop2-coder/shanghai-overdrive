import * as T from 'three';
import {kit,finish,sides,arch,glass,door,balusters} from './nanking-street.js';
import {row,unproject} from './arcade-survey.js';
import {world} from './nanking-plan.js';
import {shops} from './shop-plan.js';

const band=0xcca77d,limestone=0xe0ccab,lintel=0xefe0be,oak=0x704633,black=0x282929,green=0x224d42,
 red=0x802922,brick=0x9b533e,slate=0x586058,brass=0xb5975b;
const stone=[0xc69775,0xceb58e,0xe1ceac,0xb07a5a,0xcbad8f],both=[-1,1];

// One texture and one draw call for all the shop names, even on phones.
// The individual fascia boards follow the oblique buildings, not the camera.
// Frequent vertical cloth standards in 1930s street photographs, e.g.
// Bristol Historical Photographs of China JC02-02. The text is inferred.
export const hangs=(q,i)=>(i%3===0&&q.w>6.25&&q.key!=='louz')||q.key==='taichang';
export function signPainter(h,night,catalog=shops){
 if(typeof document==='undefined')return {paint(){},finish(){}};
 const canvas=document.createElement('canvas');
 const cols=4,rows=Math.ceil(catalog.length/cols),W=432,H=76;
 const banners=catalog.filter((q,i)=>hangs(q,i));
 const bx=86,bh=354,bandY=H*rows;
 canvas.width=Math.max(W*cols,bx*banners.length);canvas.height=bandY+bh;
 const height=canvas.height;
 const c=canvas.getContext('2d'),points=[],uv=[];
 c.textAlign='center';c.textBaseline='middle';c.font='bold 52px "Songti SC",STSong,"Noto Serif CJK SC",serif';
 return {
  paint(i,w,width,q){
   const u=i%cols,v=Math.floor(i/cols),x=u*W,y=v*H;
   const bg=['#61231a','#18322d','#29292a','#1e333b','#f1deae'][q.style%5];
   const fg=q.style%5===4?'#4a2d1c':night?'#ffe5ab':'#edd5a5';
   c.fillStyle=bg;c.fillRect(x,y,W,H);
   c.lineWidth=2;c.strokeStyle=fg;c.strokeRect(x+8,y+6,W-16,H-12);
   const glyphs=[...(q.title||q.name)].reverse(),dx=Math.min(88,357/glyphs.length);
   for(let k=0;k<glyphs.length;k++){
    const X=x+W/2+dx*(k-(glyphs.length-1)*.5);
    c.fillStyle='#190f08';c.fillText(glyphs[k],X+2,y+43,dx-4);
    c.fillStyle=fg;c.fillText(glyphs[k],X,y+40,dx-4);
   }
   for(const [a,b]of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
    points.push(...w.point((a-.5)*width,4.045+(b-.5)*1.106,.414));
    uv.push(W*(u+.004+a*.992)/canvas.width,1-(y+H*(.013+(1-b)*.974))/height);
   }
   const j=banners.indexOf(q);if(j<0)return;
   const left=bx*j,colour=j%4===3?'#7c261f':j%4===2?'#184034':'#ecdcb6';
   c.fillStyle=colour;c.fillRect(left,bandY,bx,bh);
   c.strokeStyle=c.fillStyle=j%4>=2?'#ffeac4':'#441c18';c.lineWidth=3;
   c.strokeRect(left+6,bandY+5,bx-12,bh-10);
   const txt=[...(q.title||q.name).slice(0,4)];
   for(let k=0;k<txt.length;k++)c.fillText(txt[k],left+bx/2,bandY+bh*.511+(k-txt.length/2+.5)*69,bx-17);
   // Each approach reads from the top down. Give the sheet a shallow fold.
   for(const dir of both)for(let k=0;k<4;k++){
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
     const t=(k+b)/4;
     points.push(...w.point(.117*Math.sin(7*t+i),4.98+t*4.818,1.376+(a-.5)*dir*1.327+.094*(1-t)));
     uv.push((left+1+a*(bx-2))/canvas.width,1-(bandY+1+(1-t)*(bh-2))/height);
    }
   }
  },
  finish(){
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   const m=new T.Mesh(geo,new T.MeshBasicMaterial({map,toneMapped:false}));
   m.name='南京路 · 横匾';h.root.add(m);
  }
 };
}
function windowGoods(w,x,width,i,key,night){
 const deep=key==='taichang',cakes=key==='shendc';
 glass(w,x,1.894,.135,width-.29,2.783,night,2);
 const n=deep?1:Math.floor(width/.593);
 w.box(x,.566,.239,width-.168,.57,.17,oak);
 for(const k of both)w.box(x+k*(width/2-.166),1.826,.258,.084,3.01,.145,black);
 for(let j=0;j<n;j++){
  const u=x+((j+.5)/n-.5)*(width-.39);
  if(deep){
   w.box(u,1.458,.352,1.117,.122,.478,oak);
   for(const k of both)w.box(u+.411*k,1.147,.343,.083,.567,.39,oak);
   w.box(u,1.828,.26,.957,.587,.104,i%2?red:green);
   w.box(u,2.169,.285,1.119,.108,.164,oak);
  }else if(cakes){
   for(let k=0;k<2+j%3;k++){
    w.box(u,.954+k*.166,.35,.411,.12,.344,band);
    w.box(u,1.017+k*.166,.35,.422,.048,.345,brass);
   }
  }else{
   const y=.22+((j+1)*(i+1)%6)*.119;
   w.box(u,.844+y/2,.263,.378,y,.231,[green,red,slate,band][(j+i)%4]);
   w.pane(u,.934+y*.35,.388,.219,.118,lintel);
  }
 }
 w.box(x,.856,.293,width-.064,.064,.368,brass);
 w.box(x,2.59,.272,width-.181,.09,.078,oak);
}
function frontage(w,i,q,signs,night){
 const W=w.length,deep=q.key==='taichang',d=deep?6:W>9?4:2;
 const step=(W-2.09)/d;
 door(w,0,3.354,.164,1.965);
 for(let j=0;j<d;j++){
  const x=1.056+step*(Math.floor(j/2)+.5);
  windowGoods(w,j%2?x:-x,step,i+j,q.key,night);
 }
 w.box(0,4.026,.19,W-.14,1.283,.347,[red,green,black,slate,oak][q.style]);
 for(const y of [3.459,4.621])w.box(0,y,.343,W-.03,.119,.208,brass);
 if(hangs(q,i)){
  w.line([0,9.845,.109],[0,9.845,2.198],.043,black);
  w.line([0,10.717,.093],[0,9.858,2.084],.022,black);
  for(const z of [.726,1.996])w.line([0,9.846,z],[.117*Math.sin(7+i),9.751,z],.023,oak);
 }
 signs.paint(i,w,Math.min(W-.389,q.name.length*.99+3.125),q);
 for(const k of both)w.box(k*(W/2-.153),1.73,.159,.27,3.467,.274,oak);
 if(i%3===1||q.key==='shendc'){
  const n=Math.round(W/.642);
  for(let j=0;j<n;j++){
   const x=W*(j/n-.5),y=x+W/n,colour=j%2?lintel:i%2?green:red;
   w.box((x+y)/2,2.81,1.601,y-x,.251,.078,colour);
   w.line([x,3.338,.11],[x,2.919,1.607],.032,black);
   w.canvas([x,3.352,.11],[y,3.352,.11],[y,2.936,1.61],[x,2.936,1.61],colour);
  }
 }else if(i%4===2){
  for(const s of both){
   const x=s*(W/2-.663);
   w.line([x,4.831,.134],[x,4.831,1.09],.038,black);
   w.line([x,4.831,.964],[x,4.477,.964],.024,brass);
   w.line([x,4.46,.964],[x,3.808,.964],.302,red);
   for(const y of [4.496,3.803])w.line([x,y-.036,.964],[x,y+.066,.964],.178,brass);
   w.line([x,3.721,.964],[x,3.59,.964],.038,brass);
  }
 }
}

function building(h,q,i,signs,night){
 const origin=unproject(row,q.x,q.z),rot=q.angle-row.angle;
 const [u,v]=origin,H=q.h,W=q.w,D=q.d;
 const precinct=q.key==='louz'||q.key==='annex',showroom=q.key==='taichang';
 const ring=q.polygon.map(([s,t])=>{
  const p=world(q,s,t);
  return unproject(row,p.x,p.z);
 });
 const face=precinct?brick:showroom?limestone:stone[q.style];
 h.box(u,H*.5-.218,v,W,H-.436,D,face,'paint',rot);
 h.box(u,H-.432,v,W-.08,.137,D-.08,slate,'paint',rot);
 const local=(s,t)=>[u+Math.cos(rot)*s+Math.sin(rot)*t,v-Math.sin(rot)*s+Math.cos(rot)*t];
 const side=(x,y,z,w,t,d,col)=>{
  const [a,b]=local(x,z);
  h.box(a,y,b,w,t,d,col,'paint',rot);
 };
 // Water tanks, roof doors and kitchen flues seen from the overhead galleries.
 if(i%5!==0){
  side(-W*.165,H+.517,-D*.195,W*.37,1.886,2.77,face);
  side(-W*.165,H+1.474,-D*.195,W*.397,.135,3.01,slate);
  side(-W*.165,H+.433,1.398-D*.195,1.08,1.642,.13,oak);
 }else{
  const [x,z]=local(-W*.187,-D*.186);
  side(-W*.187,H-.187,-D*.186,2.48,.39,2.41,slate);
  h.cyl(x,H+.872,z,.991,1.793,oak,'paint',12);
  for(const y of [.241,1.418,1.754])h.cyl(x,H+y,z,1.036,.103,black,'paint',12);
 }
 for(const s of both){
  side(W*.357,H+.257,D*.274*s,.542,1.321,.516,brick);
  side(W*.357,H+.913,D*.274*s,.636,.118,.615,slate);
 }
 sides(h,ring,(w,f)=>{
  const front=f===2,L=w.length,showSide=f===1&&showroom;
  const ribbon=(y,t,d,tint)=>w.box(0,y,d*.312,L,t,d,tint);
  ribbon(H-.213,.46,.226,face);
  ribbon(H-.061,.126,.277,lintel);
  ribbon(.372,.743,.123,slate);
  const bays=showroom&&front?4:Math.max(2,Math.round(L/(front?3.25:4.217)));
  const dx=L/bays;
  if(front&&!precinct){
   w.canvas=(a,b,c,d,t)=>h.quad(w.point(...a),w.point(...b),w.point(...c),w.point(...d),t);
   frontage(w,i,q,signs,night);
  }
  if(front||showSide||precinct){
   ribbon(4.767,.183,.649,limestone);ribbon(H-.681,.287,.392,band);
   ribbon(H-.525,.108,.615,limestone);
  }
  for(let k=front&&!precinct?1:0;k<q.floors;k++){
   const y=k===0?0:4.79+(k-1)*q.storey,top=k===0?4.566:q.storey;
   const gallery=q.key==='louz'&&front;
   if(gallery||showroom)ribbon(y+.15,.183,.376,limestone);
   for(let j=0;j<bays;j++){
    const x=(j+.5)*dx-L/2;
    const lit=night&&((i*7+k*13+f+j)%11<(showroom?6:3));
    const width=dx*(gallery?.624:front||showSide?.67:.52);
    glass(w,x,y+top*.515,.105,width,top*.527,lit,front?3:2);
    if(!front&&!precinct&&!showSide)continue;
    if(gallery||q.style===1&&front&&k===q.floors-1){
     arch(w,x,y+top*.677,Math.min(width*.614,1.414),.337,true);
     for(const s of both)w.box(x+s*dx*.45,y+top*.415,.216,.189,top*.735,.318,limestone);
    }else if(showroom||q.style===3){
     w.box(x+dx*.456,y+top*.5,.127,.207,top,.202,limestone);
     w.box(x,y+top*.826,.167,width+.38,.182,.247,limestone);
    }else if(q.style===0){
     for(const s of both)w.box(x+s*.42*dx,y+top*.5,.178,.31,top*.548,.107,green);
    }
   }
   if(front&&(q.style===2&&k===1||q.key==='shendc'&&k===2||gallery))balusters(w,y+.26,.868,L-.29);
  }
  if(front&&q.key==='shendc'){
   w.label(0,8.311,.16,5.873,.816,'樓 升 日',lintel,green);
  }
 });
 // Rounded glazed stair and the three projecting bays of the red-brick
 // building at the back of the Louza compound (Shanghai municipal archive).
 if(q.key==='louz'){
  side(0,H/2,D/2+.858,6.41,H,1.889,brick);
  side(W/2-2.25,H/2,D/2+.68,4.51,H,1.52,brick);
  for(const x of [0,W/2-2.25]){
   for(let k=0;k<3;k++)for(const t of [-1,0,1])
    side(x+t*1.24,k*4.268+2.327,D/2+(x?1.452:1.816),.883,2.79,.093,green);
  }
  const [x,z]=local(3.34-W/2,D/2-.42);
  h.cyl(x,H/2,z,3.075,H,brick,'paint',20);
  for(let j=0;j<=8;j++){
   const a=rot+(j-4)*Math.PI/10;
   for(let k=0;k<3;k++){
    h.box(x+3.073*Math.sin(a),2.371+k*4.27,z+3.073*Math.cos(a),.82,3.406,.058,green,'paint',a);
   }
  }
  for(let k=0;k<4;k++)h.cyl(x,.23+k*4.255,z,3.18,.198,limestone,'paint',20);
  // Gateway from Kweichow Road across the service court.
  for(const dz of [-50.12,-47.94]){
   h.box(196.46,1.683,dz,.676,3.363,.691,brick);
   h.box(196.46,3.399,dz,.799,.181,.831,limestone);
  }
  h.box(196.46,3.731,-49.03,.822,.594,3.172,limestone);
  h.sign(196.894,3.724,-49.03,2.585,.489,'房捕巡閘老',black,limestone,Math.PI/2);
 }
}
export function tradeFronts(scene,night){
 let group;
 const middle=world(row,312,0);
 return (x,z)=>{
  const d=(x-middle.x)**2+(z-middle.z)**2;
  if(!group&&d<960**2){
   const h=kit(),signs=signPainter(h,night);
   const pastry=kit();
   shops.forEach((q,i)=>building(q.key==='shendc'?pastry:h,q,i,signs,night));
   h.root.add(finish(pastry,'沈大成 · 临街'));
   signs.finish();group=finish(h,'南京路 · 沿街商铺');
   group.position.set(row.x,-.085,row.z);group.rotation.y=row.angle;scene.add(group);
  }
  if(group)group.visible=d<960**2;
 };
}

