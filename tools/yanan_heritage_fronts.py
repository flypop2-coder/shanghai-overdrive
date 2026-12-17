"""Rebuild the historic façades of Huadong Hospital and Haig Court from the game root.

uv run --with numpy --with mapbox-earcut --with pillow python tools/yanan_heritage_fronts.py
"""
import gzip
import hashlib
import io
import json
import math

from PIL import Image, ImageDraw

from yanan_middle_models import Building, OUT, SURVEYS, rect, hipped_roof

SURVEY = SURVEYS / 'yanan-heritage-fronts.json'
TILE_WIDTH, TILE_HEIGHT, BAYS = 40, 44, 12


def png(image):
    stream = io.BytesIO()
    image.save(stream, format='PNG', optimize=True)
    return stream.getvalue()


def palette_image(image):
    return image.convert('P', palette=Image.Palette.ADAPTIVE, colors=96)


def wall_finish(building, hospital):
    """A fixed full-height bay sheet. Emission is masked to glazing inside selected frames."""
    levels = 5 if hospital else 10
    width, height = TILE_WIDTH * BAYS, TILE_HEIGHT * levels
    backing = '#b2a08a' if hospital else '#c6ae8f'
    trim = '#cabca5' if hospital else '#d7c5aa'
    shade = '#817768' if hospital else '#9c8870'
    skin = Image.new('RGB', (width, height), backing)
    glow = Image.new('RGB', skin.size)
    paint, light = ImageDraw.Draw(skin), ImageDraw.Draw(glow)
    for floor in range(levels):
        y = height - (floor + 1) * TILE_HEIGHT
        if hospital or floor == 0:
            paint.line((0, y+1, width, y+1), fill=trim, width=2)
            paint.line((0, y+3, width, y+3), fill=shade)
        for bay in range(BAYS):
            x = bay*TILE_WIDTH
            split = not hospital and bay % 4 in (0, 2)
            centers = (x+12, x+28) if split else (x+20,)
            half = 6 if split else 11
            if floor == 0:
                for line in range(6, TILE_HEIGHT, 7):
                    paint.line((x, y+line, x+39, y+line), fill='#ac9680' if not hospital else '#9f907d')
            for center in centers:
                arch = (hospital and floor == 0) or (not hospital and floor in (0, 8) and not split)
                top = y + (9 if not arch else 5)
                bottom = y+38
                box = (center-half, top, center+half, bottom)
                # Stone surrounds, daylight glass, transoms and occasional drawn curtains.
                paint.rectangle((box[0]-2,top-1,box[2]+2,bottom+2), fill=shade)
                warm = (bay*7 + floor*11 + center//5) % (8 if hospital else 6) == 0
                glass = '#5d6463' if (bay+floor)%3 else '#71706a'
                if arch:
                    radius = half
                    paint.pieslice((box[0]-2,top-1,box[2]+2,top+2*radius+2), 180, 360, fill=trim)
                    paint.pieslice((box[0],top+2,box[2],top+2*radius+2),180,360,fill=glass)
                    paint.rectangle((box[0],top+radius+1,box[2],bottom),fill=glass)
                    if warm:
                        light.pieslice((box[0],top+2,box[2],top+2*radius+2),180,360,fill='#998a6e')
                    pane_top = top+radius+1
                else:
                    paint.rectangle(box,fill=glass)
                    pane_top = top
                if warm:
                    light.rectangle((box[0]+1,pane_top,box[2]-1,bottom-1),fill='#a99b80' if hospital else '#b19571')
                for pen, frame in ((paint,'#554e45'),(light,'black')):
                    pen.line((center,pane_top,center,bottom),fill=frame)
                    pen.line((box[0],pane_top+8,box[2],pane_top+8),fill=frame)
                paint.line((box[0]-2,bottom+2,box[2]+2,bottom+2),fill=trim,width=2)
                if hospital and floor == 1:
                    paint.line([(box[0]-2,top-2),(center,top-6),(box[2]+2,top-2)],fill=trim,width=2)
    return building.material('延安室内 · '+('医院分格钢窗及石框' if hospital else '海格公寓砂浆墙与木窗'),
                             rough=.84,texture=png(palette_image(skin)),emissive='#b0a18b',
                             emissive_texture=png(palette_image(glow)))


def elevation(b, mat, ring, bottom, top, first, last, levels, spacing):
    """Each wall gets an integer number of bays; face lengths and floor positions stay metric."""
    signed_area = sum(a[0]*c[1]-a[1]*c[0] for a,c in zip(ring,ring[1:]+ring[:1]))
    for edge,(a,c) in enumerate(zip(ring,ring[1:]+ring[:1])):
        bays = max(1,round(math.dist(a,c)/spacing))
        # Traverse the exterior counterclockwise as seen from outside each elevation.
        if signed_area > 0:
            a,c = c,a
        u = ((edge*5) % BAYS) / BAYS
        uv = [(u,1-first/levels),(u+bays/BAYS,1-first/levels),(u+bays/BAYS,1-last/levels),(u,1-last/levels)]
        b.surface(mat, [(a[0],bottom,a[1]),(c[0],bottom,c[1]),(c[0],top,c[1]),(a[0],top,a[1])], uv)


def shell(b, mat, roof, ring, bottom, top, first, last, levels, spacing):
    elevation(b,mat,ring,bottom,top,first,last,levels,spacing)
    b.mesh.cap(roof,[b.world(*p) for p in ring],top)
    b.wall_volume(ring,bottom,top)


def pediment(b, stone, trim, center, width, back, front, eave, rise):
    for z in (back,front):
        b.surface(stone,[(center-width/2,eave,z),(center+width/2,eave,z),(center,eave+rise,z)])
    for side in (-1,1):
        end=center+side*width/2
        b.surface(trim,[(end,eave,back),(end,eave,front),(center,eave+rise,front),(center,eave+rise,back)])


def arch_spandrel(b, material, center, width, back, front, spring, top):
    """Open masonry arch, with an actual curved reveal and an empty doorway underneath."""
    radius = width*.5
    for i in range(10):
        a0,a1 = math.pi*i/10,math.pi*(i+1)/10
        p=(center+radius*math.cos(a0),spring+radius*math.sin(a0))
        q=(center+radius*math.cos(a1),spring+radius*math.sin(a1))
        for z in (back,front):
            b.surface(material,[(p[0],p[1],z),(q[0],q[1],z),(q[0],top,z),(p[0],top,z)])
        b.surface(material,[(p[0],p[1],back),(q[0],q[1],back),(q[0],q[1],front),(p[0],p[1],front)])


def garden_front(b, stone, finish, roof_tile):
    """Render the eleven window and loggia stacks visible across the south garden elevation."""
    w,h=720,344
    face=Image.new('RGB',(w,h),'#c3ac8f')
    emit=Image.new('RGB',face.size)
    d,e=ImageDraw.Draw(face),ImageDraw.Draw(emit)
    units=w/52.65
    px=lambda x:round((x+26.325)*units)
    py=lambda y:h-round(y/26.8*h)
    # Bay centres, openings per group, opening width (m). The four broad voids
    # behind the iron rails differ from the adjacent pairs and triplets.
    stacks=[(-23.9,1,3.55),(-19.33,3,.77),(-13.95,3,.77),(-9.23,3,.69),
            (-4.25,1,3.77),(0,2,.90),(4.25,1,3.77),(9.23,3,.69),
            (13.95,3,.77),(19.33,3,.77),(23.9,1,3.55)]
    d.rectangle((0,py(6.57),w,h),fill='#ad9679')
    for line in range(py(6.57)+2,h,6):
        d.line((0,line,w,line),fill='#9e8a70')
        for x in range(-20 if line%2 else 0,w,28):
            d.line((x,line,x,line+6),fill='#a58f76')
    for y in (3.33,6.57,26.45):
        d.rectangle((0,py(y+.12),w,py(y)),fill='#d7c7ac')
    for level in range(8):
        for j,(center,panes,span) in enumerate(stacks):
            broad=panes==1 and level>=2
            for n in range(panes):
                x=center+(n-(panes-1)/2)*(span+.28)
                left,right=px(x-span/2),px(x+span/2)
                y=level*3.35
                top,bottom=py(y+(2.84 if broad else 2.65)),py(y+(.48 if broad else .77))
                d.rectangle((left-1,top-2,right+1,bottom+1),fill='#8e7d68')
                d.rectangle((left,top,right,bottom),fill='#3d4241' if broad else '#535858')
                lit=(j*3+level*7+n)%13 in (0,1)
                if lit:e.rectangle((left+1,top+1,right-1,bottom-1),fill='#a9906c')
                if broad:
                    # Shade beneath the balcony soffit and a slightly lighter inset doorway.
                    d.rectangle((left,top,right,top+3),fill='#363633')
                    d.rectangle((left+4,top+5,right-4,bottom),fill='#484b49')
                    for xx in range(left+1,right,4):
                        d.line((xx,bottom-9,xx,bottom),fill='#393b37')
                        e.line((xx,bottom-9,xx,bottom),fill='black')
                    for yy in (bottom-10,bottom-7,bottom):
                        d.line((left,yy,right,yy),fill='#393b37');e.line((left,yy,right,yy),fill='black')
                    if level in (3,5,7):
                        d.arc((left,top-3,right,top+8),180,360,fill='#cfb99a',width=2)
                else:
                    for pen,col in ((d,'#5c5548'),(e,'black')):
                        pen.line((left,top+5,right,top+5),fill=col)
                    d.line((left-1,bottom+1,right+1,bottom+1),fill='#d3c0a3')
    mat=b.material('延安室内 · 海格花园侧成组窗与凹廊',rough=.88,texture=png(palette_image(face)),
                   emissive='#ac9984',emissive_texture=png(palette_image(emit)))
    b.surface(mat,[(-26.30,0,.025),(26.30,0,.025),(26.30,26.79,.025),(-26.30,26.79,.025)],
              [(0,1),(1,1),(1,0),(0,0)])
    # Subtle vertical relief immediately under the pair of gables. The other
    # façade divisions are intentionally flush with the roughcast finish.
    for axis in (-9.4,9.4):
        for offset in (-2.16,2.16):
            b.box(finish,axis+offset-.12,-.03,axis+offset+.12,.20,6.64,29.48)
    for left,right in [(-21.8,-11.62),(-7.14,7.14),(11.62,21.8)]:
        b.surface(roof_tile,[(left,30.13,-.38),(right,30.13,-.38),(right,30.52,-1.72),(left,30.52,-1.72)])
        b.box(stone,left,-.45,right,-.18,29.90,30.11)


def ward_gallery_finish(b):
    # Behind the southern columns the historic ward balconies are in deep shade.
    image=Image.new('RGB',(168,96),'#817360')
    glow=Image.new('RGB',image.size)
    d,e=ImageDraw.Draw(image),ImageDraw.Draw(glow)
    for floor in range(3):
        y=floor*32
        for i in range(4):
            x=i*42+7
            d.rectangle((x,y+3,x+25,y+27),fill='#454844')
            d.rectangle((x+2,y+6,x+22,y+26),fill='#5b5d58')
            if (i,floor) in ((1,1),(3,2)):
                e.rectangle((x+2,y+6,x+22,y+26),fill='#a59b7d')
            for pen,color in ((d,'#514b41'),(e,'black')):
                pen.line((x+12,y+5,x+12,y+27),fill=color)
                pen.line((x+1,y+11,x+24,y+11),fill=color)
        d.rectangle((0,y+28,167,y+31),fill='#9b8d7a')
    return b.material('延安室内 · 病房敞廊阴影及深色钢窗',rough=.89,texture=png(palette_image(image)),
                      emissive='#ac9d85',emissive_texture=png(palette_image(glow)))


def huadong(b):
    wall = wall_finish(b,True)
    plaster=b.material('洗石子外粉刷','#ad9d87',rough=.89)
    stone=b.material('南楼石质柱身','#c3b39d',rough=.83)
    band=b.material('米灰石质线脚','#cfc0a8',rough=.8)
    slate=b.material('南楼屋面灰瓦','#68685f',rough=.93)
    # Measurements transferred from the architect's original plan: west and east
    # pavilions of the southern ward, northern service range and the central connector.
    # The old map's southern rectangle continues ~33 m into the separate western plot.
    rear=rect(-22.4,-7.2,22.4,7.2)
    passage=rect(-5.25,7.2,5.25,25.2)
    south=rect(-54.1,25.2,44.2,39.8)
    for ring,top in [(rear,19.6),(passage,16.2),(south,18.95)]:
        levels=4 if ring is passage else 5
        shell(b,wall,slate,ring,0,top,0,levels,5,3.7)
    # Shallow side stair towers on the 1926 plan beside the northern ward wall.
    for x,z,w,depth in [(-33,23.7,10.7,3.0),(31.4,23.45,11,3.5),(-7.5,16,4.5,10.3)]:
        ring=rect(x-w/2,z-depth/2,x+w/2,z+depth/2)
        if x!=-7.5:
            l,r=x-w/2,x+w/2
            # Faceted noses of the stair turrets are apparent on the ward's north elevation.
            ring=[(l,z+depth/2),(l,z-depth/2+.7),(l+.95,z-depth/2),
                  (r-.95,z-depth/2),(r,z-depth/2+.7),(r,z+depth/2)]
        shell(b,wall,slate,ring,0,18.3,0,5,5,3.35)
    b.box(band,-22.65,-7.45,22.65,7.45,16.15,16.42)
    # Upper attic is local, so the five-storey ward frontage stays legible.
    shell(b,wall,slate,rect(-15.0,-4.7,14.7,3.8),19.6,21.50,4,5,5,3.7)
    b.box(band,-15.2,-4.9,14.9,4,21.5,21.88)
    gallery=ward_gallery_finish(b)
    for x0,x1 in [(-54.1,-38.0),(-17.4,7.4),(28.1,44.2)]:
        cx=(x0+x1)/2
        width=x1-x0
        b.surface(gallery,[(x0,4.28,39.83),(x1,4.28,39.83),(x1,14.86,39.83),(x0,14.86,39.83)],
                  [(0,1),(width/16,1),(width/16,0),(0,0)])
        # Deep south loggias read as recesses behind the columns, especially from oblique views.
        n=6 if width>20 else 4
        for j in range(n):
            x=x0+.65+j*(width-1.3)/(n-1)
            b.box(stone,x-.41,39.65,x+.41,41.4,.10,4.3)
            b.drum(stone,x,40.80,.42,4.26,14.52,upper=.34,n=8)
            b.box(band,x-.56,40.18,x+.56,41.42,14.50,14.90)
        for lo,hi in [(4.05,4.35),(14.87,15.22),(18.23,18.60)]:
            b.box(band,x0-.25,39.45,x1+.25,41.75,lo,hi)
        for j in range(n-1):
            gap=(width-1.3)/(n-1)
            arch_spandrel(b,plaster,x0+.65+(j+.5)*gap,gap-.78,40.43,41.32,1.92,4.05)
        pediment(b,plaster,band,cx,width+.52,39.30,41.80,18.6,2.35)
    for x0,x1 in [(-38,-17.4),(7.4,28.1)]:
        b.box(band,x0,39.55,x1,40.35,15.0,15.28)
        b.box(band,x0,39.55,x1,40.35,18.65,18.95)
        b.box(band,x0,39.63,x1,40.05,19.74,19.93)
        count=round((x1-x0)/.86)
        for j in range(count):
            x=x0+(j+.5)*(x1-x0)/count
            b.surface(stone,[(x-.12,18.94,39.95),(x+.12,18.94,39.95),
                             (x+.095,19.75,39.95),(x-.095,19.75,39.95)])


def haig(b,mapped):
    wall=wall_finish(b,False)
    finish=b.material('海格公寓 · 半压毛砂浆','#c3aa8a',rough=.94)
    stone=b.material('海格花园门廊 · 砂岩','#ccba9e',rough=.87)
    tile=b.material('西班牙式坡檐 · 红棕筒瓦','#955a45',rough=.88)
    roof=b.material('平屋顶及平台','#87847a',rough=.91)
    bronze=b.material('铸铁花栏','#59564d',metal=.20,rough=.63)
    ring=[b.local(*p) for p in mapped]
    shell(b,wall,roof,ring,0,26.8,0,8,10,3.8)
    shell(b,wall,roof,rect(-21.8,-13.3,21.8,-.92),26.8,30.25,8,9,10,3.7)
    # The top occupied floor recedes again behind the visible terracotta eaves.
    shell(b,wall,roof,rect(-17,-11.8,17,-2.2),30.25,32.72,9,10,10,3.65)
    hipped_roof(b,tile,-17.65,-12.4,17.65,-1.55,32.72,1.58)
    for side in (-1,1):
        x=side*9.4
        b.box(finish,x-2.22,-.91,x+2.22,.38,26.76,29.52)
        pediment(b,finish,tile,x,4.54,-.91,.43,29.52,1.03)
    # Four recessed garden-facing stacks of Spanish balconies, with masonry lips and metal rails.
    for floor in range(2,8):
        base=floor*3.35+.10
        for x in (-23.9,-4.25,4.25,23.9):
            balcony_width=3.53
            b.box(stone,x-balcony_width/2,-.06,x+balcony_width/2,.64,base,base+.13)
            for h in (.47,1.03):
                b.surface(bronze,[(x-1.74,base+h,.58),(x+1.74,base+h,.58),
                                   (x+1.74,base+h+.055,.58),(x-1.74,base+h+.055,.58)])
            for off in (-1.68,-.84,0,.84,1.68):
                b.surface(bronze,[(x+off-.028,base+.16,.58),(x+off+.028,base+.16,.58),
                                   (x+off+.028,base+1.07,.58),(x+off-.028,base+1.07,.58)])
    garden_front(b,stone,finish,tile)
    for x in (-1.72,1.72):
        b.box(stone,x-.35,-.05,x+.35,2.75,.02,2.0)
    arch_spandrel(b,stone,0,2.75,-.04,2.75,1.95,4.12)
    pediment(b,stone,stone,0,4.08,-.04,2.75,4.12,.65)
    for step in range(3):
        b.box(stone,-2.05,2.70,2.05,3.00+(2-step)*.32,.01,.10+.10*step)


def main():
    survey=json.loads(SURVEY.read_text())
    with gzip.open(OUT/'corridor.json.gz') as f:
        rows={row[5]:row[1] for row in json.load(f)['rows']}
    entries=[]
    for site in survey['buildings']:
        b=Building(site)
        if site['id']=='yanan-huadong-south':
            huadong(b)
        else:
            haig(b,rows[site['replaceIds'][0]])
        path=OUT/(site['id']+'.glb')
        b.mesh.write(path)
        bounds=[round(f(point[k] for point in b.extents),2) for f,k in [(min,0),(min,2),(max,0),(max,2)]]
        wall_shapes=[w[2] for w in b.collisions if w[0]<1]
        cx,cz=[round((bounds[i]+bounds[i+2])/2,2) for i in (0,1)]
        entry={k:site[k] for k in ('id','name','street','district','replaceIds')}
        entry.update(kind='huashan-frontage',role='building',url='assets/shanghai/yanan/'+path.name,
                     revision=hashlib.sha256(path.read_bytes()).hexdigest()[:12],
                     position=[site['origin'][0],0,site['origin'][1]],center=[cx,cz],bounds=bounds,radius=900,
                     walls=b.collisions,footprints=wall_shapes,credit='© OpenStreetMap contributors · 上海市实景核对与游戏原创建筑')
        entries.append(entry)
    (OUT/'huashan-frontages-entries.json').write_text(json.dumps(entries,ensure_ascii=False,separators=(',',':'))+'\n')


if __name__=='__main__':
    main()
