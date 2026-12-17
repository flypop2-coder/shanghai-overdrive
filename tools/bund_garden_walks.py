"""Rebuild the two Bund crowd itineraries adjacent to the lower planting islands."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile

import numpy as np


# Measured adjustments from the archived walking line in metres perpendicular
# to the surveyed bank. A positive value is toward Zhongshan East 1st Road.
# Gaps between these runs keep the entire continuous, original path through the
# public plazas, at street crossings outside the planting, and at the entrances.
STREET = (
    ((-1602, 0), (-1595, .05), (-1590, .12), (-1586, .08),
     (-1579, .06), (-1572, .04), (-1565, 0)),
    ((-1526, 0), (-1514, .09), (-1490, .12), (-1432, .07), (-1392, .08), (-1380, 0)),
    ((-1192, 0), (-1177, .09), (-1146, .09), (-1102, .06), (-1090, 0)),
)
PROMENADE = (
    ((-1547, 0), (-1538, -3.2), (-1531, -7.5), (-1524, -8.4), (-1512, -8.0),
     (-1494, -7.2), (-1482, -7.0), (-1465, -7.3), (-1456.5, -6.1),
     (-1445, -6.1), (-1437, -4.35), (-1427, -4.50), (-1412, -5.8),
     (-1400, -5.5), (-1388, -4.2), (-1373, 0)),
    ((-1245, 0), (-1237, -1.8), (-1227, -4.6), (-1213, -6.3),
     (-1203, -4.25), (-1198, -4.2), (-1185, -4.5), (-1173, -5.3), (-1160, -4.2), (-1142, -4.6),
     (-1131, -5.8), (-1113, -7.2), (-1098, -8.1), (-1084, -2.2), (-1076, 0)),
)


def arc(points):
    steps = np.diff(points[:, [0, 2]], axis=0)
    return np.r_[0, np.cumsum(np.linalg.norm(steps, axis=1))]


def terrace_crossings(bank, knot_z, path, length):
    # Intersect the bank normals with the baseline, so a move across the
    # promenade retains the correct road station, rather than snapping to a
    # nearest corner of the bank or interpolating in latitude alone.
    along = np.gradient(bank, axis=0)
    along /= np.linalg.norm(along, axis=1)[:, None]
    knots, normals = [], []
    for z in knot_z:
        point = np.array([np.interp(z, bank[:, 1], bank[:, 0]), z])
        tangent = np.array([np.interp(z, bank[:, 1], side) for side in along.T])
        tangent /= np.linalg.norm(tangent)
        plane = (path[:, [0, 2]] - point) @ tangent
        hits = np.flatnonzero((plane[:-1] < 0) & (plane[1:] >= 0))
        if len(hits) != 1:
            raise ValueError(f'Expected one path crossing at bank Z {z} but found {len(hits)}')
        i = hits[0]
        t = -plane[i] / (plane[i+1] - plane[i])
        knots.append(length[i] + t * (length[i+1] - length[i]))
        normals.append([-tangent[1], tangent[0]])
    return np.asarray(knots), np.asarray(normals)


def smooth_offsets(x, control, sample):
    # Monotone cubic Hermite interpolation. At each end the tangent matches
    # the unmodified pavement path, and at a local extremum it remains level.
    slopes = np.diff(control) / np.diff(x)
    tangents = np.zeros_like(control)
    for i, (a, b) in enumerate(zip(slopes, slopes[1:]), 1):
        if a*b > 0:
            tangents[i] = 2*a*b / (a+b)
    j = np.clip(np.searchsorted(x, sample, side='right') - 1, 0, len(x)-2)
    span = x[j+1] - x[j]
    t = (sample - x[j]) / span
    return ((2*t**3-3*t*t+1)*control[j] + (t**3-2*t*t+t)*span*tangents[j]
            + (-2*t**3+3*t*t)*control[j+1] + (t**3-t*t)*span*tangents[j+1])


def rebuild(base, runs, bank, ground):
    points = np.asarray(base['points'])
    original = arc(points)
    stretches = []
    samples = [original]
    for trace in runs:
        z, lateral = np.asarray(trace).T
        anchors, normals = terrace_crossings(bank, z, points, original)
        stretches.append((anchors, normals, lateral))
        # Keep the precise original grade breaks and seed station references.
        samples.extend((anchors, np.arange(anchors[0], anchors[-1], 1.5)))
    distance = np.unique(np.concatenate(samples))
    # Close samples round onto a single millimetre in the runtime file.
    # Always retain the existing vertex if such a pair occurs.
    for q in np.flatnonzero(np.diff(distance) < .002)[::-1]:
        drop = q+1 if distance[q] in original else q
        distance = np.delete(distance, drop)
    xyz = np.stack([np.interp(distance, original, axis) for axis in points.T], axis=1)
    moved = np.zeros(len(distance), dtype=bool)
    for anchors, normals, lateral in stretches:
        mask = (distance > anchors[0]) & (distance < anchors[-1])
        d = distance[mask]
        normal = np.stack([np.interp(d, anchors, axis) for axis in normals.T], axis=1)
        normal /= np.linalg.norm(normal, axis=1)[:, None]
        offset = smooth_offsets(anchors, lateral, d)
        if base['layer'] == 'sidewalk':
            # Where the surveyed baseline already bends tightly around a trunk
            # or signal post, retain its surveyed clearance on the street side.
            width = np.interp(d, original, base['widths'])
            offset *= (width/.43)**3
        shift = normal * offset[:, None]
        xyz[mask, 0] += shift[:, 0]
        xyz[mask, 2] += shift[:, 1]
        moved |= mask

    if base['layer'] == 'sidewalk':
        vertices = np.asarray(ground['vertices']).reshape(-1, 3)
        tri = vertices[np.asarray(ground['triangles']).reshape(-1, 3)]
        a = tri[:, 0]
        b = tri[:, 1] - a
        c = tri[:, 2] - a
        det = b[:, 0]*c[:, 2] - b[:, 2]*c[:, 0]
        valid = np.abs(det) > 1e-7
        for i in np.flatnonzero(moved):
            dx, dz = xyz[i, 0]-a[:, 0], xyz[i, 2]-a[:, 2]
            u = np.divide(dx*c[:, 2]-dz*c[:, 0], det, out=np.zeros_like(det), where=valid)
            v = np.divide(b[:, 0]*dz-b[:, 2]*dx, det, out=np.zeros_like(det), where=valid)
            hits = valid & (np.minimum.reduce([u, v, 1-u-v]) >= -1e-10)
            xyz[i, 1] = np.max((a[:, 1]+b[:, 1]*u+c[:, 1]*v)[hits]) if hits.any() else .53
    new_points = np.round(xyz, 4)
    new_arc = arc(new_points)
    return {**base, 'points': new_points.tolist(),
            'stations': np.round(np.interp(distance, original, base['stations']), 3).tolist(),
            'widths': np.round(np.interp(distance, original, base['widths']), 3).tolist(),
            'seeds': [[i, round(float(np.interp(lo, distance, new_arc)), 4),
                       round(float(np.interp(hi, distance, new_arc)), 4), start, end]
                      for i, lo, hi, start, end in base['seeds']]}


def update_walking_routes(root, output=None):
    directory = root/'dist/assets/routes/bund-lujiazui/people'
    current = directory/'walks.json'
    with ZipFile(directory/'walks-source.zip') as archive:
        baseline = json.loads(archive.read('source/final-walks.json'))['paths']
    data = json.loads(current.read_bytes())
    bank = np.asarray(json.loads((root/'dist/assets/shanghai/bund-observation-deck.json').read_bytes())['bank'])
    ground = json.loads((directory/'walk-ground.json').read_bytes())
    for i, runs in enumerate((STREET, PROMENADE)):
        if (baseline[i]['layer'], baseline[i]['station']) != (data['paths'][i]['layer'], data['paths'][i]['station']):
            raise ValueError(f'Bund pedestrian itinerary {i} changed identity')
        data['paths'][i] = rebuild(baseline[i], runs, bank, ground)
    dest = output or current
    content = (json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n').encode()
    if not dest.exists() or content != dest.read_bytes():
        dest.write_bytes(content)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--output', type=Path)
    update_walking_routes(Path(__file__).resolve().parents[1], cli.parse_args().output)
