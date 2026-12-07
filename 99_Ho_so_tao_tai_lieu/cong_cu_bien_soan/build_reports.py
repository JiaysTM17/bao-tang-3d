from pathlib import Path
import json
import re
import hashlib
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

TOOLS = Path(__file__).resolve().parent
DIR_99 = TOOLS.parent
ROOT = DIR_99.parent
DATA = TOOLS / 'content.json'


def el(tag, **attrs):
    x = OxmlElement('w:' + tag)
    for k, v in attrs.items():
        x.set(qn('w:' + k), str(v))
    return x


def build(spec):
    d = Document()
    sec = d.sections[0]
    sec.page_width = Cm(21)
    sec.page_height = Cm(29.7)
    sec.left_margin = Cm(2.5)
    sec.right_margin = Cm(2)
    sec.top_margin = Cm(2)
    sec.bottom_margin = Cm(2)
    sec.footer_distance = Cm(.9)
    for s in d.styles:
        for border in list(s.element.iter(qn('w:pBdr'))):
            border.getparent().remove(border)
        try:
            s.font.name = 'Times New Roman'
            s.font.color.rgb = RGBColor(0, 0, 0)
            rp = s.element.get_or_add_rPr()
            rf = rp.find(qn('w:rFonts'))
            if rf is None:
                rf = el('rFonts')
                rp.insert(0, rf)
            for k in ['ascii', 'hAnsi', 'eastAsia', 'cs']:
                rf.set(qn('w:' + k), 'Times New Roman')
            for k in ['asciiTheme', 'hAnsiTheme', 'eastAsiaTheme', 'cstheme']:
                rf.attrib.pop(qn('w:' + k), None)
            c = rp.find(qn('w:color'))
            if c is not None:
                for k in ['themeColor', 'themeTint', 'themeShade']:
                    c.attrib.pop(qn('w:' + k), None)
        except AttributeError:
            pass
    normal = d.styles['Normal']
    normal.font.size = Pt(12)
    pf = normal.paragraph_format
    pf.line_spacing = 1.2
    pf.space_after = Pt(6)
    pf.widow_control = True
    for name, size in [('Title', 20), ('Heading 1', 15), ('Heading 2', 13), ('Heading 3', 12)]:
        s = d.styles[name]
        s.font.size = Pt(size)
        s.font.bold = True
        p = s.paragraph_format
        p.space_before = Pt(12)
        p.space_after = Pt(6)
        p.keep_with_next = True
        p.line_spacing = 1.1
    footer = sec.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    footer.add_run(spec['id'] + '  |  ')
    f = el('fldSimple', instr='PAGE')
    r = el('r')
    t = el('t')
    t.text = '1'
    r.append(t)
    f.append(r)
    footer._p.append(f)
    for r in footer.runs:
        r.font.size = Pt(10)
    d.add_paragraph('BẢO TÀNG ẢO 3D\nLỊCH SỬ VÀ VĂN HÓA VIỆT NAM', 'Title')
    p = d.add_paragraph(spec['title'], 'Subtitle')
    p.runs[0].font.size = Pt(16)
    p.runs[0].font.color.rgb = RGBColor(0, 0, 0)
    doc_date = spec.get('date', '30 tháng 11 năm 2026')
    d.add_paragraph(
        'Hồ sơ phân tích và kế hoạch phát triển phần mềm\n'
        + 'Phiên bản ' + spec.get('version', '3.0') + '  |  Ngày ' + doc_date + '\n'
        + 'Mã tài liệu ' + spec['id']
    )
    d.add_paragraph(spec['intro'])
    p = d.add_paragraph('Mục lục')
    p.runs[0].bold = True
    # Internal navigation is usable without updating Word fields.
    for i, s in enumerate(spec['sections'], 1):
        p = d.add_paragraph()
        p.paragraph_format.space_after = Pt(3)
        h = el('hyperlink', anchor=f'section_{i}')
        r = el('r')
        rp = el('rPr')
        rp.append(el('color', val='000000'))
        r.append(rp)
        t = el('t')
        t.text = f'{i}  {s["title"]}'
        r.append(t)
        h.append(r)
        p._p.append(h)
    d.add_page_break()
    for i, s in enumerate(spec['sections'], 1):
        p = d.add_paragraph(f'{i}  {s["title"]}', 'Heading 1')
        p._p.insert(0, el('bookmarkStart', id=i, name=f'section_{i}'))
        p._p.append(el('bookmarkEnd', id=i))
        for b in s['blocks']:
            if b['type'] == 'p':
                d.add_paragraph(b['text'])
            elif b['type'] == 'h':
                d.add_paragraph(b['text'], 'Heading 2')
            elif b['type'] == 'list':
                for item in b['items']:
                    d.add_paragraph(item, 'List Bullet')
            elif b['type'] == 'image':
                d.add_picture(str(ROOT / b['path']), width=Cm(16.5))
                d.paragraphs[-1].paragraph_format.keep_with_next = True
                d.inline_shapes[-1]._inline.docPr.set('descr', b['caption'])
                d.add_paragraph(b['caption'], 'Caption')
            elif b['type'] == 'table':
                rows = [b['headers']] + b['rows']
                n = len(rows[0])
                widths = b.get('widths', [16.5 / n] * n)
                assert len(widths) == n and abs(sum(widths) - 16.5) < .1
                table = d.add_table(rows=1, cols=n)
                table.autofit = False
                table.alignment = WD_TABLE_ALIGNMENT.CENTER
                for col, w in zip(table.columns, widths):
                    col.width = Cm(w)
                borders = el('tblBorders')
                for edge in ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']:
                    borders.append(el(edge, val='single', sz=4, color='D9D9D9'))
                table._tbl.tblPr.append(borders)
                margins = el('tblCellMar')
                for edge, v in [('top', 80), ('bottom', 80), ('left', 85), ('right', 85)]:
                    margins.append(el(edge, w=v, type='dxa'))
                table._tbl.tblPr.append(margins)
                for j, row in enumerate(rows):
                    assert len(row) == n, (spec['id'], s['title'], row)
                    tr = table.rows[0] if j == 0 else table.add_row()
                    tr._tr.get_or_add_trPr().append(el('cantSplit'))
                    if j == 0:
                        tr._tr.get_or_add_trPr().append(el('tblHeader'))
                    for cell, value, w in zip(tr.cells, row, widths):
                        cell.width = Cm(w)
                        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
                        p = cell.paragraphs[0]
                        p.paragraph_format.line_spacing = 1.05
                        p.paragraph_format.space_after = Pt(2)
                        if re.fullmatch(r'(?:BT\d{2}(?:-[A-Z]+)?|(?:BR|ADR|F|T|W|UC|UI|A|S|RV|HV|BM|CR)\d{2,3}|P[012]|\d+)', str(value)):
                            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                        r = p.add_run(str(value))
                        r.font.size = Pt(10.5)
                        r.bold = j == 0
                        if j == 0:
                            cell._tc.get_or_add_tcPr().append(el('shd', fill='EEEEEE', val='clear'))
                            p.paragraph_format.keep_with_next = True
                p = d.add_paragraph()
                p.paragraph_format.space_after = Pt(2)
                p.paragraph_format.line_spacing = 1
                p.add_run().font.size = Pt(2)
    d.core_properties.title = spec['title']
    d.core_properties.subject = 'Bảo tàng ảo 3D lịch sử và văn hóa Việt Nam'
    d.core_properties.author = ''
    d.core_properties.last_modified_by = ''
    d.core_properties.comments = ''
    out = ROOT / spec['path']
    out.parent.mkdir(parents=True, exist_ok=True)
    d.save(out)
    return {
        'id': spec['id'],
        'path': spec['path'],
        'sections': len(spec['sections']),
        'sha256': hashlib.sha256(out.read_bytes()).hexdigest(),
    }


if __name__ == '__main__':
    specs = json.loads(DATA.read_text(encoding='utf-8'))
    manifest = [build(x) for x in specs]
    (TOOLS / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(manifest, ensure_ascii=True))
