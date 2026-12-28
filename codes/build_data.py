"""Derive the browser grids, the municipal summary and the map images from the cached layers."""
from pathlib import Path
import gzip, json
import numpy as np, geopandas as gpd, rasterio
from PIL import Image
from pyproj import CRS
from rasterio.transform import from_bounds, from_origin
from rasterio.warp import Resampling, reproject, transform_bounds
from shapely.geometry import mapping, box
import csv

P = Path(__file__).resolve().parents[1]
ROOT, L, OUT = P.parents[2], P / 'work/layers', P / 'outputs/site/dist/data'
S = ROOT / 'imazon/01_shared_data'
OUT.mkdir(parents=True, exist_ok=True)
G = json.loads((L / 'grid.json').read_text())
m, PX = G['margin'], .09
crop = lambda a: np.array(a[..., m:-m, m:-m])
load = lambda n: crop(np.load(L / f'{n}.npy', mmap_mode='r'))
ha = lambda a: round(float(np.count_nonzero(a)) * PX, 2)

mask = load('mask') > 0
mb, prodes, gfw, old = load('mapbiomas'), load('prodes'), load('gfw'), load('prodes_before2008') > 0
flags, risk, agb = load('flags'), load('risk'), load('agb')
residual, authorized = load('prodes_residual') > 0, load('authorized') > 0
model = json.loads((P / 'outputs/risk_model.json').read_text())

forest = mb == 3
now = mb[40]
stable = load('risk_forest') & mask              # forest in every year 2016-2025 and never mapped as cleared
stable &= forest[31:].all(0)
evidence = forest.any(0) | old | (prodes > 0)    # land once mapped as forest
recent = forest[31:].any(0) | (prodes >= 16)     # forest or clearing within the last ten years
native = np.isin(mb, [4, 5, 6, 11, 12, 29, 32, 49, 50]).sum(0) >= 5
past = now == 15
land = np.full(mask.shape, 6, 'uint8')
land[np.isin(now, [4, 5, 6, 11, 12, 29, 32, 49, 50])] = 7
land[np.isin(now, [26, 31, 33])] = 8
land[now == 3] = 2
land[stable] = 1
land[past & evidence & ~recent & ~native] = 3
land[past & evidence & recent & ~native] = 4
land[past & (~evidence | native)] = 5
land[np.isin(now, [0, 255])] = 9
land[~mask] = 0
risk[land != 1] = 0
gfw[~mask] = 0
prodes[~mask] = 0
bits = np.where(mask, flags & 63, 0).astype('uint8') | (authorized & mask) * np.uint8(64) | (residual & mask) * np.uint8(128)

# Agreement between the sources, 2016-2025. Each pixel gets the first cause that applies, in this order.
from scipy.ndimage import binary_dilation, label
p_, g_ = (prodes >= 16) & (prodes <= 25), (gfw >= 16) & (gfw <= 25)
beside = lambda a: binary_dilation(a, np.ones((3, 3)), 2)   # within two pixels
both_ = p_ & g_
lag = prodes.astype('int16') - gfw
overlap = np.zeros(mask.shape, 'uint8')
overlap[both_ & (abs(lag) <= 1)] = 1
overlap[both_ & (abs(lag) > 1)] = 2
raw = load('hansen_loss')
r_ = p_ & ~g_
overlap[r_] = 5                                             # no cause found, or tree cover below 30% in 2000
overlap[r_ & beside(both_)] = 4
overlap[r_ & (raw > 0) & (raw < 16)] = 3
r_ = g_ & ~p_
seen = old | ((prodes > 0) & (prodes < 16))
steps = [(6, seen), (9, residual | (load('prodes_small') > 0)), (8, beside(p_)), (7, now == 3)]
for code, q in steps:
    overlap[r_ & q] = code
    r_ &= ~q
lab, _ = label(r_, np.ones((3, 3)))
small = r_ & (np.bincount(lab.ravel())[lab] * PX < 6.25)
overlap[small] = 9
overlap[r_ & ~small] = 10
overlap[~mask] = 0
del lab, raw

H, W = mask.shape
ch, cw = -(-H // 3), -(-W // 3)
pad = np.full((ch * 3, cw * 3), np.nan, 'float32')
pad[:H, :W] = np.where(land == 1, agb, np.nan)
with np.errstate(all='ignore'):
    import warnings; warnings.simplefilter('ignore')
    coarse = np.nanmean(pad.reshape(ch, 3, cw, 3), axis=(1, 3))
coarse = np.nan_to_num(np.clip(np.rint(coarse / 2), 1, 255), nan=0).astype('uint8')

files = {}
for n, a in [('land', land), ('prodes', prodes), ('gfw', gfw), ('flags', bits), ('risk', risk), ('overlap', overlap), ('biomass', coarse)]:
    raw = gzip.compress(a.tobytes(), 9, mtime=0)
    (OUT / f'{n}.bin.gz').write_bytes(raw)
    files[n] = len(raw)

share = np.r_[0., model['bins']['pixel_share_of_municipal_clearing']]
pixels = np.bincount(risk[mask], minlength=22)
draws = np.array([np.r_[0., np.array(d) / np.maximum(pixels[1:], 1)] for d in model['bins']['share_draws']])
draws /= (draws @ pixels)[:, None]
share = share / (share[risk]).sum()
OPEN = (bits & 7) == 0        # outside conservation units, Indigenous lands, quilombola areas
CLEAN = (bits & 39) == 0      # also outside federal embargoes
bio = np.repeat(np.repeat(coarse, 3, 0), 3, 1)[:H, :W] * 2.
fo = (land == 1) & OPEN
win = lambda a: (a >= 16) & (a <= 25)
fl = lambda where: [ha(where & (bits & b > 0)) for b in (1, 2, 4, 8, 16, 32)]
stats = {'land_ha': [ha(land == i) if i else 0 for i in range(10)],
         'annual': {str(y): {'prodes_ha': ha(prodes == y-2000) if y >= 2008 else None, 'gfw_ha': ha(gfw == y-2000)} for y in range(2001, 2026)},
         'overlap_ha': {'prodes': ha(win(prodes)), 'gfw': ha(win(gfw)), 'both': ha(win(prodes) & win(gfw)),
                        'gfw_only_still_forest': ha(win(gfw) & ~win(prodes) & (now == 3) & mask), 'gfw_only_2016_still_forest': ha((overlap == 7) & (gfw == 16))},
         'agreement_ha': [ha(overlap == i) if i else 0 for i in range(11)],
         'forest_flags_ha': fl(land == 1), 'candidate_flags_ha': fl(land == 3), 'flags_ha': fl(mask),
         'forest_open_ha': ha(fo), 'candidate_open_ha': ha((land == 3) & CLEAN),
         'risk_share_open': float(share[risk[fo]].sum()), 'risk_bins_open': np.bincount(risk[fo], minlength=22).astype(int).tolist(),
         'biomass_open_t_ha': round(float(bio[fo & (bio > 0)].mean()), 2),
         'authorized_clearing_ha': ha(win(prodes) & authorized), 'residual_ha': ha(residual & mask), 'gfw_missing_ha': ha((gfw == 255) & mask),
         'pixels': int(mask.sum())}
# gfw-only pixels still mapped as forest are land classes 1 and 2, so the browser reproduces the test

lags = lag[both_ & mask]
timing = {'same_year': round(float((lags == 0).mean()), 4), 'within_one_year': round(float((abs(lags) <= 1).mean()), 4), 'prodes_later_by_2_or_more': round(float((lags >= 2).mean()), 4), 'gfw_later_by_2_or_more': round(float((lags <= -2).mean()), 4)}
# Quantity: ten-year mean, limited to the share of clearing that falls on ten-year forest
dom = forest[25:35].all(0) & ~old & ~((prodes > 0) & (prodes <= 19)) & (gfw != 19) & mask
qty = {}
tests = json.loads((P / 'outputs/backtests.json').read_text())
worst = min(r['ratio'] for r in tests['quantity']['starts'])          # MapBiomas, 15 start years
d10 = np.array([ha(prodes == y) for y in range(10, 26)])
recent = d10[10:].mean() / d10[:10].mean()                              # PRODES: 2010-2019 average against 2020-2025
assert worst < 1 < recent
for n, a in (('prodes', prodes), ('gfw', gfw)):
    ann = np.array([ha(a == y) for y in range(16, 26)])
    six = [ann[i:i+6].mean() for i in range(5)]
    late = (a >= 20) & (a <= 25)
    q = ha(late & dom) / ha(late)
    qty[n] = {'mean_ha_yr': round(float(ann.mean()), 1), 'low_ha_yr': round(float(min(six)), 1), 'high_ha_yr': round(float(max(six)), 1),
              'forecast_ha_yr': [round(float(ann.mean() * k), 1) for k in (worst, 1, recent)], 'share_on_ten_year_forest': round(q, 4)}
top_all = tests['fire']['forest_standing_in_2025_riskiest_and_all']
fire = {'riskiest_per_year': round(float(np.mean([v[0] for v in top_all.values()])), 5), 'all_per_year': round(float(np.mean([v[1] for v in top_all.values()])), 5),
        'riskiest_2015': top_all['2015'][0], 'all_2015': top_all['2015'][1], 'years': [int(min(top_all)), int(max(top_all))], 'range_all': [min(v[1] for v in top_all.values()), max(v[1] for v in top_all.values())],
        'forecast_ratio': [worst, round(float(recent), 3)], 'starts': tests['quantity']['starts']}
fate = now[(prodes >= 16) & (prodes <= 22)]
u, c = np.unique(fate, return_counts=True)
fate = {int(k): round(float(v / c.sum()), 4) for k, v in zip(u, c)}
bench = []
for a0, a1, t in ((21, 31, 40), (11, 21, 30)):
    p0 = (mb[a0:a1] == 15).all(0) & mask
    bench.append({'pasture_years': f'{1985+a0}-{1985+a1-1}', 'forest_in': 1985 + t, 'pasture_ha': ha(p0), 'forest_ha': ha(p0 & forest[t]), 'share': round(ha(p0 & forest[t]) / ha(p0), 4)})
bi = np.nanpercentile(agb[stable], [5, 50, 95])

boundary = gpd.read_file(S / 'ibge/00_raw/municipalities/BR_Municipios_2024.shp', where="CD_MUN = '1505502'").set_crs(4674, allow_override=True)
geom = boundary.geometry.iloc[0]
rnd = lambda q: [rnd(i) for i in q] if isinstance(q[0], (list, tuple)) else [round(q[0], 6), round(q[1], 6)]
geo = mapping(geom); geo = {'type': geo['type'], 'coordinates': rnd(geo['coordinates'])}
crs = CRS.from_proj4(G['proj4'])
aff = from_origin(G['left'], G['top'], 30, 30)

# Map images in Web Mercator, drawn from the analytical grids
legend = {r['class_id']: r['hex_code'] for r in csv.DictReader((S / 'mapbiomas_collection11/00_raw/legend_code_mapbiomas_brazil_collection_11.csv').open())}
rgb = lambda x: tuple(int(x[i:i+2], 16) for i in (1, 3, 5))
bw = transform_bounds(crs, 3857, *rasterio.transform.array_bounds(H, W, aff))
w3 = 1800; h3 = round(w3 * (bw[3]-bw[1]) / (bw[2]-bw[0]))
to = from_bounds(*bw, w3, h3)
# Display classes. Every color is an entry of the MapBiomas Collection 11 palette, used as a color only.
SHOW = {'simple': {1: '3', 2: '4', 3: '15'}, 'land': {1: '3', 2: '4', 3: '15', 4: '50', 5: '21', 6: '39', 7: '11', 8: '33'}, 'prodes': {1: '50', 2: '32', 3: '30'},
        'gfw': {1: '48', 2: '46', 3: '40', 4: '47'}, 'risk': {1: '84', 2: '15', 3: '32', 4: '30'}, 'overlap': {1: '5', 2: '7', 3: '32', 4: '15', 5: '35', 6: '46'}, 'screens': {1: '12', 2: '7', 3: '24', 4: '35', 5: '5'}}
COLORS = {n: {k: legend[v].lower() for k, v in c.items()} for n, c in SHOW.items()}
band = lambda x, edges: np.where(x > 0, np.digitize(x, edges) + 1, 0).astype('uint8')
screens = np.zeros_like(land)
for v, b in ((1, 8), (2, 16), (3, 32), (4, 2), (4, 4), (5, 1)):
    screens[bits & b > 0] = v
for n, a in {'land': land, 'prodes': band(prodes, [14, 20]), 'gfw': band(np.where(gfw > 25, 0, gfw), [8, 16, 17]), 'risk': band(risk, [10, 18, 19]), 'simple': np.where(land <= 3, land, 0).astype('uint8'), 'overlap': np.array([0, 1, 2, 3, 3, 3, 4, 5, 6, 6, 6], 'uint8')[overlap], 'screens': screens}.items():
    d = np.zeros((h3, w3), 'uint8')
    reproject(a.astype('uint8'), d, src_transform=aff, src_crs=crs, dst_transform=to, dst_crs=3857, src_nodata=0, dst_nodata=0,
              resampling=Resampling.max if n in ('prodes', 'gfw') else Resampling.mode)
    im = Image.fromarray(d, 'P')
    pal = [0] * 768
    for k, c3 in COLORS[n].items():
        pal[k*3:k*3+3] = rgb(c3)
    im.putpalette(pal)
    im.save(OUT / f'map_{n}.png', transparency=0, optimize=True)
    files[f'map_{n}'] = (OUT / f'map_{n}.png').stat().st_size
ll = transform_bounds(3857, 4326, *bw)

meta = {'municipality': 'Paragominas', 'state': 'Pará', 'ibge': '1505502', 'official_area_ha': G['official_area_ha'],
        'grid': {'width': W, 'height': H, 'left': G['left'], 'top': G['top'], 'resolution': 30, 'crs': 'BR_BDC_2', 'proj4': G['proj4'],
                 'biomass_width': cw, 'biomass_height': ch, 'biomass_factor': 3},
        'image_bounds': [[ll[1], ll[0]], [ll[3], ll[2]]], 'bounds': [round(x, 6) for x in geom.bounds],
        'boundary': {'type': 'Feature', 'properties': {'name': 'Paragominas'}, 'geometry': geo},
        'stats': stats, 'risk_pixel_share': [float(f'{x:.6g}') for x in share], 'risk_pixel_share_draws': [[float(f'{x:.4g}') for x in d] for d in draws], 'risk_local_error': model['local_error'], 'fire': fire, 'source_timing': timing, 'risk_bins_pixels': model['bins']['pixels'], 'quantity': qty,
        'fate_of_clearing_2016_2022': fate, 'natural_regrowth': bench,
        'biomass_percentiles_t_ha': [round(float(x), 1) for x in bi], 'risk_test': {k: model[k] for k in ('windows', 'test', 'test_forest_ha', 'test_cleared_ha', 'predictors')},
        'colors': COLORS,
        'names': G['names'], 'file_bytes': files, 'built': '2026-12-28'}
v = json.loads((L / 'prodes_vector.json').read_text())
meta['prodes_vector_ha'] = v
(OUT / 'pilot.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')))
for k in ('stats', 'source_timing', 'quantity', 'fate_of_clearing_2016_2022', 'natural_regrowth', 'biomass_percentiles_t_ha', 'file_bytes'):
    print(k, json.dumps({a: b for a, b in meta[k].items() if a != 'annual'} if isinstance(meta[k], dict) else meta[k]))
