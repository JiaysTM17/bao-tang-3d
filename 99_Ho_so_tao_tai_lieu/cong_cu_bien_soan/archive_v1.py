from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
import hashlib

TOOLS = Path(__file__).resolve().parent
DIR_99 = TOOLS.parent
ROOT = DIR_99.parent
out = DIR_99 / 'luu_tru'
out.mkdir(exist_ok=True)
archive = out / 'Ho_so_v1_0_truoc_ra_soat.zip'
if archive.exists():
    print('Existing v1 archive preserved')
else:
    manifest = json.loads((TOOLS / 'manifest.json').read_text(encoding='utf-8'))
    with ZipFile(archive, 'x', ZIP_DEFLATED) as z:
        for x in manifest:
            path = ROOT / x['path']
            assert hashlib.sha256(path.read_bytes()).hexdigest() == x['sha256']
            z.write(path, path.relative_to(ROOT))
        for path in TOOLS.iterdir():
            if path.is_file() and path.suffix in ['.py', '.json', '.ps1']:
                z.write(path, path.relative_to(ROOT))
    print('Archived', len(manifest), 'verified reports')
