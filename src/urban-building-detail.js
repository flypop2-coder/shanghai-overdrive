// Ordinary Shanghai blocks. Reference: Jing'an's elevated-road aerials,
// the Design Building rooftop survey (Eastday, 2025-06-30) and the glazed
// podium of Zhihui Plaza. These are typologies, not surveyed equipment.
// All colours are linear RGB. Reuse the two existing concrete/glass batches.
const limestone = [.51,.477,.409], porcelain = [.445,.466,.46];
const aluminium = [.313,.331,.334], shadow = [.087,.089,.084];
const grille = [.053,.065,.069], bronze = [.17,.124,.084];
const reveal = [.217,.211,.187], glazing = [.63,.66,.68];

// Entire inset, including its side returns, must fit *inside* the footprint.
// Restrict to the polygon's inner half-planes, conservative for concave sites.
function fits(ring, edge, side) {
  const [x,z] = ring[edge], [xx,zz] = ring[(edge+1)%ring.length];
  const l = Math.hypot(xx-x,zz-z), ux = (xx-x)/l, uz = (zz-z)/l;
  const x0=x+.74*ux, x1=xx-.74*ux, z0=z+.74*uz, z1=zz-.74*uz;
  for (let i=0; i<ring.length; i++) {
    if (i===edge) continue;
    const [a,b]=ring[i], [c,d]=ring[(i+1)%ring.length];
    const nx=side*(b-d), nz=side*(c-a);
    const shift=Math.min(0, .48*side*(nz*ux-nx*uz));
    if (Math.min(nx*(x0-a)+nz*(z0-b), nx*(x1-a)+nz*(z1-b))+shift < -1e-5) return false;
  }
  return true;
}

// Largest safe circle at the centroid, also valid on stepped plans. A tower
// with a centroid outside its own outline gets no equipment.
function clearance(ring,x,z) {
  let inside=false, r2=196;
  for (let i=0;i<ring.length;i++) {
    const [a,b]=ring[i], [c,d]=ring[(i+1)%ring.length];
    const dx=c-a, dz=d-b;
    if ((b>z)!==(d>z) && x<a+dx*(z-b)/dz) inside=!inside;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
    r2=Math.min(r2,(x-a-dx*t)**2+(z-b-dz*t)**2);
  }
  return inside ? Math.sqrt(r2) : 0;
}

function plant(batch,ring,edge,h,cx,cz,profile) {
  const {seed,use}=profile;
  const r=clearance(ring,cx,cz);
  if (r<4.6) return;
  const [x,z]=ring[edge], [xx,zz]=ring[(edge+1)%ring.length];
  const length=Math.hypot(xx-x,zz-z), ux=(xx-x)/length, uz=(zz-z)/length;
  const sign=seed&8 ? 1 : -1;
  const p=(s,t,y)=>[cx+sign*(ux*s-uz*t),h+.02+y,cz+sign*(uz*s+ux*t)];
  function lid(a,b,c,d,y,color) {
    batch.quad(p(a,c,y),p(a,d,y),p(b,d,y),p(b,c,y),color);
  }
  function casing(a,b,c,d,y,color) {
    const A=p(a,c,0), B=p(b,c,0), C=p(b,d,0), D=p(a,d,0);
    const E=p(a,c,y), F=p(b,c,y), G=p(b,d,y), H=p(a,d,y);
    batch.quad(A,E,F,B,color);
    batch.quad(B,F,G,C,color);
    batch.quad(C,G,H,D,color);
    batch.quad(D,H,E,A,color);
    batch.quad(E,H,G,F,limestone);
  }
  // All corners, even at maximum offset, stay within 0.93r.
  const w=Math.min((seed&4 ? .51 : .39)*r,6.1), d=Math.min(.253*r,3.1);
  const y=Math.min(h*.112,2.35+((seed>>>9)&7)*.16);
  const centre=(seed&1 ? .24 : .16)*r;
  const back=centre+d, front=centre-d;
  lid(-w-.25,w+.25,front-.23,back+.23,.05,shadow);
  casing(-w,w,front,back,y,seed&16 ? aluminium : reveal);
  // Recessed-looking dark louvre in a perimeter bezel.
  const v=front-.036;
  batch.quad(p(-.78*w,v,y*.52),p(-.78*w,v,y*.87),
    p(.78*w,v,y*.87),p(.78*w,v,y*.52),grille);
  if (r<6 || h<22 || use===1 || (use===0 && seed%3)) return;
  const gap=.29*r;
  const depth=Math.min(1.75,.21*r), width=Math.min(1.27,.17*r);
  const end=-gap-depth;
  // Outdoor condensers on a shared service pad; dark top exhausts.
  const pair=seed&32;
  for (const x of pair ? [-width-.23,width+.23] : [0]) {
    casing(x-width,x+width,end,-gap,1.38,porcelain);
    lid(x-width*.74,x+width*.74,end+.17,-gap-.17,1.405,grille);
  }
}

export function urbanBuildingDetail(roofs, data, tags, profile) {
  const [h,base,ring,style,holes]=data;
  // Keep brick lanes, masonry frontage and registered heritage models intact.
  if (base>0.35 || base<-.5 || h<8 || h>128 || holes.length || ring.length<3 ||
      tags.hengfu || tags.finish || tags.parent || tags.footprintSource || tags.unoccupied ||
      style===2 || tags.material==='brick' || tags.material==='stone' ||
      (tags.roof && tags.roof!=='flat') || tags.use==='detached') return;
  const {seed,use,storey}=profile;
  const lobby=(use===2 || use===3 || use===4 || tags.occupancy==='retail') &&
    storey>=2.85 && storey<=5.8;
  const roof=h>=18 && (use!==0 || h>=30 || seed%3===0);
  if (!roof && !lobby) return;
  let area=0, x=0, z=0, longest=0, edge=0;
  for (let i=0;i<ring.length;i++) {
    const [a,b]=ring[i], [c,d]=ring[(i+1)%ring.length];
    const k=a*d-b*c, len=(a-c)**2+(b-d)**2;
    area+=k;
    x+=(a+c)*k;
    z+=(b+d)*k;
    if (len>longest) { longest=len; edge=i; }
  }
  if (Math.abs(area)<200 || Math.abs(area)>24000 || longest<9*9) return;
  if (roof) plant(roofs,ring,edge,h,x/(3*area),z/(3*area),profile);
  if (!lobby) return;
  const side=Math.sign(area);
  // Two opposite frontages at most, selected independently of streaming order.
  const [a,b]=ring[edge], [c,d]=ring[(edge+1)%ring.length];
  let other=-1, best=0;
  const oppositeMin=Math.sqrt(longest)*9;
  for (let i=0;i<ring.length;i++) {
    const [x,z]=ring[i], [xx,zz]=ring[(i+1)%ring.length];
    const score=(a-c)*(xx-x)+(b-d)*(zz-z);
    if (score>best && score>=oppositeMin) { other=i; best=score; }
  }
  const faces=[edge,other].filter(i=>i>=0 && fits(ring,i,side));
  if (faces.length) return faces;
}

// Replace the lower strip of the original wall, never layer a duplicate over it.
export function recessedLobby(batch,glass,at,len,base,profile,firstBay) {
  const {storey,seed}=profile;
  const top=base+storey, sill=base+.245, rail=top-.47;
  const stone=seed&4 ? limestone : porcelain, metal=seed&2 ? bronze : grille;
  const left=.74/len, right=1-left, depth=seed&1 ? -.48 : -.34;
  const face=(a,b,y,Y,d,color)=>batch.quad(at(a,y,d),at(b,y,d),at(b,Y,d),at(a,Y,d),color);
  const shelf=(a,b,y,d,color)=>batch.quad(at(a,y,0),at(b,y,0),at(b,y,d),at(a,y,d),color);
  face(0,1,base,sill,0,reveal);
  face(0,1,rail,top-.11,0,metal);
  face(0,1,top-.11,top,0,stone);
  face(0,left,sill,rail,0,stone);
  face(right,1,sill,rail,0,stone);
  shelf(left,right,sill,depth,aluminium);
  shelf(left,right,rail,depth,shadow);
  for (const t of [left,right])
    batch.quad(at(t,sill,0),at(t,sill,depth),at(t,rail,depth),at(t,rail,0),reveal);
  const bays=Math.max(2,Math.round((len-1.48)/3.6));
  glass.wall(at(left,sill,depth),at(right,sill,depth),at(right,rail,depth),at(left,rail,depth),
    glazing,[[0,0],[bays,0],[bays,1],[0,1]],profile,firstBay,firstBay+bays,0,1,4);
  // Deep stone piers every two bays, capped on very long blocks.
  const count=Math.min(5,Math.ceil(bays/2));
  for (let i=1;i<count;i++) {
    const t=left+(right-left)*Math.round(bays*i/count)/bays;
    const a=t-.21/len, b=t+.21/len;
    face(a,b,sill,rail,0,stone);
    for (const s of [a,b])
      batch.quad(at(s,sill,0),at(s,sill,depth),at(s,rail,depth),at(s,rail,0),reveal);
  }
  return top;
}
