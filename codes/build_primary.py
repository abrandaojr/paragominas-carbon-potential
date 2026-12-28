"""Pack the humid tropical primary forest of 2001 (Turubanova and others, 2018) into one small bitmap per 10 degree tile.

Input: four 30 m maps in imazon/01_shared_data/glad_primary_forest_2001. Output: outputs/site/dist/data/primary/<tile>.bin.gz,
one bit per 0.001 degree cell (about 110 m), set when at least half of its sixteen 30 m cells are primary forest.
"""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import gzip
import json
import numpy as np
import rasterio
from rasterio.windows import Window

P = Path(__file__).resolve().parents[1]
SRC = P.parents[1] / '01_shared_data/glad_primary_forest_2001/00_raw'
OUT = P / 'outputs/site/dist/data/primary'


def tile(job):
    top, left = job
    out = np.zeros((10000, 10000), bool)
    for f in SRC.glob('*.tif'):
        with rasterio.open(f) as d:
            c0, r0 = round((left - d.bounds.left) / .00025), round((d.bounds.top - top) / .00025)
            a, b, x, y = max(0, r0), min(d.height, r0 + 40000), max(0, c0), min(d.width, c0 + 40000)
            if a >= b or x >= y:
                continue
            for r in range(a, b, 4000):
                n = min(4000, b - r)
                v = d.read(1, window=Window(x, r, y - x, n)) == 1
                if not v.any():
                    continue
                full = np.zeros((4000, 40000), bool)
                q = r - r0 - (r - r0) // 4000 * 4000
                k = (r - r0) // 4000
                full = np.zeros((8000, 40000), bool)
                full[q:q + n, x - c0:x - c0 + v.shape[1]] = v
                s = full.reshape(2000, 4, 10000, 4).sum((1, 3)) >= 8
                e = min(10000, k * 1000 + 2000)
                out[k * 1000:e] |= s[:e - k * 1000]
    if not out.any():
        return None
    name = f'{abs(top):02d}{"S" if top < 0 else "N"}_{abs(left):03d}{"W" if left < 0 else "E"}'
    data = gzip.compress(np.packbits(out).tobytes(), 9, mtime=0)
    (OUT / f'{name}.bin.gz').write_bytes(data)
    return name, len(data)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = [(t, l) for t in range(30, -30, -10) for l in list(range(-120, -30, 10)) + list(range(-20, 60, 10)) + list(range(60, 180, 10))]
    with ProcessPoolExecutor(10) as ex:
        done = [x for x in ex.map(tile, jobs) if x]
    (OUT / 'tiles.json').write_text(json.dumps(sorted(n for n, _ in done)))
    print(len(done), 'tiles', round(sum(s for _, s in done) / 1e6, 1), 'MB; largest', max(done, key=lambda x: x[1]))
