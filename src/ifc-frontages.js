import {linear} from './city-geometry.js';
import {frame,mix,pt,edges} from './pujiang-detail.js';
import {podium,arcadeY as y} from './ifc-precinct.js';
import {glass,steel,silver,white,ink,slate,sliding,loop} from './plaza-details.js';

const palette=[0x81aaae,0xbdd5d1,0x8ab5b5,0xe4c7a9,0xdbcec2,0x79a1ad,0xb6c6bd,0x86a5af];
const edge=linear(0x576265);
function seam(k,p,q){
  const at=a=>[a[0],a[1]-.069,a[2]];
  k.solid.quad(p,q,at(q),at(p),edge);
}

// At the two overhead entrances the glass folds out at mid-height.
// Clip the facets to each jamb. An opening just in the drawn backing
// would still leave the inlaid panes floating across the walk.
function crystals({k,crystal},i,a,b,base,top){
  const f=frame(a,b),L=f.lengthM,n=Math.max(1,Math.round(L/1.53));
  const door=[14,15,19,20].includes(i);
  const side=i===14||i===19?-1:1;
  const depth=h=>.06+1.18*(1-Math.abs((h-base)/(top-base)*2-1));
  const point=(d,h,e=0)=>pt(f(d,-depth(h)*Math.min(1,.72+Math.min(d,L-d)*.23)-e),h);
  const col=(j,h)=>linear(palette[Math.abs(i*23+j*11+h*5)%palette.length]);
  const levels=door?[base,3.24,y,y+3.67,13.54,16.38,top]:
    Array.from({length:5},(_,j)=>base+(top-base)*j/4);
  for(let row=1;row<levels.length;row++){
    const h=levels[row-1],H=levels[row];
    const start=door&&row===3&&side>0?3.24:0;
    const end=door&&row===3&&side<0?L-3.24:L;
    const bays=Math.max(1,Math.round(n*(end-start)/L));
    for(let j=0;j<bays;j++){
      const u=start+(end-start)*j/bays,v=start+(end-start)*(j+1)/bays;
      const p=point(u,h),q=point(v,h),r=point(v,H),s=point(u,H);
      const flip=(i+j*7+row+(j%3))%3===1;
      crystal.tri(p,q,flip?s:r,col(j,row));
      crystal.tri(flip?s:p,flip?q:r,flip?r:s,col(j+3,row+2));
      const t=point(flip?v:u,h,.014),T=point(flip?u:v,H,.014);
      seam(k,t,T);
      const U=Math.min(v,u+.048);
      k.solid.quad(point(u,h,.022),point(U,h,.022),point(U,H,.022),point(u,H,.022),edge);
      if(row===1||row===levels.length-1)k.beam(f(u,-depth(h)),f(v,-depth(h)),h,.081,.084,steel);
    }
  }
  if(door){
    const at=(d,v=0)=>f(side>0?d:L-d,-v);
    for(const d of [3.21,3.31]){
      k.face(k.solid,at(d,.04),at(d,1.19),y,3.76,steel);
      k.box(at(d,1.16),y,.076,.085,3.75,steel);
    }
    k.beam(at(0,.78),at(3.35,.78),y+3.63,1.62,.16,silver);
  }
  k.beam(f(0,-.11),f(L,-.11),top,.35,.21,white);
}

export function mark(k,f,c,h,r,d,caption=0){
  const point=(a,b)=>[...f(c+a*r,d),h+b*r];
  // The flowing red ribbon beside the mall wordmark.
  for(const line of [[[-3,.66],[-2.55,.76],[-2.08,.72],[-1.05,.46],[-.72,.63]],
       [[-2.78,.43],[-2.16,.51],[-1.49,.27],[-1.02,.3],[-.75,.52]],
       [[-1.93,.57],[-1.72,-.22],[-1.94,-.5],[-2.45,-.48],[-2.74,-.23],[-2.69,.06],[-2.44,.19],[-1.74,.02],[-1.2,.04]]]){
    for(let i=1;i<line.length;i++){
      const [x,z,y]=point(...line[i-1]),[X,Z,Y]=point(...line[i]);
      k.tube([x,z],[X,Z],y,Y,.058*r,0xbf2029,k.lights);
    }
  }
  k.sign(f(c-.72*r,d-.084),f(c+2.82*r,d-.084),h-.26*r,1.09*r,caption,0x342b27);
  k.sign(f(c-.68*r,d),f(c+2.78*r,d),h-.21*r,1.01*r,caption,0xf1ece2);
  if(!caption)k.sign(f(c-1.86*r,d-.084),f(c+2.74*r,d-.084),h-.814*r,.458*r,1,0x342b27);
  if(!caption)k.sign(f(c-1.82*r,d),f(c+2.7*r,d),h-.78*r,.38*r,1,0xf2eee6);
}

// For the clockwise footprint in east/south coordinates the outside
// is to the right of each segment, with lettering read towards index 0.
function storefront({k,r},a,b,brand,tint){
  const f=frame(b,a),L=f.lengthM,mid=L/2;
  k.face(r.wood,f(0,.037),f(L,.037),.12,6.37,tint);
  const n=Math.max(2,Math.round(L/1.49));
  for(let j=0;j<n;j++){
    const u=L*j/n,v=L*(j+1)/n,s=(u+v)/2;
    k.beam(f(u,.09),f(u+.055,.09),.17,.145,6.26,0xb09a70);
    if(j%4===1||j%4===2){
      k.face(k.glass,f(u+.08,.14),f(v-.08,.14),.49,3.64,0x5b554e);
      k.face(k.lights,f(u+.11,.16),f(v-.11,.16),4.11,.067,0xfedd92);
    }else for(let h=.42;h<5.42;h+=.79){
      const l=.24+.065*(j%3);
      for(const m of [-1,1]){
        k.tube(f(s+m*l,.128),f(s,.128),h+.33,h+.65,.014,0xe2ce9a);
        k.tube(f(s,.128),f(s+m*l,.128),h,h+.33,.014,0xe2ce9a);
      }
    }
  }
  if(brand===5)return;
  const w=Math.min(6,L*.42);
  k.beam(f(mid-w,.19),f(mid+w,.19),4.72,.21,1.26,brand===3?0xc2a057:ink);
  k.sign(f(mid-.85*w,.318),f(mid+.85*w,.318),4.962,.77,brand);
  k.beam(f(0,.15),f(L,.15),6.38,.54,.19,steel);
}

function glassEntrance({k,r,entryGlass}){
  const f=frame(podium[23],podium[22]),L=f.lengthM;
  const at=(d,w,h)=>pt(f(d,w),h);
  const canopy=[f(0,.02),f(3.52,13.32),f(18.3,8.8),f(L,.02)];
  k.floor(canopy,6.17,0x9fc8ca,r.panes);
  loop(k,canopy,6.08,.37,.47,steel);
  for(let i=0;i<16;i++){
    const a=mix(canopy[0],canopy[3],i/15),b=mix(canopy[1],canopy[2],i/15);
    k.beam(a,b,6.09,.13,.26,silver);
    if(i%3===1)k.face(k.lights,a,b,6.04,.057,0xffe0a4);
  }
  for(let j=1;j<6;j++)k.beam(mix(canopy[0],canopy[1],j/6),mix(canopy[3],canopy[2],j/6),6.11,.08,.16,steel);
  // The outer blade leans over the driveway. Both feet are on the island.
  for(let i=0;i<3;i++)k.tube(f(11+i*.45,14.8),f(4.8+i*.45,12.91),.21,6.27,.27,0x706758,k.solid,8);
  k.face(k.lights,canopy[1],canopy[2],6.12,.097,0xffe2b0);
  sliding(k,r,(s,d=0)=>f(L*.57+s,.54+d),15.6,5.98);
  for(let i=0;i<10;i++){
    const u=L*i/10,v=L*(i+1)/10;
    const plane=(s,h)=>at(s,.027+(h-6.46)*(.014+.119*s/L),h);
    const base=6.46,H=23.61;
    entryGlass.quad(plane(u,base),plane(v,base),plane(v,H),plane(u,H));
    k.tube(f(u,.076),f(u,.076+(H-base)*(.014+.119*u/L)),base,H,.054,silver);
    for(let j=1;j<=8;j++){
      const h=base+(H-base)*j/8;
      k.beam(f(u,.04+(h-base)*(.014+.119*u/L)),f(v,.04+(h-base)*(.014+.119*v/L)),h,.064,.08,0xa2adb1);
    }
  }
  for(let s=0;s<14;s+=2.8)k.tube(f(s,.18),f(L,2.37),6.58,23.67,.095,silver);
  mark(k,f,11.55,17.9,1.82,2.51);
}

export function mallWalls(ctx){
  const {k,r,walls}=ctx;
  // Reserve only the middle floor for the pedestrian connection.
  walls.push({ring:podium,height:y-.08},{ring:podium,base:y+4.32,height:23.9});
  edges(podium,(a,b,i)=>{
    // Shared walls behind the two towers and the Residence.
    if((i>=6&&i<=8)||i===26||i>=32)return;
    const f=frame(b,a),L=f.lengthM;
    const north=i>=13&&i<=18,east=i>=19&&i<=21,door=[14,15,19,20].includes(i);
    if(door){
      k.face(k.solid,a,b,-.06,y-.04+.06,slate);
      k.face(k.solid,a,b,y+3.7,23.9-y-3.7,slate);
    }else glass(r,a,b,-.05,23.86,Math.ceil(L/1.63),4,i===25?0x294f66:0x527685);
    if(north||east){
      const base=i===21?6.56:.08,top=19.48;
      crystals(ctx,i,a,b,base,top);
      if(i===16||i===18){
        const m=i===16?L*.46:L*.47;
        mark(k,f,m,11.66,1.72,1.504);
      }
      if(i===21){
        // Exit 7 is set into the first bay below the crystal wall.
        storefront(ctx,mix(a,b,.237),mix(a,b,.56),3,0xd9aa4c);
        storefront(ctx,mix(a,b,.56),b,4,0x8d8067);
      }
    }else if(i===11){
      storefront(ctx,a,b,5,0xe4bb82);
      for(let j=0;j<3;j++){
        const h=6.76+j*4.84;
        k.face(r.wood,f(0,.076),f(L,.076),h,4.76,j===0?0x987553:0xa69987);
        k.beam(f(0,.02),f(L,.02),h,.57,.22,silver);
        const bays=14;
        for(let u=0;u<=bays;u++){
          const s=L*u/bays;
          k.beam(f(s-.028,.144),f(s+.028,.144),h,.075,4.72,j?0xb8a794:0xbca067);
          if(j===2&&u%2===0&&u<bays){
            k.tube(f(s,.18),f(s+L/bays,.18),h,h+4.76,.045,silver);
            k.tube(f(s+L/bays,.18),f(s+2*L/bays,.18),h+4.76,h,.045,silver);
          }
          if(j===1&&u<bays)
            k.face(k.glass,f(s+.09,.207),f(s+(L/bays)-.09,.207),h+.23,4.06,0x8b9ea8);
        }
        if(!j)k.sign(f(4,.235),f(L-4,.235),h+1.12,2.22,5);
      }
    }else if(i<6){
      // V-braced concourse spanning the curved front behind the sunken plaza.
      const n=Math.ceil(L/7);
      for(let j=0;j<n;j++){
        const u=L*j/n,v=L*(j+1)/n;
        for(const s of [u,v])k.tube(f((u+v)/2,.54),f(s,.69),9.82,17.8,.33,white);
        k.tube(f(u,.58),f(u,.58),.12,9.9,.32,silver);
      }
      for(const h of [5.62,9.54,17.79,21.13])k.beam(f(0,.38),f(L,.38),h,.83,.32,silver);
      k.face(k.lights,f(0,.81),f(L,.81),9.7,.09,0xffebba);
      if(i===0)sliding(k,r,(s,d=0)=>f(8+s,1.04+d),10.51,5.12);
    }else if(i===24||i===25||i===28||i===30){
      for(let u=0;u<L;u+=2.65)k.box(f(u,.091),.08,.125,.127,23.87,steel);
      k.beam(f(0),f(L),5.01,.45,.36,white);
    }
    k.beam(a,b,23.47,.36,.52,white);
  });
  k.floor(podium,23.89,0x918e81,k.solid);
  glassEntrance(ctx);
}

