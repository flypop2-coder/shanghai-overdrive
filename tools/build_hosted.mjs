import { execFileSync } from 'node:child_process';
import {transform} from 'esbuild';
import loadFlac from 'libflacjs';
import { Encoder } from 'libflacjs/lib/encoder.js';
import { exportFlacData } from 'libflacjs/lib/utils/flac-utils.js';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { constants as zlib, gzipSync, gunzipSync } from 'node:zlib';
import { unzipSync, zipSync, strToU8 } from 'three/addons/libs/fflate.module.js';

// Both FlightGear source releases include the same 5.7 MB facade atlas.
// The combined download supplies both sets of original sources and one atlas.
async function shareWorldbuildSource(stage) {
  const routes=join(stage,'assets/routes');
  const district='district-worldbuild-source.zip', local='published-buildings-source.zip';
  const precinct=join(routes,'xintiandi-jingan');
  const [common,original]=await Promise.all([join(routes,district),join(precinct,local)]
    .map(async path=>unzipSync(await readFile(path))));
  const atlas='atlas_facades.png';
  if (!Buffer.from(common[atlas]).equals(original[atlas])) return;
  const legacy={...original};
  delete legacy[atlas];
  const note='The original atlas_facades.png is shared by both Worldbuild releases.\n'+
    'In the combined source archive it is at the root. Copy it beside the Xintiandi rebuild script.\n'+
    'Combined download (relative to the Xintiandi credits page): ../'+district+'\n'+
    'SHA-256: '+createHash('sha256').update(original[atlas]).digest('hex')+'\n';
  legacy['SHARED-ATLAS.txt']=strToU8(note);
  for (const [name,bytes] of Object.entries(legacy)) common['xintiandi-jingan/'+name]=bytes;
  const options={level:6,mtime:new Date(2021,7,4)};
  await writeFile(join(routes,district),zipSync(common,options));
  // Existing direct links still deliver the precinct files and the atlas location.
  await writeFile(join(precinct,local),zipSync(legacy,options));
  for (const name of ['district-credits.html','published-buildings.json']) {
    const path=join(precinct,name);
    await writeFile(path,(await readFile(path,'utf8')).replaceAll(local,'../'+district));
  }
}

// A registered .gltf can address byte offsets in another model's complete GLB.
// Preserve those byte-addressed files, and keep direct user downloads as GLB.
async function packModels(stage) {
  const files = await readdir(stage, {recursive:true});
  const buffers = new Set(), linkedModels = new Set(), downloads = new Set();
  for (const file of files) {
    if (file.endsWith('.gltf') || file.endsWith('.glb')) {
      const bytes = await readFile(join(stage,file));
      const json = file.endsWith('.glb') ? bytes.subarray(20,20+bytes.readUInt32LE(12)) : bytes;
      const model = JSON.parse(json);
      for (const {uri} of model.buffers ?? []) {
        if (uri && !uri.startsWith('data:')) {
          linkedModels.add(file);
          buffers.add(join(dirname(file),uri));
        }
      }
    } else if (file.endsWith('.html')) {
      const html = await readFile(join(stage,file),'utf8');
      for (const [,url] of html.matchAll(/(?:href|src)\s*=\s*['"]([^'"#?]+\.glb)(?:[?#][^'"]*)?['"]/gi))
        downloads.add(join(dirname(file),url));
    }
  }
  const models = files.filter(f=>f.endsWith('.glb') && !buffers.has(f)).sort();
  // The small registration GLBs can themselves have external buffers.
  const standalone = models.filter(f=>!linkedModels.has(f));
  execFileSync(process.execPath,[fileURLToPath(new URL('./compress_circuit_models.mjs',import.meta.url)),
    ...standalone.map(f=>resolve(stage,f))]);

  const packed = [];
  for (const file of models) {
    // Static credit links and registered buffers keep their original paths.
    // The in-game vehicle credits, like the North Bund garage, decode the
    // packed file to a standalone GLB at download time.
    if (downloads.has(file) || file.startsWith('assets/models/') && linkedModels.has(file)) continue;
    const path=join(stage,file), source=await readFile(path), zipped=gzipSync(source,{level:9});
    if (source.length-zipped.length < 8192) continue;
    if (!source.equals(gunzipSync(zipped))) throw Error('Model did not round-trip: '+file);
    await writeFile(path+'.gz',zipped);
    await unlink(path);
    packed.push(file);
  }
  const index=join(stage,'index.html'), html=await readFile(index,'utf8');
  await writeFile(index,html.replace('</head>','<script id="packed-models" type="application/json">'+
    JSON.stringify(packed)+'</script></head>'));
}

// Hosted builds use the same lossless encoder even when no native FLAC
// binary is installed. STREAMINFO retains the MD5 of the original PCM.
async function encodeBank(flac,wav){
  let channels,bits,rate,pcm;
  for(let i=12;i+8<=wav.length;){
    const type=wav.toString('ascii',i,i+4),size=wav.readUInt32LE(i+4),offset=i+8;
    if(offset+size>wav.length)throw Error('Truncated engine bank');
    if(type==='fmt '){
      if(wav.readUInt16LE(offset)!==1)throw Error('Expected an integer PCM engine bank');
      channels=wav.readUInt16LE(offset+2);rate=wav.readUInt32LE(offset+4);bits=wav.readUInt16LE(offset+14);
    }else if(type==='data')pcm=wav.subarray(offset,offset+size);
    i=offset+size+(size&1);
  }
  if(!pcm || !channels || !rate || ![8,16,24].includes(bits))throw Error('Invalid engine bank');
  const width=bits/8,samples=new Int32Array(pcm.length/width);
  for(let i=0;i<samples.length;i++)samples[i]=bits===8?pcm[i]-128:pcm.readIntLE(i*width,width);
  const frames=samples.length/channels;
  const encoder=new Encoder(flac,{sampleRate:rate,channels,bitsPerSample:bits,compression:8,totalSamples:frames,verify:true});
  try{
    if(!encoder.initialized || !encoder.encode(samples,frames,true) || !encoder.encode())throw Error('Lossless FLAC verification failed');
    return await exportFlacData(encoder.rawData,encoder.metadata,false);
  }finally{encoder.destroy();}
}
async function packEngineRecordings(stage) {
  const flac=loadFlac('min');
  if(!flac.isReady())await new Promise(done=>flac.on('ready',done));
  const folder=join(stage,'assets/audio'), manifest=join(folder,'library.json');
  const library=JSON.parse(await readFile(manifest,'utf8'));
  for (const bank of Object.values(library)) {
    if (!bank.file?.endsWith('-bank.wav')) continue;
    const wav=join(folder,bank.file);
    bank.file=bank.file.replace(/\.wav$/,'.flac');
    await writeFile(join(folder,bank.file),await encodeBank(flac,await readFile(wav)));
    await unlink(wav);
  }
  await writeFile(manifest,JSON.stringify(library)+'\n');
  const index=join(stage,'index.html');
  await writeFile(index,(await readFile(index,'utf8')).replace('</head>','<meta name="engine-bank-format" content="flac"></head>'));
}

// Preserve editable city data and original source materials in the hosted build.
export async function buildHostedFiles() {
  await mkdir('.openai-local', { recursive: true });
  const stage = await mkdtemp('.openai-local/static-');
  try {
    await cp('dist', stage, { recursive: true, filter: path=>!path.endsWith('.DS_Store') });
    // Keep the source stylesheet legible. The hosting limit counts
    // uncompressed bytes, so also strip whitespace from deployed CSS.
    const style=join(stage,'style.css');
    const compact=await transform(await readFile(style,'utf8'),{loader:'css',minifyWhitespace:true});
    await writeFile(style,compact.code);
    // Runtime uses the gzipped survey. The editable JSON stays with its build tools.
    await unlink(join(stage, 'assets/city-world/flight-water.json'));
    // audio.js imports the complete spectrum as a JSON module at build time.
    // Keep the editable measurements in dist, not a second copy in the site.
    await unlink(join(stage, 'assets/audio/steady-orders.json'));
    // Local navigation and its map retain every OSM node. Ship the route
    // graph in gzip form so the larger Jing’an and Hongkou networks fit.
    const graphPath=join(stage,'assets/local-streets/network.json');
    const graphBytes=await readFile(graphPath);
    // Delta-heavy coordinate data benefits from suppressing short matches.
    // Keep one gzip stream per request, with the same bytes after inflation.
    const mapPacking={level:9,strategy:zlib.Z_FILTERED};
    const graphGzip=gzipSync(graphBytes,mapPacking);
    if(!graphBytes.equals(gunzipSync(graphGzip))) throw Error('Street graph did not round-trip');
    await writeFile(graphPath+'.gz',graphGzip);
    await unlink(graphPath);
    const page=join(stage,'index.html');
    await writeFile(page,(await readFile(page,'utf8')).replace('</head>','<meta name="street-network-encoding" content="gzip"></head>'));
    // Map surveys remain independently downloadable and use the same bytes as the editable source.
    const routeFiles = await readdir(join(stage,'assets/routes'), {recursive:true});
    const surveys = routeFiles.filter(file => /^[^/]+\/(city|junctions|canopy|track|cross-sections|roadside)\.json$/.test(file))
      .map(file => 'assets/routes/' + file);
    surveys.push('assets/routes/elevated-road-survey.json','assets/city.json','assets/track.json','assets/shanghai/districts.json','assets/shanghai/pudong-reflections.json','assets/shanghai/fengxian-canopy.json','assets/shanghai/pudong-landmarks.json','assets/city-world/network.json',
      'assets/city-world/landmarks/catalog.json','assets/routes/bund-lujiazui/people/walks.json',
      'assets/routes/bund-lujiazui/people/walk-ground.json','assets/streets/hengfu/show-layout.json',
      'assets/models/driver-motion.json','assets/routes/bund-lujiazui/people/gaits.json',
      'assets/shanghai/hongqiao/hongqiao-terminals.json',
      'assets/routes/bund-lujiazui/people/lod-indices.bin',
      'assets/shanghai/central-street-lamps.bin','assets/shanghai/route-street-lamps.bin');
    // Keep a byte-identical downloadable copy of the historic source
    // registers, using the same reversible packing as the road surveys.
    const registers=[
      'assets/routes/bund-lujiazui/parallel-carriageways.json',
      'assets/routes/yanan-central/authored-buildings-source.json',
      'assets/routes/yuyuan-changle-huashan/authored-buildings-source.json',
      'assets/routes/xintiandi-jingan/jingan-buildings-source.json',
      'assets/local-streets/survey.json',
      'assets/shanghai/lujiazui-references.json',
      // Keep architectural survey downloads byte-identical as the detailed
      // riverfront grows. Their links in sources.html are updated below.
      'assets/shanghai/huangpu/nanjing-promenade.json',
      'assets/shanghai/huangpu/nanjing-department-stores.json',
      'assets/shanghai/bund-observation-deck.json',
      'assets/shanghai/hongkou/sinar-mas-plaza.json',
      'assets/shanghai/hongkou/raffles-city-the-bund.json',
      'assets/shanghai/residences/tomson-riviera.json',
      'assets/shanghai/residences/poly-one56.json'
    ];
    surveys.push(...registers);
    for (const file of surveys) {
      const source = await readFile(join(stage,file));
      const zipped = gzipSync(source,{level:9});
      if (!source.equals(gunzipSync(zipped))) throw Error('Road survey did not round-trip: '+file);
      await writeFile(join(stage,file+'.gz'),zipped);
      await unlink(join(stage,file));
    }
    await writeFile(page,(await readFile(page,'utf8')).replace('</head>',
      '<script id="packed-road-surveys" type="application/json">'+JSON.stringify(surveys)+'</script></head>'));
    const credits=join(stage,'assets/shanghai/sources.html');
    await writeFile(credits,(await readFile(credits,'utf8')).replace('href="districts.json"','href="districts.json.gz"')
      .replaceAll('href="../routes/elevated-road-survey.json"','href="../routes/elevated-road-survey.json.gz"')
      .replaceAll('href="pudong-landmarks.json"','href="pudong-landmarks.json.gz"'));
    // Section surveys are also linked as source downloads from these
    // three pages. Keep those links usable in the packed site.
    for (const file of [credits,join(stage,'assets/routes/map-survey.html'),join(stage,'assets/routes/xintiandi-jingan/district-credits.html')]) {
      let html=(await readFile(file,'utf8')).replaceAll('cross-sections.json"', 'cross-sections.json.gz"');
      for(const entry of registers){
        const name=relative(dirname(file),join(stage,entry)).replaceAll('\\','/');
        html=html.replaceAll('href="'+name+'"','href="'+name+'.gz"');
      }
      await writeFile(file,html);
    }
    await packEngineRecordings(stage);
    // Strip only JSON whitespace from architectural metadata. Numeric
    // literals, provenance strings and download URLs remain byte-for-byte intact.
    const buildings=join(stage,'assets/shanghai');
    for(const file of (await readdir(buildings,{recursive:true})).filter(f=>f.endsWith('.json'))){
      const path=join(buildings,file),source=await readFile(path,'utf8');
      const compact=source.replace(/"(?:\\.|[^"\\])*"|[ \t\r\n]+/g,token=>token[0]==='"'?token:'');
      if(source.length-compact.length>256)await writeFile(path,compact+'\n');
    }
    await shareWorldbuildSource(stage);
    await packModels(stage);

    for (const path of ['street-map','city-world/tiles']) {
      const root=join(stage,'assets',path);
      const manifest=join(root,'index.json');
      const index=JSON.parse(await readFile(manifest,'utf8'));
      const levels=index.levels ?? [{id:'',tiles:index.tiles}];
      // Neighbouring minimap tiles share linework. Grouping adjacent tiles saves both
      // repeated geometry bytes and thousands of individual archive headers.
      // Dense 3-D tiles stream individually. Only neighbouring sparse tiles
      // share a request, capped at 32 KiB of uncompressed geometry.
      if (path === 'street-map') index.tileGroupSize=6;
      else index.sparseTileGroups=[];
      for (const {id,tiles} of levels) {
        const groups=new Map();
        for (const [x,z] of tiles) {
          const block=index.tileGroupSize ?? 2;
          const name='group-'+Math.floor(x/block)+'_'+Math.floor(z/block);
          if (!groups.has(name)) groups.set(name,[]);
          groups.get(name).push(x+'_'+z);
        }
        for (const [group,names] of groups) {
          const files=names.map(name=>join(root,id,name+'.json'));
          const rows=await Promise.all(files.map(file=>readFile(file)));
          const grouped=index.tileGroupSize || names.length>1 && rows.reduce((sum,row)=>sum+row.length,0)+128<=32768;
          const bundles=grouped ? [[group,Buffer.from('{'+names.map((name,i)=>JSON.stringify(name)+':'+rows[i]).join(',')+'}')]] :
            names.map((name,i)=>[name,rows[i]]);
          if (grouped && !index.tileGroupSize) index.sparseTileGroups.push(group.slice(6));
          for (const [key,source] of bundles) {
            const packed=gzipSync(source,mapPacking);
            if (!source.equals(gunzipSync(packed))) throw Error('Tile did not round-trip: '+key);
            await writeFile(join(root,id,key+'.json.gz'),packed);
          }
          await Promise.all(files.map(file=>unlink(file)));
        }
      }
      index.tileEncoding='gzip';
      await writeFile(manifest,JSON.stringify(index)+'\n');
    }
    // Preserve original numeric spellings, key order and string contents.
    // Only remove insignificant whitespace from the hosted JSON copies.
    for(const file of await readdir(join(stage,'assets'),{recursive:true})){
      if(!file.endsWith('.json'))continue;
      const path=join(stage,'assets',file),text=await readFile(path,'utf8');
      const packed=text.replace(/"(?:[^"\\]|\\.)*"|[ \t\n\r]+/g,t=>t[0]==='"'?t:'');
      if(text.length-packed.length>=512){
        if(JSON.stringify(JSON.parse(packed))!==JSON.stringify(JSON.parse(text)))throw Error('JSON mismatch '+file);
        await writeFile(path,packed);
      }
    }
    await rm('build', { recursive: true, force: true });
    await rename(stage, 'build');
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}
