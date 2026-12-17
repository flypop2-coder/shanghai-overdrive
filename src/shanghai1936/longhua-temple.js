import {temple,towerLevels,halls,booths,townHouses,templeFloor} from './lunghwa-plan.js';
import {pair,pi,plate,stone,green,light,wall,wood,iron,brass,slate} from './rail-buildings.js';
import {eaves,plaque,gridWindow,column,balustrade,lamp,frame} from './market.js';

const ochre=0xc39857,dark=0x43261c,red=0x822f23,grey=0x696764,black=0x2e302f,
 timber=0x673d2b,teal=0x31584d,clay=0x9f4e32,gold=0xdba04f,leaf=0x54622e;
const oct=pi/4;
const local=(h,x,z,angle=0)=>frame(h,{x,z,angle,a:Math.cos(angle),b:-Math.sin(angle)});

// Eight facets, alternating sets of four openings. The eave is concave
// along its slope as well as raised at the eight hip ends. The exterior
// matches the pre-restoration silhouette instead of the modern tower top.
function octagonal(h,y,r,ridge,rise,crown=false){
 const apex=crown?.18:r*.579;
 for(let j=0;j<8;j++){
  const a=j*oct,b=a+oct;
  function pt(k,t,dy=0){
   const d=r+(apex-r)*t,up=(2*k-1)**4*(.75-.45*t);
   return [(Math.sin(a)*(1-k)+Math.sin(b)*k)*d,y+rise*t*(.36+t*.64)+up+dy,(Math.cos(a)*(1-k)+Math.cos(b)*k)*d];
  }
  for(let i=0;i<8;i++){
   const k=i/8,v=k+.125;
   for(let u=0;u<4;u++){
    const l=u/4,n=l+.25;
    h.quad(pt(k,l),pt(v,l),pt(v,n),pt(k,n),ridge,'tiles');
   }
   h.quad(pt(k,0),pt(v,0),pt(v,0,-.19),pt(k,0,-.19),dark);
   h.quad(pt(k,0,-.185),pt(v,0,-.185),pt(v,1,-.2),pt(k,1,-.2),timber);
   h.rod(pt(k,0,-.069),pt(v,0,-.069),.068,grey);
  }
  for(let i=0;i<5;i++)h.rod(pt(0,i/5),pt(0,(i+1)/5),.09,grey);
  const [x,v,z]=pt(0,0);
  h.rod([x,v,z],[x*1.054,v+.51,z*1.054],.114,grey,'paint',8,.064);
  h.cyl(x,v-.32,z,.017,.53,black);
  h.cyl(x,v-.64,z,.153,.212,brass,'paint',8,.078);
  h.ball(x,v-.82,z,.058,.113,.059,black);
 }
}
export function pagoda(h,night){
 h.cyl(0,.158,0,8.33,.34,grey,'paint',8);
 for(let i=0;i<7;i++){
  const base=towerLevels[i],level=towerLevels[i+1],H=level-base,core=4.53-i*.3;
  const eave=level-(i===6?2.14:1.31),r=7.81-i*.399;
  h.cyl(0,base+H/2,0,core,H+.13,i?0xad774c:0xc4a16b,'paint',8,core-.18);
  for(let j=0;j<8;j++){
   const a=(j+.5)*oct,n=Math.cos(oct*.5),w=core*Math.sin(oct*.5)*2;
   const q=local(h,0,0,a),d=core*n;
   const open=(j+i)%2===0,k=i?1.86:3.17;
   q.box(0,base+.12,d+.47,w+1.25,.24,1.66,timber);
   q.box(0,base+k*.5+.26,d,w*.535,k,.093,open?0x241c18:dark);
   if(!open)gridWindow(q,0,base+k*.54+.29,d+.078,w*.443,k*.779,false);
   else{
    const z=d+.065;
    for(const s of pair){
     q.box(s*w*.27,base+k*.5+.207,z,.141,k+.21,.178,red);
     q.box(s*w*.32,base+k*.5+.27,z+.186,w*.164,k,.092,wood,'paint',-s*.85);
    }
    q.box(0,base+k+.199,z,w*.613,.131,.19,red);
   }
   q.box(0,eave-.31,d+.52,w+1.01,.42,1.33,teal);
   q.box(0,eave-.53,d+.75,w+.94,.117,.86,timber);
   if(i)balustrade(q,0,base+.21,d+1.16,w+.98,dark);
   else if(open)plaque(q,0,eave-.95,d+.116,'龍華塔',2.35,.59);
   const c=Math.sin(j*oct),s=Math.cos(j*oct),post=core+1.08;
   h.cyl(c*post,(base+eave)/2+.056,s*post,.114,eave-base+.2,red,'paint',8);
   for(let m=0;m<3;m++)q.box(w*.544,eave-.755+m*.224,d+.72+m*.194,.382+m*.368,.178,.723+m*.399,m===1?teal:timber);
   if(night&&i===0&&open)lamp(q,1.42,base+3.44,d+.657,true,.27);
  }
  octagonal(h,eave,r,black,i===6?2.39:1.6,i===6);
 }
 h.cyl(0,37.29,0,.123,7.42,dark);
 h.cyl(0,34.49,0,.883,1.32,grey,'paint',8,.38);
 for(let i=0;i<9;i++)h.cyl(0,35.32+.451*i,0,.66-i*.035,.178,0x594736,'paint',16);
 h.ball(0,39.51,0,.272,.445,.272,brass);
 h.ball(0,40.32,0,.171,.193,.171,gold);
}
function gateFrame(h,x,z){
 const g=local(h,x,z);
 for(const s of pair)for(const i of [0,1]){
  const p=s*(4.2+i*3.69);
  column(g,p,0,0,7.71-i*1.73,stone);
  g.box(p,.48,0,.72,.93,1.41,grey);
  for(const k of pair)g.rod([p,.73,k*.61],[p,2.43,k*.045],.137,stone);
 }
 for(const i of [0,1])g.box(0,5.71+i*1.86,0,16.98-8*i,.418,.62,stone);
 for(const k of pair){
  eaves(g,k*6.44,5.9,0,5.89,2.45,1.27,'hip',1);
  g.box(k*6.05,5.16,0,3.6,.68,.32,wall);
  g.box(k*6.05,4.51,0,3.62,.23,.51,grey);
 }
 g.box(0,6.51,0,8.2,1.32,.56,wall);
 plate(g,0,6.54,.32,3.38,1.19,'龍華',0,dark,wall);
 plate(g,0,6.54,-.32,3.38,1.19,'古剎',pi,dark,wall);
 eaves(g,0,7.61,0,10.44,3.92,2.1,'imperial',2);
 for(const k of pair){
  g.cyl(8.1*k,.35,-.2,.97,.7,stone,'paint',8);
  g.cyl(8.1*k,.78,-.2,1.14,.21,wall,'paint',8);
  g.cyl(8.1*k,.897,-.2,.831,.03,black,'paint',8);
 }
}
function bridge(h){
 for(let j=0;j<22;j++){
  const z=-23-j,y=templeFloor(0,z),Y=templeFloor(0,z-1);
  h.quad([-3.69,y,z],[3.69,y,z],[3.69,Y,z-1],[-3.69,Y,z-1],j%3?0xb1a58e:0xb6ac95,'paving');
  for(const s of pair){
   const x=s*3.67;
   h.quad([x,y,z],[x,Y,z-1],[x,-.6,z-1],[x,-.6,z],grey);
   for(const k of [.18,.62,1.03])h.rod([x,y+k,z],[x,Y+k,z-1],.087,wall);
   if(!(j%2)){
    h.box(x,y+.55,z,.32,1.35,.319,stone);
    h.ball(x,y+1.26,z,.224,.242,.224,wall);
   }
  }
 }
}
function forecourt(h,night){
 h.quad([-83,.016,27],[70,.016,27],[70,.016,-22.99],[-83,.016,-22.99],0xb9ac91,'paving');
 h.box(0,-.053,-125,95,.96,150,stone);
 h.quad([-47,.616,-50],[47,.616,-50],[47,.616,-200],[-47,.616,-200],0xbeaf93,'paving');
 for(let i=0;i<5;i++)h.box(0,-.102+.12*i,-45-(i+.5)/1.24,15,.24,1/1.24,wall);
 h.box(0,.498,-49.516,15,.24,.968,wall);
 for(let s of pair){
  for(const z of [-23,-45]){
   h.box(s*25.25,.27,z,42.76,.53,.472,stone);
   for(let k=0;k<18;k++)h.box(s*(4.08+2.49*k),.75,z,.19,.81,.19,grey);
   h.box(s*25.25,1.08,z,42.76,.1,.151,grey);
  }
  for(let i=0;i<4;i++)h.box(s*(8.19+i*2.86),.013,-7.55,2.63,.051,12.34,0x87785d);
  h.box(s*31.78,.386,-47.68,32.46,.45,4.621,wall);
 }
 bridge(h);gateFrame(h,11,11);
 const z=-99;
 h.cyl(0,1.02,z,1.12,.83,stone,'paint',8,.85);
 h.cyl(0,1.89,z,.67,.93,0x4e5944,'paint',16,1.15);
 h.cyl(0,2.34,z,1.26,.13,brass);h.cyl(0,2.423,z,1.107,.046,dark);
 for(let i=0;i<16;i++){
  const x=.733*Math.cos(7*i),a=z+.707*Math.sin(7*i),y=2.99+.14*Math.sin(4*i);
  h.rod([x,2.44,a],[x*1.18,y,a],.017,wood,'paint',4);
  h.ball(x*1.18,y,a,.028,.042,.028,night?0xff9339:clay,'glow',5);
 }
}
function altar(h,x,z,s){
 const f=(a,b,c,d,e,g,t=gold)=>h.ball(x+a*s,1.41+b*s,z+c*s,d*s,e*s,g*s,t);
 h.box(x,1.83,z,3.72*s,.9,2.61*s,dark);
 h.cyl(x,2.41,z,1.48*s,.33,clay,'paint',12,1.62*s);
 for(let i=0;i<18;i++){
  const a=i*pi/9;
  h.ball(x+1.44*s*Math.cos(a),2.61,z+1.12*s*Math.sin(a),.246*s,.342,.24*s,brass);
 }
 h.rod([x,1.41+4.11*s,z-.87*s],[x,1.41+4.11*s,z-.68*s],2.15*s,brass,'paint',32);
 h.rod([x,1.41+4.11*s,z-.675*s],[x,1.41+4.11*s,z-.65*s],1.94*s,0x7f3325,'paint',32);
 f(0,2.3,.32,1.52,.51,.82);f(0,3.09,0,.95,1.32,.63);
 f(0,4.87,0,.673,.86,.635);f(0,5.35,-.053,.731,.521,.66,0x332c26);f(0,5.84,0,.261,.213,.24,dark);
 f(0,4.75,.582,.086,.137,.117);f(0,4.51,.568,.133,.027,.057,0x9c4421);
 for(const k of pair){
  f(.254*k,4.9,.58,.125,.025,.043,0x5b3d27);f(k*.684,4.69,0,.116,.321,.22);
  f(k*.911,3.28,0,.447,.913,.478,0xd98530);f(k*.741,2.78,.46,.593,.311,.429);
 }
 f(0,2.72,.69,.455,.211,.234);
}

function sanctum(h,kind,w,d,r,night){
 const chief=kind==='buddha',name={gate:'龍華古寺',kings:'天王殿',buddha:'大雄寶殿',saints:'三聖殿'}[kind];
 const y=chief?1.428:.618,n=chief?7:5,t=d/2,a=w*.5,top=r*.584;
 if(chief){
  h.box(0,.984,0,w+.52,.842,d+.42,stone);
  h.quad([-17.9,y,t],[17.9,y,t],[17.9,y,-t],[-17.9,y,-t],0xc6bba2,'paving');
  for(const s of pair)for(let i=0;i<6;i++)h.box(0,.537+.162*i,s*(15-(i+.5)/1.28),35.8,.162,1/1.28,wall);
  for(const s of pair)h.box(0,1.347,s*10.146,35.8,.162,.333,stone);
  eaves(h,0,top+.38,0,w+3,d+3,2.09,'imperial',2);
  h.box(0,top+1.78,0,w*.781,3.28,d*.776,ochre);
  for(let j=-4;j<=4;j++)gridWindow(h,j*2.78,top+2.81,d*.39,1.81,1.16,night);
 }
 eaves(h,0,chief?top+3.72:top,0,chief?w*.91:w+2.37,chief?d-.25:d+2.43,chief?3.66:r-top-1,'imperial',2);
 h.box(0,top-.08,0,w,.31,d,0x714634);
 for(const k of pair){
  h.box(k*(a-.43),(y+top)/2,0,.4,top-y,d-1.67,ochre);
  h.box(0,top-.46,k*(t-.98),w+.24,.92,.68,teal);
  h.box(0,top-.97,k*(t-.96),w,.128,.61,gold);
  for(let j=0;j<=n;j++){
   const u=(j/n-.5)*(w-1.63);
   column(h,u,y,k*(t-.98),top-y-.2,red);
   if(k>0){
    h.box(u,top-.63,0,.34,.48,d-1,red);
    for(let i=0;i<5;i++)h.box(u,top-.37,1.47*(i-2),.808,.213,.783,brass);
   }
   if(j===n||j===(n-1)/2||chief&&(j===0||j===n-1))continue;
   const x=u+(w-1.63)/(2*n);
   gridWindow(h,x,(y+top-.88)/2,k*(t-1.42),(w-1.63)/n-.19,top-y-1.23,night&&k<0,2);
   h.box(x,y+.82,k*(t-1.366),(w-1.63)/n-.19,1.57,.26,red);
  }
  for(let j=0;j<4;j++)column(h,k*(a-1.21),y,(j-1.5)*d*.206,top-y-.36);
  if(chief)column(h,k*9.66,y,-1.9,top-y-.36);
  lamp(h,k*3.63,top-2.91,t-.43,night,.51);
  lamp(h,k*3.58,top-2.75,-t+1.56,night,.489);
 }
 plaque(h,0,top-1.44,t-.517,name,chief?6.41:4.91,chief?1.61:1.16);
 if(chief||kind==='saints'){
  h.box(0,(y+top)/2,-t+1.51,w-1.2,top-y,.25,red);
  altar(h,0,-4.29,chief?1.16:.83);
  for(const s of pair)altar(h,s*5.97,-3.94,chief?.924:.79);
  h.box(0,1.694,-1.32,17.34,1.36,1.22,dark);
  for(let j=-4;j<=4;j++){
   h.cyl(j*1.81,2.76,-1.4,.148,.811,red);
   h.ball(j*1.81,3.26,-1.4,.062,.187,.061,0xffd678,'glow');
  }
  for(let j=-5;j<=5;j++)h.cyl(j*1.32,y+.14,2.29,.485,.264,ochre);
 }
}
function flank(h,s,w,d,H,night){
 if(s==='screen'){
  h.box(0,1.97,0,w,2.82,.57,wall);
  h.box(0,3.377,0,w+.15,.239,.83,slate);return;
 }
 const bell=s==='bell'||s==='drum';
 const y=.618,t=d/2;
 const roof=H-(bell?4.32:2.76);
 if(bell){
  eaves(h,0,6.82,0,w+2.3,d+2,2.7,'imperial',1);
  h.box(0,6.6,0,w,.46,d,timber);
  for(const k of pair)for(const j of pair)column(h,(w*.5-1.18)*k,6.68,(t-1.18)*j,roof-6.73);
  h.box(0,roof-.264,0,w-.83,.51,.6,red);
  h.cyl(0,roof-.91,0,.14,1.89,brass);
  if(s==='bell'){
   h.cyl(0,9,0,1.43,2.51,0x645437,'paint',24,.977);
   for(let i=0;i<3;i++)h.cyl(0,7.77+.43*i,0,1.54-i*.089,.155,brass);
   h.ball(0,10.44,0,.992,.51,.994,brass);
   h.rod([-3.45,8.65,1.47],[3.4,8.65,1.47],.23,wood);
  }else h.rod([0,8.71,-1.09],[0,8.71,1.09],1.55,clay,'paint',20);
  balustrade(h,0,6.85,t-.71,w-1,red);
 }
 const top=bell?6.5:roof;
 h.box(0,(y+top)/2,0,w-1.57,top-y,d-.81,ochre);
 if(s==='sutras'){
  eaves(h,0,6,.02,w+2,d+2,2.78,'hip',2);
  for(let j=-4;j<=4;j++)gridWindow(h,j*3.81,9.2,t-.364,2.56,3,night);
  plaque(h,0,5.54,t+.11,'藏經樓',5,.923);
 }
 for(let j=0;j<Math.floor(w/3.5);j++){
  const n=Math.floor(w/3.5);
  gridWindow(h,(j+.5-n/2)*(w-1.2)/n,3.14,t-.375,(w-3.1)/n,3.24,night&&j%4===0);
 }
 for(const k of pair)for(let z=2.43-t;z<t-1.1;z+=3.7){
  const a=local(h,k*(w/2-.77),z,k*pi*.5);
  gridWindow(a,0,2.7,0,2.37,2.67,night&&Math.cos(z)>.71);
 }
 if(w<d*.63)eaves(local(h,0,0,pi/2),0,roof,0,d+1.74,w+1.36,2.04,'hip',0);
 else eaves(h,0,roof,0,w+1.32,d+1.36,bell?3.46:2.03,bell?'imperial':'hip',bell?2:1);
}
export function monastery(h,night){
 forecourt(h,night);
 for(const [s,x,z,w,d,height]of halls){
  const g=local(h,x,z);
  if(['gate','kings','buddha','saints'].includes(s))sanctum(g,s,w,d,height,night);
  else flank(g,s,w,d,height,night);
 }
}
export function fair(h,night){
 const trades=['香燭','花木','茶攤','糕團','春茶','花市','糖果','麵食'];
 for(const [j,u] of booths.entries()){
  const g=local(h,u,14),cloth=[0xb5976d,0x476358,0x8f6146,0xaaa185][j%4];
  for(const s of pair)for(const k of pair)g.cyl(s*2.72,1.42,k*1.92,.057,2.84,timber);
  for(const s of pair){
   g.rod([-2.89,2.85,s*1.92],[2.89,2.85,s*1.92],.063,dark);
   g.quad([-3.09,2.66,s*2.37],[3.09,2.66,s*2.37],[3.09,3.69,0],[-3.09,3.69,0],cloth);
   g.box(0,2.53,s*2.37,6.18,.27,.066,cloth);
   g.box(1.68*s,.36,1.29,.124,.813,1.07,timber);
  }
  g.box(0,.82,1.29,4.449,.133,1.23,timber);
  plaque(g,.23,2.53,2.45,trades[j%8],1.78,.497);
  lamp(g,-2.04,2.02,2.25,night,.24);
  for(let k=-2;k<=2;k++){
   const x=.823*k,c=[0x537536,0x3e6747,0xbb774b,0xc58065,0xcda46b][k+2];
   g.cyl(x,1.012,1.37,.212,.251,clay,'paint',10,.305);
   if(j%4===1){
    g.ball(x,1.371,1.37,.383,.421,.348,leaf);
    for(let i=0;i<8;i++)g.ball(x+.29*Math.cos(i),1.517+(i%3)*.099,1.39+.28*Math.sin(i),.111,.12,.122,i%3?0xf1a597:wall);
   }else if(j%4===0){
    for(let i=0;i<6;i++)g.cyl(x+.052*(i-2),1.5,1.4,.022,.86,i%2?red:brass,'paint',6);
   }else for(let i=0;i<6;i++)g.ball(x+.19*Math.cos(i),1.18,1.37+.19*Math.sin(i),.102,.123,.101,j%2?light:c);
  }
 }
 for(const [j,x] of townHouses.entries()){
  const g=local(h,x,46,pi);
  g.box(0,3.54,0,13.7,7.12,13,j%3===0?0xc2b294:0xbcb19b);
  eaves(g,0,7.15,0,14.11,13.73,2.23,'gable',0);
  for(let i=-2;i<=2;i++){
   gridWindow(g,i*2.429,5.42,6.51,2.07,2.21,night&&i===j%4-2,2);
   gridWindow(g,i*2.429,1.58,6.52,2.29,3.16,night,2);
   g.box(i*2.43,.51,6.67,2.38,.97,.2,dark);
  }
  g.box(0,3.27,6.81,13.47,.199,2.35,timber);
  plaque(g,0,3.86,6.825,['茶樓','南貨','客棧','點心','香燭','酒樓','糕餅','飯店','茶室'][j],4.04,.775);
  for(const k of pair)lamp(g,k*4.33,2.73,7.29,night,.273);
 }
}

