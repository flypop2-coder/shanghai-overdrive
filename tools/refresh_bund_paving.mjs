// Reproject the existing pedestrian collision vertices onto their matching
// rendered sidewalk vertices after a road grade change. No XY or path edits.
import {readFileSync,writeFileSync} from 'node:fs';
import {MeshBasicMaterial} from 'three';
import {Course} from '../src/course.js';
import {bundKerbCrossings} from '../src/bund-road-survey.js';
import {makeStreetTile,StreetPlan} from '../src/street-plan.js';

const route='dist/assets/routes/bund-lujiazui/';
const read=file=>JSON.parse(readFileSync(file));
const course=new Course(read('dist/assets/track.json'));
const survey=read(route+'junctions.json');
const plan=new StreetPlan(course,survey,bundKerbCrossings(course,read(route+'roadside.json').objects));
const materials={road:new MeshBasicMaterial(),kerb:new MeshBasicMaterial(),paving:new MeshBasicMaterial()};
const levels=new Map(),key=(x,z)=>x.toFixed(5)+','+z.toFixed(5);
for(const tile of survey.tiles){
  const group=makeStreetTile(tile,plan,materials);
  for(const mesh of group.children){
    if(mesh.material===materials.paving){
      const p=mesh.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const k=key(p.getX(i),p.getZ(i));
        levels.set(k,Math.max(levels.get(k)??-Infinity,p.getY(i)));
      }
    }
    mesh.geometry.dispose();
  }
}
const file=route+'people/walk-ground.json',ground=read(file),v=ground.vertices;
let updated=0;
for(let i=0;i<v.length;i+=3){
  const y=levels.get(key(v[i],v[i+2]));
  if(y!=null && Math.abs(v[i+1]-y)>.0001){
    v[i+1]=+y.toFixed(5);updated++;
  }
}
if(updated)writeFileSync(file,JSON.stringify(ground)+'\n');
console.log('Updated',updated,'paving heights');
