import {mix,len} from './pujiang-detail.js';
import {changzhiWay} from './changzhi-road.js';
import {surveyAxis} from './survey-axis.js';
import axes from '../tools/surveys/changzhi-axes.json' with {type:'json'};

// Pair the two different source axes at the inside edge of the asphalt.
// Small surveyed kinks on the westbound lane must also split the garden.
function divider(way,lo,hi,opposite){
  const a=changzhiWay(way),b=typeof opposite==='number'?changzhiWay(opposite):opposite;
  const at=s=>a.at(s,a.section(s).left);
  const cuts=[lo,hi,...a.breaks,...a.knots];
  for(const s of b.breaks.concat(b.knots)){
    const p=b.at(s,b.section(s).left);
    const q=a.closest(...p);
    if(q.dist<22)cuts.push(q.s);
  }
  const rows=[];
  for(const s of cuts.filter(s=>s>=lo&&s<=hi).sort((x,z)=>x-z)){
    if(rows.length&&s-rows.at(-1).s<.017)continue;
    const p=at(s),t=b.closest(...p).s,q=b.at(t,b.section(t).left);
    rows.push({s,p,q});
  }
  return rows;
}
const first=changzhiWay(1068447146).length;
// North of the merge the inner kerb follows the parallel carriageway.
// End the long refuge before the Tangshan intersection.
const approach={...surveyAxis(145007015,axes[145007015]),breaks:[],section:()=>({left:-3.65})};
const flowerbeds=[
  divider(168993867,146.4,192.74,53672154),
  [...divider(1068447146,18.85,first,53672154),
    ...divider(35422924,0,48.25,53672154).slice(1).map(t=>({...t,s:t.s+first}))],
  divider(35422924,96.7,272.34,53672154),
  divider(35422924,337.45,383.66,1533388566),
  divider(145007013,54.16,141.22,1533388567),
  [...divider(145007013,208.67,263.48,177714722),...divider(145007013,265.1,350.2,approach)],
];

function interpolate(rows,s){
  let i=1;
  while(i<rows.length-1&&rows[i].s<s)i++;
  const a=rows[i-1],b=rows[i],t=(s-a.s)/(b.s-a.s);
  const p=mix(a.p,b.p,t),q=mix(a.q,b.q,t);
  const width=len(p,q);
  return {p,q,width,at:d=>mix(p,q,d/width)};
}

function bedOutline(rows,inset){
  const a=rows[0].s,b=rows.at(-1).s;
  const radius=Math.min(1.68,interpolate(rows,a).width*.44,interpolate(rows,b).width*.44);
  const r=Math.max(.08,radius-inset);
  const samples=rows.map(q=>q.s).filter(s=>s>a+radius&&s<b-radius);
  for(let j=0;j<=4;j++){
    const u=Math.cos(j*Math.PI/8);
    samples.push(a+radius-r*u,b-radius+r*u);
  }
  const high=[],low=[];
  for(const s of samples.sort((x,z)=>x-z)){
    const {width,at}=interpolate(rows,s);
    const t=Math.max(0,a+radius-s,s-b+radius);
    const d=radius-Math.sqrt(Math.max(0,r*r-t*t));
    low.push(at(d));high.push(at(width-d));
  }
  return [...low,...high.reverse()];
}

export const islandRings=flowerbeds.map(rows=>bedOutline(rows,.062));
function divide({k,plants,walls},rows,i){
  const outer=islandRings[i],soil=bedOutline(rows,.206);
  const wide=i>=4;
  k.block(outer,.109,.204,0xb8b7aa);
  k.floor(soil,.318,0x60753e,k.foliage);
  walls.push({ring:outer,base:.09,height:.74});
  const s0=rows[0].s,s1=rows.at(-1).s;
  for(const s of [s0+.88,s1-.88]){
    const {p,q}=interpolate(rows,s),c=mix(p,q,.5);
    k.tube(c,c,.32,.91,.073,0x333d37);
    for(const h of [.48,.67,.84])k.tube(c,c,h,h+.061,.077,0xffca54,k.lights);
  }
  const variants=[0x425f2c,0x547d3c,0x698143,0x3f643e,0x366041];
  const blossom=[0xd56767,0xdc6960,0xfacdc8,0xef7d94,0xf5c468];
  for(let s=s0+.976;s<s1-.98;s+=wide?1.33:.686){
    const {width,at}=interpolate(rows,s);
    const n=wide?Math.max(4,Math.floor(width/1.61)):Math.max(1,Math.floor((width-.22)/.758));
    const v=Math.floor((s-s0)/8.8),tone=variants[(v+i)%variants.length];
    const end=Math.min(s-s0,s1-s);
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,d=.22+(width-.44)*t;
      const h=(wide?.45:.29)+plants.rand()*.085;
      const c=at(d),r=Math.min((width-.11)*.48,wide?1.18:.76);
      plants.leaf(c,.359+h*.62,r,h,j%2?tone:variants[(v+j+i+1)%variants.length]);
      if(!wide&&end>1.8&&plants.rand()<.39){
        const color=blossom[(v+i)%blossom.length];
        for(let u=0;u<3;u++){
          const theta=(u+plants.rand())*Math.PI*2/3;
          plants.bloom([c[0]+.216*Math.cos(theta),c[1]+.216*Math.sin(theta)],.348+h*1.52,.086,color);
        }
      }
    }
  }
}

// The wide islands use the same footprint for trunk positions, but stop
// short of the pedestrian paths across the two Xinjian refuges.
export const xinjianTrees=[];
for(const rows of flowerbeds.slice(4)){
  for(let s=rows[0].s+5;s<rows.at(-1).s-3.96;s+=7.78){
    const {width,at}=interpolate(rows,s);
    const x=Math.sin(s*11.5);
    xinjianTrees.push([...at(width*(.5+.093*x)),6.84+1.18*x,5.62+.72*x]);
    if(width>11.8)xinjianTrees.push([...at(width*.25),5.3-x,4.32-.57*x]);
  }
}

export function cruiseIslands(ctx){
  flowerbeds.forEach((rows,i)=>divide(ctx,rows,i));
}
