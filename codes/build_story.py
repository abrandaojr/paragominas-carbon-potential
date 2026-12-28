"""Write the municipal forecast check read by the page: outputs/site/dist/data/story.json."""
from pathlib import Path
import json

P = Path(__file__).resolve().parents[1]
t = json.loads((P / 'outputs/placebo_test.json').read_text())[0]
m = t['methods']['historical_mean']
(P / 'outputs/site/dist/data/story.json').write_text(json.dumps({
    'forecast_ha_yr': m['baseline_ha_yr'], 'observed_ha_yr': t['observed_ha_yr'], 'areas': t['cells'],
    'forecast_ratio_95': [round(1 + v / 100, 2) for v in m['net_bias_95']]}))
