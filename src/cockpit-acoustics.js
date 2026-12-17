import { additions } from './fleet.js';

const exposedRiders = new Set(additions.filter(car => car.twoWheeler).map(car => car.id));

// Normalized cabin-mix weights for the game. The 918 is modelled with its
// roof panels out; the Vitesse has its glazed roof fitted and the X2 has a canopy.
export function cockpitSeal(modelId, aperture = 0) {
  if (exposedRiders.has(modelId)) return 0;
  const roofClosed = modelId === 'p918' ? 0.26 : 1;
  const open = Math.max(0, Math.min(1, aperture));
  // The displayed door swings or lifts through an angle. Its projected opening
  // grows early in that travel. The remaining bodywork still screens the driver.
  return roofClosed * (1 - 0.85 * Math.sin(open * Math.PI / 2));
}
