"""Summarize public world maps on a 0.1 degree grid for the tropics, 30 N to 30 S: outputs/site/dist/data/world.bin.gz.

Six bytes per cell: forest biomass (2 t/ha steps), its relative error (percent), main cause of tree loss, and the
shares of loss cells caused by clearing, by permanent farms and mining, and by wildfire (steps of 1/200).
"""
from pathlib import Path
import gzip
import numpy as np
import rasterio
from rasterio.windows import from_bounds

P = Path(__file__).resolve().parents[1]
S = P.parents[1] / '01_shared_data'
B = S / 'esa_cci_biomass/00_raw/v6_0_aggregated'
H, W = 600, 3600


def read(path, band):
    with rasterio.open(path) as d:
        return d.read(band, window=from_bounds(-180, -30, 180, 30, d.transform))


a = read(B / 'ESACCI-BIOMASS-L4-AGB-MERGED-1000m-fv6.0.tif', 8).astype('float32')          # band 8 is 2020
f = a.shape[0] // H
blocks = lambda x: x.reshape(H, f, W, f).swapaxes(1, 2).reshape(H, W, f * f)
b = blocks(a)
total = b.sum(2)
density = np.divide((b * b).sum(2), total, out=np.zeros_like(total), where=total > 0)       # weighted by biomass, so pasture hardly counts
mean, sd = (read(B / f'ESACCI-BIOMASS-L4-{n}-MERGED-10000m-fv6.0.tif', 8).astype('float32') for n in ('AGB', 'AGB_SD'))
error = np.divide(sd, mean, out=np.zeros_like(sd), where=mean > 0)
c = blocks(read(S / 'wri_forest_loss_drivers/00_raw/drivers_forest_loss_1km_2001_2025_v1_3.tif', 1))
count = np.stack([(c == k).sum(2) for k in range(1, 8)])                                    # farms, mining, shifting, logging, wildfire, towns, other natural
# Cells with fewer than five loss pixels borrow from the cells around them.
near = sum(np.roll(np.roll(count, y, 1), x, 2) for y in (-1, 0, 1) for x in (-1, 0, 1))
count = np.where(count.sum(0) >= 5, count, near)
n = count.sum(0)
share = lambda *k: np.divide(sum(count[i - 1] for i in k), n, out=np.zeros((H, W)), where=n > 0)
cause = np.where(n > 0, count.argmax(0) + 1, 0)
out = np.stack([np.clip(np.round(density / 2), 0, 255), np.clip(np.round(error * 100), 0, 255), cause, share(1, 2, 3, 6) * 200, share(1, 2) * 200, share(5) * 200]).round().astype('uint8')
(P / 'outputs/site/dist/data/world.bin.gz').write_bytes(gzip.compress(out.tobytes(), 9, mtime=0))
i = (int((30 + 3.1) * 10), int((180 - 47.6) * 10))
print('size', (P / 'outputs/site/dist/data/world.bin.gz').stat().st_size, 'near Paragominas', out[:, i[0], i[1]], density[i], mean[i], error[i])
