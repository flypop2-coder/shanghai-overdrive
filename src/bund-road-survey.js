import { crossingBed, pavementFootprint } from './bund-junctions.js';
import survey from '../tools/surveys/bund-road-markings.json' with { type: 'json' };
export const bundRoadSurveys = new Map(
  survey.roads.map((road) => [road.id, road]),
);
const footprints = new WeakMap();
export function bundFootprint(network) {
  if (!network?.roads) return null;
  if (footprints.has(network)) return footprints.get(network);
  const segments = [],
    crossings = [],
    beds = [],
    riverPavement = [];
  for (const {
    id,
    range,
    crosswalks,
    riverApproach,
  } of bundRoadSurveys.values()) {
    const road = network.roads.get(id);
    if (!road) continue;
    // Older junction tiles also contain pavement on the rebuilt median and curb.
    // Keep the sidewalks outside the photographed carriageway.
    if (riverApproach) {
      for (let i = 1; i < riverApproach.rows.length; i++) {
        const a = riverApproach.rows[i - 1],
          b = riverApproach.rows[i];
        const edge = (r, u) => {
          const p = road.at(r.s, u);
          return [p.x, p.y, p.z];
        };
        riverPavement.push(
          pavementFootprint([
            edge(a, a.left),
            edge(a, a.right),
            edge(b, b.right),
            edge(b, b.left),
          ]),
        );
      }
    }
    for (const crossing of crosswalks) {
      beds.push(crossingBed(network, road, crossing));
      const corners = crossing.corners.map(([s, u]) => road.at(s, u));
      crossings.push([
        Math.min(...corners.map((p) => p.x)) - 1,
        Math.min(...corners.map((p) => p.z)) - 1,
        Math.max(...corners.map((p) => p.x)) + 1,
        Math.max(...corners.map((p) => p.z)) + 1,
      ]);
    }
    for (let s = range[0]; s < range[1] - 0.001; s += 8) {
      const end = Math.min(s + 8, range[1], road.length);
      const p = road.point(s),
        q = road.point(end);
      const dx = q.x - p.x,
        dz = q.z - p.z,
        length = Math.hypot(dx, dz);
      if (length < 0.001) continue;
      const mid = (s + end) / 2,
        [l, r] = road.roadEdges(mid),
        other = road.parallelSection(mid);
      segments.push({
        x: p.x,
        z: p.z,
        y: p.y,
        dy: q.y - p.y,
        tx: dx / length,
        tz: dz / length,
        length,
        left: Math.min(l, other?.left ?? l),
        right: Math.max(r, other?.right ?? r),
      });
    }
  }
  const east = segments.map((p) => p.x),
    south = segments.map((p) => p.z);
  const bounds = [
    Math.min(...east) - 50,
    Math.min(...south) - 50,
    Math.max(...east) + 50,
    Math.max(...south) + 50,
  ];
  const area = {
    beds,
    riverPavement,
    pavement: beds.flatMap((b) => [b, ...b.links]),
    contains(x, z, margin = 1, y) {
      if (x < bounds[0] || z < bounds[1] || x > bounds[2] || z > bounds[3])
        return false;
      return segments.some((seg) => {
        const dx = x - seg.x,
          dz = z - seg.z;
        const along = dx * seg.tx + dz * seg.tz,
          side = dz * seg.tx - dx * seg.tz;
        return (
          along >= -margin &&
          along <= seg.length + margin &&
          side >= seg.left - margin &&
          side <= seg.right + margin &&
          (y === undefined ||
            Math.abs(y - seg.y - (seg.dy * along) / seg.length) < 0.3)
        );
      });
    },
    hasCrossing(x, z) {
      return (
        this.contains(x, z, 1.5) ||
        crossings.some(([l, n, r, s]) => x >= l && z >= n && x <= r && z <= s)
      );
    },
    distanceFromBounds(x, z) {
      return Math.hypot(
        Math.max(0, bounds[0] - x, x - bounds[2]),
        Math.max(0, bounds[1] - z, z - bounds[3]),
      );
    },
    visibleFrom(course) {
      return (
        !course ||
        course.points.some(([x, z]) =>
          segments.some((p) => Math.hypot(x - p.x, z - p.z) < 2400),
        )
      );
    },
  };
  footprints.set(network, area);
  return area;
}

// Store each surveyed transverse crossing once; the narrow strips on the
// sidewalk use this description to meet the paint at the actual kerb.
export function bundKerbCrossings(course, objects) {
  const spec = bundRoadSurveys.get(course.id);
  if (!spec) return objects;
  const [start, end] = spec.range;
  const placed = objects.filter(
    (o) => o[0] !== 'crossing' || !(o[6] & 2) || o[8] < start || o[8] > end,
  );
  const surfaceCrossings = course.data.carriageway?.southBundMarkings?.crosswalks.filter(c => c.direction === 1) ?? [];
  for (const crossing of [...spec.crosswalks, ...surfaceCrossings]) {
    if (crossing.axis === 'side-street') continue;
    const [a, b, c, d] = crossing.corners;
    const left = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2],
      right = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
    const skew = (right[0] - left[0]) / (right[1] - left[1]);
    const station = left[0] - skew * left[1];
    if (!Number.isFinite(station)) continue;
    const p = course.at(station);
    const edges = course.roadEdges(station),
      outer = course.parallelSection(station);
    const limits = [
      Math.min(edges[0], outer?.left ?? edges[0]),
      Math.max(edges[1], outer?.right ?? edges[1]),
    ];
    const sides = [-1, 1].filter(
      (side, i) =>
        Math.min(
          Math.abs(left[1] - limits[i]),
          Math.abs(right[1] - limits[i]),
        ) < 3,
    );
    placed.push([
      'crossing',
      p.x,
      p.z,
      Math.atan2(p.tx, p.tz),
      crossing.id ?? crossing.street,
      '',
      2,
      0,
      station,
      { surveyKerb: true, skew, sides },
    ]);
  }
  return placed;
}

function laneSectionIndex(spec, s) {
  if (!spec || s < spec.range[0] || s > spec.range[1]) return -1;
  const rows = spec.laneSections;
  if (!rows?.length || s < rows[0].s) return -1;
  let lo = 0,
    hi = rows.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (rows[mid].s <= s) lo = mid;
    else hi = mid;
  }
  return lo;
}

export function bundLaneSection(spec, s) {
  const i = laneSectionIndex(spec, s);
  return i < 0 ? null : spec.laneSections[i];
}

export function bundLaneCenter(spec, s, reverse, index) {
  const i = laneSectionIndex(spec, s);
  if (i < 0) return null;
  const section = spec.laneSections[i];
  let key = reverse ? 'opposingCenters' : 'forwardCenters';
  if (reverse && !section.opposing) key = 'parallelOpposingCenters';
  const centers = section[key];
  if (!centers?.length) return null;
  const j = reverse
    ? index % centers.length
    : centers.length - 1 - (index % centers.length);
  const next = spec.laneSections[i + 1];
  if (!next || next[key]?.length !== centers.length) return centers[j];
  const t = (s - section.s) / (next.s - section.s);
  return centers[j] + (next[key][j] - centers[j]) * t;
}

// The river-side approach has its own carriageway. In the middle of each
// junction, lane centres describe drivable paths through the unpainted asphalt.
export function riverSection(rows, s) {
  if (!rows || s < rows[0].s || s > rows.at(-1).s) return null;
  let lo = 0,
    hi = rows.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (rows[mid].s <= s) lo = mid;
    else hi = mid;
  }
  const a = rows[lo],
    b = rows[lo + 1] ?? a;
  const t = b === a ? 0 : (s - a.s) / (b.s - a.s);
  const blend = (v, w) => v + (w - v) * t;
  // At a junction the two through lanes continue across the stop line. Extra
  // turn lanes terminate there instead of forcing the through paths sideways.
  const centers = a.centers.map((u, i) => blend(u, b.centers[i] ?? u));
  return {
    left: blend(a.left, b.left),
    right: blend(a.right, b.right),
    lanes: centers.length,
    centers,
    open: a.open,
    median: a.median ?? 1,
    surveyed: true,
  };
}
