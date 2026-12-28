"""Draw the CarbonWorth AI mark: a hexagon (carbon ring) around a rising price line whose points are linked nodes.

Original geometry, no external asset. Writes the web icon and the 3840 x 2160 logo at 600 dpi.
"""
from pathlib import Path
import json
import math
from PIL import Image, ImageDraw, ImageFont

P = Path(__file__).resolve().parents[1]
ROOT = P.parents[2]
tok = json.loads((ROOT / 'shared/visual_identity/identity_tokens.json').read_text())['color']
ACCENT = '#B4500F'
NODES = [(18, 42), (28, 31), (36, 37), (43.5, 25)]


def mark(size, color, ss=6):
    k = size * ss / 64
    im = Image.new('RGBA', (size * ss,) * 2, color + '00')
    d = ImageDraw.Draw(im)
    dot = lambda x, y, r, c: d.ellipse([(x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k], fill=c)
    hexagon = [(32 + 28 * math.cos(math.radians(a)), 32 + 28 * math.sin(math.radians(a))) for a in range(-90, 270, 60)]
    for line, w in ((hexagon + hexagon[:1], 5), (NODES, 3.4)):
        d.line([(x * k, y * k) for x, y in line], fill=color, width=round(w * k))
    for x, y in hexagon:
        dot(x, y, 2.5, color)
    for x, y in NODES[:-1]:
        dot(x, y, 4.2, color)
    dot(*NODES[-1], 5, ACCENT)
    return im.resize((size, size), Image.LANCZOS)


(P / 'outputs/logo').mkdir(exist_ok=True)
fonts = lambda s: [ImageFont.truetype(str(P / f'inputs/vendor/sourcesans3-{w}.ttf'), s) for w in ('semibold', 'regular')]
size, side, gap, space = 430, 620, 130, 95
bold, light = fonts(size)
f = min(1, 3300 / (side + gap + bold.getlength('CarbonWorth') + space + light.getlength('AI')))
bold, light = fonts(int(size * f))
side, gap, space = int(side * f), gap * f, space * f
w1 = bold.getlength('CarbonWorth')
x = (3840 - (side + gap + w1 + space + light.getlength('AI'))) / 2
page = Image.new('RGB', (3840, 2160), tok['white'])
m = mark(side, tok['forest'])
page.paste(m, (int(x), 1080 - side // 2), m)
d = ImageDraw.Draw(page)
d.text((x + side + gap, 1080), 'CarbonWorth', font=bold, fill=tok['forest'], anchor='lm')
d.text((x + side + gap + w1 + space, 1080), 'AI', font=light, fill=tok['forest'], anchor='lm')
page.save(P / 'outputs/logo/carbonworth_logo.png', dpi=(600, 600))
icon = Image.new('RGB', (192, 192), tok['white'])
i = mark(184, tok['forest'])
icon.paste(i, (4, 4), i)
icon.save(P / 'outputs/site/dist/icon.png')
