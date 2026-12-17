"""Rasterize the two fixed architectural inscriptions; font file is an input, not distributed.

Run with Pillow and a MaShanZheng-Regular.ttf from github.com/google/fonts/tree/main/ofl/mashanzheng.
The relief highlight and shadow are drawn from the glyph mask, not copied from a campus photo.
"""
import argparse
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[1] / "dist/assets/streets/fengxian"


def inscription(font_file, words, width, height, filename, body, bright, shade):
    scale = 2
    size = (width * scale, height * scale)
    font = ImageFont.truetype(str(font_file), round(size[1] * .97))
    mask = Image.new("L", size)
    pen = ImageDraw.Draw(mask)
    for i, char in enumerate(words):
        box = font.getbbox(char)
        x = size[0] * (i + .5) / len(words) - (box[0] + box[2]) / 2
        y = (size[1] - box[1] - box[3]) / 2
        pen.text((x, y), char, fill=255, font=font)
    image = Image.new("RGBA", size)
    shadow = ImageChops.offset(mask, 4, 5)
    image.paste((*shade, 255), (0, 0, *size), shadow)
    image.paste((*body, 255), (0, 0, *size), mask)
    edge = ImageChops.subtract(mask, ImageChops.offset(mask, 2, 3))
    image.paste((*bright, 255), (0, 0, *size), edge)
    image.resize((width, height), Image.Resampling.LANCZOS).save(OUT / filename, lossless=True, method=6)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("font", type=Path)
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True, parents=True)
    inscription(args.font, "上海电子信息职业技术学院", 1536, 100, "west-gate-name.webp",
                (231, 197, 103), (255, 242, 176), (104, 79, 43))
    inscription(args.font, "图文信息中心", 640, 112, "library-name.webp",
                (41, 102, 158), (130, 177, 210), (26, 50, 77))
