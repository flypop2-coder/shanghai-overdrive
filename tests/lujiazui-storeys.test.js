import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Texture } from 'three';
import survey from '../dist/assets/shanghai/districts.json' with {type:'json'};
import reflectionCatalog from '../dist/assets/shanghai/pudong-reflections.json' with {type:'json'};
import schedules from '../src/lujiazui-storeys.json' with {type:'json'};
import elevations from '../src/lujiazui-elevations.json' with {type:'json'};
import { addShanghaiBuildings } from '../src/shanghai-architecture.js';
import { floorCoordinate, ifcOfficeFloors, storeyBands } from '../src/lujiazui-storeys.js';
import { streetBuildingRows } from '../src/drivable-clearance.js';
import { shoreModel } from '../src/pujiang-waterfront.js';

const actual = new Map(survey.buildings.map(b => [b.id, b]));
const counts = {
  'ifc-n':58, 'ifc-s':53, aurora:37, mirae:32, citi:41,
  'shangri-grand':43, 'shangri-river':30, pingan:38, sapphire:22,
  'plaza-k':38, 'plaza-pair':20, exchange:27, 'standard-chartered':26,
  pufa:36, 'telecom-info':41, insurance:38, century21:50, 'new-shanghai':44,
  'development-bank':44, 'merchants-office':38, cmbc:39, huaxia:39,
  riviera:49, icbc:55, 'china-life':52, 'china-merchant-bank':37,
};

test('楼层表按实物分件匹配，分区累积且不重复计入桥架、天线或屋面', () => {
  const taken = new Set();
  assert.deepEqual(Object.keys(schedules).sort(),Object.keys(counts).sort());
  for (const [key,{ids,bands}] of Object.entries(schedules)) {
    let y = 0, n = 0;
    for (const [top,level] of bands) {
      assert.ok(top>y && Number.isInteger(level) && level>n,key);
      assert.equal(floorCoordinate(bands,top),level);
      y=top;
      n=level;
    }
    assert.equal(n,counts[key]);
    for (const id of ids) {
      assert.ok(actual.has(id) && reflectionCatalog.buildings[id] && !taken.has(id),id);
      taken.add(id);
      assert.equal(storeyBands(id),bands);
    }
  }
  assert.equal(ifcOfficeFloors,35);
  assert.equal(floorCoordinate(schedules['ifc-s'].bands,166.8),ifcOfficeFloors);
  assert.equal(storeyBands('w525374006'),undefined);
  assert.equal(storeyBands('w524099461'),undefined);
});

test('按正式街区网格检查每栋楼的窗格、分件高度和无住户的楼冠', t => {
  // Only the unrelated atlas and lettering require a canvas in the builder.
  const canvas = {getContext:()=>({fillRect(){},fillText(){},createLinearGradient:()=>({addColorStop(){}})})};
  const previous = globalThis.document;
  globalThis.document = {createElement:()=>canvas};
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document;});
  const district = {survey,reflectionCatalog,atlas:new Texture(),photos:{walls:{}},infoSpec:{}};
  for (const [key,{ids,bands}] of Object.entries(schedules)) {
    const rows = new Set();
    for (const id of ids) {
      const group = addShanghaiBuildings(new Group(),district,{surveyIds:[id],night:false});
      const [end] = bands.at(-1);
      let lowest=Infinity, highest=-Infinity;
      for (const m of group.children) {
        if (m.userData.shanghaiSurface !== 'curtain') continue;
        const attrs = m.geometry.attributes;
        const {uv,position,facadeLayout} = attrs;
        for (const a of Object.values(attrs)) assert.equal(a.count,uv.count,id);
        for (let i=0;i<uv.count;i+=6) {
          const y=position.getY(i), top=position.getY(i+2);
          const u=uv.getY(i), v=uv.getY(i+2);
          if (y>=end-.001) {
            assert.equal(facadeLayout.getZ(i),0,id);
            assert.equal(u,v,id);
            continue;
          }
          assert.ok(facadeLayout.getZ(i)>0,id);
          assert.ok(Math.abs(u-floorCoordinate(bands,y))<.0001,id);
          assert.ok(Math.abs(v-floorCoordinate(bands,top))<.0001,id);
          assert.ok(!bands.some(([k])=>k>y+.001 && k<top-.001),id);
          lowest=Math.min(lowest,u);
          highest=Math.max(highest,v);
          for(let n=Math.floor(u);n<v;n++)rows.add(n);
        }
      }
      assert.ok(Number.isFinite(lowest) && highest>lowest,id);
      if(id==='w153273252')assert.deepEqual([lowest,highest],[21,27]);
      if(id==='w1573409046')assert.equal(highest,7);
      if(id==='w520990198'||id==='w520990199')assert.equal(highest,35);
    }
    assert.deepEqual([...rows].sort((a,b)=>a-b),Array.from({length:counts[key]},(_,i)=>i),key);
  }
});

test('楼高、悬空净距和反射探针在街区、赛道与远景之间同步', () => {
  for(const id of [1573409046,1573409047,1573409048,153273252,957643179,281580982,164971463,499430063]) {
    const key='w'+id, b=actual.get(key), [outer,...holes]=b.poly[0], h=elevations[key].h;
    for(const tile of [false,true]){
      const row=[b.h,b.base??0,outer,0,holes,id];
      if(tile)[row[1],row[2]]=[row[2],row[1]];
      const [result]=streetBuildingRows([row],tile);
      assert.equal(result[0],h,key);
      if(id===153273252)assert.equal(result[tile?2:1],90);
    }
    assert.equal(reflectionCatalog.buildings[key][1],b.parent==='w1274074066'?120:h,key);
  }
});

test('独立幕墙的挑空入口、转角、退台与各段楼层坐标一致', t => {
  // The bespoke shaders reserve separate ranges of V for each building.
  // Inspect emitted quads, including both returns of the stepped crown.
  const samples = {
    yincheng: [/银城中路/, [
      [9.1,35.55,1,6],[35.55,89.4,6,16],[241.15,251.35,45,47],
      [.21,78.59,70,87],[14.2,78.59,73,87],[80.7,154.2,87,103],[156.33,198.24,103,113],
    ]],
    dongyuan: [/汇亚玻璃/, [[.09,8.21,0,1],[8.21,155.44,1,30],[155.44,168.8,30,32]]],
    x3: [/三座塔楼的分层玻璃/, [[5.25,18.38,1,3],[177.74,184.6,33,34],[184.6,207.44,34,38]]],
    dongcheng: [/东城路 · 华能/, [
      [.12,23.85,1,6],[23.85,156.28,6,39],[.14,5.56,80,81],[5.56,182.8,81,123],
      [5.56,165.92,81,119],[165.92,182.8,119,123],
    ]],
  };
  for (const [site,[pattern,expected]] of Object.entries(samples)) {
    const model=shoreModel(site,false);
    t.after(()=>model.release());
    const mesh=model.group.children.find(m=>pattern.test(m.name));
    const {position,uv}=mesh.geometry.attributes;
    const quads=new Set();
    for(let i=0;i<uv.count;i+=6){
      const y=+position.getY(i).toFixed(2), top=+position.getY(i+2).toFixed(2);
      const row=uv.getY(i), end=uv.getY(i+2);
      quads.add([y,top,row,end].join('/'));
      if(site==='dongcheng' && row<40)assert.ok(top<=156.28,'华能楼顶构架不能生成办公室');
      if(site==='yincheng' && row<70)assert.ok(end<=47,'时代金融中心不能重复计入门厅');
    }
    for(const slab of expected)assert.ok(quads.has(slab.join('/')),site+' '+slab);
  }
});
