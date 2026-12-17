// Elevations interpreted from archives and period site views, not tinted
// to the emulsion or white balance of individual scans.
import * as T from 'three';
import {frame} from './foochow-street.js';
import {attached} from './wayside-street.js';
import {dialTime} from './huxi-plan.js';
const pi=Math.PI,sides=[-1,1],sand=0xd4c8b2,light=0xf0e7d5,stone=0xa99c87,flint=0x706758,
 soot=0x303139,iron=0x424a46,ochre=0xaf7644,wood=0x69412b,brick=0xa35940,red=0x932e22,
 jade=0x204d46,ivory=0xffedc5,brass=0xc7a055,ink=0x161c20,slate=0x554c48,buff=0xb8a897;
const front=(h,q,j=0)=>frame(h,q,Math.sin(j*pi/2)*q.w/2,Math.cos(j*pi/2)*q.d/2,j*pi/2);
function cornice(f,w,y,c,d=.358){
 f.box(0,y,.152,w+.131,.22,d,c);
 f.box(0,y-.188,.096,w+.072,.156,d*.674,flint);
}
// Six tiers in the district record. The height varies between accounts.
// Use the 14 m interpretation and the window-to-clock ratio from the
// pre-demolition photograph. https://www.shpt.gov.cn/csjd-jiedaozhen/sydb-scjd/20260317/968463.html
function clockTower(h,q,night){
 const hands=[];
 function step(y,w,H,c){frame(h,q).box(0,y,0,w,H,w,c,'marble');}
 h.cyl(q.x,.116,q.z,4.96,.362,0xab9d88,'paint',48);
 h.cyl(q.x,.321,q.z,4.81,.081,0xe1d5bc,'paint',48);
 h.cyl(q.x,.389,q.z,4.61,.16,0x4a5c32,'paint',48);
 for(let j=0;j<49;j++){
  const a=j*2*pi/49,x=q.x+4.021*Math.sin(a),z=q.z+4.021*Math.cos(a);
  h.ball(x,.584,z,.564,.32,.551,j%3?0x394f29:0x456138,'paint',8);
  if(j%3!==2)h.ball(x,.876,z,.148,.104,.145,j%4?0xce702f:ivory,'paint',6);
 }
 step(.642,4.41,.42,flint);step(.945,4.127,.25,stone);
 step(1.999,3.865,2.067,buff);step(3.044,3.886,.176,stone);
 step(11.69,2.812,1.649,buff);step(12.83,2.67,1.994,sand);
 step(13.799,2.94,.185,flint);step(13.94,3.16,.18,sand);step(14.092,3.026,.143,stone);
 step(14.256,2.37,.208,flint);
 h.rod([q.x,14.29,q.z],[q.x,15.372,q.z],.032,iron);
 for(let j=0;j<4;j++){
  const f=frame(h,q,0,0,j*pi/2),b=f.box;
  const R=y=>1.796-(y-3.083)*.049;
  const wallPoint=(k,y)=>f.p(k*R(y),y,R(y));
  h.quad(wallPoint(-1,3.08),wallPoint(1,3.08),wallPoint(1,11.042),wallPoint(-1,11.042),0xbcb3a0,'marble');
  for(const y of [1.245,2.709,3.169,5.021,6.871,8.753,10.6,12.329]){
   const w=y<3?1.94:y>11?1.411:R(y);
   b(0,y,w,w*2,.045,.056,stone);
  }
  for(const x of [-.351,0,.351])b(x,2.183,1.942,.246,.391,.04,ink);
  for(const y of [4.246,6.163,8.045,9.918]){
   const H=y===4.246?1.291:.784,w=R(y);
   b(0,y,w,.333,H,.124,flint);
   b(0,y,w+.063,.246,H-.109,.067,ink);
   b(0,y-H*.5,w+.041,.421,.076,.249,sand);
  }
  for(const i of [-1,0,1]){
   b(.667*i,13.018,1.346,i?.276:.433,i?.839:1.124,.066,ink);
   b(.667*i,13.546,1.416,.427,.109,.141,stone);
  }
  const cy=11.632;
  const disk=(z,r,c,m)=>h.rod(f.p(0,cy,z),f.p(0,cy,z+.083),r,c,m,36);
  disk(1.39,.702,stone);disk(1.463,.669,ink);
  disk(1.534,.569,night?0xffe6a8:0xf4ebd3,night?'glow':'paint');
  disk(1.612,.062,brass);
  for(let i=0;i<12;i++){
   const a=i*pi/6,r=.464;
   f.rod(r*Math.sin(a),cy+r*Math.cos(a),1.643,.553*Math.sin(a),cy+.553*Math.cos(a),1.643,i%3?.026:.041,ink);
  }
  const dial=new T.Group();
  dial.position.set(...f.p(0,cy,1.667));dial.rotation.y=q.angle+j*pi/2;h.root.add(dial);
  for(let i=0;i<2;i++){
   const length=i?.489:.349;
   const hand=new T.Mesh(new T.BoxGeometry(i?.037:.058,length+.096,.037).translate(0,(length-.096)/2,i*.049),new T.MeshBasicMaterial({color:ink}));
   hand.name=i?'分针':'时针';dial.add(hand);hands.push(hand);
  }
 }
 h.root.userData.setDial=t=>{
  const minute=dialTime(t,night);
  for(const [i,hand] of hands.entries())hand.rotation.z=-2*pi*minute/(i%2?60:720);
 };
 h.root.userData.setDial(0);
}

const placards={
 naigai:'社 會 式 株 綿 外 內',fifth:'場 工 五 第 棉 外 內',dye:'場 工 色 染',dokow:'廠 紗 興 同',
 shenxin:'廠 九 第 織 紡 新 申',candle:'廠 燭 洋 氏 禮 白',hsinyu:'廠 二 第 紡 裕 新',fuxin:'廠 粉 麵 新 福',
 foofung:'廠 粉 麵 器 機 豐 阜',central:'館 儀 殯 央 中',hospital:'院 醫 工 勞 海 上',relief:'宅 潘',
 hongshou:'坊 壽 鴻',juxing:'園 興 聚',sakura:'里 華 櫻 北',southern:'里 華 櫻 南',homes:'宅 社 棉 外 內'
};
function ridge(h,f,w,d,y,H,c){
 for(const s of sides){
  const x=s*(w/2+.26),v=d*.5+.338;
  h.quad(f.p(x,y,s*v),f.p(0,y+H,s*v),f.p(0,y+H,-s*v),f.p(x,y,-s*v),c);
  f.rod(x,y,s*v,0,y+H,s*v,.102,flint);
  f.rod(0,y+H,s*v,-x,y,s*v,.102,flint);
  h.quad(f.p(-x,y,s*(v-.33)),f.p(x,y,s*(v-.33)),f.p(0,y+H,s*(v-.33)),f.p(0,y+H,s*(v-.33)),buff);
 }
 f.box(0,y+H,0,.199,.207,d+1,slate);
}
function row(h,q,night){
 const f=frame(h,q),w=q.w,d=q.d,H=q.h-1.709,m=Math.max(3,Math.floor(w/5.26)),W=w/m;
 f.box(0,H*.5-.048,0,w,H+.113,d,q.unit%2?0x907b70:0x857c72,'brick');
 for(const s of [1,-1]){
  const g=front(h,q,s===1?0:2),b=g.box;
  const k=s*(d*.5+.286);
  h.quad(f.p(-s*w*.506,H,k),f.p(s*w*.506,H,k),f.p(s*w*.506,q.h,0),f.p(-s*w*.506,q.h,0),s<0?0x6d584a:0x855541);
  b(0,H,.137,w,.17,.538,wood);b(0,3.138,.081,w,.171,.187,brick);
  for(let i=0;i<m;i++){
   const x=W*(i+.5)-w*.5;
   const lit=night&&((i*7+Math.round(q.x))%9+9)%9<2;
   g.pane(x,4.879,.065,W*.536,1.937,'wood',lit);
   if(s===1){
    g.pane(x-.73,1.284,.066,1.346,2.616,'door');
    b(x-.721,2.67,.166,1.782,.166,.367,sand);
    b(x,3.173,.116,.218,H,.28,stone);
    g.pane(x+1.066,1.735,.075,1.182,1.681,'sash',lit);
    if(i%2===0)b(x,6.196,-d*.48,.778,2.732,.801,brick,'brick');
   }else g.pane(x,1.838,.069,W*.491,1.568,'sash',lit);
  }
 }
 for(const s of sides){
  const x=s*w*.5;
  h.quad(f.p(x,H,-s*d/2),f.p(x,H,s*d/2),f.p(x,q.h,0),f.p(x,q.h,0),stone);
 }
}
// Reconstruct the hipped roof and the front before relocation. The
// contemporary glazed extension in the conservation render is omitted.
// https://ahc.sjtu.edu.cn/Show.aspx?flag=2&info_id=79&info_lb=32
function bankOffice(h,q,night){
 const flour=q.key==='third',f=frame(h,q),{w,d,h:H}=q,rise=flour?2.62:2.383;
 const E=H-rise,wall=flour?0x937a68:0x99472e,trim=flour?0xc7b496:0x783521;
 const x=w/2+.514,z=d/2+.514,k=x-z,tile=flour?0x614f4b:0x454955;
 f.box(0,E/2-.054,0,w,E+.119,d,wall,'brick');
 for(const s of sides){
  const a=f.p(-s*x,E,s*z),b=f.p(s*x,E,s*z),c=f.p(s*k,H,0),t=f.p(s*x,E,-s*z);
  h.quad(a,b,c,f.p(-s*k,H,0),tile);
  h.quad(b,t,c,c,tile);
  h.rod(c,b,.112,slate);h.rod(c,t,.112,slate);
 }
 f.box(0,H,0,k*2+.21,.189,.218,slate);
 if(!flour)for(const s of sides){
  f.box(s*6.376,9.141,0,1.184,4.655,1.277,brick,'brick');
  f.box(s*6.376,11.431,0,1.32,.143,1.381,sand);
  h.cyl(...f.p(s*6.376,11.793,0),.642,.634,iron,'metal',8,.348);
 }
 const levels=flour?3:2;
 for(let j=0;j<4;j++){
  const g=front(h,q,j),b=g.box,W=j%2?d:w,N=flour?(j%2?4:7):(j%2?3:5),dx=W/N;
  b(0,.161,.074,W,.427,.205,flint);
  b(0,E-.094,.18,W+.91,.221,.667,slate);
  b(0,E-.297,.11,W+.55,.179,.412,trim);
  for(const s of sides){
   b(s*(W*.5-.133),E/2,.128,.322,E,.298,trim);
   g.rod(s*(W*.5-.376),.253,.288,s*(W*.5-.376),E-.211,.288,.069,iron);
  }
  for(let i=0;i<N;i++){
   const X=(i+.5)*dx-W/2;
   if(flour&&i) b(X-dx/2,E/2,.071,.252,E,.216,trim);
   for(let m=0;m<levels;m++){
    const door=!j&&i===(N>>1)&&!m,windowWidth=door?2.293:flour?1.799:i%2?1.51:1.904;
    const y=door?1.495:(m+.536)*E/levels;
    const height=door?3.01:2.334;
    g.pane(X,y,.066,windowWidth,height,door?'door':flour?'sash':'arched',night&&(i+2*j+m)%5===1);
    b(X,y-height/2,.134,windowWidth+.263,.116,.316,stone);
    if(flour)b(X,y+height/2,.092,windowWidth+.458,.183,.224,trim);
    else for(let a=-4;a<=4;a++){
     const L=windowWidth*.122;
     g.rod(X+(a-.5)*L,y+height/2-.016*(a-.5)**2,.133,
      X+(a+.5)*L,y+height/2-.016*(a+.5)**2,.133,.093,trim);
    }
   }
  }
  if(!flour)continue;
  for(let m=1;m<3;m++){
   const y=m*E/3;
   b(0,y,.12,W,.27,.329,trim);
   if(j%2)continue;
   const a=m===1?7.373:5.761;
   b(0,y,.678,2*a+.274,.263,1.481,stone);
   for(let k=0;k<2;k++)b(0,y+.27+.873*k,1.361,2*a,.076,.083,soot);
   for(let i=0;i<=48;i++)b((i/24-1)*a,y+.679,1.361,.042,.99,.049,soot);
   for(const s of sides){
    b(s*a,y+1.139,.722,.08,.077,1.338,soot);
    for(let i=0;i<5;i++)b(s*a,y+.649,.224+i*.228,.053,.964,.047,soot);
   }
  }
  for(let i=0;i<W-.42;i+=.639)b(i-W/2+.32,E-.476,.168,.172,.25,.304,trim);
 }
 if(flour){
  f.box(0,E+.628,0,5.043,3.561,5.377,wall,'brick');
  f.box(0,H-.149,0,5.367,.282,5.681,trim);
  for(const s of sides)front(h,q,s>0?0:2).face(0,3.464,.449,6.434,.648,'廠 三 第 粉 麵 新 福',ink,light);
 }else f.face(0,3.475,d/2+.294,5.278,.689,'廠 水 藥 蘇 江',ivory,wood);
}
// Small timber and reed dwellings along the southern bank.
function riversideHome(h,q,night){
 const {w,d,h:H,unit}=q,f=frame(h,q),g=front(h,q),E=H-.967,x=w/2+.276,z=d/2+.295;
 const wall=[0xad875d,0xaa9876,0x796651,0xb4a187,0x8b6e57][unit%5];
 const roof=[0x9c8056,0x705e4b,0x85755d,0x564e47][unit%4];
 f.box(0,E/2-.06,0,w,E+.116,d,wall,'wood');
 for(const s of sides){
  h.quad(f.p(-s*x,E,s*z),f.p(s*x,E,s*z),f.p(s*x,H,0),f.p(-s*x,H,0),roof);
  h.quad(f.p(s*w/2,E,d*.5),f.p(s*w/2,E,-d*.5),f.p(s*w/2,H,0),f.p(s*w/2,H,0),wall);
  if(unit%3===1)for(const a of [-.77,0,.77])f.rod(a*x,E+.04,s*z,a*x,H+.04,0,.056,wood);
  g.box(s*(x-.46),E/2,.064,.126,E,.179,flint);
 }
 g.pane(-.899,.912,.069,1.139,1.863,'door');
 g.pane(.803,1.238,.055,.907,.766,'wood',night&&unit%9===6);
 g.box(.797,.835,.196,1.179,.096,.393,wood);
 if(unit%3===0){
  g.box(-.92,1.91,.543,1.674,.098,1.221,roof);
  for(const s of sides)g.box(-.92+s*.731,.9,1.023,.082,2.016,.082,wood);
 }
}
function mill(h,q,night){
 const {w,d,h:H,key}=q,f=frame(h,q),saw=key==='looms',store=key==='storehouse'||key==='cotton',
  E=H-(saw?2.1:store?1.92:0),tall=E>10;
 const dark=key==='mintShop'||key==='millShop';
 const tint=dark?0x887c70:store?0x975945:0xad846f;
 f.box(0,E/2-.064,0,w,E+.132,d,tint,'brick');
 if(saw){
  // Three bays of north-light glazing across each spinning shed.
  const L=d/3;
  for(let j=0;j<3;j++){
   const a=-d/2+j*L,b=a+L;
   h.quad(f.p(-w/2,H,a),f.p(w/2,H,a),f.p(w/2,E,b),f.p(-w/2,E,b),slate);
   f.box(0,H-.991,a,w,2.028,.118,0x738485,'glass');
   for(const s of sides){
    const x=s*w/2;
    h.quad(f.p(x,E,b),f.p(x,E,a),f.p(x,H,a),f.p(x,H,a),tint);
   }
   for(let k=0;k<=w;k+=4.8)f.box(k-w/2,H-1.021,a,.082,2.143,.175,iron);
  }
 }else if(store)ridge(h,f,w,d,E,1.92,0x615559);
 const floors=tall?Math.round(E/3.971):1;
 for(let j=0;j<(q.name?4:3);j++){
  const g=front(h,q,j),W=j%2?d:w,n=Math.max(2,Math.round(W/6.534)),dx=W/n,b=g.box;
  for(let i=0;i<n;i++){
   const x=dx*(i+.5)-W/2;
   b(x-dx/2+.18,E/2,.129,.37,E,.298,brick);
   for(let k=0;k<floors;k++){
    const door=j===0&&k===0&&(i===Math.floor(n*.5)||store&&i%3===1);
    if(door){
     b(x,2.222,.073,dx*.747,4.55,.158,iron);
     for(const s of sides)b(x+s*dx*.177,2.083,.195,dx*.329,4.032,.126,0x535944,'wood');
     b(x,4.424,.152,dx*.862,.282,.566,stone);
    }else{
     const y=floors===1?E*.528:(k+.524)*E/floors;
     g.pane(x,y,.043,dx*.71,floors===1?2.682:2.267,'factory',night&&(i+2*k+j)%6===2);
    }
   }
  }
  b(0,E-.231,.056,W,.228,.285,buff);
  if(j===0&&placards[key])g.face(0,5.334,.361,Math.min(14,W*.7),1.288,placards[key],ink,light);
 }
}
function steelBuilding(h,q,night){
 const f=frame(h,q),{key,w,d,h:H}=q;
 const brewery=key.startsWith('union')||key.startsWith('brew'),brewhouse=key==='brew',
  press=key==='pressWorks',entry=key==='union'||press,dorm=key==='dorm';
 const floors=brewhouse?9:brewery?5:4;
 const tint=brewery?0xd6d2c5:dorm?0xae8e76:0xd6cbb4;
 f.box(0,H*.5-.063,0,w,H+.137,d,tint);
 for(let j=0;j<4;j++){
  const g=front(h,q,j),b=g.box,W=j%2?d:w;
  const n=Math.max(3,Math.round(W/(dorm?3.31:4.511))|1),dx=W/n,dy=H/floors;
  for(let i=0;i<n;i++){
   const x=(i+.5)*dx-W/2,mid=i===(n>>1);
   for(let k=0;k<floors;k++){
    const y=(k+.5)*dy;
    if(k===0&&mid&&j===0){
     g.pane(x,1.639,.059,dx*.797,3.29,'door',night);continue;
    }
    if(press&&j===0&&Math.abs(x)<dx*1.3){
     g.pane(x,y,.07,dx*.47,dy*.83,'steel',night&&i%3===1);
    }else{
     g.pane(x,y,.076,dx*(dorm?.674:brewery?.764:.916),dy*(brewery?.738:.613),'factory',night&&(k+2*j+i*5)%9<3);
    }
   }
   if(brewery||dorm||press&&j===0)b(x-dx/2+.117,H*.5,.15,dorm?.169:.39,H,.36,buff);
   if(press&&!j&&Math.abs(x)<dx*1.4){
    for(const s of sides)b(x+s*dx*.317,H*.5+.41,.231,.323,H+.77,.496,light);
   }
  }
  if(!brewery||dorm)for(let k=1;k<floors;k++)b(0,dy*k,.118,W,.19,.318,flint);
  b(0,H-.157,.097,W,.312,.327,sand);
  if(j===0&&entry){
   b(0,3.885,.619,11.67,.319,1.555,stone);
   g.face(0,4.614,1.446,10.534,1.194,press?'廠 總 刷 印 局 書 華 中':'司 公 限 有 酒 啤 海 上',ink,light);
   if(brewery)g.face(0,5.671,1.367,10.052,.774,'UNION BREWERY LTD',ivory,jade);
  }
 }
 if(brewhouse){
  f.box(0,H-2.18,0,w*.41,6.393,d*.613,0xd7d3c7);
  for(const j of [0,2]){
   const g=frame(h,q,0,0,j*pi);
   g.face(0,H-1.557,d/2+.641,8.087,3.636,'U B',brick,light);
  }
 }
}


function fireHall(h,q,night){
 const f=frame(h,q),g=front(h,q),b=g.box,w=q.w,d=q.d;
 f.box(0,6.619,0,w,13.366,d,light);
 for(const s of sides){
  const r=front(h,q,s);
  for(let i=-2;i<=2;i++)for(let k=0;k<3;k++){
   r.pane(i*5.516,2.236+k*4.203,.058,3.156,2.924,'steel',night&&k===1);
   r.box(i*5.516+1.94,6.334,.079,.626,12.9,.278,sand);
  }
 }
 for(const i of [-1,0,1]){
  const x=i*6.861;
  b(x,2.394,.091,5.782,4.852,.191,ink);
  for(let k=0;k<6;k++){
   const X=x+(k-2.5)*.926;
   b(X,2.228,.218,.86,4.359,.168,0x762f23,'wood');
   b(X,3.131,.314,.667,1.236,.046,0x444544);
  }
  for(const k of [1,2]){
   const y=3.271+k*3.962;
   g.pane(x,y,.062,3.504,2.562,'steel',night&&i===0);
   for(const s of sides)b(x+1.941*s,y,.144,.423,3.529,.462,sand);
  }
 }
 for(const i of [-1.5,-.5,.5,1.5]){
  b(6.861*i,6.729,.448,.982,13.556,1.069,light);
  b(6.861*i,12.758,.471,1.361,.592,1.323,sand);
 }
 cornice(g,w,13.31,sand);
 g.face(0,4.988,.864,11.116,.911,'會 火 救 路 昌 宜',light,red);
 const Z=d/2-4.7;
 f.box(0,23.283,Z,4.916,20.238,4.916,sand);
 for(let j=0;j<4;j++){
  const r=frame(h,q,0,Z,j*pi/2);
  for(let i=0;i<6;i++)for(const s of sides)r.pane(s*.59,15.183+i*2.888,2.472,.596,1.844,'steel',night&&i===4);
  r.box(0,32.551,2.483,4.392,.184,.477,stone);
 }
 h.cyl(q.x+Z*Math.sin(q.angle),33.68,q.z+Z*Math.cos(q.angle),3.36,.324,iron,'paint',12);
 h.cyl(q.x+Z*Math.sin(q.angle),34.361,q.z+Z*Math.cos(q.angle),3.354,1.089,flint,'paint',12,.97);
 f.rod(0,34.786,Z,0,39.15,Z,.052,iron);
}
function mint(h,q,night){
 const f=frame(h,q),w=q.w,d=q.d;
 f.box(0,7.918,0,w,16.03,d,stone,'marble');
 for(let j=0;j<4;j++){
  const g=front(h,q,j),W=j%2?d:w,b=g.box;
  const n=Math.round(W/5.3);
  for(let k=0;k<n;k++){
   const x=W*((k+.5)/n-.5);
   for(const [y,H]of [[2.946,3.731],[8.066,4.67],[13.38,2.86]]){
    g.pane(x,y,.071,W/n*.684,H,y<4&&Math.abs(x)<6?'door':'sash',night&&k%5===2);
    b(x,y-H/2,.122,W/n*.8,.232,.379,sand);
   }
   b(x-W/n*.5+.191,5.898,.202,.651,11.745,.426,buff);
  }
  for(const y of [1.16,5.357,11.535,15.945])cornice(g,W,y,sand);
 }
 const g=front(h,q),b=g.box;
 for(const s of sides){
  const x=s*16.65;
  b(x,8.227,.76,6.84,16.569,1.686,buff);
  for(const y of [2.85,7.945,13.189]){
   for(const k of [-1,0,1])g.pane(x+1.442*k,y,1.616,1.166,3.46,'sash');
   b(x,y+2.118,1.76,7.126,.398,2.21,sand);
  }
  b(x,17.118,0,6.87,1.593,4.3,buff);
  b(x,18.196,0,4.672,.582,3.851,buff);
 }
 for(let j=0;j<7;j++)b(0,.09+j*.177,3.53,27.557,.189,8.55-j*.538,stone);
 for(const x of [-11.45,-8.214,-2.566,2.566,8.214,11.45]){
  const base=g.p(x,6.456,4.981);
  h.cyl(...base,.751,10.81,sand,'marble',18,.579);
  for(const [y,r,H]of [[1.423,1.01,.432],[1.78,.836,.245],[11.202,.739,.268],[11.621,.926,.53],[12.006,1.078,.239]]){
   h.cyl(...g.p(x,y,4.981),r,H,light,'marble',16);
  }
 }
 b(0,12.937,3.052,26.326,1.793,6.412,sand);
 h.quad(g.p(-13.57,13.821,6.047),g.p(13.57,13.821,6.047),g.p(0,18.025,6.047),g.p(0,18.025,6.047),buff);
 for(const s of sides)g.rod(s*13.832,13.888,6.106,0,18.117,6.106,.274,light);
 b(0,13.804,3.147,27.81,.324,6.527,light);
 g.title(0,12.957,6.289,9.187,1.124,'廠 幣 造 央 中',soot);
}


// Before the modern relocation the two halls had a 15 m court. No
// intermediate Guanyin hall. https://www.yufotemple.com/view/800
function jadeTemple(h,q,night){
 const f=frame(h,q),b=f.box;
 function hall(x,z,w,d,y,r){
  b(x,y/2-.04,z,w,y+.091,d,0xcc9149);
  for(const s of sides){
   const at=(u,t)=>f.p(x+u*(w/2+.944),y+.966*Math.pow(u,6)+r*(1-t)**1.537,z+s*(d/2+1.383)*t);
   for(let k=-17;k<17;k++){
    const u=k/17,v=u+1/17;
    for(let i=0;i<4;i++)h.quad(at(u,i/4),at(v,i/4),at(v,(i+1)/4),at(u,(i+1)/4),s>0?0x5b5752:soot);
    for(const t of [0,.86,1])h.rod(at(u,t),at(v,t),t===0?.173:.106,iron);
    h.rod(at(u,0),at(u,.51),.052,flint);h.rod(at(u,.51),at(u,1),.06,iron);
   }
   const X=x+s*(w/2+.91);
   f.rod(X,y+r+.88,z,X+.453*s,y+r+1.843,z,.143,slate);
   f.ball(X+.473*s,y+r+1.857,z,.217,iron);
  }
  b(x,y-.286,z,w+.476,.46,d+.99,wood);
  for(let j=-3;j<=3;j++){
   const X=x+w*j*.146;
   b(X,y*.5,z+d/2+.133,.331,y,.409,red);
   b(X,y-.793,z+d/2+.482,.833,.183,.798,wood);
   b(X,y-1.01,z+d/2+.281,.618,.198,.525,wood);
  }
 }
 hall(0,31.948,25.26,10.4,7.216,2.2);
 hall(0,3.748,28.56,16,10.76,2.91);
 hall(0,-27,27,13.32,10.586,2.815);
 for(const s of sides){
  b(s*19.202,2.697,36.797,13.636,5.6,1.995,0xd3994f);
  b(s*19.202,5.555,36.797,13.636,.333,2.362,soot);
  for(let j=-1;j<=1;j++)hall(20.898*s,j*22.086,8.241,19.511,6.626,1.88);
 }
 const g=front(h,q),z=-.698;
 for(const j of [-1,0,1]){
  const x=j*6.078,r=j?1.496:1.697;
  g.box(x,1.261,z,2*r,2.546,.561,red,'wood');
  for(let k=0;k<18;k++){
   const a=k*pi/18,A=(k+1)*pi/18;
   const p=a=>g.p(x+r*Math.cos(a),2.511+r*Math.sin(a),z+.279);
   h.quad(g.p(x,2.511,z+.28),p(a),p(A),g.p(x,2.511,z+.28),red);
   h.rod(p(a),p(A),.197,stone);
  }
  for(const s of sides){
   g.box(x+s*r,1.242,z+.212,.379,2.611,.35,stone);
   g.ball(x+.322*s,1.962,z+.342,.13,brass,'metal');
  }
 }
 g.face(0,5.731,.026,5.14,1.383,'寺 禪 佛 玉',brass,red);
 for(let j=-4;j<=4;j++)g.box(j*1.02,7.448,-.31,.751,.129,.827,wood);
}
function town(h,q,night){
 const {w,d,h:H,key}=q;
 const f=frame(h,q),shop=key==='juxing'||key==='hongshou',gate=key==='hongshou';
 const relief=key==='relief',health=key==='hospital',sakura=['sakura','southern','homes'].includes(key);
 const n=Math.max(3,Math.floor(w/4.26)|1),W=w/n,E=H-(sakura||gate?1.685:0);
 if(sakura){
  const m=Math.round(w/9.2);
  for(let i=0;i<m;i++)ridge(h,frame(h,q,w*((i+.5)/m-.5),0),w/m,d,E,H-E,0x82442e);
 }else if(gate)ridge(h,frame(h,q),w,d,E,H-E,0x574e48);
 f.box(0,E/2-.053,0,w,E+.119,d,sakura?0xc88c61:health?0xe4dac1:gate?0x8b7d72:shop?0xc4a582:0xb4a899,gate||sakura?'brick':'paint');
 const floors=Math.round(E/3.931);
 for(let j=0;j<4;j++){
  const g=front(h,q,j),b=g.box,span=j%2?d:w,count=j%2?Math.ceil(d/4.526):n,step=span/count;
  for(let i=0;i<count;i++){
   const x=step*(i+.5)-span/2;
   b(step*i-span/2+.181,E/2,.116,.375,E,.269,sakura?brick:buff);
   for(let k=0;k<floors;k++){
    const y=(k+.554)*E/floors;
    const door=j===0&&!k&&i===(n>>1);
    const tall=!k&&!j;
    g.pane(x,door?1.631:tall?1.718:y,.068,step*(door?.84:tall?.824:.563),
     door?3.32:tall?2.945:1.842,door?'door':shop&&tall?'shop':sakura&&tall?'arched':health?'steel':'sash',night&&(tall||(k+i+j)%7<2));
    if(!tall)b(x,y-.956,.106,step*.71,.14,.338,sakura?brick:sand);
   }
  }
  cornice(g,span,E-.11,sand);
  if(!j){
   const tint=shop&&!gate?red:health?jade:ink;
   g.face(0,3.836,.559,gate?5.231:Math.min(10.473,w*.55),1.115,placards[key],gate?ink:ivory,gate?sand:tint);
   if(gate){
    for(const s of sides)b(s*W*.466,1.925,.328,.539,3.935,.83,sand);
    for(const y of [4.535,4.832])b(0,y,.391,6.01,.245,.91,sand);
   }else if(shop){
    for(const s of sides){
     g.rod(s*2.916,4.31,1.082,s*2.916,2.46,1.082,.031,ink);
     h.ball(...g.p(s*2.916,3.146,1.082),.451,.691,.451,night?0xff9434:red,night?'glow':'paint',12);
     for(const y of [2.479,3.799])b(s*2.916,y,1.082,.337,.143,.332,brass);
    }
    for(let i=-5;i<=5;i++)b(i*.748,6.196,.48,.084,1.014,.093,iron);
    b(0,5.711,.282,8.193,.211,1.572,sand);b(0,6.71,.479,8.041,.124,.122,iron);
   }else b(0,3.116,.461,W+1.09,.323,1.765,sand);
  }
 }
 if(relief)for(const s of sides)f.box(s*13.391,6.496,d*.5-.451,5.906,H,2.981,stone);
}
export function huxiFronts(h,lots,night){
 for(const q of lots){
  switch(q.key){
   case 'third':case 'kiangsu':bankOffice(h,q,night);break;
   case 'hut':riversideHome(h,q,night);break;
   case 'clock':clockTower(h,q,night);break;
   case 'brigade':fireHall(h,q,night);break;
   case 'jade':jadeTemple(h,q,night);break;
   case 'mint':mint(h,q,night);break;
   case 'lane':case 'store':case 'gable':attached(h,q,night);break;
   case 'terraceRow':row(h,q,night);break;
   case 'stack':
    h.cyl(q.x,q.h/2,q.z,2.781,q.h,brick,'brick',14,1.419);
    for(let i=1;i<9;i++)h.cyl(q.x,q.h*i/8-.087,q.z,2.844-i*.166,.174,iron,'paint',14);
    h.cyl(q.x,q.h-.613,q.z,1.714,.338,stone,'paint',14);break;
   case 'juxing':case 'hongshou':case 'sakura':case 'southern':
   case 'homes':case 'relief':case 'central':case 'hospital':town(h,q,night);break;
   case 'pressWorks':case 'pressWing':case 'union':case 'unionOffice':
   case 'unionSide':case 'brew':case 'brewLow':case 'dorm':steelBuilding(h,q,night);break;
   default:mill(h,q,night);
  }
 }
}
