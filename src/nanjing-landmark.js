import { addNanjingFrontages } from './nanjing-frontages.js';
import { addNanjingStreetDetail } from './nanjing-street-detail.js';

// Both use world coordinates, so they share the inverse translation and
// lifetime of the registered promenade in the race and streamed city.
export function addNanjingLandmarkFrontages(entry, group, night) {
  if (entry.id !== 'nanjing-promenade') return null;
  const frontages = addNanjingFrontages(group, night);
  frontages.group.position.set(-entry.position[0], -entry.position[1], -entry.position[2]);
  const street=addNanjingStreetDetail(frontages.group,entry);
  street.setNight(night);
  return {
    group:frontages.group,
    setNight(value){ frontages.setNight(value);street.setNight(value); },
    dispose(){ street.dispose();frontages.dispose(); },
  };
}
