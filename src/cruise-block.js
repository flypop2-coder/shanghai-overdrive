import {stationStairs} from './magnolia-station.js';
import {circle,edges,frame,len,mix} from './pujiang-detail.js';

// East Changzhi / Xinjian / Tangshan, on the local axes of Exit 1.
// Two visible work areas in the 2026 orthophoto. They deliberately do
// not represent cadastral boundaries or the massing of the proposed tower.
const at=stationStairs[0].at;
const east=[
  [-65.98,-8.78],[-21.45,-10.731],[-17.75,-5.9],[-18.65,2.56],[-17.3,10.54],
  [-10.26,12.8],[3.49,11.62],[17.15,4.731],[22.03,12.41],[25.11,22.83],
  [27.85,29.66],[18.97,37.48],[27.28,68.1],[36.92,102.84],[50.69,151.15],
  [-19.37,159.22],[-29.52,119.71],[-35.89,114.21],[-45.41,98.1],[-55.48,55.14],[-71.61,-2.96],
];
const west=[
  [38.21,104.55],[48.74,96.52],[67.62,101.07],[86.64,105.76],[105.57,108.43],
  [109.036,100.27],[113.12,83.67],[125.29,79.26],[135.14,148.56],[52.69,151.08],
];
export const worksAreas=[east,west].map(at.path);
export const worksLabel=at(-15.63,64.38);
export const worksTitles=['北 外 滩','NORTH   BUND','67 街坊','东长治路  ·  新建路'];
const cap=0x919b96,base=0x667069,cream=0xd5d4ca,steel=0x52605b;

function hoarding({k,walls},p,q,j,offset,gate){
  const f=frame(p,q),l=f.lengthM,n=Math.max(1,Math.round(l/3.12)),w=l/n;
  k.beam(p,q,-.16,.33,.513,base);
  // Keep the backing behind the lettering even after distant posts
  // are culled. The cap and the foot project beyond the backing.
  k.block([f(0,-.065),f(l,-.065),f(l,.065),f(0,.065)],.321,1.987,cream);
  k.beam(p,q,2.287,.22,.138,cap);
  walls.push({ring:[f(-.053,-.156),f(l+.053,-.156),f(l+.053,.156),f(-.053,.156)],
    base:-.16,height:2.594});
  for(let i=0;i<n;i++){
    const a=i*w,b=a+w,m=(a+b)/2;
    k.beam(f(a-.065),f(a+.065),.284,.227,2.173,steel);
    if(i%4===1){
      k.beam(f(a-.145),f(a+.145),2.417,.245,.126,base);
      k.beam(f(a-.117),f(a+.117),2.535,.219,.078,0xd2d1af);
    }
    // Corrugated leaves in the fence. Retain a continuous collision
    // line at both entrances while the work area is closed.
    if(gate>=0 && (i===gate||i===gate+1)){
      k.beam(f(a-.149),f(a+.149),.132,.473,2.696,steel);
      k.beam(f(a),f(b),.183,.238,2.228,0x35585e);
      for(let r=0;r<10;r++)k.beam(f(a+(r+.19)*w/10),f(a+(r+.79)*w/10),.287,.259,2.076,0x457179);
      k.beam(f(a),f(b),.563,.281,.139,0xe4bf64);
      if(i>gate)k.beam(f(b-.14),f(b+.14),.132,.473,2.696,steel);
      continue;
    }
    if((i+j)%5!==1&&i!==Math.floor(n/2))continue;
    if(w<2.34)continue;
    const tint=(i+j)%3===1?0x236257:0x2a4854;
    k.beam(f(a+.123),f(b-.123),.421,.154,1.742,tint);
    // Both rings are clockwise in world X/Z. Advance to the right
    // when reading the outside of each panel.
    const sign=(id,span,y,h)=>k.sign(f(m+span,-.09),f(m-span,-.09),y,h,offset+id,0xf3f1e3);
    sign((i+j)%2===0?2:0,Math.min(1.056,w*.38),1.302,.409);
    sign((i+j)%2===0?3:1,Math.min(1.091,w*.4),.964,.172);
    k.beam(f(a+.16,-.085),f(b-.16,-.085),.59,.021,.041,0xc5be9c);
  }
}

function siteCover({k}){
  const [right,left]=worksAreas;
  const [se,nw,north,sw]=right.slice(13,17);
  // Shared edges, even at the corners. A second ground sheet underneath
  // the concrete produces a checkerboard at the height of the viewing deck.
  k.floor([...right.slice(0,14),...right.slice(16)],.088,0x79825c,k.foliage);
  const top=mix(left[9],left[8],.468),bank=mix(left[3],left[4],.179);
  k.floor([left[9],...left.slice(0,4),bank,top],.088,0x998f7e,k.deck);
  k.floor([top,bank,...left.slice(4,9)],.088,0x929164,k.foliage);
  // Poured fields, with the joints built into the tiling.
  const a=t=>mix(sw,north,t),b=t=>mix(se,nw,t);
  const node=(i,j)=>mix(a(j/11),b(j/11),i/15);
  for(let j=0;j<11;j++)for(let i=0;i<15;i++){
    const tint=[0xb9b6aa,0xbfbbb0,0xb8b8af,0xbcb8aa,0xc4bfb4][(i*i+2*i*j+3*j)%5];
    k.floor([node(i,j),node(i,j+1),node(i+1,j+1),node(i+1,j)],.088,tint,k.solid);
  }
}

function treeGrates({k},crowns){
  // Include only the two rows rooted in the stone apron. The median and
  // station planting use soil beds. Keep grates flush with the paving.
  for(const [x,z]of crowns){
    const [s,t]=at.local(x,z);
    if(t<1||t>151||s< -83+(t-4)*.229||s>Math.min(-30,-67+.291*t))continue;
    const center=[x,z];
    k.block(circle(center,.721,12),.144,.042,0x636966);
    k.floor(circle(center,.634,12),.189,0x353932,k.solid);
    k.floor(circle(center,.287,12),.197,0x4a4034,k.solid);
    edges(circle(center,.656,12),(p,q)=>{
      k.beam(mix(center,p,.449),p,.186,.059,.023,0x797971);
      k.beam(mix(center,p,.786),mix(center,q,.786),.186,.045,.022,0x686b61);
    });
  }
}

export function cruiseBlock(ctx,offset,trees){
  treeGrates(ctx,trees);
  siteCover(ctx);
  worksAreas.forEach((ring,index)=>{
    edges(ring,(p,q,j)=>{
      const gate=index===0&&j===14?5:index===1&&j===8?8:-1;
      if(len(p,q)>.003)hoarding(ctx,p,q,j,offset,gate);
    });
  });
}
