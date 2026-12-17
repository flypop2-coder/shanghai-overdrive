// The tessellated quadratic returns are shared by pavement rendering and tyre
// contacts. The arms in each survey row and its corner origin use decimetres.
export const returnArc = [[1,0],[.5625,.0625],[.25,.25],[.0625,.5625],[0,1]];
const size=64;
const cell=(x,z)=>Math.floor(x/size)+','+Math.floor(z/size);

export function indexCornerReturns(records){
  const cells=new Map();
  for(const row of Object.values(records)) for(const turn of row[4]??[]){
    const [,x,z]=turn;
    const key=cell(x/10,z/10);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(turn);
  }
  return cells;
}

export function onCornerReturn(cells,x,z){
  // Arms are at most 3.6 m long. Look across the cell seam as well.
  for(let ix=Math.floor((x-4)/size);ix<=Math.floor((x+4)/size);ix++){
    for(let iz=Math.floor((z-4)/size);iz<=Math.floor((z+4)/size);iz++){
      const turns=cells.get(ix+','+iz);
      if(!turns)continue;
      for(const [,qx,qz,ax,az,bx,bz] of turns){
        const dx=10*x-qx,dz=10*z-qz;
        if(Math.abs(dx)>38 || Math.abs(dz)>38)continue;
        const det=ax*bz-az*bx;
        if(!det)continue;
        const u=(dx*bz-dz*bx)/det,v=(ax*dz-az*dx)/det;
        if(u<0 || v<0 || u+v>1)continue;
        for(let i=1;i<returnArc.length;i++){
          const [a,b]=returnArc[i-1],[c,d]=returnArc[i];
          const first=u*d-v*c,second=a*v-b*u;
          if(first>=0 && second>=0 && first+second<=a*d-b*c+1e-8)return true;
        }
      }
    }
  }
  return false;
}
