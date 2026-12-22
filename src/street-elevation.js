import sections from '../tools/surveys/junction-grades.json' with {type:'json'};
import ports from '../tools/surveys/ground-port-heights.json' with {type:'json'};

// OSM layer describes stacking. The ordinary ground streets share the datum
// used at the ends of the surveyed bridge profiles, regardless of road class.
export const streetDatum = .08;
const radius = 22, cellSize = 64, grid = new Map();
const step=4, reach=radius+step*Math.SQRT2, heights=new Map();
// Continue the 45 cm Bund course datum across both carriageways and the
// central turning apron. A point at either kerb alone leaves a dip between
// the two. Taper back to the district datum outside the painted intersection.
// The two surface feeders share the return carriageways of the race
// course. Keep their grade right up to the last painted cross-section.
const levelAreas=[[-1611,-354,-1565,-322,'renminWest'],[-1284,-563,-1270,-545,'renminEast'],
  [96,-1197,228,-1117,'huayuan'],[85,-1149,265,-923,'ringWest'],
  [231,-1005,623,-921,'ringSouth'],[594,-1021,668,-934],[814,-1223,823,-1205],
  [803,-1259,834,-1231],[823,-1267,1266,-1081,'centuryEast'],
  [1163,-1161,1277,-1003,'pudongSouth'],[836,-1236,861,-1197,'slip'],
  [835,-1245,852,-1082,'pucheng'],[665,-1023,811,-969,'dongtai']];
function nearApron(x,z){
  if(x<0)return x> -1640&&x< -1242&&z> -592&&z< -290;
  return (x>=570&&x<=1304&&z>=-1294&&z<=-910) ||
    (x>=59&&x<=269&&z>=-1225&&z<=-895)||
    (x>=204&&x<=651&&z>=-1033&&z<=-895);
}
function apronRise(x,z){
  if(!nearApron(x,z))return 0;
  let t=1;
  for(const [l,n,r,b,approach] of levelAreas){
    const along=Math.max(0,l-x,x-r),across=Math.max(0,n-z,z-b);
    if(along>radius||across>radius)continue;
    if(approach==='renminWest'||approach==='renminEast'){
      // Approach to the higher Huaihai course, on either side of the
      // Fujian South Road portal. Keep the eastbound ramp at streetDatum.
      t=Math.min(t,Math.hypot(along,across)/(approach==='renminEast'?11:18));
    }else if(approach==='huayuan'){
      // The westbound street follows the opposite lanes of the Bund course
      // for 96 m. Match the whole road at both hand-offs, taper on the two
      // independent approaches, and leave the station forecourt at grade.
      const line=x<123.8?-1150.4-(x-123.8)*.54:
        x<142.2?-1162.1-(x-142.2)*.64:
        x<164.6?-1172.9-(x-164.6)*.482:
        x<196.1?-1183.3-(x-196.1)*.33:-1183.3-(x-196.1)*.253;
      const side=Math.max(0,line-z-8,z-line-(x<132?22:17));
      t=Math.min(t,Math.max(along/radius,side/13));
    }else if(approach==='ringWest'){
      // Both carriageways turn around the south of X3. Extend the raised
      // running surface across the four corner nodes, and descend on the
      // west and north arms before the waterfront footpaths.
      const u=(x-104.9)*.588+(z+1131)*.809;
      const d=(x-104.9)*.809-(z+1131)*.588;
      t=Math.min(t,Math.max(0,-16-u,u-241,Math.abs(d)-18)/radius);
    }else if(approach==='ringSouth'){
      const line=x<370?-944.05-(x-245)*.071:-952.93-(x-370)*.0985;
      t=Math.min(t,Math.max(along,Math.abs(z-line)-17)/radius);
    }else if(approach==='dongtai'){
      const line=Math.min(-977.9,-977.9-(x-669.4)*.284);
      t=Math.min(t,Math.max(along,Math.max(0,Math.abs(z-line)-7))/radius);
    }else if(approach==='centuryEast'){
      // The four eastbound lanes pass the existing westbound Bund road
      // between two signalised junctions. Match the whole width and the
      // intervening reservation. The parallel service road grades down.
      const line=-1225.3+(x-877.7)*.353;
      t=Math.min(t,Math.max(along/radius,0,(z-line-8)/15,(line-z-29)/radius));
    }else if(approach==='slip'){
      const line=843.1+Math.max(0,-1196-z)*.475;
      t=Math.min(t,Math.max(across/radius,Math.max(0,Math.abs(x-line)-7)/16));
    }else if(approach==='pudongSouth'){
      // Pudong South and the crossing of its second carriageway are on
      // the same grade as the turning surface, incl. the short connectors.
      const line=1217.4+(z+1095.6)*.566;
      t=Math.min(t,Math.max(across/radius,Math.max(0,line-x-16,x-line-29)/radius));
    }else if(approach==='pucheng'){
      const line=z<-1182 ? 843.1+(z+1182)*.121 : 843.1+(z+1182)*.038;
      // The east sidewalk includes its own dropped kerb. Fade out across
      // the whole pavement there, while keeping clear of the cut to the west.
      const taper=x>line?16:6.6;
      t=Math.min(t,Math.max(across/radius,Math.max(0,Math.abs(x-line)-5.7)/taper));
    }else t=Math.min(t,Math.hypot(along,across)/radius);
  }
  return (.45-streetDatum)*(1-t*t*(3-2*t));
}
const cell = (x,z) => (x + 32768) * 65536 + z + 32768;
for (const [dx,dz,cm] of ports) {
  const x=dx/10, z=dz/10, sample={x,z,offset:cm/100-streetDatum};
  for (let a=Math.floor((x-reach)/cellSize); a<=Math.floor((x+reach)/cellSize); a++)
    for (let b=Math.floor((z-reach)/cellSize); b<=Math.floor((z+reach)/cellSize); b++) {
      const key=cell(a,b);
      if (!grid.has(key)) grid.set(key,[]);
      grid.get(key).push(sample);
    }
}

// Project onto the whole carriageway, including the opposing lanes at
// a level crossing. Keep a spatial index so a remote tile never has to
// traverse other districts' junctions.
const approaches=new Map(), taper=22;
for(const [dx,dz,ux,uz,half,lo,hi,mm,grade] of sections){
  const x=dx/10,z=dz/10,tx=ux/10000,tz=uz/10000;
  const extent=Math.max(-lo,hi)/10, pad=taper+step*Math.SQRT2;
  const w=Math.abs(tx)*half/10+Math.abs(tz)*extent+pad;
  const h=Math.abs(tz)*half/10+Math.abs(tx)*extent+pad;
  const row={x,z,tx,tz,half:half/10,l:lo/10,r:hi/10,y:mm/1000-streetDatum,
    slope:grade/10000,x0:x-w,x1:x+w,z0:z-h,z1:z+h};
  for(let a=Math.floor(row.x0/cellSize);a<=Math.floor(row.x1/cellSize);a++)
    for(let b=Math.floor(row.z0/cellSize);b<=Math.floor(row.z1/cellSize);b++){
      const key=cell(a,b);
      if(!approaches.has(key))approaches.set(key,[]);
      approaches.get(key).push(row);
    }
}

function junctionRise(rows,x,z,base){
  let distance=taper*taper, offset=base;
  for(const p of rows){
    const u=(x-p.x)*p.tx+(z-p.z)*p.tz;
    const v=(z-p.z)*p.tx-(x-p.x)*p.tz;
    const d=Math.max(0,Math.abs(u)-p.half)**2+Math.max(0,p.l-v,v-p.r)**2;
    if(d>=distance)continue;
    distance=d;
    offset=p.y+p.slope*Math.max(-p.half,Math.min(p.half,u));
    if(!d)break;
  }
  const t=Math.sqrt(distance)/taper;
  return offset+(base-offset)*t*t*(3-2*t);
}

// Multiple registered mouths can overlap. An exact height at each connection
// and a smooth falloff to the common ground avoid a step between their owners.
function knot(x,z) {
  const key=cell(x/step,z/step);
  if (heights.has(key)) return heights.get(key);
  const area=cell(Math.floor(x/cellSize),Math.floor(z/cellSize));
  const samples=grid.get(area),rows=approaches.get(area);

  let sum=0, weight=1;
  for (const p of samples??[]) {
    const u=((p.x-x)**2+(p.z-z)**2)/(radius*radius);
    if (u>=1) continue;
    if (u<1e-10) return p.offset;
    const w=(1-u)**3/u;
    sum+=w*p.offset; weight+=w;
  }
  const apron=apronRise(x,z),base=apron||sum/weight;
  let rise=rows ? junctionRise(rows,x,z,base) : base;
  // The hand-surveyed PuCheng carriageway runs beside the ramp cut.
  // Its taper and the level X3 forecourt must survive nearby junctions.
  if(x>0 && apron>0)rise=Math.max(apron,rise);
  if(x>122&&x<196&&z> -1152&&z< -1110){
    const t=Math.min(1,Math.hypot(x-149,z+1135)/16);
    rise=base+(rise-base)*t*t*(3-2*t);
  }
  heights.set(key,rise);
  return rise;
}

export function groundRise(x,z) {
  const area=cell(Math.floor(x/cellSize),Math.floor(z/cellSize));
  if (!grid.has(area) && !approaches.has(area) && !nearApron(x,z)) return 0;
  const a=Math.floor(x/step)*step, b=Math.floor(z/step)*step;
  const u=(x-a)/step,v=(z-b)/step,lo=knot(a,b),hi=knot(a+step,b+step);
  return u>=v ? lo*(1-u)+knot(a+step,b)*(u-v)+hi*v :
    lo*(1-v)+knot(a,b+step)*(v-u)+hi*u;
}

function nearGroundPorts(x0,z0,x1,z1) {
  for(const [l,t,r,b] of levelAreas)if(x1>l-reach&&x0<r+reach&&z1>t-reach&&z0<b+reach)return true;
  for (let a=Math.floor(x0/cellSize);a<=Math.floor(x1/cellSize);a++)
    for (let b=Math.floor(z0/cellSize);b<=Math.floor(z1/cellSize);b++) {
      const key=cell(a,b),samples=grid.get(key);
      if(approaches.get(key)?.some(p=>x1>=p.x0&&x0<=p.x1&&z1>=p.z0&&z0<=p.z1))return true;
      if (samples?.some(p=>Math.max(x0-p.x,0,p.x-x1)**2+Math.max(z0-p.z,0,p.z-z1)**2<reach*reach)) return true;
    }
  return false;
}

// A flat block (including a raised junction) needs just its original
// triangles. Check every lattice vertex in the box, not just its corners.
function constantRise(x0,z0,x1,z1){
  const left=Math.floor(x0/step)*step,top=Math.floor(z0/step)*step;
  const right=Math.ceil(x1/step)*step,bottom=Math.ceil(z1/step)*step;
  if((right-left+step)*(bottom-top+step)>64*step*step)return null;
  const y=knot(left,top);
  for(let x=left;x<=right;x+=step)for(let z=top;z<=bottom;z+=step)
    if(Math.abs(y-knot(x,z))>1e-8)return null;
  return y;
}

// Slice against the same world-space height triangles on either side of a
// tile boundary. Merely raising the three corners of a long, thin frontage
// triangle can turn a gentle road grade into a near-vertical walking surface.
function splitPolygon(points,distance) {
  const ds=points.map(distance);
  if (Math.min(...ds)>=-1e-7 || Math.max(...ds)<=1e-7) return [points];
  const low=[],high=[];
  for (let i=0;i<points.length;i++) {
    const j=(i+1)%points.length,p=points[i],q=points[j],a=ds[i],b=ds[j];
    if (a<=0) low.push(p);
    if (a>=0) high.push(p);
    if (a*b<0) {
      const t=a/(a-b),cut=p.map((v,k)=>v+(q[k]-v)*t);
      low.push(cut);high.push(cut);
    }
  }
  return [low,high];
}

export function drapeGroundTriangle(batch,a,b,c,color) {
  function emit(poly,graded) {
    if (graded) poly=poly.map(([x,y,z])=>[x,y+groundRise(x,z),z]);
    for (let i=2;i<poly.length;i++) batch.tri(poly[0],poly[i-1],poly[i],color);
  }
  function visit(poly) {
    const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[2]);
    const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
    if (!nearGroundPorts(x0,z0,x1,z1)) return emit(poly,false);
    if(x1-x0>step || z1-z0>step){
      const rise=constantRise(x0,z0,x1,z1);
      if(rise!==null)return emit(poly,rise!==0);
    }
    const split=(lo,hi)=>{
      const first=Math.floor((lo+1e-6)/step)+1,last=Math.ceil((hi-1e-6)/step)-1;
      return first<=last ? Math.floor((first+last)/2)*step : null;
    };
    const xc=split(x0,x1),zc=split(z0,z1);
    if (xc!==null || zc!==null) {
      const xAxis=zc===null || (xc!==null && x1-x0>=z1-z0);
      for (const half of splitPolygon(poly,p=>xAxis ? p[0]-xc : p[2]-zc)) visit(half);
    } else {
      const diagonal=step*(Math.floor((x0+x1)/(2*step))-Math.floor((z0+z1)/(2*step)));
      for (const half of splitPolygon(poly,p=>p[0]-p[2]-diagonal)) emit(half,true);
    }
  }
  visit([a,b,c]);
}

// The road and the adjoining footway use the same terrain triangles across
// their entire widths, including the part between the two kerbs.
export function drapeGroundQuad(batch,a,b,c,d,color) {
  if (!nearGroundPorts(Math.min(a[0],b[0],c[0],d[0]),Math.min(a[2],b[2],c[2],d[2]),
    Math.max(a[0],b[0],c[0],d[0]),Math.max(a[2],b[2],c[2],d[2]))) {
    batch.quad(a,b,c,d,color);
    return;
  }
  drapeGroundTriangle(batch,a,b,c,color);
  drapeGroundTriangle(batch,a,c,d,color);
}

function groundSegmentCuts(x,z,xx,zz) {
  if (!nearGroundPorts(Math.min(x,xx),Math.min(z,zz),Math.max(x,xx),Math.max(z,zz))) return null;
  const cuts=new Set([0,1]);
  for (const [start,end] of [[x,xx],[z,zz],[x-z,xx-zz]]) {
    for (let k=Math.floor(Math.min(start,end)/step)+1;k*step<Math.max(start,end);k++)
      cuts.add((k*step-start)/(end-start));
  }
  return [...cuts].sort((s,t)=>s-t);
}

export function drapeKerbEdge(a,b) {
  const cuts=groundSegmentCuts(a[0],a[2],b[0],b[2]);
  return cuts ? cuts.map(t=>{
    const p=a.map((v,k)=>v+t*(b[k]-v));
    p[1]+=groundRise(p[0],p[2]);
    return p;
  }) : [a,b];
}

// The first metres of a bridge can share a surface-road mouth. A separate
// deck overhead must retain its own longitudinal level.
export function atStreetGrade(x,z,height=streetDatum) {
  if (height>=1.08 || height<-.2) return height;
  const t=Math.min(1,Math.max(0,1-(height-streetDatum)));
  return height+groundRise(x,z)*t*t*(3-2*t);
}

export function liftGroundBatch(batch,start=0,riseAt=groundRise) {
  const points=batch.p;
  for (let i=start;i<points.length;i+=3) points[i+1]+=riseAt(points[i],points[i+2]);
}

// Add stations only around an approach. A long OSM segment can pass through
// a complete grade transition even when both original endpoints are level.
export function streetGradeEdges(edges) {
  let result;
  for (let i=1;i<edges.length;i++) {
    const a=edges[i-1],b=edges[i];
    const cuts=groundSegmentCuts(...a.p,...b.p);
    if (cuts && cuts.length>2) {
      result??=edges.slice(0,i);
      for (let j=1;j<cuts.length-1;j++) {
        const t=cuts[j];
        const interpolate=key=>a[key].map((v,k)=>v+(b[key][k]-v)*t);
        result.push({p:interpolate('p'),left:interpolate('left'),right:interpolate('right')});
      }
    }
    if (result) result.push(b);
  }
  return result ?? edges;
}
