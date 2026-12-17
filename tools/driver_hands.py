"""Form two independent steering-grip targets on the original photographed fingers."""
import base64
import heapq
import json
import struct
from pathlib import Path

import numpy as np


def smooth(lo, hi, x):
    t = np.clip((x-lo)/(hi-lo), 0, 1)
    return t*t*(3-2*t)


def unit(v):
    return v / np.linalg.norm(v)


def hand_targets(path: Path):
    data = path.read_bytes()
    json_length = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20:20+json_length])
    buffer = data[28+json_length:]
    primitive = gltf["meshes"][0]["primitives"][0]
    def attribute(accessor):
        info = gltf["accessors"][accessor]
        view = gltf["bufferViews"][info["bufferView"]]
        width = {"VEC3":3,"VEC4":4,"SCALAR":1}[info["type"]]
        dtype = {5126:"<f4",5123:"<u2",5121:"u1"}[info["componentType"]]
        offset = view.get("byteOffset",0) + info.get("byteOffset",0)
        return np.frombuffer(buffer,dtype=dtype,count=info["count"]*width,offset=offset).reshape(-1,width)
    attr = primitive["attributes"]
    pos, normal, joint, weight = [attribute(attr[n]) for n in ("POSITION","NORMAL","JOINTS_0","WEIGHTS_0")]
    triangles = attribute(primitive["indices"]).reshape(-1,3)
    nodes = gltf["nodes"]
    parent = {c:i for i,n in enumerate(nodes) for c in n.get("children",[])}
    hands = []
    for side, sign in [("Left",1),("Right",-1)]:
        j = next(i for i,n in enumerate(nodes) if n["name"] == side+"Hand")
        which = gltf["skins"][0]["joints"].index(j)
        wrist = np.zeros(3)
        while j is not None:
            wrist += nodes[j].get("translation",[0,0,0])
            j = parent.get(j)
        hand_weight = np.sum((joint == which)*weight, axis=1)
        ids = np.where(hand_weight>.01)[0]
        unique = pos[hand_weight>.65]
        tip = unique[unique[:,1] < unique[:,1].min()+.021].mean(axis=0)
        along = unit(tip-wrist)
        inside = np.array([-float(sign),0,0]); inside=unit(inside-along*(inside@along))
        across = unit(np.cross(along,inside)); across *= np.sign(across[2])
        basis = np.stack((along,inside,across),axis=1)
        local = (pos.astype(float)-wrist)@basis
        thumb_weights = thumb_web(ids,triangles,pos,local)
        delta = bytearray()
        for i in ids:
            u, _, lateral = local[i]
            if u <= .032:
                continue
            p, n = local[i].copy(), normal[i].astype(float) @ basis
            # Rotate skin about each actual phalange, distal to proximal. All
            # vertices on a bone turn rigidly; webs ease through the knuckles.
            def bend(axis, other, joint_at, depth, angle):
                a = angle
                c, s = np.cos(a), np.sin(a)
                x,y = p[axis]-joint_at,p[other]-depth
                p[axis],p[other] = joint_at+c*x-s*y, depth+s*x+c*y
                x,y = n[axis],n[other]
                n[axis],n[other] = c*x-s*y,s*x+c*y
            thumb = thumb_weights[i]
            fingers = 1-thumb
            if fingers:
                # Edges of the palm are staggered. The pinky has shorter links
                # than the middle finger, as measured on this scan.
                roots = np.interp(lateral,[-.029,-.012,.007,.024],[.095,.104,.108,.105])
                ends = np.interp(lateral,[-.029,-.012,.007,.024],[.170,.193,.205,.185])
                for fraction, rad in [(.73,.91),(.42,1.39),(0,.93)]:
                    hinge = roots + (ends-roots)*fraction
                    bend(0,1,hinge,-.005,rad*fingers*smooth(hinge-.011,hinge+.012,u))
                bend(0,1,.051,0,.085*fingers*smooth(.047,.093,u))
            if thumb:
                # The short opposing thumb folds diagonally over the rim. Its
                # web and thumb pad stay connected to the photographed palm.
                bend(0,1,.109,.006,.49*thumb*smooth(.10,.117,u))
                bend(0,2,.083,.033,-.61*thumb*smooth(.072,.095,u))
                bend(0,1,.050,.011,.49*thumb*smooth(.039,.077,u))
            dp=(p-local[i]) @ basis.T
            dn=n @ basis.T - normal[i]
            if np.linalg.norm(dp) + np.linalg.norm(dn) < .0001:
                continue
            values = np.rint(np.r_[dp*100000,dn*10000]).astype(int)
            delta.extend(struct.pack("<H6h",i,*values))
        hands.append({"fingers":np.round(along,5).tolist(),"palm":np.round(inside,5).tolist(),
                      "centre":np.round(.109*along + .026*inside,5).tolist(),
                      "delta":base64.b64encode(delta).decode()})
    return hands


def thumb_web(ids, triangles, pos, local):
    # Cutting the scan across the palm at 102 mm separates the actual thumb
    # mesh. Weld duplicate UV seams so the nail and pad receive the same curl.
    mask = set(int(i) for i in ids if local[i,0]>.102)
    vertices = {i:tuple(pos[i].round(5)) for i in mask}
    parent = {v:v for v in vertices.values()}
    def root(v):
        while parent[v] != v:
            parent[v] = parent[parent[v]]
            v = parent[v]
        return v
    for a,b,c in triangles:
        if a in mask and b in mask and c in mask:
            for x in (b,c):
                parent[root(vertices[x])] = root(vertices[a])
    pieces = {}
    for i,p in vertices.items():
        pieces.setdefault(root(p),[]).append(i)
    thumb = max((part for part in pieces.values() if len(part)>12),
                key=lambda part:local[part,2].mean())
    assert .09 < max(local[thumb,0]) < .164 and local[thumb,2].mean()>.020
    segment = set(thumb)
    hand = set(int(i) for i in ids)
    welded = {i:tuple(pos[i].round(5)) for i in hand}
    edges = {p:{} for p in welded.values()}
    for a,b,c in triangles:
        if a in hand and b in hand and c in hand:
            for i,j in [(a,b),(b,c),(a,c)]:
                x,y = welded[i],welded[j]
                length = float(np.linalg.norm(pos[i]-pos[j]))
                edges[x][y] = length
                edges[y][x] = length
    def distances(seed):
        known = {welded[i]:0. for i in seed}
        queue = [(0.,p) for p in known]; heapq.heapify(queue)
        while queue:
            cost, x = heapq.heappop(queue)
            if cost != known[x]: continue
            for y,step in edges[x].items():
                alt = cost+step
                if alt < known.get(y,np.inf):
                    known[y] = alt
                    heapq.heappush(queue,(alt,y))
        return known
    a,b = distances(segment), distances(mask-segment)
    weights = {}
    for i,p in welded.items():
        if p in a and p in b:
            weights[i] = smooth(-.023,.023,b[p]-a[p])
        elif i in mask:
            weights[i] = float(i in segment)
        else:
            weights[i] = smooth(.018,.038,local[i,2])
    return weights
