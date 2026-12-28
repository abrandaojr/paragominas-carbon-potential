from pathlib import Path
import gzip,json
import numpy as np
P=Path(__file__).resolve().parents[1]
D=P/'outputs/site/dist/data'
m=json.loads((D/'pilot.json').read_text())
shape=(m['grid']['height'],m['grid']['width'])
arrays={n:np.frombuffer(gzip.decompress((D/(n+'.bin.gz')).read_bytes()),dtype='uint8').reshape(shape) for n in ['land','prodes','gfw']}
mask=arrays['land']>0
assert set(np.unique(arrays['land']))<=set(range(8))
assert set(np.unique(arrays['prodes']))<=set(range(26))
assert set(np.unique(arrays['gfw']))<=set(range(26))|{255}
assert np.count_nonzero(arrays['prodes'][~mask])==0
assert np.count_nonzero(arrays['gfw'][~mask])==0
for i in range(1,8):assert abs(np.count_nonzero(arrays['land']==i)*.09-m['land_ha'][i])<.001
area=sum(m['land_ha'][1:]);delta=area-m['official_area_ha']
assert abs(delta)/m['official_area_ha']<.001
missing=float(np.count_nonzero(arrays['gfw'][mask]==255)*.09)
assert missing==0,'Missing GFW data must be exposed before historical comparisons.'
differences={y:m['annual'][y]['prodes_ha']-v for y,v in m['prodes_exact_vector_annual_ha'].items() if m['annual'][y]['prodes_ha'] is not None}
out={'municipal_grid_area_ha':area,'ibge_attribute_area_ha':m['official_area_ha'],'grid_minus_attribute_ha':delta,
     'gfw_missing_ha':missing,'prodes_raster_minus_vector_ha_by_year':differences,
     'land_classes_match':True,'outside_domain_zero':True,'grid_crs':'BR_BDC_2','resolution_m':30,
     'area_interpretation':'Map-derived, pixel-centre accounting; not sampling-adjusted area or an official PRODES rate.'}
(P/'outputs/data_quality.json').write_text(json.dumps(out,indent=2))
print(json.dumps(out))
