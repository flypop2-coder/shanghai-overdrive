// Send the exact game's frame, span widths and surveyed Bund lane counts to the
// offline junction builder. Positive offset points to the driver's right.
import fs from 'node:fs';
import path from 'node:path';
import { Course } from '../src/course.js';
import { routeIds } from '../src/campaign.js';
import { streetJunctions } from '../src/shanghai-streets.js';

const [assets, target, ...selected] = process.argv.slice(2);
const get = (file) => JSON.parse(fs.readFileSync(path.join(assets, file)));
fs.mkdirSync(target, { recursive: true });
for (const id of selected.length ? selected : routeIds) {
  const bund = id === 'bund-lujiazui';
  const data = get(bund ? 'track.json' : 'routes/' + id + '/track.json');
  const course = new Course({ ...data, id });
  const sections = bund && !data.carriageway
    ? streetJunctions(get('shanghai/districts.json'), course).sections
    : null;
  const records = [],
    widths = [];
  const end = Math.ceil((course.length + 132) / 3) * 3;
  for (let s = course.pavementStart; s <= end; s += 3) {
    const p = course.at(s),
      raw = sections?.get(s),
      [left, right] = course.roadEdges(s);
    const ground = bund ? p.y <= 0.85 && !course.inUnderpass(s) : course.section(s)[1] === 'street' && p.y <= 1.15;
    records.push([s, p.x, p.z, p.tx, p.tz, p.y, left, right, ground ? 1 : 0]);
    widths.push(raw ? [raw.lo, raw.hi] : null);
  }
  if (sections) {
    // Bridge short breaks in a carriageway survey at cross streets. Long
    // unmeasured stretches taper to the normal road, without a one-slice notch.
    let last = -1;
    for (let i = 0; i < widths.length; i++) {
      if (!widths[i]) continue;
      if (last >= 0 && i - last <= 18)
        for (let k = last + 1; k < i; k++) {
          const t = (k - last) / (i - last);
          widths[k] = widths[last].map((v, j) => v + (widths[i][j] - v) * t);
        }
      last = i;
    }
    const initial = widths.map((r) => r ?? [-8.25, 8.25]);
    records.forEach((row, i) => {
      for (let side = 0; side < 2; side++) {
        let sum = 0;
        for (let j = -6; j <= 6; j++) {
          sum +=
            (7 - Math.abs(j)) *
            initial[Math.max(0, Math.min(i + j, initial.length - 1))][side];
        }
        row[6 + side] = sum / 49;
      }
    });
  }
  fs.writeFileSync(
    path.join(target, id + '.json'),
    JSON.stringify(records.map((r) => r.map((n) => +n.toFixed(5)))),
  );
}
