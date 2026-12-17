import { DoubleSide, Group, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { Batch, linear } from './city-geometry.js';

const deckHeight = .55;
const dockOffset = 1.48; // Half-beam, cylindrical fender and a small working gap.
const clamp = v => Math.max(0, Math.min(1, v));
function smooth(v) { const t = clamp(v); return t*t*(3-2*t); }
const mix = (a,b,t) => a+(b-a)*t;
const turn = (a,b,t) => a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;

function box(batch, x,y,z, w,h,d, color) {
  const a = [x-w/2,x+w/2], b = [y-h/2,y+h/2], c = [z-d/2,z+d/2];
  const p = (i,j,k) => [a[i],b[j],c[k]];
  batch.quad(p(0,0,0),p(0,1,0),p(1,1,0),p(1,0,0),color);
  batch.quad(p(1,0,1),p(1,1,1),p(0,1,1),p(0,0,1),color);
  batch.quad(p(0,0,1),p(0,1,1),p(0,1,0),p(0,0,0),color);
  batch.quad(p(1,0,0),p(1,1,0),p(1,1,1),p(1,0,1),color);
  batch.quad(p(0,1,0),p(0,1,1),p(1,1,1),p(1,1,0),color);
  batch.quad(p(1,0,0),p(1,0,1),p(0,0,1),p(0,0,0),color);
}

function buildTender() {
  // Metres above the waterline. Two boarding gates open onto the centre aisle,
  // between the aft passenger bench and the forward helm.
  const solid = new Batch(), panes = new Batch();
  const white=linear(0xe4e6df), navy=linear(0x243e4d), hull=linear(0x9caeb1);
  const nonslip=linear(0xaeb6b1), black=linear(0x293338), orange=linear(0xd66d38);
  const metal=linear(0x9faeaf), seat=linear(0x48616a), glass=linear(0x86a6aa);
  const sections=[[-2.86,.83],[-2.55,1.02],[-1.8,1.08],[.9,1.08],[1.7,.98],[2.28,.73],[2.70,.43],[2.96,.055]];
  const levels=[[-.28,.51],[-.02,.85],[.29,1],[.365,1.015],[.395,1.015],[.48,1],[.64,.985]];
  function point(section,level,side) {
    const [z,w]=section,[y,f]=levels[level];
    const sheer=Math.max(0,z-1.38)*.20 * Math.max(0,(y+.28)/.92);
    return [side*w*f,y+sheer,z];
  }
  for (let i=1;i<sections.length;i++) {
    const a=sections[i-1],b=sections[i];
    for (const sign of [-1,1]) {
      for(let k=1;k<levels.length;k++)
        solid.quad(point(a,k-1,sign),point(b,k-1,sign),point(b,k,sign),point(a,k,sign),
          [hull,navy,black,orange,black,white][k-1]);
      const rimA=point(a,6,sign),rimB=point(b,6,sign);
      solid.quad(rimA,rimB,[rimB[0]*.91,rimB[1],rimB[2]],[rimA[0]*.91,rimA[1],rimA[2]],metal);
    }
    solid.quad([a[1]*.96,deckHeight,a[0]],[-a[1]*.96,deckHeight,a[0]],
      [-b[1]*.96,deckHeight,b[0]],[b[1]*.96,deckHeight,b[0]],nonslip);
  }
  for (const station of [sections[0],sections.at(-1)]) {
    for(let k=1;k<levels.length;k++)
      solid.quad(point(station,k-1,-1),point(station,k-1,1),point(station,k,1),point(station,k,-1),k>4?white:navy);
  }

  // Aft bench, handholds, outboard cowling and helm console.
  box(solid,0,.77,-1.88,1.58,.43,.49,white);
  box(solid,0,1.005,-1.87,1.64,.10,.54,seat);
  box(solid,0,1.16,-2.12,1.63,.34,.10,seat);
  box(solid,0,.64,-2.98,.40,.54,.41,black);
  box(solid,0,.88,-3.02,.46,.15,.44,navy);
  box(solid,0,.03,-3.02,.13,.74,.18,black);
  box(solid,0,.80,1.13,1.10,.50,.64,white);
  box(solid,0,1.08,1.14,1.14,.09,.66,navy);
  box(solid,.30,1.15,.86,.34,.14,.12,black);
  box(solid,.30,1.18,.78,.25,.05,.025,glass);
  box(solid,.34,.74,.48,.19,.35,.17,metal);
  box(solid,.34,.94,.48,.47,.12,.36,seat);
  box(solid,.34,1.07,.32,.47,.19,.08,seat);
  panes.quad([-.60,1.12,1.40],[.60,1.12,1.40],[.54,1.74,1.23],[-.54,1.74,1.23],glass);
  for(const side of [-1,1]){
    panes.quad([.6*side,1.12,1.40],[.6*side,1.12,.83],[.54*side,1.51,.83],[.54*side,1.74,1.23],glass);
    box(solid,.64*side,1.29,.69,.045,1.31,.045,metal);
    box(solid,.64*side,1.37,1.53,.045,1.15,.045,metal);
    for(const [lo,hi] of [[-2.4,-.82],[.81,1.62]]) {
      const x=.92*side;
      for(const z of [lo,hi]) box(solid,x,.88,z,.036,.50,.036,metal);
      box(solid,x,1.11,(lo+hi)/2,.052,.052,hi-lo+.05,metal);
    }
  }
  box(solid,0,1.98,1.1,1.52,.08,1.34,white);
  box(solid,0,2.055,1.40,.22,.11,.24,navy);
  box(solid,0,2.135,1.40,.13,.10,.14,orange);
  const rib=new Group();
  rib.add(solid.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.12,side:DoubleSide})));
  rib.add(panes.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.19,metalness:.15,transparent:true,
    opacity:.57,depthWrite:false,side:DoubleSide})));
  return rib;
}

function boardingGangway() {
  const batch=new Batch(), deck=linear(0x797f7e), markings=linear(0xe3b65f), alloy=linear(0x9da8a6);
  box(batch,0,-.035,.5,.56,.07,1,deck);
  for (const x of [-.255,.255]) {
    box(batch,x,.004,.5,.035,.012,.99,markings);
    for(const z of [.08,.51,.94]) box(batch,x,.36,z,.023,.72,.009,alloy);
    box(batch,x,.73,.5,.028,.032,.96,alloy);
  }
  return batch.mesh(new MeshStandardMaterial({vertexColors:true,metalness:.22,roughness:.50,side:DoubleSide}));
}

function wake() {
  const batch=new Batch(), white=linear(0xe7e9dc);
  for(const side of [-1,1]){
    const ribbon=[];
    for(let i=0;i<=16;i++){
      const t=i/16, z=-2.66-6*t;
      const x=.66+2*t+.09*Math.sin(t*16);
      const width=.10*(1-t)+.22*Math.sin(t*Math.PI);
      ribbon.push([[side*(x-width),0,z],[side*(x+width),0,z]]);
      if(i) batch.quad(ribbon[i-1][0],ribbon[i-1][1],ribbon[i][1],ribbon[i][0],white);
    }
  }
  return batch.mesh(new MeshBasicMaterial({vertexColors:true,side:DoubleSide,transparent:true,depthWrite:false,
    opacity:0,polygonOffset:true,polygonOffsetFactor:-1}));
}

function berth(end,other) {
  const dx=other.x-end.x,dz=other.z-end.z;
  let nx=end.nx ?? dx,nz=end.nz ?? dz;
  const length=Math.hypot(nx,nz);
  if(length>1e-8){nx/=length;nz/=length;} else {nx=0;nz=1;}
  return {x:(end.edgeX??end.x)+nx*dockOffset,z:(end.edgeZ??end.z)+nz*dockOffset,nx,nz};
}

export function createVesselTender(parent) {
  const root=new Group(), boat=buildTender(), plank=boardingGangway(), foam=wake();
  root.name='浦江载客接驳艇';
  boat.name='敞式接驳艇'; plank.name='伸缩登艇跳板';
  root.add(boat,plank,foam);
  root.visible=false;
  parent.add(root);
  return {
    move(from,to,progress,waterY) {
      root.visible=true;
      const t=clamp(progress), depart=.13,arrive=.87;
      const a=berth(from,to), b=berth(to,from);
      const distance=Math.hypot(b.x-a.x,b.z-a.z);
      // Both end tangents point into open water. This keeps the final approach
      // outside a ship's freeboard even while its bearing changes on a bend.
      const lead=Math.min(32,Math.max(2,distance*.33));
      const tBoat=smooth((t-depart)/(arrive-depart)), s=1-tBoat;
      const cx=a.x+a.nx*lead,cz=a.z+a.nz*lead,dx=b.x+b.nx*lead,dz=b.z+b.nz*lead;
      const x=s*s*s*a.x+3*s*s*tBoat*cx+3*s*tBoat*tBoat*dx+tBoat*tBoat*tBoat*b.x;
      const z=s*s*s*a.z+3*s*s*tBoat*cz+3*s*tBoat*tBoat*dz+tBoat*tBoat*tBoat*b.z;
      const tx=s*s*(cx-a.x)+2*s*tBoat*(dx-cx)+tBoat*tBoat*(b.x-dx);
      const tz=s*s*(cz-a.z)+2*s*tBoat*(dz-cz)+tBoat*tBoat*(b.z-dz);
      let yaw=Math.atan2(tx,tz);
      // Come alongside parallel in the last few boat lengths. The bow and the
      // outboard stay in the water throughout the rotation.
      const berthHeading=(nx,nz) => {
        let angle=Math.atan2(nz,-nx);
        if(Math.sin(angle)*(b.x-a.x)+Math.cos(angle)*(b.z-a.z)<0) angle+=Math.PI;
        return angle;
      };
      yaw=turn(berthHeading(a.nx,a.nz),yaw,smooth((Math.hypot(x-a.x,z-a.z)-1.8)/6));
      yaw=turn(berthHeading(b.nx,b.nz),yaw,smooth((Math.hypot(x-b.x,z-b.z)-1.8)/6));
      const wash=Math.sin(Math.PI*tBoat);
      const heave=.023*wash*Math.sin(tBoat*distance*1.15);
      boat.position.set(x,waterY+heave,z);boat.rotation.y=yaw;
      foam.position.set(x,waterY+.038,z);foam.rotation.y=yaw;foam.material.opacity=.35*wash;
      foam.visible=wash>.04;
      const feet={x,y:waterY+heave+deckHeight,z,heading:Math.atan2(Math.sin(yaw),-Math.cos(yaw))};
      const end=t<depart?from:t>arrive?to:null;
      plank.visible=!!end;
      if(!end) return feet;
      const berthProgress=t<depart?clamp(t/depart):clamp((1-t)/(1-arrive));
      const walk=smooth(berthProgress);
      // Reach the inboard edge of the platform before stowing the gangway.
      // The checked endpoint is the passenger's actual standing height.
      const wx=end.x-x,wz=end.z-z,span=Math.hypot(wx,wz);
      const f=span>1e-5?Math.min(1,.86/span):0;
      const sx=x+wx*f,sz=z+wz*f,sy=waterY+deckHeight;
      const targetY=end.y??sy;
      const run=Math.hypot(end.x-sx,end.z-sz);
      const length=Math.hypot(run,targetY-sy);
      plank.position.set(sx,sy,sz);
      plank.rotation.order='YXZ';
      plank.rotation.set(-Math.atan2(targetY-sy,run),Math.atan2(end.x-sx,end.z-sz),0,'YXZ');
      plank.scale.z=length;
      const ontoBoat=run/(run+span*f||1);
      const alongRamp=clamp(walk/Math.max(ontoBoat,1e-6));
      feet.x=mix(end.x,x,walk);feet.z=mix(end.z,z,walk);
      feet.y=mix(targetY,sy,alongRamp);
      const walkingYaw=t<depart?Math.atan2(-wx,wz):Math.atan2(wx,-wz);
      feet.heading=turn(walkingYaw,feet.heading,smooth((berthProgress-.76)/.24));
      return feet;
    },
    hide(){root.visible=false;},
    dispose(){
      root.removeFromParent();
      root.traverse(node=>{if(node.isMesh){node.geometry.dispose();node.material.dispose();}});
    },
  };
}
