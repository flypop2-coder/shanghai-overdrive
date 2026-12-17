import corridor from '../tools/surveys/century-corridor.json' with {type:'json'};
import {flat,linear,WHITE} from './city-geometry.js';
import {crossingWhite,crosswalkBars} from './road-paint.js';
import {atStreetGrade,drapeGroundTriangle,drapeGroundQuad,streetDatum} from './street-elevation.js';
import {ringMouth,pudongMouth,serviceMouth,ringArms,pudongArms} from './century-junctions.js';
import {paintLaneArrow} from './bund-road-markings.js';
import {ringPlan,pudongPlan} from './traffic-signal-phases.js';

const white=linear(crossingWhite);
const edgeStone=linear(0x727571),stone=linear(0x85847d);
// Seven landings join the zebra ends to the ground paths, even where the
// source road and pedestrian layers stop on opposite sides of the kerb.
function pads(j,walk){
  const surface={tri:(...args)=>drapeGroundTriangle(walk,...args)};
  for(const [ring,...holes] of corridor.landings[j===ringMouth?0:1])
    flat(surface,ring,streetDatum+.034,stone,holes);
  const joins=j===ringMouth?[
    [[838.95,-1297.38],[848.43,-1282.55]],
    [[814.58,-1291.84],[819.52,-1293.04]],
  ]:[
    [[1173.8,-1166.09],[1205.84,-1157.67]],
    [[1193.24,-1103.05],[1200.38,-1086.36]],
    [[1200.38,-1086.36],[1226.94,-1077.88]],
    [[1226.94,-1077.88],[1251.97,-1069.47]],
    [[1251.97,-1069.47],[1270.51,-1061.88]],
    [[1270.51,-1061.88],[1259.78,-1080.35]],
    [[1259.78,-1080.35],[1240.86,-1117.05]],
    [[1240.86,-1117.05],[1227.45,-1137.5]],
  ];
  // A continuous shallow foundation below the crossing paint closes
  // slivers between differently simplified street and sidewalk axes.
  for(const [a,b,w=4.76]of [...j.crossings,...joins]){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=-(b[1]-a[1])/l,v=(b[0]-a[0])/l;
    const p=(q,t)=>[q[0]+u*t*w/2,streetDatum-.012,q[1]+v*t*w/2];
    drapeGroundQuad(walk,p(a,1),p(a,-1),p(b,-1),p(b,1),edgeStone);
  }
}
function band(batch,a,b,depth,offset=0){
  const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);
  const ux=-dz*offset/d,uz=dx*offset/d;
  // Slice each bar along the same terrain triangles as the road below it.
  const target={quad:(...args)=>drapeGroundQuad(batch,...args)};
  crosswalkBars(target,a[0]+ux,a[1]+uz,b[0]+ux,b[1]+uz,depth,
    streetDatum+.046,white,undefined,[1.005]);
}

// Both the streaming road tiles and the original Bund race call this
// once per intersection. Keeping the two legs together prevents a cut at
// the tile boundary from losing a landing or doubling a set of lights.
export function centuryCrossing(j,asphalt,details,solid,signalPole){
  const surface={tri:(...args)=>drapeGroundTriangle(asphalt,...args)};
  flat(surface,j.boundary,streetDatum-.006,WHITE);
  pads(j,details.footways);
  if(j===ringMouth){
    flat(surface,serviceMouth,streetDatum-.007,WHITE);
    for(const arm of ringArms){
      // One transverse bar spans the two overlapping graph edges on
      // the northbound approach before the right-turner peels off.
      if(arm.way===167052883)continue;
      const optical=arm.way===666886089?{...arm,x:842.08,dx:-.063,dz:-.998,
        width:11.5,mast:-6.51,lanes:['straight','straight','straight','right']}:arm;
      paintArm(optical,details,solid,signalPole,ringPlan);
    }
  }else{
    // A shallow wedge at the change in heading by Rushan Road closes
    // the gap between two square-ended westbound lane meshes.
    flat(surface,[[1507.8,-1015.3],[1510.05,-1021.54],[1510.55,-1021.36]],streetDatum-.007,WHITE);
    for(const arm of pudongArms)paintArm(arm,details,solid,signalPole,pudongPlan);
  }
  for(const [i,[a,b,depth]] of j.crossings.entries()){
    if(j===pudongMouth||i===3||i===4){
      const n=j===ringMouth&&i===3?3:2,step=depth/n;
      for(let k=0;k<n;k++)band(details.paint,a,b,step-.55,(k-(n-1)/2)*step);
    }else band(details.paint,a,b,depth);
  }
}
function paintArm(arm,{paint,lenses},solid,signalPole,plan){
  const {x,z,dx,dz,width,lanes,phase}=arm;
  const at=(u,h,s)=>{
    const px=x-dz*u+dx*s,pz=z+dx*u+dz*s;
    return [px,atStreetGrade(px,pz)+h,pz];
  };
  const l=-width/2+.17,r=width/2-.17;
  paint.quad(at(l,.044,-.22),at(r,.044,-.22),at(r,.044,.22),at(l,.044,.22),white);
  signalPole(solid,lenses,at,arm.mast??width/2+.81,1,phase,plan,true);
  // Solid last approach. The serrated boundaries are on the inside of
  // the variable lane. Follow the slight change in bearing before the bar.
  const change=arm.way===1192417702;
  if(change){
    const point=(u,d)=>{
      const k=Math.min(0,d+17.076);
      const px=x-dz*u+dx*d+.0502*k,pz=z+dx*u+dz*d-.0091*k;
      return [px,atStreetGrade(px,pz)+.046,pz];
    };
    for(const f of [-1,1]){
      const u=1.651*f;
      for(let d=-28;d<0;d+=2){
        paint.quad(point(u-.075,d),point(u+.075,d),point(u+.075,d+2),point(u-.075,d+2),white);
        paint.quad(point(u,d+.18),point(u-.38*f,d+.88),point(u-.38*f,d+1.21),point(u,d+.51),white);
      }
    }
  }
  for(const [i,turn]of lanes.entries()){
    if(change&&i===1)continue;
    const u=l+(r-l)*(i+.5)/lanes.length;
    paintLaneArrow(paint,(v,d)=>at(u+v*.82,.044,d*.84-6.5),turn);
  }
}

export function centuryGroundTile(x,z,roads,details,solid,signalPole){
  if(z!==-2||x!==0&&x!==1)return;
  centuryCrossing(x===0?ringMouth:pudongMouth,roads,details,solid,signalPole);
}
