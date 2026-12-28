"""Assemble one static release; identity values come from shared tokens."""
from pathlib import Path
import csv,json,os,subprocess,sys
P=Path(__file__).resolve().parents[1]
ROOT=P.parents[2]
OUT=P/'outputs/site/dist'
tokens=json.loads((ROOT/'shared/visual_identity/identity_tokens.json').read_text())
colors=tokens['color']
css=':root{'+''.join('--'+k.replace('_','-')+':'+v+';' for k,v in colors.items())
css+='--body-size:16px;--title-size:'+str(round(16*tokens['grid']['golden']*1.2))+'px;--hero-size:'+str(round(16*tokens['grid']['golden']**2*1.25))+'px;}'
(OUT/'identity.css').write_text(css)
palette={r['class_id']:r['hex_code'] for r in csv.DictReader((ROOT/'imazon/01_shared_data/mapbiomas_collection11/00_raw/legend_code_mapbiomas_brazil_collection_11.csv').open())}
screen={'1':palette['3'],'2':palette['15'],'3':palette['15'],'4':palette['21'],'5':colors['light'],'6':palette['4'],'7':palette['33'],'event':palette['15'],'ink':colors['ink']}
(OUT/'data/palette.json').write_text(json.dumps(screen))
for source in (P/'codes/frontend').iterdir():
    target=OUT/source.name
    if target.exists():
        if os.path.samefile(source,target):continue
        target.unlink()
    os.link(source,target)
(OUT/'vendor').mkdir(exist_ok=True)
for source in (P/'inputs/vendor').iterdir():
    target=OUT/'vendor'/source.name
    if not target.exists():os.link(source,target)
for action in [['scan',str(OUT)],['clean',str(OUT),'--apply'],['scan',str(OUT)]]:
    # Preserve verbatim third-party license terms; see docs/third_party.md.
    subprocess.run([sys.executable,str(ROOT/'shared/tools/ai_trace_guard.py'),*action,'--exclude','/vendor/'],check=True)
print(OUT)
