from pathlib import Path
import json
import sys
import pymupdf as fitz

TOOLS = Path(__file__).resolve().parent
DIR_99 = TOOLS.parent
ROOT = DIR_99.parent
RENDERED = DIR_99 / 'rendered'

manifest = json.loads((TOOLS / 'manifest.json').read_text(encoding='utf-8'))
order_map = {x['id']: i for i, x in enumerate(manifest)}
log_path = TOOLS / 'render_log.json'
results = json.loads(log_path.read_text(encoding='utf-8')) if log_path.exists() else []
selected = set(sys.argv[1:])

for spec in manifest:
    did = spec['id']
    if selected and did not in selected:
        continue
    out_dir = RENDERED / did
    out_dir.mkdir(parents=True, exist_ok=True)
    pdf_path = out_dir / f'{did}.pdf'
    assert pdf_path.is_file(), f'Missing PDF for {did}: {pdf_path}'
    for old_png in out_dir.glob('page-*.png'):
        old_png.unlink()
    files = []
    with fitz.open(str(pdf_path)) as doc:
        for idx, page in enumerate(doc, 1):
            pix = page.get_pixmap(dpi=110)
            png_path = out_dir / f'page-{idx}.png'
            pix.save(str(png_path))
            files.append(png_path.relative_to(ROOT).as_posix())
    results = [x for x in results if x['id'] != did]
    results.append({
        'id': did,
        'pages': len(files),
        'engine': 'Microsoft Word PDF + PyMuPDF (fitz) 110 DPI',
        'png': files,
    })
    print(did, len(files), flush=True)
    results_sorted = sorted(results, key=lambda x: order_map.get(x['id'], 999))
    log_path.write_text(json.dumps(results_sorted, ensure_ascii=False, indent=2), encoding='utf-8')
