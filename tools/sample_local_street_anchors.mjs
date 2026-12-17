// Resolve OSM junctions against the game's smoothed, grade-aware 23 published routes.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Course } from '../src/course.js';
import { CityNetwork } from '../src/city-network.js';

const [assets, input, output] = process.argv.slice(2);
const data = (file) => JSON.parse(readFileSync(join(assets, file), 'utf8'));
const catalog = data('routes/catalog.json');
const network = new CityNetwork(
  catalog.map(
    ({ id }) =>
      new Course({
        ...data(
          id === 'bund-lujiazui'
            ? 'track.json'
            : 'routes/' + id + '/track.json',
        ),
        id,
      }),
  ),
  catalog,
  data('city-world/network.json'),
);
const final = [];
for (const [osm, id, rawS, x, z] of JSON.parse(readFileSync(input, 'utf8'))) {
  const road = network.roads.get(id);
  if (!road) continue;
  let nearest = Infinity,
    station;
  for (
    let i = Math.max(0, Math.floor((rawS + 72) / road.step));
    i < road.samples.length - 1;
    i++
  ) {
    const s = i * road.step - 90;
    if (s > rawS + 18 || s >= road.length) break;
    const a = road.samples[i],
      b = road.samples[i + 1],
      dx = b.x - a.x,
      dz = b.z - a.z;
    const t = Math.max(
      0,
      Math.min(
        1,
        (road.length - s) / road.step,
        ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1),
      ),
    );
    const gap = Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
    if (s + t * road.step >= 0 && gap < nearest) {
      nearest = gap;
      station = s + t * road.step;
    }
  }
  const storedStation = Math.round(station * 10) / 10;
  if (
    nearest > 2.75 ||
    !Number.isFinite(storedStation) ||
    [storedStation - 1, storedStation, storedStation + 1].some((s) =>
      road.inUnderpass(s),
    )
  )
    continue;
  const at = road.point(station);
  if (at.y < -0.22 || at.y > 1.12) continue;
  // No new public-car openings in the documented pedestrian-only quay at North Suzhou Road.
  final.push([
    osm,
    id,
    Math.round(station * 10),
    Math.round(at.y * 100),
    Math.round(nearest * 100),
  ]);
}
writeFileSync(output, JSON.stringify(final));
