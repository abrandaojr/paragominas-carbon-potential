"""Prepare the opening story: one recent satellite scene and 41 years of forest cover.

Output in outputs/site/dist: scene.jpg, scene_small.jpg, data/forest_years.bin.gz, data/story.json.
"""
from pathlib import Path
import gzip
import json
import numpy as np
import rasterio
from PIL import Image
from rasterio.windows import Window

P = Path(__file__).resolve().parents[1]
OUT = P / 'outputs/site/dist'
SCENE = 'S2C_22MHB_20260703_0_L2A'   # Copernicus Sentinel-2, July 3, 2026, 0.1% cloud
URL = f'/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/22/M/HB/2026/7/{SCENE}/TCI.tif'
WINDOW = (3650, 7560, 4000, 2250)    # column, row, width, height in 10 m pixels; inside Paragominas
raw = P / 'work/img/scene.npy'
raw.parent.mkdir(parents=True, exist_ok=True)
if not raw.exists():
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open(URL) as d:
        np.save(raw, d.read(window=Window(*WINDOW)))
a = np.load(raw).transpose(1, 2, 0) / 255
a = np.clip(a * 1.3, 0, 1) ** .66                       # brightened for screens; no pixel was added or removed
im = Image.fromarray((a * 255).astype('uint8'))
im.resize((2400, 1350), Image.LANCZOS).save(OUT / 'scene.jpg', quality=80, optimize=True, progressive=True)
im.crop((2200, 0, 4000, 2250)).resize((960, 1200), Image.LANCZOS).save(OUT / 'scene_small.jpg', quality=78, optimize=True, progressive=True)

# Forest in at least half of each 300 m block, one bit per block and year; later years keep only the change.
L = P / 'work/layers'
mask = np.load(L / 'mask.npy') > 0
mb = np.load(L / 'mapbiomas.npy', mmap_mode='r')
r, c = np.where(mask.any(1))[0], np.where(mask.any(0))[0]
F = 10
h, w = (r[-1] - r[0]) // F + 1, (c[-1] - c[0]) // F + 1
win = (slice(r[0], r[0] + h * F), slice(c[0], c[0] + w * F))
block = lambda x: x[win].reshape(h, F, w, F).sum((1, 3))
inside = block(mask)
frames, ha = [np.packbits(inside >= 50)], []
last = None
for y in range(41):
    f = (mb[y] == 3) & mask
    ha.append(round(int(f.sum()) * .09))
    now = np.packbits((block(f) * 2 >= inside) & (inside >= 50))
    frames.append(now if last is None else now ^ last)
    last = now
(OUT / 'data/forest_years.bin.gz').write_bytes(gzip.compress(np.concatenate(frames).tobytes(), 9, mtime=0))
t = json.loads((P / 'outputs/placebo_test.json').read_text())[0]
(OUT / 'data/story.json').write_text(json.dumps({
    'width': int(w), 'height': int(h), 'first_year': 1985, 'forest_ha': ha,
    'forecast_ha_yr': t['methods']['historical_mean']['baseline_ha_yr'], 'observed_ha_yr': t['observed_ha_yr'], 'areas': t['cells'],
    'forecast_ratio_95': [round(1 + v / 100, 2) for v in t['methods']['historical_mean']['net_bias_95']],
    'scene': {'id': SCENE, 'date': '2026-07-03', 'source': 'Contains modified Copernicus Sentinel data 2026'}}))
print(w, h, ha[0], ha[-1], {f.name: f.stat().st_size for f in (OUT / 'scene.jpg', OUT / 'scene_small.jpg', OUT / 'data/forest_years.bin.gz')})
