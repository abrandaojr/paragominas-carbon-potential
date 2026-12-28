"""Read every public source once and cache aligned 30 m layers with a 9 km margin.

Output: work/layers/*.npy and work/layers/grid.json. Later steps read only this cache.
"""
from pathlib import Path
import json, math, sys
import geopandas as gpd, numpy as np, pyogrio, rasterio, shapely
from pyproj import CRS
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from shapely.geometry import box

PROJECT = Path(__file__).resolve().parents[1]
ROOT = PROJECT.parents[2]
S = ROOT / 'imazon/01_shared_data'
OUT = PROJECT / 'work/layers'
OUT.mkdir(parents=True, exist_ok=True)
MARGIN = 300  # pixels
YEARS = range(1985, 2026)

ref = dict(l.split(':', 1) for l in (ROOT / 'imazon/00_admin/resources/BR_BDC_2.ref').read_text().splitlines())
ref = {k.strip(): v.strip() for k, v in ref.items()}
proj = ('+proj=aea +lat_1={stand ln 1} +lat_2={stand ln 2} +lat_0={origin lat} +lon_0={origin long} '
        '+x_0={origin X} +y_0={origin Y} +a={major s-ax} +b={minor s-ax} +units=m +no_defs').format(**ref)
crs = CRS.from_proj4(proj)
muni = pyogrio.read_dataframe(S / 'ibge/00_raw/municipalities/BR_Municipios_2024.shp', where="CD_MUN = '1505502'")
muni = muni.set_crs('EPSG:4674', allow_override=True)  # IBGE documents SIRGAS 2000; the file has no PRJ
geom = muni.geometry.iloc[0]
pg = muni.to_crs(crs).geometry.iloc[0]
l, b, r, t = pg.bounds
l, b, r, t = math.floor(l/30)*30, math.floor(b/30)*30, math.ceil(r/30)*30, math.ceil(t/30)*30
W, H = int((r-l)/30), int((t-b)/30)
w, h = W + 2*MARGIN, H + 2*MARGIN
aff = from_origin(l - MARGIN*30, t + MARGIN*30, 30, 30)
frame = box(l - MARGIN*30, b - MARGIN*30, r + MARGIN*30, t + MARGIN*30)


def burn(shapes, value=None, dtype='uint8'):
    shapes = list(shapes)
    if not shapes:
        return np.zeros((h, w), dtype)
    return rasterize(shapes, out_shape=(h, w), transform=aff, dtype=dtype, fill=0)


def warp(path, nodata=255, dtype='uint8', how=Resampling.nearest):
    out = np.full((h, w), nodata, dtype)
    with rasterio.open(path) as src:
        reproject(rasterio.band(src, 1), out, src_transform=src.transform, src_crs=src.crs, dst_transform=aff,
                  dst_crs=crs, src_nodata=src.nodata, dst_nodata=nodata, resampling=how, num_threads=8)
    return out


def vector(path, **kw):
    if str(path).endswith('parquet'):
        d = gpd.read_parquet(path)
    else:
        src = pyogrio.read_info(path, **kw)['crs']
        fb = gpd.GeoSeries([frame], crs=crs).to_crs(src).total_bounds
        d = pyogrio.read_dataframe(path, bbox=tuple(fb), **kw)
    fb = gpd.GeoSeries([frame], crs=crs).to_crs(d.crs).total_bounds
    d = d.cx[fb[0]:fb[2], fb[1]:fb[3]].to_crs(crs).copy()
    d['geometry'] = shapely.make_valid(d.geometry.values)
    return d[d.intersects(frame)]


def save(name, a):
    np.save(OUT / f'{name}.npy', a)
    print(name, a.shape, a.dtype, flush=True)


# Steps are independent and may run in separate processes: build_layers.py landcover | loss | prodes | tenure | biomass | roads
STEP = sys.argv[1] if len(sys.argv) > 1 else 'all'

if __name__ == '__main__':
    if STEP in ('all', 'landcover'):
        save('mask', burn([(pg, 1)]))
        MB = S / 'mapbiomas_collection11/00_raw'
        stack = np.empty((len(YEARS), h, w), 'uint8')
        for i, y in enumerate(YEARS):
            stack[i] = warp(MB / ('brazil_coverage-col11_2025.tif' if y == 2025 else f'brazil_coverage_{y}.tif'))
        save('mapbiomas', stack)
        del stack
    if STEP in ('all', 'loss'):
        g = S / 'hansen_gfc/00_raw/GFC-2025-v1.13'
        loss, cover = warp(g / 'lossyear.vrt'), warp(g / 'treecover2000.vrt')
        gfw = np.where(cover == 255, 255, np.where(cover >= 30, loss, 0)).astype('uint8')
        save('gfw', gfw)
        save('hansen_loss', loss)
        save('hansen_cover', cover)
    if STEP in ('all', 'prodes'):
        pz = S / 'prodes_brazil/00_raw'
        acc = vector(f'/vsizip/{pz}/2026-10-19/accumulated_baseline/accumulated_deforestation_2007_biome_amazonia_v20261016.zip')
        save('prodes_before2008', burn((q, 1) for q in acc.geometry))
        d = vector(f'/vsizip/{pz}/20261217/yearly_deforestation_biome_amazonia_v20261119.zip')
        yc = next(c for c in d.columns if c.lower() == 'year')
        d = d[d[yc].astype(int) <= 2025].sort_values(yc, ascending=False)  # earliest detection is burned last
        save('prodes', burn((q, int(y) - 2000) for q, y in zip(d.geometry, d[yc])))
        ins = d.assign(geometry=d.geometry.intersection(pg))
        vec = (ins.geometry.area / 1e4).groupby(ins[yc].astype(int)).sum()
        res = vector(f'/vsizip/{pz}/20261217/residual_biome_amazonia_v20261119.zip')
        save('prodes_residual', burn((q, 1) for q in res.geometry))
        few = vector(f'/vsizip/{pz}/20261217/yearly_deforestation_smaller_than_625ha_biome_amazonia_v20261119.zip')
        few = few[few[next(c for c in few.columns if c.lower() == 'year')].astype(int).between(2016, 2025)]
        save('prodes_small', burn((q, 1) for q in few.geometry))
        json.dump({int(k): round(float(v), 2) for k, v in vec.items()}, open(OUT / 'prodes_vector.json', 'w'))
    if STEP in ('all', 'tenure'):
        A = S / 'radar_verde/model_covariates/01_preprocessed'
        uc = vector(A / 'mma_cnuc_unidades_conservacao_aml.parquet')
        ti = vector(A / 'funai_terras_indigenas_aml.parquet')
        ql = vector(next((S / 'incra_quilombola/00_raw/2026-10-09/extracted').glob('*.shp')))
        st = vector(A / 'incra_settlements_brazil.parquet')
        em = vector(S / 'ibama_embargoes/01_preprocessed/ibama_environmental_embargoes.geoparquet')
        pf = vector(S / 'opgt_public_forests/00_raw/opgt_florestas_publicas_nao_destinadas.gpkg')
        pf = pf[pf.categoria_fundiaria_v2025 == 'GPFPND']  # undesignated public forest only
        flags = np.zeros((h, w), 'uint8')
        for bit, layer in [(1, uc), (2, ti), (4, ql), (8, st), (16, pf), (32, em)]:
            flags |= burn((q, 1) for q in layer.geometry) * bit
        save('flags', flags)
        asv = vector(S / 'deforestation_authorizations/01_preprocessed/2026-10-13/SINAFLOR_clearing_BR_BDC_2.gpkg')
        save('authorized', burn((q, 1) for q in asv.geometry))
        inside = lambda q: q[q.intersects(pg)]
        names = {'conservation_units': inside(uc)[['nome_uc', 'grupo']].values.tolist(),
                 'indigenous_lands': inside(ti)[['terrai_nom', 'fase_ti']].values.tolist(),
                 'quilombola': len(inside(ql)), 'settlements': sorted(inside(st).nome_proje.tolist()),
                 'embargoes': len(inside(em)), 'authorizations': len(inside(asv))}
        json.dump({'W': W, 'H': H, 'left': l, 'top': t, 'margin': MARGIN, 'proj4': proj,
                   'official_area_ha': float(muni.AREA_KM2.iloc[0])*100, 'names': names},
                  open(OUT / 'grid.json', 'w'), ensure_ascii=False, indent=1)
        print(names)
    if STEP in ('all', 'biomass'):
        tiles = sorted((S / 'esa_cci_biomass/00_raw/v6_0_2020').glob('*.tif'))
        agb = np.full((h, w), np.nan, 'float32')
        for p in tiles:
            a = warp(p, np.nan, 'float32', Resampling.bilinear)
            agb = np.where(np.isnan(agb), a, agb)
        save('agb', agb.astype('float32'))
    if STEP in ('all', 'roads'):
        road = vector(S / 'imazon_roads/00_raw/2020-03-16/estradas_finais_16032020.shp')  # mapped here from 2001 to 2012
        save('roads', rasterize(((q, 1) for q in road.geometry), out_shape=(h, w), transform=aff, dtype='uint8', fill=0, all_touched=True))
