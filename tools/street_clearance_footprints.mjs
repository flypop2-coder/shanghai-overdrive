// Use exactly the rendered wall rings, including passage roofs with vehicle clearance.
import { readFileSync } from 'node:fs';
import { streetBuildingRows, hasStreetSoffit } from '../src/drivable-clearance.js';

const rows=JSON.parse(readFileSync(0,'utf8'));
const shells=streetBuildingRows(rows,true).filter(row =>
  row[2]<2.9 && !hasStreetSoffit(row[5],row[1],row[2],row[4]) && row[1].length>=3);
process.stdout.write(JSON.stringify(shells.map(row=>[row[1],row[4]])));
