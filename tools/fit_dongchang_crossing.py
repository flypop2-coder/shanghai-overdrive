"""Register the surveyed lanes east of the ferry, after fit_fucheng_sections.py.

The two long east-west OSM axes project onto a parking lane and a lawn.
Keep the original way/edge IDs, turn relations and boundaries to neighbouring
streets. The visual and driveable versions share the decimetre polylines.
The digitised intervals between paint observations are estimates.
"""
from itertools import pairwise
from fit_fucheng_sections import ASSETS, SURVEY, read, write

# Corrections in world decimetres. Only the two in-junction links at
# Dongchang / Puming move. There are no connections to elevated roads.
CORNERS = {602360666: [4097, -7336], 84489700: [4214, -7390]}
# Shanghai imagery 2024-26. The painted centre runs from approximately
# (455,-750.3) to (615,-785.7), with a short bend approaching Dongtai.
# Connect to the original junction nodes beyond each stop line.
INTERIOR = {
    12655537: [[6595,-8068],[6521,-8025],[6452,-7991],[6338,-7964],
               [6050,-7873],[5327,-7716],[4831,-7603],[4550,-7541]],
    1255166880: [[4550,-7465],[4831,-7527],[5327,-7640],[6050,-7797],
                 [6338,-7872],[6467,-7901],[6542,-7913],[6629,-7905]],
    47283775: [[4509,-6912],[4459,-7002],[4384,-7129]],
    47283776: [[4236,-7148],[4339,-7015],[4426,-6930],[4480,-6890]],
    # Preserve the graph vertices dropped by the district simplifier.
    164957801: [[3564,-9280],[3671,-8549],[3706,-8362],[3777,-8115],[3851,-7890],[3940,-7651]],
    10639415: [[4041,-7720],[3941,-7972],[3862,-8236],[3815,-8428],[3783,-8624],[3756,-8856]],
    961323188: [],
    961322853: [[3459,-6950],[3686,-7071],[3898,-7197]],
    961322852: [], 1126658994: [], 1126658996: [], 1126658995: [],
}
NEW = (12655537, 1255166880, 1126658995, 1126658996, 47283775, 47283776)


def deltas(points):
    return [v-u for a, b in pairwise(points) for u, v in zip(a, b)]


def apply():
    files = (ASSETS/'local-streets/network.json', SURVEY/'district-road-sections.json',
             SURVEY/'district-junction-index.json', ASSETS/'city-world/tiles/0_-1.json',
             ASSETS/'shanghai/districts.json')
    net, sections, index, tile, race = map(read, files)
    obs = read(SURVEY/'district-road-observations.json')['ways']
    mode = sections['basis'].index('observed')
    nodes, ways = net['nodes'], net['ways']
    touching = set()
    for i, node in enumerate(nodes):
        if node[2] in CORNERS:
            node[:2] = CORNERS[node[2]]
            touching.add(i)
    assert len(touching) == 2 and all(p[0] not in touching for p in net['ports'])
    assert not any(e[0] in touching or e[1] in touching for e in net['edges']
                   if ways[e[2]][0] not in INTERIOR)
    for ref in NEW:
        key = str(ref)
        old = sections['profiles'][sections['ways'][key]]
        rec = obs[key]
        new = [round(rec['width']*10), *rec['lanes'], *[round(n*10) for n in rec['margins']],
               0, 2, mode, mode]
        for region in ('398348', '12867312'):
            for i, kind in enumerate(('widthBasis', 'lanesBasis'), 7):
                counts = sections['districts'][region][kind]
                counts[sections['basis'][old[i]]] -= 1
                counts['observed'] += 1
        if new not in sections['profiles']:
            sections['profiles'].append(new)
        sections['ways'][key] = sections['profiles'].index(new)
    chains = {}
    for edge in net['edges']:
        a,b,owner = edge[:3]
        row = ways[owner]
        ref = row[0]
        if ref not in INTERIOR:
            continue
        width, f, r = sections['profiles'][sections['ways'][str(ref)]][:3]
        assert row[2] & 3 == 1 and not r
        row[3:5] = [f, r]
        # The first 13.8 m of w12655537 traverse the Dongtai junction.
        control = [] if nodes[b][2] == 848698196 else INTERIOR[ref]
        chain = chains.setdefault(ref, [nodes[a][:2]])
        assert chain[-1] == nodes[a][:2]
        edge[3:] = [width, *deltas([chain[-1], *control])]
        chain.extend([*control,nodes[b][:2]])
    assert chains.keys() == INTERIOR.keys()
    for ref, points in chains.items():
        # Omit superseded corner wedges, signals and stop bars. The two
        # explicit intersection plans provide the full set on both maps.
        key = str(ref)
        axis = [*points[0], *deltas(points)]
        if ref in (164957801,10639415,961323188):
            index['roads'][key][0] = axis
        else:
            index['roads'][key] = [axis]
        lines = [[v/10 for v in pair] for pair in points]
        width = sections['profiles'][sections['ways'][key]][0]/10
        local, = [r for r in tile['r'] if r[5] == ref and not r[3] and not r[4]]
        local[1:3] = [width, lines]
        panorama, = [r for r in race['streets']['lines'] if r[4] == ref and r[0] == 'road']
        panorama[1:3] = [lines, width]
        if ref in NEW:
            race['streets']['lanes'][key] = [obs[key]['lanes'][0], True]
    for n in race['streets']['nodes']:
        if n[0] == 'traffic_signals' and tuple(n[1:]) in ((427.2,-727.4),(414.6,-722.5)):
            ref = 84489700 if n[1] == 427.2 else 602360666
            n[1:] = [v/10 for v in CORNERS[ref]]
    for file, data in zip(files, (net, sections, index, tile, race)):
        write(file, data)


if __name__ == '__main__':
    apply()
