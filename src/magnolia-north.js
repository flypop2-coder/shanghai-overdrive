import {elevation,eastern,storefront} from './magnolia-fronts.js';
import {stationStairs} from './magnolia-station.js';
import {play as site,roofRing} from './playground-site.js';
import {edges} from './pujiang-detail.js';
import {entranceLeaves,flowerMark,streetPot,shopRun,slate,warm,trim,pale,platinum} from './magnolia-shopfront.js';

const face=stationStairs[1].face,level=.15;
// Fold the 2nd–4th floor envelope over the station plinth and round
// both corners. The north wing in the survey stops behind the plinth.
const edge=[eastern(241.337),eastern(245.5),...site.path([[15.32,12.292],[15.131,8.11],
  [14.845,5.483],[14.328,3.815],[13.181,2.434],[11.634,1.72]]),
  ...face.path([[9.625,.553],[7.374,.448],[-19.885,.448],[-30.745,.937],
    [-35.329,1.673],[-38.277,2.779],[-40.278,4.011],[-42.381,6.412],[-43.774,10.163]]),
  eastern(311.11),eastern(315.25),eastern(319.45),eastern(323.132)];
export const northCape=storefront(edge,true);
const m=northCape.lengthM;

// Long translucent flutes rising above the ordinary curtain wall.
function strakes(ctx){
  const {k,lamp,streetStart}=ctx;
  const f=northCape,{panel,strip,rim,lettering}=elevation(ctx,f);
  const l=.046,r=m-3.24;
  panel(l,r,.452,20.584,26.588,0x647588,false,1.46);
  panel(l,r,.51,20.867,26.279,0x87989d,true,1.25);
  for(const h of [20.562,22.15,23.55,24.94,26.417]){
    rim(l,r,.796,h,.102,slate);
    strip(l,r,.405,.887,h+.023,trim);
    if(h===20.562||h===26.417)rim(l,r,.917,h+.087,.046,warm,lamp);
  }
  const n=Math.ceil((r-l)/.498);
  for(let i=0;i<=n;i++){
    const s=l+(r-l)*i/n;
    const a=f(s,.55),b=f(s,.878);
    k.beam(a,b,20.61,.077,5.869,0x989ba6);
    if(i%2===0)k.tube(b,b,20.79,26.31,.015,i%4===0?0xc9cdff:0xece6ff,k.lights,3);
  }
  const mark=31.712;
  flowerMark(ctx,f,mark,1.038,24.35,1.905);
  lettering(mark-3.668,mark+3.658,1.067,21.927,.919,streetStart+5,pale,false);
  lettering(mark-4.338,mark+4.311,1.066,21.173,.671,streetStart+4,pale,false);
  const rear=[site(-38.856,30.753),...roofRing.slice(25).reverse(),site(14.769,22.636)];
  const roof=[...edge,...rear];
  k.floor(roof,26.497,0x958e83,k.solid);
  edges(roof,(a,b,i)=>{
    if(i<edge.length-1)return;
    k.face(k.solid,a,b,25.669,.828,0xb1aca3);
    k.beam(a,b,26.39,.141,.123,platinum);
  });
  for(const [a,b]of [[edge.at(-1),rear[0]],[edge[0],rear.at(-1)]]){
    k.face(k.solid,a,b,16.083,9.649,0xb8b2ac);
  }
  strip(l,r,.013,.913,26.523,0xb9b9b7);
}
function screens(ctx){
  const {artStart,lamp,k}=ctx;
  const f=northCape,{panel,rim,lettering}=elevation(ctx,f);
  // A single wrap follows the bend onto East Changzhi. A city list
  // specifies maximum sizes, not the area of any one campaign.
  const a=11.896,b=a+59.791,d=1.231;
  panel(a,b,d,14.104,17.044,0xccbfaf);
  for(let j=0;j<5;j++){
    const l=a+(b-a)*j/5,r=a+(b-a)*(j+1)/5;
    lettering(l+.068,r-.068,d+.032,14.185,2.781,artStart+[1,0,0,2,1][j],pale,false);
  }
  for(const h of [14.115,17.026]){
    rim(a,b,d+.09,h,.049,pale,lamp);
    f.span(a,b,(l,r)=>{
      k.beam(f(l,.482),f(l,d+.111),h-.023,.093,.078,platinum);
    },2.383);
  }
  for(const h of [13.893,14.044])rim(a,b,d+.04,h,.039,platinum);
  for(let j=0;j<19;j++){
    const t=a+1.896+j*3.126;
    k.tube(f(t,d-.21),f(t,d-.39),13.978,13.841,.073,pale,lamp,4);
  }
}

function eastCanopy(ctx){
  const {k,lamp,wall,retail,artStart}=ctx;
  const f=northCape;
  const mouth=f(0,.067);
  const under=[...edge.slice(0,-1),eastern(323.132),eastern(310.18),
    ...site.path([[-37.125,12.378],[-31.372,10.162],[5.728,12.64],[11.153,16.73]]),mouth];
  k.floor(under,5.348,0x796f62,k.solid);
  // Finish the exposed return next to the station stair. The small
  // headhouse stays independent of the glass retail floors above it.
  const flank=(v,u=0)=>face(7.631+u,v);
  retail.panel(retail.metal,flank(.65),flank(9.334),level,5.346,0,4,0x8d8f89);
  wall(flank(.654),flank(9.32),level-.061,5.369);
  k.sign(flank(7.537,.064),flank(2.082,.064),level+.589,2.17,artStart+1);
  for(let h of [3.688,4.061,4.708])k.beam(flank(.721),flank(9.29),h,.122,.051,trim);
  for(const t of [8.849,11.331,13.845]){
    k.tube(face(t,2.476),face(t,8.784),5.301,5.301,.049,warm,lamp,5);
    k.tube(face(t,2.476),face(t,8.784),5.346,5.346,.08,trim,k.solid,4);
  }
  for(const [a,b]of [[244.019,258.543],[285.765,311.106]]){
    shopRun(ctx,eastern,a,b,.441,level,3.918,Math.round((b-a)/7));
    const {panel,rim}=elevation(ctx,eastern);
    panel(a,b,.493,3.9,5.391,platinum);rim(a,b,.524,4.869,.026,trim);
  }
  for(const v of [8.692,11.945]){
    const p=face(v,6.882);
    k.tube(p,p,level-.063,5.362,.266,0xc8c7be,k.solid,10);
    wall(face(v-.221,6.884),face(v+.221,6.884),level-.059,5.411);
  }
}
function mallDoors(ctx){
  const {k,wall,retail,lamp,artStart,streetStart}=ctx;
  const p=(s,d)=>face(-s,1.359-d);
  const a=20.626,b=34.214;
  k.face(k.solid,p(a,-.407),p(a,.066),level,5.22,0x837a6f);
  k.face(k.solid,p(b,.017),p(b,-8.875),level,5.26,0x807a71);
  wall(p(a,.017),p(b,.017),level-.057,5.316);
  wall(p(b,.017),p(b,-8.801),level-.057,5.316);
  retail.panel(retail.entrance,p(a,0),p(b,0),level,4.33,a,b);
  entranceLeaves(ctx,p,a,b,.049,level,4.133,3);
  k.beam(p(a,.069),p(b,.069),4.289,.249,1.146,slate);
  k.tube(p(a,.231),p(b,.231),4.333,4.333,.037,warm,lamp,4);
  k.sign(p(a+2.803,.212),p(b-2.803,.212),4.561,.62,streetStart+4);
  k.sign(p(b+.023,-.861),p(b+.023,-5.785),.374,3.371,artStart+2);
  for(const s of [a+.104,b-.34]){
    k.beam(p(s,-.073),p(s,.235),level,.361,5.263,platinum);
    streetPot(ctx,p(s,.758));
  }
  for(let i=0;i<6;i++){
    const s=b+1.01+i*1.126;
    k.tube(p(s,-1.171),p(s,-5.186),5.352,5.352,.049,warm,lamp,5);
  }
}
export function northFront(ctx){
  const {k,lamp}=ctx,{rim,panel,fascia,strip}=elevation(ctx,northCape);
  eastCanopy(ctx);mallDoors(ctx);
  fascia(.041,m,.621,5.343,1.19,platinum);
  for(const [h,H]of [[6.515,9.071],[10.484,13.653],[17.118,20.044]]){
    panel(.058,m,.486,h,H,0x75858c,true,1.321,7.115+h);
    rim(.041,m,.534,h+.137,.041,slate);
    rim(.041,m,.587,H-.068,.021,pale,lamp);
    fascia(.042,m,.749,H,h>16?.666:h>10?3.58:1.45,platinum);
    if(h<16)rim(.04,m,.775,H+.576,.022,0x7d7a74);
  }
  strip(0,m,.681,.393,5.31,trim);
  for(const t of [1,2,3,4]){
    const v=2.583+t*3.026;
    const p=northCape(v,.033);
    k.tube(p,p,5.062,5.38,.112,0xc8c1aa,k.solid,8);
  }
  screens(ctx);strakes(ctx);
}
