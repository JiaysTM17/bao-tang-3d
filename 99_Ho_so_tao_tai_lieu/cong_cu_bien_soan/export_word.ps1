$ErrorActionPreference = 'Stop'
$toolsDir = $PSScriptRoot
$dir99 = Split-Path -Parent $toolsDir
$reportRoot = Split-Path -Parent $dir99
$reportQa = Join-Path $dir99 'rendered'
$manifestPath = Join-Path $toolsDir 'manifest.json'

$pyCode = @'
import json, sys
from pathlib import Path
import win32com.client

report_root = Path(sys.argv[1])
report_qa = Path(sys.argv[2])
manifest = json.loads(Path(sys.argv[3]).read_text(encoding='utf-8'))

word = win32com.client.DispatchEx('Word.Application')
word.Visible = False
word.DisplayAlerts = 0
word.AutomationSecurity = 3
try:
    for entry in manifest:
        doc_path = str((report_root / entry['path']).resolve())
        out_dir = report_qa / entry['id']
        out_dir.mkdir(parents=True, exist_ok=True)
        pdf_path = str((out_dir / (entry['id'] + '.pdf')).resolve())
        doc = word.Documents.Open(
            doc_path,
            ConfirmConversions=False,
            ReadOnly=True,
            AddToRecentFiles=False,
            NoEncodingDialog=True,
            OpenAndRepair=False,
        )
        try:
            doc.Fields.Update()
            doc.Repaginate()
            pages = doc.ComputeStatistics(2)
            doc.ExportAsFixedFormat(pdf_path, 17)
            print(f"{entry['id']} pages={pages}", flush=True)
        finally:
            doc.Close(0)
finally:
    word.Quit()
'@

$pyCode | & py -3.14 -B - $reportRoot $reportQa $manifestPath
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
