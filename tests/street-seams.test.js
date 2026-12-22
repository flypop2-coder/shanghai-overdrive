import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {addWukangPavements} from '../src/wukang-pavements.js';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {StreetPlan,joinedEdges,makeStreetTile} from '../src/street-plan.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DoubleSide,Group,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {gradeDistrictStreet} from '../src/imported-district.js';
import {atStreetGrade,streetDatum} from '../src/street-elevation.js';
import {approachEdges,approachHeight} from '../src/street-seams.js';
import {elevatedWaySection} from '../src/elevated-road-sections.js';
import {Batch} from '../src/city-geometry.js';
import {sideStreet} from '../src/route-scene.js';

const assets=fileURLToPath(new URL('../dist/assets/',import.meta.url));
const {main,graph}=loadNetwork(assets);

test('both ends and the middle of every at-grade race opening meet the side street',()=>{
  let count=0;
  for(const [id,road] of main.roads){
    const file=assets+'routes/'+id+'/junctions.json';
    if(!existsSync(file))continue;
    const plan=new StreetPlan(road,JSON.parse(readFileSync(file)));
    for(const [a,b,side] of plan.data.openings){
      for(const s of [a,(a+b)/2,b]){
        const p=road.at(s,plan.width(s)[side<0?0:1]);
        assert.ok(Math.abs(p.y-atStreetGrade(p.x,p.z))<.01,id+' at '+s);
      }
      count++;
    }
  }
  assert.ok(count>=270);
});

test('all connected local, main and lane-port heights agree to within two centimetres',()=>{
  let junctions=0,ports=0;
  for(const [node,ids] of graph.incident.entries()){
    const heights=[];
    for(const id of ids){
      const a=graph.arcs[id];
      heights.push(graph.road('local-'+a.road).at(a.a===node?a.from:a.to).y);
    }
    for(const port of graph.portRefs.get(node)??[]){
      heights.push(main.road(port.road).at(port.s,port.lateral).y);
      ports++;
    }
    if(heights.length<2)continue;
    assert.ok(Math.max(...heights)-Math.min(...heights)<.02,'street node '+node);
    junctions++;
  }
  for(const node of main.nodes)for(const exit of node.exits){
    const a=main.road(node.road).at(node.s),b=main.road(exit.road).at(exit.s);
    assert.ok(Math.abs(a.y-b.y)<.02,node.road+' to '+exit.road);
  }
  assert.ok(junctions>=35928 && ports>=325);
});

test('a short bridge meets both banks and keeps its profile when reversed or cut',()=>{
  const way=10565144,a=[20820.9,33916.4],b=[20830.8,34136.4];
  const mid=a.map((n,i)=>(n+b[i])/2);
  const full=approachEdges(way,joinedEdges([a,b],7));
  const part=approachEdges(way,joinedEdges([b,mid],7));
  assert.equal(full[0].y,streetDatum);
  assert.equal(full.at(-1).y,streetDatum);
  assert.ok(part.at(-1).y>4);
  assert.equal(approachHeight(way,...mid),part.at(-1).y);
  for(let i=1;i<full.length;i++){
    const p=full[i-1],q=full[i];
    assert.ok(Math.abs(p.y-q.y)<.06*Math.hypot(p.p[0]-q.p[0],p.p[1]-q.p[1]));
  }
  assert.equal(approachHeight(226902646,...mid),null);
  assert.equal(atStreetGrade(-1290.6,-547.6,5.5),5.5);
  assert.equal(atStreetGrade(-1290.6,-547.6,-4),-4);
});

test('a wider road cannot place its outer driving lanes outside the actual bridge',()=>{
  const road=graph.road('local-44719'),section=elevatedWaySection(829096444);
  assert.equal(road.deckWay,829096444);
  assert.equal(road.width,section.width);
  assert.deepEqual(road.roadEdges(0),[section.left,section.right]);
  assert.equal(road.forward,section.forward);
  assert.equal(road.opposing,section.opposing);
});

test('a tight turn retains asphalt beneath both wheel paths at the original junction',()=>{
  const solid=new Batch(),asphalt=new Batch();
  sideStreet(solid,asphalt,[0,[[7926,-3554.7],[7958.5,-3555.4],[7932.8,-3565]],3.8,0,0,613478392]);
  const road=graph.road('local-21652'),v=asphalt.p;
  for(const d of [.05,1,3])for(const lane of [-1.2,0,1.2]){
    const p=road.at(road.length-d,lane);
    let covered=false;
    for(let i=0;i<v.length;i+=9){
      const [x,,z,a,,b,c,,e]=v.slice(i,i+9);
      const det=(a-x)*(e-z)-(b-z)*(c-x);
      if(Math.abs(det)<1e-8)continue;
      const u=((p.x-x)*(e-z)-(p.z-z)*(c-x))/det,w=((p.z-z)*(a-x)-(p.x-x)*(b-z))/det;
      if(u>=0 && w>=0 && u+w<=1)covered=true;
    }
    assert.ok(covered,'missing pavement '+[d,lane]);
  }
});

test('the imported Jing’an road follows the same terrain and keeps the race mesh intact',async()=>{
  const data=readFileSync(assets+'routes/xintiandi-jingan/street-network.glb');
  const model=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  let raised=0,unchanged=0;
  model.scene.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const before=mesh.geometry.attributes.position;
    gradeDistrictStreet(mesh);
    const {position,normal,uv}=mesh.geometry.attributes;
    assert.equal(uv.count,position.count);
    assert.equal(normal.count,position.count);
    if(mesh.material.name==='Race asphalt'){
      assert.equal(position,before);
      unchanged++;
    }else if(mesh.material.name==='City asphalt'){
      for(let i=0;i<position.count;i++){
        const x=mesh.position.x+position.getX(i),z=mesh.position.z+position.getZ(i);
        assert.ok(Math.abs(atStreetGrade(x,z)-position.getY(i))<.001);
        if(position.getY(i)>.2)raised++;
      }
    }
    mesh.geometry.dispose();
    mesh.material.dispose();
  });
  assert.ok(raised>0 && unchanged>0);
});

test('wheel paths over the tight Xintiandi turn and North Suzhou bridge mouths hit the graded asphalt',()=>{
  const road=new MeshBasicMaterial({side:DoubleSide}),other=new MeshBasicMaterial({side:DoubleSide});
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  for(const [id,spots] of [['xintiandi-jingan',[[1503,1,.6],[2877,-1,3]]],
    ['bund-lujiazui',[[9381.75,-1,3],[10680.75,1,3]]],
    ['north-suzhou',[[458.25,1,3],[1567.5,1,3]]]]){
    const plan=new StreetPlan(main.road(id),JSON.parse(readFileSync(assets+'routes/'+id+'/junctions.json')));
    const meshes=plan.data.tiles.flatMap(tile=>makeStreetTile(tile,plan,{road,paving:other,kerb:other}).children);
    for(const [s,side,d] of spots){
      const p=plan.course.at(s,plan.width(s)[side<0?0:1]+d*side);
      ray.ray.origin.set(p.x,p.y+2,p.z);
      const hits=ray.intersectObjects(meshes.filter(m=>m.userData.asphaltOwner));
      assert.ok(hits.some(hit=>Math.abs(hit.point.y-atStreetGrade(p.x,p.z))<.01),id+' '+s);
    }
    meshes.forEach(m=>m.geometry.dispose());
  }
  road.dispose();
  other.dispose();
});

test('the Hengfu pavement bake retains the running height three metres into the crossing',()=>{
  const route='yuyuan-changle-huashan';
  const plan=new StreetPlan(main.road(route),JSON.parse(readFileSync(assets+'routes/'+route+'/junctions.json')));
  const {size,cells}=JSON.parse(gunzipSync(readFileSync(assets+'streets/hengfu/pavements.json.gz')));
  const road=new MeshBasicMaterial({side:DoubleSide}),other=new MeshBasicMaterial({side:DoubleSide});
  const p=plan.course.at(2721),group=new Group();
  const nearby=cells.filter(([i,j])=>i===Math.floor(p.x/size)&&j===Math.floor(p.z/size));
  addWukangPavements(group,nearby,size,{road,wukangWalk:other,roadDetail:other,districtPaint:other});
  const asphalt=group.children.filter(m=>m.material===road);
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  for(const s of [2718.75,2721,2723.25]){
    const q=plan.course.at(s,plan.width(s)[0]-3);
    ray.ray.origin.set(q.x,2,q.z);
    assert.ok(ray.intersectObjects(asphalt).some(hit=>Math.abs(hit.point.y-q.y)<.01),'Hengfu '+s);
  }
  group.traverse(o=>o.geometry?.dispose());
  road.dispose();other.dispose();
});
