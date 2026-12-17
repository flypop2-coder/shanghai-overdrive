import { flat, WHITE } from './city-geometry.js';
import { bridgeSections, pondUV } from './yuyuan-site.js';
import { edges, gap, lerp, P, pigment, polygon, rect } from './yuyuan-architecture.js';

const stone=0xc2a89b, lightStone=0xddc7ba;
export function addWalkBridge(kit,art,[,width,points,,,id]){
  const {floor,trim,signs,beam,box,walls}=kit;
  const main=id===62072384;
  const sections=bridgeSections(points,main?width/2+.1:Math.min(width/2,1.15));
  // Overlap each bank slightly. Centimetre-scale precision loss on an
  // exactly coincident end edge must not expose the ground underneath.
  for(const [i,j] of [[0,1],[sections.length-1,sections.length-2]]){
    const a=sections[i].center,b=sections[j].center;
    for(const edge of ['left','right']){
      const p=sections[i][edge];
      sections[i][edge]=[p[0]+(a[0]-b[0])*.13/gap(a,b),p[1]+(a[1]-b[1])*.13/gap(a,b)];
    }
  }
  const height=i=>!i||i===sections.length-1?.145:main?.43:.27;
  function rail(a,b,y,h){
    const length=gap(a,b),count=Math.ceil(length/2);
    const stoneColour=main?stone:0x877065;
    // A simple continuous collision ribbon leaves no gaps between balusters.
    walls.quad(P(a,y),P(b,h),P(b,h+1),P(a,y+1));
    for(const k of [.07,.87])beam(a,b,y+k,h+k,.15,.115,stoneColour);
    for(let i=0;i<=count;i++){
      const [x,z]=lerp(a,b,i/count),base=y+(h-y)*i/count;
      box(x,z,base,.22,.22,1.075,stoneColour);
      box(x,z,base+1.075,.245,.245,.063,main?lightStone:stoneColour);
    }
    const n=Math.round(length/(main?.255:.38));
    for(let i=1;i<n;i++){
      if(Math.abs(i*count/n-Math.round(i*count/n))*length/count<.14)continue;
      const [x,z]=lerp(a,b,i/n),base=y+(h-y)*i/n;
      box(x,z,base+.18,.083,.083,.705,stoneColour);
      if(main)for(const k of [.23,.72])box(x,z,base+k,.116,.116,.095,lightStone);
    }
  }
  function panel(a,b,c,d,y,h){
    floor.quad(P(a,y),P(b,h),P(c,h),P(d,y),WHITE);
    for(const [l,r] of [[a,b],[d,c]])beam(l,r,y-.31,h-.31,.18,.31,stone);
    trim.quad(P(a,y-.26),P(b,h-.26),P(c,h-.26),P(d,y-.26),pigment(0x89796d));
  }
  function relief(x,z,y,size){
    const r=rect(x,z,size,size);
    signs.quad(...r.map(a=>P(a,y)),WHITE,art.uv(8));
  }
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i],y=height(i-1),h=height(i);
    if(main && i===9){
      // Broad landing across the middle span. The south edge meets the open doors.
      const A=[-4.1,-2.04],B=[3.25,-2.04],C=[3.25,2.59],D=[-4.1,2.59];
      const L=[-4.1,-1.1],R=[3.25,-1.1],U=[3.25,1.1],V=[-4.1,1.1];
      panel(a.left,L,V,a.right,y,h);panel(A,B,C,D,y,h);panel(R,b.left,b.right,U,y,h);
      for(const [l,r] of [[a.left,L],[a.right,V],[L,A],[V,D],[A,B],[B,R],[C,U],[R,b.left],[U,b.right]])
        rail(l,r,y,h);
      relief(-.425,.13,h+.012,1.35);
      for(const x of [-2.39,1.54]){
        const z=-2.04;
        box(x,z,h,.237,.237,2.61,stone);
        box(x,z,h+2.38,.259,.259,.39,0x967843);
        box(x,z,h+2.77,.089,.089,.57,0x383a36);
        beam([x-.26,z],[x+.26,z],h+2.93,h+2.93,.06,.057,0x383a36);
        for(const i of [-1,0,1]){
          const u=x+i*.247,y=h+(i===0?3.21:2.94);
          kit.bulb(u,z,y,.122,.349,0xffe4a6);
          for(const a of [y,y+.324])box(u,z,a,.215,.215,.055,0x3b3b36);
          box(u,z,y+.375,.042,.042,.109,0x383836);
        }
      }
      for(let j=0;j<7;j++)box(-.425,-2.18-j*.28,-.47,2.52,.29,.85-.12*j,0xb4aa96);
      for(let j=0;j<2;j++)for(const u of [-3.88,3.05])box(u,j?2.36:-1.9,-.7,.31,.31,1,greyStone);
    }else{
      panel(a.left,b.left,b.right,a.right,y,h);
      for(const side of ['left','right'])rail(a[side],b[side],y,h);
    }
    if(main && i<sections.length-1){
      relief(...b.center,h+.008,.91);
      for(const p of [b.left,b.right]){
        const [x,z]=lerp(p,b.center,.19);
        box(x,z,-.73,.24,.24,1.01,greyStone);
      }
    }
  }
}
const greyStone=0x989188;
export function addShore(kit,pond){
  const {box,beam,bulb,trim,floor,walls}=kit;
  const ring=pond.map(p=>pondUV(...p));
  // Pave to the mapped waterline. Buildings and alleys share this datum.
  flat(floor,rect(-24,3.5,96,71),.116,WHITE,[ring]);
  // Close the small gap where the shore curves away from the north landing.
  flat(floor,[[22.3,-14.3],[23.8,-14.3],[24,-8],[22.25,-8]],.118,WHITE);
  edges(ring,(a,b,i)=>{
    beam(a,b,-.65,-.65,.28,.78,greyStone);
    if(i===7 || i===14 || i===13)return;
    beam(a,b,.13,.13,.32,.14,0xb0a89a);
    if(i<6){
      beam(a,b,.17,.17,.19,.89,0x9b8775,walls);
      beam(a,b,1.06,1.06,.26,.09,0xbaa797);
    }
  });
  // Plum-shaped planting islands occupy both sides of the bridge in the
  // July 2025 overhead views. Keep them clear of the turning platforms.
  for(const [x,z] of [[-21,.45],[-15,.6],[-15,-6.1],[-7,-8],[8,-9],[10,-14],[20,4],[20,-2.3]]){
    const curve=Array.from({length:35},(_,j)=>{
      const a=j*Math.PI*2/35,r=1.42-.14*Math.cos(5*a);
      return [x+Math.cos(a)*r,z+Math.sin(a)*r];
    });
    flat(trim,curve,.11,pigment(0x627337));
    edges(curve,(a,b)=>beam(a,b,-.37,-.37,.12,.58,0xc0b8a3));
    for(let j=0;j<9;j++){
      const X=x+Math.cos(2.4*j)*.31*Math.sqrt(j),Z=z+Math.sin(2.4*j)*.31*Math.sqrt(j);
      bulb(X,Z,.11,.38,.51+.27*Math.sin(j*85+x),[0x4b7537,0x799541,0x759857][j%3],trim,6);
      if(j%3===0)box(X,Z,.49,.076,.093,.097,0xfbc584);
    }
  }
  // Two clusters of eroded rocks along the east wall. Vary section,
  // profile and lean so daylight passes between the individual stones.
  for(let i=0;i<22;i++){
    const group=i>13, angle=i*2.4, r=.34*Math.sqrt(group?i-14:i);
    const x=(group?22.57:20.85)+.73*r*Math.cos(angle),z=(group?17.4:13.3)+1.31*r*Math.sin(angle);
    const height=(group?.6:1.1)+.42*Math.cos(i*3.54);
    let prev;
    for(const [j,radius] of [1,1.1,.68,.91,.77,.33].entries()){
      const points=polygon(x+.16*Math.sin(i+j),z+.14*Math.cos(3*i+j),radius*.56,7,.32*i);
      const ring=points.map(([u,v],k)=>{
        const factor=1+.21*Math.cos(i+j+5*k);
        return [x+(u-x)*factor,-.39+j*(height+.39)/5+.1*Math.cos(k+4*i+j),z+(v-z)*factor];
      });
      if(prev)edges(ring,(a,b,k)=>{
        const c=prev[(k+1)%ring.length];
        const tone=j===1?0x777565:[0x918d7d,0x999687,0xaaa594,0x838073][(k+i+j)%4];
        trim.tri(prev[k],a,b,pigment(tone));
        trim.tri(prev[k],b,c,pigment(tone));
      });
      prev=ring;
    }
    edges(prev,(a,b)=>trim.tri(a,[x,height+.074,z],b,pigment(0xb4ad9d)));
    if(i%4===0)bulb(x+.16,z,.06,.37,.46,0x495d30,trim,6);
  }
}
