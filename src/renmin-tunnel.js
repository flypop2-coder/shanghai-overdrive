import {Group} from 'three';
import {Batch,linear,meshInto,WHITE} from './city-geometry.js';
import {roadAsphalt} from './asphalt-coverage.js';
import {walkSurface} from './walk-surfaces.js';
import {label} from './xinjian-tunnel.js';
import {renminPortals} from './renmin-portals.js';
import joints from '../tools/surveys/renmin-joins.json' with {type:'json'};

const palette=Object.fromEntries(Object.entries({
  wall:0xc6b69f,pale:0xd0c4ac,divider:0x978a79,limestone:0xd5c9b4,
  panel:0xe1decf,cream:0xd6c193,sky:0xb5cdd2,skirt:0x888b8c,
  stone:0xb1ada6,white:0xdedcd3,gutter:0x5a6261,metal:0x545c61,
  rail:0x838c91,glass:0xa4d5d5,lid:0x292b31,rib:0x3b3f43,slot:0x171b1f,
  black:0x10151a,orange:0xffb641,green:0x30ff9c,ruby:0xe33329,
  tint:0x456034,hedge:0x739047,wine:0x663647
}).map(([k,v])=>[k,linear(v)]));
const light=[2.33,2.42,2.24];
const pt=(p,u,h=0)=>[p.x-u*p.tz,p.y+h,p.z+u*p.tx];
const clamp=t=>Math.max(0,Math.min(1,t));

// Limits of parallel pavement overlap, in metres along the smoothed
// driving trajectories. A fork first opens in one wall. The other three
// walls follow the two new kerbs, not a symmetrical gap in the tunnel.
function surfaceOpenings(road){
  const l=road.length;
  switch(road.id){
    case 'renmin-pudong':return [[0,17.3,1],[l-28,l,1]];
    case 'renmin-puxi':return [[0,23,1],[l-45,l,1]];
    case 'renmin-henan-in':return [[0,41,-1]];
    case 'renmin-henan-out':return [[l-94,l,1],[l-45,l,-1]];
    case 'renmin-pucheng':return [[l-19.6,l,1]];
    default:return [];
  }
}

// Stitch the two end profiles on the branch's chunk. The two decks
// may have different longitudinal grades and the Ring has a deeper soffit.
function junctionEnd(shell,a,b,tip){
  const c=palette;
  const at=([x,y,z,u,v,ring],offset,h,dr=offset,hr=h)=>
    [x+u*(ring?dr:offset),y+(ring?hr:h),z+v*(ring?dr:offset)];
  const panel=(lo,hi,col)=>shell.quad(at(a,...lo),at(b,...lo),at(b,...hi),at(a,...hi),col);
  const low=[-.105,-.11,-.085,-.05],kerb=[.018,.369,.012,.37],sill=[.054,.684,.087,.76];
  const ledge=[.153,.684,.195,.76],top=[.143,4.55,.194,4.48],lid=[.015,4.965,-.34,4.98];
  panel(low,kerb,c.skirt);
  panel(kerb,sill,c.stone);
  panel(sill,ledge,c.pale);
  const tile=[.138,.756,.186,.96];
  panel(ledge,tile,c.divider);
  // Backing covers the tile recesses at the ends of each horizontal
  // course, including the rounded position of the parent wall.
  panel(ledge,[.153,4.55,.194,4.48],c.divider);
  for(let i=0;i<10;i++){
    const span=k=>[.138,.756+.3794*k,.186,.96+.352*k];
    panel(span(i),span(i+1),tip?(i%2?c.black:c.orange):(i%4<2?c.panel:c.cream));
  }
  panel([.138,4.55,.186,4.48],top,c.divider);
  panel(top,lid,c.rib);
  panel(lid,[-.23,5.01,-.55,5.02],c.lid);
  panel(low,[.28,-.115],c.gutter);
}

export function renminRoad(road,start,end,mats){
  const root=new Group(),deck=new Batch(),shell=new Batch(),paint=new Batch(),
    lamps=new Batch(),signs=new Batch(),glass=new Batch();
  root.name=road.data.name+' · '+start;
  const from=Math.max(0,start),last=Math.min(end,road.length);
  if(last<=from)return root;
  const tube=road.data.underpasses[0],[enter,exit]=tube.covered;
  const {shield,merge,fork}=road.data.renmin;
  const inside=s=>s>=from&&s<last;
  const joint=joints[road.id];
  const gaps=[...surfaceOpenings(road),...joint.open];
  for(const [s,tip,a,b] of joint.ends)if(inside(s))junctionEnd(shell,a,b,tip);
  const open=(s,side)=>gaps.some(([a,b,d])=>s>a&&s<b&&d===side);
  const arch=s=>shield?clamp(Math.min(s-shield[0],shield[1]-s)/35):0;
  const ceiling=(s,u)=>4.97+arch(s)*(Math.sqrt(5.14**2-u*u)-3.63);
  const knots=new Set([from,last]);
  const width=s=>road.roadEdges(s)[1];
  const station=(s,u,h=0)=>pt(road.at(s),u,h);
  const row=(batch,s,a,b,y,Y,c)=>batch.quad(station(s,a,y),station(s,b,y),station(s,b,Y),station(s,a,Y),c);
  function words(s,id,a,b,y,Y){
    label(signs,id,station(s,a,y),station(s,b,y),station(s,b,Y),station(s,a,Y));
  }
  const signal=(s,d,y=4.35)=>{
    if(!inside(s))return;
    row(shell,s,d-.341,d+.341,y,y+.54,palette.black);
    const p=road.at(s-.033);
    for(const t of [-1,1])lamps.quad(pt(p,d,y+.05),pt(p,d+t*.223,y+.25),
      pt(p,d+t*.223,y+.357),pt(p,d,y+.157),palette.green);
    row(lamps,s-.032,d-.044,d+.044,y+.155,y+.475,palette.green);
  };
  // Split at all changes of width, material and ownership. Keep the
  // pattern continuous across independent 240 m streaming chunks.
  for(const s of [tube.start,enter,exit,tube.end,...gaps.flatMap(([a,b])=>[a,b]),
    ...road.data.carriageway.rows.map(r=>r[0]),...(shield??[])]){
    if(s>from&&s<last)knots.add(s);
  }
  for(let s=3*Math.ceil(from/3);s<last;s+=3)knots.add(s);
  const stations=[...knots].sort((a,b)=>a-b);
  const c=palette;
  const south=road.id==='renmin-pudong',west=road.id==='renmin-puxi';
  for(let j=1;j<stations.length;j++){
    const s=stations[j-1],t=stations[j],mid=(s+t)/2,w=width(s),W=width(t);
    const a=road.at(s),b=road.at(t),closed=mid>enter&&mid<exit;
    const band=(batch,u,y,v,h,col,U=u,Y=y,V=v,H=h)=>
      batch.quad(pt(a,u,y),pt(a,v,h),pt(b,V,H),pt(b,U,Y),col);
    band(deck,-w,0,w,0,WHITE,-W,0,W,0);
    const lanes=road.carriageway(mid).forward;
    if(lanes===2&&(mid%9<3||mid>fork-51&&mid<fork+2||mid>merge-19&&mid<merge+6))
      band(paint,-.079,.023,.079,.023,c.white);
    const box=mid>tube.start&&mid<tube.end;
    const gapsHere=[open(mid,-1),open(mid,1)];
    for(const side of [-1,1]){
      const face=(batch,a,y,b,h,tint,Y=y,H=h)=>
        band(batch,side*(w+a),y,side*(w+b),h,tint,side*(W+a),Y,side*(W+b),H);
      if(gapsHere[side<0?0:1]){
        if(closed){
          face(shell,-.06,5.012,.48,5.012,c.lid);
          face(shell,-.03,-.026,.42,-.037,c.gutter);
        }
        continue;
      }
      if(box||mid>21&&mid<road.length-21)
        face(paint,-.31,.019,-.165,.019,c.white);
      if(!box)continue;
      face(shell,-.105,-.11,.018,.369,c.skirt);
      face(shell,.018,.369,.054,.684,c.stone);
      face(shell,.054,.684,.155,.684,c.pale);
      face(shell,-.153,.011,-.117,.011,c.gutter);
      const tick=s%3===0;
      if(closed){
        // Alternating courses of pale tiles over the raised side sill.
        face(shell,.153,.68,.153,4.66,c.divider);
        const trim=west?c.sky:c.cream;
        for(let k=0;k<5;k++){
          const y=.756+k*.765;
          face(shell,.138,y,.138,y+.743,k%2?trim:c.panel);
          if(k<4)face(shell,.138,y+.743,.138,y+.765,c.divider);
        }
        face(shell,.143,4.55,.015,4.965,c.rib);
        face(shell,.02,4.965,-.195,4.965,c.lid);
        if(mid%21<3){
          const p=road.at(s+.15),x=side*(w+.036);
          lamps.quad(pt(a,x,.485),pt(p,x,.485),pt(p,x,.557),pt(a,x,.557),c.orange);
        }
      }else{
        // At the surface the coping is horizontal. Its tile courses and
        // the reflector strip follow the two different vertical datums.
        const top=p=>Math.max(.887,1.162-p.y);
        const y=top(a),Y=top(b);
        face(shell,.147,.676,.147,y,c.wall,.676,Y);
        face(shell,.14,y,.392,y,c.pale,Y,Y);
        face(shell,.392,y,.392,y-1.56,c.stone,Y,Y-1.56);
        face(shell,.134,y-.149,.134,y-.113,c.divider,Y-.149,Y-.113);
        for(let h=.87;h<Math.min(y,Y)-.132;h+=.883)
          face(shell,.134,y-h,.134,y-h+.021,c.divider,Y-h,Y-h+.021);
        if(tick){
          const p=road.at(s+.031),u=side*(w+.124);
          shell.quad(pt(a,u,.684),pt(p,u,.684),pt(p,u,y),pt(a,u,y),c.divider);
        }
      }
    }
    if(!closed)continue;
    const n=arch(s)+arch(t)>0?10:1;
    for(let k=0;k<n;k++){
      const f=i=>2*i/n-1;
      const u=w*f(k),v=w*f(k+1),U=W*f(k),V=W*f(k+1);
      band(shell,u,ceiling(s,u),v,ceiling(s,v),k%2?c.rib:c.lid,U,ceiling(t,U),V,ceiling(t,V));
    }
    for(const side of [-1,1]){
      const x=side*(w-.86),X=side*(W-.86);
      band(shell,x-.174,4.799,x+.174,4.799,c.metal,X-.174,4.799,X+.174,4.799);
      const dense=Math.min(mid-enter,exit-mid)<61;
      if(dense||mid%6<3){
        const base=3*Math.floor(mid/3);
        const lo=Math.max(base+.36,s),hi=Math.min(base+(dense?2.681:2.142),t);
        if(lo<hi){
          const strip=(batch,half,y,col)=>{
            const u=side*(width(lo)-.86),v=side*(width(hi)-.86);
            batch.quad(station(lo,u-half,y),station(lo,u+half,y),station(hi,v+half,y),station(hi,v-half,y),col);
          };
          strip(shell,.273,4.742,c.slot);
          strip(lamps,.168,4.721,light);
        }
      }
    }
    if(n>1)for(const u of [-1.236,1.236]){
      const h=ceiling(s,u)-.112,H=ceiling(t,u)-.112;
      band(shell,u,h,u+.126,h,c.metal,u,H,u+.126,H);
    }
  }
  const ctx={road,enter,exit,tube,c,pt,row,words,station,width,inside,signal,from,last,
    shell,paint,signs,glass,lamps};
  renminPortals(ctx);
  if(shield){
    for(let s=shield[0]+47;s<shield[1]-35;s+=153){
      for(let u of [-1.78,1.78]){
        signal(s,u,4.72);
        if(inside(s))row(shell,s,u-.045,u+.045,5.25,ceiling(s,u),c.rail);
      }
    }
  }
  if(south||west){
    for(let d=0;d<2;d++){
      const l=d===0?-3.38:.088,r=d===0?-.088:3.38;
      for(const s of [fork-156,fork-67])if(inside(s)){
        row(shell,s,l,r,4.42,5.18,c.metal);
        words(s-.023,south?23+d:21+d,l+.017,r-.017,4.46,5.14);
      }
    }
  }
  roadAsphalt(meshInto(root,deck,mats.road),road.id,[from,last]);
  meshInto(root,shell,mats.roadDetail??mats.solid);
  meshInto(root,paint,mats.districtPaint??mats.solid);
  meshInto(root,lamps,mats.tunnelLens??mats.solid);
  if(mats.tunnelSign)meshInto(root,signs,mats.tunnelSign);
  meshInto(root,glass,mats.canopyPane??mats.solid);
  return walkSurface(root);
}
