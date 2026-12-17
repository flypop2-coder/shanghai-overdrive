import {hotelPassage} from './magnolia-link.js';
import {hotelEntrance} from './w-entrance.js';
import {stationStairs} from './magnolia-station.js';
import {squareGallery,stationWing} from './magnolia-terrace.js';
import {retailArcade} from './magnolia-arcade.js';
import {lowerPassage} from './magnolia-passage.js';
import {screenAtrium} from './magnolia-atrium.js';
import {hotelVault} from './magnolia-vault.js';
import {northFront} from './magnolia-north.js';
import {eastFront} from './magnolia-east.js';
import {playground} from './playground.js';
import {hoopText} from './playground-frames.js';
import {artPanels} from './magnolia-art.js';
import {magnoliaShop} from './magnolia-shop.js';
import {sunkenCourt} from './magnolia-court.js';
import {magnoliaDisplay} from './magnolia-display.js';
import {magnoliaFronts} from './magnolia-fronts.js';
import {commercialGallery} from './magnolia-gallery.js';
import {officeEntrance} from './magnolia-entrance.js';
import {magnoliaShade} from './magnolia-shade.js';
import {cruiseConcourse} from './magnolia-concourse.js';
import {stationPortals,stationCaptions} from './magnolia-portals.js';
import {liftCar} from './magnolia-cabin.js';
import {stageInterior,reception} from './magnolia-interior.js';
import {stageStairs} from './magnolia-stairs.js';
import {circle,edges,detailKit,mix,pt} from './pujiang-detail.js';
import {stageFinish} from './magnolia-finish.js';
import {magnolia,polar,radial,stageLevel as y,discLevel,stageRadius,lookout,lookoutWidth as w,projection,
  blueHead,greenGate,lobbyLevel} from './magnolia-site.js';

const streetSigns=['STARBUCKS COFFEE','LG1    白玉兰广场','↑   商场    观景台    地铁 12 号线',
  'LG2    下沉广场','SINAR MAS PLAZA','上海白玉兰广场','东大名路 501 号','旅顺路 66 号','B A K E R  &  S P I C E','DRUNK BAKER','东长治路 588 号','西区   WEST',
  '↑   下沉广场    LG2','↑   商业外街    地铁 12 号线','熊 猫 老 灶 火 锅','B I G G E R    P A N D A',
  'LG2    环屏中庭    ↑','W 酒店    ↑','LG1   ↑   商业外街    地铁 12 号线','LG1','LG2','W','停车场    P     ↓','↑    商业外街   下沉广场'];
const stageTitles=['The Stage','白玉兰观景台','观景台    ↑','↓    返回商场','返回商场    ←','The Stage','↑    换乘至观景台','↓    换乘至商场','返回露台    ↑','出口    EXIT'];
export const magnoliaCaptions=[...artPanels,...streetSigns];
const near=(a,b,span)=>Math.abs(a-b)<span;

// Two rows of five translucent light boxes on the cantilever, bounded by
// taller panes than those on the circular perimeter.
function glassLookout({k,glass,terrazzo,lamp}){
  const front=projection+2.38,at=lookout;
  for(let i=0;i<2;i++)for(let j=0;j<5;j++){
    const a=projection+i*1.19,d=-w+2*w*j/5;
    k.floor(at.rect(a,d,a+1.19,d+w*.4),y,0x9dcada,terrazzo);
    k.floor(at.rect(a+.024,d+.023,a+1.166,d+w*.4-.023),y+.009,0xd6fffb,lamp);
  }
  for(let j=0;j<=5;j++){
    const d=w*(-1+.4*j);
    k.beam(at(projection,d),at(front,d),y-.28,.043,.29,0x274d5d);
    if(j<5)glass(at(front,d),at(front,d+.4*w),y,2.78,j%2===0);
  }
  for(const s of [projection,projection+1.19,front])
    k.beam(at(s,-w),at(s,w),y-.23,.056,.242,0x2f4e62);
  for(const d of [-w,w])glass(at(projection,d),at(front,d),y,2.78);
  k.floor(at.rect(projection,-w,front,w),y-.24,0x7b9baf,k.solid);
}

function stageDeck(ctx){
  const {k,terrazzo,paint,disc,glass,lamp}=ctx;
  const angles=[119.25];
  for(const end of [blueHead-4.2,blueHead+4.2,360+greenGate-4.2,360+greenGate+4.2,456.75]){
    const a=angles.at(-1),n=Math.ceil((end-a)/2.8125);
    for(let j=1;j<=n;j++)angles.push(a+(end-a)*j/n);
  }
  const rim=angles.map(t=>polar(t));
  // The straight edge cut out of the ring joins the projection exactly.
  k.floor(rim,y,0xf3f4f4,terrazzo);
  k.floor(rim,y-.37,0x344052,k.solid);
  edges(rim,(a,b,i)=>{
    const angle=(angles[i]+angles[i+1])*.5%360;
    k.face(k.solid,a,b,y-.41,.4,0x232e39);
    if(i===rim.length-1)return;
    k.face(lamp,a,b,y-.064,.041,0xdbf3ff);
    if(!near(angle,blueHead,4.3)&&!near(angle,greenGate,4.3))glass(a,b,y,2.09,i%2===0);
    if(i%4===0){
      const p=mix(a,b,.5);
      k.tube(p,p,y+.004,y+.016,.047,0xe2e8ee,lamp);
    }
  });
  glassLookout(ctx);
  const widths=[11.77,11.35,10.93,10.51];
  const blues=[0x143996,0x163ca2,0x123993,0x18377e];
  for(const [i,r]of widths.entries()){
    const low=y+(discLevel-y)*i/4,top=y+(discLevel-y)*(i+1)/4;
    const ring=circle(magnolia,r,128);
    edges(ring,(a,b)=>{
      k.face(paint,a,b,low,top-low,0x0b2265);
      k.face(lamp,a,b,top-.013,.011,0x7c9eda);
    });
    if(i<3)k.floor(ring,top,blues[i],terrazzo,[circle(magnolia,widths[i+1],128)]);
    else{
      const at=radial(29);
      const uv=p=>{
        const [s,d]=at.local(...p);return [.5+s/(2*r),.5-d/(2*r)];
      };
      edges(ring,(a,b)=>disc.tri(pt(magnolia,top),pt(b,top),pt(a,top),undefined,[.5,.5],uv(b),uv(a)));
    }
  }
  // The small anemometer and equipment plinth sit behind the glass.
  const post=radial(68);
  k.block(post.rect(stageRadius-.59,-.59,stageRadius-.17,.59),y,1.31,0x0f3484,paint);
  k.sign(post(15.18,-.48),post(15.18,.48),y+.67,.206,0);
  k.sign(post(15.18,-.42),post(15.18,.42),y+.47,.132,1);
  const centre=post(15.43,0);
  k.tube(centre,centre,y+1.3,y+2.49,.036,0xb0bac1);
  k.beam(post(15.43,-.31),post(15.43,.31),y+2.36,.042,.047,0x9ea7ac);
  for(let i=0;i<3;i++)k.box(post(15.43,(i-1)*.26),y+2.4,.055,.06,.14,0xeffafa);
  ctx.wall(post(15.32,-.59),post(15.32,.59),y,1.31);
}

// Draw layers never change the set of walkable treads, roofs and walls.
// The game also probes those meshes on foot or in flight. Keep the
// geometry mounted even when it is outside the useful viewing range.
function drawRange(group,limit,underground=false){
  const meshes=[];
  for(const mesh of group.children){
    if(!mesh.isMesh||!mesh.layers.isEnabled(0))continue;
    const small=mesh.isInstancedMesh||mesh.material.transparent||mesh.material.alphaTest>0;
    const distance=small?Math.min(limit,469):limit;
    const physical=mesh.userData.walkSurface||mesh.userData.flightStructure;
    const bounds=mesh.isInstancedMesh?mesh:mesh.geometry;
    if(!bounds.boundingBox)bounds.computeBoundingBox();
    const {min,max}=bounds.boundingBox;
    if(underground)mesh.userData.excludeFromRiverReflection=true;
    meshes.push({mesh,distance,min,max,physical});
  }
  return ({x,y=0,z})=>{
    for(const {mesh,distance,min,max,physical} of meshes){
      const d=Math.hypot(Math.max(min.x-x,0,x-max.x),Math.max(min.y-y,0,y-max.y),Math.max(min.z-z,0,z-max.z));
      const show=d<distance;
      if(!physical){mesh.visible=show;continue;}
      if(!show){
        mesh.layers.disableAll();
        mesh.userData.excludeFromRiverReflection=true;
      }else{
        mesh.layers.enable(0);
        mesh.userData.excludeFromRiverReflection=underground;
      }
    }
  };
}
function retailContext(ctx){
  ctx.retail=magnoliaDisplay(ctx.k);
  ctx.artStart=0;
  ctx.streetStart=artPanels.length;
  return ctx;
}

export function magnoliaModel(k,night){
  // One copy each of the station and shop lettering atlases. Draw each
  // sign batch only after the last part sharing it has been assembled.
  const parts=[],ranges=[];
  function build(name,kit,distance,setup,underground=false){
    const ctx=stageFinish(kit);
    const install=setup(ctx);
    const model=kit.finish(night,false);
    model.group.name=name;
    install?.(model);
    ctx.install(model,night);
    ctx.retail?.install(model);
    ranges.push(drawRange(model.group,distance,underground));
    parts.push(model);
  }
  const local=()=>detailKit(magnoliaCaptions,k.walls,k.signs);
  build('旅顺路 · W 酒店落客区',local(),622,ctx=>hotelEntrance(retailContext(ctx)));
  build('白玉兰 · 酒店连通口',local(),489,ctx=>{
    hotelPassage(retailContext(ctx));
    return hotelVault(ctx);
  });
  const titles=[...stageTitles,...stationCaptions];
  const metro=detailKit(titles,k.walls);
  build('白玉兰 · 观景台',detailKit(stageTitles,k.walls),2540,ctx=>{
    stageStairs(ctx);stageDeck(ctx);stageInterior(ctx);
  });
  build('国际客运中心站 · 站厅和地下通廊',detailKit(titles,k.walls,metro.signs),187,ctx=>{
    magnoliaShop(ctx);reception(ctx);
    return cruiseConcourse(ctx);
  },true);
  build('国际客运中心站 · 地面出入口',metro,602,stationPortals);
  build('白玉兰 · 五楼活力舞台',detailKit(hoopText,k.walls),1150,ctx=>{
    ctx.sportStart=0;ctx.artStart=9;
    return playground(ctx);
  });
  build('白玉兰 · 地下商街',local(),193,ctx=>{
    lowerPassage(retailContext(ctx));return screenAtrium(ctx);
  },true);
  build('白玉兰 · 商业外街与拱形天棚',local(),593,ctx=>{
    retailContext(ctx);
    squareGallery(ctx);stationWing(ctx,stationStairs[2]);
    return retailArcade(ctx);
  });
  build('白玉兰 · 东区',local(),735,ctx=>{
    retailContext(ctx);eastFront(ctx);northFront(ctx);
  });
  const ctx=retailContext(stageFinish(k));
  sunkenCourt(ctx);
  magnoliaFronts(ctx,ctx.streetStart);commercialGallery(ctx);officeEntrance(ctx);magnoliaShade(ctx);
  const model=k.finish(night,false);
  ctx.install(model,night);ctx.retail.install(model);
  ranges.push(drawRange(model.group,733));
  liftCar(model);
  const {setNight,release}=model;
  for(const part of parts)model.group.add(part.group);
  model.update=p=>{for(const range of ranges)range(p);};
  model.setNight=value=>{setNight(value);for(const p of parts)p.setNight(value);};
  model.release=()=>{for(const p of parts)p.release();release();};
  model.setNight(night);
  return model;
}
