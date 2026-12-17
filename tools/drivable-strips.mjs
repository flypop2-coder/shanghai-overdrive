// Export the same deck edges, station smoothing and aligned links that the game draws.
import { objectFrame } from '../src/roadside.js';
import { connectedPlan } from '../src/connected-junctions.js';
import {readFileSync} from 'node:fs';
import {Course} from '../src/course.js';
import {CityNetwork} from '../src/city-network.js';
import {StreetPlan} from '../src/street-plan.js';
const json = file => JSON.parse(readFileSync('dist/assets/'+file));
const catalog = json('routes/catalog.json');
const courses = catalog.map(({id})=>new Course(json(id==='bund-lujiazui'?'track.json':'routes/'+id+'/track.json')));
const network = new CityNetwork(courses,catalog,json('city-world/network.json'));
const strips = [];
const fixtures=[];
const placement = process.argv.includes('--fixtures');
for (const road of network.roads.values()) {
  const plan = catalog.some(c=>c.id===road.id)
    ? new StreetPlan(road,json('routes/'+road.id+'/junctions.json')) : null;
  if (placement) {
    if (!plan) continue;
    const street=connectedPlan(network,road,plan);
    for(const o of json('routes/'+road.id+'/roadside.json').objects) {
      const size={
        stop:o[6]&5 ? [-1.9,-1.55,2.3,.12] : [-.52,-.07,.52,.07],exit:[-1.4,-.08,1.4,.08],
        metro:[-.70,-.08,.70,.08],bench:[-.98,-.34,.98,.34],bin:[-.34,-.26,.34,.26],
        hydrant:[-.23,-.16,.23,.16],cabinet:[-.42,-.22,.42,.22],bikes:[-.75,-.36,.75,.36],
        bollard:[-.09,-.09,.09,.09],
      }[o[0]];
      if (!size) continue;
      const frame=objectFrame(o,street,false);
      const [a,b,c,d]=size;
      const corners=[[a,b],[a,d],[c,d],[c,b]].map(([x,z])=>{const p=frame(x,0,z);return [p[0],p[2]];});
      fixtures.push([road.id,o[0],o[1],o[2],frame(0,0,0),corners]);
    }
    continue;
  }
  const main=[],banks=[];
  for(let i=0; i<=Math.ceil(road.length/3); i++) {
    const s=Math.min(i*3,road.length);
    const width = plan?.width(s) ?? road.roadEdges(s);
    const cross = road.carriageway(s);
    const row=(l,r)=>{
      const a=road.at(s,l), b=road.at(s,r);
      return [a.x,a.z,b.x,b.z,a.y].map(n=>Math.round(n*100)/100);
    };
    main.push(row(width[0]+(cross?.leftMargin??0),width[1]-(cross?.rightMargin??0)));
    const bank=road.parallelSection(s);
    if(bank) banks.push(row(bank.left+(bank.leftMargin??0),bank.right-(bank.rightMargin??0)));
    else banks.push(null);
  }
  strips.push([road.id,main,banks]);
}
process.stdout.write(JSON.stringify(placement ? fixtures : strips));
