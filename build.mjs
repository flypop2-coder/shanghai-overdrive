import { build } from 'esbuild';
import { readFile, writeFile, readdir, unlink, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { revisedCars } from './src/fleet.js';
import { buildFlightSkyline } from './tools/build_flight_skyline.mjs';
import { buildHostedFiles } from './tools/build_hosted.mjs';

await buildFlightSkyline();
await copyFile('src/su7-video-controller.mjs','dist/assets/su7-video-controller.mjs');
const landmarkRevision = createHash('sha256')
  .update(await readFile('dist/assets/city-world/landmarks/catalog.json'))
  .digest('hex').slice(0, 12);
const routes = JSON.parse(await readFile('dist/assets/routes/catalog.json', 'utf8'));
const vessels = (await readdir('dist/assets/shanghai/vessels')).filter(file=>file.endsWith('.glb')).sort();
const mapFiles = [
  ...(await readdir('dist/assets/city-world/blocks')).filter(f=>f.endsWith('.gz')).sort().map(f=>'city-world/blocks/'+f),
  'shanghai/curtain-rays-4.bin.gz','shanghai/curtain-rays-8.bin.gz',
  'shanghai/avenue-wear-2048.bin.gz','shanghai/avenue-wear-4096.bin.gz',
  'shanghai/tower-frame.glb','shanghai/tower-frame-mobile.glb','shanghai/daylight-1024.bin.gz','shanghai/daylight-2048.bin.gz',
  'shanghai/map-west-day.webp','shanghai/map-west-night.webp',
  'city-world/flight-skyline.bin.gz','city-world/creek-shores.json.gz', ...vessels.map(file=>'shanghai/vessels/'+file),
  'streets/hengfu/blocks.json.gz','streets/hengfu/huashan-blocks.json.gz','streets/hengfu/show-layout.json','streets/hengfu/pavements.json.gz',
  'routes/pudong-airport/airfield.json','routes/pudong-airport/airfield-geometry.json.gz','routes/pudong-airport/south-survey.json',
  'routes/pudong-airport/ground-layout.json','routes/pudong-airport/airport-ground.webp','routes/pudong-airport/terminals.glb','routes/pudong-airport/aircraft/parking.json',
  'shanghai/sta-lianhua-campus.json', 'shanghai/fengxian-campus.json', 'shanghai/fengxian-canopy.json',
  'city-world/network.json', 'city-world/tiles/index.json', 'shanghai/districts.json', 'local-streets/network.json',
  'city-world/central-ground.json.gz', 'city-world/district-footways.json.gz', 'city-world/flight-water.json', 'shanghai/central-street-lamps.bin', 'shanghai/route-street-lamps.bin',
  'streets/street-materials.json', 'streets/minor-street-repairs.bin', 'routes/bund-lujiazui/people/walks.json',
  'shanghai/yanan/corridor.json.gz', 'streets/window-apertures.png', 'city-world/building-uses.json.gz',
  'streets/huaihai-interior-mask.webp', 'streets/worldbuild-facade-light.webp',
  ...routes.map(({ id }) => id === 'bund-lujiazui' ? 'track.json' : 'routes/' + id + '/track.json'),
];
const cityHash = createHash('sha256');
cityHash.update(await readFile('tools/build_hosted.mjs'));
for (const file of mapFiles) cityHash.update(await readFile('dist/assets/' + file));
const cityRevision = cityHash.digest('hex').slice(0, 12);
const riverSurvey = 'dist/assets/city-world/flight-water.json';
await writeFile(riverSurvey + '.gz', gzipSync(await readFile(riverSurvey), { level: 9 }));
const vehicleRevisions = {};
for (const id of revisedCars) {
  const base = 'dist/assets/';
  const hash = createHash('sha256');
  for (const file of ['models/' + id + '.glb', 'models/' + id + '.json', id + '-card.webp']) {
    hash.update(await readFile(base + file));
  }
  vehicleRevisions[id] = hash.digest('hex').slice(0, 12);
}
const worklet = await build({
  entryPoints: ['src/output-declick-worklet.js'],
  bundle: true, minify: true, format: 'esm', target: 'es2020',
  outdir: 'dist/js', entryNames: 'declick-[hash]', metafile: true,
});
const workletFile = Object.keys(worklet.metafile.outputs)[0];
const result = await build({
  entryPoints: ['src/main.js'],
  define: {
    __OUTPUT_GUARD_URL__: JSON.stringify(workletFile.slice('dist/'.length)),
    __LANDMARK_REVISION__: JSON.stringify(landmarkRevision),
    __CITY_MAP_REVISION__: JSON.stringify(cityRevision),
    __VEHICLE_REVISIONS__: JSON.stringify(vehicleRevisions),
  },
  bundle: true,
  splitting: true,
  charset: 'utf8',
  format: 'esm',
  minify: true,
  target: 'es2020',
  outdir: 'dist/js',
  entryNames: 'main',
  chunkNames: 'chunk-[hash]',
  metafile: true,
  logLevel: 'info',
});

// A deployment contains only the chunks referenced by the current build.
const outputs = new Set(
  [...Object.keys(result.metafile.outputs), workletFile].map((file) => resolve(file)),
);
for (const name of await readdir('dist/js')) {
  const path = resolve('dist/js', name);
  if (/^(chunk|declick)-[A-Z0-9]{8}\.js$/.test(name) && !outputs.has(path))
    await unlink(path);
}

// Mobile browsers can keep the old entry point when the same game address is reopened.
const htmlPath = 'dist/index.html';
const original = await readFile(htmlPath, 'utf8');
let html = original;
for (const asset of ['style.css', 'js/main.js']) {
  const digest = createHash('sha256')
    .update(await readFile(resolve('dist', asset)))
    .digest('hex')
    .slice(0, 12);
  const tag =
    asset === 'style.css'
      ? /href="style\.css(?:\?v=[a-f0-9]+)?"/
      : /src="js\/main\.js(?:\?v=[a-f0-9]+)?"/;
  const attr = asset === 'style.css' ? 'href' : 'src';
  html = html.replace(tag, attr + '="' + asset + '?v=' + digest + '"');
}
if (html !== original) await writeFile(htmlPath, html);

await buildHostedFiles();
