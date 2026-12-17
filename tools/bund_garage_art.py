"""Original painted artwork for the Zhongshan East 1st Road garage, redrawn from street photographs."""
import io
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont


def png(image):
    out = io.BytesIO()
    image.save(out, format='PNG', optimize=True)
    return out.getvalue()


def signage():
    font_file = next(file for file in (
        '/System/Library/Fonts/STHeiti Medium.ttc',
        '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
    ) if Path(file).exists())

    def label(draw, text, x, y, size, color, anchor='mm'):
        font = ImageFont.truetype(font_file, size)
        draw.text((x, y), text, fill=color, font=font, anchor=anchor)

    navy, white, ink, red = '#29283e', '#f7f2dc', '#211e20', '#a82835'
    atlas = Image.new('RGB', (1024, 512), navy)
    regions = {}

    def panel(key, x, y, width, height, painter, background=navy):
        # A two-pixel gutter on each side prevents neighbouring signs leaking into distant mips.
        board = Image.new('RGB', (width, height), background)
        painter(ImageDraw.Draw(board), width, height)
        atlas.paste(board, (x, y))
        regions[key] = ((x+.5)/atlas.width, (y+.5)/atlas.height,
                        (x+width-.5)/atlas.width, (y+height-.5)/atlas.height)

    def name(d, w, h):
        d.rectangle((0, 0, 83, h), fill='#e2dccd')
        for x in range(5, 82, 8):
            for y in range(3, h, 8):
                d.ellipse((x, y, x+1, y+1), fill='#837e76')
        label(d, 'P', 42, 57, 107, '#292973')
        d.rounded_rectangle((48, 93, 71, 103), radius=3, fill='#34347d')
        label(d, '外滩停车库', 299, 58, 80, '#0b0a12')
        label(d, '外滩停车库', 296, 55, 80, white)

    def regulation(icon_names):
        def paint(d, w, h):
            for i, what in enumerate(icon_names):
                x, y = round((i+.5)*w/len(icon_names)), h//2
                r = 39
                d.ellipse((x-r+2, y-r+3, x+r+2, y+r+3), fill='#161521')
                d.ellipse((x-r, y-r, x+r, y+r), fill=red)
                d.ellipse((x-r+6, y-r+6, x+r-6, y+r-6), fill=white)
                if what == 'speed':
                    label(d, '5', x, y+1, 47, ink)
                elif what == 'height':
                    label(d, '1.9m', x, y+1, 25, ink)
                    for sy in (-1, 1):
                        d.polygon([(x-9,y+sy*27),(x+9,y+sy*27),(x,y+sy*18)], fill=ink)
                elif what == 'bike':
                    for dx in (-17, 16):
                        d.ellipse((x+dx-9, y, x+dx+9, y+18), outline=ink, width=3)
                    d.line([(x-17,y+9),(x-6,y-8),(x+5,y+8),(x-17,y+9)],fill=ink,width=3)
                    d.line([(x+5,y+8),(x+13,y-12),(x+17,y+9)],fill=ink,width=3)
                    d.line((x+9,y-12,x+19,y-14), fill=ink, width=3)
                elif what == 'horn':
                    d.polygon([(x-20,y-5),(x-10,y-5),(x+5,y-14),(x+5,y+13),(x-10,y+4),(x-20,y+4)],fill=ink)
                    for dx in (7,14):
                        d.arc((x+dx-8,y-15,x+dx+8,y+15),295,65,fill=ink,width=3)
                elif what == 'smoke':
                    d.rectangle((x-20,y+6,x+14,y+12),fill=ink)
                    d.rectangle((x+18,y+6,x+21,y+12),fill=ink)
                    d.arc((x+5,y-16,x+22,y+7),260,90,fill=ink,width=3)
                else:
                    d.polygon([(x-13,y+7),(x-9,y-13),(x-3,y-4),(x+2,y-22),(x+8,y-6),(x+13,y-10),(x+15,y+5),(x+7,y+16),(x-5,y+17)],fill=ink)
                    if what == 'sparks':
                        for angle in range(22,168,23):
                            a=math.radians(angle)
                            d.line((x+7+4*math.cos(a), y-6-4*math.sin(a), x+9+22*math.cos(a), y-9-20*math.sin(a)), fill=ink, width=2)
                if what not in ('height','speed'):
                    d.line((x-26, y-26, x+26, y+26), fill=red, width=6)
        return paint

    panel('name', 3, 3, 517, 112, name)
    panel('entry', 528, 3, 168, 112, lambda d,w,h: label(d, '进口', w/2, h/2, 77, white))
    panel('left', 702, 3, 309, 112, regulation(['horn','flame','speed']))
    panel('right', 3, 121, 405, 103, regulation(['height','smoke','bike','sparks']))

    def number(d,w,h):
        d.rounded_rectangle((3,3,w-4,h-4),radius=10,outline='#8b6d3a',width=2)
        label(d,'49',w*.50,h*.46,40,'#2c231b')
        label(d,'中山东一路',w*.50,h*.84,10,'#44372a')
    panel('49', 416, 123, 121, 62, number, '#d8b675')

    def tariff(d,w,h):
        for top,bottom in [(2,57),(61,h-3)]:
            d.rectangle((2,top,w-3,bottom),outline=white,width=2)
        label(d,'外滩停车库',w*.5,20,21,white)
        label(d,'车辆停放须知',w*.5,42,12,white)
        label(d,'公共停车场',w*.5,77,17,white)
        for y in range(93,h-10,10):
            d.line((12,y,w-13,y),fill='#939aab')
            for cx in range(14,w-12,7):
                if (cx//7+y//10)%5: d.rectangle((cx,y-4,cx+3,y-3),fill='#c4c6cb')
    panel('tariff', 553, 122, 120, 194, tariff)

    def screen(d,w,h):
        d.rectangle((4,5,65,h-6),fill='#e6e1c4')
        d.ellipse((17,14,51,49),fill=red)
        d.ellipse((21,18,47,45),fill='#f5eacc')
        label(d,'P',34,32,19,ink)
        label(d,'入库请减速慢行',220,20,24,'#d9d9ef')
        label(d,'←   停车区',167,54,23,'#e8e7dc')
        d.line((75,71,w-13,71), fill='#7c8eab')
    panel('screen', 3, 231, 386, 82, screen, '#262c7e')
    panel('direction', 690, 122, 210, 110, lambda d,w,h: label(d,'P  →',w/2,h/2,80,white),'#255a91')
    panel('island', 921, 122, 59, 158, lambda d,w,h: [label(d,c,w/2,22+i*36,30,white) for i,c in enumerate('一杆一车')],'#316e6c')
    for i in range(4):
        panel('bay'+str(i), 3+i*148, 323, 139, 62,
              lambda d,w,h,i=i: label(d,'A '+str(i+1).zfill(2),w/2,h/2,41,white), '#415a54')
    return png(atlas), regions


def garden_tiles():
    """Leaf-scale colour and cutout silhouettes for the clipped shrubs and poinsettia-like bracts."""
    import random
    rng = random.Random(8452)

    def leaf(draw,x,y,angle,length,breadth,color):
        dx,dy=math.cos(angle),math.sin(angle)
        mid=(x+dx*length*.51,y+dy*length*.51)
        left=(mid[0]-dy*breadth,mid[1]+dx*breadth)
        right=(mid[0]+dy*breadth,mid[1]-dx*breadth)
        tip=(x+dx*length,y+dy*length)
        draw.polygon([(x,y),left,tip,right],fill=color)
        draw.polygon([(x,y),left,tip,mid],fill=tuple(min(255,round(c*1.16)) for c in color))

    # Seamless, small perspective leaves over a darker woody interior.
    hedge=Image.new('RGB',(160,160),(48,50,36))
    g=ImageDraw.Draw(hedge)
    for _ in range(2200):
        x,y=rng.uniform(0,160),rng.uniform(0,160)
        a=rng.uniform(-math.pi,math.pi);length=rng.uniform(2.8,8.6)
        color=rng.choice([(62,70,45),(68,73,47),(78,75,48),(88,73,49),(100,81,56),(73,56,40)])
        for ox in ([0,-160] if x>151 else [0,160] if x<9 else [0]):
            for oy in ([0,-160] if y>151 else [0,160] if y<9 else [0]):
                leaf(g,x+ox,y+oy,a,length,length*.25,color)

    sprig=Image.new('RGBA',(128,160),(53,62,41,0))
    g=ImageDraw.Draw(sprig)
    for i in range(13):
        root=(64+rng.uniform(-8,8),159-rng.uniform(0,14))
        tx,ty=12+i*8+rng.uniform(-6,6),rng.uniform(6,93)
        g.line((root[0],root[1],tx,ty),fill=(86,78,55),width=2 if i%3==0 else 1)
        ang=math.atan2(ty-root[1],tx-root[0])
        for j in range(1,10):
            t=j*.097
            x,y=root[0]+(tx-root[0])*t,root[1]+(ty-root[1])*t
            for side in (-1,1):
                color=rng.choice([(81,90,57),(70,75,47),(98,99,63),(92,86,57)])
                leaf(g,x,y,ang+side*rng.uniform(.42,1.1),rng.uniform(6,11),rng.uniform(1.5,2.8),color)

    bloom=Image.new('RGBA',(192,136),(83,53,42,0))
    g=ImageDraw.Draw(bloom)
    for i in range(52):
        cx,cy=rng.uniform(8,184),rng.uniform(21,125)
        fall=1-abs(cx-96)/120
        cy+=15*(1-fall)
        g.line((cx,cy,cx+rng.uniform(-5,5),135),fill=(67,76,46),width=2)
        ang=rng.uniform(-math.pi,math.pi)
        for k in range(6):
            leaf(g,cx,cy,ang+k*math.pi/3,rng.uniform(10,20),rng.uniform(3,6),rng.choice([(64,73,41),(82,87,45),(86,48,38),(117,50,42),(142,57,46)]))
        for k in range(5):
            leaf(g,cx,cy,ang+(k+.5)*math.tau/5,rng.uniform(5,12),rng.uniform(1.6,3.1),rng.choice([(144,52,44),(163,58,46),(179,67,53),(153,53,47)]))
        g.point((cx,cy),fill=(168,118,67))
    return png(hedge),png(sprig),png(bloom)
