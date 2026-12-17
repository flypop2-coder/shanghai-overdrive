import apron from '../tools/surveys/magnolia-drive.json' with {type:'json'};
import gardens from '../tools/surveys/magnolia-beds.json' with {type:'json'};
import {circle,edges,frame,len,mix} from './pujiang-detail.js';
import {changzhiWay,officeDrive} from './changzhi-road.js';
import {axis} from './river-culture-sites.js';

const iron=0x3a4141,tin=0xa8adac,granite=0xb4b0a7;
export const officeBeds=gardens.map(([edge])=>edge);
export const forecourtTrees=[
  [-244.514,-2755.417,4.156,3.72],[-238.06,-2757.89,4.416,3.84],
  [-203.23,-2733.41,5.465,4.53],[-196.08,-2725.17,5.108,4.581],
  [-180.16,-2749.718,5.74,4.507],[-176.134,-2748.14,4.116,3.491],
  [-246.49,-2722.53,4.203,3.08],[-241.64,-2723.32,4.337,3.141],
];
// Dressed stone on the drop-off, darker than the pedestrian plaza.
// Keep contact at the road datum under this shallow wearing surface.
function courtPaving({k}){
  k.floor(apron[0],.091,0x868786,k.deck,[apron[1]]);
  const a=changzhiWay(officeDrive);
  const cuts=[16.1,...a.breaks.filter(s=>s>16.1&&s<a.length),a.length];
  const edge=d=>cuts.map(s=>a.at(s,a.section(s)[d]));
  k.floor([...edge('left'),...edge('right').reverse()],.088,0x868786,k.deck);
  const trim=(s,t,u,v,tone)=>k.floor([a.at(s,u),a.at(t,u),a.at(t,v),a.at(s,v)],.096,tone,k.solid);
  for(const s of [16.4,16.67,16.94,17.21,17.48])trim(s,s+.087,-4.18,4.7,0xa5a4a2);
  for(const u of [-3.877,4.287])trim(17.61,38.76,u,u+.126,0xbfbdb4);
}

function plot({k,plants,walls},outline,edge,i){
  const h=[.389,.531,.536,.464,.476,.398][i];
  k.block(outline,.09,h-.09,i===0?0x7d7c73:0x97948c);
  k.floor(edge,h+.01,i===3?0x7e9544:0x436334,k.foliage);
  walls.push({ring:outline,base:.084,height:h+.41});
  const tones=[0x5b7a35,0x608343,0x355f36,0x456932,0x719350,0x849e3e];
  const flowers=[0xf5c1bb,0xfff1cf,0xe66c65,0xffd384,0xe99b98];
  edges(outline,(a,b,n)=>{
    const d=len(a,b);
    k.beam(a,b,h-.076,.099,.106,granite);
    if(d>.757)k.tube(a,b,h-.127,h-.127,.021,0xffcf8b,k.lights,4);
    if(i===3&&n%2===0)return;
    const count=Math.ceil(d/.756);
    for(let j=0;j<count;j++){
      const p=mix(a,b,(j+.5)/count);
      const q=mix(p,edge[Math.floor(n*edge.length/outline.length)],.16);
      const rise=plants.rand()*.107+.196;
      plants.leaf(q,h+rise,.335+plants.rand()*.137,rise+.131,tones[(n+i)%6]);
      if(plants.rand()<.25)plants.bloom(q,h+rise*1.83,.095,flowers[(i+n)%5]);
    }
  });
  // Fill only the portion inside the inner cap. Cut each planting row
  // against both sides, including the concave inside of the western bed.
  const zs=edge.map(q=>q[1]);
  for(let z=Math.min(...zs)+.56;z<Math.max(...zs);z+=1.042){
    const hits=[];
    edges(edge,([x,y],[u,v])=>{if((y>z)!==(v>z))hits.push(x+(u-x)*(z-y)/(v-y));});
    hits.sort((a,b)=>a-b);
    for(let n=1;n<hits.length;n+=2)for(let x=hits[n-1]+.427;x<hits[n];x+=.946){
      if(i===3&&z> -2734.1&&x> -202.7)continue;
      const a=Math.sin(.324*x+.78*z),b=Math.floor(Math.sin(.83*z-.74*x)*2.96)+3;
      const rise=.37+.186*a+plants.rand()*.087;
      plants.leaf([x,z],h+rise*.67,.736,rise,tones[b]);
      if(a<-.372||plants.rand()>.34)continue;
      for(let j=0;j<3;j++)plants.bloom([x+.441-plants.rand()*.87,z+.367-plants.rand()*.75],
        h+rise*1.487,.08+.052*plants.rand(),flowers[(i+b)%5]);
    }
  }
}

export function seatRun({k,walls},a,b){
  const f=frame(a,b),L=f.lengthM;
  k.beam(f(.209),f(L-.209),.163,.491,.358,0x666862);
  for(let i=-2;i<=2;i++)k.beam(f(0,i*.137),f(L,i*.137),.522,.128,.08,0xb08b61);
  for(const d of [-.291,.291])k.tube(f(.32,d),f(L-.32,d),.399,.399,.017,0xffcf8b,k.lights,4);
  for(const s of [.472,L-.472]){
    for(const d of [-.266,.266])k.tube(f(s,d),f(s,d),.578,.799,.029,iron,k.solid,5);
    k.beam(f(s,-.27),f(s,.27),.771,.048,.052,iron);
  }
  walls.push({base:.139,height:.526,ring:[f(0,-.33),f(L,-.33),f(L,.33),f(0,.33)]});
}
const seats=[
  [[-237.407,-2739.12],[-234.252,-2739.06]],
  [[-232.134,-2739.091],[-228.661,-2739.462]],
  [[-226.769,-2739.694],[-223.366,-2740.052]],
  [[-250.48,-2717.84],[-247.06,-2718.232]],
  [[-242.12,-2719.05],[-239.75,-2721.667]],
  [[-209.592,-2734.326],[-209.369,-2730.51]],
];
const bay=axis(-185.191,-2741.28,.841,-.541);
export const forecourtCycles=Array.from({length:9},(_,i)=>{
  const p=bay(3.86+i*.768,3.522+.181*Math.cos(12.921*i));
  const q=bay(3.95+i*.768,1.42);
  return [...p,Math.atan2(q[1]-p[1],q[0]-p[0])+.08*Math.sin(i*12.87),.159,i%4===0?1:i===1?0:2];
});
function rack({k,walls}){
  const bound=bay.rect(3.28,2.257,10.683,4.721);
  edges(bound,(p,q)=>k.beam(p,q,.157,.066,.014,0xd2c59e));
  for(const s of [3.422,5.051,6.612,8.178,10.592]){
    const a=bay(s,2.63),b=bay(s,4.106);
    k.tube(a,a,.16,.88,.037,tin);k.tube(b,b,.16,.88,.037,tin);
    k.tube(a,b,.88,.88,.037,tin);
    k.block(circle(a,.143,8),.158,.051,iron);
    k.block(circle(b,.143,8),.158,.051,iron);
  }
  walls.push({ring:bay.rect(3.37,2.61,10.62,4.118),base:.15,height:1.053});
}

export function officeForecourt(ctx){
  courtPaving(ctx);
  for(const [i,[a,b]]of gardens.entries())plot(ctx,a,b,i);
  for(const [a,b]of seats)seatRun(ctx,a,b);
  rack(ctx);
}
