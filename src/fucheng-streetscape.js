import crowns from '../tools/surveys/fucheng-crowns.json' with {type:'json'};
import {bankAxis,coachBay,huayuanStation as h} from './fucheng-axis.js';
import {nearFuchengLamp} from './fucheng-lamps.js';
import {northApron,southApron} from './dongchang-junctions.js';
import {fuchengIslands,islandHalf} from './fucheng-road.js';
import {bankJunctions} from './fucheng-junctions.js';
import {groundRise} from './street-elevation.js';
import {quay as f} from './dongchang-layout.js';
import {samples,join,wall,band} from './dongchang-deck.js';
import {shibuKerbs} from './shibu-corners.js';
import {dockWalks,avenueTrees} from './dongchang-walks.js';
import {busBoard} from './plaza-street.js';
import {roadName} from './lujiazui-footway.js';
import {waterfrontPlatforms} from './fucheng-site.js';
import {len,mix} from './pujiang-detail.js';

const fc=bankAxis(1211164737),north=bankAxis(10639405),street=bankAxis(10211620),
  ferry=bankAxis(1126658976),west=bankAxis(961322851),east=bankAxis(961322853);
export const bankGround=(x,z)=>.174+groundRise(x,z);
// Start and end at the kerb ramps, breaking the raised parts around
// driveways visible in the orthophotos. Distances are in way direction.
const walks=[
  [north,25.6,133.7,4.52,4.89,[33,43.6,58,78.2,105,119]],
  [fc,11,94.15,4.04,4.66,[15.61,36.95,77.7,93.5]],
  [fc,126,313.4,4.46,4.25,[146,215,239,282]],
  [fc,h+22.5,h+225.1,4.21,4.79,[h+53,h+140,h+192]],
  [street,21.26,91,4.43,4.66,[35,51]],
  [ferry,23.91,184.48,5.07,3.09,[46,70,102.41,134,165.9]],
  [west,22,58,0,3.98,[]],
  [east,18.4,62,0,4.25,[]],
];
// There is a continuous strip of parking between the westbound through
// lanes and the platform. Follow the kerb, including its shallow taper.
const edge=(row,s,sign)=>row===west?northApron(s):row===east?southApron(s):
  row.half(s)+(row===ferry&&sign>0?coachBay(s):0);
const pits=[];
const roots=[];
// Only reposition the stem of a crown whose projection lies on the walk.
for(const [x,z,height,spread] of crowns){
  const [u,d]=f.local(x,z);
  if(u> -21&&d>8&&d<57&&u<74||u>238&&u<356&&d>29&&d<58)continue;
  let p=[x,z];
  for(const [r,a,b,left,right,open] of walks){
    const q=r.closest(x,z),sign=q.d>0?1:-1,width=sign>0?right:left;
    if(!width||q.s<a||q.s>b)continue;
    const k=edge(r,q.s,sign);
    if(q.dist>k+width+.45)continue;
    if(open.some(s=>Math.abs(q.s-s)<4.1)||q.s<a+2||q.s>b-2){p=null;break;}
    p=r.at(q.s,sign*(k+width-.59));
    break;
  }
  if(!p||roots.some(q=>len(q,p)<3.6))continue;
  roots.push([...p,height,spread]);
}
// Estimate the missing in-between trees from the street photographs.
// Keep the deck on the water side of the bus bay free of crowns.
for(const [r,a,b,left,right,open] of walks){
  for(const sign of [-1,1]){
    if(sign>0&&r===ferry||r===west||r===east)continue;
    const pitch=r===ferry?7.97:9.18;
    for(let u=a+3.22;u<b-2.76;u+=pitch){
      const s=[u,u-2.7,u+2.7].find(t=>t>a+2.45&&t<b-2.14&&
        !nearFuchengLamp(r.way,t,sign)&&!open.some(c=>Math.abs(t-c)<4.6));
      if(s==null)continue;
      if(sign<0&&r===fc&&s>h+67&&s<h+89)continue;
      const d=sign*(edge(r,s,sign)+1.39),p=r.at(s,d);
      if(roots.some(q=>len(p,q)<4.46))continue;
      const height=(r===ferry?9.7:6.57)+Math.sin(s)*1.34;
      roots.push([...p,height,height*.746]);
      pits.push([r,s,d]);
    }
  }
}
for(const [s,d] of [[-72,27],[-48,28],[-38,31],[-23,32],[-6.6,35.5],[2.7,29.6],
  [78,29],[69,31],[74.1,23.7],[84.1,26.6],[89.1,31.54],[155,29.3],[168,32.8],[183,36.25],[266,26.8],[278,28],
  [285,21.5],[293,26.5],[302,26.6],[315,30.1],[320,23],[330,34],[343,32.1],
  [276,53],[283,54.81],[293,55.6],[303,57.3],[311,57.8],[318,60.75],[342,61.6]]){
  const p=f(s,d);
  if(roots.some(q=>len(q,p)<4.31))continue;
  roots.push([...p,8.82+Math.cos(s)*1.84,6.65+Math.sin(d)*1.28]);
}
for(const p of avenueTrees)if(!roots.some(q=>len(p,q)<4.15))roots.push(p);
// Broken canopy between the housing setbacks and the two bus platforms.
for(const [x,z] of [[309.1,-732.8],[313.9,-728.26],[321.5,-728.32],[327.42,-728.75],
  [334.18,-730.52],[340.72,-731.31],[353.26,-734.99],[361.54,-738.67],[368.81,-741.23],
  [377.12,-744.82],[359.73,-682.54],[372.51,-690.03],[385.47,-693.34],[395.11,-697.21],
  [693.44,-838.68],[700.64,-840.72],[711.66,-842.4],[717.54,-783.49],[707.02,-780.89]]){
  if(!roots.some(p=>len(p,[x,z])<3.96))roots.push([x,z,8.25+.96*Math.sin(x*z),7.1+Math.cos(x)]);
}
export const fuchengTrees=roots;
export const dividedBeds=fuchengIslands.map(([a,b])=>{
  const stations=samples(a,b,2.4,[a+.15,a+.41,a+.78,b-.78,b-.41,b-.15,...fc.knots.map(s=>s-h)]);
  return {a,b,stations,ring:[...stations.map(s=>fc.at(h+s,islandHalf(s))),
    ...stations.slice(1,-1).reverse().map(s=>fc.at(h+s,-islandHalf(s)))]};
});
function greenDivider({k,plants}){
  for(const {a,b,stations,ring} of dividedBeds){
    k.block(ring,.052,.198,0xaaa99e,k.deck);
    const lane=(s,sign)=>fc.at(h+s,sign*Math.max(0,islandHalf(s)-.154));
    join(stations,(s,t)=>{
      band(k.foliage,lane(s,1),lane(t,1),lane(t,-1),lane(s,-1),.266,.266,0x4e6336);
      for(const side of [-1,1]){
        const p=fc.at(h+s,islandHalf(s)*side),q=fc.at(h+t,islandHalf(t)*side);
        k.face(k.solid,p,q,.109,.046,0x87847e);
      }
    });
    for(let s=a+.71;s<b-.41;s+=.591){
      const high=.18+.15*plants.rand();
      plants.leaf(fc.at(h+s),.382,.497,high,s-a<3||b-s<3?0x718547:0x506633);
      plants.leaf(fc.at(h+s+.07,.256*Math.sin(s*3.1)),.371,.317,high+.1,0x657b41);
      if((s-a)%12.28<3.32){
        for(const side of [-.325,.325])
          plants.bloom(fc.at(h+s,side),.568,.109,side>0?0xf3c35b:0xdd754e);
      }
    }
  }
}
function sidewalk({k},r,a,b,left,right,open){
  for(const sign of [-1,1]){
    const w=sign>0?right:left;
    if(!w)continue;
    const coords=(s,d)=>r.at(s,sign*(edge(r,s,sign)+d));
    const ramp=s=>Math.max(0,Math.min(1,(s-a)/2.91,(b-s)/2.91,...open.map(c=>(Math.abs(c-s)-3.41)/1.22)));
    const stations=samples(a,b,1.736,[...r.knots,...open.flatMap(c=>[c-4.63,c-3.41,c+3.41,c+4.63]),
      ...r===ferry?[64,78,173,185]:[]]);
    join(stations,(s,t,m)=>{
      const x=coords(s,.034),X=coords(t,.034),Y=s=>.108+groundRise(...coords(s,1.62))+.103*ramp(s);
      const y=Y(s),v=Y(t);
      wall(k.solid,x,X,y,v,-.254,0,0x868682);
      const strip=(u,d,extra,hex)=>band(k.deck,coords(s,u),coords(t,u),coords(t,d),coords(s,d),y+extra,v+extra,hex);
      strip(.034,.267,.002,0xcac8bb);
      strip(.267,w,0,0xb4b3af);
      strip(w*.65-.165,w*.65+.165,.006,0xd6b471);
      for(const g of [-.105,-.035,.035,.105])
        strip(w*.65+g-.014,w*.65+g+.014,.011,0xe0bd78);
      if(Math.floor(m/8.65)!==Math.floor(t/8.65))strip(.346,.389,.004,0x88867f);
    });
  }
}
function pitGrates(k){
  for(const [r,s,d] of pits){
    const height=.235+groundRise(...r.at(s,d));
    const rect=(u,v)=>[r.at(s-u,d-v),r.at(s+u,d-v),r.at(s+u,d+v),r.at(s-u,d+v)];
    k.floor(rect(.795,.618),height,0x686861,k.solid);
    k.floor(rect(.721,.56),height+.006,0x544e40,k.solid);
    for(let j=-6;j<=6;j++){
      if(Math.abs(j)<2)continue;
      k.beam(r.at(s+j*.1,d-.55),r.at(s+j*.1,d+.55),height+.013,.036,.03,0x626763);
    }
  }
}
function streetNames(k){
  for(const [r,s,d,id] of [[north,121,5.16,0],[fc,130,-5.84,0],[fc,304,5.88,0],
    [fc,h+27,-5.9,0],[fc,h+218,-6.32,0],[street,81,-7.41,2],[street,30,7.36,2],
    [ferry,33,-7.57,0],[east,49,11.06,4],[west,31,6.93,4]]){
    roadName(k,r.at(s-2.05,d),r.at(s+2.05,d),id,.054+groundRise(...r.at(s,d)));
  }
  for(const [i,v] of waterfrontPlatforms.entries()){
    const g=v.at;
    k.floor(g.rect(-7.55,-1.84,7.17,1.02),.223,0xb5b2a9);
    busBoard(k,v,6+i*2,1,.068);
    k.face(k.walls,g(-.74,0),g(.74,0),.15,3.06,0x363633);
    k.face(k.walls,g(1.9,-.2),g(4.41,-.2),.17,.7,0x363633);
  }
}
function terminalCorners({k,plants}){
  const c=bankJunctions.find(j=>j.way===1192341097).boundary;
  const north=[...c.slice(0,7),west.at(58,9.13),[338.38,-727.18],
    [319.02,-726.19],[310.07,-727.11],ferry.at(180,-11.02)];
  const garden=[...c.slice(11,17),[317.51,-675.65],[323.19,-671.54],
    [333.71,-675.17],[341.48,-676.73],east.at(23,13.56)];
  const landing=[...c.slice(16),ferry.at(180,11.48),[291.42,-709.63],
    [305.3,-690.49],[318.26,-677.96]];
  for(const ring of [north,garden,landing])k.floor(ring,.139,0xbab9b1);
  const beds=[
    [[311.6,-726.79],[334.1,-727.81],[342.7,-729.41],[337.68,-734.87],[324.7,-730.67],[313.6,-730.55]],
    [[328,-674.09],[344.46,-677.87],[349.82,-681.06],[352.1,-679.84],
      [342.36,-673.46],[333.54,-671.47],[329.25,-671.42]],
  ];
  for(const ring of beds){
    k.block(ring,.086,.146,0xbbb8ad,k.deck);
    const centre=mix(ring[1],ring.at(-1),.5);
    k.floor(ring.map(p=>mix(p,centre,.94)),.243,0x607543,k.foliage);
    for(let i=0;i<2;i++){
      const a=ring[i],b=ring[i+1],n=Math.ceil(len(a,b)/.83);
      for(let j=0;j<n;j++){
        const p=mix(mix(a,b,j/n),centre,.214);
        plants.leaf(p,.42,.578,.289+plants.rand()*.16,0x536d3d);
      }
    }
  }
  for(const [a,b] of [[[309.5,-726.78],[333.4,-725.53]],[[328.91,-678],[340.94,-678.71]],
    [[340.94,-678.71],[357.9,-689.24]]])k.beam(a,b,.138,.291,.016,0xd8b966);
}
export function fuchengStreetscape(ctx){
  greenDivider(ctx);
  for(const row of walks)sidewalk(ctx,...row);
  pitGrates(ctx.k);
  streetNames(ctx.k);
  shibuKerbs(ctx);
  terminalCorners(ctx);
  dockWalks(ctx);
}
