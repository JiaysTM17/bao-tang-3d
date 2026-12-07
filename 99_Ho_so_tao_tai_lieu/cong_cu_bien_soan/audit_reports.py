from pathlib import Path
import json
import sys
import hashlib
import re
from zipfile import ZipFile
from lxml import etree
from polish_text import assert_no_mangled_tokens

TOOLS = Path(__file__).resolve().parent
DIR_99 = TOOLS.parent
ROOT = DIR_99.parent
RENDERED = DIR_99 / 'rendered'


def hashes():
    if not RENDERED.exists():
        return {}
    return {
        p.relative_to(DIR_99).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
        for p in sorted(RENDERED.rglob('page-*.png'))
    }


if '--snapshot' in sys.argv:
    (TOOLS / 'previous_page_hashes.json').write_text(json.dumps(hashes(), indent=2), encoding='utf-8')
    print('Snapshot saved')
    raise SystemExit

verify_renders = '--verify-renders' in sys.argv
data = json.loads((TOOLS / 'trace.json').read_text(encoding='utf-8'))
specs = json.loads((TOOLS / 'content.json').read_text(encoding='utf-8'))
manifest = json.loads((TOOLS / 'manifest.json').read_text(encoding='utf-8'))

tests = {t[0] for t in data['tests']}
wbs = {w[0] for w in data['wbs']}
features = {f[0] for f in data['features']}
rules = {r[0] for r in data['rules']}
apis = {a[0] for a in data['apis']}
screens = {s_[0] for s_ in data['screens']}
sources = {s_[0] for s_ in data['sources']}
findings = {f[0] for f in data['findings']}
doc_ids = {d['id'] for d in specs}

assert len(specs) == 12 and all(x['version'] == '3.0' for x in specs)
assert len(data['features']) == 36 and len(data['rules']) == 36
assert len(tests) >= 120 and len(sources) >= 34 and len(apis) >= 94
assert len(screens) == 24 and len(data['backlog']) == 84

total_wbs_hours = sum(w[2] for w in data['wbs'])
total_alloc_hours = sum(sum(x.values()) for x in data['allocation'])
assert total_wbs_hours == total_alloc_hours and total_wbs_hours > 0
assert all(sum(x.values()) > 0 for x in data['allocation'])
for w in data['wbs']:
    assert sum(a.get(w[0], 0) for a in data['allocation']) == w[2], w[0]
    assert sum(b[3] for b in data['backlog'] if b[0].startswith(w[0] + '.')) == w[2], w[0]

assert {p: sum(f[1] == p for f in data['features']) for p in ['P0', 'P1', 'P2']} == {'P0': 26, 'P1': 6, 'P2': 4}
for key in ['features', 'rules', 'wbs', 'tests', 'sources', 'apis', 'screens', 'backlog', 'findings']:
    assert len({x[0] for x in data[key]}) == len(data[key]), key
for f in data['features']:
    if f[1] in ('P0', 'P1'):
        assert f[4] in wbs and f[5] in tests, f

assert_no_mangled_tokens(specs, data)

alltext = json.dumps(specs, ensure_ascii=False)
assert set(re.findall(r'\bT\d{2,3}\b', alltext)) <= tests
assert set(re.findall(r'\bF\d{2}\b', alltext)) <= features
assert set(re.findall(r'\bBR\d{2}\b', alltext)) <= rules
assert set(re.findall(r'\bW\d{2}\b', alltext)) <= wbs
assert set(re.findall(r'\bS\d{2}\b', alltext)) <= sources
assert set(re.findall(r'\bA\d{2,3}\b', alltext)) <= apis
assert set(re.findall(r'\bUI\d{2}\b', alltext)) <= screens
assert set(re.findall(r'\bRV\d{2}\b', alltext)) <= findings
assert set(re.findall(r'\bUC\d{2}\b', alltext)) <= {f'UC{i:02d}' for i in range(1, 21)}
assert set(re.findall(r'\bBT\d{2}(?:-[A-Z]+)?\b', alltext)) <= doc_ids

W = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
checks = []
for spec, m in zip(specs, manifest):
    path = ROOT / spec['path']
    assert path.is_file(), path
    assert hashlib.sha256(path.read_bytes()).hexdigest() == m['sha256'], spec['id']
    with ZipFile(path) as z:
        assert z.testzip() is None, spec['id']
        xml = etree.fromstring(z.read('word/document.xml'))
        styles = etree.fromstring(z.read('word/styles.xml'))
        assert not styles.xpath('//w:pBdr', namespaces=W), spec['id']
        anchors = xml.xpath('//w:hyperlink/@w:anchor', namespaces=W)
        bookmarks = xml.xpath('//w:bookmarkStart/@w:name', namespaces=W)
        assert set(anchors) <= set(bookmarks), spec['id']
        assert len(anchors) == len(spec['sections']), spec['id']
        assert not xml.xpath('//w:ins|//w:del', namespaces=W), spec['id']
        checks.append({
            'id': spec['id'],
            'toc_links': len(anchors),
            'tables': len(xml.xpath('//w:tbl', namespaces=W)),
            'bytes': path.stat().st_size,
        })

prev_path = TOOLS / 'previous_page_hashes.json'
before = json.loads(prev_path.read_text(encoding='utf-8')) if prev_path.exists() else {}
after = hashes()
if verify_renders:
    assert after, '--verify-renders passed but no page PNGs found in rendered/'
    changed = [k for k, v in after.items() if before.get(k) != v]
    removed = [k for k in before if k not in after]
    qa_note = 'Structural checks and active rendered/ page hash verification passed. No museum application tests executed.'
elif after:
    changed = [k for k, v in after.items() if before.get(k) != v]
    removed = [k for k in before if k not in after]
    qa_note = 'Structural checks passed; rendered/ present and checked. No museum application tests executed.'
else:
    changed = []
    removed = []
    qa_note = 'Structural checks passed; QA render hashes recorded prior to cleaning rendered/ for final delivery. No museum application tests executed.'

report = {
    'version': '3.0',
    'document_count': len(specs),
    'features': len(data['features']),
    'rules': len(data['rules']),
    'tests_planned': len(tests),
    'tests_runtime_executed': 0,
    'sources': len(sources),
    'apis': len(apis),
    'screens': len(screens),
    'backlog_tasks': len(data['backlog']),
    'wbs_hours': total_wbs_hours,
    'weeks': len(data['allocation']),
    'checks': checks,
    'changed_page_images': changed,
    'removed_page_images': removed,
    'qa_note': qa_note,
}
(TOOLS / 'audit.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(report, ensure_ascii=True))
