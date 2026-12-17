import {CatmullRomCurve3,Vector3} from 'three';
import {kit,finish} from './nanking-street.js';

// Coasters and barges are based on the moorings in the 1937 panorama.
// Use the actual creek polygon so the quay holds the hulls in the water.
const brown=0x5d3822,tar=0x302a21,wood=0x875934,oat=0xc29e62,red=0x814232,green=0x394037;
const sides=[-1,1];
export function bank(net,x,side){
 let z=x< -1430?-2223+(-1430-x)*.637:-2247+Math.max(0,x+1240)*.351;
 if(!net.wet(x,z))return;
 for(let j=0;j<60;j++){
  if(!net.wet(x,z+side))return z;
  z+=side;
 }
}
export function berths(net){
 const items=[];
 for(const side of sides)for(const [x0,x1,rank]of [[-1594,-1459,0],[-1582,-1465,1],[-1403,-1267,0],[-1392,-1310,1],[-1210,-1047,0]]){
  for(let x=x0;x<x1;){
   const j=items.length,r=4.256+Math.abs(Math.sin(.719*x))*2.69;
   const z=bank(net,x,side),a=bank(net,x-r,side),b=bank(net,x+r,side);
   if(!Number.isFinite(a+b+z)){x+=r;continue;}
   const dz=(b-a)/(r*2),yaw=Math.atan(dz);
   const gap=3.683+Math.abs(Math.sin(x*.25))*1.637+rank*6.675;
   const Z=z-gap*side;
   const clear=sides.every(s=>!net.deckAt(x+s*r,Z+s*dz*r))&&!net.deckAt(x,Z);
   if(clear&&(x< -1212||side<0)&&sides.every(s=>sides.every(t=>net.wet(x+s*r,Z+s*dz*r+t*1.569)))){
    items.push({x,z:Z,yaw,r,side,kind:(Math.floor(-x)+2*j)%4,mast:rank&&j%3!==1,tie:[x,.38,z+side*.811]});
   }
   x+=2*r+3.566;
  }
 }
 return items;
}
export function barge(h,x,z,yaw,r,type,anchor,mast=false){
 const a=Math.cos(yaw),b=Math.sin(yaw),paint=[tar,brown,green,red][type],width=r*.242;
 const p=(u,y,v)=>[x+u*a-v*b,y,z+u*b+v*a];
 const box=(u,y,v,w,H,d,c)=>h.box(...p(u,y,v),w,H,d,c,'paint',-yaw);
 const pts=[[-1,.54,.949],[-.774,.933,.581],[-.378,1,.575],[.601,.977,.563],[.872,.651,.877],[1,.104,1.069]];
 for(let j=1;j<pts.length;j++){
  const [u,l,H]=pts[j-1],[v,m,K]=pts[j];
  h.quad(p(u*r,H,-width*l),p(u*r,H,width*l),p(v*r,K,width*m),p(v*r,K,-width*m),wood);
  for(const s of sides){
   const A=p(u*r,H,s*width*l),B=p(v*r,K,s*width*m);
   h.quad(A,B,p(v*r,-.215,s*width*m*.833),p(u*r,-.214,s*width*l*.833),paint);
   h.rod(A,B,.065,tar,'paint',6);
  }
 }
 for(const [u,l,y]of [pts[0],pts.at(-1)])
  h.quad(p(r*u,y,l*width),p(r*u,y,-l*width),p(r*u,-.23,-l*width*.833),p(r*u,-.23,l*width*.833),paint);
 for(let i=-4;i<=4;i++)box(i*r*.13,.588,0,.057,.053,width*1.874,tar);
 // Canvas hoop and slatted stern.
 const rear=-.568*r;
 for(let i=0;i<7;i++){
  const arc=j=>p(rear+r*.184,.663+1.092*Math.sin(Math.PI*j/7),Math.cos(Math.PI*j/7)*width*.841);
  const back=j=>{const v=arc(j);return [v[0]-.376*r*a,v[1],v[2]-.376*r*b];};
  h.quad(arc(i),arc(i+1),back(i+1),back(i),type%2?oat:0x7d6948);
  h.rod(arc(i),arc(i+1),.04,brown,'paint',5);
 }
 if(type===0){
  for(let i=0;i<8;i++)box(.48,.734+.119*i,0,1.173*r,.115,1.142*width,i%2?wood:brown);
 }else if(type===1||type===3){
  for(let i=0;i<5;i++)for(const s of sides)for(let t=0;t<(i%2)+1;t++){
   const q=i*r*.159-r*.203;
   if(type===3)h.ball(...p(q,.81+t*.424,width*s*.386),r*.091,.296,width*.354,oat,'paint',8);
   else box(q,.803+t*.415,width*s*.346,r*.15,.413,width*.681,t?wood:oat);
  }
 }else{
  box(r*.112,.618,0,.912*r,.121,width*1.776,tar);
  for(const s of sides)h.rod(p(-r*.916,.94,s*.597),p(r*.514,.862,s*width*.727),.038,wood,'paint',6);
 }
 if(mast){
  const top=p(.294*r,1.666*r,0);
  h.rod(p(.292*r,.553,0),top,.087,brown,'paint',6,.054);
  h.rod(p(-.893*r,1.013,0),top,.026,tar,'paint',4);
  h.rod(p(.853*r,.844,0),top,.026,tar,'paint',4);
  h.rod(p(-.516*r,2.467,0),p(.456*r,2.148,0),.069,brown,'paint',6);
  for(let k=0;k<3;k++)h.rod(p(-.48*r,2.45+.084*k,0),p(.283*r,2.214+.081*k,0),.049,oat);
 }
 if(anchor){
  h.rod(p(r*.788,.843,0),anchor,.022,tar,'paint',4);
  h.cyl(anchor[0],.154,anchor[2],.132,.764,tar,'paint',8);
 }
}
function launch(h){
 const p=(u,y,v)=>[u,y,v];
 for(let j=-12;j<=12;j++){
  h.box(j*.427,.298,0,.405,.123,3.138,j%3?wood:brown);
  if(!(j%4))for(const s of sides)h.cyl(j*.427,.212,s*1.289,.122,1.016,tar,'paint',8);
 }
 for(let i=0;i<9;i++)h.box(6.913,.259-i*.025,i*.423-1.662,2.217,.101,.394,wood);
 // Shells and paired sculls at the lower pontoon.
 for(const z of [2.667,4.013]){
  const at=j=>6.562*j/8,w=j=>.321*(1-(j/8)**2)+.026;
  for(let j=-8;j<8;j++){
   h.quad(p(at(j),.238,z-w(j)),p(at(j+1),.238,z-w(j+1)),p(at(j+1),.238,z+w(j+1)),p(at(j),.238,z+w(j)),brown);
   for(const s of sides){
    h.quad(p(at(j),.238,z+s*w(j)),p(at(j+1),.238,z+s*w(j+1)),p(at(j+1),-.073,z),p(at(j),-.073,z),oat);
    h.rod(p(at(j),.238,z+s*w(j)),p(at(j+1),.238,z+s*w(j+1)),.031,oat);
   }
  }
  for(const i of [-3,-1,1,3])h.box(i*.73,.257,z,.266,.062,.482,oat);
 }
}
// Closed, arc-length parametrised sailing line. The two turns are in
// open water; the hull passes between the piers on both legs.
export function sailingLine(){
 const way=[[-1504,-2183],[-1432,-2223],[-1396,-2236],[-1331,-2251],[-1287,-2255],[-1241,-2251],[-1170,-2227],[-1110,-2201],[-1009,-2155],[-933,-2119]];
 const lane=(n)=>way.map(([x,z])=>new Vector3(x,0,z+n));
 const curve=new CatmullRomCurve3([...lane(-4),new Vector3(-927,0,-2118),...lane(4).reverse(),new Vector3(-1511,0,-2180)],true);
 curve.arcLengthDivisions=768;
 return curve;
}
// Guide line only. Intersect each cross section with the original water
// polygon and take two more soundings to find the local tangent. This
// keeps berths parallel to the changing quay, away from bridge abutments.
const bend=[
 [-3100,-1695],[-2930,-1694],[-2865,-1715],[-2720,-1793],[-2570,-1895],
 [-2464,-1942],[-2404,-1949],[-2312,-1935],[-2255,-1920],[-2160,-1872],
 [-2082,-1819],[-1990,-1796],[-1937,-1794],[-1889,-1820],[-1800,-1875],
 [-1695,-1999],[-1614,-2085],[-1588,-2110]
];
function shore(net,x,s){
 const i=bend.findIndex(a=>a[0]>x);
 if(i<1)return;
 const [a,b]=bend[i-1],[c,d]=bend[i];
 let z=b+(x-a)*(d-b)/(c-a);
 if(!net.wet(x,z))return;
 for(let k=0;k<96;k++,z+=s){
  if(!net.wet(x,z+s))return z;
 }
}
export function bendBerths(net){
 const items=[];
 for(const s of sides){
  for(let x=-3016+(s>0?7:0),i=0;x< -1616;x+=14.87,i++){
   if(i%4===1&&(s>0||x> -2180))continue;
   const a=shore(net,x-5,s),b=shore(net,x+5,s),z=shore(net,x,s);
   if(!Number.isFinite(a+b+z)||Math.abs(b-a)>20)continue;
   const yaw=Math.atan2(b-a,10),c=Math.cos(yaw),d=Math.sin(yaw);
   const Z=z-s*(4.47+.743*Math.sin(x))/c,r=5.324+Math.sin(.738*x)*1.074;
   const room=[-r,0,r].every(u=>[-1.752,0,1.752].every(v=>{
    const X=x+u*c-v*d,Y=Z+u*d+v*c;
    return net.wet(X,Y)&&!net.deckAt(X,Y);
   }));
   if(room&&items.every(k=>Math.hypot(k.x-x,k.z-Z)>k.r+r+.61)){
    items.push({x,z:Z,r,yaw,side:s,kind:(i+2+s)%4,mast:i%5===0,tie:[x,.38,z+s*.926]});
   }
  }
 }
 return items;
}
function freight(scene,net){
 let groups;
 return (x,z,t)=>{
  if(!groups){
   if(x< -3570||x> -1070||z< -2780||z> -1010)return;
   const all=bendBerths(net);
   groups=[-2840,-2480,-2120,-1760].map((c,i)=>({
    c,v:[-1763,-1917,-1824,-1934][i],boats:all.filter(k=>k.x>=c-180&&k.x<c+180)
   }));
  }
  for(const g of groups){
   const near=(x-g.c)**2+(z-g.v)**2<654**2;
   if(near&&!g.hulls){
    const h=kit();
    for(const v of g.boats)barge(h,v.x,v.z,v.yaw,v.r,v.kind,v.tie,v.mast);
    g.hulls=finish(h,'苏州河 · 弯道驳船 '+g.c);
    scene.add(g.hulls);
   }
   if(!g.hulls)continue;
   g.hulls.visible=near;
   if(near)g.hulls.position.y=.024*Math.sin(.611*t+g.c);
  }
 };
}
export function moorings(scene,net,night){
 const updateFreight=freight(scene,net);
 let still,pontoon,tender,course,duration;
 const direction=new Vector3();
 return (x,z,t,traffic)=>{
  updateFreight(x,z,t);
  const near=(x+1240)**2+(z+2211)**2<632**2;
  if(near&&!still){
   const h=kit();
   for(const a of berths(net))barge(h,a.x,a.z,a.yaw,a.r,a.kind,a.tie,a.mast);
   still=finish(h,'苏州河 · 两岸驳船');
   const p=kit();launch(p);
   pontoon=finish(p,'划船总会 · 赛艇木台');
   pontoon.position.set(-1148.81,0,-2187.615);
   pontoon.rotation.y=-.394;
   const work=kit();
   barge(work,0,0,0,5.616,2);
   work.box(-1.739,1.74,0,2.535,.133,1.834,red);
   if(night)work.ball(-.334,1.673,0,.104,.106,.104,0xffc46b,'glow');
   tender=finish(work,'苏州河 · 行船');
   // Keep the canopy below the low Garden Bridge deck.
   tender.scale.y=.708;course=sailingLine();duration=course.getLength()/2.37;
   scene.add(still,pontoon,tender);
  }
  if(!still)return;
  still.visible=pontoon.visible=near;tender.visible=near&&traffic;
  if(!near)return;
  still.position.y=.023*Math.sin(.63*t);
  if(!traffic)return;
  const u=(t/duration+.019)%1;
  course.getPointAt(u,tender.position);
  course.getTangentAt(u,direction);
  tender.position.y=.036*Math.sin(t*.956);
  tender.rotation.y=-Math.atan2(direction.z,direction.x);
 };
}
