// Local coordinates in metres, +Z forward and Y=0 at the waterline. Dimensions
// follow the distributed GLBs, including the yacht's scene-root offset.
import { DoubleSide, MeshStandardMaterial } from 'three';
import { Batch, linear } from './city-geometry.js';

const rect = (left,right,aft,fore,y,heightAt) => ({
  x:(left+right)/2, z:(aft+fore)/2, halfWidth:(right-left)/2, halfLength:(fore-aft)/2, y, heightAt
});
const obstruction = (left,right,aft,fore,bottom,top) =>
  ({...rect(left,right,aft,fore,0),bottom,top});
const pad = (z,y,halfWidth,halfLength) => ({x:0,z,y,halfWidth,halfLength});
const stern = (x,z,y,edgeZ) => ({x,y,z,nx:0,nz:-1,edgeX:x,edgeZ});
const sideGate = (x,z,y,edgeX) => ({x,y,z,nx:1,nz:0,edgeX,edgeZ:z});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const cruisePad=pad(19.22,2.34,3.55,3.44);
const bulkPad=pad(16.9,2.28,4.02,4.32);
const bargePad=pad(38.1,1.61,4.03,4.10);

function stair(x,width,start,end,first,last,count) {
  const yAt=(_,z)=>first+(last-first)*clamp(Math.round((z-start)/(end-start)*(count-1)),0,count-1)/(count-1);
  const half=Math.abs(end-start)/(count-1)/2;
  return rect(x-width/2,x+width/2,Math.min(start,end)-half,Math.max(start,end)+half,first,yAt);
}
const cruiseAftStair=stair(4.74,1.13,-28.95,-24.94,1.69,4.39,15);
const cruiseBowStair=stair(4.32,1.02,14.56,18.55,4.45,2.02,15);
const bulkStair=stair(3.57,.93,-17.2,-15.48,1.44,2.14,6);
const launchDeck=(x,z)=>z<-19 ? 1.7+.10*(z+20.75)/1.75 : 1.8+.01*(z+19);
const yachtDeck=(x,z)=>2.148+.006*(z+10)-.0028*x*x;
const cargoDeck=(x,z)=>1.49+.00016*z*z-.0026*x*x;
const bulkDeck=(x,z)=>cargoDeck(x,z)-.11;
const boxDeck=(x,z)=>z>=-19.4 && z<15.35 ? 1.9+.0001*z*z : cargoDeck(x,z)+.19;
const foreDeck=(x,z)=>1.98+.056*(z-18);

export const vesselLayouts = {
  launch:{
    boarding:stern(0,-20.05,launchDeck(0,-20.05),-20.76), pad:null,
    areas:[rect(-3.6,3.6,-20.53,-17.78,1.77,launchDeck)],
    solids:[obstruction(-4.72,4.72,-17.3,12,1.78,4.2),obstruction(-4.47,4.47,-14.2,8.4,4.15,6.6),
      obstruction(-3.88,3.88,-13.1,4.5,6.55,8.4)]
  },
  yacht:{
    boarding:stern(0,-18.62,yachtDeck(0,-18.62),-19.95),pad:null,
    areas:[rect(-2.8,1.25,-18.85,-17.32,2.09,yachtDeck),
      rect(-2.03,-1.46,-18.4,-13.31,2.09,yachtDeck),rect(-3.76,2.25,-13.30,-11.27,2.1,yachtDeck),
      rect(-3.85,-3.29,-13.83,6.4,2.09,yachtDeck),rect(1.44,2.25,-16.44,-11.5,2.10,yachtDeck),
      rect(1.20,2.21,-17.24,-16.32,2.1,yachtDeck),rect(-1.81,1.99,-17.55,-16.65,2.1,yachtDeck),
      rect(-2.08,-1.39,-13.7,-12.66,2.10,yachtDeck)],
    solids:[obstruction(-3.11,3.11,-11.05,8.78,2.21,4.46),obstruction(-2.72,2.72,-7.06,6.42,4.8,7.1),
      obstruction(-2.21,2.21,-2.07,4.01,7.44,9.43)]
  },
  cruise:{
    boarding:stern(-1.35,-29.02,1.52,-29.98),pad:cruisePad,
    areas:[rect(-5.15,5.21,-29.75,-27.67,1.54),rect(-3.7,3.7,-28.2,-25.29,1.55),
      cruiseAftStair,rect(4.03,5.54,-24.96,-23.08,4.46),rect(4.22,6.19,-24.70,-22.78,4.46),rect(5.64,6.23,-23.53,7.78,4.46),
      rect(-5.20,6.22,7.39,11.9,4.45),rect(-4.52,5.14,11.43,13.61,4.45),
      rect(3.79,4.85,13.15,14.54,4.45),cruiseBowStair,
      rect(3.36,5.08,18.36,20.65,2.04,foreDeck),rect(-3.61,4.8,19.17,21.7,2.10,foreDeck),
      cruisePad,rect(-1.52,1.52,22.3,24.0,2.23,foreDeck)],
    solids:[obstruction(-5.73,5.73,-24.9,7.6,1.58,4.20),obstruction(-5.42,5.42,-22.45,2.52,4.46,7.09),
      obstruction(-5.03,5.03,-17.83,-5,7.35,9.99),obstruction(-2.10,2.10,-3.32,-.35,10.25,11.62)]
  },
  'cargo-bulk':{
    boarding:sideGate(4.48,-17.1,bulkDeck(4.48,-17.1),5.33),pad:bulkPad,
    areas:[rect(-4.5,4.98,-17.98,-15.11,1.38,bulkDeck),bulkStair,
      rect(3.09,4.05,-15.54,13.35,2.14),bulkPad,rect(3.11,4.08,12.28,14.18,2.23),
      rect(-3.67,3.68,21.93,25.64,1.47,bulkDeck),stair(0,1.37,21.22,22.65,2.28,1.45,6)],
    solids:[obstruction(-3.52,3.52,-25.4,-18.28,.98,3.54),obstruction(-3.3,3.3,-23.3,-19.14,3.54,5.81),
      obstruction(-4.13,4.13,-14.93,21.19,1.38,1.77)]
  },
  'cargo-container':{
    boarding:sideGate(4.55,-18.15,1.93,5.24),pad:null,
    areas:[rect(-4.80,4.80,-18.93,-17.33,1.93),rect(3.92,4.82,-18.47,22.0,1.9,boxDeck),
      rect(-4.78,-3.92,-18.47,22.0,1.9,boxDeck),rect(3.96,4.84,-26.8,-18.52,1.76,boxDeck),
      rect(-4.85,4.85,-28.5,-26.39,1.78,boxDeck)],
    solids:[obstruction(-3.5,3.5,-26.12,-19.07,1.74,4.31),obstruction(-3.27,3.27,-23.94,-19.87,4.32,8.62),
      obstruction(-3.86,3.86,-17.17,26.04,1.84,4.43),
      ...[[0,0],[0,1],[1,1],[1,2],[2,0],[2,1],[2,2],[3,0],[4,1],[5,2]].map(([bay,lane])=>{
        const x=(lane-1)*2.57,z=-14.15+6.19*bay;
        return obstruction(x-1.23,x+1.23,z-3.03,z+3.03,4.43,7.03);
      })]
  },
  'cargo-cement':{
    boarding:sideGate(4.64,-19.05,cargoDeck(4.64,-19.05),5.56),pad:null,
    areas:[rect(2.57,5.33,-20.81,-18.03,1.48,cargoDeck),rect(3.48,4.40,-19.39,25.91,1.45,cargoDeck),
      rect(-3.85,4.20,25.73,27.38,1.57,cargoDeck),rect(-4.42,-3.50,-17.6,26.08,1.45,cargoDeck),
      rect(3.91,5.11,-31.60,-19.46,1.53,cargoDeck),rect(-4.65,4.75,-32.23,-29.4,1.56,cargoDeck)],
    solids:[obstruction(-3.53,3.53,-28.95,-21.85,1.23,3.78),obstruction(-3.31,3.31,-26.76,-22.66,3.78,8.08),
      obstruction(-3.28,3.28,-18.25,25.27,1.60,5.55),obstruction(-2.15,2.15,-17.90,25.1,5.55,6.96)]
  },
  'cargo-pusher':{
    boarding:sideGate(4.59,-14.15,1.4,5.48),pad:bargePad,
    areas:[rect(-4.92,5.32,-15.56,-12.84,1.40),rect(4.45,5.37,-14.1,39.3,1.56),
      rect(-4.75,5.27,37.8,41.53,1.40),bargePad],
    solids:[obstruction(-3.04,3.04,-33.6,-24.8,.45,2.58),obstruction(-2.26,2.26,-29.9,-25.4,2.58,5.02),
      obstruction(-2.45,2.45,-9,33.6,-.65,.79)]
  }
};

function floorAt(areas,x,z,highest){
  let floor=-Infinity;
  for(const area of areas){
    if(Math.abs(x-area.x)>area.halfWidth || Math.abs(z-area.z)>area.halfLength) continue;
    const y=area.heightAt?.(x,z) ?? area.y;
    if(y<=highest && y>floor)floor=y;
  }
  return floor;
}

// Sweep the footprint over the union of deck pieces. Shrinking each individual
// rectangle would leave an invisible gap where a stair meets a landing.
export function deckAt(kind,x,z,referenceY=Infinity,margin=0){
  const areas=vesselLayouts[kind]?.areas;
  if(!areas) return null;
  const y=floorAt(areas,x,z,referenceY);
  if(!Number.isFinite(y)) return null;
  if(margin) {
    const limit=y+.33;
    for(const [dx,dz] of [[margin,0],[-margin,0],[0,margin],[0,-margin]])
      if(Math.abs(floorAt(areas,x+dx,z+dz,limit)-y)>.34)return null;
  }
  return y;
}

const steel=linear(0x5a6667),surface=linear(0x62716e), ivory=linear(0xceccc0), stripe=linear(0xd9bf7f);
const sharedFittings=new Map();
function makeFittings(kind,p){
  const batch=new Batch();
  function box(x,top,z,w,d,h,paint=steel){
    const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2,y=top-h;
    batch.quad([l,top,b],[l,top,f],[r,top,f],[r,top,b],paint);
    batch.quad([l,y,b],[r,y,b],[r,y,f],[l,y,f],paint);
    for(const [a,c] of [[[l,b],[r,b]],[[r,b],[r,f]],[[r,f],[l,f]],[[l,f],[l,b]]])
      batch.quad([a[0],top,a[1]],[c[0],top,c[1]],[c[0],y,c[1]],[a[0],y,a[1]],paint);
  }
  function steps(area,start,end,count,handrails) {
    const dz=(end-start)/(count-1);
    for(let i=0;i<count;i++) {
      const z=start+dz*i,y=area.heightAt(area.x,z);
      box(area.x,y,z,area.halfWidth*2,Math.abs(dz)+.015,.087);
      for(const side of [-1,1]){
        const x=area.x+(area.halfWidth-.036)*side;
        box(x,y-.065,z,.075,Math.abs(dz)+.03,.18);
        if(handrails && (i%3===0 || i===count-1))box(x,y+.93,z,.045,.045,.97,ivory);
      }
      if(handrails && i<count-1) {
        const z2=z+dz,y2=area.heightAt(area.x,z2);
        for(const side of [-1,1]){
          const x=area.x+(area.halfWidth-.036)*side;
          for(const h of [.48,.93])batch.quad([x,y+h-.025,z],[x,y+h+.025,z],[x,y2+h+.025,z2],[x,y2+h-.025,z2],ivory);
        }
      }
    }
  }
  // Removable anti-slip flight plate, with a flush touchdown ring and
  // short tie-down marks. No tall rail or beacon in the rotor-swept area.
  box(p.x,p.y,p.z,p.halfWidth*2,p.halfLength*2,.105,surface);
  const paintY=p.y+.004;
  for(let i=0;i<64;i++) {
    const a=i*Math.PI/32,b=(i+1)*Math.PI/32;
    const pt=(angle,r)=>[p.x+r*Math.cos(angle),paintY,p.z+r*Math.sin(angle)];
    batch.quad(pt(a,2.38),pt(b,2.38),pt(b,2.48),pt(a,2.48),stripe);
  }
  for(const x of [-.48,.48])box(x,paintY,p.z,.14,1.55,.001,ivory);
  box(0,paintY,p.z,.85,.13,.001,ivory);
  for(const x of [-1.30,1.30])for(const z of [-1.53,1.53])
    box(x,paintY,p.z+z,.19,.10,.001,steel);

  if(kind==='cruise'){
    for(const x of [-3.39,3.39]) for(const z of [15.99,18.2,20.3,22.35])
      box(x,p.y-.09,z,.12,.18,Math.max(.04,p.y-.09-foreDeck(x,z)));
    steps(cruiseBowStair,14.56,18.55,15,true);
  } else if(kind==='cargo-bulk'){
    for(const x of [-3.74,3.74])for(const z of [12.82,15.66,18.3,20.99])
      box(x,p.y-.10,z,.22,.32,.51);
    box(3.57,2.14,-1.1,.96,28.88,.08);
    for(let z=-14.9;z<13.3;z+=2.60)for(const x of [3.16,3.99]) box(x,2.07,z,.10,.20,.39);
    steps(bulkStair,-17.2,-15.48,6,false);
    steps(vesselLayouts[kind].areas.at(-1),21.22,22.65,6,false);
  } else {
    // The source hopper has only a 25 cm coaming. Rest the inboard edge of
    // this service walk on cantilever brackets, leaving the gravel well open.
    box(4.91,1.56,12.60,.92,53.4,.09);
    for(let z=-12.5;z<38;z+=2.72) {
      box(4.99,1.46,z,.94,.10,.115);
      box(5.27,1.37,z,.16,.16,.33);
      if(z<36.8)box(4.48,2.38,z,.045,.045,.91);
    }
    for(const h of [1.99,2.38])box(4.48,h,12.2,.046,49.4,.046);
    for(const z of [34.25,36.72,39,41.79]) {
      box(0,p.y-.10,z,10.46,.13,.17);
      for(const x of [-5.25,5.25])box(x,1.46,z,.14,.19,.16);
    }
  }
  const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,metalness:.26,roughness:.77});
  const mesh=batch.mesh(material);
  mesh.name='移动甲板 · 起降作业区';
  return mesh;
}

export function installDeckFittings(boatGroup,kind){
  const p=vesselLayouts[kind]?.pad;
  if(!p)return ()=>{};
  let shared=sharedFittings.get(kind);
  if(!shared){shared={mesh:makeFittings(kind,p),users:0};sharedFittings.set(kind,shared);}
  shared.users++;
  const instance=shared.mesh.clone();boatGroup.add(instance);
  let active=true;
  return ()=>{
    if(!active)return;
    active=false;instance.removeFromParent();
    if(--shared.users===0){
      shared.mesh.geometry.dispose();shared.mesh.material.dispose();sharedFittings.delete(kind);
    }
  };
}
