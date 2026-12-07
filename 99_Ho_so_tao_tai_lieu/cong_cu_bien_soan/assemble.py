from pathlib import Path
import json
import math
import re
from PIL import Image, ImageDraw, ImageFont

TOOLS = Path(__file__).resolve().parent
DIR_99 = TOOLS.parent
ROOT = DIR_99.parent
SO_DO = DIR_99 / 'so_do'
SO_DO.mkdir(parents=True, exist_ok=True)

FONT = 'C:/Windows/Fonts/arial.ttf'
BOLD = 'C:/Windows/Fonts/arialbd.ttf'


def _exec_module(ns, filename):
    p = TOOLS / filename
    exec(compile(p.read_text(encoding='utf-8'), filename, 'exec'), ns)


ns = {'__file__': str(TOOLS / 'author_content.py')}
for name in [
    'author_content.py',
    'design_part.py',
    'ai_part.py',
    'delivery_part.py',
    'v2_core.py',
    'v2_contracts.py',
    'v2_features.py',
    'v2_plan.py',
    'v3_management.py',
]:
    _exec_module(ns, name)

ns['BYID'] = {d['id']: d for d in ns['DOCS']}
_exec_module(ns, 'v3_engineering.py')
ns['BYID'] = {d['id']: d for d in ns['DOCS']}
_exec_module(ns, 'v3_diagrams.py')
ns['BYID'] = {d['id']: d for d in ns['DOCS']}

byid = ns['BYID']


def _sec(did, title):
    return next(x for x in byid[did]['sections'] if x['title'] == title)


def _norm_title(t):
    return ' '.join(re.sub(r'[–—:/→]', ' ', t).split())


def _sec_norm(did, title):
    nt = _norm_title(title)
    return next(x for x in byid[did]['sections'] if x['title'] == title or _norm_title(x['title']) == nt)


# 1. CRITICAL T3-C04 / T3-B08 FIX: Insert KnowledgeChunk subheading before 'Index chính:' in BT04
bt04_logic = _sec('BT04', 'Mô hình dữ liệu logic')
new_blocks = []
already_has_kc_heading = any(
    b.get('type') == 'h' and b.get('text', '').startswith('Bảng KnowledgeChunk')
    for b in bt04_logic['blocks']
)
for blk in bt04_logic['blocks']:
    if (
        not already_has_kc_heading
        and blk.get('type') == 'p'
        and blk.get('text', '').startswith('Index chính:')
    ):
        new_blocks.append({'type': 'h', 'text': 'Bảng KnowledgeChunk và các chỉ mục PostgreSQL chính'})
        already_has_kc_heading = True
    new_blocks.append(blk)
bt04_logic['blocks'] = new_blocks


# 2. Merge M3 exports (M3_NEW_TESTS, M3_NEW_SOURCES, M3_NEW_FINDINGS, M3_NEW_ADRS)
def _append_unique(target_list, new_rows):
    seen = {row[0] for row in target_list}
    for row in new_rows:
        item = tuple(row) if isinstance(target_list[0], tuple) else list(row)
        if item[0] not in seen:
            target_list.append(item)
            seen.add(item[0])


_append_unique(ns['TESTS'], ns.get('M3_NEW_TESTS', []))
_append_unique(ns['SOURCES'], ns.get('M3_NEW_SOURCES', []))
_append_unique(ns['FINDINGS'], ns.get('M3_NEW_FINDINGS', []))

max_api = max(int(a[0][1:]) for a in ns['API_ROWS'])
max_test = max(int(t[0][1:]) for t in ns['TESTS'])
total_tests = len(ns['TESTS'])
total_sources = len(ns['SOURCES'])
total_findings = len(ns['FINDINGS'])


# 3. Sync BT07 (intro, 120 tests, handover checklist)
bt07 = byid['BT07']
bt07['intro'] = (
    f'Bộ tiêu chí để chứng minh hệ thống dùng được, giải thích có căn cứ, an toàn trước các rủi ro LLM [S18] và có thể phục hồi hoàn chỉnh. '
    f'{total_tests} ca chức năng và phi chức năng (T01–T{max_test:02d}) dưới đây đều ở trạng thái CHƯA CHẠY. '
    'Bộ 80 câu hỏi AI là một bộ đánh giá riêng, phải xây từ tư liệu được duyệt theo BT05.'
)
_sec('BT07', 'Danh sách ca kiểm thử')['blocks'] = [
    b
    for t in ns['TESTS']
    for b in [
        {'type': 'h', 'text': f'{t[0]} {t[1]}'},
        {'type': 'p', 'text': f'Chuẩn bị: {t[2]}. Thực hiện: {t[3]}.'},
        {'type': 'p', 'text': f'Kết quả cần đạt: {t[4]}. Trạng thái: CHƯA CHẠY; ghi build, fixture và bằng chứng khi thực hiện.'},
    ]
]
bt07_handover = _sec('BT07', 'Danh mục bàn giao khi đã triển khai')
for blk in bt07_handover['blocks']:
    if blk.get('type') == 'list':
        blk['items'] = [
            re.sub(r'100 ca test \(T01–T100\)', f'{total_tests} ca test (T01–T{max_test:02d})', item)
            for item in blk['items']
        ]


# 4. Sync BT08 (ADRs 01-24, Sources 01-34, Findings RV01-RV24)
bt08_adr_rows = _sec('BT08', 'Sổ quyết định kiến trúc')['blocks'][0]['rows']
_append_unique(bt08_adr_rows, ns.get('M3_NEW_ADRS', []))

_sec('BT08', 'Danh mục nguồn chính thức')['blocks'] = [
    {
        'type': 'p',
        'text': (
            f'Đối chiếu và rà bổ sung ngày 30/11/2026. {total_sources} nguồn dưới đây dùng cho khảo sát và quyết định thiết kế; '
            'quyền ảnh/model/toàn văn phải xem riêng. Không coi tài liệu thư viện là bằng chứng stack đã chạy tích hợp.'
        ),
    },
    *[
        b
        for x in ns['SOURCES']
        for b in [
            {'type': 'h', 'text': f'{x[0]} {x[1]}'},
            {'type': 'p', 'text': f'{x[2]}. {x[4]}'},
            {'type': 'p', 'text': x[3]},
        ]
    ],
]

_sec('BT08', 'Kết quả rà soát phiên bản hai')['blocks'] = [
    {
        'type': 'p',
        'text': (
            f'Các phát hiện RV01–RV{total_findings:02d} dưới đây là hồ sơ rà soát nền tảng từ v2.0 và đã được đồng bộ hoàn chỉnh lên phiên bản 3.0 '
            f'(kèm bổ sung BT00-PD, lộ trình 1.040 giờ, tách P0 F30/F32 sang W10, ánh xạ {total_tests}/{total_tests} ca T01–T{max_test:02d}, '
            f'{len(ns["API_ROWS"])} API, {total_sources} nguồn và quy chuẩn kỹ thuật/bảo mật/vận hành). '
            'Các bản lịch sử v1.0 và v2.0 lưu riêng tại 99_Ho_so_tao_tai_lieu/luu_tru; không dùng đồng thời các bản cũ làm baseline.'
        ),
    },
    {
        'type': 'table',
        'headers': ['Mã và nhóm', 'Điểm cần sửa', 'Cách xử lý và nơi tra'],
        'rows': [[f'{x[0]} {x[1]}', x[2], f'{x[3]}. {x[4]}'] for x in ns['FINDINGS']],
        'widths': [2.6, 6.6, 7.3],
    },
]


# 5. Apply M2_F30_SLA_PATCH to BT09
bt09 = byid['BT09']
patch = ns['M2_F30_SLA_PATCH']
bt09['intro'] = bt09['intro'].replace('Bốn chức năng P2 được giữ ngoài kế hoạch 28 tuần.', patch['bt09_intro_28w_replacement'])
bt09_specs = _sec('BT09', 'Đặc tả các chức năng sẽ xây')['blocks']
cur_fid = None
for blk in bt09_specs:
    if blk.get('type') == 'h':
        m = re.match(r'^(F\d{2})\b', blk['text'].strip())
        cur_fid = m.group(1) if m else None
    elif blk.get('type') == 'p' and cur_fid:
        txt = blk['text']
        if cur_fid in ('F30', 'F32'):
            txt = txt.replace(' · W12 · ', ' · W10 · ')
        if cur_fid == 'F30' and txt.startswith('Ràng buộc và tình huống lỗi:') and 'SLA vận hành F30' not in txt:
            txt = txt.rstrip() + ' ' + patch['sla_note']
        txt = txt.replace('T61–T100', f'T61–T{max_test:02d}')
        txt = txt.replace('A01–A74', f'A01–A{max_api:02d}')
        blk['text'] = txt


# 6. CRITICAL T2-13 / T3-C15 FIX: Map T101-T120 into BOTH BT02 and BT10
bt02 = byid['BT02']
bt02['intro'] = bt02['intro'].replace('T01–T100', f'T01–T{max_test:02d}')

uc_extra_tests = {
    'UC01': ['T108', 'T114', 'T115'],
    'UC03': ['T103', 'T117'],
    'UC07': ['T101', 'T119', 'T120'],
    'UC08': ['T110'],
    'UC09': ['T102', 'T106'],
    'UC10': ['T116', 'T118'],
    'UC11': ['T105'],
    'UC13': ['T107'],
    'UC15': ['T104'],
    'UC16': ['T113'],
    'UC17': ['T111'],
    'UC19': ['T109'],
    'UC20': ['T112'],
}
for sec_name in ('Luồng khách tham quan', 'Luồng biên tập và vận hành', 'Các luồng vận hành cần bổ sung'):
    sec_obj = _sec('BT02', sec_name)
    cur_uc = None
    for blk in sec_obj['blocks']:
        if blk.get('type') == 'h':
            m = re.match(r'^(UC\d{2})\b', blk['text'].strip())
            cur_uc = m.group(1) if m else None
        elif blk.get('type') == 'p' and cur_uc in uc_extra_tests:
            add_t = [tid for tid in uc_extra_tests[cur_uc] if tid not in blk['text']]
            if add_t and 'Ca kiểm:' in blk['text']:
                blk['text'] = blk['text'].rstrip('.') + ', ' + ', '.join(add_t) + '.'
        elif blk.get('type') == 'table' and sec_name == 'Các luồng vận hành cần bổ sung':
            blk['headers'] = ['Nhóm luồng', f'Danh sách ca kiểm thử T01–T{max_test:02d} ánh xạ đầy đủ']
            group_add = {
                'Khách tham quan (UC01–UC08)': ['T101', 'T103', 'T108', 'T110', 'T114', 'T115', 'T117', 'T119', 'T120'],
                'Biên tập và phát hành (UC09–UC12)': ['T102', 'T105', 'T106', 'T116', 'T118'],
                'Học tập, báo sai và vận hành (UC13–UC20)': ['T104', 'T107', 'T109', 'T111', 'T112', 'T113'],
            }
            for row in blk['rows']:
                if row[0] in group_add:
                    extra = [tid for tid in group_add[row[0]] if tid not in row[1]]
                    if extra:
                        row[1] = row[1] + ', ' + ', '.join(extra)

# Map T101-T120 into BT10 BACKLOG & sections (preserving exact card hours)
backlog_extra_tests = {
    'W02.06': ', T111, T112',
    'W03.06': ', T108, T114, T115',
    'W04.06': ', T105, T106',
    'W05.06': ', T116, T118',
    'W06.06': ', T103, T109, T117',
    'W09.06': ', T101, T119, T120',
    'W10.06': ', T102, T104, T110',
    'W12.06': ', T107',
    'W14.04': ', T113',
}
new_backlog = []
for card_id, cname, cout, chrs in ns['BACKLOG']:
    if card_id in backlog_extra_tests and backlog_extra_tests[card_id].strip(', ') not in cout:
        cout = cout + backlog_extra_tests[card_id]
    if card_id == 'W13.06':
        cout = cout.replace('100 ca T01–T100', f'{total_tests} ca T01–T{max_test:02d}')
    new_backlog.append((card_id, cname, cout, chrs))
ns['BACKLOG'] = new_backlog

bt10_out_tbl = _sec('BT10', 'Đầu ra định lượng và chất lượng')['blocks'][0]
for row in bt10_out_tbl['rows']:
    row[1] = row[1].replace('100 ca T01–T100', f'{total_tests} ca T01–T{max_test:02d}')

_sec('BT10', 'Backlog có thể chuyển thành thẻ công việc')['blocks'] = [
    {
        'type': 'p',
        'text': (
            'Mỗi gói có 6 thẻ, tổng 84 thẻ với phân bổ giờ phi đồng đều sát độ khó thực tế (tổng 1.040 giờ công, trong đó W06 = 96 giờ và W09 = 104 giờ được phân bổ theo trọng số kỹ thuật). '
            'Khi điều chỉnh giờ, phải giữ tổng gói WBS và bảng phân bổ tuần ở BT06 khớp 100%, đồng thời ghi lý do vào phiếu CR (BM04). '
            f'Mỗi thẻ dùng DoR/DoD của BT06, ánh xạ đầy đủ {total_tests} ca kiểm thử T01–T{max_test:02d} và truy vết F/UC/API trong BT08/BT09.'
        ),
    },
    *[
        b
        for w in ns['WBS']
        for b in [
            {'type': 'h', 'text': f'{w[0]} {w[1]}'},
            {
                'type': 'table',
                'headers': ['Thẻ và việc', 'Đầu ra hoặc bằng chứng', 'Giờ'],
                'rows': [[f'{x[0]} {x[1]}', x[2], str(x[3])] for x in ns['BACKLOG'] if x[0].startswith(w[0] + '.')],
                'widths': [5.5, 9.5, 1.5],
            },
        ]
    ],
]

bt10_sample_sec = _sec('BT10', 'Kế hoạch dữ liệu mẫu và kiểm thử theo giai đoạn')
phase_extras = [
    ', T111, T112)',
    ', T103, T105, T106, T108, T109, T114, T115, T116, T117, T118)',
    None,
    ', T101, T102, T104, T110, T119, T120)',
    ', T107, T113)',
]
for idx_r, row in enumerate(bt10_sample_sec['blocks'][0]['rows']):
    if phase_extras[idx_r] and row[2].endswith(')'):
        row[2] = row[2][:-1] + phase_extras[idx_r]
all_t_csv = ', '.join(t[0] for t in ns['TESTS'])
bt10_sample_sec['blocks'][1] = {
    'type': 'p',
    'text': (
        'Fixture âm tính mang nhãn TEST_ONLY và không được công khai. Bộ câu AI dùng các template theo nhóm trong BT05 nhưng phải điền câu/đáp án từ tư liệu thật đã duyệt. '
        f'Lưu ý: các mã kiểm thử {all_t_csv} đều được gắn rải vào thẻ WBS tương ứng.'
    ),
}


# 7. Sync prose counts across BT00-PD, BT00, BT06
def _sync_counts_recursive(obj):
    if isinstance(obj, str):
        s = obj.replace('100/100 ca', f'{total_tests}/{total_tests} ca')
        s = re.sub(r'\b100\s+ca\b', f'{total_tests} ca', s)
        s = s.replace('T01–T100', f'T01–T{max_test:02d}')
        s = s.replace('74 endpoint', f'{len(ns["API_ROWS"])} endpoint')
        s = s.replace('24 nguồn', f'{total_sources} nguồn')
        s = s.replace('16 phát hiện', f'{total_findings} phát hiện')
        return s
    if isinstance(obj, list):
        return [_sync_counts_recursive(x) for x in obj]
    if isinstance(obj, dict):
        return {k: (_sync_counts_recursive(v) if k not in {'id', 'path', 'version', 'date'} else v) for k, v in obj.items()}
    return obj


for did_sync in ('BT00-PD', 'BT00', 'BT06'):
    synced = _sync_counts_recursive(byid[did_sync])
    byid[did_sync].clear()
    byid[did_sync].update(synced)


# 8. Set V3_DOC_PATHS, version, date, sort order, and inject 4 existing diagrams by section title lookup
V3_DOC_PATHS = {
    'BT00-PD': '00_To_trinh_phe_duyet_du_an.docx',
    'BT00': '01_Huong_dan_va_danh_muc_ho_so.docx',
    'BT01': '01_Phan_tich/01_Dinh_huong_va_khao_sat.docx',
    'BT02': '01_Phan_tich/02_Nghiep_vu_va_luong_su_dung.docx',
    'BT03': '02_Thiet_ke/01_Trai_nghiem_va_quy_trinh_3D.docx',
    'BT04': '02_Thiet_ke/02_Cong_nghe_kien_truc_du_lieu_API.docx',
    'BT05': '02_Thiet_ke/03_Tro_ly_AI_va_kho_tri_thuc.docx',
    'BT09': '02_Thiet_ke/04_Dac_ta_trien_khai_tung_chuc_nang.docx',
    'BT06': '03_Ke_hoach/01_Lo_trinh_cong_cu_va_trien_khai.docx',
    'BT10': '03_Ke_hoach/02_Backlog_noi_dung_va_ke_hoach_thuc_hien.docx',
    'BT07': '04_Nghiem_thu/01_Kiem_thu_van_hanh_va_ban_giao.docx',
    'BT08': '05_Phu_luc/01_Truy_vet_nguon_va_bieu_mau.docx',
}
DOC_ORDER = {
    did: idx for idx, did in enumerate([
        'BT00-PD', 'BT00', 'BT01', 'BT02', 'BT03', 'BT04',
        'BT05', 'BT09', 'BT06', 'BT10', 'BT07', 'BT08',
    ])
}

for d in ns['DOCS']:
    d['path'] = V3_DOC_PATHS[d['id']]
    d['version'] = '3.0'
    d['date'] = '30 tháng 11 năm 2026'

docs = sorted(ns['DOCS'], key=lambda x: DOC_ORDER[x['id']])
ns['DOCS'] = docs
ns['BYID'] = {d['id']: d for d in docs}
byid = ns['BYID']


def diagram(name, title, boxes, edges, size=(1800, 1000)):
    im = Image.new('RGB', size, 'white')
    d = ImageDraw.Draw(im)
    d.text((45, 25), title, font=ImageFont.truetype(BOLD, 37), fill='black')
    for a, b, label in edges:
        x1, y1 = a
        x2, y2 = b
        d.line([a, b], fill='black', width=3)
        ang = math.atan2(y2 - y1, x2 - x1)
        pts = [
            b,
            (x2 - 17 * math.cos(ang - 0.45), y2 - 17 * math.sin(ang - 0.45)),
            (x2 - 17 * math.cos(ang + 0.45), y2 - 17 * math.sin(ang + 0.45)),
        ]
        d.polygon(pts, fill='black')
        if label:
            f = ImageFont.truetype(FONT, 25)
            bb = d.textbbox((0, 0), label, font=f)
            xx = (x1 + x2) / 2 - (bb[2] - bb[0]) / 2
            yy = (y1 + y2) / 2 - 29
            d.rectangle((xx - 6, yy - 3, xx + bb[2] + 6, yy + 30), fill='white')
            d.text((xx, yy), label, font=f, fill='black')
    for rect, btitle, lines in boxes:
        d.rounded_rectangle(rect, radius=9, fill='#f6f6f6', outline='black', width=3)
        x1, y1, x2, y2 = rect
        d.text((x1 + 20, y1 + 18), btitle, font=ImageFont.truetype(BOLD, 30), fill='black')
        for j, line in enumerate(lines):
            d.text((x1 + 20, y1 + 65 + j * 35), line, font=ImageFont.truetype(FONT, 26), fill='black')
    path = SO_DO / (name + '.png')
    im.save(path)
    return {'type': 'image', 'path': path.relative_to(ROOT).as_posix(), 'caption': title}


architecture = diagram(
    'kien_truc',
    'Kiến trúc triển khai đề xuất',
    [
        ((45, 140, 510, 345), 'Trình duyệt', ['Next.js UI và Canvas', '2D, Three.js, tour và AI', 'Không chứa khóa nhà cung cấp']),
        ((660, 140, 1120, 345), 'Web và domain', ['Xác thực và access gate', 'Quyền, release, quota, RAG', 'API /api/v1']),
        ((1260, 140, 1750, 345), 'Nhà cung cấp AI', ['Adapter ở server', 'Chỉ nhận dữ liệu được phép', 'Timeout và đối soát usage']),
        ((45, 650, 510, 870), 'Object storage private', ['Quarantine và master riêng', 'GLB, poster, audio đã duyệt', 'URL ký sau kiểm quyền']),
        ((660, 650, 1120, 870), 'PostgreSQL', ['Nội dung, quyền, release', 'pgvector, budget, outbox', 'Job pg-boss và audit']),
        ((1260, 650, 1750, 870), 'Worker', ['Xử lý asset và embedding', 'Retry có khóa nghiệp vụ', 'Không tự bỏ qua duyệt']),
    ],
    [
        ((510, 240), (660, 240), 'HTTPS'),
        ((1120, 240), (1260, 240), 'API'),
        ((890, 345), (890, 650), 'Giao dịch'),
        ((1500, 650), (1500, 345), 'API'),
        ((1260, 760), (1120, 760), 'Job + DB'),
        ((660, 760), (510, 760), 'Tham chiếu'),
        ((280, 345), (280, 650), 'URL ký'),
    ],
)
architecture['caption'] = 'Hình 1  Trình duyệt xin URL qua access gate trước khi tải từ origin private. Mũi tên tham chiếu biểu diễn quan hệ manifest với object, không phải DB tự gọi storage.'

erd = diagram(
    'quan_he_du_lieu',
    'Quan hệ dữ liệu cốt lõi',
    [
        ((40, 130, 500, 300), 'Exhibition', ['1 triển lãm → N Release', 'activeReleaseId + epoch']),
        ((670, 130, 1130, 300), 'Release', ['Ghim revision và generation', 'Gói công bố bất biến']),
        ((1300, 130, 1760, 300), 'KnowledgeGeneration', ['1 generation → N Chunk', 'Chunk → SourceRevision']),
        ((40, 470, 500, 640), 'Artifact', ['1 hiện vật → N Revision', 'Định danh ổn định']),
        ((670, 470, 1130, 640), 'ArtifactRevision', ['N bản → N nguồn qua liên kết', 'N bản → N asset qua liên kết']),
        ((1300, 470, 1760, 640), 'SourceRevision', ['Locator và quyền theo mục đích', 'Mệnh đề → đoạn căn cứ']),
        ((670, 790, 1130, 960), 'AssetVersion', ['Hash, GLB, LOD và quyền', '1 asset → N HotspotSet']),
        ((40, 790, 500, 960), 'AIRequest', ['Phiên + release + context', '1 request → N usage event']),
        ((1300, 790, 1760, 960), 'HotspotSet và Hotspot', ['Set revision được release ghim', 'Tọa độ local và LOD map']),
    ],
    [
        ((500, 215), (670, 215), '1:N'),
        ((1130, 215), (1300, 215), 'Ghim'),
        ((900, 300), (900, 470), 'Qua bảng nối'),
        ((500, 555), (670, 555), '1:N'),
        ((1130, 555), (1300, 555), 'N:N'),
        ((900, 640), (900, 790), 'N:N'),
        ((1130, 875), (1300, 875), '1:N'),
    ],
)
erd['caption'] = 'Hình 2  ERD khái niệm rút gọn. Các bảng nối và trường chi tiết nằm trong từ điển dữ liệu; không phải schema migration đã triển khai.'

publish = diagram(
    'xuat_ban',
    'Quy trình xuất bản và thu hồi',
    [
        ((50, 170, 540, 380), 'DRAFT', ['Soạn nội dung, nguồn và asset', 'Sửa đổi trong phiên bản nháp']),
        ((655, 170, 1145, 380), 'IN_REVIEW', ['Rà lịch sử, kỹ thuật và quyền', 'Trả sửa → tạo vòng duyệt mới']),
        ((1260, 170, 1750, 380), 'APPROVED', ['Revision đã khóa', 'Asset và index sẵn sàng']),
        ((1260, 650, 1750, 860), 'ACTIVE RELEASE', ['Transaction đổi active pointer', 'Audit + outbox cùng giao dịch']),
        ((655, 650, 1145, 860), 'WITHDRAWN', ['Tăng epoch và chặn truy cập', 'Dừng kết quả AI chưa phát']),
        ((50, 650, 540, 860), 'REVALIDATE', ['Rà lại quyền và readiness', 'Phục hồi bằng release hợp lệ']),
    ],
    [
        ((540, 270), (655, 270), 'Gửi duyệt'),
        ((1145, 270), (1260, 270), 'Duyệt'),
        ((1500, 380), (1500, 650), 'Publish'),
        ((1260, 755), (1145, 755), 'Gỡ'),
        ((655, 755), (540, 755), 'Khắc phục'),
    ],
)
publish['caption'] = 'Hình 3  Không có đường từ job xử lý tài nguyên đi thẳng sang công bố. Phục hồi phải kiểm lại quyền hiện hành.'

ai_diag = diagram(
    'luong_ai',
    'Một lượt hỏi AI theo hiện vật',
    [
        ((50, 140, 540, 355), '1  Nhận câu hỏi', ['requestId + contextEpoch', 'Kiểm phiên, quyền và quota']),
        ((655, 140, 1145, 355), '2  Truy hồi có lọc', ['Release, locale, scope, quyền', 'Lexical + vector, tối đa 6 đoạn']),
        ((1260, 140, 1750, 355), '3  Sinh bản trả lời', ['Chỉ gửi tư liệu được phép', 'answerBlocks gắn nguồn']),
        ((1260, 650, 1750, 865), '4  Kiểm kết quả', ['Schema, ID nguồn, epoch', 'Tối đa một lần sửa có hạn']),
        ((655, 650, 1145, 865), '5  Phát câu đã kiểm', ['Đúng nhãn hiện vật và ngữ cảnh', 'Nếu thiếu nguồn thì từ chối']),
        ((50, 650, 540, 865), '6  Đối soát và đánh giá', ['Usage, budget và log tối thiểu', 'Rà ngữ nghĩa qua benchmark']),
    ],
    [
        ((540, 245), (655, 245), 'Admission'),
        ((1145, 245), (1260, 245), 'Prompt'),
        ((1500, 355), (1500, 650), 'Buffer'),
        ((1260, 755), (1145, 755), 'Đạt kiểm'),
        ((655, 755), (540, 755), 'Kết quả'),
    ],
)
ai_diag['caption'] = 'Hình 4  P0 phát trạng thái chờ qua SSE, chỉ phát nội dung sau kiểm tra. Validator không thay người rà mức hỗ trợ ngữ nghĩa của nguồn.'


def _insert_diagram_by_title(doc_id, sec_title, img_block):
    sec_obj = _sec_norm(doc_id, sec_title)
    sec_obj['blocks'] = [
        b for b in sec_obj['blocks']
        if not (b.get('type') == 'image' and b.get('path') == img_block['path'])
    ]
    sec_obj['blocks'].insert(0, img_block)


_insert_diagram_by_title('BT04', 'Kiến trúc và luồng dữ liệu', architecture)
_insert_diagram_by_title('BT04', 'Mô hình dữ liệu logic', erd)
_insert_diagram_by_title('BT04', 'Quy tắc transaction và phát hành', publish)
_insert_diagram_by_title('BT05', 'Luồng xử lý một câu hỏi', ai_diag)


# 9. Polish text (Rules A-E), refresh BYID, normalize section titles, assert no mangled tokens
_exec_module(ns, 'polish_text.py')
docs = ns['DOCS']
ns['BYID'] = {d['id']: d for d in docs}

for doc in docs:
    for sec in doc['sections']:
        sec['title'] = re.sub(r'[–—:/→]', ' ', sec['title'])
        sec['title'] = ' '.join(sec['title'].split())

trace = {
    'features': ns['FEATURES'],
    'rules': ns['RULES'],
    'wbs': ns['WBS'],
    'tests': ns['TESTS'],
    'sources': ns['SOURCES'],
    'apis': ns['API_ROWS'],
    'screens': ns['SCREENS'],
    'backlog': ns['BACKLOG'],
    'allocation': ns['ALLOC'],
    'findings': ns['FINDINGS'],
    'data_groups': ns['DATA_GROUPS'],
}

ns['assert_no_mangled_tokens'](docs, trace)

(TOOLS / 'content.json').write_text(json.dumps(docs, ensure_ascii=False, indent=2), encoding='utf-8')
(TOOLS / 'trace.json').write_text(json.dumps(trace, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps([{'id': d['id'], 'path': d['path'], 'sections': len(d['sections']), 'version': d['version']} for d in docs], ensure_ascii=False))
