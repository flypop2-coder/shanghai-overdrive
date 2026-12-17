"""Draw original game hull plating, draft graduations and fictional vessel names.
Requires Pillow and NumPy. Write to the model input directory before running
build_cargo_fleet.py. Pass a Chinese font file as an optional second argument.
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

out=Path(sys.argv[1])
font_path=sys.argv[2] if len(sys.argv)>2 else '/System/Library/Fonts/Hiragino Sans GB.ttc'
font=ImageFont.truetype(font_path,19)
small=ImageFont.truetype(font_path,11)
for number,(ship,rgb,title) in enumerate([
    ('bulk',(54,69,65),'浦航 · 丰谷'),('container',(40,55,67),'浦航 · 锦程'),
    ('cement',(55,63,64),'浦航 · 江砼'),('pusher',(55,59,54),'浦驳 · 汇流')]):
    rng=np.random.default_rng(1729+number)
    h,w=160,2048
    y,x=np.indices((h,w))
    patina=.85*rng.standard_normal((h,w))+2*np.sin(x/148+.4*np.cos(y/21))
    patina+=np.interp(x[0],np.arange(0,w+66,66),rng.normal(0,1.5,len(np.arange(0,w+66,66))))[None,:]
    patina-=7*np.exp(-((y-111)/13)**2)
    im=Image.fromarray(np.uint8(np.clip(np.array(rgb)[None,None,:]+patina[:,:,None],0,255)))
    d=ImageDraw.Draw(im)
    for j in range(2):
        for u in range(j*55+17,w,111):
            d.line((u,j*66,u,j*66+64),fill=tuple(c-5 for c in rgb))
    d.line((0,66,w,66),fill=tuple(c-5 for c in rgb))
    for u in (185,1788):
        d.text((u,86),title,font=font,fill=(205,208,195),anchor='lm')
    for u in [146,1000,1910]:
        for j in range(7):
            row=70+j*7
            d.line((u,row,u+6+j%2*4,row),fill=(194,188,164),width=2)
    im.save(out/(ship+'-hull.jpg'),quality=83,subsampling=0,optimize=True)
