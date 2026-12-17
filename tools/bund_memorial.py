"""Granite pylons above the circular court at the confluence of the two rivers."""
import json
import math
import subprocess
from pathlib import Path

import numpy as np

from build_pudong_residences import ResidentialMesh


def build_memorial(ctx):
    source = json.loads((ctx.ROOT/'districts.json').read_bytes())
    parents = {'w524424597', 'w524424600', 'w524424604'}
    shells = [np.asarray(b['poly'][0][0]) for b in source['buildings'] if b['id'] in parents]
    # Three OSM footprints point out from a common centre. The stems stand on
    # their outer feet and converge over the court. Keep the opening at ground level.
    centre = np.mean(np.concatenate(shells), axis=0)
    base = ctx.crest['mainLevel']
    height = 60.0  # Shanghai municipal local chronicles, 1994 completed works.
    title = '上海市人民英雄纪念塔'
    spec = {'name': title, 'origin': centre.tolist(), 'district': '黄浦公园'}
    model = ResidentialMesh(spec)
    granite = model.material('塔柱 · 暖灰花岗岩', '#b9b2a4', texture=ctx.stair_stone, rough=.81)
    joint = model.material('花岗石水平板缝', '#918b80', rough=.9)
    inner = model.material('三柱间的石梁', '#9e998f', rough=.87)
    close = model.material('塔顶花岗石压面', '#b8b3a5', rough=.85)
    walls = []
    upper_links = []
    for shell in shells:
        outward = np.mean(shell, axis=0)-centre
        outward /= np.linalg.norm(outward)
        tangent = np.array([-outward[1], outward[0]])
        far = float(np.max((shell-centre)@outward))
        half = float(np.ptp((shell-centre)@tangent))*.5

        def point(h, radius, offset):
            x,z = centre + outward*radius + tangent*offset
            return (float(x),float(base+h),float(z))

        def section(h):
            f = h/height
            # The inside and outside faces have different batters. The two
            # long faces taper separately, leaving narrow daylight at the tips.
            near = far*(.39-.29*f)
            outer = far*(1.0-.69*f)
            width = half*(1-.5*f)
            tip = max(0,(f-.95)/.05)
            slab_y = h-1.08*f
            return [point(slab_y,near,-width*.78),point(slab_y-.53*tip,near,width*.78),
                    point(slab_y+.55*tip,outer,width),point(slab_y+1.08*tip,outer,-width)]

        levels=np.linspace(0,height,49)
        for lower, upper in zip(levels, levels[1:]):
            for lo, hi, mat in ((lower,min(upper,lower+.021),joint),(min(upper,lower+.021),upper,granite)):
                a,b = section(lo),section(hi)
                for i in range(4):
                    k=(i+1)%4
                    span=math.dist(a[i],a[k])/3
                    uv=[(0,lo/4),(0,hi/4),(span,hi/4),(span,lo/4)]
                    model.quad(mat,a[k],b[k],b[i],a[i],uv=uv if mat==granite else None)
        top=section(height)
        model.quad(close,*top)
        for start,end in zip((0,9,20,35,48),(9,20,35,48,60)):
            foot=section(start)
            walls.append([round(min(p[1] for p in foot),2),round(max(p[1] for p in section(end)),2),
                          [[round(x,2),round(z,2)] for x,_,z in foot],[]])
        upper_links.append((outward,tangent,far))
    # The three dark inner faces are joined well above people on the plinth.
    for level, depth in ((height*.31,1.4),(height*.91,.82)):
        ring=[centre+outward*(far*(.39-.29*level/height)+.1) for outward,_,far in upper_links]
        model.prism(inner, [p.tolist() for p in ring], base+level-depth, base+level)
    path=ctx.ROOT/'huangpu-memorial.glb'
    model.write(path)
    subprocess.run(['node',str(Path(__file__).with_name('compress_circuit_models.mjs')),str(path)],check=True)
    ctx.site['memorial']={'position':[round(float(centre[0]),3),0,round(float(centre[1]),3)],
                          'heightMetres':height,'walls':walls,
                          'survey':'三根塔体按现有三个地图底面定位，60 米总高采用方志上海工程史。倾斜、塔顶切面、石板接缝和内侧横梁按照片估算。',
                          'sources':['https://m.thepaper.cn/newsDetail_forward_12861470',
                                     'https://sghexport.shobserver.com/html/baijiahao/2024/06/13/1350079.html']}
