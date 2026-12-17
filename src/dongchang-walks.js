import {bankAxis as axis} from './fucheng-axis.js';
import {dongchangCrossing,dongtaiCrossing,portalGarden} from './dongchang-junctions.js';
import {groundRise} from './street-elevation.js';
import {roadName} from './lujiazui-footway.js';
import {join,samples,band,wall} from './dongchang-deck.js';
import {len,mix} from './pujiang-detail.js';

const south=axis(164957801),north=axis(10639415),east=axis(1255166880),west=axis(12655537);
const up=axis(47283775),down=axis(47283776);
const along=[
// road, start, end, offset to kerb, depth, interruptions
  [south,25.18,190.98,5.16,4.47,[75.14,134.32]],
  [north,17.3,182.64,5.17,4.56,[106.68]],
  [east,25.68,231.7,7.51,4.26,[81.1,140.2]],
  [west,41.27,246.83,7.82,4.37,[82.5,146]],
  [up,8.11,26.77,7.06,3.66,[]],
  [down,32.61,58.4,8.5,3.87,[48.31]],
];
const value=(r,s,d)=>{
  if(r===south)return Math.min(8.32,d+Math.max(0,s-158)*.156);
  if(r===north)return Math.min(7.63,d+Math.max(0,47-s)*.139);
  if(r===down)return Math.max(6.11,d-Math.max(0,s-41)*.295);
  return d;
};
// The carriageways separate around the planted median. Use both surveyed
// edges so the raised kerb stays clear even where the gap narrows to 1.3 m.
const medianSpans=[[26.36,69.62],[80.29,128.81],[139.34,191.78]];
export const yinchengBeds=medianSpans.map(([a,b])=>{
  const rows=samples(a,b,1.87,[...south.knots,a+.38,a+1.17,b-1.17,b-.38]).map(s=>{
    const left=south.at(s,-5.16),t=north.closest(...left).s,right=north.at(t,-5.15);
    const f=Math.min(.5,(Math.max(0,1-(s-a)/1.17,1-(b-s)/1.17)**2)*.5);
    return {l:mix(left,right,f),r:mix(right,left,f),p:mix(left,right,.5)};
  });
  return {rows,ring:[...rows.map(o=>o.l),...rows.slice(1,-1).reverse().map(o=>o.r)]};
});
function median({k,plants}){
  for(const {rows,ring}of yinchengBeds){
    k.block(ring,.04,.178,0xb4b4ac,k.deck);
    for(let i=1;i<rows.length;i++){
      const {l,r,p}=rows[i],a=rows[i-1];
      const w=len(l,r);
      const edge=(a,b)=>mix(a,b,.12/Math.max(.25,len(a,b)));
      band(k.foliage,edge(a.l,a.r),edge(l,r),edge(r,l),edge(a.r,a.l),.224,.224,0x586f45);
      if(w<.56)continue;
      for(let j=0;j<3;j++)plants.leaf(mix(p,a.p,j/3),.36,.41+plants.rand()*.09,
        .197+plants.rand()*.15,0x617d45,Math.min(.68,w*.43));
      if(w>2.36)for(const side of [l,r])plants.leaf(mix(side,p,.39),.42,.64,.39,0x6e8444);
    }
  }
}
export const avenueWalks=along.map(([r,a,b,d,w,open])=>{
  const rows=samples(a,b,2.45,[...r.knots,158,178.26,29.34,47,41,49.11,
    ...open.flatMap(s=>[s-4.8,s-3.26,s+3.26,s+4.8])]);
  const at=(s,z)=>r.at(s,value(r,s,d)+z);
  return {r,a,b,d,w,open,rows,at,line:rows.map(s=>at(s,w*.54))};
});
export const avenueTrees=[];
for(const {r,a,b,d,open}of avenueWalks.slice(0,4)){
  for(let s=a+4.72;s<b-3;s+=r===north||r===south?9.67:8.15){
    if(open.some(m=>Math.abs(m-s)<5.1))continue;
    const p=r.at(s,value(r,s,d)+1.54),height=7.84+1.64*Math.cos(s*3.7);
    avenueTrees.push([...p,height,height*.737]);
  }
}
function walks(k){
  for(const {a,b,w,open,rows,at}of avenueWalks){
    const ramp=s=>Math.max(0,Math.min(1,(s-a)/3.24,(b-s)/3.24,...open.map(v=>(Math.abs(v-s)-3.26)/1.54)));
    const height=s=>.106+groundRise(...at(s,0))+.091*ramp(s);
    join([a-.43,...rows,b+.43],(s,t)=>{
      const y=height(s),Y=height(t);
      const strip=(u,v,z,c)=>band(k.deck,at(s,u),at(t,u),at(t,v),at(s,v),y+z,Y+z,c);
      strip(0,w,0,0xb6b5b0);
      strip(0,.224,.005,0xc7c6bf);
      strip(w*.72-.159,w*.72+.16,.008,0xd0b270);
      strip(w*.72-.016,w*.72+.016,.012,0xb28f60);
      wall(k.solid,at(s,0),at(t,0),y,Y,-.263,.003,0x969894);
    });
  }
}
function corners(k){
  const c=dongchangCrossing.boundary,d=dongtaiCrossing.boundary;
  // Each apron ends at a kerb. Join the two adjacent dropped walks
  // behind the zebra using the *same* vertices used by the asphalt.
  const rings=[
    [...c.slice(0,6),[380.2,-764.6],[384.35,-751.69],[381.28,-743.17],[379.13,-741.89]],
    [...c.slice(6,12),[453.26,-766.95],[434.63,-765.07],[423.04,-765.04],[419.26,-769.61],[414.63,-779.97]],
    [...c.slice(12,20),[453.68,-711.64],[447.12,-723.96],[447.63,-731.31],[455.74,-735.24]],
    [...c.slice(20),[394.6,-700.73],[404.95,-702.66],[414.37,-703.15],[424.54,-692.61]],
    [...d.slice(0,7),[651.13,-837.89],[652.9,-821.95],[646.82,-810.84],[632.55,-806.45]],
    [...d.slice(7,13),[705.24,-842.06],[692.45,-837.28],[683.9,-847.23]],
    [...d.slice(-6),[638.82,-775.87],[662.3,-778.18],[676.71,-775.86],
      [697.77,-779.67],[715.99,-785.96]],
  ];
  for(const ring of rings)k.floor(ring,.131,0xbdbbb4);
}
function floralIsland({k,plants}){
  const mid=[696.56,-808.53];
  const shrink=f=>portalGarden.map(p=>mix(mid,p,f));
  k.block(portalGarden,.018,.202,0xaba99e,k.deck);
  k.floor(shrink(.94),.226,0x4a653a,k.foliage);
  k.floor(shrink(.81),.237,0x7e8b45,k.foliage);
  for(const [scale,tint] of [[.861,0xc0643c],[.664,0xe7a542],[.424,0x985893]]){
    const ring=shrink(scale);
    ring.forEach((p,i)=>{
      const q=ring[(i+1)%ring.length],n=Math.ceil(len(p,q)/.49);
      for(let j=0;j<n;j++){
        const x=mix(p,q,j/n);
        plants.leaf(x,.337,.382,.21,0x536d3a);
        plants.bloom(x,.492+plants.rand()*.118,.213,tint);
      }
    });
  }
}
export function dockWalks(ctx){
  const {k}=ctx;
  median(ctx);
  walks(k);
  corners(k);
  floralIsland(ctx);
  for(const [r,s,d,id] of [[south,184.71,10.05,18],[north,33.58,8.65,18],
      [west,243.61,9.51,4],[east,34.72,9.04,4],[up,17.26,8.64,20],[down,40.75,10.48,20]]){
    roadName(k,r.at(s-2.26,d),r.at(s+2.26,d),id,.098);
  }
}
