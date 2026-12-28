"""Draw the StandScope AI mark: a lens that holds a stand of trees, also read as bars of evidence.

Original geometry, no external asset. Writes the web icon and the 3840 x 2160 logo at 600 dpi.
"""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

P = Path(__file__).resolve().parents[1]
ROOT = P.parents[2]
tok = json.loads((ROOT / 'shared/visual_identity/identity_tokens.json').read_text())['color']


def mark(size, color, ss=4):
    k = size * ss / 64
    ring, stand, lens = (Image.new('L', (size * ss,) * 2, 0) for _ in range(3))
    ImageDraw.Draw(ring).ellipse([1.5*k, 1.5*k, 62.5*k, 62.5*k], fill=255)
    ImageDraw.Draw(ring).ellipse([6.5*k, 6.5*k, 57.5*k, 57.5*k], fill=0)
    ImageDraw.Draw(lens).ellipse([10*k, 10*k, 54*k, 54*k], fill=255)
    d = ImageDraw.Draw(stand)
    for x, y in ((15, 31), (27.2, 15), (39.4, 24)):
        d.rounded_rectangle([x*k, y*k, (x+9.6)*k, 72*k], 4.8*k, fill=255)
    a = Image.composite(stand, ring, lens).resize((size, size), Image.LANCZOS)
    out = Image.new('RGBA', (size, size), color + '00')
    out.putalpha(a)
    return out


(P / 'outputs/logo').mkdir(exist_ok=True)
page = Image.new('RGB', (3840, 2160), tok['white'])
m = mark(1000, tok['forest'])
bold, light = (ImageFont.truetype(str(P / f'inputs/vendor/sourcesans3-{w}.ttf'), 470) for w in ('semibold', 'regular'))
w1, w2 = bold.getlength('StandScope'), light.getlength('AI')
scale = 1
total = 620 + 130 + w1 + 100 + w2
f = min(1, 3300 / total)
bold, light = (ImageFont.truetype(str(P / f'inputs/vendor/sourcesans3-{w}.ttf'), int(470 * f)) for w in ('semibold', 'regular'))
ms = int(620 * f)
m = mark(ms, tok['forest'])
w1, w2 = bold.getlength('StandScope'), light.getlength('AI')
x = (3840 - (ms + 130*f + w1 + 100*f + w2)) / 2
page.paste(m, (int(x), 1080 - ms // 2), m)
d = ImageDraw.Draw(page)
x += ms + 130 * f
d.text((x, 1080), 'StandScope', font=bold, fill=tok['forest'], anchor='lm')
d.text((x + w1 + 100 * f, 1080), 'AI', font=light, fill=tok['forest'], anchor='lm')
page.save(P / 'outputs/logo/standscope_logo.png', dpi=(600, 600))
icon = Image.new('RGB', (192, 192), tok['white'])
i = mark(176, tok['forest'])
icon.paste(i, (8, 8), i)
icon.save(P / 'outputs/site/dist/icon.png')
