"""Generate repeatable leaf, winter bedding and branch cutouts for the Bund plazas.

The wall's large patterns are modelled in metres. These tiles describe leaf-scale
colour and shape; the site photographs are references, never texture sources.
"""
import io
import math
import random

import numpy as np
from PIL import Image, ImageDraw


def encode(image, colors=120):
    output = io.BytesIO()
    image.quantize(colors=colors, dither=Image.Dither.NONE).save(output, format='PNG', optimize=True)
    return output.getvalue()


def shade(color, factor):
    return tuple(max(0, min(255, round(value * factor))) for value in color)


def lance(draw, x, y, length, breadth, angle, color, highlight=False):
    """A two-sided lanceolate leaf, with a lighter half catching the sky."""
    dx, dy = math.cos(angle) * length, math.sin(angle) * length
    nx, ny = -math.sin(angle) * breadth, math.cos(angle) * breadth
    mid = (x + .48 * dx, y + .48 * dy)
    tip = (x + dx, y + dy)
    left = (mid[0] + nx, mid[1] + ny)
    right = (mid[0] - nx, mid[1] - ny)
    draw.polygon([(x, y), left, tip, right], fill=color)
    if highlight:
        draw.polygon([(x, y), left, tip, mid], fill=shade(color, 1.19))


def ground_tile(kind):
    # Each tile covers about a square metre. The three height bands have distinct
    # leaf shapes, scattered blooms and overlapping shadow, even where seen obliquely.
    recipes = {
        'hedge': (3821, (48, 59, 35), ((57, 72, 40), (65, 77, 46), (72, 81, 49))),
        'silver': (7462, (50, 58, 51), ((56, 69, 60), (73, 84, 75), (88, 98, 86))),
        'viola': (2518, (48, 57, 41), ((60, 72, 47), (67, 78, 51), (78, 88, 60))),
        'gravel': (5810, (122, 119, 105), ((154, 151, 132), (181, 176, 157), (192, 187, 169))),
    }
    seed, ground, leaves = recipes[kind]
    rand = random.Random(seed)
    size = 192
    yy,xx=np.mgrid[:size,:size];phase=math.tau/size
    variation=(4*np.sin(phase*(xx+2*yy)) + 2*np.cos(phase*(4*xx-yy))
               +np.random.default_rng(seed).normal(0,3.0,(size,size)))
    im=Image.fromarray(np.clip(np.asarray(ground)+variation[:,:,None],0,255).astype('uint8'))
    draw = ImageDraw.Draw(im)
    # Draw across edges on neighbouring copies so that the tile has a seamless repeat.
    def copies(x, y, margin=14):
        return [(x + dx, y + dy) for dx in (0, size, -size) for dy in (0, size, -size)
                if -margin < x + dx < size + margin and -margin < y + dy < size + margin]
    if kind == 'gravel':
        for _ in range(4400):
            x, y = rand.uniform(0, size), rand.uniform(0, size)
            radius, tint = rand.uniform(.7, 2.1), shade(rand.choice(leaves), rand.uniform(.82, 1.08))
            for px, py in copies(x, y, 3):
                draw.ellipse((px-radius, py-radius*.72, px+radius, py+radius*.75), fill=tint)
        return encode(im, 70)
    # Staggered pockets of winter transplants expose some pale felt or mineral
    # medium between the darker crowns in the silvery middle strip.
    if kind=='silver':
        for j in range(9):
            for i in range(11):
                x=(i+.5*(j%2))*size/11+rand.uniform(-2,2);y=j*size/9+rand.uniform(-1.8,1.8)
                for px,py in copies(x,y):
                    draw.arc((px-5,py-3,px+6,py+4),40,145,fill=(102,107,99),width=1)
                for _ in range(5):
                    ox,oy=rand.uniform(-5,5),rand.uniform(-1.5,2.2)
                    for px,py in copies(x+ox,y+oy):draw.point((px,py),fill=(115,120,112))
    for _ in range(1350 if kind=='hedge' else 800):
        x,y=rand.uniform(0,size),rand.uniform(0,size)
        angle=rand.uniform(-math.pi,math.pi);length=rand.uniform(2.0,4.8)
        tone=rand.uniform(.78,1.11);count=rand.choice((3,4,5))
        for j in range(count):
            along=j*length*.46;xx=x+math.cos(angle)*along;yy=y+math.sin(angle)*along
            direction=angle+(-1)**j*rand.uniform(.45,1.07)
            radius=length*rand.uniform(.68,1.18);breadth=radius*(.20 if kind=='hedge' else .33)
            tint=shade(rand.choice(leaves),tone*rand.uniform(.88,1.10))
            for px,py in copies(xx,yy):lance(draw,px,py,radius,breadth,direction,tint,highlight=j%2==0)
    if kind == 'viola':
        for _ in range(44):
            x, y = rand.uniform(0, size), rand.uniform(0, size)
            radius = rand.uniform(1.25, 2.30)
            tint = rand.choice([(166, 146, 185), (128, 114, 153), (201, 181, 107), (211, 202, 166)])
            for px, py in copies(x, y):
                for j in range(5):
                    angle = j * math.tau / 5
                    cx, cy = px+radius*math.cos(angle)*.65, py+radius*math.sin(angle)*.65
                    draw.ellipse((cx-radius*.56, cy-radius*.5, cx+radius*.56, cy+radius*.45), fill=tint)
                draw.point((px,py),fill=(170,137,77))
    return encode(im)


def spray_tile(spikes=False):
    """Silhouetted twigs or snapdragon racemes on a transparent background."""
    rand = random.Random(8061 if spikes else 3280)
    im = Image.new('RGBA', (256,256), (60, 75, 48, 0))
    draw = ImageDraw.Draw(im)
    if spikes:
        for j in range(17):
            x = 18 + j * 13 + rand.uniform(-8, 8)
            tip_x, tip_y = x + rand.uniform(-26, 26), rand.uniform(15, 131)
            draw.line([(x, 246), (tip_x, tip_y + 4)], fill=(82, 92, 53), width=2)
            for k in range(10):
                t = k / 13; sx, sy = x+(tip_x-x)*t, 246+(tip_y-246)*t
                lance(draw, sx, sy, rand.uniform(20, 31), 4.5, -1.58+(-1)**k*.82, (89, 105, 76), True)
            blush = rand.choice([(204,98,95),(209,119,109),(220,136,116),(191,92,97),(210,147,134)])
            for k in range(9):
                t = k / 9; sx, sy = tip_x+(x-tip_x)*t*.31, tip_y+(246-tip_y)*t*.31
                r = 3.1 + 3.9*t; sign = (-1)**k
                draw.ellipse((sx-r+sign*r*.6, sy-r*.74, sx+r+sign*r*.6, sy+r*.82), fill=shade(blush,1.14-.22*t))
                draw.point((sx+sign*(r+1), sy-1), fill=(215,154,155))
    else:
        for i in range(19):
            x, y = 128+rand.uniform(-7,7), 241-rand.uniform(0,12)
            ang = math.radians(-155+i*7.2+rand.uniform(-6,6)); length=rand.uniform(102,215)
            last=(x,y)
            for j in range(1, 10):
                t=j/9; px=x+math.cos(ang)*length*t; py=y+math.sin(ang)*length*t-15*math.sin(math.pi*t)
                draw.line([last,(px,py)],fill=(98,92,69),width=2 if j<5 else 1)
                last=(px,py)
                for sign in (-1,1):
                    a=ang+sign*rand.uniform(.43,1.02)
                    tint=shade(rand.choice([(77,88,56),(93,99,65),(95,105,73),(67,79,54)]),rand.uniform(.77,1.12))
                    lance(draw,px,py,rand.uniform(10,23)*(1.05-.35*t),rand.uniform(2.3,4.7),a,tint,True)
    # Keep the cutout edge binary for glTF's alpha mask and its generated mip chain.
    return encode(im, 85)
