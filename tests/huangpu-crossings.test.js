import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {huangpuBridgeSurface} from '../src/huangpu-bridge-roads.js';

const assets=fileURLToPath(new URL('../dist/assets',import.meta.url));
const {main,graph}=loadNetwork(assets);
main.local=graph;
const bridges=JSON.parse(readFileSync(assets+'/shanghai/bridges/huangpu.json')).entries;
main.addLandmarkPlaces(bridges);
for(const key of ['yangpu','lupu']) {
  test(key+' joins both riverbanks at real OSM nodes, exposes an elevated destination and routes in legal directions',()=>{
    const place=main.places.find(p=>p.id===key+'-bridge');
    assert.equal(place.road,key+'-eastbound');
    assert.ok(main.road(place.road).height(place.s)>48);
    for(const dir of ['eastbound','westbound']) {
      const id=key+'-'+dir,road=main.road(id),data=road.data;
      const gates=graph.mainPorts.get(id);
      const ends=gates.filter(g=>g.s<.1||g.s>road.length-.1);
      assert.deepEqual(ends.map(g=>graph.data.nodes[g.node][2]).sort((a,b)=>a-b),
        [data.from.streetNode,data.to.streetNode].sort((a,b)=>a-b));
      const approaches=gates.filter(g=>!ends.includes(g));
      assert.ok(approaches.length>4);
      for(const gate of approaches){
        assert.ok(gate.s < data.modelDeck[0]-3 || gate.s > data.modelDeck[1]+3);
        const [x,z]=graph.data.nodes[gate.node],p=road.point(gate.s);
        assert.ok(p.y<=.41 && Math.hypot(x/10-p.x,z/10-p.z)<=2.8);
      }
      for(const gate of ends) {
        const [x,z]=graph.data.nodes[gate.node], p=road.point(gate.s);
        assert.ok(Math.hypot(x*.1-p.x,z*.1-p.z)<.16);
      }
      for(const [from,to] of [[{road:'bund-lujiazui',s:550},place],[place,{road:'xintiandi-jingan',s:600}],
        [{road:id,s:road.length-18},{road:id,s:48}]]) {
        const path=main.path(from,to);assert.ok(path.length>1000);
        for(const leg of path.legs) if(main.roads.get(leg.road)?.data.navigationOneway)assert.ok(leg.to>=leg.from);
      }
    }
  });
  test(key+' wheels follow the modelled deck and there is no step from either end of the model to the connected road',()=>{
    for(const dir of ['eastbound','westbound']) {
      const road=main.road(key+'-'+dir), [start,end]=road.data.modelDeck;
      const way=road.data.sourceWayIds.find(w=>huangpuBridgeSurface(w,...road.points[0])!==null);
      assert.equal(road.data.modelLandmark,key+'-bridge');
      for(let s=0;s<road.length;s+=2){
        const p=road.at(s);
        assert.ok(Math.abs(p.grade)<.076,'grade at '+s);
        if(s>start && s<end)assert.ok(Math.abs(p.y-huangpuBridgeSurface(way,p.x,p.z))<.035,'elevation at '+s);
      }
      for(const s of [start,end])assert.ok(Math.abs(road.point(s+.1).y-road.point(s-.1).y)<.025);
    }
  });
}
