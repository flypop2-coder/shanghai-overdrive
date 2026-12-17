import {linear} from './city-geometry.js';
import {frame,pt} from './pujiang-detail.js';
import {islandCenter,polar} from './pearl-site.js';

// Survey the fan of exclusion areas separately from the lanes. The broad
// Century Avenue triangle and the split south approaches are asymmetric.
const islands=[
  [[47.4,-1591.5],[54.7,-1587.7],[60.4,-1585.8],[56,-1566.7],[42.6,-1566.1],[46.6,-1574.1],[48.1,-1582.6]],
  [[-29.5,-1553.8],[-18.2,-1566.8],[-14,-1561.1],[-8,-1557.6],[-13.5,-1555.9],[-21,-1553.7]],
  [[-29.2,-1592.3],[-23.7,-1589.8],[-25,-1579.7],[-28.2,-1571.3],[-32.3,-1566.4],[-29.8,-1579.5]],
  [[-14.4,-1546.7],[-1,-1551.9],[2.6,-1548],[6.7,-1531.3],[.4,-1539.4],[-7.1,-1545.6]],
  [[30.3,-1551.3],[42.3,-1554.7],[48.8,-1553.1],[38,-1549.7],[27.9,-1539.6]],
  [[31.8,-1616.9],[27.2,-1621.4],[32.8,-1626.7],[32.1,-1621.4]],
  [[43.2,-1616.8],[47.5,-1609.7],[48.7,-1604.4],[42.7,-1608.2]],
  [[-18,-1610.2],[-28.7,-1611.1],[-24.1,-1616.6],[-11.6,-1618.9]],
];
const ink=linear(0xe1e2d9);
function stripe(batch,a,b,w){
  const f=frame(a,b),l=f.lengthM;
  if(l<.01)return;
  batch.quad(pt(f(0,-w),.103),pt(f(l,-w),.103),pt(f(l,w),.103),pt(f(0,w),.103),ink);
}

function hatch(k,ring,slope){
  const coords=ring.map(([x,z])=>x+slope*z);
  for(let d=Math.min(...coords)+.41;d<Math.max(...coords);d+=1.6){
    const hit=[];
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length;
      const u=coords[i],v=coords[j];
      if((u<d)===(v<d))continue;
      const z=ring[i][1]+(d-u)*(ring[j][1]-ring[i][1])/(v-u);
      hit.push(z);
    }
    hit.sort((a,b)=>a-b);
    for(let i=1;i<hit.length;i+=2){
      const at=z=>[d-slope*z,z];
      stripe(k.solid,at(hit[i-1]),at(hit[i]),.166);
    }
  }
  for(let i=0;i<ring.length;i++)stripe(k.solid,ring[i],ring[(i+1)%ring.length],.088);
}

export function pearlMarkings(k){
  // Infill below the 8 cm driving plane, never a vehicle collision mesh.
  const asphalt=linear(0x505457);
  for(let i=0;i<160;i++){
    const p=(j,r)=>polar(islandCenter,j*Math.PI/80,r);
    k.solid.quad(pt(p(i,24.9),.032),pt(p(i,36.12),.032),pt(p(i+1,36.12),.032),pt(p(i+1,24.9),.032),asphalt);
    stripe(k.solid,p(i,25.36),p(i+1,25.36),.088);
  }
  islands.forEach((ring,i)=>{
    k.floor(ring,.041,0x515456,k.solid);
    hatch(k,ring,[.89,-.79,.78,-.8,.88,-.88,-.73,.7][i]);
  });
}
