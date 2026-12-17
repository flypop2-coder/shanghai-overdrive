"""Build the matching night maps for the imported Shanghai facade UVs."""
import argparse
import hashlib
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from PIL import Image, ImageDraw

SOURCE = "https://gitlab.com/api/v4/projects/flightgear%2Ffgdata/repository/blobs/e65018cd0d7cb3142aa4601a57b849b19e2418a5/raw"
SHA256 = "b395a17ce6f52850bb2ad00b2366a0cee2b843038ee6b881070f3e0cad388bbe"


def flightgear(original):
    if hashlib.sha256(original.read_bytes()).hexdigest() != SHA256:
        raise ValueError("Expected the FlightGear Worldbuild light atlas from " + SOURCE)
    atlas = Image.open(original).convert("RGB")
    if atlas.size != (256,16384):
        raise ValueError("Unexpected FlightGear texture dimensions")
    # The red channel is the original artist's lit window mask, the green is
    # ambient street light. Remove the neutral placeholder used for unmapped
    # textures/roofs. Match the gutters in import_city_scenery.portable_atlas.
    r,g,_ = atlas.split()
    to_mask = [max(0, (v-35)*255//220) for v in range(256)]
    atlas = Image.merge("RGB",(r.point(to_mask),g.point(to_mask),Image.new("L",atlas.size)))
    out = Image.new("RGB",(2048,2048))
    for i in range(8):
        start = 2048*i
        strip = Image.new("RGB",(252,2048))
        strip.paste(atlas.crop((0,start,256,start+2048)).resize((252,2044),Image.Resampling.LANCZOS),(0,2))
        for y,row in ((0,start-2),(1,start-1),(2046,start+2048),(2047,start+2049)):
            src = row % atlas.height
            strip.paste(atlas.crop((0,src,256,src+1)).resize((252,1),Image.Resampling.LANCZOS),(0,y))
        out.paste(strip,(256*i+2,0))
        out.paste(strip.crop((250,0,252,2048)),(256*i,0))
        out.paste(strip.crop((0,0,2,2048)),(256*i+254,0))
    # The matching diffuse photograph retains the full 2048² resolution. A
    # lower-resolution lamp mask keeps antialiasing at distance and limits
    # extra mobile GPU storage to about 5.3 MiB including mipmaps.
    return out.resize((1024,1024),Image.Resampling.LANCZOS)


def huaihai():
    # Positions are in the north-elevation photographs already registered by
    # build_jingan_photo_fronts.py, in a 1024-square rendition of that atlas.
    # The two channels distinguish simulated apartment interiors and interiors
    # actually visible in the photographed shopfronts. Unmarked pixels stay off.
    out = Image.new("RGB",(1024,1024))
    d = ImageDraw.Draw(out)
    for points in (
        [(327,428),(358,427),(355,537),(325,540)],
        [(383,427),(418,427),(418,537),(383,537)],
        [(443,425),(474,425),(480,539),(450,539)],
        [(501,425),(527,425),(522,539),(496,539)],
        [(562,424),(599,425),(594,537),(557,538)],
        [(624,427),(665,428),(666,537),(622,536)],
        [(164,513),(255,513),(253,600),(164,600)],
        [(164,502),(165,480),(176,459),(192,451),(218,451),(242,462),(252,482),(255,502)],
        [(118,468),(132,468),(132,560),(116,563)],
        [(284,470),(298,471),(299,509),(284,509)],
        [(325,661),(431,662),(431,711),(325,712)],
        [(5,651),(146,652),(143,697),(6,698)],
        [(202,652),(306,653),(306,698),(203,698)],
    ):
        d.polygon(points,fill=(0,255,0))
    # Selected adjoining rooms behind the real frames of the curved Bearn
    # Apartments. Pairs remain one interior colour and retain the centre sash.
    for x,y,w,h,gain in (
        (264,90,10,19,119),(286,89,8,19,118),(371,147,21,19,130),
        (410,147,10,18,131),(459,195,15,20,105),(457,244,14,17,83),
        (533,44,5,16,86),(564,46,19,18,91),(567,143,17,18,119),
        (695,192,5,17,98),(716,191,13,19,99),(760,192,6,17,95),
        (850,93,11,17,96),(891,94,8,19,101),(922,92,12,18,98),
        (890,198,8,16,76),
    ):
        x0,y0,x1,y1=x-w//2,y-h//2,x+w//2,y+h//2
        d.rectangle((x0,y0,x1,y1),fill=(gain,0,0))
        if w>=12:d.line((x,y0,x,y1),fill=0,width=1)
        d.line((x0,y0+4,x1,y0+4),fill=0,width=1)
    return out.resize((768,768),Image.Resampling.LANCZOS)


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("atlas",type=Path)
    parser.add_argument("assets",type=Path,help="Game dist/assets folder")
    args=parser.parse_args()
    out=args.assets/"streets"
    flightgear(args.atlas).save(out/"worldbuild-facade-light.webp",lossless=True,method=6)
    huaihai().save(out/"huaihai-interior-mask.webp",lossless=True,method=6)
    with ZipFile(args.assets/"routes/district-worldbuild-source.zip") as existing:
        license=existing.read("COPYING")
    with ZipFile(args.assets/"routes/worldbuild-night-source.zip","w",ZIP_DEFLATED,compresslevel=9) as bundle:
        for name,content in (
            ("atlas_facades_LM.png",args.atlas.read_bytes()),
            ("build_imported_window_lights.py",Path(__file__).read_bytes()),
            ("COPYING",license),
            ("SOURCE.txt",f"FlightGear / OSM2City Worldbuild, GPL version 2.\n{SOURCE}\nSHA256 {SHA256}\n"),
        ):
            bundle.writestr(ZipInfo(name),content,compress_type=ZIP_DEFLATED,compresslevel=9)
