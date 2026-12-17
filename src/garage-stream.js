import { garageWalls, northBundGarageSite as site } from './north-bund-garage-site.js';
import { spatialStream } from './scene-stream.js';
import { surfacesChanged } from './walk-surfaces.js';

// The race and the streamed city exchange scenes. Keep the same building and
// move only its physics/acoustics registration across that boundary.
export function garageStream(parent) {
  const key = site.id;
  let current,
    space,
    walls = [],
    night = false,
    nearby,
    retryAt = 0;
  function unregister() {
    for (const wall of walls) space.remove(wall);
    walls = [];
  }
  function register() {
    if (!space || !current) return;
    walls = garageWalls.map(w => space.add(w.ring,w.base,w.top,null,w.name === 'window' ? 'glass' : 'slab')).filter(Boolean);
  }
  const stream = spatialStream(async (_, wanted) => {
    const { loadGarageBuilding } = await import('./north-bund-garage.js');
    if (!wanted()) return null;
    const model = await loadGarageBuilding({ night, wanted });
    if (!model) return null;
    return {
      mount() {
        current = model;
        model.group.userData.cityLandmark = key;
        model.setNight(night);
        parent.add(model.group);
        surfacesChanged(parent);
        register();
      },
      close() {
        if (current === model) {
          unregister();
          current = null;
        }
        surfacesChanged(parent);
        model.group.removeFromParent();
        model.dispose();
      },
    };
  }, 1);
  function update(p) {
    const distance = Math.hypot(p.x - site.origin[0], p.z - site.origin[1]);
    const within = distance < 1500;
    if (nearby !== within || (within && !current && performance.now() >= retryAt)) {
      stream.set(within ? [{ key }] : []);
      retryAt = performance.now() + 3600;
    }
    nearby = within;
    return distance;
  }
  return {
    update,
    readyAt(p) {
      return update(p) < 125 ? stream.ready(key) : Promise.resolve(true);
    },
    setScene(next) {
      const nextSpace = next.userData.walls;
      if (nextSpace === space) return;
      unregister();
      space = nextSpace;
      register();
    },
    setNight(value) {
      night = value;
      current?.setNight(value);
    },
    close() {
      stream.close();
    },
  };
}
