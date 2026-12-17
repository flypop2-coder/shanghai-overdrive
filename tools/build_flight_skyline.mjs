// A low-cost aerial silhouette from the same tiled footprints and heights as
// the near city. Triangulate courtyards at build time, in metres in map space.
import { readFile, writeFile } from 'node:fs/promises';
import { decodeBlock, blockName } from '../src/modern-blocks.js';
import { gzipSync, gunzipSync } from 'node:zlib';
import { streetBuildingRows } from '../src/drivable-clearance.js';
import { ShapeUtils, Vector2 } from 'three';

export async function buildFlightSkyline() {
  const root='dist/assets/city-world/', dir=root+'tiles/';
  const {tiles,size}=JSON.parse(await readFile(dir+'index.json'));
  const {entries}=JSON.parse(await readFile(root+'landmarks/catalog.json'));
  const owned=new Set(entries.flatMap(e=>[...(e.replaceIds??[]),...(e.surveyIds??[])]).map(id=>
    typeof id==='string' && /^[wr]\d+$/.test(id) ? Number(id.slice(1))*(id[0]==='r'?-1:1) : Number(id)));
  const chunks=[];
  const blocks=JSON.parse(gunzipSync(await readFile(root+'blocks/index.json.gz')));
  const [west,north,east,south]=blocks.extent;
  const groups=new Map();
  for (const tile of [...tiles,...blocks.tiles]) {
    const [x,z]=tile;
    let buildings;
    if(tile.length===2) {
      buildings=JSON.parse(await readFile(dir+x+'_'+z+'.json')).b;
    }else{
      if(x*size<west || z*size<north || (x+1)*size>east || (z+1)*size>south)continue;
      const file=blockName(blocks,x,z);
      if(!groups.has(file))groups.set(file,gunzipSync(await readFile(root+'blocks/'+file)));
      buildings=decodeBlock(groups.get(file),blocks,tile);
    }
    const vertices=[],shade=[];
    function vertex(p,y,value) {
      vertices.push(Math.round((p.x-x*size)*2),Math.round(y*2),Math.round((p.y-z*size)*2));
      shade.push(value);
    }
    for (const [top,ring,base,style,holes,id] of streetBuildingRows(buildings,true)) {
      if (top-base<30 || owned.has(id)) continue;
      const loops=[ring,...holes].map(path=>path.map(([px,pz])=>new Vector2(px,pz)));
      const triangles=ShapeUtils.triangulateShape(loops[0],loops.slice(1));
      const points=loops.flat();
      const tint=style===1?1:style===2?2:0;
      for (const face of triangles) for (const k of face) vertex(points[k],top,24+tint);
      for (const loop of loops) for (let i=0;i<loop.length;i++) {
        const a=loop[i],b=loop[(i+1)%loop.length],dx=b.x-a.x,dz=b.y-a.y;
        const length=Math.hypot(dx,dz);
        if (!length) continue;
        const light=Math.round((.5+.5*(.75*dz-.66*dx)/length)*7);
        const value=tint*8+light;
        vertex(a,base,value);vertex(a,top,value);vertex(b,top,value);
        vertex(a,base,value);vertex(b,top,value);vertex(b,base,value);
      }
    }
    if (!shade.length) continue;
    const header=Buffer.alloc(8);
    header.writeInt16LE(x);header.writeInt16LE(z,2);header.writeUInt32LE(shade.length,4);
    const positions=Buffer.alloc(vertices.length*2);
    for (let i=0;i<vertices.length;i++) positions.writeInt16LE(vertices[i],2*i);
    chunks.push(header,positions,Buffer.from(shade));
    if (shade.length%2) chunks.push(Buffer.alloc(1));
  }
  const header=Buffer.alloc(4);header.writeUInt32LE(size);
  await writeFile(root+'flight-skyline.bin.gz',gzipSync(Buffer.concat([header,...chunks]),{level:9}));
}
