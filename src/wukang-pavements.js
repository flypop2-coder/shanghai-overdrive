import { loadHuashanBlocks } from './hengfu-streetscape.js';
import { addHuaihaiPlanting } from './huaihai-west-planting.js';
import { wukangSquare } from './wukang-plaza.js';
import * as T from 'three';
import { Batch, WHITE, flat, linear, meshInto } from './city-geometry.js';
import { mapAsset } from './course.js';
import { mapTileJSON } from './map-tile-json.js';
import { uncoveredRoadLines } from './parallel-road.js';
import { centerYellow, crossingWhite, crosswalkBars, laneWhite } from './road-paint.js';
import { walkSurface } from './walk-surfaces.js';
import {drapeGroundTriangle,drapeKerbEdge,liftGroundBatch,streetDatum} from './street-elevation.js';

const center = [-5923.796, 2195.318];
const radius = 2000;
const stone = linear(0xb1aea4);
const white = linear(laneWhite), yellow = linear(centerYellow), zebra = linear(crossingWhite);
const wornYellow = linear(0xa49667);

export function nearWukang([l,t,r,b]) {
  const x = Math.max(l, Math.min(r,center[0])), z = Math.max(t, Math.min(b,center[1]));
  return Math.hypot(x-center[0],z-center[1]) < radius+600;
}

export function wukangPavementIndex(data) {
  const world = new Map();
  for (const cell of data.cells) {
    const key = Math.floor(cell[0]*data.size/1024)+','+Math.floor(cell[1]*data.size/1024);
    if (!world.has(key)) world.set(key,[]);
    world.get(key).push(cell);
  }
  const ways = new Set(data.roads.map(r=>r[5]).concat(data.owned));
  const ends = ([,,points,,,way])=>[way,points[0],points.at(-1)].join('/');
  const widths = new Map(data.roads.filter(r=>r[7]).map(row=>[ends(row),row[1]]));
  const registered = new Set(data.roads.filter(row=>row[6]).map(ends));
  return {
    cells:data.cells, size:data.size,
    roads:data.roads.filter(row=>!row[6]).map(([rank,width,points,level,style,way,,surveyed])=>[rank,points,width,level,style,way,surveyed]),
    measuredRoad(row) {
      const width = widths.get(ends(row));
      return width == null ? row : [row[0],width,row[2],row[3],row[4],row[5],true];
    },
    ownsSurface(row) { return row[3]===0 && row[4]===0 && registered.has(ends(row)); },
    tile(x,z) { return world.get(x+','+z) ?? []; },
    remainders(row,points) {
      if (row[3] || ![0,4].includes(row[4]) || (row[5] != null && !ways.has(row[5]))) return [points];
      if (points.every(p=>p[0] < center[0]-radius) || points.every(p=>p[0] > center[0]+radius) ||
          points.every(p=>p[1] < center[1]-radius) || points.every(p=>p[1] > center[1]+radius)) return [points];
      return uncoveredRoadLines(points,(x,z)=>Math.hypot(x-center[0],z-center[1]) < radius);
    },
  };
}

let pending;
export function loadWukangPavements() {
  return pending ??= Promise.all([fetch(mapAsset('assets/streets/hengfu/pavements.json.gz')).then(r=>{
    if (!r.ok) throw Error('武康大楼周边道路未能载入');
    return mapTileJSON(r,true);
  }),loadHuashanBlocks()]).then(([data,extra])=>wukangPavementIndex({...data,cells:[...data.cells,...extra.cells]})).catch(error=>{ pending=null; throw error; });
}

function surface(batch,rings,color=WHITE) {
  const vectors = rings.map(r=>r.map(([x,,z])=>new T.Vector2(x,z)));
  const points = rings.flat();
  for (const [i,j,k] of T.ShapeUtils.triangulateShape(vectors[0],vectors.slice(1))) {
    const a=points[k], b=points[j], c=points[i];
    const uv = p=>[p[0]/2.4,-p[2]/2.4];
    batch.tri(a,b,c,color,uv(a),uv(b),uv(c));
  }
}

function laneLine(batch,points,kind) {
  let s=0;
  for (let i=1;i<points.length;i++) {
    const [x,,z]=points[i-1], [xx,,zz]=points[i];
    const dx=xx-x, dz=zz-z, length=Math.hypot(dx,dz);
    if (length===0) continue;
    const point=(d,side)=>[x+(dx*d-dz*.065*side)/length,.096,z+(dz*d+dx*.065*side)/length];
    const color = kind===3 ? wornYellow : kind===1 ? yellow : white;
    const band=(a,b)=>batch.quad(point(a,-1),point(b,-1),point(b,1),point(a,1),color);
    if (kind===2) {
      for (let a=Math.floor(s/9)*9;a<s+length;a+=9) {
        const start=Math.max(s,a),end=Math.min(s+length,a+3);
        if(end>start) band(start-s,end-s);
      }
    } else band(0,length);
    s+=length;
  }
}

// Use the terrain triangles through each turn. Interpolating between the
// baked corners alone can leave the centre of a junction below the road.
class GradedPavement extends Batch {
  constructor(paving=false){
    super();
    const uv=p=>[p[0]/2.4,-p[2]/2.4];
    this.surface={tri:(a,b,c,tint)=>{
      if(paving)super.tri(a,b,c,tint,uv(a),uv(b),uv(c));
      else super.tri(a,b,c,tint);
    }};
  }
  tri(a,b,c,tint){
    drapeGroundTriangle(this.surface,a,b,c,tint);
  }
}

export function addWukangPavements(group,cells,size,mats) {
  if (!cells.length) return;
  addHuaihaiPlanting(group,cells,size,mats);
  const paths=new GradedPavement(true), kerbs=new Batch(), asphalt=new GradedPavement(), paint=new GradedPavement();
  for (const [tx,tz,walks,edges,corners,ramps,crossings,markings,sharedAsphalt=[],minorAsphalt=[]] of cells) {
    if(tx===-24 && tz===8 && size===256){
      const start=kerbs.p.length;
      wukangSquare(group,mats,paths,kerbs,paint,surface);
      liftGroundBatch(kerbs,start);
    }
    const decode=(raw,stride=2)=>{
      const points=[];
      for(let i=0;i<raw.length;i+=stride)
        points.push([tx*size+raw[i]/10,stride===3 ? .156-(156-raw[i+2])*.060/99 : .156,tz*size+raw[i+1]/10]);
      return points;
    };
    for (const rings of walks) surface(paths,rings.map(r=>decode(r)));
    for (const rings of ramps) surface(paths,rings.map(r=>decode(r,3)));
    for (const rings of corners) {
      const contours=rings.map(r=>decode(r).map(([x,,z])=>[x,z]));
      flat(asphalt,contours[0],streetDatum,WHITE,contours.slice(1));
    }
    for (const polygons of [sharedAsphalt,minorAsphalt]) for (const rings of polygons) {
      const contours=rings.map(r=>decode(r).map(([x,,z])=>[x,z]));
      flat(asphalt,contours[0],streetDatum,WHITE,contours.slice(1));
    }
    for(const edge of edges) {
      const points=decode(edge);
      for(let i=1;i<points.length;i++) {
        const a=points[i-1],b=points[i];
        const lip=drapeKerbEdge(a,b);
        for(let k=1;k<lip.length;k++){
          const p=lip[k-1],q=lip[k];
          kerbs.quad([p[0],p[1]-.129,p[2]],[q[0],q[1]-.129,q[2]],q,p,stone);
        }
      }
    }
    for(const line of crossings) {
      const [a,b]=decode(line);
      if(b) crosswalkBars(paint,a[0],a[2],b[0],b[2],3.1,.102,zebra);
    }
    for(const [kind,...raw] of markings) {
      const line=decode(raw);
      // The Wukang block bake also contained the 13 m approach to
      // Xingguo Tower. Its dashes share a single owner with the crossing.
      if(tx===-24 && tz===8 && line[0][0]<-5987 && line[0][0]>-5991 &&
        line[0][2]>2256 && line[0][2]<2265)continue;
      laneLine(paint,line,kind);
    }
  }
  for (const [batch,mat,kind,name] of [
    [paths,mats.wukangWalk,'paving','衡复街区 · 人行道与缘石坡道'],
    [kerbs,mats.roadDetail,'paving','衡复街区 · 花岗石路缘'],
    [asphalt,mats.road,'asphalt','衡复街区 · 连铺路面与交叉口'],
    [paint,mats.districtPaint,null,'衡复街区 · 车行线与过街线'],
  ]) {
    const mesh=meshInto(group,batch,mat);
    if (!mesh) continue;
    mesh.name=name;
    mesh.receiveShadow=true;
    if (kind) walkSurface(mesh,kind);
  }
}
