import { gardenGate } from './yuyuan-gate.js';
import { paneLighting } from './pane-lighting.js';
import { Group, MeshLambertMaterial, DoubleSide, BoxGeometry, InstancedMesh, Object3D, Color } from 'three';
import { flat, meshInto } from './city-geometry.js';
import { pondOrigin, pondAngle, pondUV, pondXZ, gardenWall, gardenBridges, gardenHalls, gardenBuildings, teaHouseId } from './yuyuan-site.js';
import { plaqueAtlas, timberGlass, roofTiles, stonePaving } from './yuyuan-art.js';
import { builders, rect, edges, lerp, gap, pigment, wood, dark, grey } from './yuyuan-architecture.js';
import { addWalkBridge, addShore } from './yuyuan-bridge.js';
import { teahouse } from './huxinting.js';

const towers=new Set([428179902,428179912,428179913,428179918,428179920,228035331]);
const openPavilions=new Set([428179948,428186467,428186468,428186470]);
const plaque=new Map([[428179901,3],[428179914,6]]);

// Leave the individual footprints in place, including stepped walls and
// courtyard notches. The roof envelopes follow the long axis of each hall.
function building(kit,[height,points,,,holes,id]){
  if(id===teaHouseId || !gardenBuildings.has(id))return;
  const ring=points.map(p=>pondUV(...p));
  const ground= gardenWall(id,points).map(p=>pondUV(...p));
  if(id===428179905 || id===228035331){
    flat(kit.floor,ring,.235,pigment(0xd9cbb9));
    flat(kit.trim,ring,3.24,pigment(dark));
  }
  const {trim,box,beam,hip,elevation,curtain,sign}=kit;
  const hall=gardenHalls.has(id),open=openPavilions.has(id);
  const storeys=hall?(towers.has(id)?2:1):Math.max(1,Math.round((height-1)/3.95));
  const eave=hall?(open?2.87:storeys*3.23+.44):Math.max(2.94,height-1.92);
  const base=hall?.32:.24;
  const rise=(eave-base)/storeys;
  const sides=[];
  edges(ground,(a,b,i)=>{
    const length=gap(a,b);
    if(length<.03)return;
    sides.push([a,b,length]);
    curtain(a,b,-.5,base+.5,grey);
    beam(a,b,base-.13,base-.13,.26,.13,0xcdc5b7);
    for(let k=0;k<storeys;k++){
      const arcade=id===553893872 && k>0;
      const l=arcade?ring[i]:a,r=arcade?ring[(i+1)%ring.length]:b;
      const y=base+k*rise;
      if(!open){
        const white=id===428179925 || id===428179926 || id===428179906 || (hall&&length<4);
        elevation(l,r,y,rise,{solid:white,lights:!hall && !white && k===0 && length>5});
        if(white && length>6){
          const n=Math.floor(length/3.8);
          for(let j=0;j<n;j++){
            const l=lerp(a,b,(j+.29)/n),r=lerp(a,b,(j+.71)/n);
            beam(l,r,y+rise*.35,y+rise*.35,.1,rise*.43,0x344743);
            for(let i=0;i<6;i++)box(...lerp(l,r,i/5),y+rise*.35,.13,.13,rise*.44,wood);
          }
        }
      }else box(...a,y,.21,.21,rise,wood);
      if(k>0){
        beam(l,r,y-.28,y-.28,.74,.24,dark);
        beam(l,r,y-.11,y-.11,.96,.12,0x525253);
      }
    }
  });
  flat(trim,ground,base,pigment(0xbeb5a5));
  flat(trim,ring,eave,pigment(dark),holes.map(h=>h.map(p=>pondUV(...p))));
  // The long western block turns around the pool. Split its roofs at the
  // elbow, keeping the air above the north-shore path clear.
  if(id===553893872){
    flat(trim,ring,base+rise-.15,pigment(wood));
    for(let i=0;i<6;i++){
      const x=-55.65+3.31*i;
      box(x,17.85,.12,.33,.33,rise,wood,kit.furniture);
      box(x,17.85,.12,.48,.48,.37,grey);
      kit.lamp(x,18.55,base+rise-.15,.25);
    }
  }
  if(id===428202606){
    // 南翔馒头店 faces the western bridgehead on the south elevation.
    sign([-29.68,18.39],[-36.24,18.42],3.14,1.13,4);
    for(const x of [-30.1,-32.1,-34.1,-36.1]){
      box(x,17.89,.41,1.78,.61,.54,0x532b1d);
      box(x,17.89,.95,1.91,.71,.08,0xb9a288);
      for(let k=0;k<3;k++)box(x,17.94,1.05+k*.135,.53,.41,.123,0xc19458);
    }
    hip(-44.3,1,26,35,eave,3.15,1);
    hip(-39,-2.35,27.2,20.3,eave+.6,3.35,1);
    hip(-29,-22.5,31.1,14.8,eave,2.64,.93);
    hip(-31.2,9.1,11.7,17.1,eave-.1,2.36,.76);
    return;
  }
  if(id===553893873){
    sign([6.92,40.86],[1.95,40.92],3.62,1.2,5);
    hip(7.4,32.45,35.44,16.68,eave,3,.85);
    hip(1.6,23.84,9.15,5.78,eave-2.4,1.78,.71);
    for(const x of [-1.82,1.42,5])box(x,21.86,-.57,.22,.23,eave-1.86,wood);
    return;
  }
  let best;
  for(const [a,b,len] of sides){
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
    const us=ring.map(([x,z])=>x*dx+z*dz),vs=ring.map(([x,z])=>-x*dz+z*dx);
    const w=Math.max(...us)-Math.min(...us),d=Math.max(...vs)-Math.min(...vs);
    if(!best || w*d<best.area)best={area:w*d,w,d,dx,dz,u:Math.min(...us)+w/2,v:Math.min(...vs)+d/2};
  }
  if(!best)return;
  const {w,d,dx,dz,u,v}=best;
  const frame=([x,z])=>[(u+x)*dx-(v+z)*dz,(u+x)*dz+(v+z)*dx];
  const end=Math.min(w,d);
  const outline=rect(0,0,w+1.32,d+1.32).map(frame),ridge=rect(0,0,w-end,d-end).map(frame);
  const big=id===428179901 || id===428179914;
  const crown=big?3.28:Math.min(3,end*.21+.73);
  kit.canopy(outline,ridge,eave,crown,open?.64:big?1.1:.66,big);
  if(open)kit.finial(...frame([0,0]),eave+crown,.15);
  if(plaque.has(id)){
    const [a,b]=sides.filter(([a,b,len])=>len>4).sort(([a,b],[c,d])=>c[1]+d[1]-a[1]-b[1])[0];
    const left=a[0]>b[0]?a:b,right=a[0]>b[0]?b:a;
    sign(lerp(left,right,.33),lerp(left,right,.67),eave-.87,.7,plaque.get(id));
  }
}

// Canopies use the shared scanned trees. Locations are approximate crown
// centres, not a survey of individual trunks.
export const gardenTrees=[
  [-16,-17,8,6],[-10,-17.1,9,7],[-5.6,-15.5,8,6.3],[.3,-15.6,10,8],[6,-17.1,9,7],
  [12,-22.4,7,5.8],[18.5,-23.4,9,6.1],[-11.1,27.5,7,5.2],[-27.5,26.7,5,4],
  [-11,-38,8,6],[10,-40,9,7],[17,-45,10,7],[12,-51,7,5],[12,-63,10,6],
  [-12,-51,6,4],[22,-70,8,5],[39,-73,10,6],[53,-61,8,5],[43,-25,8,5],
  [49,-27,7,6],[55,-38,7,5],[24,-52,8,6],[31,-53,9,6],[40,-51,7,4],
].map(([u,v,h,w])=>[...pondXZ(u,v),h,w]);

export async function createGarden(data,night,pause){
  const group=new Group();
  group.position.set(pondOrigin[0],0,pondOrigin[1]);
  group.rotation.y=pondAngle;
  group.name='豫园商城 · 九曲桥与湖心亭';
  group.userData.riverSilhouette=true;
  const art=plaqueAtlas(),kit=builders(art);
  const pond=data.w.find(([p])=>p.some(([x,z])=>Math.hypot(x+842.5,z+307.6)<.6))[0];
  addShore(kit,pond);
  for(const row of data.r)if(gardenBridges.has(row[5]) && row[5]!==341360159)addWalkBridge(kit,art,row);
  if(pause)await pause();
  teahouse(kit,data.b.find(b=>b[5]===teaHouseId)[1].map(p=>pondUV(...p)));
  let start=performance.now();
  for(const row of data.b){
    if(!gardenBuildings.has(row[5]))continue;
    if(pause && performance.now()-start>5){
      await pause();
      start=performance.now();
    }
    building(kit,row);
  }
  gardenGate(kit);
  if(pause)await pause();
  const materials=[];
  function put(batch,name,map,kind){
    const mat=new MeshLambertMaterial({vertexColors:true,map:map??null,side:DoubleSide});
    materials.push(mat);
    const mesh=meshInto(group,batch,mat);
    mesh.name=name;
    if(kind)mesh.userData.walkSurface=kind;
    mesh.receiveShadow=true;
    if(batch===kit.walls){
      mesh.layers.disableAll();
      mesh.userData.excludeFromRiverReflection=true;
    }else mesh.castShadow=batch!==kit.floor;
    return mesh;
  }
  const wood=put(kit.trim,'檐下木作与桥栏');
  // One unit cube serves the balusters, window mullions, brackets, table
  // legs and beams. Avoid duplicating thousands of vertex buffers on mobile.
  const frameMaterial=new MeshLambertMaterial();
  materials.push(frameMaterial);
  const frame=new InstancedMesh(new BoxGeometry(),frameMaterial,kit.joinery.length);
  const transform=new Object3D(),colour=new Color();
  kit.joinery.forEach(([x,y,z,w,h,d,angle,tint],i)=>{
    transform.position.set(x,y,z);
    transform.scale.set(w,h,d);
    transform.rotation.y=angle;
    transform.updateMatrix();
    frame.setMatrixAt(i,transform.matrix);
    frame.setColorAt(i,colour.setHex(tint));
  });
  frame.name='立柱、梁枋与石栏';
  frame.receiveShadow=true;
  group.add(frame);
  if(pause)await pause();
  const windows=put(kit.windows,'窗棂与回纹',timberGlass());
  paneLighting(windows,true);
  const roof=put(kit.roof,'黛瓦与飞檐',roofTiles());
  roof.userData.flightStructure=true;
  const lights=put(kit.lanterns,'门灯与茶堂灯');
  const signs=put(kit.signs,'匾额与桥心石刻',art.map);
  for(let i=0;i<kit.floor.p.length;i+=3){
    kit.floor.uv[i/3*2]=kit.floor.p[i]/3.6;
    kit.floor.uv[i/3*2+1]=kit.floor.p[i+2]/3.6;
  }
  const deck=put(kit.floor,'九曲桥与茶堂地面',stonePaving(),'paving');
  const fittings=put(kit.furniture,'茶堂陈设与院墙',null,'barrier');
  const barriers=put(kit.walls,'茶楼开门与护栏边界',null,'barrier');
  function setNight(value){
    windows.material.emissiveMap=windows.material.map;
    windows.material.emissive.setHex(value?0xffab55:0);
    windows.material.emissiveIntensity=1.82;
    signs.material.emissiveMap=art.map;
    signs.material.emissive.setHex(value?0xffb95e:0);
    lights.material.emissive.setHex(value?0xff6a20:0);
    frameMaterial.emissive.setHex(value?0x29180c:0);
    wood.material.emissive.setHex(value?0x251308:0);
    roof.material.emissive.setHex(value?0x231e19:0);
    fittings.material.emissive.setHex(value?0x281709:0);
    deck.material.color.setHex(value?0xb09372:0xe1dcd7);
    deck.material.emissive.setHex(value?0x483529:0);
  }
  setNight(night);
  return {group,barriers,setNight,release(){
    for(const mat of materials){mat.map?.dispose();mat.dispose();}
  }};
}
