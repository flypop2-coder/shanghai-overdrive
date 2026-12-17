"""Fit the four photographed outfits to the registered male/female body surfaces.

Run with python3 tools/build_driver_cloth_fit.py (NumPy). Geometry stays indexed
exactly like the shipped GLBs so their photo UVs, hand targets and LODs survive.
"""
import base64
import json
from pathlib import Path

import numpy as np
from build_driver_fitted import game_scan

ROOT = Path(__file__).resolve().parents[1]
CHAINS = [
    ('Hips', 'Spine', 'Chest', 'Neck'),
    ('LeftFoot', 'LeftLowerLeg', 'LeftUpperLeg'),
    ('RightFoot', 'RightLowerLeg', 'RightUpperLeg'),
    ('LeftHand', 'LeftLowerArm', 'LeftUpperArm'),
    ('RightHand', 'RightLowerArm', 'RightUpperArm'),
]


def unpack(raw, key, dtype, columns):
    return np.frombuffer(base64.b64decode(raw[key]), dtype=dtype).reshape(-1, columns)


def parts(weights):
    return np.column_stack([weights[:, :5].sum(1), weights[:, 11:14].sum(1), weights[:, 14:].sum(1),
                            weights[:, 5:8].sum(1), weights[:, 8:11].sum(1)])


def smooth(x, a, b):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def radial(points, joints, chain):
    markers = np.array([joints[k] for k in chain])
    levels = markers[:, 1]
    y = points[:, 1]
    t = np.interp(y, levels, np.arange(len(chain), dtype=float))
    t += np.minimum(0, y-levels[0])/(levels[1]-levels[0])
    t += np.maximum(0, y-levels[-1])/(levels[-1]-levels[-2])
    center = np.column_stack([np.interp(y, levels, markers[:, c]) for c in (0, 2)])
    offset = points[:, [0, 2]] - center
    radius = np.linalg.norm(offset, axis=1)
    unit = offset / np.maximum(.0001, radius[:, None])
    # Coordinate distances are expressed in metres on the reference surface.
    return np.column_stack((t*(levels[-1]-levels[0])/(len(chain)-1), unit*.13)), unit, radius


def section_radius(samples, radii, queries):
    out = np.empty(len(queries))
    for start in range(0, len(queries), 96):
        batch = queries[start:start+96]
        dsq = np.sum((batch[:, None, :] - samples[None, :, :])**2, axis=2)
        ids = np.argpartition(dsq, 7, axis=1)[:, :8]
        w = 1 / (.000023 + np.take_along_axis(dsq, ids, axis=1))**1.5
        out[start:start+len(batch)] = np.sum(w*radii[ids], axis=1)/w.sum(axis=1)
    return out


def fit(scan, reference_scan, carrier):
    _, joints, photo, weights, _ = game_scan(scan)
    _, reference, _, _, _ = game_scan(reference_scan)
    skin = unpack(carrier, 'position', '<i2', 3)/16000
    ids = unpack(carrier, 'joints', 'u1', 4)
    sw = unpack(carrier, 'weights', 'u1', 4)/255
    bound = np.zeros((len(skin), 17))
    for k in range(4):
        np.add.at(bound, (np.arange(len(skin)), ids[:, k]), sw[:, k])
    target_parts, skin_parts = parts(weights), parts(bound)
    delta = np.zeros((len(photo), 2))
    for k, chain in enumerate(CHAINS):
        ref_uv, _, ref_r = radial(skin, reference, chain)
        uv, direction, radius = radial(photo, joints, chain)
        # Transfer longitudinal coordinates between each scan's actual joints.
        uv[:, 0] *= (reference[chain[-1]][1]-reference[chain[0]][1])/(joints[chain[-1]][1]-joints[chain[0]][1])
        donors = skin_parts[:, k] > .40
        active = target_parts[:, k] > .015
        ideal = section_radius(ref_uv[donors], ref_r[donors], uv[active])
        y = photo[active, 1]
        if k == 0:
            broad = (joints['LeftUpperArm'][0]-joints['RightUpperArm'][0])/(reference['LeftUpperArm'][0]-reference['RightUpperArm'][0])
            ideal *= np.hypot(direction[active, 0]*np.clip(broad,.88,1.13), direction[active, 1])
            freedom = smooth(y, joints['Hips'][1]-.12, joints['Hips'][1]+.015)*(1-smooth(y,joints['Neck'][1]-.105,joints['Neck'][1]-.024))
        else:
            freedom = smooth(y,joints[chain[0]][1]+(.105 if k<3 else .045),joints[chain[0]][1]+(.18 if k<3 else .11))
            freedom *= 1-smooth(y,joints[chain[-1]][1]-.058,joints[chain[-1]][1]+.014)
        # Close excess garment volume while retaining a little fabric ease and
        # photographic folds. The neckline, wrists and shoe join feather to zero.
        excess = np.clip(radius[active]-ideal-(.005 if k==0 else .0035), 0, .05)
        delta[active] -= direction[active]*((.83*freedom*excess*target_parts[active,k])[:,None])

    quantized = np.rint(delta*2000).clip(-127,127).astype('i1')
    moved = np.flatnonzero(np.any(quantized,axis=1))
    records = np.zeros(len(moved),dtype=[('vertex','<u2'),('dx','i1'),('dz','i1')])
    records['vertex'] = moved
    records['dx'],records['dz'] = quantized[moved].T
    # The waistband meets the registered blouse just below its waist seam.
    # Holding its pleats on the outline of the old shirt would leave a gap.
    uv,_,r = radial(skin,reference,CHAINS[0])
    hips=reference['Hips']; top=hips[1]+.055; angles=np.arange(48)*2*np.pi/48
    probe=np.column_stack((hips[0]+.1*np.cos(angles),np.full(len(angles),top),hips[2]+.1*np.sin(angles)))
    q,_,_=radial(probe,reference,CHAINS[0])
    torso=(skin_parts[:,0]>.64)&(np.abs(skin[:,1]-top)<.07)
    waist=section_radius(uv[torso],r[torso],q)
    return {'count':len(photo),'offsets':base64.b64encode(records.tobytes()).decode(),
            'waist':np.rint(10000*waist).astype(int).tolist()}


if __name__ == '__main__':
    body = json.loads((ROOT/'src/driver-fitted-panels.json').read_text())
    result = {}
    for gender, pair in [('male',('male-tee','male-vest')),('female',('cropped-trousers','tied-knit'))]:
        for scan in pair:
            result[scan] = fit(scan,pair[0],body[gender])
    (ROOT/'src/driver-cloth-fit.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
