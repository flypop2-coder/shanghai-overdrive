// Quantised OSM coordinates in the same decimetre format as the
// district packs. Mitre offsets keep the sides joined at bends.
export function surveyAxis(way,row,entry,exit){
  const points=[];
  let x=0,z=0,s=0;
  for(let i=0;i<row.length;i+=2){
    if(i)s+=Math.hypot(row[i],row[i+1])/10;
    x+=row[i];z+=row[i+1];
    points.push({x:x/10,z:z/10,s});
  }
  const runs=points.slice(1).map((p,i)=>{
    const a=points[i],L=p.s-a.s;
    return {...a,L,dx:(p.x-a.x)/L,dz:(p.z-a.z)/L};
  });
  for(const [i,p] of points.entries()){
    const a=runs[i-1]??entry??runs[0],b=runs[i]??exit??runs.at(-1);
    const m=1+a.dx*b.dx+a.dz*b.dz;
    p.nx=-(a.dz+b.dz)/m;p.nz=(a.dx+b.dx)/m;
  }
  const at=(along,offset=0)=>{
    let i=0;
    while(i+2<points.length&&along>points[i+1].s)i++;
    const a=points[i],b=points[i+1],t=(along-a.s)/(b.s-a.s);
    const h=(a,b)=>a+(b-a)*t;
    return [h(a.x,b.x)+offset*h(a.nx,b.nx),h(a.z,b.z)+offset*h(a.nz,b.nz)];
  };
  const frame=along=>runs.find(row=>along<row.s+row.L)??runs.at(-1);
  const closest=(x,z)=>{
    let pick,distance=Infinity;
    for(const a of runs){
      const u=x-a.x,v=z-a.z,r=Math.max(0,Math.min(a.L,u*a.dx+v*a.dz));
      const q=(u-r*a.dx)**2+(v-r*a.dz)**2;
      if(q>=distance)continue;
      distance=q;
      pick={s:a.s+r,d:v*a.dx-u*a.dz,dist:Math.sqrt(q)};
    }
    return pick;
  };
  return {way,at,frame,closest,length:s,knots:points.map(p=>p.s)};
}
