import { readStreetIndex, readStreetTile } from './street-atlas.js';
import { extraBlock } from './modern-blocks.js';
import { loadFlightWater } from './flight-water.js';
import { joinedEdges } from './street-plan.js';
import { WHITE, linear } from './city-geometry.js';

// The street atlas is a drawing. Do not promote its centrelines to route
// stationing, traffic, or surveyed bridge elevations.
const widths = [11, 9.8, 8.2, 7, 5.5, 3.55, 1.9];
const pathColour = linear(0xb3ab99), kerbColour = linear(0x9b988c);

function cut(points, axis, bound, side) {
  const output = [];
  let a = points.at(-1);
  for (const b of points) {
    const da = (a[axis] - bound) * side, db = (b[axis] - bound) * side;
    if (da * db < 0) {
      const k = 1-axis, p = [bound,bound];
      p[k] = a[k] + (b[k]-a[k])*da/(da-db);
      output.push(p);
    }
    if (db >= 0) output.push(b);
    a = b;
  }
  return output;
}

// Clip the full strip, including the offsets at bends. Clipping only its
// centre would leave diagonal gaps across 1 km cell boundaries.
function strip(batch, quad, y, colour, [l,t,r,b]) {
  if (quad.some(p=>p[0]<l)) quad = cut(quad,0,l,1);
  if (quad.some(p=>p[0]>r)) quad = cut(quad,0,r,-1);
  if (quad.some(p=>p[1]<t)) quad = cut(quad,1,t,1);
  if (quad.some(p=>p[1]>b)) quad = cut(quad,1,b,-1);
  const point = ([x,z])=>[x,y,z];
  for (let i=2;i<quad.length;i++) {
    const a=quad[0], v=quad[i-1], w=quad[i];
    const area = (v[1]-a[1])*(w[0]-a[0])-(v[0]-a[0])*(w[1]-a[1]);
    if (Math.abs(area)<1e-7) continue;
    if (area>0) batch.tri(point(a),point(v),point(w),colour);
    else batch.tri(point(a),point(w),point(v),colour);
  }
}

export function addBlockStreet(solid, roads, [rank,,layer,line], bounds) {
  const width = widths[rank];
  if (!width || layer < 0 || line.length < 2) return;
  const [l,t,r,b]=bounds;
  if (line.every(p=>p[0]<l-width) || line.every(p=>p[0]>r+width) ||
      line.every(p=>p[1]<t-width) || line.every(p=>p[1]>b+width)) return;
  const edges = joinedEdges(line,width);
  const walk = rank === 6;
  // Small offsets resolve drawing order only. No invented high decks.
  const y = (walk ? .012 : .037) + (layer>0 ? .085 : 0);
  const rim = (e,side)=>e[side].map((v,i)=>v+(v-e.p[i])*.48/width);
  for (let i=1; i<edges.length; i++) {
    const a=edges[i-1], c=edges[i];
    const face=[a.left,c.left,c.right,a.right];
    strip(walk ? solid : roads,face,y,walk ? pathColour : WHITE,bounds);
    if (rank<=4) for (const side of ['left','right'])
      strip(solid,[a[side],c[side],rim(c,side),rim(a,side)],y-.014,kerbColour,bounds);
  }
}

export function outerNeighbourhoods(size, extent, aircraft) {
  const groups = new Map(), tiles = new Map(), stop = new AbortController();
  let metadata;
  async function streets(x,z) {
    const index = await (metadata ??= readStreetIndex(stop.signal).then(data=>{
      const detail = data.levels.find(level=>level.id==='detail');
      if (detail.size!==2*size) throw Error('街道图分块尺寸不匹配');
      data.cells = new Set(detail.tiles.map(([u,v])=>u+'_'+v));
      return data;
    }).catch(error=>{metadata=null;throw error;}));
    const key = Math.floor(x/2)+'_'+Math.floor(z/2);
    if (!index.cells.has(key)) return [];
    let request = tiles.get(key);
    if (request) tiles.delete(key);
    else request = readStreetTile(index,groups,'detail/'+key,stop.signal).then(tile=>tile.r)
      .catch(error=>{if(tiles.get(key)===request)tiles.delete(key);throw error;});
    tiles.set(key,request);
    if (tiles.size>12) tiles.delete(tiles.keys().next().value);
    return request;
  }
  function missing(error) {
    if (!stop.signal.aborted) console.warn('街区图层暂未载入',error);
    return null;
  }
  return {
    async load(x,z) {
      const [l,t,r,b]=extent;
      if (x*size<l || z*size<t || (x+1)*size>r || (z+1)*size>b) return null;
      const [block,lines,water]=await Promise.all([
        extraBlock(x,z).catch(missing), streets(x,z).catch(missing),
        aircraft ? null : loadFlightWater().catch(missing),
      ]);
      const w=water?.tiles[x+'_'+z] ?? [];
      if (!block && !lines?.length && !w.length) return null;
      return {b:block?.b??[],r:[],g:[],w,contextRoads:lines};
    },
    dispose() { stop.abort(); groups.clear(); tiles.clear(); },
  };
}
