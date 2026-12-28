"""Prepare a portable GitHub delivery with verified hardlinks."""
from pathlib import Path
import hashlib
import os
import subprocess
import sys

PROJECT=Path(__file__).resolve().parents[1]
ROOT=PROJECT.parents[2]
SOURCE=PROJECT/'outputs/site/dist'
DEST=PROJECT/'outputs/github_site'
# Drop files the current build no longer has, then relink any file that changed.
for old in DEST.rglob('*'):
    if old.is_file() and old.name!='.nojekyll' and not (SOURCE/old.relative_to(DEST)).exists():old.unlink()
for source in SOURCE.rglob('*'):
    if not source.is_file():continue
    relative=source.relative_to(SOURCE)
    if '.git' in relative.parts or '.openai' in relative.parts:continue
    target=DEST/relative
    target.parent.mkdir(parents=True,exist_ok=True)
    if target.exists() and not target.samefile(source):target.unlink()
    if not target.exists():os.link(source,target)
    assert hashlib.sha256(source.read_bytes()).digest()==hashlib.sha256(target.read_bytes()).digest(),relative
(DEST/'.nojekyll').touch()
for args in [('scan',str(DEST)),('clean',str(DEST),'--apply'),('scan',str(DEST))]:
    # Preserve verbatim third-party license terms; see docs/third_party.md.
    subprocess.run([sys.executable,str(ROOT/'shared/tools/ai_trace_guard.py'),*args,'--exclude','/vendor/'],check=True)
print('Portable site verified:',DEST)
