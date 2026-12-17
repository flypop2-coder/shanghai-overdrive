import fronts from '../tools/surveys/magnolia-fronts.json' with {type:'json'};
import {hotel as f,hotelKerb} from './w-drive.js';
import {storefront,wHotel as front,elevation} from './magnolia-fronts.js';
import {entranceLeaves} from './magnolia-shopfront.js';
import {revolvingDoor} from './magnolia-entrance.js';
import {linear} from './city-geometry.js';
import {frame,circle,len,pt,edges} from './pujiang-detail.js';
import {bronzeCanopy} from './w-canopy.js';
import {hotelGlass} from './w-glass.js';

const tower=storefront(fronts.hotelBase.slice(16,27).toReversed(),true);
const neck=storefront([tower(28.61,.21),...f.path([[43.68,43.495],[47.817,47.531],
  [49.034,50.573],[49.246,52.21],[49.059,53.289]]),front(77,.23)],true);
const silver=0xb8b2a9,alloy=0x615949,granite=0x363432,brass=0xb09461,cream=0xffe2a0;
function curtain(ctx,at,l,r,d,y,high,lit){
  const {k,retail,wall}=ctx;
  const T=lit?retail.hotel:retail.lobby;
  at.span(l,r,(s,t)=>{
    const a=at(s,d),b=at(t,d);
    retail.panel(T,a,b,y,high,s,t,0x899b9f);
    k.beam(a,b,y,.114,.114,granite);
    k.beam(a,b,high-.087,.156,.111,alloy);
    k.tube(a,a,y,high,.039,lit?brass:alloy,k.solid,4);
    if(y<.21)wall(a,b,.119,high-.122);
  },lit?1.84:1.387);
}
// Tapered stone tubs with fan-shaped leaves, kept behind the landing strip.
function streetPot({k,wall},center){
  const a=circle(center,.333,9),b=circle(center,.504,9);
  edges(a,(p,q,i)=>{
    k.solid.quad(pt(p,.152),pt(q,.152),pt(b[(i+1)%b.length],1.06),pt(b[i],1.06),linear(0xb8b2a6));
    wall(p,q,.152,.985);
  });
  k.block(b,1.053,.037,0xc3b8a4);
  k.floor(circle(center,.436,9),1.097,0x463b2e,k.solid);
  const [x,z]=center;
  for(let j=0;j<36;j++){
    const t=j*2.399+z,r=.297+.36*(1+Math.sin(j*31.7))*.5,h=1.39-r*.915;
    const tip=(s,d=0)=>[x+Math.cos(t)*r*s-Math.sin(t)*d,1.09+h*(1.56*s-.631*s*s),z+Math.sin(t)*r*s+Math.cos(t)*d];
    const lower=tip(.0),left=tip(.746,-.086),right=tip(.746,.087),top=tip(1.39),mid=tip(.682);
    const c=linear([0x365d39,0x537531,0x5e783d,0x345836][j%4]);
    k.foliage.quad(lower,left,top,mid,c);
    k.foliage.quad(lower,mid,top,right,c.map(t=>t*.758));
  }
}
function reception(ctx){
  const {k,lamp,retail}=ctx;
  curtain(ctx,tower,2.648,28.626,.225,.155,4.462,false);
  curtain(ctx,neck,0,neck.lengthM,.139,.149,4.453,true);
  const midpoint=f(45.763,45.548);
  const g=frame(f(43.68,43.495),f(47.817,47.531));
  revolvingDoor(ctx,len(g(0),midpoint),.533,g);
  entranceLeaves(ctx,neck,8.534,10.894,.143,.161,4.293,1);
  const m=elevation(ctx,neck);
  m.fascia(0,neck.lengthM,.218,4.413,1.767,0xc5b9a5);
  m.rim(0,neck.lengthM,.311,3.967,.022,cream,lamp);
  // Curved corner glazing continues above the entrance link.
  for(const y of [6.156,10.595]){
    curtain(ctx,neck,0,neck.lengthM,.418,y,y+4.461,false);
    m.fascia(0,neck.lengthM,.522,y+4.261,.193,silver);
  }
  for(const s of [1.738,7.914,11.682]){
    const p=neck(s,.234);
    k.tube(p,p,.156,4.515,.232,0xcab899,k.solid,13);
    for(const y of [.246,3.85,4.312])k.block(circle(p,.245,14),y,.047,0xb2a793);
  }
  // Porter's stand and the small illuminated hotel monogram.
  const a=neck(8.241,.639),b=neck(7.52,.639);
  k.beam(a,b,.155,.573,1.038,granite);
  k.beam(a,b,1.171,.657,.037,brass);
  k.sign(neck(7.718,.937),neck(8.036,.937),.731,.284,ctx.streetStart+21,cream);
  streetPot(ctx,neck(11.722,.989));
  for(const [s,t]of [[11.393,17.07],[20.491,26.041]]){
    tower.span(s,t,(l,r)=>{
      retail.panel(retail.metal,tower(l,.267),tower(r,.267),.192,3.712,l/1.1,r/1.1,0x9e978a);
    });
  }
  for(const s of [9.274,18.833,26.681])streetPot(ctx,tower(s,1.065));
}
function podium(ctx){
  const {k,lamp,streetStart}=ctx;
  const {panel,lettering,rim,fascia}=elevation(ctx,front);
  curtain(ctx,front,19.653,57.051,.426,.151,4.45,false);
  curtain(ctx,front,57.051,77.14,.426,.151,4.451,true);
  entranceLeaves(ctx,front,32.44,36.977,.465,.16,4.2);
  entranceLeaves(ctx,front,46.72,49.25,.451,.16,4.22,1);
  const g=frame(front(62,-.329),front(57,-.329));
  revolvingDoor(ctx,2.615,.179,g);
  for(const x of [21.4,29.56,38.16,44.737,51.264,54.739,65.142,70.473])
    streetPot(ctx,front(x,1.063));
  fascia(7.511,77.061,.535,4.254,1.424,0xccc4b1);
  for(const [low,high]of [[5.717,8.875],[10.597,13.267]]){
    panel(9.01,76.926,.433,low,high,0xbab4a8,true,1.417,3.28);
    fascia(9.013,77.02,.509,high,1.692,0xc8c0b3);
    rim(9.03,77.049,.52,high+.625,.027,alloy);
  }
  // Recessed vehicle portal on the return. The underground garage
  // behind it is outside the photographed exterior and is not routable.
  const a=9.29,b=19.649;
  panel(.122,a,.418,.149,4.39,0xb19f8a,true);
  panel(a,b,.418,.149,4.267,0x262728);
  panel(a,b,.453,3.62,4.287,alloy);
  lettering(11.08,17.602,.49,3.726,.419,streetStart+22);
  for(const s of [a,b]){
    panel(s-.237,s+.237,.571,.15,4.42,silver);
    const p=front(s,.723);
    k.tube(p,p,.19,3.678,.023,cream,lamp);
  }
  for(let j=0;j<9;j++){
    const s=10.077+j*1.076;
    const p=front(s,.515);
    k.tube(p,p,.156,3.527,.026,0x454747);
    k.beam(front(s-.49,.52),front(s+.48,.52),.456+j*.013,.143,.057,0x3b4145);
  }
  // The name and street number are on the pedestrian side of the reveal.
  panel(23.067,24.68,.516,.456,3.448,0x4b413b);
  lettering(23.34,24.409,.559,2.129,.836,streetStart+21,0xf9edd3);
  lettering(23.211,24.552,.562,1.734,.246,streetStart+7);
  for(const y of [.202,3.623])rim(19.657,77.066,.491,y,.025,0xb5a88e);
}
function kerbLights({k,lamp}){
  // Recess the continuous strip just below the dressed kerb.
  for(let i=4;i<24;i++){
    const a=hotelKerb[i],b=hotelKerb[i+1];
    const j=frame(a,b),x=j(0,-.029),y=j(j.lengthM,-.029);
    k.tube(x,y,.157,.157,.016,0xffd78f,lamp,5);
    if(i>11&&i<19){
      const p=j(j.lengthM*.5,.448);
      k.block(circle(p,.105,10),.155,.017,0x938476);
      k.floor(circle(p,.073,10),.176,cream,lamp);
    }
  }
}
export function hotelEntrance(ctx){
  bronzeCanopy(ctx);
  reception(ctx);podium(ctx);kerbLights(ctx);
  return hotelGlass(ctx);
}
