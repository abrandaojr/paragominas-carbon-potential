"""Compare the tropics-wide method with the Paragominas case: outputs/world_check.json.

Every 0.2 degree square with at least 60% of its area inside the municipality is measured both ways. The ratio is the
yearly clearing PRODES mapped in 2016-2025 over the yearly clearing the tropics-wide method gives for the same square.
"""
from pathlib import Path
import json
import subprocess
import numpy as np
from shapely.geometry import box, mapping, shape

P = Path(__file__).resolve().parents[1]
W = P / 'work'
m = json.loads((P / 'outputs/site/dist/data/pilot.json').read_text())
b = m['boundary']
b = shape(b.get('geometry', b))
x0, y0, x1, y1 = b.bounds
cases = []
for x in np.arange(x0, x1, .2):
    for y in np.arange(y0, y1, .2):
        c = box(x, y, x + .2, y + .2).intersection(b)
        if c.geom_type == 'Polygon' and c.area > .6 * .04:
            cases.append(json.loads(json.dumps(mapping(c)))['coordinates'])
cases = cases[::max(1, round(len(cases) / 12))]                 # about 12 squares spread over the municipality
(W / 'world_cases_a.json').write_text(json.dumps([[c] for c in cases]))
local = json.loads(subprocess.run(['node', str(P / 'tests/run_worker.js'), str(W / 'world_cases_a.json')], capture_output=True, text=True, check=True).stdout)[:len(cases)]
part = lambda k: subprocess.Popen(['node', str(W.parent / 'tests/run_world.js'), str(W / f'world_cases_{k}.json')], stdout=subprocess.PIPE, text=True)
n = 4
for k in range(n):
    (W / f'world_cases_{k}.json').write_text(json.dumps({str(i): [cases[i]] for i in range(k, len(cases), n)}))
world = {}
for p in [part(k) for k in range(n)]:
    world.update(json.loads(p.communicate()[0]))
rows = []
for i, s in enumerate(local):
    w = world[str(i)]
    seen = sum(v['prodes_ha'] for y, v in s['annual'].items() if int(y) >= 2016) / 10
    est = sum(h * (a + z) / 2 for h, a, z in zip(w['bins_ha'], w['early'], w['late'])) * w['clearing']
    rows.append({'forest_case': s['forest_open_ha'], 'forest_world': w['forest_ha'], 'biomass_case': s['biomass_open_t_ha'], 'biomass_world': w['biomass'], 'prodes_ha_yr': seen, 'world_ha_yr': est, 'clearing_share': w['clearing']})
r = np.array([q['prodes_ha_yr'] / q['world_ha_yr'] for q in rows if q['world_ha_yr'] > 0])
bio = np.array([q['biomass_world'] / q['biomass_case'] for q in rows])
out = {'squares': len(rows), 'total_ratio': sum(q['prodes_ha_yr'] for q in rows) / sum(q['world_ha_yr'] for q in rows), 'ratio_p10': float(np.quantile(r, .1)), 'ratio_median': float(np.median(r)), 'ratio_p90': float(np.quantile(r, .9)),
       'biomass_ratio_median': float(np.median(bio)), 'biomass_ratio_range': [float(bio.min()), float(bio.max())], 'forest_ratio_median': float(np.median([q['forest_world'] / q['forest_case'] for q in rows])), 'rows': rows}
(P / 'outputs/world_check.json').write_text(json.dumps(out, indent=1))
print({k: v for k, v in out.items() if k != 'rows'})
for q in rows:
    print({k: round(v, 2) for k, v in q.items()})
