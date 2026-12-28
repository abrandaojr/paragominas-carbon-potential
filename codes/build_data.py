"""Prepare a browser-only screening cube from shared public data."""
from pathlib import Path
import gzip
import json
import math
import re
import hashlib
import numpy as np
import geopandas as gpd
import pyogrio
import rasterio
from rasterio.warp import reproject, Resampling
from rasterio.features import rasterize
from rasterio.transform import from_origin
from pyproj import CRS, Transformer
from shapely.ops import transform
from shapely.geometry import mapping

PROJECT = Path(__file__).resolve().parents[1]
ROOT = PROJECT.parents[2]
SHARED = ROOT / 'imazon/01_shared_data'
OUT = PROJECT / 'outputs/site/dist/data'
OUT.mkdir(parents=True, exist_ok=True)
ref_path = ROOT / 'imazon/00_admin/resources/BR_BDC_2.ref'
ref = dict(line.split(':', 1) for line in ref_path.read_text().splitlines())
ref = {k.strip(): v.strip() for k,v in ref.items()}
proj = ('+proj=aea +lat_1={stand ln 1} +lat_2={stand ln 2} +lat_0={origin lat} '
        '+lon_0={origin long} +x_0={origin X} +y_0={origin Y} +a={major s-ax} '
        '+b={minor s-ax} +units=m +no_defs').format(**ref)
crs = CRS.from_proj4(proj)
municipal = pyogrio.read_dataframe(SHARED / 'ibge/00_raw/municipalities/BR_Municipios_2024.shp',
                                  where="CD_MUN = '1505502'")
# The source has no PRJ. Assign SIRGAS 2000 according to IBGE's source documentation.
municipal = municipal.set_crs('EPSG:4674', allow_override=True)
geom = municipal.geometry.iloc[0]
projected = transform(Transformer.from_crs('EPSG:4674', crs, always_xy=True).transform, geom)
left,bottom,right,top = projected.bounds
res = 30
left,bottom = math.floor(left/res)*res,math.floor(bottom/res)*res
right,top = math.ceil(right/res)*res,math.ceil(top/res)*res
width,height = int((right-left)/res),int((top-bottom)/res)
affine = from_origin(left,top,res,res)
mask = rasterize([(projected,1)],out_shape=(height,width),transform=affine,dtype='uint8')

def read_grid(path):
    dest=np.full((height,width),255,dtype='uint8')
    with rasterio.open(path) as src:
        reproject(rasterio.band(src,1),dest,src_transform=src.transform,src_crs=src.crs,
                  dst_transform=affine,dst_crs=crs,src_nodata=src.nodata,dst_nodata=255,
                  resampling=Resampling.nearest,num_threads=4)
    return dest

print('Reading MapBiomas',flush=True)
current=read_grid(SHARED/'mapbiomas_collection11/00_raw/brazil_coverage-col11_2025.tif')
past=read_grid(SHARED/'mapbiomas_collection11/00_raw/brazil_coverage_1985.tif')
land=np.full((height,width),4,dtype='uint8')
land[np.isin(current,[4,5,6,49,11,12,29,32,50])]=6
land[np.isin(current,[26,33])]=7
land[current==15]=3
land[(current==15)&(past==3)]=2
land[current==3]=1
land[np.isin(current,[0,255])]=5
land[mask==0]=0
del current,past
print('Reading GFW/Hansen',flush=True)
gfc=SHARED/'hansen_gfc/00_raw/GFC-2025-v1.13'
gfw=read_grid(gfc/'lossyear.vrt')
cover=read_grid(gfc/'treecover2000.vrt')
gfw[cover<30]=0
gfw[cover==255]=255
del cover
gfw[mask==0]=0
print('Reading PRODES polygons',flush=True)
prodes_path=SHARED/'prodes_brazil/00_raw/2026-10-19/yearly_deforestation_biome_amazonia_v20261016.zip'
prodes=pyogrio.read_dataframe('/vsizip/'+str(prodes_path),bbox=geom.bounds)
print('PRODES fields',list(prodes.columns),len(prodes),flush=True)
year_col=next(c for c in prodes.columns if c.lower()=='year')
prodes=prodes[(prodes[year_col]>=2001)&(prodes[year_col]<=2025)].copy()
first_prodes_year=int(prodes[year_col].min())
prodes=prodes.to_crs(crs)
prodes['geometry']=prodes.geometry.intersection(projected)
prodes=prodes[~prodes.geometry.is_empty]
years=[(g,int(y)-2000) for g,y in zip(prodes.geometry,prodes[year_col])]
loss=rasterize(years,out_shape=(height,width),transform=affine,dtype='uint8',fill=0)
loss[mask==0]=0
print('Compressing browser cube',flush=True)
for name,data in [('land',land),('prodes',loss),('gfw',gfw)]:
    with gzip.open(OUT/f'{name}.bin.gz','wb',compresslevel=6) as f:f.write(data.tobytes())
annual={str(y):{'prodes_ha':float(np.count_nonzero(loss==y-2000)*.09) if y>=first_prodes_year else None,
               'gfw_ha':float(np.count_nonzero(gfw==y-2000)*.09)} for y in range(2001,2026)}
meta={'municipality':'Paragominas','ibge':'1505502','official_area_ha':float(municipal.AREA_KM2.iloc[0])*100,
      'grid':{'width':width,'height':height,'left':left,'top':top,'resolution':res,'crs':'BR_BDC_2','proj4':proj},
      'land_ha':[float(np.count_nonzero(land==i)*.09) for i in range(8)],'annual':annual,
      'boundary':{'type':'Feature','properties':{'name':'Paragominas','code':'1505502'},'geometry':mapping(geom)},
      'bounds':list(geom.bounds),'captured':'2026-12-28',
      'first_prodes_year':first_prodes_year,
      'source_versions':{'mapbiomas':'Collection 11, 1985 and 2025','prodes':f'Amazon forest polygons, v20261016, annual coverage {first_prodes_year}–2025',
                         'gfw':'Hansen GFC-2025 v1.13, tree cover 2000 >=30%, observations 2001–2025'},
      'prodes_exact_vector_annual_ha':{str(y):float(prodes.loc[prodes[year_col]==y].geometry.area.sum()/10000) for y in range(2001,2026)},
      'processing':'30 m BR_BDC_2 grid; nearest-neighbour MapBiomas and Hansen; PRODES rasterized by pixel centre. Map-derived areas, not sampling-adjusted estimates. No legal or methodological eligibility assessment.',
      'reference_sha256':hashlib.sha256(ref_path.read_bytes()).hexdigest()}
(OUT/'pilot.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':')))
print(json.dumps({'width':width,'height':height,'land_ha':meta['land_ha'],'annual_2025':annual['2025']}),flush=True)
