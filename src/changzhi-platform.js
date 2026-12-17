import {changzhiWay} from './changzhi-road.js';
import {roadName} from './lujiazui-footway.js';
import {axis} from './river-culture-sites.js';
import {frame,pt} from './pujiang-detail.js';
import {linear} from './city-geometry.js';

const busWay=changzhiWay(53672154);
export const cruisePlatform={point:[-352.57,-2864.528],way:53672154,node:5725351721,
  name:'东长治路旅顺路',routes:[['22','闵行路长治路'],['868','中山东二路新开河路'],['934','普安路延安东路']]};
const metal=0x40474a,silver=0xa8aeab,cream=0xe5e2cf,ink=0x243034,teal=0x107e70;
function busRow(g,index){
  const [name,last]=cruisePlatform.routes[index];
  g.font='bold 138px Helvetica,Arial,sans-serif';g.textBaseline='middle';g.textAlign='center';
  g.fillStyle='#e9ebe6';g.fillRect(0,0,1024,256);
  g.fillStyle=['#0a7156','#32608c','#a24031'][index];
  g.fillRect(16,12,291,161);g.fillRect(36,198,952,11);
  g.fillStyle='#fff';g.fillText(name,156,99);
  g.fillStyle='#16252c';g.font='bold 70px "PingFang SC",system-ui,sans-serif';
  g.fillText('往 '+last,661,96,638);
  const links=[1,4,5][index];
  for(let i=0;i<=links;i++){
    g.beginPath();g.arc(46+i*930/links,204,i?13:18,0,Math.PI*2);g.fill();
  }
}
export const busCaptions=['东长治路旅顺路','东长治路　E. CHANGZHI RD.',
  ...cruisePlatform.routes.map((_,i)=>g=>busRow(g,i)),'北 外 滩','国际客运中心站','礼让行人','非机动车停放区'];

const kerb=(s,d)=>busWay.at(s,busWay.section(s).right+d);
const bike=(s,d=0)=>busWay.at(s,busWay.section(s).cycle.offset+d);
const walk=(s,d=0)=>busWay.at(s,busWay.section(s).cycle.right+d);
const slope=(s,d)=>.167+.015*Math.max(0,busWay.section(s).cycle.left-busWay.section(s).right-d);

// A broad boarding island, separate from the waiting shelter. On the
// upgraded stop the red cycle track passes between the two at low grade.
function platform({k}){
  const markings=[276.46,288.87,303.61,328.42];
  for(let s=253;s<380;s++){
    const t=s+1,mark=s>=264&&s<370;
    const nose=(s,v)=>pt(kerb(s,v),slope(s,v));
    const toEdge=s=>busWay.section(s).cycle.left-busWay.section(s).right;
    k.deck.quad(nose(s,.01),nose(t,.01),nose(t,toEdge(t)),nose(s,toEdge(s)),linear(0xe0d9c8));
    k.face(k.solid,kerb(s,.015),kerb(t,.015),.068,slope(s,.012)-.068,0xa79e89);
    // Use an unjointed, muted red finish on the bicycle track. The
    // underlying paving continues to supply the walkable grade.
    k.floor([bike(s,-1.43),bike(s,1.43),bike(t,1.43),bike(t,-1.43)],
      .168,mark?0xa6473c:0x636262,k.solid);
    k.beam(bike(s,-1.44),bike(t,-1.44),.166,.098,.018,0xe8dcc1);
    k.beam(bike(s,1.46),bike(t,1.46),.131,.172,markings.some(q=>Math.abs(s+.5-q)<1.72)?.048:.132,
      s%4<2?0xe7b537:0x353b3a);
  }
  for(const s of markings){
    for(let i=-3;i<=3;i++){
      const d=i*.403;
      k.floor([bike(s-1.26,d-.108),bike(s+1.26,d-.108),bike(s+1.26,d+.108),bike(s-1.26,d+.108)],
        .179,0xe8e6d7,k.solid);
    }
    for(const q of [s-1.54,s+1.54]){
      const p=walk(q,.323);
      k.tube(p,p,.15,1.005,.058,silver);
      k.tube(p,p,.801,.902,.061,0xe7bb4e);
    }
    for(const v of [0,1])k.beam(kerb(s-1.4,1.93+v*.205),kerb(s+1.4,1.93+v*.205),.19,.167,.027,0xccad69);
  }
  for(const s of [270.8,312.64,359.27]){
    for(const v of [-1,1]){
      k.beam(bike(s,v*.23),bike(s+1.4,v*.23),.172,.041,.006,cream);
      k.beam(bike(s+1.3,v*.37),bike(s+1.72),.172,.09,.006,cream);
    }
  }
}

function infoBoard({k,walls}){
  const c=cruisePlatform.point,{s}=busWay.closest(...c),{dx,dz}=busWay.frame(s);
  const f=axis(...c,dx,dz);
  for(const u of [-.69,.69]){
    const p=f(u,0);
    k.tube(p,p,.15,3.28,.054,metal);
    k.tube(p,p,.16,.38,.098,silver);
  }
  k.beam(f(-.793,0),f(.793,0),.76,.19,2.41,metal);
  for(const side of [-1,1]){
    const a=(u,v=.115)=>f(u*side,v*side);
    k.face(k.solid,a(-.747),a(.747),.775,2.34,cream);
    k.face(k.solid,a(-.747,.122),a(.747,.122),2.71,.42,teal);
    k.sign(a(-.677,.136),a(.677,.136),2.799,.208,11);
    for(let j=0;j<3;j++)k.sign(a(-.707,.132),a(.707,.132),2.19-j*.564,.399,13+j);
  }
  walls.push({ring:f.rect(-.796,-.101,.796,.101),base:.16,height:3.16});
}

function shelter({k,r,walls}){
  const {dx,dz}=busWay.frame(290);
  const f=axis(...walk(288.43,3.1),dx,dz);
  k.block(f.rect(-6.75,-2.73,6.88,.63),3.04,.23,metal);
  k.floor(f.rect(-6.68,-2.65,6.77,.55),3.031,silver,k.solid);
  k.beam(f(-6.75,-2.697),f(6.88,-2.697),3.201,.116,.065,0x9faba8);
  for(const u of [-6.52,-2.35,1.9,6.6]){
    const p=f(u,0);
    k.tube(p,p,.15,3.11,.089,metal);
    k.beam(f(u,-2.66),f(u,.58),2.933,.091,.145,silver);
    k.tube(f(u,0),f(u,-1.74),2.19,3.014,.041,metal);
  }
  k.face(k.lights,f(-6.33,-2.73),f(6.55,-2.73),3.031,.076,0xffedb4);
  for(const [l,h,title,tone]of [[-6.25,-2.58,16,teal],[2.08,6.37,17,0x426984]]){
    k.beam(f(l,0),f(h,0),.51,.21,2.2,metal);
    k.face(k.solid,f(l+.073,-.119),f(h-.073,-.119),.63,1.97,tone);
    k.sign(f(h-.31,-.14),f(l+.31,-.14),1.41,.452,title);
    k.sign(f(h-.32,-.14),f(l+.32,-.14),1.07,.206,12);
    walls.push({ring:f.rect(l,-.115,h,.115),base:.15,height:2.71});
  }
  r.screen(f(-2.31,0),f(1.84,0),.52,2.15,3);
  k.bench(f(1.49,-.538),f(-1.8,-.538),.154);
  walls.push({ring:f.rect(-1.78,-.879,1.49,-.238),base:.15,height:.914});
  k.beam(f(-2.66,-2.757),f(2.66,-2.757),2.834,.112,.399,0x204137);
  k.sign(f(2.224,-2.835),f(-2.224,-2.835),2.899,.258,11);
}

function flowerBoxes({k,plants,walls}){
  for(const [a,b]of [[261.32,267.51],[271.1,274.06],[279.23,282.45],[307.19,308.28],
    [313.28,325.22],[331.65,354.45],[362.03,371]]){
    const n=Math.round((b-a)/1.49);
    for(let i=0;i<n;i++){
      const s=a+i*(b-a)/n,t=a+(i+1)*(b-a)/n-.095;
      const ring=[kerb(s,.32),kerb(t,.32),kerb(t,1.089),kerb(s,1.089)];
      k.block(ring,.272,.482,0xa7a59a);
      k.beam(kerb(s,.692),kerb(t,.692),.695,.864,.11,cream);
      k.beam(kerb(s+.14,.699),kerb(t-.14,.699),.208,.576,.121,metal);
      for(const d of [.61,1.04])k.beam(kerb(s,d),kerb(t,d),.78,.106,.07,0xc3c0ae);
      plants.leaf(kerb((s+t)/2,.684),.751,.681,.621,0x4a722c,.609);
      if(i%4===2)for(let u=0;u<7;u++){
        plants.bloom(kerb(s+(t-s)*(.22+.56*plants.rand()),.44+plants.rand()*.56),1.28+plants.rand()*.12,.104,0xed4366);
      }
    }
    walls.push({ring:[kerb(a,.32),kerb(b,.32),kerb(b,1.1),kerb(a,1.1)],base:.142,height:1.17});
  }
}

const streetSigns=[
  [35422924,37.18,7],[35422924,110.68,3],[35422924,255.56,9],
  [53672154,32.53,3],[53672154,181.57,7],[53672154,359.66,5],
  [1068447146,29.65,3],[168993867,183.55,5],
  [71521593,26.62,5],[71521593,137.62,5],[145007013,113.82,9],
  [1533388567,49.69,9],[39688890,53.96,7],
];
export function changzhiPlatform(ctx){
  const {k}=ctx;
  platform(ctx);infoBoard(ctx);shelter(ctx);flowerBoxes(ctx);
  for(const [way,s,id] of streetSigns){
    const a=changzhiWay(way);
    const at=t=>a.at(t,(a.section(t).cycle?.right??a.section(t).right)+.792);
    roadName(k,at(s-1.95),at(s+1.95),id);
  }
  // Pedestrian priority plates face the direction of cycling.
  for(const s of [271.16,318.64]){
    const f=frame(walk(s,.19),walk(s+4,.19)),p=f(0);
    k.tube(p,p,.152,2.83,.041,silver);
    k.beam(f(0,-.24),f(0,.24),1.82,.056,.871,metal);
    k.face(k.solid,f(-.035,-.232),f(-.035,.232),1.84,.834,0xf1c051);
    k.sign(f(-.043,-.216),f(-.043,.216),2.131,.15,18,ink);
  }
}
