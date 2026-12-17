// These OSM area and centre-line ways now share the georeferenced pedestrian pavement.
const owned = new Set([160023915,160023918,160023919,900252576,160895400,27041875,177993351,226657316,1196714602]);
export const nanjingPavingWay = id => owned.has(id);
