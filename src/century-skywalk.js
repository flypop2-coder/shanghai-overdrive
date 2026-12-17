import {stationBoard,stationLights,subwayEntrances} from './lujiazui-station.js';
import * as T from 'three';
import {Batch,linear} from './city-geometry.js';
import {detailKit,edges,frame,len,mix,pt} from './pujiang-detail.js';
import {planting} from './river-planting.js';
import {surveyPierFrames} from './survey-bridge-piers.js';
import {exposedRail} from './survey-stair-joints.js';
import {circlePoint,pearlWidth,pearlY} from './pearl-site.js';
import {centuryDeck as rim,centuryY as y,centuryWays,floatingRoof,stationExits} from './century-site.js';

const steel=0x858d8d,aluminium=0xc4c6c1,slate=0x545e61;
const pane=linear(0x65979b);
const labels=[
  ['麦当劳','McDonald’s','#4b3029'],['陈香贵','CHEN XIANG GUI','#254853'],
  ['星巴克','STARBUCKS','#174e42'],['冰雪皇后','DAIRY QUEEN','#923b40'],
  ['和府捞面','HEFU NOODLE','#452927'],['↑  明珠环    ·    东方明珠','PEARL RING   /   ORIENTAL PEARL','#174655'],
  ['国金中心  →','SHANGHAI IFC','#174655'],['陆家嘴中心绿地  ↑','LUJIAZUI CENTRAL GREEN','#174655'],
  ['东方浮庭','LUJIAZUI','#5b5750'],['陆家嘴站','LUJIAZUI STATION','#28496a'],
  ['上海国金中心','SHANGHAI IFC','#383735'],['无障碍电梯','LIFT','#294d5e'],
  ...stationExits.map(([i])=>[i]),
];
function lettering(){
  if(typeof document==='undefined')return null;
  const el=document.createElement('canvas');el.width=1024;el.height=192*labels.length;
  const ctx=el.getContext('2d');ctx.scale(1,.75);ctx.textAlign='center';ctx.textBaseline='middle';
  labels.forEach(([top,lower,col],i)=>{
    if(i>=12){
      ctx.save();ctx.translate(0,i*256);stationBoard(ctx,top);ctx.restore();
      return;
    }
    ctx.fillStyle=col;ctx.fillRect(0,i*256,1024,256);ctx.fillStyle='#fff8de';
    ctx.font='600 111px "PingFang SC",sans-serif';ctx.fillText(top,512,i*256+91,955);
    ctx.font='500 53px sans-serif';ctx.fillText(lower,512,i*256+191,940);
  });
  const t=new T.CanvasTexture(el);t.anisotropy=4;t.colorSpace=T.SRGBColorSpace;return t;
}
function label(batch,a,b,h,H,index){
  const top=1-(index+.006)/labels.length,bottom=top-.988/labels.length;
  batch.quad(pt(a,h),pt(b,h),pt(b,h+H),pt(a,h+H),[1,1,1],[[0,bottom],[1,bottom],[1,top],[0,top]]);
}

// A tapered, graded joint between the higher circular deck and the
// station forecourt. The two edges follow different radii at the seam.
function approach(k,panes){
  const ends=[rim[0],rim.at(-1)];
  const row=(r,h)=>[h,...[-.449,-.321].map(a=>circlePoint(a,pearlWidth/2+r))];
  const rows=[row(-.19,pearlY-.002),row(.27,pearlY),[y,...ends]];
  for(let i=1;i<rows.length;i++){
    const [h,a,b]=rows[i-1],[H,c,d]=rows[i];
    k.deck.quad(pt(a,h),pt(c,H),pt(d,H),pt(b,h),linear(0xd7cfc0),[[0,0],[3,0],[3,1.48],[0,1.48]]);
    k.solid.quad(pt(a,h-.84),pt(c,H-.84),pt(d,H-.84),pt(b,h-.84),linear(steel));
    for(const [p,q] of [[a,c],[b,d]]){
      const strip=(batch,low,high,col)=>batch.quad(pt(p,h+low),pt(q,H+low),pt(q,H+high),pt(p,h+high),col);
      strip(k.solid,-.86,.04,linear(aluminium));
      if(i===1)continue;
      strip(k.walls,-.14,1.23,pane);strip(panes,.11,1.10,pane);
      strip(k.lights,-.37,-.29,linear(0xffda93));
      k.tube(p,q,h+1.15,H+1.15,.062,steel);
      for(let j=0;j<=12;j++)k.box(mix(p,q,j/12),h+(H-h)*j/12,.078,.078,1.15,steel);
    }
  }
}

function railing(k,plants,panes,a,b){
  const f=frame(a,b),L=f.lengthM;
  if(L<.01)return;
  k.face(k.walls,a,b,y-.1,1.33,steel);
  k.beam(a,b,y-.07,.19,.21,steel);
  k.beam(a,b,y+1.12,.133,.068,aluminium);
  const count=Math.ceil(L/1.67);
  for(let j=0;j<count;j++){
    const s=j*L/count,t=(j+1)*L/count;
    k.box(f(s),y,.075,.075,1.14,steel);
    if(t-s>.1)panes.quad(pt(f(s+.04),y+.13),pt(f(t-.04),y+.13),pt(f(t-.04),y+1.09),pt(f(s+.04),y+1.09),pane);
  }
  k.box(b,y,.075,.075,1.14,steel);
  if(L<3)return;
  k.face(k.lights,f(0,.101),f(L,.101),y+.127,.026,0xffe3bf);
  k.beam(f(.18,-.16),f(L-.18,-.16),y+.49,.34,.29,slate);
  k.beam(f(.18,-.16),f(L-.18,-.16),y+.75,.38,.045,0x90938a);
  for(let s=.33;s<L-.24;s+=.327){
    const h=y+.88+plants.rand()*.10;
    plants.leaf(f(s,-.15),h-.1,.27,.21,plants.rand()<.54?0x55723a:0x305c24);
    if(Math.sin(s*.53)<-.69)continue;
    for(let j=0;j<2;j++)plants.bloom(f(s+.145*j,-.235+.16*j),h+.05+plants.rand()*.087,
      .083+plants.rand()*.043,[0xed5574,0xffbac7,0xe23464,0xfff4df][Math.floor(plants.rand()*4)]);
  }
}

function deck(k,plants,panes,streets,openings){
  approach(k,panes);
  k.floor(rim,y,0xdad4c8);
  k.floor(rim,y-.94,0x838987,k.solid);
  edges(rim,(a,b,i)=>{
    if(i===33)return;
    k.face(k.solid,a,b,y-.96,.965,aluminium);
    // Only the open perimeter gets a railing. The covered shops and
    // the IFC threshold replace the rail on their respective edges.
    if((i>=2&&i<=5)||i===25||i===26)return;
    const f=frame(a,b),L=f.lengthM;
    k.face(k.lights,f(0,-.018),f(L,-.018),y-.32,.067,0xffdfab);
    k.beam(f(0,.31),f(L,.31),y-.017,.42,.026,0x989484);
    k.beam(f(0,.61),f(L,.61),y-.017,.057,.026,0x625f59);
    for(let s=2.6;s<L-.48;s+=2.6)k.beam(f(s,-.016),f(s,.024),y-.935,.036,.91,0x747c7d);
    if(i===20){
      railing(k,plants,panes,a,f(11.56));
      railing(k,plants,panes,f(15.08),b);
    }else for(const [p,q] of exposedRail(a,b,y,openings))railing(k,plants,panes,p,q);
  });
  // Use the same clearance-checked stations as the driving survey. Do
  // not place a second support at the short stair spur or inside the ring.
  for(const [,line,,,id] of streets.lines){
    if(!centuryWays.has(id)||id===553692632)continue;
    const d=[0];
    for(let j=1;j<line.length;j++)d.push(d.at(-1)+len(line[j-1],line[j]));
    for(const pier of surveyPierFrames(id,line,d,()=>y)){
      const p=[pier.x,pier.z];
      if(len(p,line[0])<.2)continue;
      const f=frame(line[pier.segment-1],line[pier.segment]),s=len(line[pier.segment-1],p);
      k.tube(p,p,-.4,5.29,.353,0x989991,k.solid,12);
      k.tube(p,p,4.93,5.43,.403,0x767c7b,k.solid,12);
      k.beam(f(s,-2.23),f(s,2.23),5.29,.825,.27,0x747f82);
      for(const u of [-1,1])k.tube(p,f(s,1.48*u),4.4,5.4,.145,steel);
    }
  }
}

function shops(k,plants,type){
  const f=frame(rim[2],rim[4]),L=f.lengthM;
  // Painted soffit and two stepped bands of roof planting. Heights and
  // mullion spacings are inferred from the two-storey street frontage.
  k.block(floatingRoof,12.31,.38,0xb3b5ac);
  const lawn=[[137.64,-1641.74],[126.84,-1623.02],[207.28,-1592.12],[214.34,-1604.82],[147.94,-1636.69]];
  k.block(lawn,12.69,.18,0x667744,k.foliage);
  for(const loop of [lawn,floatingRoof])edges(loop,(a,b)=>k.beam(a,b,12.65,.18,.31,0xd6d6ce));
  for(let j=0;j<3;j++){
    const a=f(11+j*2.3,-6.38-j*2.95),b=f(L-6-j*.6,-6.38-j*2.95);
    k.beam(a,b,12.86,2.84,.12,j===2?0x416039:0x435d2b);
    for(let s=0;s<len(a,b);s+=1.1){
      plants.leaf(mix(a,b,s/len(a,b)),13.03,.95,.31+plants.rand()*.19,j%2?0x40572c:0x53712d);
    }
  }
  for(const d of [-4.64,-13.81])k.beam(f(10,d),f(L-4,d),12.85,.29,.22,0xc9c6b6);
  k.beam(f(-1,1.73),f(L+1,1.73),11.99,4.15,.51,0xc2c3ba);
  k.face(k.lights,f(-1,3.82),f(L+1,3.82),12.04,.084,0xffedc2);
  const bays=[0,20,33,48,60,L];
  // Two horizontal bays across the western return below the roof fascia.
  const out=frame(floatingRoof[0],rim[2]),W=out.lengthM;
  for(let i=0;i<10;i++){
    const s=i*W/10,t=(i+1)*W/10;
    k.face(k.solid,out(s,.24),out(t,.24),.03,12.38,0x495859);
    for(const h of [.18,6.56]){
      k.face(k.glass,out(s,.27),out(t,.27),h,4.46,0x829492);
      k.beam(out(s,.38),out(t,.38),h+4.5,.38,.51,0x99a5a3);
    }
    k.box(out(s,.34),.1,.1,.124,12.18,steel);
  }
  k.beam(out(0,.53),out(W,.53),5.62,.82,.79,aluminium);
  k.face(k.lights,out(0,.951),out(W,.951),5.78,.053,0xffe8b6);
  label(type,out(W/2-3.16,.59),out(W/2+3.16,.59),9.14,1.56,8);
  for(let i=1;i<bays.length;i++){
    const a=bays[i-1],b=bays[i],m=(a+b)/2,n=Math.round((b-a)/1.57);
    k.beam(f(a,.15),f(b,.15),y+.02,.18,5.48,slate);
    k.beam(f(a,.35),f(b,.35),y+3.59,.5,1.46,[0x53423b,0x385865,0x233d37,0x843939,0x432626][i-1]);
    label(type,f(m-2.62,.615),f(m+2.62,.615),y+3.66,1.29,i-1);
    for(let j=0;j<n;j++){
      const s=a+(b-a)*j/n,t=a+(b-a)*(j+1)/n;
      k.face(k.glass,f(s,.266),f(t,.266),y+.08,3.52,0x738183);
      k.box(f(s,.295),y+.05,.085,.11,3.58,0x494f4e);
      if(Math.abs((s+t)/2-m)<1.31){
        k.beam(f(s,.36),f(t,.36),y+2.65,.12,.08,aluminium);
        for(const u of [s+.15,t-.15])k.box(f(u,.4),y+.78,.037,.073,.73,aluminium);
      }
    }
    k.beam(f(a,.36),f(b,.36),y+1.13,.035,.048,0xced4cc);
  }
  for(let s=1.2;s<L;s+=8.37){
    const p=f(s,3.12);
    k.tube(p,p,y,12,.25,0xc3c3b8,k.solid,10);
    k.tube(p,p,y,y+2.85,.36,slate,k.walls,8);
    for(let j=0;j<8;j++)plants.leaf(p,y+.65*j+.6,.48,.675,j%3?0x426137:0x627237);
    k.tube(p,p,y,y+.42,.502,slate,k.solid,10);
  }
  // Seat backs face the inner edge. Keep the way to the station flight clear.
  for(const i of [30,21]){
    const f=frame(rim[i],rim[i+1]);
    for(let s=4;s<f.lengthM-4;s+=14)k.bench(f(s,1.03),f(s+2.31,1.03),y);
  }
  const corner=frame(rim[4],rim[5]);
  k.beam(corner(0,.14),corner(18,.14),y,.19,5.72,0x476063);
  k.face(k.glass,corner(.16,.26),corner(17.9,.26),y,3.4,0x91a6a9);
  label(type,corner(5,.28),corner(12,.28),y+3.67,1.68,8);
}

// Measured from the shoulders rather than the road centreline. The west
// garden widens as it approaches the roundabout, then narrows towards
// the two tunnel mouths. Use low planting to leave the sightlines open.
function median(k,plants){
  const rows=[
    [69,-1571,3.1],[74,-1569,6.4],[90,-1565,7.7],[107,-1561,7.6],
    [132,-1553,7.0],[147,-1547,5.8],[162,-1541,4.8],[187,-1529.5,4.6],
    [211,-1519,4.8],[251,-1501,4.9],[288,-1484,4.7],[302,-1477.4,4.6],[310,-1473.7,2],
  ];
  const p=([x,z,w],u)=>[x,z+w*u];
  const rim=rows.map(r=>p(r,-1)).concat(rows.toReversed().map(r=>p(r,1)));
  k.floor(rim,.108,0x57703e,k.foliage);
  edges(rim,(a,b)=>k.beam(a,b,-.26,.23,.42,0xa49e8c));
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],L=b[0]-a[0];
    for(const side of [-1,1]){
      const q=(t,d)=>mix(p(a,side*d),p(b,side*d),t);
      k.floor([q(0,.69),q(0,.94),q(1,.94),q(1,.69)],.142,0x3a5a2b,k.foliage);
      for(let s=.4;s<L;s+=.94){
        plants.leaf(q(s/L,.816),.268,.66,.273+.09*plants.rand(),i%2?0x456b36:0x607f3c);
        if(i<=5&&plants.rand()<.71)plants.bloom(q(s/L,.8),.548,.134,s%2>.9?0xffdcad:0xedaa82);
      }
    }
    if(i>=6)continue;
    for(let s=.6;s<L;s+=1.56){
      const pos=mix(p(a,0),p(b,0),s/L);
      const r=.53+.4*plants.rand();
      plants.leaf(pos,.42,r,.38,plants.rand()<.6?0x55803a:0x607934);
      for(let j=0;j<5;j++){
        const t=2*Math.PI*j/5;
        plants.bloom([pos[0]+r*.57*Math.sin(t),pos[1]+r*.57*Math.cos(t)],.735,.211,
          i%2?0xe7c096:0xf09983);
      }
    }
  }
}

function directions(k,type){
  // Read from the approaching side of the fork. Set the posts towards
  // the edge and keep the middle of each walking route clear.
  for(const [i,offset,index,reverse] of [[23,3.4,7,5],[28,4,6,5],[15,9,5,7],[30,4,9,5]]){
    const f=frame(rim[i],rim[i+1]),s=offset;
    const at=(u,v=0)=>f(s+v,1.96+u);
    const post=at(-1.04);
    k.tube(post,post,y,y+2.67,.067,slate,k.solid,8);
    k.beam(at(-1.2),at(1.2),y+2.07,.126,.624,0x244552);
    label(type,at(1.14,.08),at(-1.14,.08),y+2.09,.58,index);
    label(type,at(-1.14,-.08),at(1.14,-.08),y+2.09,.58,reverse);
  }
}

function entrances(k,type,panes,plants){
  // At the eastern head the stair turns north and doubles back, while
  // the accessible lift (node 4470914092) faces west from the steel rim.
  const lift=frame(rim[20],rim[21]),mid=13.32;
  const corners=[[mid-1.76,0],[mid-1.76,-3.58],[mid+1.76,-3.58],[mid+1.76,0]].map(p=>lift(...p));
  edges(corners,(a,b,i)=>{
    k.face(k.walls,a,b,-.2,10.3,steel);
    k.tube(a,a,-.23,10.16,.112,steel);
    if(i===3)return;
    for(const h of [.11,3.25,6.48,9.65])k.beam(a,b,h,.156,.16,aluminium);
    panes.quad(pt(a,.1),pt(b,.1),pt(b,9.89),pt(a,9.89),pane);
    const c=mix(a,b,.5);
    k.tube(c,c,.03,9.94,.057,steel);
  });
  k.block(corners,9.85,.34,aluminium);
  k.block([lift(mid-1.19,-.6),lift(mid-1.19,-2.95),lift(mid+1.19,-2.95),lift(mid+1.19,-.6)],5.96,2.88,0x627579);
  for(const h of [.12,y]){
    k.beam(lift(mid-1.78,0),lift(mid+1.78,0),h,.175,3.32,0x475659);
    for(const s of [-1,1]){
      k.beam(lift(mid+s*.012,.115),lift(mid+s*.84,.115),h,.071,2.34,0x9ca6a7);
      k.box(lift(mid+s*.884,.18),h,.11,.11,2.47,aluminium);
    }
    k.beam(lift(mid-.92,.15),lift(mid+.92,.15),h+2.37,.186,.14,aluminium);
    k.face(k.lights,lift(mid-.82,.245),lift(mid+.82,.245),h+2.3,.058,0xffe2b1);
    label(type,lift(mid-1.28,.115),lift(mid+1.28,.115),h+2.58,.614,11);
  }
  // The shared IFC arcade owns the doorway on the two end facets.
  subwayEntrances(k,(...args)=>label(type,...args),panes,plants);
}

export function createCenturySkywalk(streets,openings,night){
  if(!streets.lines.some(r=>r[4]===104439072))return;
  const k=detailKit(),plants=planting(7531745),panes=new Batch(),type=new Batch();
  deck(k,plants,panes,streets,openings);
  shops(k,plants,type);
  entrances(k,type,panes,plants);
  directions(k,type);
  median(k,plants);
  const model=k.finish(night,false),flowers=plants.install(model),set=model.setNight;
  const glass=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.285});
  const board=new T.MeshBasicMaterial({map:lettering()});
  const rails=panes.mesh(glass),signs=type.mesh(board);
  rails.name='世纪天桥 · 玻璃护栏';signs.name='东方浮庭 · 沿街店招';
  model.group.add(rails,signs);model.group.name='陆家嘴 · 东方浮庭与世纪天桥';
  const paving=model.group.getObjectByName('花岗岩广场与步道').material;
  const applyStationLights=stationLights(paving);
  model.setNight=value=>{
    set(value);flowers(value);applyStationLights(value);
    board.color.setScalar(value?1.47:.91);glass.color.setScalar(value?.43:1);
    paving.emissive.setHex(value?0x403935:0);
  };
  const release=model.release;
  model.release=()=>{board.map?.dispose();board.dispose();glass.dispose();release();};
  model.setNight(night);
  return model;
}
