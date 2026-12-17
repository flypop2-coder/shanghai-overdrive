import {liftHall,transferLevel,lobbyLevel,stageLevel} from './magnolia-site.js';
import { bundParkingWalls } from './bund-parking.js';
import { addBuildingWalls } from './walk-surfaces.js';

export const isSurveyedBuilding = (entry) =>
  entry.kind === 'pudong-residence' || entry.kind === 'hongkou-landmark' || entry.kind === 'huangpu-landmark' || entry.kind === 'yanan-landmark';

// Install surveyed exteriors once per scene, including the real height above
// the podium. The world tiles can then release their old, low roof estimates.
export function addSurveyedWalls(acoustics, entries) {
  const owners = new Set();
  for (const entry of entries) {
    // Campus exteriors use the surveyed heights when their neighbourhood mounts.
    if (entry.kind === 'fengxian-campus') {
      for (const id of entry.replaceIds) owners.add(id);
      continue;
    }
    if (!isSurveyedBuilding(entry) && entry.kind !== 'airport-terminal' && entry.kind !== 'hengfu-landmark' && entry.kind !== 'huashan-frontage' && !(entry.kind === 'bund-public-space' && entry.walls?.length)) continue;
    for (const id of entry.replaceIds) owners.add(id);
    for (const [base, top, ring, holes] of entry.walls) {
      if (entry.id === 'sinar-mas-plaza' && top === stageLevel) {
        // Retain the full exterior and roof height in the survey. Only
        // release the public transfer room and the walkable crown.
        addBuildingWalls(acoustics, ring, holes, base, transferLevel - .12);
        addBuildingWalls(acoustics, ring, [liftHall.rect(-12,-9,12,9)], transferLevel - .12, transferLevel + 3.72);
        addBuildingWalls(acoustics, ring, holes, transferLevel + 3.72, lobbyLevel - .12);
      } else addBuildingWalls(acoustics, ring, holes, base, top);
    }
  }
  if (entries.some(e => e.id === 'bund-parking')) {
    for (const [base,top,ring,holes] of bundParkingWalls)
      addBuildingWalls(acoustics,ring,holes,base,top,undefined,'slab');
  }
  return owners;
}
