"""Trace only the openings on the four photographic street facade swatches."""
from pathlib import Path
from PIL import Image, ImageDraw

SIZE = 256
ROOT = Path(__file__).resolve().parents[1]/"dist/assets/streets"


def polygon(draw, points, level=255):
    draw.polygon([(round(x*SIZE*3),round(y*SIZE*3)) for x,y in points], fill=level)


def opening(draw, left, top, right, bottom, level=255):
    polygon(draw,[(left,top),(right,top),(right,bottom),(left,bottom)],level)


atlas = Image.new("L",(SIZE*2,SIZE*2))
for i in range(4):
    mask = Image.new("L",(SIZE*3,SIZE*3))
    draw=ImageDraw.Draw(mask)
    if i==0:  # Shanghai clerestory. Tracery and sill are opaque, blinds transmit less.
        polygon(draw,[(.501,.148),(.596,.131),(.587,.388),(.486,.405)],185)
        polygon(draw,[(.607,.128),(.696,.116),(.687,.383),(.600,.389)])
        polygon(draw,[(.485,.418),(.585,.402),(.581,.480),(.484,.491)],170)
        polygon(draw,[(.601,.403),(.683,.391),(.681,.463),(.596,.474)],190)
        polygon(draw,[(.485,.523),(.577,.508),(.575,.583),(.481,.591)],225)
        polygon(draw,[(.481,.609),(.574,.602),(.566,.761),(.476,.770)],145)
        polygon(draw,[(.474,.790),(.562,.780),(.560,.844),(.472,.848)],120)
        polygon(draw,[(.590,.507),(.678,.490),(.663,.838),(.575,.845)],200)
    elif i==1:  # Open glass bays between the photographed metal mullions.
        for left,right in [(0,.012),(.043,.137),(.177,.261),(.307,.391),(.443,.492),
                           (.538,.753),(.842,.925),(.975,1)]:
            for top,bottom in [(0,.383),(.432,.954)]:
                opening(draw,left,top,right,bottom)
    elif i==2:  # Recess behind the awning. The cloth and reveal stay dark.
        polygon(draw,[(.501,.326),(.574,.338),(.593,.680),(.494,.682)],110)
        polygon(draw,[(.605,.342),(.698,.379),(.691,.681),(.611,.681)])
    else:  # Storefront: original solid frames, fascia and plinth.
        polygon(draw,[(.066,.129),(.151,.120),(.155,.928),(.069,.914)],150)
        polygon(draw,[(.216,.081),(.374,.063),(.387,.786),(.218,.773)])
        polygon(draw,[(.450,.057),(.876,.015),(.868,.789),(.453,.806)],240)
        polygon(draw,[(.924,.020),(.998,.012),(.998,.819),(.919,.801)],220)
    atlas.paste(mask.resize((SIZE,SIZE),Image.Resampling.LANCZOS),((i%2)*SIZE,(i//2)*SIZE))
atlas.save(ROOT/"window-apertures.png",optimize=True)
