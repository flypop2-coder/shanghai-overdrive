import {fetchRoadSurvey} from './map-tile-json.js';
let catalog;
const revision = typeof __LANDMARK_REVISION__ === 'undefined' ? '' : '?v=' + __LANDMARK_REVISION__;

// Both maps and the 3D stream use the same footprint owners and entrances.
export function landmarkCatalog() {
  return catalog ??= fetchRoadSurvey('assets/city-world/landmarks/catalog.json' + revision)
    .then(({entries}) => entries).catch(error => { catalog = null; throw error; });
}
