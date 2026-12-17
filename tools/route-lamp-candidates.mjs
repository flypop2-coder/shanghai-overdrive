// Nominal pole positions on documented municipal lighting corridors. Surveyed
// district poles and custom waterfront fixtures take precedence at these kerbs.
import {readFileSync} from 'node:fs';
import {loadNetwork} from './audit_local_street_network.mjs';
import {StreetPlan} from '../src/street-plan.js';
import {connectedPlan} from '../src/connected-junctions.js';
import {decodeLampInventory} from '../src/district-street-lamps.js';
import {isBundLightPosition} from '../src/bund-street-lights.js';

const {main}=loadNetwork('dist/assets');
const bin=readFileSync('dist/assets/shanghai/central-street-lamps.bin');
const district=decodeLampInventory(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength));
const rows=[];
for(const road of main.roads.values()) {
  const regular=main.catalog.some(c=>c.id===road.id);
  const local=regular && new StreetPlan(road,JSON.parse(readFileSync('dist/assets/routes/'+road.id+'/junctions.json')));
  const plan=connectedPlan(main,road,local||null);
  for(let s=16;s<road.length-6;s+=32) {
    const builtDeck=road.data.modelDeck;
    if (builtDeck && s>=builtDeck[0] && s<=builtDeck[1]) continue;
    const name=road.name(s);
    if(!/延安高架|中环|外环|S20|S1\b|迎宾|浦东南路|南浦大桥|杨高南路|沪渝高速|世纪大道|陆家嘴环路|南京西路|瑞金一路|淮海中路|华山路|愚园路|长乐路|环湖西一路|临港大道|迪士尼大道|申迪[东西南]路|上海国际旅游度假区/.test(name))continue;
    const p=road.at(s),type=road.section(s)[1];
    if(type==='tunnel' || road.inUnderpass(s) || p.y<-.65)continue;
    // Keep the portal, steel truss and purpose-built race circuit free of generic poles.
    if(road.data.trussDeck || road.id==='shanghai-circuit' || road.id==='circuit-pitlane')continue;
    const edges=plan.width(s),opposite=road.parallelSection(s);
    const banks=opposite && (opposite.right<edges[0]+1 || opposite.left>edges[1]-1)
      ? [Math.min(edges[0],opposite.left),Math.max(edges[1],opposite.right)] : edges;
    const wide=banks[1]-banks[0]>18;
    for(const sign of wide?[-1,1]:[(Math.floor(s/32)%2)*2-1]) {
      if(plan.openAt(s,sign))continue;
      const q=road.at(s,banks[sign>0?1:0]+sign*.77);
      if(district.hasCurb(q.x,q.y,q.z) || isBundLightPosition(main,q.x,q.z))continue;
      const width=opposite ? (sign===1 ? edges[1]-edges[0] : opposite.right-opposite.left) : banks[1]-banks[0];
      rows.push([q.x,q.z,q.y,sign*p.tz,-sign*p.tx,width,wide?10.5:8.5]);
    }
  }
}
process.stdout.write(JSON.stringify(rows));
