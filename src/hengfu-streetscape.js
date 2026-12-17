import { westRoadTrees } from './huaihai-west-planting.js';
import { wukangRow } from './wukang-junction.js';
import { plazaTrees } from './wukang-plaza.js';
import { mapAsset } from './course.js';
import { mapTileJSON } from './map-tile-json.js';
import { corridorIndex } from './yanan-corridor.js';
import { linear, UV } from './city-geometry.js';
import districtTiles from './wukang-building-tiles.json' with { type: 'json' };

const tileSize = 1024;
const key = (x, z) => x + ',' + z;
const bounds = [-7924, -1040, -1780, 4250];
export function nearHengfu([l,t,r,b]) {
  return r >= bounds[0]-550 && b >= bounds[1]-550 && l <= bounds[2]+550 && t <= bounds[3]+550;
}

const archStone = linear('#b9ab96'), archGlass = linear('#59696e');
const ribbonMetal = [0.87,0.91,0.89];

// These finishes are assigned only to buildings with an architectural record.
export function documentedHengfuWall(solid,glass,kind,at,from,to,length,color,profile,firstBay) {
  const bed = (a,b,c,d,depth,tint) =>
    solid.quad(at(a,c,depth),at(b,c,depth),at(b,d,depth),at(a,d,depth),tint);
  bed(0,1,from,to,0,color);
  if (kind === 'ribbon') {
    const floors = Math.max(1,Math.round((to-from)/profile.storey));
    const bays = Math.max(1,Math.round(length/1.65));
    for (let floor=0; floor<floors; floor++) {
      const step=(to-from)/floors;
      const low=from+(floor+.19)*step, high=from+(floor+.66)*step;
      glass.wall(at(0,low,.035),at(1,low,.035),at(1,high,.035),at(0,high,.035),
        ribbonMetal,UV,profile,firstBay,firstBay+bays,floor,floor+1);
    }
  } else if (kind === 'screen') {
    const shade = color.map(value => value*.72);
    for (let y=from+.9; y<to-.18; y+=1.12) bed(0,1,y,y+.09,.03,shade);
  } else if (kind === 'ogive' && length > 2.6 && to-from > 3) {
    const bays = Math.max(1,Math.round(length/4.6));
    const h=to-from, sill=from+h*.17, spring=from+h*.57, peak=from+h*.86;
    for (let i=0; i<bays; i++) {
      const centre=(i+.5)/bays, half=Math.min(.31/bays,1.3/length);
      function pointedWindow(halfWidth,bottom,top,depth,tint) {
        bed(centre-halfWidth,centre+halfWidth,bottom,spring,depth,tint);
        // The two arch segments each rise from a vertical jamb to a shared apex.
        let last=halfWidth, y=spring;
        for (const [fraction,width] of [[.36,.90],[.68,.59],[1,0]]) {
          const next=spring+(top-spring)*fraction, w=halfWidth*width;
          solid.quad(at(centre-last,y,depth),at(centre+last,y,depth),
            at(centre+w,next,depth),at(centre-w,next,depth),tint);
          last=w; y=next;
        }
      }
      pointedWindow(half,sill,peak,.05,archStone);
      pointedWindow(half*.80,sill+.15,peak-.3,.07,archGlass);
      bed(centre-.054/length,centre+.054/length,sill,spring+.30*(peak-spring),.09,archStone);
    }
  }
}

export function hengfuSpire(batch,ring,eaves,top,color) {
  const x=ring.reduce((sum,p)=>sum+p[0],0)/ring.length, z=ring.reduce((sum,p)=>sum+p[1],0)/ring.length;
  const inset = [x,top,z];
  for (let i=0; i<ring.length; i++) {
    const [ax,az]=ring[i], [bx,bz]=ring[(i+1)%ring.length];
    batch.tri([ax,eaves,az],[bx,eaves,bz],inset,color);
  }
  return [x,z];
}

export function hengfuIndex(data) {
  const blocks = corridorIndex(data);
  const replaced = new Set(data.replacedCrowns.map(p => key(...p)));
  const tiles = new Map();
  for (const tree of data.crowns) {
    const k = key(Math.floor(tree[0]/tileSize), Math.floor(tree[1]/tileSize));
    if (!tiles.has(k)) tiles.set(k, []);
    tiles.get(k).push(tree);
  }
  return {
    ...blocks,
    crowns(original, tileX, tileZ) {
      const additions = tileX === undefined ? data.crowns : tiles.get(key(tileX,tileZ)) ?? [];
      const kept = original.filter(([x,z]) => !replaced.has(key(x,z)));
      return kept.concat(additions);
    },
  };
}

// Each displacement is in decimetres, relative to the previous vertex. Rings
// restart at the tile origin, including every separate courtyard.
export function decodeWukangBuildings(data, tileX, tileZ) {
  function ring(coordinates) {
    let x = tileX * tileSize * 10, z = tileZ * tileSize * 10;
    const result = [];
    for (let i = 0; i < coordinates.length; i += 2) {
      x += coordinates[i];
      z += coordinates[i+1];
      result.push([x/10,z/10]);
    }
    return result;
  }
  const ids = new Set(data.remove);
  const rows = data.rows.map(([id,height,base,style,rings,info]) => {
    ids.add(id);
    return wukangRow([height,ring(rings[0]),base,style,rings.slice(1).map(ring),id,{...info,hengfu:true,corridor:true}]);
  });
  return {rows,ids};
}

export function wukangBuildingStream(base, readTile, manifest=districtTiles) {
  const cache = new Map(), loading = new Map();
  const covered = Object.entries(manifest).map(([cell,revision]) => {
    const [x,z] = cell.split('_').map(Number);
    return {cell,revision,x,z};
  });
  function request(x,z) {
    const cell = x+'_'+z, revision = manifest[cell];
    if (!revision) return null;
    if (cache.has(cell)) {
      const tile = cache.get(cell);
      cache.delete(cell);
      cache.set(cell,tile);
      return tile;
    }
    if (!loading.has(cell)) {
      const pending = readTile(cell+'.'+revision+'.json.gz').then(data => {
        const tile = decodeWukangBuildings(data,x,z);
        cache.set(cell,tile);
        if (cache.size > 12) cache.delete(cache.keys().next().value);
        return tile;
      }).finally(() => loading.delete(cell));
      loading.set(cell,pending);
    }
    return loading.get(cell);
  }
  return {
    ...base,
    async tileRows(original,x,z) {
      const kept = base.tileRows(original,x,z);
      const tile = await request(x,z);
      return tile ? kept.filter(row => !tile.ids.has(row[5])).concat(tile.rows) : kept;
    },
    async nativeRows(original,bounds) {
      const city = base.nativeRows(original,bounds);
      const [left,top,right,bottom] = bounds;
      const visible = covered.filter(({x,z}) => x*tileSize <= right+800 && (x+1)*tileSize >= left-800
        && z*tileSize <= bottom+800 && (z+1)*tileSize >= top-800);
      if (!visible.length) return city;
      const tiles = await Promise.all(visible.map(({x,z}) => request(x,z)));
      const ids = new Set(tiles.flatMap(tile => [...tile.ids]));
      const nativeIds = new Set(city.buildings.map(row => Math.abs(row[5])));
      const buildings = city.buildings.filter(row => !ids.has(row[5]) && !ids.has(-row[5]));
      const buildingTags = {...city.buildingTags};
      for (const {rows} of tiles) for (const [h,ring,base,style,holes,id,tags] of rows) {
        const [x,z] = ring[0];
        if ((x < left-800 || x > right+800 || z < top-800 || z > bottom+800) && !nativeIds.has(Math.abs(id))) continue;
        // A cut shell can have multiple fragments under one source ID, each
        // with different shop-facing walls. Keep the fragment's own tags.
        buildings.push([h,base,ring,style,holes,id,0,tags]);
        buildingTags[id] = tags;
      }
      return {...city,buildings,buildingTags};
    },
  };
}

function readBlocks(name) {
  return fetch(mapAsset('assets/streets/hengfu/'+name+'.json.gz')).then(response => {
    if (!response.ok) throw Error('衡复街区建筑未能载入');
    return mapTileJSON(response, true);
  });
}

let extra, pending;
export function loadHuashanBlocks() {
  return extra ??= readBlocks('huashan-blocks').catch(error => {extra=null; throw error;});
}
export function loadHengfu() {
  return pending ??= Promise.all([readBlocks('blocks'),loadHuashanBlocks()]).then(([data,extension]) =>
    wukangBuildingStream(hengfuIndex({...data, rows:[...data.rows,...extension.rows],
      suppressed:[...data.suppressed,...extension.suppressed], crowns:[...data.crowns,...westRoadTrees,...plazaTrees]}), async file => {
    const response = await fetch(mapAsset('assets/streets/hengfu/buildings/'+file));
    if (!response.ok) throw Error('武康大楼周边建筑未能载入');
    return mapTileJSON(response,true);
  })).catch(error => {pending = null; throw error;});
}
