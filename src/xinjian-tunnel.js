import * as T from 'three';
import {Batch,linear,meshInto,WHITE} from './city-geometry.js';
import {roadAsphalt} from './asphalt-coverage.js';
import {walkSurface} from './walk-surfaces.js';

// Width and raised barrier follow the engineering section. The two box
// approaches transition to a segmental soffit over the river. Distances
// are absolute road stations, including across 240 m streaming boundaries.
const c=Object.fromEntries(Object.entries({
  joint:0x62696d,wall:0xb1b6b3,side:0xa4acae,band:0x658a94,teal:0x286472,
  rim:0xb8bcb6,foot:0x797f7f,slab:0x838c8e,iron:0x374148,steel:0x6b757b,
  lid:0x272c31,rib:0x3e4349,conduit:0x555b5e,sill:0xe1dfd0,glass:0x98acb1,
  paint:0xd9d7c9,black:0x141c22,amber:0xffb845,green:0x38fa98
}).map(([k,v])=>[k,linear(v)]));
const point=(p,u,h=0)=>[p.x-u*p.tz,p.y+h,p.z+u*p.tx];
const clamp=x=>Math.min(1,Math.max(0,x));
const rowCount=32;
const turf=linear(0x526c40), hedge=[0x486633,0x3f5d2d,0x56763e,0x48633a].map(linear);

// Planted verges flanking the three open cuts. Distances from the same
// centreline as the retaining walls, at the grade of the adjoining street.
export function verge(batch,road,start,end,side,lo,hi){
  if(end<=start)return;
  const at=(s,u,y)=>{
    const p=road.at(s,side*u);
    return [p.x,y,p.z];
  };
  const wall=(s,t,u,v,y,h,col)=>batch.quad(at(s,u,y),at(t,u,y),at(t,v,h),at(s,v,h),col);
  for(let a=start;a<end;a+=1.47){
    const b=Math.min(end,a+1.47),mid=(lo+hi)/2;
    wall(a,b,lo,hi,.21,.21,turf);
    for(const u of [lo,hi]){
      wall(a,b,u,u,-.21,.22,c.foot);
      wall(a,b,u-.065,u+.065,.22,.22,c.rim);
    }
    const top=(t,i)=>.48+.061*Math.sin(t*1.82+i)+.068*Math.cos(t*3.34);
    const pt=(t,k)=>at(t,mid+(hi-lo)*.43*k,k===0?top(t,k)+.21:top(t,k));
    for(const k of [-1,1]){
      const col=hedge[Math.abs(Math.floor(a*1.31+(k+1)))%hedge.length];
      batch.quad(at(a,mid+(hi-lo)*.38*k,.21),at(b,mid+(hi-lo)*.38*k,.21),pt(b,k),pt(a,k),col);
      batch.quad(pt(a,k),pt(b,k),pt(b,0),pt(a,0),col);
    }
  }
}

export function tunnelMaterials(){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=128*rowCount;
  const g=canvas.getContext('2d');
  const title=(t,x,y,size,col,limit)=>{
    g.fillStyle=col;
    g.textAlign='center';g.textBaseline='middle';
    g.font='bold '+size+'px "PingFang SC","Microsoft YaHei",sans-serif';
    g.fillText(t,x,y,limit);
  };
  const xinjian=[['新建路隧道','Xinjian Rd. Tunnel'],['北外滩　海拉尔路','North Bund    Haila’er Rd.'],
    ['陆家嘴　银城中路','Lujiazui    Middle Yincheng Rd.'],['东余杭路进口','East Yuhang Rd. Entrance']];
  const ring=[['浦城路　东泰路','Pucheng Rd.     Dongtai Rd.'],['东城路　新建路隧道','Dongcheng Rd.     Xinjian Rd. Tunnel'],
    ['浦城路','Pucheng Rd.'],['陆家嘴环路','Lujiazui Ring Rd.'],['东泰路','Dongtai Rd.'],
    ['新建路隧道','Xinjian Rd. Tunnel']];
  function roadSign([name,en],i){
    const y=i*128;
    g.fillStyle='#15477e';g.fillRect(0,y,1024,128);
    g.strokeStyle='#e9f0ec';g.lineWidth=4;g.strokeRect(6,y+6,1012,116);
    if(i>=11&&i<=14){
      // The fork has two independent half-span panels. Compensate for
      // the short aspect ratio instead of squeezing a full-width label.
      g.save();g.scale(2.4,1);
      title(name,213,y+46,65,'white',312);title(en,213,y+98,31,'white',321);
      for(const a of [29,398])title('↓',a,y+62,62,'white',40);
      g.restore();
      return;
    }
    title(name,512,y+47,73,'white',790);title(en,512,y+98,36,'white',870);
    for(const a of [78,946])title('↓',a,y+62,92,'white',110);
  }
  xinjian.forEach(roadSign);
  ring.forEach((entry,i)=>roadSign(entry,i+9));
  g.fillStyle='#edf0ec';g.fillRect(0,512,1024,128);
  for(const [x,label] of [[247,'40'],[777,'4.3m']]){
    g.strokeStyle='#d02d21';g.lineWidth=11;g.beginPath();g.arc(x,576,55,0,Math.PI*2);g.stroke();
    title(label,x,576,label==='40'?58:38,'#202428',88);
  }
  g.fillStyle='#121d22';g.fillRect(0,640,1024,128);
  title('唐山路出口封闭　请从海拉尔路驶出',512,706,76,'#ffbd51',960);
  title('新　建　路　隧　道',512,837,121,'#e3342a',1000);
  title('XINJIAN  ROAD  TUNNEL',512,963,104,'#ecae50',1000);
  // The silver-grey portal fascia has individual red, shadowed characters.
  for(const [i,ch] of [...'陆家嘴环路地道'].entries()){
    const x=90+i*141;
    title(ch,x+5,1093,112,'#5e4d49',120);
    title(ch,x,1086,112,'#c12e2b',120);
  }
  for(const [i,ch] of [...'银城中路地道'].entries()){
    const x=106+i*163;
    title(ch,x+4,15*128+68,116,'#4e3933',139);
    title(ch,x,15*128+63,116,'#c92a23',139);
  }
  [['花园石桥路　上海中心','Huayuanshiqiao Rd.   Shanghai Tower'],
   ['陆家嘴环路　银城中路','Lujiazui Ring Rd.    Middle Yincheng Rd.'],
   ['银城中路地道','Middle Yincheng Rd. Underpass'],
   ['花园石桥路','Huayuanshiqiao Rd.']].forEach((entry,i)=>roadSign(entry,i+16));
  // Rows 20–31 are shared by both Renmin approaches. All labels are
  // generated locally, including the two halves of the portal lettering.
  [['人民路隧道','Renmin Rd. Tunnel'],['福建南路　淮海东路','South Fujian Rd.   East Huaihai Rd.'],
    ['河南南路　豫园','South Henan Rd.   Yu Garden'],['东昌路　浦东南路','Dongchang Rd.   South Pudong Rd.'],
    ['浦城路　陆家嘴环路','Pucheng Rd.   Lujiazui Ring Rd.'],
    ['陆家嘴环路地道','Lujiazui Ring Rd. Underpass'],['浦城路　世纪大道','Pucheng Rd.   Century Ave.'],
    ['东昌路　陆家嘴','Dongchang Rd.   Lujiazui']].forEach((entry,i)=>roadSign(entry,i+20));
  for(const [name,i] of [['人 民 路 隧 道',28],['REN MIN TUNNEL',29]]){
    title(name,515,i*128+68,115,'#562c29',982);
    title(name,512,i*128+63,115,'#bc2929',982);
  }
  g.fillStyle='#ffcf3a';g.fillRect(0,30*128,1024,128);
  title('人民路隧道限高 4.3 米',512,30*128+64,96,'#171918',962);
  g.fillStyle='#16437d';g.fillRect(0,31*128,1024,128);
  g.strokeStyle='#e4e8e6';g.lineWidth=4;g.strokeRect(6,31*128+6,1012,116);
  title('↓　人民路隧道　入口',512,31*128+46,68,'white',927);
  title('Renmin Rd. Tunnel    Entrance',512,31*128+98,34,'white',903);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const tunnelSign=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.45});
  tunnelSign.addEventListener('dispose',()=>map.dispose());
  const canopyPane=new T.MeshLambertMaterial({side:T.DoubleSide,transparent:true,opacity:.54,depthWrite:false,vertexColors:true});
  return {tunnelSign,canopyPane};
}
export function label(batch,i,a,b,d,e){
  const y=1-(i+.018)/rowCount,v=1-(i+.982)/rowCount;
  batch.quad(a,b,d,e,WHITE,[[.003,v],[.997,v],[.997,y],[.003,y]]);
}

// The first shelter spans both carriageways and the adjoining ground
// lanes on Hailun Road. Beyond the split, only the down ramps are covered.
function shelter(shell,glass,signs,lamps) {
  const path=[[-516,-3616,14.42],[-492,-3603,14.2],[-464,-3582,11.5],
    [-445,-3563,9.05],[-423,-3541,9.01],[-402,-3518,9.03],[-385,-3496,9.08],[-371,-3476,9.08]];
  const rows=[];
  for(let j=1;j<path.length;j++){
    const [x,z,w]=path[j-1],[u,v,r]=path[j];
    const count=Math.ceil(Math.hypot(x-u,z-v)/4.6);
    for(let i=0;i<count;i++)rows.push([x+(u-x)*i/count,z+(v-z)*i/count,w+(r-w)*i/count]);
  }
  rows.push(path.at(-1));
  const frames=rows.map(([x,z,w],i)=>{
    const [a,b]=rows[Math.max(0,i-1)],[u,v]=rows[Math.min(rows.length-1,i+1)];
    const l=Math.hypot(u-a,v-b),tx=(u-a)/l,tz=(v-b)/l;
    const roof=(t,d=0,h=0)=>{
      const angle=t*Math.PI*.5;
      return [x-tz*w*Math.sin(angle)+d*tx,4.78+3.64*Math.cos(angle)+h,z+tx*w*Math.sin(angle)+d*tz];
    };
    return roof;
  });
  for(let i=0;i<frames.length;i++){
    const f=frames[i],g=frames[i+1];
    const beam=i===0?.68:.205;
    for(let j=-10;j<10;j++){
      const a=j/10,b=(j+1)/10;
      shell.quad(f(a),f(b),f(b,0,-beam),f(a,0,-beam),i?c.iron:c.rim);
      shell.quad(f(a),f(b),f(b,beam),f(a,beam),c.steel);
      if(!g)continue;
      shell.quad(f(a),f(a+.008),g(a+.008),g(a),c.iron);
      const shade=(i<14 ? j< -6||j>=6||Math.abs(j)<2 : j%3===0);
      (shade?shell:glass).quad(f(a,0,-.04),f(b,0,-.04),g(b,0,-.04),g(a,0,-.04),shade?c.slab:c.glass);
    }
    // Cross members clear the surface lanes at the fan-out. Lower
    // glazing starts after their split from both descending roads.
    for(const t of [-1,1]){
      if(i>4&&i<18)continue;
      const foot=f(t,0,-4.78);
      shell.quad(f(t),f(t,.28),f(t,.28,-4.78),foot,c.iron);
      if(g&&i!==4)glass.quad(f(t),g(t),g(t,0,-4.01),f(t,0,-4.01),c.glass);
    }
  }
  const f=frames[0];
  const front=(u,y,d=-.22)=>{
    const q=f(0,d),left=f(-1,d),right=f(1,d);
    return [q[0]+u*(right[0]-left[0])/28.84,y,q[2]+u*(right[2]-left[2])/28.84];
  };
  const board=(batch,x,y,w,h,col,z=-.23)=>batch.quad(front(x,y,z),front(x+w,y,z),
    front(x+w,y+h,z),front(x,y+h,z),col);
  const disk=(x,y,r,col)=>{
    const pt=t=>front(x+r*Math.cos(t),y+r*Math.sin(t),-.34);
    for(let i=0;i<24;i++)lamps.tri(front(x,y,-.34),pt(i*Math.PI/12),pt((i+1)*Math.PI/12),col);
  };
  board(shell,-.14,.15,.28,8,c.steel);
  board(shell,-2.32,7.12,6.7,.14,c.iron);
  board(shell,3.13,5.69,.82,1.47,c.black,-.29);
  disk(3.54,6.14,.25,c.green);
  disk(-1.96,6.62,.58,linear(0xc42222));
  board(lamps,-2.39,6.52,.86,.20,WHITE,-.39);
  for(let i=0;i<12;i++){
    const x=-1.46+i*.25;
    board(shell,x,.5,.23,.56+.11*Math.sin(i*1.4),hedge[i%4],-.44);
    board(shell,x,.72+.11*Math.cos(i*2.1),.14,.11,linear(i%2?0xd2543a:0xf3b451),-.48);
  }
  for(const [index,h,H] of [[6,.27,1.94],[7,-.55,.18]])
    label(signs,index,f(-.36,-.04,h+.72),f(.36,-.04,h+.72),f(.36,-.04,H+.72),f(-.36,-.04,H+.72));
  for(let i=0;i<5;i++){
    const u=(i-2)*.165;
    shell.quad(f(u,0,-.2),f(u+.004,0,-.2),f(u+.004,0,.99),f(u,0,.99),c.steel);
  }
}

export function xinjianRoad(road,start,end,mats,plan){
  const root=new T.Group(),deck=new Batch(),shell=new Batch(),lamps=new Batch(),
    paint=new Batch(),signs=new Batch(),glass=new Batch();
  root.name=road.data.name+' · '+start;
  const info=road.data.xinjian,tube=road.data.underpasses[0], [enter,exit]=tube.covered;
  const half=road.roadEdges(0)[1],branch=half<3,north=road.id==='xinjian-hongkou';
  const H=tube.clearance,shield=info.shield;
  const last=Math.min(road.length,end);
  const from=Math.max(0,start);
  const knots=new Set([from,last]);
  for(const s of [tube.start,tube.end,enter,exit,...(plan.junctionStations??[])])
    if(s>from&&s<last)knots.add(s);
  for(let s=Math.floor(from/3)*3+3;s<last;s+=3)knots.add(s);
  const stations=[...knots].sort((a,b)=>a-b);
  const arch=s=>shield?clamp(Math.min(s-shield[0],shield[1]-s)/26):0;
  const roof=(s,u)=>H+.24+arch(s)*(Math.sqrt(5.2**2-u*u)-3.48);
  for(let j=1;j<stations.length;j++){
    const s=stations[j-1],t=stations[j],mid=(s+t)/2,a=road.at(s),b=road.at(t);
    const closed=mid>=enter&&mid<exit;
    const cut=mid>=tube.start&&mid<tube.end;
    const join=info.merge&&mid>info.merge-78&&mid<info.merge+9;
    const strip=(batch,u,y,v,h,col)=>{
      batch.quad(point(a,u,y),point(a,v,h),point(b,v,h),point(b,u,y),col);
    };
    strip(deck,-half,0,half,0,WHITE);
    if(!branch && mid%9<3)strip(paint,-.074,.022,.074,.022,c.paint);
    for(const side of [-1,1]){
      const u=half*side;
      if(plan.junctionAt(mid,side) && (closed || Math.max(a.y,b.y)>-.15))continue;
      const draw=(lo,y,hi,h,col,batch=shell)=>strip(batch,u-side*lo,y,u-side*hi,h,col);
      draw(.205,.021,.325,.021,c.paint,paint);
      if(!cut)continue;
      draw(.005,-.04,-.16,.8,c.foot);
      draw(-.16,.80,-.32,.80,c.rim);
      if(closed){
        const wall=mid%6<3?c.wall:c.side;
        draw(-.30,.8,-.30,1.06,c.joint);
        draw(-.30,1.06,-.30,2.46,wall);
        draw(-.30,2.46,-.30,2.71,c.teal);
        draw(-.30,2.71,-.30,2.83,c.rim);
        draw(-.30,2.83,-.30,3.03,c.band);
        draw(-.30,3.03,-.30,4.24,wall);
        draw(-.30,4.24,-.30,4.76,c.iron);
        draw(-.31,4.75,.14,4.75,c.conduit);
        draw(-.09,4.35,.075,4.35,c.steel);
        draw(.08,H+.16,.53,H+.16,c.iron);
        if(mid%6<3 || Math.min(mid-enter,exit-mid)<50)
          draw(.14,H+.13,.45,H+.13,[2.16,2.11,1.90],lamps);
        if(mid%54<3)draw(-.28,1.25,-.28,1.39,c.amber,lamps);
      }else{
        const y=Math.max(.81,.86-a.y),Y=Math.max(.81,.86-b.y);
        const x=u+side*.31;
        shell.quad(point(a,x,.8),point(b,x,.8),point(b,x,Y),point(a,x,y),mid%6<3?c.slab:c.side);
        shell.quad(point(a,x,y),point(b,x,Y),point(b,x+side*.29,Y),point(a,x+side*.29,y),c.rim);
        shell.quad(point(a,x+side*.29,y),point(b,x+side*.29,Y),point(b,x+side*.29,Y-1.11),point(a,x+side*.29,y-1.11),c.slab);
        if(mid%12<3 && Math.max(a.y,b.y)<-.53){
          const q=road.at(s+.32);
          shell.quad(point(a,x-side*.015,1.16),point(q,x-side*.015,1.16),
            point(q,x-side*.015,1.47),point(a,x-side*.015,1.47),c.iron);
          lamps.quad(point(a,x-side*.025,1.21),point(q,x-side*.025,1.21),
            point(q,x-side*.025,1.39),point(a,x-side*.025,1.39),c.amber);
        }
        // Narrow backing behind the rim prevents a view underneath the land cover.
        shell.quad(point(a,u,-.03),point(b,u,-.03),point(b,x,.81),point(a,x,.81),c.foot);
        if(s%6===0){
          const p=road.at(s+.13);
          shell.quad(point(a,x,.80),point(p,x,.8),point(p,x,Y),point(a,x,y),c.joint);
        }
      }
    }
    if(!closed)continue;
    const steps=arch(s)+arch(t)>0?10:1;
    for(let i=0;i<steps;i++){
      const u=half*(2*i/steps-1),v=half*(2*(i+1)/steps-1);
      const A=point(a,u,roof(s,u)),B=point(a,v,roof(s,v));
      shell.quad(A,B,point(b,v,roof(t,v)),point(b,u,roof(t,u)),i%2?c.lid:c.rib);
      if(s%6===0&&steps>1)
        shell.quad(A,B,point(a,v,roof(s,v)-.075),point(a,u,roof(s,u)-.075),c.iron);
    }
    if(join||branch)continue;
    for(let u of [-2.8,2.8])strip(shell,u,H+.11,u+.09,H+.11,c.conduit);
  }
  const owns=s=>s>=from&&s<last;
  const panel=(s,i,w,h,y,bracket=false)=>{
    if(!owns(s))return;
    const p=road.at(s),q=road.at(s+.04);
    shell.quad(point(q,-w,y),point(q,w,y),point(q,w,y+h),point(q,-w,y+h),c.iron);
    label(signs,i,point(p,-w,y),point(p,w,y),point(p,w,y+h),point(p,-w,y+h));
    if(bracket)for(const side of [-1,1]){
      const a=side*(half+.18),b=a+side*.16;
      shell.quad(point(q,a),point(q,b),point(q,b,y+h),point(q,a,y+h),c.steel);
      shell.quad(point(q,0,y+h-.13),point(q,b,y+h-.13),point(q,b,y+h),point(q,0,y+h),c.steel);
    }
  };
  // Concrete headwall at each transition, with a separate sign frame.
  for(const s of [enter,exit]){
    if(!owns(s)||(branch&&s===exit))continue;
    const p=road.at(s),width=half+.64,top=.85-p.y;
    shell.quad(point(p,-width,H+.24),point(p,width,H+.24),point(p,width,top),point(p,-width,top),c.rim);
    shell.quad(point(p,-width,top-.29),point(p,width,top-.29),point(p,width,top),point(p,-width,top),c.slab);
  }
  panel(enter-.12,0,half-.23,branch?.69:.98,H+.32);
  panel(enter-33,4,Math.min(half,3.46),.85,H+.04,true);
  panel(tube.start+(info.merge?40:16),branch?3:north?1:2,half-.08,.99,H+.33,true);
  if(north)panel(enter-81,5,3.65,1.02,5.26,true);
  if(!branch){
    // Suspend the destination panel in the shield vault, above clearance.
    const s=shield[1]-95;
    panel(s,north?1:2,3.04,.78,4.58);
    if(owns(s)){
      const p=road.at(s+.04);
      for(const u of [-2,2])shell.quad(point(p,u,5.34),point(p,u+.064,5.34),
        point(p,u+.064,roof(s,u)),point(p,u,roof(s,u)),c.iron);
    }
  }
  if(!branch)for(let s=enter+66;s<exit-38;s+=153){
    if(!owns(s)||info.merge&&Math.abs(info.merge-s)<65)continue;
    const p=road.at(s);
    for(let u of [-1.75,1.75]){
      shell.quad(point(p,u-.36,4.53),point(p,u+.36,4.53),point(p,u+.36,5.22),point(p,u-.36,5.22),c.black);
      const q=road.at(s-.035);
      for(let sign of [-1,1])lamps.quad(point(q,u,4.62),point(q,u+.235*sign,4.86),
        point(q,u+.235*sign,4.99),point(q,u,4.75),c.green);
      lamps.quad(point(q,u-.052,4.72),point(q,u+.052,4.72),point(q,u+.052,5.13),point(q,u-.052,5.13),c.green);
    }
  }
  if(info.merge&&owns(0)){
    shelter(shell,glass,signs,lamps);
    verge(shell,road,-30,10,-1,4.82,10.36);
    verge(shell,road,10,19,-1,4.82,8.85);
    verge(shell,road,19,29,-1,4.82,6.84);
  }
  const bed=(s,t,side,u,v)=>verge(shell,road,Math.max(from,s),Math.min(last,t),side,u,v);
  if(north){
    bed(249,383,-1,4.59,6.09);
    bed(285,378,1,4.51,5.21);
  }else if(branch){
    bed(24,96,-1,3.04,4.15);
    bed(27,102,1,3.02,4.42);
  }else{
    bed(exit+10,exit+68,1,4.58,5.91);
    bed(exit+8,exit+86,-1,4.56,6.04);
  }
  roadAsphalt(meshInto(root,deck,mats.road),road.id,[from,last]);
  meshInto(root,shell,mats.roadDetail??mats.solid);
  meshInto(root,paint,mats.districtPaint??mats.solid);
  meshInto(root,lamps,mats.tunnelLens??mats.solid);
  if(mats.tunnelSign)meshInto(root,signs,mats.tunnelSign);
  meshInto(root,glass,mats.canopyPane??mats.solid);
  return walkSurface(root);
}
