"""Assemble one static release; identity values come from shared tokens."""
from pathlib import Path
import json,os,subprocess,sys
P=Path(__file__).resolve().parents[1]
ROOT=P.parents[2]
OUT=P/'outputs/site/dist'
tokens=json.loads((ROOT/'shared/visual_identity/identity_tokens.json').read_text())
colors=tokens['color']
css=':root{'+''.join('--'+k.replace('_','-')+':'+v+';' for k,v in colors.items())
css+='--body-size:16px;--title-size:'+str(round(16*tokens['grid']['golden']*1.2))+'px;--hero-size:'+str(round(16*tokens['grid']['golden']**2*1.25))+'px;}'
(OUT/'identity.css').write_text(css)
for source in (P/'codes/frontend').iterdir():
    target=OUT/source.name
    if target.exists():
        if os.path.samefile(source,target):continue
        target.unlink()
    os.link(source,target)
for stale in ['data/palette.json','data/forest_years.bin.gz','scene.jpg','scene_small.jpg']:(OUT/stale).unlink(missing_ok=True)
(OUT/'vendor').mkdir(exist_ok=True)
for source in (P/'inputs/vendor').iterdir():
    target=OUT/'vendor'/source.name
    if not target.exists():os.link(source,target)
for action in [['scan',str(OUT)],['clean',str(OUT),'--apply'],['scan',str(OUT)]]:
    # Preserve verbatim third-party license terms; see docs/third_party.md.
    subprocess.run([sys.executable,str(ROOT/'shared/tools/ai_trace_guard.py'),*action,'--exclude','/vendor/'],check=True)
print(OUT)
