"""Check the browser grids against an independent vector and raster path (rasterio masks, exact polygon areas)."""
from pathlib import Path
import gzip, json, subprocess
import numpy as np, geopandas as gpd
from pyproj import CRS
from rasterio.features import rasterize
from rasterio.transform import from_origin
from shapely.geometry import Polygon, shape

P = Path(__file__).resolve().parents[1]
D = P / 'outputs/site/dist/data'
m = json.loads((D / 'pilot.json').read_text())
g, s, checks = m['grid'], m['stats'], []
H, W = g['height'], g['width']
read = lambda n, sh=(H, W): np.frombuffer(gzip.decompress((D / f'{n}.bin.gz').read_bytes()), 'uint8').reshape(sh)
land, prodes, gfw, flags, risk, strata = (read(n) for n in ('land', 'prodes', 'gfw', 'flags', 'risk', 'strata'))
bio = read('biomass', (g['biomass_height'], g['biomass_width']))


def ok(name, cond, **kw):
    assert cond, (name, kw)
    checks.append({'check': name, **kw}); print('ok', name, kw)


mask = land > 0
area = mask.sum() * .09
ok('grid area against the official area', abs(area - m['official_area_ha']) / m['official_area_ha'] < .001, grid_ha=round(float(area), 1), official_ha=m['official_area_ha'])
ok('land classes add to the total', abs(sum(s['land_ha']) - area) < 1)
ok('no values outside the municipality', not any(a[~mask].any() for a in (prodes, gfw, flags, risk, strata)))
ok('PRODES blank before 2008', all(s['annual'][str(y)]['prodes_ha'] is None for y in range(2001, 2008)))
ok('no missing tree cover data', not (gfw == 255).any())
gap = {y: abs(s['annual'][y]['prodes_ha'] - v) / v for y, v in m['prodes_vector_ha'].items()}
ok('PRODES pixels against exact polygons, every year', max(gap.values()) < .01, largest_gap_percent=round(max(gap.values()) * 100, 3))
ok('risk only on ten-year forest', ((risk > 0) == (land == 1)).all())
ok('biomass present on ten-year forest', (np.repeat(np.repeat(bio, 3, 0), 3, 1)[:H, :W][land == 1] > 0).mean() > .999)
ok('candidate pasture has no PRODES clearing since 2016', not ((land == 3) & (prodes >= 16)).any())
ov = read('overlap')
p_, g_ = (prodes >= 16) & (prodes <= 25), (gfw >= 16) & (gfw <= 25)
ok('agreement classes rebuild both sources exactly', (np.isin(ov, [1, 2]) == (p_ & g_)).all() and (np.isin(ov, [3, 4, 5]) == (p_ & ~g_)).all() and ((ov >= 6) == (g_ & ~p_)).all())
ok('still-forest class is forest in 2025', np.isin(land[ov == 7], [1, 2]).all())
ok('agreement within one year', (abs(prodes[ov == 1].astype(int) - gfw[ov == 1]) <= 1).all())
crs = CRS.from_proj4(g['proj4'])
to = from_origin(g['left'], g['top'], 30, 30)
rng = np.random.default_rng(7)
polys = []
b = m['bounds']
muni = shape(m['boundary']['geometry'])
while len(polys) < 12:
    x, y = rng.uniform(b[0], b[2]), rng.uniform(b[1], b[3]); r = 10 ** rng.uniform(-2.2, -1)
    a = np.sort(rng.uniform(0, 2*np.pi, 9)); q = Polygon([(x + r*np.cos(t)*rng.uniform(.5, 1), y + r*np.sin(t)*rng.uniform(.5, 1)) for t in a])
    if q.is_valid and muni.contains(q): polys.append(q)
hole = Polygon(polys[0].buffer(.03).exterior.coords, [polys[0].exterior.coords[::-1]])
cases = [[q] for q in polys] + [[hole.intersection(muni)] if hole.intersection(muni).geom_type == 'Polygon' else [polys[1]], [polys[2], polys[2]], [polys[3], polys[3].buffer(.004)]]
js = [[[list(map(list, r.coords)) for r in [q.exterior, *q.interiors]] for q in c] for c in cases]
(P / 'work/cases.json').write_text(json.dumps(js))
got = json.loads(subprocess.run(['node', str(P / 'tests/run_worker.js'), str(P / 'work/cases.json')], capture_output=True, text=True, check=True).stdout)
worst, pix = 0, 0
for c, w in zip(cases, got[:-1]):
    pr = gpd.GeoSeries(c, crs=4326).to_crs(crs)
    k = rasterize([(q, 1) for q in pr], out_shape=(H, W), transform=to, dtype='uint8') > 0
    ref = [((land == i) & k).sum() * .09 for i in range(1, 10)]
    d = max(abs(a - e) for a, e in zip(w['land_ha'][1:], ref)); total = max(1, sum(ref))
    exact = gpd.GeoSeries([pr.union_all()], crs=crs).area.iloc[0] / 1e4
    worst = max(worst, d / total); pix = max(pix, abs(sum(w['land_ha']) - exact) / exact)
    for y in range(2008, 2026):
        assert abs(w['annual'][str(y)]['prodes_ha'] - ((prodes == y-2000) & k).sum() * .09) <= max(.2, .002 * total)
ok('15 clipped areas (hole, duplicate, overlap) against rasterio', worst < .002, largest_gap_percent=round(worst * 100, 4))
ok('clipped areas against exact polygon areas', pix < .02, largest_gap_percent=round(pix * 100, 3))
full = got[-1]
dif = [abs(a - e) for a, e in zip(full['land_ha'], s['land_ha'])]
ok('municipal boundary through the upload path gives the municipal totals', max(dif) / area < 1e-5, largest_gap_ha=round(max(dif), 2))
for k in ('forest_open_ha', 'candidate_open_ha', 'risk_share_open', 'biomass_open_t_ha', 'authorized_clearing_ha', 'residual_ha'):
    assert abs(full[k] - s[k]) / max(s[k], 1e-9) < 2e-3, (k, full[k], s[k])
assert max(abs(a - e) for a, e in zip(full['agreement_ha'], s['agreement_ha'])) < 1
assert max(abs(a - e) for a, e in zip(full['risk_bins_open'], s['risk_bins_open'])) < 12
ok('derived municipal values also match', True)
json.dump({'checks': checks, 'passed': len(checks), 'run': '2026-12-28', 'independent_human_review': False}, open(P / 'outputs/data_quality.json', 'w'), indent=1)
print(len(checks), 'data checks passed')
