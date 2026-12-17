import placements from './pier-clearance.json' with {type:'json'};

// Both scene builders lay out nominal piers at regular chainages. Keep clear
// positions and only look up the supports whose footprint intrudes on a lane.
export function clearPierPoint(road, s, original, bund=false) {
  const station=placements[road.id+(bund?'@bund':'')]?.[s];
  if (station===undefined) return original;
  if (station===null) return null;
  return Array.isArray(station) ? road.at(station[0],station[1]) : road.at(station);
}

// A chunk owns [start,end). Work from global stations even when the first
// surface knot is a fractional paint boundary or a connector starts mid-span.
export function* pierStations(start,end) {
  for(let s=Math.ceil(start/36)*36; s<end; s+=36) yield s;
}
