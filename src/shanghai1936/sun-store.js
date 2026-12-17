import * as T from 'three';
import {sunRing,heights,signedMargin} from './nanking-plan.js';
import {banks,landings,figures} from './sun-lifts.js';
import {merchandise,exposition,entertainment,roofGarden} from './sun-halls.js';

// Architectural plates, 建築月刊 3(6), and 基泰工程司's description in
// 申報 1936-01-10. All coordinates in metres relative to the active floor.
// Only the adjoining landings are drawn through the escalator well.
function counters(h){
  const b=(...a)=>h.box(...a), c=(...a)=>h.cyl(...a), sign=(...a)=>h.sign(...a), r=(...a)=>h.rod(...a);
  const gold=0xd4ae68, brass=0x916538, ink=0x20292b, jade=0x19463e, cream=0xf5e7cc,
    light=0xffedc5, walnut=0x6b352a, bronze=0x503222, tile=0xd1c3a9, black=0x191919;
  const metal='metal', wood='wood', stone='marble', glow='glow', velvet='velvet', sides=[-1,1], pi=Math.PI;
  // The three souvenir counters and a complementary biscuit display.
  const palette=[0x8e352d,0x295c58,0xd7995f,0x374659,0xf2d8a7,0x672929];
  const silk=0x942e32;
  for(const [k,zh,en,clerk] of [[0,'品 香 裝 化','PARFUMS',7],[1,'具 用 房 文','STATIONERY',6],[2,'帽 呢 帽 草','MILLINERY',4],[3,'乾 餅 果 糖','CONFECTIONERY',9]]) {
    const x=[-4.9,4.9,5.9,-5.9][k], z=k<2?6:-3.2, back=z-2.18, trim=k%2?jade:silk;
    h.solid(x,z-1.03,4.21,3.09);
    h.actor(clerk,x+.22,z-1.09,0,'clerk');
    // Fluted jambs, short display tower and lit shelf edges.
    b(x,1.57,back,4.16,3.14,.56,walnut,wood);
    b(x,1.79,back+.28,3.9,1.99,.086,0x6e4d36,wood);
    b(x,2.89,back+.338,3.8,.51,.09,trim,wood);
    sign(x,2.94,back+.39,1.98,.315,zh,light,null);
    sign(x,2.68,back+.391,1.58,.127,en,cream,null);
    for(const s of sides) {
      for(let j=0;j<3;j++) b(x+s*(1.86+j*.083),1.62,back+.34,.044,3.21,.14,gold,metal);
      b(x+s*1.92,2.88,back+.42,.28,.28,.046,gold,metal,pi/4);
    }
    for(let j=0;j<3;j++) {
      const y=.89+j*.55;
      b(x,y-.04,back+.49,3.72,.079,.45,walnut,wood);
      b(x,y-.015,back+.716,3.72,.03,.018,gold,metal);
      b(x,y+.46,back+.49,3.58,.036,.081,light,glow);
      for(let i=-4;i<=4;i++) {
        const xp=x+i*.4, zp=back+.49, u=i+4+3*j, col=palette[u%6];
        if(k===2 && j!==1) {
          c(xp,y+.183,zp,.17,.36,col,wood,10);
          c(xp,y+.369,zp,.18,.049,cream,wood,10);
        } else {
          const ht=.25+.065*(u%3);
          b(xp,y+ht/2,zp,.31,ht,.31,col,wood);
          b(xp,y+ht-.029,zp,.323,.06,.321,cream);
          b(xp,y+ht*.39,zp+.162,.147,.07,.016,gold,metal);
        }
      }
    }
    b(x,3.19,back+.15,4.25,.13,.95,brass,metal);
    b(x,3.3,back+.15,4.16,.11,.89,walnut,wood);
    // The cabinet has a felt bed and transparent sides, no thick timber posts.
    b(x,.13,z,3.97,.26,.81,bronze,wood);
    b(x,.4,z,4.16,.47,.95,walnut,wood);
    for(let i=-2;i<=2;i++) {
      b(x+i*.8,.41,z+.481,.737,.33,.019,bronze,wood);
      b(x+i*.8,.41,z+.497,.68,.27,.018,walnut,wood);
    }
    b(x,.65,z,4.15,.067,.92,trim,velvet);
    for(const y of [.632,1.15]) {
      for(const s of sides) {
        b(x,y,z+.47*s,4.2,.035,.039,gold,metal);
        b(x+s*2.08,y,z,.04,.035,.913,gold,metal);
      }
    }
    for(const s of sides) {
      b(x+s*2.06,.894,z,.019,.48,.91,0x94bfb4,'glass');
      for(let j=-2;j<=2;j++) b(x+j*1.036,.894,z+s*.467,.02,.505,.023,gold,metal);
      b(x,.894,z+s*.456,4.12,.48,.014,0xbfd9cc,'glass');
    }
    b(x,1.145,z,4.13,.017,.911,0xbfd9cc,'glass');
    b(x,1.099,z-.406,3.94,.025,.037,light,glow);
    sign(x,.409,z+.517,1.18,.217,zh,gold,trim);
    // Cast-brass mechanical till and swing-arm lamp.
    const tx=x+1.57;
    b(tx,1.219,z,.517,.129,.46,bronze,wood);
    b(tx,1.389,z-.078,.45,.24,.29,brass,metal);
    b(tx,1.52,z-.132,.39,.13,.18,gold,metal);
    b(tx,1.533,z-.033,.326,.08,.027,ink);
    for(let j=-2;j<=2;j++) c(tx+j*.074,1.317,z+.126,.027,.057,cream,'paint',6);
    c(x-1.56,1.184,z,.105,.063,brass,metal);
    c(x-1.56,1.415,z,.019,.45,gold,metal);
    c(x-1.56,1.644,z,.176,.144,light,glow,12,.096);
    c(x-1.56,1.744,z,.107,.063,brass,metal,12,.04);
    if(k===0) {
      // Faceted perfume flacons with contrasting glass stoppers.
      for(let i=0;i<20;i++) {
        const u=x+(i%10-4.5)*.389, v=z+(i<10?.205:-.193), col=palette[i%6];
        const y=i<10?.692:.785;
        if(i>=10) b(u,.731,v,.374,.094,.305,tile,stone);
        c(u,y+.081,v,.113,.16,col,'mirror',8,.109);
        c(u,y+.18,v,.105,.058,col,'mirror',8,.035);
        c(u,y+.225,v,.03,.049,gold,metal,8);
        h.ball(u,y+.27,v,.049,.036,.047,cream,'mirror',6);
        b(u,y+.095,v+.112,.118,.066,.017,cream);
      }
    }
    if(k===1) for(let i=-2;i<=2;i++) {
      const u=x+i*.765;
      b(u,.722,z+.04,.68,.073,.665,bronze,wood);
      b(u,.762,z+.04,.647,.021,.628,0xe2cda4,velvet);
      for(let j=-2;j<=2;j++) {
        const p=u+j*.109;
        r([p,.797,z-.168],[p,.797,z+.193],.023,(j+i)%2?ink:silk,wood,8);
        r([p,.797,z+.193],[p,.797,z+.253],.021,gold,metal,8,.002);
        b(p,.824,z-.115,.015,.011,.11,gold,metal);
      }
      c(u,.783,z-.301,.08,.19,ink,'mirror',8);
      c(u,.919,z-.301,.059,.071,gold,metal,8);
    }
    if(k===2) for(let i=-3;i<=3;i++) {
      const u=x+i*.55, v=z+(i%2?.134:-.134), col=palette[i+3]??bronze;
      c(u,.717,v,.257,.035,col,velvet);
      c(u,.816,v,.165,.17,col,velvet,16,.14);
      c(u,.759,v,.169,.044,i%2?cream:ink,velvet);
    }
    if(k===3) for(let i=-4;i<=4;i++) for(const s of sides) {
      const u=x+i*.41, v=z+s*.208;
      c(u,.837,v,.153,.296,palette[(4+i)%6],metal,10);
      c(u,.986,v,.162,.058,gold,metal,10);
      b(u,.82,v+.153,.189,.1,.014,cream);
    }
  }
  h.lamp(-4.9,2.38,5.9,0xffdda3,9,5.4);
  h.lamp(4.9,2.38,5.9,0xffdda3,9,5.4);
  h.lamp(0,4.06,-3.5,0xffdfb2,21,8.5);
  h.actor(2,-6.45,7.04,2.79);
  h.actor(0,6.37,7.12,-2.67);
  h.actor(11,-4.85,-1.87,-2.82);
  h.actor(14,4.38,-1.88,2.76);
  h.actor(8,-2.97,-7.81,1.64);
  h.actor(12,3.21,-8.66,2.8);
  h.action('buy1',-4.9,7.3,1.76,'选购香水','化装香品柜台的香水，装在切面小瓶里。');
  h.action('buy2',4.9,7.3,1.76,'选购金笔','文房用具柜台的金笔，配有绒里笔匣。');
  h.action('buy3',5.9,-1.9,1.76,'选购呢帽','呢帽柜台的软呢帽，帽檐上系着缎带。');
}

function otis(h,level){
  const b=h.box,c=h.cyl,r=h.rod,metal='metal',wood='wood',sides=[-1,1];
  // One Otis flight per storey. A single instanced tread/riser mesh per flight,
  // with hardwood treads, brass nosings and a short flat approach at each end.
  for(let k=Math.max(0,level-2);k<=Math.min(level-1,1);k++) {
    const dir=2*k-1, x=1.05*dir, base=heights[k+1]-heights[level],rise=heights[k+2]-heights[k+1];
    const at=(d,y=0,u=0)=>[x+u,base+y,(k?-8.6:.55)+dir*d];
    const geo=new T.BoxGeometry(1.28,.213,.305), colors=[], normal=geo.attributes.normal;
    for(let i=0;i<normal.count;i++) colors.push(...new T.Color(normal.getY(i)>.9?0xa97749:bronze).toArray());
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.49});
    const stairs=new T.InstancedMesh(geo,mat,32);
    const lips=new T.InstancedMesh(new T.BoxGeometry(1.28,.019,.033),new T.MeshStandardMaterial({color:gold,metalness:.37}),32);
    const matrix=new T.Matrix4();
    h.root.add(stairs,lips);
    function run(t){
      const phase=(t*.4572/Math.hypot(.305,rise/30))%1;
      for(let i=0;i<32;i++){
        const p=i-1+phase, y=base+Math.max(0,Math.min(30,p))*rise/30;
        const z=(k?-8.6:.55)+dir*p*.305;
        stairs.setMatrixAt(i,matrix.makeTranslation(x,y-.106,z));
        lips.setMatrixAt(i,matrix.makeTranslation(x,y-.003,z-dir*.134));
      }
      stairs.instanceMatrix.needsUpdate=lips.instanceMatrix.needsUpdate=true;
    }
    run(0); h.animate(run);
    for(const s of sides){
      const u=.764*s;
      for(const n of [.65,.88]) {
        const v=n*s;
        h.quad(at(0,-.42,v),at(9.15,rise-.42,v),at(9.15,rise+.86,v),at(0,.86,v),walnut,wood);
        for(const y of [-.24,.58,.67]) r(at(0,y,v),at(9.15,rise+y,v),.023,gold,metal);
      }
      h.quad(at(0,.86,.65*s),at(9.15,rise+.86,.65*s),at(9.15,rise+.86,.88*s),at(0,.86,.88*s),brass,metal);
      r(at(0,.92,u),at(9.15,rise+.92,u),.083,black);
      for(const d of [0,9.15]){
        const y=d?rise:0, a=d?.4:-.4;
        b(...at(d+a*.5,y+.42,u),.235,.86,.43,walnut,wood);
        r(at(d,y+.92,u),at(d+a,y+.92,u),.083,black);
        c(...at(d+a,y+.42,u),.122,.83,brass,metal,12);
        h.ball(...at(d+a,y+.87,u),.12,.11,.12,ink,'paint',8);
      }
    }
    h.quad(at(0,-.42,-.88),at(0,-.42,.88),at(9.15,rise-.42,.88),at(9.15,rise-.42,-.88),bronze,wood);
    for(const [d,y] of [[-.51,0],[9.65,rise]]) b(...at(d,y-.04),1.45,.105,.83,brass,metal);
  }
}

const gold=0xd9b275,brass=0x9c6e38,ink=0x232929,jade=0x183f38,cream=0xf4e8cc,light=0xffeac1,
 walnut=0x673725,bronze=0x533324,tile=0xd4c4aa,black=0x171d1e,red=0x852a21;
const pi=Math.PI;
function slab(h,y,well,tint,kind){
 const vs=sunRing.map(([x,z])=>new T.Vector2(x,z));
 const holes=well?[[[-2.27,-8.67],[-2.27,.61],[2.27,.61],[2.27,-8.67]].map(([x,z])=>new T.Vector2(x,z))]:[];
 const triangles=T.ShapeUtils.triangulateShape(vs,holes),points=[...vs,...holes.flat()].map(i=>[i.x,y,i.y]);
 for(const [a,b,c]of triangles)h.quad(points[a],points[b],points[c],points[c],tint,kind);
}
function shell(h,f,H){
 const b=h.box,c=h.cyl,out=f===9,storey=f>0&&f<=3;
 const stone=f===9?0xbba988:f>=5?0x985841:f?tile:0xb5a896;
 slab(h,0,f===2||f===3,stone,f>=5?'wood':'marble');
 if(!out)slab(h,H-.14,f===1||f===2,cream,'paint');
 for(let i=0;i<sunRing.length;i++){
  const [x,z]=sunRing[i],[X,Z]=sunRing[(i+1)%sunRing.length],L=Math.hypot(X-x,Z-z),a=(x-X)/L,d=(z-Z)/L;
  const bar=(u,y,v,w,t,depth,col,type='paint')=>b((X+x)*.5+a*u-d*v,y,(Z+z)*.5+d*u+a*v,w,t,depth,col,type,-Math.atan2(d,a));
  if(out){
   bar(0,.22,0,L+.13,.44,.28,cream);
   bar(0,1.022,0,L+.17,.088,.136,brass,'metal');
   const n=Math.ceil(L/.21);
   for(let j=0;j<n;j++)bar(-L*.5+j*L/n,.701,0,.035,.63,.035,ink);
   continue;
  }
  bar(0,H*.5,0,L+.2,H,.19,f>=5?0x7a4532:0xdfcda7);
  bar(0,.521,-.091,L,1.04,.12,walnut,'wood');
  for(const y of [1.026,.162,H-.34])bar(0,y,-.173,L,.056,.08,brass,'metal');
  if(!i||!f)continue;
  const n=Math.round(L/4),width=L/n,y=H*.535;
  for(let j=0;j<n;j++){
   const x=(j+.5)*width-L*.5,t=H*.462;
   bar(x,y,-.112,width*.76,t,.082,bronze);
   bar(x,y,-.162,width*.722,t-.174,.046,h.night?0x28363f:0xd5e1e1,'glow');
   bar(x,y+t*.248,-.221,width*.763,.059,.038,bronze);
   for(const s of [-1,1])bar(x+width*.132*s,y,-.222,.057,t,.047,bronze);
   bar(x,y-t*.5,-.262,width*.831,.13,.412,tile);
  }
 }
 if(out)return;
 for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
  const x=i*5.96,z=j*6.54;
  if(signedMargin(sunRing,x,z)>-2)continue;
  if(f>0&&!(storey&&i===0&&(j===-1||j===0))){
   const y=H-(f===1?.903:.521);
   c(x,y+.183,z,.036,.513,brass,'metal',7);
   c(x,y,z,.525,.084,bronze,'metal',12);
   c(x,y-.084,z,.452,.11,light,'glow',12,.326);
   c(x,y-.159,z,.241,.076,light,'glow',12);
  }
  if(Math.abs(i)%2!==0||!i||Math.abs(j)%2!==1||f>=5&&Math.abs(i)===2)continue;
  b(x,H/2,z,.62,H,.62,tile,'marble');h.solid(x,z,.81,.81);
  b(x,.271,z,.784,.542,.784,jade,'marble');
  for(const y of [.56,H-.92,H-.64])b(x,y,z,.752,.082,.75,brass,'metal');
  b(x,H-.423,z,1.14,.58,1.141,cream,'marble');
  for(const s of [-1,1])b(x+s*.341,H/2,z,.076,H-1.4,.169,brass,'metal');
 }
 for(let j=-4;j<=4;j++){
  const z=j*6.54;
  if((f===1||f===2)&&(j===-1||j===0)){
   for(const s of [-1,1])b(s*14.95,H-.208,z,25.1,.209,.412,0xcebb96);
  }else b(0,H-.208,z,j===4?52:55,.209,.412,0xcebb96);
 }
 if(storey){
  for(const s of [-1,1]){
   b(s*2.2,.006,13.6,.141,.012,24,ink);
   b(s*2.43,.006,13.6,.042,.012,24,brass);
   for(let i=2;i<=12;i++)b(s*2.193,.013,2*i,.22,.012,.22,brass,'metal',pi/4);
  }
  for(const z of [-22,-10,1.9,11,23])for(const d of [0,.227])b(0,.006,z+d,51,.011,d?.052:.117,bronze);
 }
}
function lifts(h,f,H){
 for(const [id,stops] of Object.entries(banks)){
  if(!stops.includes(f))continue;
  const west=id==='pleasure',angle=west?pi/2:0;
  const pos=(x,y,z)=>west?[-25+z,y,6.5-x]:[x,y,-27+z];
  const box=(x,y,z,w,t,d,col,kind='metal')=>h.box(...pos(x,y,z),w,t,d,col,kind,angle);
  const text=(x,y,z,w,t,word,c=cream,bg=null)=>h.sign(...pos(x,y,z),w,t,word,c,bg,angle);
  const top=Math.min(H-.11,3.593),door=top*.737,mid=door+.34;
  const n=west?1:3,width=3.36*n+1;
  box(0,top*.5,-1.528,width,top,3.043,jade,'marble');
  h.solid(...(west?[-26.535,6.5,3.14,width]:[0,-28.53,width,3.14]));
  for(let j=-(n-1)/2;j<=n/2;j++){
   const x=j*3.36;
   box(x,door/2,.015,2.32,door,.083,ink);
   for(const s of [-1,1]){
    box(x+s*.52,door/2,.073,.996,door-.061,.066,brass);
    for(let l=0;l<6;l++)box(x+s*(.14+l*.135),door*.49,.135,.037,door*.885,.043,bronze);
    box(x+s*1.13,door/2,.089,.098,door,.12,gold);
   }
   box(x,door,.072,2.32,.07,.18,gold);
   text(x,mid,.082,1.781,.473,west?'大 新 遊 樂 場':'昇 降 機　'+(j+2),gold,ink);
   box(x-1.343,1.14,.127,.186,.42,.07,bronze);
   box(x-1.343,1.213,.17,.094,.093,.047,light,'glow');
  }
  const {x,z}=landings[id];
  h.action(id,x,z,3,west?'游乐场专梯':'商场客梯','选择楼层');
  Object.assign(h.actions.at(-1),{bank:true,short:west?'游乐场':'商场客梯'});
  h.actor(6,...(west?[-24.3,8.206,pi/2]:[1.481,-26.1,0]),'clerk');
  let prev=-1;
  const lamps=stops.map((n,i)=>{
   const pt=pos((i-(stops.length-1)*.5)*.416,top-.148,.072);
   const lamp=new T.Mesh(new T.SphereGeometry(.077,8,4),new T.MeshBasicMaterial({color:light}));
   lamp.position.set(...pt);lamp.visible=n===f;h.root.add(lamp);return lamp;
  });
  h.animate((t,dt,{ride,elapsed})=>{
   const at=ride?.id===id?Math.round(stops.indexOf(f)+(stops.indexOf(ride.to)-stops.indexOf(f))*Math.min(1,elapsed/ride.span)):stops.indexOf(f);
   if(prev!==at){lamps.forEach((lamp,i)=>lamp.visible=i===at);prev=at;}
  });
 }
}
function well(h,f,H){
 otis(h,f);
 const b=h.box;
 h.solid(0,-4,4.62,9.996);
 for(const s of [-1,1]){
  for(const y of [.21,.98])b(s*2.29,y,-4,.081,.067,9.49,brass,'metal');
  for(let j=0;j<25;j++)b(s*2.29,.479,-8.67+j*.39,.034,.98,.034,bronze,'metal');
 }
 if(f>1){
  b(0,-heights[f]+heights[f-1],-4,4.8,.21,9.62,tile,'marble');
  for(const s of [-1,1]){
   b(s*2.38,-3,-4,.18,6,9.5,walnut,'wood');
   b(0,-3,-4+s*4.811,4.76,6,.183,walnut,'wood');
  }
 }
 if(f<3){
  for(const side of [-1,1]){
   b(side*2.37,H-.17,-4,.201,.34,9.48,bronze,'wood');
   b(side*2.3,H+.867,-4,.091,.066,9.57,gold,'metal');
   for(let j=0;j<=24;j++)b(side*2.3,H+.44,-8.67+j*.389,.042,.88,.042,bronze,'metal');
  }
  const dir=f===1?-1:1,Z=dir<0?-15:7;
  b(0,H+4.47,-4,41,.29,37,cream);
  b(0,H+2.22,Z,32,4.52,.33,tile,'marble');
  for(const x of [-4,0,4]){
   b(x,H+1.44,Z-dir*.214,3.78,2.89,.42,walnut,'wood');
   for(let j=0;j<4;j++)b(x,H+.5+j*.54,Z-dir*.42,3.4,.084,.42,brass,'metal');
   h.cyl(x,H+3.56,Z-dir*2.31,.583,.161,light,'glow');
  }
  h.sign(0,H+2.675,Z-dir*.482,3.546,.53,dir<0?'器 磁　 表 鐘　 ·　樓 二':'裝 服　 緞 綢　 ·　樓 三',light,jade,dir<0?0:pi);
  h.action('lift',dir*1.05,dir<0?2.2:-10.37,1.384,'乘扶梯去'+figures[f+1],'沃的斯自动扶梯　·　可提前抵达');
  h.actions.at(-1).look=[dir*1.05,3.39,-4];
 }
 // Offset the lower landing board so it never obstructs the return flight.
 if(f===1){
  b(1.11,1.31,.68,1.85,1.77,.23,jade,'wood');
  b(1.11,.23,.68,1.45,.46,.61,bronze,'wood');
  for(const s of [-1,1])b(1.11+s*.91,1.33,.68,.06,1.87,.28,gold,'metal');
  for(const [i,line] of ['南 指 層 樓','器磁 表鐘　樓 二','裝服 緞綢　樓 三','展畫漫國全　樓 四'].entries())
   h.sign(1.11,1.94-i*.39,.803,1.49,i?.21:.28,line,i?cream:gold,null);
 }
}
// One coarse index per storey for the small-step indoor pathfinder.
function indexCases(h){
 const cells=new Map();
 for(const b of h.solids){
  const first=Math.floor((b.x-b.w/2-1)/4),last=Math.floor((b.x+b.w/2+1)/4);
  for(let i=first;i<=last;i++)for(let j=Math.floor((b.z-b.d/2-1)/4);j<=(b.z+b.d/2+1)/4;j++){
   const k=i*32+j;
   if(!cells.has(k))cells.set(k,[]);
   cells.get(k).push(b);
  }
 }
 const none=[];
 h.nearby=(x,z,r)=>r>1?h.solids:cells.get(Math.floor(x/4)*32+Math.floor(z/4))||none;
}
export function buildRoom(h){
 const f=h.level??1,H=f<9?heights[f+1]-heights[f]:3.96;
 h.entry=12.41;h.width=28.81;h.depth=33.39;
 h.access=(x,z,r)=>z<17||signedMargin(sunRing,x,z)<-.18-r;
 h.outside=f===9;
 shell(h,f,H);lifts(h,f,H);
 if(f>0&&f<4)well(h,f,H);
 if(f===1)counters(h);
 if(f<=3)merchandise(h,f,H);
 else if(f===4)exposition(h);
 else if(f<9)entertainment(h,f);
 else roofGarden(h);
 indexCases(h);
}
