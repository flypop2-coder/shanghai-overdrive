import contours from '../tools/surveys/magnolia-fronts.json' with {type:'json'};
import arc from '../tools/surveys/magnolia-arcade.json' with {type:'json'};
import {storefront,elevation} from './magnolia-fronts.js';
import {entranceLeaves,shopRun,streetPot} from './magnolia-shopfront.js';
import {arcadeEdge,arcadeLevels} from './magnolia-arcade-site.js';
import {edges,len,mix} from './pujiang-detail.js';

const ground=.153,c=arc.hotel,top=c.soffit;
const wing=storefront(contours.hotelCourt),annex=storefront(contours.annex,true);
const west=storefront(c.west),east=storefront(c.east,true);
const satin=0xc1b9af,light=0xffedbc,dark=0x2e3637,bronze=0x847056;

function returns(ctx){
  const {k,lamp,wall}=ctx;
  for(const [i,f]of [west,east].entries()){
    const end=f.lengthM;
    const {rim,panel}=elevation(ctx,f);
    shopRun(ctx,f,0,end,.425,ground,3.488,i?1:3);
    panel(0,end,.518,3.485,top+.017,0xaa9d88);
    rim(0,end,.551,top-.065,.026,light,lamp);
    f.span(0,end,(p,q)=>wall(f(p,.42),f(q,.42),.063,top));
    for(const s of [.17,end-.336]){
      const p=f(s,.424);
      k.tube(p,p,.159,top+.163,.223,satin,k.solid,13);
      k.tube(p,p,.186,.276,.255,dark,k.solid,13);
    }
  }
}

function ceiling({k,paint,lamp,streetStart}){
  const {ceiling}=c;
  k.floor(ceiling,top,0x948674,paint);
  k.floor(ceiling,4.993,0x938776,k.solid);
  edges(ceiling,(a,b)=>{
    k.face(k.solid,a,b,top, .682,satin);
    k.beam(a,b,top-.011,.073,.061,bronze);
  });
  // The luminous strips and dark reveals converge towards the
  // shorter inside edge of the arc, keeping both landings uncluttered.
  for(let i=2;i<=11;i++){
    const u=i/11;
    const a=west(west.lengthM*u,.086),b=east(east.lengthM*u,.103);
    k.beam(a,b,top-.058,.078,.083,0x463e39);
    for(const v of [.137,.418,.685,.862]){
      const p=mix(a,b,v);
      k.tube(p,p,top-.101,top-.036,.114,dark,k.solid,7);
      k.tube(p,p,top-.117,top-.048,.079,light,lamp,7);
    }
  }
  const a=west(6.696,.427),b=east(3.367,.332);
  const p=mix(a,b,.565),q=mix(a,b,.857);
  for(const v of [p,q])k.tube(v,v,top-.699,top,.023,dark,k.solid,5);
  k.beam(p,q,top-1.047,.118,.471,dark);
  // The two faces point towards their respective approaches.
  const sign=(l,r,id)=>{
    const n=len(l,r);
    const uv=t=>[l[0]+(r[0]-l[0])*t+(l[1]-r[1])*.07/n,l[1]+(r[1]-l[1])*t+(r[0]-l[0])*.07/n];
    k.sign(uv(.044),uv(.956),top-.986,.348,streetStart+id);
  };
  sign(q,p,23);sign(p,q,17);
}

function portal(ctx){
  const {k,lamp}=ctx;
  const rail=elevation(ctx,wing);
  // Upper returns remain continuous over the passage at first-floor level.
  for(const [h,H]of [[4.339,6.263],[7.619,10.137],[11.47,14.957]]){
    rail.fascia(28.018,78.926,.559,h,H-h,satin);
    for(let y=h+.772;y<H-.132;y+=.733)rail.rim(28.022,78.926,.573,y,.012,0x777572);
    rail.rim(28.103,78.79,.58,h+.043,.025,0xffde99,lamp);
    if(H<14)rail.panel(28.018,78.909,.465,H,h<6?7.624:11.49,0x565c59,true,1.763);
  }
  rail.glassRail(29.711,76.635,.441,15.199,.911);
  const street=elevation(ctx,arcadeEdge(1));
  street.panel(108.59,124.925,.508,4.341,arcadeLevels[1]+.012,0xb9ae9b);
  street.rim(108.59,124.925,.549,4.386,.037,0xffdf9e,lamp);
  for(const s of [108.787,123.465]){
    const p=arcadeEdge(1)(s,.31);
    k.tube(p,p,ground,4.471,.278,0xbab6a8,k.solid,11);
    k.tube(p,p,.167,.294,.301,0x515053);
  }
}

// Wide, closely spaced horizontal blades wrap the exhibition pavilion
// on the far side of the glass staircase. A higher clear band at its
// foot exposes the round columns and reflected vestibule lighting.
function pavilion(ctx){
  const {k,retail,lamp,wall}=ctx;
  const {panel,strip,rim}=elevation(ctx,wing);
  const lo=77.159,hi=125.956;
  wing.span(lo,hi,(s,t)=>{
    const p=wing(s,.447),q=wing(t,.447);
    retail.panel(retail.entrance,p,q,.161,5.916,s,t);
    k.tube(p,p,.15,7.801,.038,dark,k.solid,5);
    k.beam(p,q,1.997,.079,.078,dark);
    wall(p,q,.126,5.697);
  },1.487);
  for(let s=79.831;s<hi;s+=5.769){
    const p=wing(s,.455);
    k.tube(p,p,.15,6.431,.331,0xb5b7b1,k.solid,12);
    k.tube(p,p,.156,.322,.343,0x444847,k.solid,12);
  }
  for(let j=0;j<5;j++){
    const y=5.412+1.805*j;
    strip(lo,hi,.377,1.114,y,0x444643);
    strip(lo,hi,.091,1.114,y+.637,0x575d5c);
    panel(lo,hi,1.111,y,y+.637,0x4a4c4c);
    rim(lo,hi,1.122,y+.634,.023,0x697472);
    panel(lo,hi,.457,y+.637,y+1.805,0x495a60,true,1.429,1.459);
    if(j===0)rim(lo,hi,.538,y-.021,.029,0xffe69a,lamp);
  }
  // Granite cap on both ends of the overhang.
  for(const s of [lo,hi])k.beam(wing(s,.04),wing(s,1.113),5.426,.048,7.906,dark);
}
function windows(ctx){
  const {k,lamp,streetStart,wall}=ctx;
  shopRun(ctx,wing,9.165,51.519,.421,ground,4.31,4);
  shopRun(ctx,wing,67.572,77.183,.421,ground,4.313,1);
  // Small apron at the mouth towards East Changzhi.
  const f=annex,{panel,fascia,rim,lettering}=elevation(ctx,f);
  panel(.028,35.103,.449,ground,4.016,0x95816b,true,1.337);
  for(let j=0;j<3;j++){
    const y=4.007+j*4.399;
    fascia(.072,35.167,.656,y,1.076,satin);
    if(j<2)panel(.041,35.146,.478,y+1.084,y+4.426,0x989b91,true,1.517);
  }
  f.span(.03,35.19,(l,r)=>wall(f(l,.423),f(r,.423),.131,4.166));
  entranceLeaves(ctx,f,4.251,9.937,.519,ground,3.926);
  entranceLeaves(ctx,f,23.114,28.331,.519,ground,3.926);
  rim(1.143,33.692,.612,3.818,.019,light,lamp);
  panel(12.609,15.235,.615,.511,3.311,0x403c39);
  lettering(12.991,14.841,.643,1.851,.477,streetStart+17,light,false);
  lettering(12.99,14.866,.642,.928,.387,streetStart+16,light,false);
  for(const s of [3.111,21.895,30.214])streetPot(ctx,f(s,1.264));
  for(const s of [12.24,19.341,28.376])streetPot(ctx,wing(s,1.164));
}
export function hotelPassage(ctx){
  returns(ctx);ceiling(ctx);portal(ctx);pavilion(ctx);windows(ctx);
}
