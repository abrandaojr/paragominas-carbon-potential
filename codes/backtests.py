"""Two local checks that set simulated ranges.

Quantity. At every start year, the average clearing of the previous ten years is used to forecast the next
six, as the tool does today. MapBiomas gives the series, because PRODES has no annual polygons here before 2008.
Clearing is forest at least ten years old that becomes farmland, mining or built land and is not forest again
in the next year.
Fire. Share of ten-year forest burned each year, from the MODIS burned area product MCD64A1 at 500 m.
"""
from pathlib import Path
import json
import re
import numpy as np
import rasterio
from rasterio.warp import Resampling, reproject
import risk_model as rm

P, L = rm.P, rm.L
S = P.parents[1] / '01_shared_data/modis_mcd64a1/00_raw'
FARM = np.isin(np.arange(256), rm.FARM)


def ages(year, age):
    return np.where(np.array(rm.mb[year - 1985]) == 3, np.minimum(age, 60) + 1, 0).astype('uint8')


def quantity():
    age, loss = np.zeros(rm.mask.shape, 'uint8'), {}
    prev = None
    for y in range(1985, 2026):
        if y >= 1995 and y <= 2024:
            now, after = np.array(rm.mb[y - 1985]), np.array(rm.mb[y - 1984])
            loss[y] = float(((age >= 10) & FARM[now] & (after != 3) & rm.mask).sum() * .09)
        age = ages(y, age)
    ys = sorted(loss)
    rows = []
    for start in range(2005, 2020):                      # ten full years behind, six ahead
        ref, ahead = np.mean([loss[y] for y in range(start - 10, start)]), np.mean([loss[y] for y in range(start, start + 6)])
        rows.append({'start': start, 'forecast_ha_yr': round(ref, 1), 'observed_ha_yr': round(ahead, 1), 'ratio': round(ahead / ref, 3)})
    return {'annual_loss_ha': {y: round(loss[y], 1) for y in ys}, 'starts': rows}


def fire():
    g = json.loads((L / 'grid.json').read_text())
    age, last, out = np.zeros(rm.mask.shape, 'uint8'), None, {}
    from rasterio.transform import from_origin
    aff = from_origin(g['left'] - rm.M * 30, g['top'] + rm.M * 30, 30, 30)
    files = {}
    for f in S.glob('*h13v09*Burn_Date.tif'):
        files.setdefault(int(re.search(r'\.A(\d{4})', f.name)[1]), []).append(f)
    risk = np.load(L / 'risk.npy')
    top, by = (risk >= 20) & rm.mask, {}          # the riskiest 2% of the forest standing in 2025
    for y in range(1985, 2026):
        age = ages(y, age)
        if y < 2001 or len(files.get(y, [])) < 11:
            continue
        burned = None
        for f in files[y]:
            with rasterio.open(f) as d:
                a = d.read(1) > 0
                burned, meta = (a if burned is None else burned | a), (d.transform, d.crs)
        z = np.zeros(rm.mask.shape, 'uint8')
        reproject(burned.astype('uint8'), z, src_transform=meta[0], src_crs=meta[1], dst_transform=aff, dst_crs=g['proj4'], resampling=Resampling.nearest)
        forest = (age >= 10) & rm.mask
        out[y] = [round(float(z[forest].mean()), 5), len(files[y])]
        by[y] = [round(float(z[top].mean()), 5), round(float(z[(risk > 0) & rm.mask].mean()), 5)]
    return {'share_of_ten_year_forest_burned': out, 'forest_standing_in_2025_riskiest_and_all': by}


if __name__ == '__main__':
    q, f = quantity(), fire()
    v = [a for a, _ in f['share_of_ten_year_forest_burned'].values()]
    f['mean_per_year'], f['years'] = round(float(np.mean(v)), 5), len(v)
    json.dump({'quantity': q, 'fire': f}, open(P / 'outputs/backtests.json', 'w'), indent=1)
    print(json.dumps(q['annual_loss_ha'])); print([(r['start'], r['ratio']) for r in q['starts']]); print(json.dumps(f))
