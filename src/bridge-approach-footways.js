import survey from '../tools/surveys/district-bridge-approaches.json' with {type:'json'};
import {deckHeight,hasDeckGrade} from './elevated-road-grades.js';
import {elevatedWayStation} from './elevated-road-sections.js';
import {atStreetGrade,streetDatum} from './street-elevation.js';

const byTile=new Map();
for(const [id,{tile,corners}] of Object.entries(survey.walks)){
  const way=Number(id);
  if(!hasDeckGrade(way))continue;
  if(!byTile.has(tile))byTile.set(tile,[]);
  byTile.get(tile).push({way,corners});
}

// Match the four surveyed corners in municipal tile coordinates. An adjacent
// riverside path at the same screen location keeps its own lower elevation.
export function approachWalkWay(tile,raw){
  const entries=byTile.get(tile);
  if(!entries || (raw.length!==12 && (raw.length!==15 ||
      raw[0]!==raw[12] || raw[1]!==raw[13])))return null;
  return entries.find(({corners})=>corners.every(([x,z])=>
    [0,3,6,9].some(i=>raw[i]===x && raw[i+1]===z)))?.way ?? null;
}

export function addApproachWalk(paving,faces,raw,way,granite){
  const len=(p,q)=>Math.hypot(p[0]-q[0],p[2]-q[2]);
  // Upward winding in X/east and Z/south. Divide across both long edges at
  // identical fractions so the walking mesh and its curb always meet.
  let ring=raw;
  const area=ring.reduce((sum,p,i)=>{
    const q=ring[(i+1)%4];
    return sum+p[0]*q[2]-q[0]*p[2];
  },0);
  if(area>0)ring=ring.slice().reverse();
  if(len(ring[0],ring[1])<len(ring[1],ring[2]))ring=[...ring.slice(1),ring[0]];
  const [a,b,c,d]=ring;
  const steps=Math.ceil(Math.max(len(a,b),len(d,c))/1.5);
  function point(p,q,t){
    const x=p[0]+t*(q[0]-p[0]),z=p[2]+t*(q[2]-p[2]);
    const curb=p[1]+t*(q[1]-p[1])-streetDatum;
    const s=elevatedWayStation(way,x,z);
    return [x,atStreetGrade(x,z,deckHeight(way,s))+curb,z];
  }
  function edge(p,q){
    faces.quad([p[0],-.44,p[2]],[q[0],-.44,q[2]],q,p,granite);
  }
  let left=point(a,b,0),right=point(d,c,0);
  edge(right,left);
  for(let i=1;i<=steps;i++){
    const nextLeft=point(a,b,i/steps),nextRight=point(d,c,i/steps);
    paving.quad(left,nextLeft,nextRight,right);
    edge(left,nextLeft);
    edge(nextRight,right);
    left=nextLeft;right=nextRight;
  }
  edge(left,right);
}
