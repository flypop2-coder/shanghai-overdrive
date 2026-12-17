// OSM relation 2376366. Origin on Nanjing East Rd; u runs along the
// frontage toward the Bund, v is depth into the hotel. Coordinates in m.
// Ground-floor reference: https://finance.sina.cn/2024-01-07/detail-inaasyiz9692957.d.html
// Restoration: https://www.siadr.com/projectdetails/5d9f3632e4d1cc030e241f15/
// The public arcade is fitted to the mapped perimeter. Interior dimensions,
// furniture, door clearances and the transition ramps are approximations.
const length=Math.hypot(130.5,26.9);
const c=130.5/length, s=26.9/length;
export const hotelHeading=-Math.atan2(s,c);
export const floorY=.72;
export function hotelXZ(u,v) {return [-1083.35+c*u-s*v,-1654.65-s*u-c*v];}
export function hotelUV(x,z) {
  const a=x+1083.35,b=z+1654.65;
  return [a*c-b*s,-a*s-b*c];
}
export const hotelPlace={
  id:'peace-hotel', name:'和平饭店北楼 · 南京东路入口（步行出发）',district:'黄浦区 · 南京东路',
  center:hotelXZ(0,0), arrival:{course:'bund-lujiazui',way:8792331,y:.45,point:[-997.4,-1659]},
};
export const doorOffsets=[-23,0,22.3];
const north=(x)=>52.34-.337*x, east=(v)=>69.24+.185*v;
export const atriumRadius=7.4, corner=atriumRadius*(Math.SQRT2-1);
const a=corner,b=atriumRadius;
// Successive wall runs between the five doors. The centre of the rotunda
// is v=25. The eastern corridor ends in the centre Bund arch.
export const arcades=[
  [[1.8,0],[3,3],[3,17.6],[a,17.6],[b,25-a],[10,21.44],[10,18],[7,18],[7,8],[17.6,8],[17.6,18],[15,18],[15,20.47],[19.35,19.62],[19.35,3],[20.5,0]],
  [[24.1,0],[25.25,3],[25.25,18.48],[67,10.4],[east(10.28),10.28]],
  [[east(12.92),12.92],[67.5,15.8],[25.25,24.64],[25.25,41],[19.35,41],[19.35,25.85],[b,25+a],[a,32.4],[3,32.4],[3,48],[1.8,north(1.8)]],
  [[-1.8,north(-1.8)],[-3,48],[-3,32.4],[-a,32.4],[-b,25+a],[-20,30.68],[-20,50],[-26,50],[-26,31.9],[-41,35],[-42.3,28.7],[-26,25.5],[-26,3],[-24.8,0]],
  [[-21.2,0],[-20,3],[-20,24.27],[-14.7,23.2],[-14.7,19],[-18,19],[-18,7],[-7,7],[-7,19],[-10.5,19],[-10.5,22.34],[-b,25-a],[-a,17.6],[-3,17.6],[-3,3],[-1.8,0]]
];
export const arcadeOutline=arcades.flat();
export const hotelFittings=[
  // [centre u,v, width, depth, height, furnishing]
  [0,25,2.45,2.45,2.7,'dove'],
  [-25.32,41,1.18,10.7,1.13,'desk'],[-38.5,30.9,1.35,3.1,1.08,'desk'],
  [16.28,13,.92,7.9,1.13,'bar'],[9.1,10.2,2.85,2.15,1.9,'piano'],
  [-16.94,12.75,1.3,4.3,1.27,'sofa'],[-8.1,12.75,1.3,4.3,1.27,'sofa'],
  [-12.5,12.75,1.5,1.5,.69,'tea'],
  [20.45,35.7,1.3,4.1,1.27,'sofa'],[24.18,35.7,1.3,4.1,1.27,'sofa'],
  [9,15.77,1.4,1.4,.83,'tea'],[12.82,15.77,1.4,1.4,.83,'tea'],
];
export function hotelLocation(x,z) {
  if(x < -1166 || x > -1011 || z < -1717 || z > -1638) return '';
  const [u,v]=hotelUV(x,z);
  let inside=false;
  for(let i=0,j=arcadeOutline.length-1;i<arcadeOutline.length;j=i++){
    const [ax,az]=arcadeOutline[i],[bx,bz]=arcadeOutline[j];
    if((az>v)!==(bz>v) && u<ax+(bx-ax)*(v-az)/(bz-az)) inside=!inside;
  }
  if(!inside)return '';
  if(Math.abs(u)<7.5 && Math.abs(v-25)<7.5)return '八角中庭';
  if(v<19.2 && u>6 && u<18)return '老年爵士吧';
  if(v<19.2 && u<-6 && u>-18.2)return '茉莉酒廊';
  if(u>27)return '外滩门厅';
  if(u< -27 || u< -19 && v>34)return '接待厅';
  return '丰字长廊';
}

// Remove the old full-height barrier only for this specific surveyed shell.
// Keep the wall above the public rooms and the other sides of the block.
export const isHotelRing=ring=>ring.length===11 &&
  ring.some(([x,z])=>Math.abs(x+1018.1)<.04&&Math.abs(z+1668.1)<.04) &&
  ring.some(([x,z])=>Math.abs(x+1148.6)<.04&&Math.abs(z+1641.2)<.04);

export function gateRanges(p,q) {
  const [u,v]=hotelUV(...p),[x,y]=hotelUV(...q);
  const cross=(a,b,offset,r)=>[ (offset-r-a)/(b-a),(offset+r-a)/(b-a) ].sort((l,h)=>l-h);
  if(Math.max(Math.abs(v),Math.abs(y))<.03 && Math.abs(x-u)>110)
    return doorOffsets.map(k=>cross(u,x,k,1.8)).sort((l,h)=>l[0]-h[0]);
  if(u>69 && x>69 && Math.abs(y-v)>17) return [cross(v,y,11.60,1.32)];
  if(v>28 && y>28 && Math.abs(u-x)>120) return [cross(u,x,0,1.8)];
  return [];
}
export function facadePieces(p,q) {
  const parts=[];let start=0;
  for(const [lo,hi] of gateRanges(p,q)){
    parts.push([start,lo,false],[lo,hi,true]);start=hi;
  }
  parts.push([start,1,false]);
  return parts;
}
export function registerHotel(walls,ring,top,mounted) {
  const add=(outline,base,high,mat='slab')=>{
    const wall=walls.add(outline,base,high,null,mat);
    if(wall)mounted?.push(wall);
  };
  add(ring,9.2,top);
  for(let j=0;j<ring.length;j++){
    const p=ring[j],q=ring[(j+1)%ring.length];
    const at=t=>p.map((n,i)=>n+(q[i]-n)*t);
    for(const [lo,hi,door] of facadePieces(p,q))add([at(lo),at(hi)],door?4.22:-.3,9.2);
  }
  for(const line of arcades)for(let j=1;j<line.length;j++){
    const a=line[j-1],b=line[j];
    if(Math.hypot(a[0]-b[0],a[1]-b[1])>.02)add([hotelXZ(...a),hotelXZ(...b)],.4,9.18);
  }
  for(const [u,v,w,d,h] of hotelFittings)
    add([[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>hotelXZ(u+a*w*.5,v+b*d*.5)),floorY,floorY+h);
  for(let i=-3;i<=3;i++)
    add([[-.25,0],[0,.25],[.25,0],[0,-.25]].map(([x,z])=>hotelXZ(15.32+x,13+i+z)),floorY,floorY+.94);
}

