import * as T from 'three';
import { showEditions, showStory } from './wukang-show-story.js';
import { createShowTraffic } from './wukang-show-traffic.js';
import { createShowCars } from './wukang-show-cars.js';
import { createWukangShowPeople } from './wukang-show-people.js';

function signTexture(west,edition) {
  const canvas=document.createElement('canvas');
  canvas.width=440; canvas.height=420;
  const g=canvas.getContext('2d');
  g.fillStyle='#172324';g.fillRect(0,0,440,420);
  g.fillStyle='#d6ff5a';g.fillRect(24,25,74,7);
  g.font='bold 26px system-ui';g.fillText(west?'WEST HUAIHAI ROAD':'WUKANG ROAD',24,82);
  g.fillStyle='#fffff5';g.font='bold 75px system-ui';g.fillText(west?'淮海西路':'武康路',22,192);
  g.font='bold 55px system-ui';g.fillText(west?'跑车展区':'街口巡游',22,268);
  g.fillStyle='#a8b2af';g.fillRect(24,319,392,2);
  g.font='24px system-ui';g.fillText('2025  ·  '+showEditions[edition].title,24,374);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

function meetFurniture(root,layout,edition) {
  const group=new T.Group(), lamps=[], geometries=[],materials=[];
  root.add(group);group.name='武康路 · 活动展牌与过街灯';
  const geom=(g)=>(geometries.push(g),g);
  const mat=(m)=>(materials.push(m),m);
  const metal=mat(new T.MeshStandardMaterial({color:0x3b4141,metalness:.48,roughness:.59}));
  const foot=geom(new T.BoxGeometry(.63,.09,.41)), pole=geom(new T.CylinderGeometry(.042,.059,1.77,8));
  const board=geom(new T.BoxGeometry(1.04,.99,.05)),face=geom(new T.PlaneGeometry(1.028,.979));
  const maps=[signTexture(false,edition),signTexture(true,edition)];
  const prints=maps.map(map=>mat(new T.MeshBasicMaterial({map})));
  function mesh(parent,g,m,x,y,z) {const obj=new T.Mesh(g,m);obj.position.set(x,y,z);parent.add(obj);return obj;}
  function stand(place) {
    const obj=new T.Group();group.add(obj);obj.position.set(place.x,place.y??.15,place.z);obj.rotation.y=-place.heading;
    mesh(obj,foot,metal,0,.045,0);mesh(obj,pole,metal,0,.93,0);
    return obj;
  }
  for(const record of layout.signs??[]) {
    const print=prints[Number(record.zone==='west')];
    const obj=stand(record);mesh(obj,board,metal,0,1.25,0);
    mesh(obj,face,print,0,1.25,.026);
    mesh(obj,face,print,0,1.25,-.026).rotation.y=Math.PI;
  }
  const housing=geom(new T.BoxGeometry(.27,.64,.24)),lens=geom(new T.SphereGeometry(.074,9,6));
  const stripe=geom(new T.PlaneGeometry(.43,2.15).rotateX(-Math.PI/2));
  const paint=mat(new T.MeshLambertMaterial({color:0xb9b6aa,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  for(const record of layout.signals) {
    if(record.temporary && record.crossing) {
      const [[ax,az],[bx,bz]]=record.crossing,dx=bx-ax,dz=bz-az,span=Math.hypot(dx,dz);
      // The recorded endpoints are on the sidewalks. Keep the first bar clear of each kerb.
      const count=Math.max(1,Math.floor((span-2.1)/.9));
      for(let i=0;i<count;i++){
        const f=.5+(i-(count-1)/2)*.9/span;
        mesh(group,stripe,paint,ax+dx*f,.069,az+dz*f).rotation.y=-Math.atan2(dz,dx);
      }
    }
    const obj=stand(record);
    mesh(obj,housing,metal,0,1.95,0);
    const colors=[0xf12c20,0xffb932,0x3bed88].map(color=>mat(new T.MeshBasicMaterial({color})));
    const original=colors.map(m=>m.color.clone());
    for(const side of [-1,1]) for(let j=0;j<3;j++) {
      const o=mesh(obj,lens,colors[j],0,2.14-j*.19,side*.121);o.scale.z=.27;
    }
    lamps.push({record,colors,original,last:-1});
  }
  return {
    update(traffic) { for(const lamp of lamps) {
      const phase=traffic.signalPhase(lamp.record.key);
      const active=phase<29?2:phase<32?1:0;
      if(active===lamp.last)continue;
      lamp.last=active;
      lamp.colors.forEach((m,j)=>m.color.copy(lamp.original[j]).multiplyScalar(active===j?1.55:.055));
    }},
    dispose(){group.removeFromParent();maps.forEach(map=>map.dispose());materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());},
  };
}

export async function createWukangShow(parent, layout, compact, player, edition='january', network) {
  const root=new T.Group(); root.name='武康路跑车 Show';parent.add(root);
  let people;
  const population=new T.Group();
  const traffic=createShowTraffic(layout,key=>population.visible && people?.crossingOccupied(key),edition,network);
  root.add(population);
  const fleet=createShowCars(population),furniture=meetFurniture(root,layout,edition);
  const story=showStory(edition,layout.destination);
  const direction=new T.Vector3();
  const slots=edition==='february' ? layout.people.map(s=>s.action==='watch'&&s.id%3!==0 ?
    {...s,action:'photo'} : s) : layout.people;
  const results=await Promise.allSettled([fleet.ready,createWukangShowPeople(population,slots,compact,edition)]);
  if(results[1].status==='fulfilled')people=results[1].value;
  function dispose() { people?.dispose();fleet.dispose();furniture.dispose();root.removeFromParent(); }
  const error=results.find(r=>r.status==='rejected');
  if(error){dispose();throw error.reason;}
  root.userData.showTraffic=traffic;
  let near=[];
  return {
    traffic,story,
    setPopulationEnabled(enabled){population.visible=enabled;},
    update(dt,camera,walker) {
      furniture.update(traffic);
      if(!population.visible)return;
      if(dt>0)story.step(dt,walker??player,!!walker,traffic.moving,camera.getWorldDirection(direction));
      fleet.update(traffic.all,camera,dt);
      if(dt>0 || !near.length) near=traffic.moving.filter(c=>Math.hypot(c.x-camera.position.x,c.z-camera.position.z)<130);
      people.update(dt,camera,player,near,traffic.walkSignal);
    },
    dispose,
  };
}
