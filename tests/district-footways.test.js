import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Group, MeshBasicMaterial } from 'three';
import { centralGround } from '../src/central-ground.js';
import { districtFootwayTile } from '../src/district-footways.js';
import { joinedGroundStreet } from '../src/ground-road-joins.js';
import { streetJoins, streetJoinKey,localJoinWidths,widthAlongStreet } from '../src/street-join-width.js';
import { districtStreetSection } from '../src/district-road-sections.js';
import {atStreetGrade,groundRise,streetDatum} from '../src/street-elevation.js';
import {deckHeight} from '../src/elevated-road-grades.js';
import {elevatedWayStation} from '../src/elevated-road-sections.js';
import bridgeApproaches from '../tools/surveys/district-bridge-approaches.json' with {type:'json'};

const assets=new URL('../dist/assets/city-world/',import.meta.url);
const footways=JSON.parse(gunzipSync(readFileSync(new URL('district-footways.json.gz',assets))));

test('street and lane paint use the same registered cap on both sides of ground joins',()=>{
  const ends=new Map(), tiles=new URL('tiles/',assets);
  for(const name of readdirSync(tiles).filter(n=>/^-?\d+_-?\d+\.json$/.test(n))){
    for(const [, ,points,layer,style,way] of JSON.parse(readFileSync(new URL(name,tiles))).r){
      if(layer || style || !streetJoins(way))continue;
      const width=districtStreetSection(way).width;
      const pair=joinedGroundStreet(way,points,width), lane=joinedGroundStreet(way,points,width,true);
      for(const i of [0,pair.length-1]){
        const cap=pair[i], id=streetJoinKey(cap.p), ref=streetJoins(way)[id];
        if(!ref)continue;
        const line=lane[i];
        for(const side of ['left','right'])for(const k of [0,1])
          assert.ok(Math.abs((line[side][k]-line.p[k])*width/2-(cap[side][k]-cap.p[k]))<1e-8);
        const key=id+':'+ref.join(',');
        if(!ends.has(key))ends.set(key,[]);
        ends.get(key).push(cap);
      }
    }
  }
  let checked=0;
  for(const caps of ends.values())if(caps.length===2){
    const [a,b]=caps;
    for (const p of [a.left,a.right])
      assert.ok(Math.min(...[b.left,b.right].map(q=>Math.hypot(p[0]-q[0],p[1]-q[1])))<.001);
    checked++;
  }
  assert.ok(checked>4500);
});

test('width changes ease back to the registered road width within the approach',()=>{
  const [way,nodes]=Object.entries((JSON.parse(readFileSync(new URL('../tools/surveys/ground-road-joins.json',import.meta.url))))).find(([id,dict])=>
    Object.values(dict).some(row=>Math.abs(row[2]/10-districtStreetSection(id).width)>.1));
  const width=districtStreetSection(way).width;
  const [key,j]=Object.entries(nodes).find(([,r])=>Math.abs(r[2]/10-width)>.1);
  const [x,z]=key.split(',').map(Number).map(n=>n/10);
  const spans=localJoinWidths(way,[x,z,x+80,z],[0,80],width);
  assert.equal(widthAlongStreet(spans,0,width),j[2]/10);
  assert.equal(widthAlongStreet(spans,4,width),(width+j[2]/10)/2);
  assert.equal(widthAlongStreet(spans,8,width),width);
});

test('district sidewalk tiles contain traversable graded tops with real holes and no seam walls',()=>{
  const mat=new MeshBasicMaterial(), group=new Group();let ramps=0,triangles=0,holes=0,maxGrade=0;
  for(const [k,cell] of Object.entries(footways.tiles)){
    const [x,z]=k.split('_').map(Number);
    const surveyedWalks=Object.entries(bridgeApproaches.walks).filter(([,walk])=>walk.tile===k)
      .map(([way,{corners}])=>({way,corners:corners.map(([u,v])=>[x*1024+u/20,z*1024+v/20])}));
    districtFootwayTile(group,cell,x,z,mat,mat);
    const mesh=group.children[0], p=mesh.geometry.getAttribute('position');
    assert.equal(mesh.userData.walkSurface,'paving');
    for(let i=0;i<p.count;i+=3){
      const ys=[p.getY(i),p.getY(i+1),p.getY(i+2)];
      const cx=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,cz=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;
      const ramp=surveyedWalks.find(({corners})=>{
        const sides=corners.map(([px,pz],j)=>{
          const [qx,qz]=corners[(j+1)%corners.length];
          return (qx-px)*(cz-pz)-(qz-pz)*(cx-px);
        });
        return sides.every(v=>v>=0)||sides.every(v=>v<=0);
      });
      assert.ok(ys.every((y,k)=>{
        const px=p.getX(i+k),pz=p.getZ(i+k);
        const base=ramp?atStreetGrade(px,pz,deckHeight(ramp.way,elevatedWayStation(ramp.way,px,pz)))-streetDatum:groundRise(px,pz);
        const aboveTerrain=y-base;
        return Number.isFinite(y) && aboveTerrain>0 && aboveTerrain<.23;
      }));
      if(Math.max(...ys)-Math.min(...ys)>.08)ramps++;
      const ux=p.getX(i+1)-p.getX(i), uz=p.getZ(i+1)-p.getZ(i);
      const vx=p.getX(i+2)-p.getX(i), vz=p.getZ(i+2)-p.getZ(i);
      const det=ux*vz-uz*vx, du=ys[1]-ys[0],dv=ys[2]-ys[0];
      if(Math.abs(det)>.1)maxGrade=Math.max(maxGrade,Math.hypot((du*vz-uz*dv)/det,(ux*dv-du*vx)/det));
      triangles++;
    }
    holes+=cell[0].filter(p=>p.length>1).length;
    for(const line of cell[1]){
      // Edge skirts are emitted from the original clipped polygon boundary.
      // No whole tile is closed with an artificial 1 km return wall.
      for(let i=3;i<line.length;i+=3)assert.ok(Math.hypot(line[i]-line[i-3],line[i+1]-line[i-2])<20000);
    }
    for(const mesh of group.children)mesh.geometry.dispose();
    group.clear();
  }
  assert.ok(triangles>5000 && ramps>30 && holes>0);
  assert.ok(maxGrade<.135,'maximum grade of walking triangles: '+maxGrade);mat.dispose();
});


test('a player near Shanghai South station or Lingang loads the local walkable frontage',async t=>{
  t.mock.method(globalThis,'fetch',async path=>new Response(readFileSync(new URL(path.split('?')[0].split('/').at(-1),assets))));
  const scene=new Group(), texture={map:null,repeat:[1,1]};
  const ground=centralGround(scene,{'park-ground':texture,'granite-paving':texture});
  try {
    for(const [x,z] of [[-7,7],[39,35]]){
      assert.ok(footways.tiles[x+'_'+z]?.[0].length);
      assert.equal(await ground.ready({x:(x+.5)*1024,z:(z+.5)*1024}),true);
      const meshes=[];
      scene.traverse(o=>{if(o.userData.walkSurface==='paving' && o.name.includes('人行道')) meshes.push(o);});
      assert.ok(meshes.some(o=>{
        const pos=o.geometry.getAttribute('position');
        for(let i=0;i<pos.count;i++)
          if(Math.floor(pos.getX(i)/1024)===x && Math.floor(pos.getZ(i)/1024)===z)return true;
        return false;
      }));
    }
  } finally {ground.close();}
});
