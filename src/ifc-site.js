// OSM 166128036 is the court, 166128038 is its northwest stair axis.
// The outline of 255624910 refers to level -2, not an above-ground tower.
export const pudongStore=255624910;
export const ifcWays=new Set([166128035,166128036,166128038]);
export const plazaCenter=[93.15,-1482.85],courtRadius=17.46,stairRadius=36.03;
export const front=Math.atan2(-1513.60-plazaCenter[1],74.40-plazaCenter[0]);
export const stairHalf=Math.PI/6;
export const streetY=.115,courtY=streetY-5.76,shopY=courtY-4.90;
export const spiralStart=front-.28,spiralSweep=Math.PI*1.793;
export const plazaAt=(r,angle=front)=>[plazaCenter[0]+r*Math.cos(angle),plazaCenter[1]+r*Math.sin(angle)];
export const plazaLocal=(along,across)=>[
  plazaCenter[0]+along*Math.cos(front)-across*Math.sin(front),
  plazaCenter[1]+along*Math.sin(front)+across*Math.cos(front),
];
export const arcAt=(r,a,b,n)=>Array.from({length:n+1},(_,i)=>plazaAt(r,a+(b-a)*i/n));
export const courtRim=arcAt(courtRadius,front+stairHalf,front+2*Math.PI-stairHalf,100);
export const upperLip=arcAt(stairRadius,front-stairHalf,front+stairHalf,20);
export function inCourt(x,z){
  const dx=x-plazaCenter[0],dz=z-plazaCenter[1];
  if(Math.abs(dx)>36.1||Math.abs(dz)>36.1)return false;
  const r=Math.hypot(dx,dz);
  return r<courtRadius+.01||(r<stairRadius+.02&&dx*Math.cos(front)+dz*Math.sin(front)>r*Math.cos(stairHalf+.001));
}
export function ifcLocation(x,z,y=0){
  if(!inCourt(x,z))return '';
  if(y<courtY-.4)return y<shopY+.35?'Apple 浦东 · 地下二层':'Apple 浦东 · 玻璃旋梯';
  if(Math.hypot(x-plazaCenter[0],z-plazaCenter[1])<=5.1)return 'Apple 浦东 · 玻璃圆筒';
  return '国金中心 · 下沉广场';
}
export const ifcStart={
  id:'ifc-court',district:'浦东 · 陆家嘴',name:'国金中心 · Apple 浦东下沉广场（步行出发）',
  center:plazaAt(35.75,front+.043),level:streetY-.16,heading:Math.atan2(-Math.cos(front+.043),Math.sin(front+.043))+.196,orbitY:.43,
  street:'陆家嘴环路',launch:'从国金中心下沉广场出发',via:'沿扇形台阶下到圆筒入口，走玻璃旋梯至地下二层',
  arrival:{way:1211164732,point:[21.29,-1497.76]},
};

export const fanLanding=1.93;
export const fanRun=(stairRadius-courtRadius-2*fanLanding)/36;
export function courtHeight(x,z){
  if(!inCourt(x,z))return streetY;
  const r=Math.hypot(x-plazaCenter[0],z-plazaCenter[1]);
  if(r<=courtRadius)return courtY;
  const distance=stairRadius-r;
  const unit=fanRun*12+fanLanding;
  const sections=Math.floor(distance/unit);
  const steps=12*sections+Math.min(12,Math.ceil((distance-sections*unit)/fanRun));
  return streetY-steps*(streetY-courtY)/36;
}

// A rear camera may be four metres uphill of the walker or on the other
// side of the round skylight. Stop before the soffit or the solid apron.
export function limitCourtCamera(foot,focus,eye){
  if(foot.y>.35||Math.abs(foot.x-plazaCenter[0])>44||Math.abs(foot.z-plazaCenter[1])>44)return;
  const below=foot.y<courtY-.22;
  const dx=eye.x-focus.x,dz=eye.z-focus.z;
  const count=Math.ceil(Math.hypot(dx,dz)/.14);
  for(let i=1;i<=count;i++){
    const t=i/count,x=focus.x+t*dx,z=focus.z+t*dz;
    const y=focus.y+t*(eye.y-focus.y);
    if(below){
      const r=Math.hypot(x-plazaCenter[0],z-plazaCenter[1]);
      if(r>3.47&&y>courtY-.88){
        if(focus.y>courtY-.88){eye.lerp(focus,1-(i-1)/count);break;}
        eye.y=Math.min(eye.y,courtY-.88);
      }
      continue;
    }
    const required=courtHeight(x,z)+.34;
    if(y<required){
      if(required>focus.y+2.48){
        eye.lerp(focus,1-(i-1)/count);
        break;
      }
      eye.y=focus.y+(required-focus.y)/t;
    }
  }
}
