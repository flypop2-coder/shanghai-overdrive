import placements from './survey-bridge-piers.json' with {type:'json'};

export function deckEdges(line, width) {
  const closed = line[0][0] === line.at(-1)[0] && line[0][1] === line.at(-1)[1];
  const normal = (a, b) => {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz) || 1;
    return [-dz / l, dx / l];
  };
  return line.map((p, i) => {
    const previous = i > 0 ? line[i - 1] : closed ? line.at(-2) : null;
    const next = i < line.length - 1 ? line[i + 1] : closed ? line[1] : null;
    const a = previous ? normal(previous, p) : normal(p, next),
      b = next ? normal(p, next) : a;
    const nx = a[0] + b[0],
      nz = a[1] + b[1],
      k = (width * 0.5) / Math.max(0.6, nx * b[0] + nz * b[1]);
    return [
      [p[0] + nx * k, p[1] + nz * k],
      [p[0] - nx * k, p[1] - nz * k],
    ];
  });
}

export function surveyPierFrame(line, lengths, height, station, lateral = 0) {
  let i = 1;
  while (i < line.length && (lengths[i] <= station || lengths[i] - lengths[i-1] < .12)) i++;
  if (i === line.length || station < lengths[i-1]) return;
  const a = line[i-1], b = line[i], len = lengths[i] - lengths[i-1];
  const dx = (b[0]-a[0])/len, dz = (b[1]-a[1])/len, d = station-lengths[i-1];
  return {x:a[0]+dx*d-dz*lateral, z:a[1]+dz*d+dx*lateral,
    y:height(i-1)+(height(i)-height(i-1))*d/len, segment:i};
}
export function* surveyPierFrames(id, line, lengths, height) {
  for (let s=0; s<lengths.at(-1); s+=25) {
    const target = placements[id]?.[s];
    if (target === null) continue;
    const frame = surveyPierFrame(line, lengths, height, target?.[0] ?? s, target?.[1] ?? 0);
    if (frame) yield frame;
  }
}
