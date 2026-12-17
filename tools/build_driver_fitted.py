"""Fit MakeHuman's CC0 hm08 tights topology to both game drivers.

Usage: python tools/build_driver_fitted.py [--source-dir /path/to/cached/files]
Requires NumPy. Source geometry, shoulder/hip weights and sex-specific adult
targets: MakeHuman Team, CC0, revision a8bc2d54ff0ac92e78ff71431b1023eda42bf482.
https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md
The game retains the existing photographed head, articulated hands and footwear.
Only the fitted, clothed body carrier and its scan registration ship.
With --textiles, also pack two Poly Haven CC0 PBR scans (requires Pillow):
https://polyhaven.com/a/brown_leather by Rob Tuytel and
https://polyhaven.com/a/cotton_jersey by colormass and Rico Cilliers.
"""
from pathlib import Path
import argparse
import base64
import json
import struct
import subprocess
import tempfile
from collections import Counter

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
REVISION = 'a8bc2d54ff0ac92e78ff71431b1023eda42bf482'
FILES = ['3dobjs/base.obj','rigs/default.mhskel','rigs/default_weights.mhw',
         'targets/macrodetails/asian-female-young.target','targets/macrodetails/asian-male-young.target']


def sources(folder):
    folder.mkdir(parents=True, exist_ok=True)
    for asset in FILES:
        path=folder/Path(asset).name
        if not path.exists():
            url=f'https://api.github.com/repos/makehumancommunity/makehuman/contents/makehuman/data/{asset}?ref={REVISION}'
            record=json.loads(subprocess.check_output(['curl','-fsSL','--retry','2',url]))
            blob=json.loads(subprocess.check_output(['curl','-fsSL','--retry','2',record['git_url']]))
            path.write_bytes(base64.b64decode(blob['content']))
    return folder

def textiles(folder):
    from PIL import Image
    for filename, asset in [('leather','brown_leather'),('jersey','cotton_jersey')]:
        record=folder/f'{filename}-texture.json'
        if not record.exists():
            subprocess.run(['curl','-fsSL','--retry','2',f'https://api.polyhaven.com/files/{asset}','-o',record],check=True)
        data=json.loads(record.read_bytes())
        layers=[]
        for channel in ['Diffuse','Rough','Displacement']:
            source=folder/f'{filename}-{channel}.jpg'
            if not source.exists():
                subprocess.run(['curl','-fsSL','--retry','2',data[channel]['1k']['jpg']['url'],'-o',source],check=True)
            sample=Image.open(source).convert('L').resize((256,256),Image.Resampling.LANCZOS)
            value=np.asarray(sample,dtype=float)
            # Keep relative grain, reflectance and relief when the original
            # scanned material is re-dyed to an outfit's chosen colour.
            low,high=np.percentile(value,[2,98])
            layers.append(Image.fromarray(np.uint8(np.clip((value-low)/max(1,high-low),0,1)*255)))
        tex=Image.merge('RGB',layers)
        out=ROOT/'dist/assets/routes/bund-lujiazui/people'/f'driver-fitted-{filename}.webp'
        tex.save(out,quality=82,method=6)
        print(f'{out.name}: {out.stat().st_size:,} bytes')


def game_scan(scan):
    path=ROOT/'dist/assets/routes/bund-lujiazui/people'/f'{scan}.glb'
    raw=path.read_bytes()
    length=struct.unpack_from('<I',raw,12)[0]
    gltf=json.loads(raw[20:20+length])
    binary=raw[28+length:]
    sizes={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
    types={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}
    def array(index):
        a=gltf['accessors'][index]
        v=gltf['bufferViews'][a['bufferView']]
        t=np.dtype(types[a['componentType']])
        shape=(a['count'],sizes[a['type']])
        stride=(v.get('byteStride',t.itemsize*shape[1]),t.itemsize)
        value=np.ndarray(shape,t,binary,v.get('byteOffset',0)+a.get('byteOffset',0),stride)
        return value/(2**(8*t.itemsize)-1) if a.get('normalized') else value
    rig=gltf['skins'][0]
    joints=[gltf['nodes'][n]['name'] for n in rig['joints']]
    ib=array(rig['inverseBindMatrices']).reshape((-1,4,4)).transpose(0,2,1)
    anchors=dict(zip(joints,np.linalg.inv(ib)[:,:3,3]))
    primitives=gltf['meshes'][0]['primitives']
    def attr(name):
        return np.concatenate([array(p['attributes'][name]) for p in primitives])
    positions=attr('POSITION')
    scan_weights=np.zeros((len(positions),len(joints)))
    slots,weights=attr('JOINTS_0'),attr('WEIGHTS_0')
    for k in range(4):
        np.add.at(scan_weights,(np.arange(len(positions)),slots[:,k]),weights[:,k])
    offsets=np.r_[0,np.cumsum([len(array(p['attributes']['POSITION'])) for p in primitives])[:-1]]
    indices=np.concatenate([array(p['indices']).astype(int).ravel()+offset for p,offset in zip(primitives,offsets)]).reshape(-1,3)
    return joints,anchors,positions,scan_weights,indices


def topology(folder):
    verts,faces=[],[]
    group=''
    for line in (folder/'base.obj').open():
        row=line.split()
        if not row: continue
        if row[0]=='v': verts.append(list(map(float,row[1:4])))
        elif row[0]=='g': group=row[1]
        elif row[0]=='f' and group=='helper-tights':
            poly=[int(v.split('/')[0])-1 for v in row[1:]]
            faces.append(poly)
    return np.array(verts),faces


def game_bone(name):
    side='Left' if name.endswith('.L') else 'Right'
    for prefix,suffix in [('upperarm','UpperArm'),('lowerarm','LowerArm'),('wrist','Hand'),
                          ('upperleg','UpperLeg'),('lowerleg','LowerLeg'),('foot','Foot'),
                          ('toe','Foot'),('metacarpal','Hand'),('finger','Hand')]:
        if name.startswith(prefix): return side+suffix
    if name.startswith(('root','pelvis','spine05')): return 'Hips'
    if name.startswith(('spine04','spine03')): return 'Spine'
    if name.startswith(('spine02','spine01','shoulder','clavicle','breast')): return 'Chest'
    if name.startswith('neck'): return 'Neck'
    return 'Head'


def normalized(a):
    return a/max(np.linalg.norm(a),1e-9)

def scan_profile(scan,triangles,center,height,limit):
    # Intersect the photographed surface with a horizontal plane, then
    # measure its real outline on rays around the corresponding joint.
    tri=scan[triangles]
    hit=(tri[:,:,1].min(1)<height)&(tri[:,:,1].max(1)>=height)
    hit&=(np.abs(tri[:,:,0]-center[0]).max(1)<limit)
    segments=[]
    for t in tri[hit]:
        a=t;b=np.roll(t,-1,axis=0)
        crosses=(a[:,1]<height)!=(b[:,1]<height)
        a,b=a[crosses],b[crosses]
        if len(a)!=2:continue
        pts=a+(b-a)*((height-a[:,1])/(b[:,1]-a[:,1]))[:,None]
        segments.append(pts[:,[0,2]]-center)
    segments=np.asarray(segments);a=segments[:,0];e=segments[:,1]-a
    def cross(x,z):return x[...,0]*z[...,1]-x[...,1]*z[...,0]
    profile=[]
    for angle in np.linspace(0,2*np.pi,96,endpoint=False):
        ray=np.array([np.cos(angle),np.sin(angle)]);det=cross(ray,e)
        det=np.where(abs(det)>1.e-9,det,np.nan)
        t=cross(a,e)/det;u=cross(a,ray)/det
        hits=t[(u>=0)&(u<=1)&(t>0)&(t<.14)]
        profile.append(max(hits) if len(hits) else np.nan)
    profile=np.array(profile);array=np.arange(len(profile));valid=np.isfinite(profile)
    return np.interp(array,array[valid],profile[valid],period=len(profile))

def radius_at(profile,angle):
    return np.interp(angle,np.linspace(0,2*np.pi,len(profile),endpoint=False),profile,period=2*np.pi)

def fit_wrist(vertices,weights,indices,axis,origin,scan,scan_weights,scan_indices,level):
    # A horizontal cut is incorrect when the forearm slopes in two axes.
    # Work in the plane normal to that particular forearm's measured axis.
    u=normalized(np.cross([0,0,1],axis));v=np.cross(u,axis)
    basis=np.array([u,axis,v]).T
    target=(scan-origin)@basis
    arm=scan_weights[:,indices].sum(1)>.48
    tri=scan_indices[np.all(arm[scan_indices],axis=1)]
    near=arm&(np.abs(target[:,1]-level)<.010)
    center=np.quantile(target[near][:,[0,2]],[.05,.95],axis=0).mean(0)
    profile=scan_profile(target,tri,center,level,.10)
    other=scan_profile(target,tri,center,level-.010,.10)
    subset=weights[:,indices].sum(1)>.50
    local=(vertices[subset]-origin)@basis
    d=local[:,[0,2]]-center;r=np.linalg.norm(d,axis=1);angle=np.arctan2(d[:,1],d[:,0])
    dy=local[:,1]-level
    slope=np.clip((radius_at(profile,angle)-radius_at(other,angle))/.010,-.7,.7)
    desired=radius_at(profile,angle)+dy*slope
    blend=smooth(-.062,-.001,dy)
    local[:,[0,2]]+=d*((desired/np.maximum(r,1.e-6)-1)*blend)[:,None]
    vertices[subset]=origin+local@basis.T

def close_neck(vertices,weights,indices,neck,scan,scan_weights,scan_indices,female):
    # The garment mannequin has an open U-shaped neckline. Under a close
    # portrait this otherwise reveals the back face inside the throat.
    # Sew the actual open edge to the photographed neck's measured section.
    y=neck[1]+(.041 if female else .050)
    center=np.array([neck[0],.005 if female else .015])
    profile=scan_profile(scan,scan_indices,center,y,.135)
    above=scan_profile(scan,scan_indices,center,y+.009,.135)
    tri=indices.reshape(-1,3);edges=[(i,j) for face in tri for i,j in zip(face,np.roll(face,-1))]
    count=Counter(tuple(sorted(edge)) for edge in edges)
    border=[(i,j) for i,j in edges if count[tuple(sorted((i,j)))]==1 and min(vertices[i,1],vertices[j,1])>1.4]
    loop=np.array(sorted({i for edge in border for i in edge}))
    assert len(loop)>=16
    ids=dict(zip(loop,np.arange(len(loop))))
    start=vertices[loop]
    direction=start[:,[0,2]]-center
    angle=np.arctan2(direction[:,1],direction[:,0]);direction/=np.linalg.norm(direction,axis=1)[:,None]
    target=start.copy();target[:,1]=max(start[:,1].max()+.007,y+.024)
    target[:,[0,2]]=center+direction*radius_at(profile,angle)[:,None]
    frames=[vertices];fractions=[weights];faces=[tri];old={i:i for i in loop}
    for t in [.28,.56,.80,1.]:
        frame=start+(target-start)*t
        corners={i:sum(len(v) for v in frames)+ids[i] for i in loop}
        faces.append(np.array([f for a,b in border for f in [(old[b],old[a],corners[a]),(old[b],corners[a],corners[b])]]))
        nearest=((frame[:,None,:]-scan[None,:,:])**2).sum(2).argmin(1)
        fractions.append(weights[loop]*(1-t)+scan_weights[nearest]*t)
        frames.append(frame);old=corners
    verts=np.concatenate(frames);d=verts[:,[0,2]]-center
    angle=np.arctan2(d[:,1],d[:,0]);r=np.linalg.norm(d,axis=1);dy=verts[:,1]-y
    slope=np.clip((radius_at(above,angle)-radius_at(profile,angle))/.009,-.8,.8)
    measured=radius_at(profile,angle)+dy*slope
    blend=smooth(-.032,-.002,dy)*(1-smooth(.087,.118,r))
    verts[:,0]+=d[:,0]*(measured/np.maximum(r,.001)-1)*blend
    verts[:,2]+=d[:,1]*(measured/np.maximum(r,.001)-1)*blend
    return verts,np.concatenate(fractions),np.concatenate(faces).ravel()

def smooth(start,end,value):
    t=np.clip((value-start)/(end-start),0,1)
    return t*t*(3-2*t)


def transform_segment(p,a,b,da,db,radial_scale):
    # Shortest-arc rotation of each limb plus an independent longitudinal fit.
    src=b-a
    dest=db-da
    u,v=normalized(src),normalized(dest)
    axis=np.cross(u,v)
    cross=np.array([[0,-axis[2],axis[1]],[axis[2],0,-axis[0]],[-axis[1],axis[0],0]])
    rotate=np.eye(3)+cross+cross@cross/(1+np.dot(u,v))
    t=((p-a)@src/np.dot(src,src))[:,None]
    return da+t*dest+(p-a-t*src)@rotate.T*radial_scale

def fit_ankles(vertices,weights,quads,names,markers,female):
    # The photographed female wears heels, putting the GLB ankle mark at
    # 147 mm. New flat shoes place the instep several centimetres lower.
    # Register horizontal sections of the actual toes, ankle and Achilles
    # instead of collapsing the whole lower foot into a single ellipse.
    triangles=np.asarray([(q[0],q[i],q[i+1]) for q in quads for i in range(1,len(q)-1)])
    for side in ['Left','Right']:
        ankle=markers[side+'Foot']
        affected=(vertices[:,0]*ankle[0]>0)&(vertices[:,1]<.31)
        sample=vertices[affected].copy()
        tri=vertices[triangles[np.all(affected[triangles],axis=1)]]
        a=tri.reshape(-1,3);b=tri[:,[1,2,0]].reshape(-1,3)
        sections=[]
        for y in np.arange(sample[:,1].min()+.0001,.304,.002):
            hit=(a[:,1]<y)!=(b[:,1]<y)
            if not hit.any():continue
            points=a[hit]+(b[hit]-a[hit])*((y-a[hit,1])/(b[hit,1]-a[hit,1]))[:,None]
            bounds=points[:,[0,2]]
            sections.append(np.r_[y,bounds.min(0),bounds.max(0)])
        survey=np.asarray(sections)
        x,y,z=sample.T.copy()
        left,back,right,front=[np.interp(y,survey[:,0],survey[:,k]) for k in range(1,5)]
        nx=np.clip((2*x-right-left)/np.maximum(right-left,.0001),-1,1)
        nz=np.clip((2*z-front-back)/np.maximum(front-back,.0001),-1,1)
        # Radius at the instep, medial/lateral malleoli, Achilles and shin.
        heights=[.023,.041,.055,.073,.086,.106,.126,.150,.176,.205,.238,.28]
        if female:
            y=np.interp(y,[.071,.081,.093,.117,.147,.185,.22,.27,.32],
                          [.024,.040,.058,.081,.111,.163,.205,.268,.32])
        rx=np.interp(y,heights,[.012,.016,.019,.0215,.024,.027,.026,.0245,.025,.028,.032,.036])
        rear=np.interp(y,heights,[.014,.019,.020,.025,.030,.035,.035,.032,.033,.035,.037,.043])
        fore=np.interp(y,heights,[.042,.045,.043,.035,.031,.029,.030,.029,.029,.031,.036,.041])
        side_width=rx*(1. if female else 1.10)
        # The prominent outer ankle sits slightly lower than the inner one.
        side_width+=.0023*np.exp(-((y-.114+.009*nx*np.sign(ankle[0]))/.021)**2)*np.abs(nx)
        cx=ankle[0]+(.003 if ankle[0]>0 else -.003)*smooth(.126,.23,y)
        cz=ankle[2]-.004*smooth(.12,.21,y)
        shaped=np.stack((cx+nx*side_width,y,cz+nz*np.where(nz>0,fore,rear)),axis=1)
        blend=(1-smooth(.208,.292,sample[:,1]))[:,None]
        vertices[affected]=sample+(shaped-sample)*blend
        # Below the ankle the shoe and the fitted instep must turn as a
        # single foot. Above the malleoli the live tibia takes over.
        tib=names.index(side+'LowerLeg');foot=names.index(side+'Foot')
        foot_share=1-smooth(.074,.178,vertices[affected,1])
        one=np.zeros_like(weights[affected]);one[:,foot]=foot_share;one[:,tib]=1-foot_share
        weights[affected]+=(one-weights[affected])*blend


def prepare(folder,gender):
    scan='cropped-trousers' if gender=='female' else 'male-tee'
    names,target,scan_points,scan_weights,scan_indices=game_scan(scan)
    base,faces=topology(folder)
    delta=np.loadtxt(folder/f'asian-{gender}-young.target')
    base[delta[:,0].astype(int)]+=delta[:,1:4]
    skel=json.loads((folder/'default.mhskel').read_bytes())
    def point(name,part='head'):
        return base[skel['joints'][skel['bones'][name][part]]].mean(0)
    original={'Hips':point('spine05'),'Spine':point('spine03'),'Chest':point('spine01'),
              'Neck':point('neck01'),'Head':point('head')}
    for suffix,side in [('L','Left'),('R','Right')]:
        for game,mh in [('UpperArm','upperarm01'),('LowerArm','lowerarm01'),('Hand','wrist'),
                        ('UpperLeg','upperleg01'),('LowerLeg','lowerleg01'),('Foot','foot')]:
            original[side+game]=point(mh+'.'+suffix)
    vertex_ids=np.array(sorted({i for poly in faces for i in poly}))
    old_to_new={v:i for i,v in enumerate(vertex_ids)}
    quads=[[old_to_new[i] for i in poly] for poly in faces]
    raw_weights=json.loads((folder/'default_weights.mhw').read_bytes())['weights']
    bone_weights=np.zeros((len(base),len(names)))
    for mh,rows in raw_weights.items():
        weights=np.array(rows)
        bone_weights[weights[:,0].astype(int),names.index(game_bone(mh))]+=weights[:,1]
    weights=bone_weights[vertex_ids]
    weights/=weights.sum(1)[:,None]
    pos=base[vertex_ids]
    src_levels=np.array([original[k] for k in ['Hips','Spine','Chest','Neck','Head']])
    dest_levels=np.array([target[k] for k in ['Hips','Spine','Chest','Neck','Head']])
    # Hip and deltoid breadth are independent from torso/limb length. Apply
    # the same torso map for all five spine joints to keep the ribcage smooth.
    hip_scale=target['LeftUpperLeg'][0]/original['LeftUpperLeg'][0]
    arm_scale=target['LeftUpperArm'][0]/original['LeftUpperArm'][0]
    depth=.101 if gender=='female' else .098
    ts=np.clip((pos[:,1]-src_levels[0,1])/(src_levels[2,1]-src_levels[0,1]),0,1)
    width=np.interp(ts,[0,1],[hip_scale,arm_scale])
    sy=np.interp(pos[:,1],src_levels[:,1],dest_levels[:,1])
    sy+=np.minimum(pos[:,1]-src_levels[0,1],0)*depth
    sy+=np.maximum(pos[:,1]-src_levels[-1,1],0)*depth
    sz=np.interp(pos[:,1],src_levels[:,1],src_levels[:,2])
    torso=np.stack((pos[:,0]*width,sy,(pos[:,2]-sz)*depth+np.interp(sy,dest_levels[:,1],dest_levels[:,2])),axis=1)
    transformed=torso*weights[:,:5].sum(1)[:,None]
    for side in ['Left','Right']:
        for first,last,radial in [('UpperArm','LowerArm',.105),('LowerArm','Hand',.10),('UpperLeg','LowerLeg',hip_scale*.94),('LowerLeg','Foot',.098)]:
            a,b=side+first,side+last
            seg=transform_segment(pos,original[a],original[b],target[a],target[b],radial)
            transformed+=weights[:,names.index(a),None]*seg
            if last in ('Hand','Foot'):
                transformed+=weights[:,names.index(b),None]*seg
    # The drivers have a lower acromion and a rounder slope from the neck
    # than the MakeHuman T-pose. Register clavicle and deltoid independently.
    male=gender=='male'
    ax=np.abs(transformed[:,0])
    shoulder=(.022 if male else .014)*np.exp(-((ax-(.103 if male else .082))/.047)**2)
    shoulder-=(.020 if male else .010)*np.exp(-((ax-(.188 if male else .158))/.052)**2)
    transformed[:,1]+=shoulder*smooth(1.32,1.46,transformed[:,1])
    neck=target['Neck']
    throat=smooth(neck[1]-.009,neck[1]+.034,transformed[:,1])*(1-smooth(.067,.111,ax))
    transformed[:,0]*=1-throat*(.31 if male else .29)
    transformed[:,2]+=(.012-transformed[:,2])*throat*.32
    transformed[:,1]+=throat*(.010 if male else .020)
    fit_ankles(transformed,weights,quads,names,target,not male)
    # Register the skin seam at the wrist to the actual palm centre. In the
    # female scan the photographed palm sits forward of its skeleton marker.
    for side in ['Left','Right']:
        ids=[names.index(side+n) for n in ('UpperArm','LowerArm','Hand')]
        sw=weights[:,ids].sum(1)
        wrist=target[side+'Hand']
        dirn=normalized(wrist-target[side+'LowerArm'])
        length=(transformed-wrist)@dirn
        near=(scan_weights[:,ids].sum(1)>.68)&(np.abs((scan_points-wrist)@dirn)<.013)
        offset=np.median(scan_points[near],axis=0)-wrist
        offset-=np.dot(offset,dirn)*dirn
        u=np.clip((length+.102)/.102,0,1)
        transformed+=offset*(u*u*(3-2*u)*sw)[:,None]
    # Omit the original tights helper's gloves and feet. New garment edges
    # finish just inside the real scanned wrist, neckline and shoe opening.
    retain=(transformed[:,1]>.025)&(transformed[:,1]<target['Neck'][1]+.073)
    for side in ['Left','Right']:
        wrist=target[side+'Hand']
        arm=weights[:,[names.index(side+n) for n in ('UpperArm','LowerArm','Hand')]].sum(1)
        retain&=(arm<.45)|(((transformed-wrist)@normalized(wrist-target[side+'LowerArm']))<.035)
    selected=[(q[0],q[i],q[i+1]) for q in quads if any(retain[v] for v in q) for i in range(1,len(q)-1)]
    used=np.unique(np.asarray(selected))
    remap=np.zeros(len(pos),dtype=int)
    remap[used]=np.arange(len(used))
    indices=remap[np.array(selected)].astype('<u2').ravel()
    transformed,weights=transformed[used],weights[used]
    # Collapse the cut edges inside the retained scan so shared silhouettes
    # overlap without bringing helper fingertips, jaw or heel geometry across.
    transformed[:,1]=np.maximum(transformed[:,1],.023)
    for side in ['Left','Right']:
        wrist=target[side+'Hand']
        axis=normalized(wrist-target[side+'LowerArm'])
        arm=weights[:,[names.index(side+n) for n in ('UpperArm','LowerArm','Hand')]].sum(1)
        t=(transformed-wrist)@axis
        transformed-=np.maximum(t-.021,0)[:,None]*axis*(arm>.5)[:,None]
        limb=[names.index(side+n) for n in ('UpperArm','LowerArm','Hand')]
        if not male:
            # The scan's original blazer covers the hand marker. Its left
            # wrist has an uninterrupted photographed skin ring 30 mm distal.
            transformed+=.024*smooth(-.044,.015,t)[:,None]*axis*(arm>.5)[:,None]
        fit_wrist(transformed,weights,limb,axis,wrist,scan_points,scan_weights,scan_indices,-.047 if male else .030)
    transformed,weights,indices=close_neck(transformed,weights,indices,neck,scan_points,scan_weights,scan_indices,not male)
    originals={}
    for side in ['Left','Right']:
        foot=target[side+'Foot'];center=foot[[0,2]];seam=.094 if male else .137
        ring=scan_profile(scan_points,scan_indices,center,seam,.087)
        originals[side]={'height':seam,'center':center.tolist(),'radii':np.round(ring*10000).astype(int).tolist()}
    def quant_weights(values):
        out=np.rint(values*255).astype(int)
        out[np.arange(len(out)),np.argmax(values,axis=1)]+=255-out.sum(axis=1)
        assert np.all((out>=0)&(out<=255))
        return out.astype('u1')
    slots=np.argsort(-weights,axis=1)[:,:4]
    top=np.take_along_axis(weights,slots,axis=1)
    top/=top.sum(1)[:,None]
    assert np.max(np.abs(transformed))<2
    def encoded(a,dt):
        return base64.b64encode(np.ascontiguousarray(a,dtype=dt).tobytes()).decode()
    return dict(position=encoded(np.rint(transformed*16000),'<i2'),index=encoded(indices,'<u2'),ankles=originals,
                joints=encoded(slots,'u1'),weights=encoded(quant_weights(top),'u1'))


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--source-dir',type=Path,default=Path(tempfile.gettempdir())/'makehuman-fitted')
    ap.add_argument('--textiles',action='store_true')
    args=ap.parse_args()
    folder=sources(args.source_dir)
    carrier={g:prepare(folder,g) for g in ('female','male')}
    out=ROOT/'src/driver-fitted-panels.json'
    out.write_text(json.dumps(carrier,separators=(',',':'))+'\n')
    print(f'{out.name}: {out.stat().st_size:,} bytes')
    if args.textiles:
        textiles(folder)
