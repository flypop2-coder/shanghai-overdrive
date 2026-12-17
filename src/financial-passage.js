// X east, Z south, metres. The two visible courts are fitted to the 2024
// orthophoto. B1/B2 levels, stair flights, hall and passage bends are model
// estimates constrained by the four entrances, not as-built survey points.
export const plazaLevel=.134, mezzanine=plazaLevel-5.4, concourse=mezzanine-5.4;
export const rectangle=(x,z,a,b)=>[[x,z],[a,z],[a,b],[x,b]];
export const passageSite={id:'financial-passage',name:'陆家嘴 · 地下公共大街与金茂西侧绿地',
  shoreScene:'passage',bounds:[294,-1394,636,-1084],radius:1380,replaceIds:[961656405,961656406]};
export const passageWays=new Set([961638131,961638132,961638133,961638134,961638135,961656408,961656409]);
export const passageCourts=[[355.2,376.4,-1277.3,1],[389.8,410,-1189.6,-1]].map(([l,r,z,sign])=>{
  const at=(x,d)=>[x,z+sign*d], depth=17.6;
  const outline=rectangle(l,Math.min(z,z+sign*depth),r,Math.max(z,z+sign*depth));
  const stairs=[at(r-2.18,-2),at(r-2.18,0),at(r-2.18,13.72),at(r-2.18,15.48),
    at(r-6.01,15.48),at(r-6.01,13.72),at(r-6.01,2.82),at(r-6.01,1.44),at(r-11,1.44)];
  return {l,r,z,at,depth,outline,stairs};
});
export function inPassageCourt(x,z){
  if(x<355||x>410||z< -1278||z> -1189)return false;
  return passageCourts.some(({outline:[a,,b]})=>x>=a[0]&&x<=b[0]&&z>=a[1]&&z<=b[1]);
}
export const hallCenter=[383.8,-1233.42];
export const ifcGate=[295.2,-1268.8],jinGate=[425.35,-1233.42];
export const northPortal=396.25,streetZ=-1133.6;
const radius=32,entry=24,arc=Math.PI*radius/2;
export const streetLength=entry+arc+633-(northPortal+radius);
// One continuous station system for the travelling light strips, tile
// seams, gallery columns, route display and the walkable floor.
export function streetAt(d,t=0){
  if(d<entry)return [northPortal-t,-1189.6+d];
  if(d>entry+arc)return [northPortal+radius+(d-entry-arc),streetZ+t];
  const a=(d-entry)/radius;
  return [northPortal+radius-(radius+t)*Math.cos(a),streetZ-radius+(radius+t)*Math.sin(a)];
}
export const avenueWidth=s=>Math.min(8,4.42+.223*s);
export const artWalk=Array.from({length:101},(_,i)=>streetAt((streetLength-.91)*i/100));
export const towerTurn=468.75,shopFront=-1096;
export const mallWalk=[[towerTurn,streetZ],[towerTurn,shopFront-1.22]];
export const ifcWalk=[[296.28,-1268.8],[364,-1268.8],[364,-1256],[372,-1244],hallCenter];
export const jinWalk=[[405.3,-1221],[405.3,-1244],[412.8,-1247],[412.8,-1233.42],[424.22,-1233.42]];
export const hallWalk=[hallCenter,[393.71,-1216],[396.25,-1203],artWalk[0]];
export const passageWalks=[...passageCourts.map(c=>c.stairs),ifcWalk,hallWalk,jinWalk,mallWalk,artWalk,
  [[365,-1275.86],[364,-1268.8]],[[399,-1191.04],[396.25,-1195],[396.25,-1203]],
  [hallCenter,[386,-1218],[405.3,-1218],[405.3,-1221]]];
export const gardenStart={id:'jinmao-garden',name:'银城中路 · 花园石桥路口（步行出发）',
  district:'浦东 · 陆家嘴',street:'花园石桥路',center:[386.24,-1184],level:.14,
  heading:Math.atan2(28,-55),orbitDistance:3.82,orbitY:-.223,
  arrival:{way:1192341091,point:[393.033,-1174.720]},launch:'从金茂西侧绿地出发',
  via:'站在金茂西侧绿地南端，向西看银城中路口，沿花园石桥路往东走到下沉广场的楼梯口'};
export const passageStarts=[
  {id:'financial-hall',name:'陆家嘴 · 地下交通大厅（步行出发）',center:[381.73,-1234.4],
    heading:Math.atan2(15,-8),orbitDistance:3.35,orbitY:.051,street:'银城中路',
    arrival:{way:8793482,point:[341.985,-1267.507]},launch:'从地下交通大厅出发',
    via:'站在地下二层的椭圆中庭，西北面通往国金中心，东侧上楼往金茂，东南面去公共大街'},
  {id:'public-street',name:'上海中心 · 地下公共大街（步行出发）',center:[449.8,streetZ-1.95],
    heading:Math.PI/2,orbitDistance:4.04,orbitY:.49,street:'花园石桥路',
    arrival:{way:803292728,point:[469.985,-1154.883]},launch:'从地下公共大街出发',
    via:'沿蓝色地面向东走，右转至上海中心方向，直行至环球金融中心方向的门外'},
].map(p=>({...p,level:concourse,district:'浦东 · 陆家嘴'}));
// Invert the three pieces of streetAt so a parallel service road,
// underpass or car park never acquires a public-street floor plan.
function insideStreet(x,z){
  const cx=northPortal+radius,cz=streetZ-radius;
  if(x>=cx)return x<=633&&Math.abs(z-streetZ)<=8;
  if(z<=cz)return z>=-1189.6&&Math.abs(x-northPortal)<=avenueWidth(z+1189.6);
  return Math.abs(Math.hypot(x-cx,z-cz)-radius)<=8;
}
export function passageLocation(x,z,y,compact=false){
  const title=(full,short)=>compact?short:full;
  if(x<294||x>636||z< -1400||z> -1094)return '';
  if((y==null||y>=-.2)&&x>370&&x<389.7&&z> -1189.5&&z< -1181)
    return title('银城中路 · 花园石桥路口','花园石桥路口');
  if(inPassageCourt(x,z))return (compact?'':'陆家嘴 · ')+(x<381?'西侧下沉广场':'东侧下沉广场');
  if((y==null||y< -1)&&x>=355.2&&x<=414&&z>= -1259.7&&z<= -1207.2)
    return title('陆家嘴 · 地下交通大厅','交通大厅')+(y<concourse+2.7||y==null?' B2':' B1');
  if(y==null&&Math.abs(z-streetZ)<2&&Math.abs(x-448)<3)return '上海中心 · 地下公共大街';
  if(y==null||y> -1)return '';
  if(x<=355.2&&x>=ifcGate[0]&&Math.abs(z-ifcGate[1])<=2.63)return title('银城中路地下通道 · 国金中心方向','国金中心方向');
  if(x>=414&&x<=jinGate[0]&&Math.abs(z-jinGate[1])<=2.63)return title('金茂大厦 · 地下连接通道','金茂大厦方向');
  if(y< -7&&z>streetZ+8&&z<=shopFront&&Math.abs(x-towerTurn)<=6.48)return title('上海中心 · 商业入口方向','上海中心方向');
  if(y< -7&&insideStreet(x,z)){
    if(x>594)return title('地下公共大街 · 环球金融中心方向','环球金融中心');
    return title('上海中心 · 地下公共大街','地下公共大街');
  }
  return '';
}

// The normal street camera can swing through a low soffit on a steep
// overhead drag. Constrain just that part of the orbit in the passage.
// Keep a view of the skyline from the two open-air courts.
export function limitPassageCamera(foot,focus,eye){
  if(foot.y>-.1||!passageLocation(foot.x,foot.z,foot.y))return;
  const height=eye.y-focus.y,dx=eye.x-focus.x,dz=eye.z-focus.z;
  const count=Math.ceil(Math.hypot(dx,dz,height)/.19);
  let vertical=height;
  for(let j=1;j<=count;j++){
    const t=j/count,x=focus.x+dx*t,z=focus.z+dz*t;
    if(inPassageCourt(x,z)){
      const east=x>381,r=east?410:376.4,d=east?-1189.6-z:z+1277.3;
      if(x>r-7.82&&d>13.72&&focus.y<mezzanine-.65)
        vertical=Math.min(vertical,(mezzanine-.68-focus.y)/t);
      continue;
    }
    let cap=concourse+3.86;
    if(z< -1260)cap=concourse+3.28;
    else if(z< -1207.19){
      const voidAbove=((x-hallCenter[0])/18.31)**2+((z-hallCenter[1])/13.19)**2<=1 ||
        (x>402.8&&x<411.61&&z> -1244&&z< -1224);
      cap=voidAbove||focus.y>mezzanine-.63?-1.84:mezzanine-.74;
    }
    // At the lip of the stairs an above-street orbit must stay on the
    // public side of the retaining wall. Wall clearance trims its radius.
    if(cap>focus.y+.08)vertical=Math.min(vertical,(cap-focus.y)/t);
  }
  eye.y=focus.y+vertical;
}
