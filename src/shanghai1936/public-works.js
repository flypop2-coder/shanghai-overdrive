import * as T from 'three';
import {Part} from './era-vehicles.js';
import {random} from './network.js';

// The clock, terraces and wharves are modelled interpretations. Reference views:
// https://www.shda.gov.cn/archives/gdxw/202601/t20260119_76428.html
// https://www.hpcbristol.sjtu.edu.cn/visual/JM-s47
// https://www.thepaper.cn/newsDetail_forward_16019269
// https://www.thepaper.cn/newsDetail_forward_7002881
const bronze=0x324d47,limestone=0xd3c2a1,ashlar=0xa5987e,cast=0x283434,
 roof=0x504d46,brick=0x944934,wood=0x7a5036,iron=0x353633,windowBlue=0x38434a;
const sides=[1,-1],tau=Math.PI*2;
function place(parent,part,name,x,z,angle=0){
 const o=part.attach(parent);o.position.set(x,0,z);o.rotation.y=angle;o.name=name;
 return o;
}
function signal(parent){
 const b=new Part(),white=0xe0d3bb;
 b.box(0,3,0,8,6,12,white);
 for(const s of sides)for(let i=-2;i<=2;i++)b.box(4.02*s,3,i*2.05,.14,2.7,1.18,windowBlue);
 b.box(0,6.2,0,9,.41,13,ashlar);
 b.rod([0,5,0],[0,19,0],2.92,limestone,2.1,8);
 b.rod([0,18.85,0],[0,19.4,0],2.75,white,3.8,12);
 b.rod([0,19.4,0],[0,22.1,0],3.27,cast,3.26,12);
 b.rod([0,22.1,0],[0,24.3,0],3.83,bronze,1,12);
 for(let i=0;i<12;i++){
  const x=3.31*Math.cos(i*tau/12),z=3.31*Math.sin(i*tau/12);
  b.rod([x,19.45,z],[x,22,z],.14,white);
 }
 b.rod([0,23,0],[0,37,0],.186,iron,.104);
 for(const y of [27,30,35])b.rod([-4,y,0],[4,y,0],.09,cast);
 for(const s of sides)b.rod([0,36,0],[s*3.9,27,0],.038,cast);
 b.ball(0,32,0,.87,.87,.87,0x472b26);
 place(parent,b,'外滩信号台',-806,-1032,-.64);
}
function piers(parent){
 const r=random(923);
 const boxes=new Part();
 for(const [x,z,a]of [[-950,-1675,1.55],[-933,-1399,1.78],[-842,-1174,2],[-738,-979,2.21],[105,-161,2.31],[474,303,2.63]]){
  const pier=new Part();
  pier.box(0,.18,10,6,.45,38,wood);
  for(let i=-3;i<15;i++)pier.box(0,.437,i*2,6,.065,.144,iron);
  pier.box(0,.39,30,28,.73,9,wood);
  for(let j=-6;j<=6;j++){
   pier.rod([j*2,0,35],[j*2,1.45,35],.215,cast);
   if(j%2===0)pier.rod([j*2,.63,26],[j*2,4.17,26],.108,wood);
  }
  for(const s of sides)pier.quad([-13.5,4.12,29+s*4],[13.5,4.12,29+s*4],[13.5,5.87,29],[-13.5,5.87,29],roof);
  for(let i=0;i<8;i++){
   const y=i*.18;
   pier.box(0,.36+y,-13.5,13.2,.18,13.5-i*.68,ashlar);
  }
  place(parent,pier,'黄浦江客运码头',x,z,a);
  for(let i=0;i<12;i++){
   const X=x-Math.sin(a)*(13+r()*9)+Math.cos(a)*(-10+r()*20);
   const Z=z-Math.cos(a)*(13+r()*9)-Math.sin(a)*(-10+r()*20);
   const h=.7+r()*1.55;
   boxes.box(X,h*.5,Z,1.55,h,1.15,r()<.5?wood:0x92724d);
   for(const dy of [.16,h-.16])boxes.box(X,dy,Z,1.63,.065,1.24,iron);
  }
 }
 place(parent,boxes,'沿江栈货',0,0);
}
export function publicWorks(scene,night){
 const root=new T.Group();
 signal(root);piers(root);
 scene.add(root);
}

// Hongkew shoreline cargo sheds, timber stages and steam derricks. Addresses
// are registered to the historical POIs. Equipment and bays are illustrative.
// https://hkda.shhk.gov.cn/hkda/hkfz/010001/20260430/2d2cf47c-d906-4648-80bd-d948f25744f3.html
export function cargoWharves(scene,docks){
 const r=random(1932);
 for(const a of docks){
  const b=new Part(),W=a.w*.5,F=a.d*.5;
  b.box(0,.11,3,a.w,.5,a.d+7,0x92816b);
  for(let k=0;k<3;k++){
   const w=a.w*.281,x=(k-1)*a.w*.316,h=7+r()*3;
   b.box(x,h/2+.36,-F*.29,w,h,F*1.17,k%2?0x86604d:brick);
   for(const s of sides){
    b.quad([x-w*.52,h+.37,F*(-.29+s*.62)],[x+w*.52,h+.37,F*(-.29+s*.62)],
     [x+w*.52,h+2.75,-F*.29],[x-w*.52,h+2.75,-F*.29],roof);
    b.tri([x+s*w/2,h+.34,F*(-.29+.585)],[x+s*w/2,h+.34,F*(-.29-.585)],[x+s*w/2,h+2.74,-F*.29],brick);
    for(let z of [-F*.875,F*.295]){
     b.box(x+s*w*.22,2.7,z,w*.31,4.85,.22,cast);
     b.box(x+s*w*.22,5.35,z,w*.36,.33,.46,ashlar);
     b.box(x+s*w*.22,h-.24,z,w*.35,1.15,.26,windowBlue);
    }
   }
   for(let j=0;j<9;j++){
    const X=x+(r()-.5)*w*.87,Z=F*(.44+r()*.45),H=1+r()*1.25;
    b.box(X,H/2+.38,Z,1.84,H,1.23,j%2?wood:0xbd9159);
    for(let v of [-.41,.41])b.box(X,H/2+.38+v*H,Z,1.87,.067,1.26,iron);
   }
  }
  for(const s of sides){
   const x=s*W*.55,z=F+10;
   b.box(x,.48,z,W*.65,.5,22,wood);
   for(let j=0;j<9;j++){
    const u=x+(j-4)*W*.078;
    for(let d of [-7,9])b.rod([u,-.36,z+d],[u,1.32,z+d],.32,cast);
   }
   const foot=[x,3,z-5],top=[x,14,z-5],tip=[x+s*6,16,z+10.5];
   b.rod([x,.6,z-5],foot,2.1,cast,1.35,10);b.rod(foot,top,.32,iron,.17);
   b.box(x,4.23,z-6,3.27,2.51,3.1,wood);b.box(x,5.61,z-6,3.59,.29,3.53,roof);
   b.rod(top,tip,.058,iron);b.rod(tip,[tip[0],6,tip[2]],.052,iron);
   b.rod([tip[0],6,tip[2]],[tip[0],5.4,tip[2]],.26,cast);
   for(let j of [-1,1])b.rod([x+j*1.42,4,z-4],tip,.16,cast,.094);
   b.rod(top,[x,3,z-10],.12,iron);
  }
  place(scene,b,a.name,a.x,a.z,a.angle);
 }
}
