# Milestone M2: Management Approval Brief, Company Reframing, Roadmap & Traceability Reconciliation.
# Executed by assemble.py inside shared namespace `ns` immediately after v2_plan.py and before v3_engineering.py & polish_text.py.
# Strictly pre-implementation documentation metadata only (R4): no application code or deployment configs.

import re

# ---------------------------------------------------------------------------
# 1. Namespace Refresh & Safe Helpers (preserving DOCS <-> BYID aliasing)
# ---------------------------------------------------------------------------
BYID = {d['id']: d for d in DOCS}

M2_OWNED_IDS = ('BT00-PD', 'BT00', 'BT01', 'BT02', 'BT06', 'BT07', 'BT08', 'BT10')

V3_M2_PATHS = {
    'BT00-PD': '00_To_trinh_phe_duyet_du_an.docx',
    'BT00': '01_Huong_dan_va_danh_muc_ho_so.docx',
    'BT01': '01_Phan_tich/01_Dinh_huong_va_khao_sat.docx',
    'BT02': '01_Phan_tich/02_Nghiep_vu_va_luong_su_dung.docx',
    'BT06': '03_Ke_hoach/01_Lo_trinh_cong_cu_va_trien_khai.docx',
    'BT10': '03_Ke_hoach/02_Backlog_noi_dung_va_ke_hoach_thuc_hien.docx',
    'BT07': '04_Nghiem_thu/01_Kiem_thu_van_hanh_va_ban_giao.docx',
    'BT08': '05_Phu_luc/01_Truy_vet_nguon_va_bieu_mau.docx',
}


def section(did, title):
    return next(x for x in BYID[did]['sections'] if x['title'] == title)


def replace_section(did, title, *blocks):
    section(did, title)['blocks'] = list(blocks)


def add_section(did, title, *blocks):
    BYID[did]['sections'].append(s(title, *blocks))


def replace_text(value, mapping):
    if isinstance(value, str):
        for a, b in mapping:
            value = value.replace(a, b)
        return value
    if isinstance(value, list):
        return [replace_text(x, mapping) for x in value]
    if isinstance(value, dict):
        return {k: replace_text(v, mapping) for k, v in value.items()}
    return value


def _assert_table_invariants(doc_obj):
    for sec_obj in doc_obj.get('sections', []):
        assert not re.search(r'[–—:/→]', sec_obj['title']), f"Invalid punctuation in title: {sec_obj['title']}"
        for blk in sec_obj.get('blocks', []):
            if isinstance(blk, dict) and blk.get('type') == 'table':
                headers = blk['headers']
                widths = blk.get('widths', [])
                rows = blk['rows']
                assert len(widths) == len(headers), f"{doc_obj['id']} width/header mismatch"
                assert abs(sum(widths) - 16.5) < 0.1, f"{doc_obj['id']} widths sum={sum(widths)} != 16.5"
                for row in rows:
                    assert len(row) == len(headers), f"{doc_obj['id']} row/header mismatch: {row}"


# ---------------------------------------------------------------------------
# 2. C03, C01 & C14: Reconcile FEATURES, RULES, TESTS, WBS, ALLOC, TASKS, BACKLOG
# ---------------------------------------------------------------------------

# C03: Separate P0 (F30, F32 -> W10) from P1 (F29, F31 -> W12)
FEATURES = [
    tuple([x[0], x[1], x[2], x[3], 'W10' if x[0] in ('F30', 'F32') else x[4], x[5]])
    for x in FEATURES
]

# Update BR05 (company governance, prohibiting unreviewed selfReview) and BR23 (F30 operational SLAs)
_updated_rules = []
for rid, rtitle, rbody in RULES:
    if rid == 'BR05':
        rbody = (
            'Công ty áp dụng tách biệt bắt buộc giữa EDITOR, REVIEWER và PUBLISHER theo Phương án A. '
            'Cờ kỹ thuật selfReview (boolean) trong bảng ReviewDecision của cơ sở dữ liệu chỉ dùng để ghi nhận audit '
            'khi chạy kịch bản dự phòng nội bộ (Phương án B); nghiêm cấm dùng selfReview để thay thế thẩm định độc lập khi phát hành công khai.'
        )
    elif rid == 'BR23':
        rbody = (
            'Báo sai gắn artifact revision, messageId và citationIds. Nhân sự phân loại lỗi nguồn, lỗi AI, lỗi model và lỗi kỹ thuật; '
            'sửa bằng revision mới, không viết lại lịch sử. SLA vận hành P0 cho F30: tự động cấp mã tiếp nhận kèm receiptToken ngay khi gửi; '
            'tiếp nhận phân loại (triage) trong ≤ 24 giờ làm việc; sự cố S0 (sai lịch sử nghiêm trọng, vi phạm bản quyền hoặc lộ dữ liệu riêng tư) '
            'cô lập hoặc tạm gỡ (withdraw) trong ≤ 4 giờ; lỗi S1/S2 khắc phục qua revision mới và gắn fixRevisionId trong ≤ 5 ngày làm việc '
            '(≤ 72 giờ đối với lỗi câu trả lời hoặc trích dẫn AI đang công khai).'
        )
    _updated_rules.append((rid, rtitle, rbody))
RULES = _updated_rules

# C13: Explicit 404 (out-of-scope anti-enumeration) vs 403 (insufficient role) in T99
TESTS = [
    (
        t[0],
        t[1],
        t[2],
        'Gọi list, export và resolve feedback ngoài phạm vi triển lãm được giao hoặc thiếu quyền trong cùng phạm vi',
        'Trả 404 cho feedback ngoài phạm vi (out-of-scope / chống dò anti-enumeration), trả 403 khi cùng phạm vi nhưng vai trò thiếu quyền, kèm ghi nhận audit; không xuất raw chat hàng loạt',
    )
    if t[0] == 'T99'
    else t
    for t in TESTS
]

# C14 & C01: Option A 16-week Company Team Model (1,040 person-hours across 14 WBS packages)
NEW_HOURS = [40, 52, 40, 72, 160, 96, 52, 72, 104, 60, 56, 40, 116, 80]

ALLOC = [
    {'W01': 28, 'W02': 12, 'W14': 10},                         # Tuần 1 (50h)
    {'W01': 12, 'W02': 24, 'W05': 18},                         # Tuần 2 (54h)
    {'W02': 16, 'W03': 20, 'W05': 20, 'W13': 8},               # Tuần 3 (64h)
    {'W03': 20, 'W04': 20, 'W05': 22, 'W14': 6},               # Tuần 4 (68h) - G2 spike + staging prep
    {'W04': 28, 'W05': 36, 'W13': 10},                         # Tuần 5 (74h)
    {'W04': 24, 'W05': 40, 'W06': 12},                         # Tuần 6 (76h)
    {'W05': 24, 'W06': 32, 'W13': 12},                         # Tuần 7 (68h)
    {'W06': 32, 'W08': 24, 'W14': 8},                          # Tuần 8 (64h) - staging infra prep
    {'W06': 20, 'W07': 24, 'W08': 24, 'W13': 10},              # Tuần 9 (78h)
    {'W07': 28, 'W08': 24, 'W09': 24},                         # Tuần 10 (76h) - G3a
    {'W09': 36, 'W10': 20, 'W12': 12},                         # Tuần 11 (68h)
    {'W09': 44, 'W10': 20, 'W13': 10, 'W14': 10},              # Tuần 12 (84h) - G3b + staging wave 1
    {'W10': 20, 'W11': 28, 'W12': 20},                         # Tuần 13 (68h)
    {'W11': 28, 'W12': 8, 'W13': 18, 'W14': 16},               # Tuần 14 (70h) - staging Docker/VPS hoàn tất trước đợt W13 cuối
    {'W13': 48},                                               # Tuần 15 (48h) - W13 final staging E2E, security, load, UAT
    {'W14': 30},                                               # Tuần 16 (30h) - G4 restore drill + prod Docker/VPS deploy + G5 handover
]

assert all(sum(w.values()) > 0 for w in ALLOC)
assert [sum(w.get('W' + str(i + 1).zfill(2), 0) for w in ALLOC) for i in range(14)] == NEW_HOURS
assert sum(NEW_HOURS) == 1040

_wbs_updates = {
    'W05': ('Pipeline, bộ 6 asset 3D và 12 hồ sơ', 'Một model spike G2 tại tuần 4; bộ 6 GLB (Meshopt/WebP/KTX2/poster) và 12 hồ sơ qua duyệt', 'W01; kết nối W04'),
    'W10': ('Hạn mức, giám sát, báo sai và xóa phiên P0', 'Budget ledger, retry, trạng thái lỗi, báo sai F30 và xóa phiên F32', 'W09'),
    'W11': ('Thuyết minh và học tập P1', 'Audio, transcript, quiz, lưu và so sánh (thuần P1 F25–F28)', 'W07, W09'),
    'W12': ('Mở rộng tiếng Anh và báo cáo trải nghiệm P1', 'Tiếng Anh đã duyệt F29, thống kê allowlist F31 và chính sách retention', 'W04, W10'),
    'W13': ('Kiểm thử và nghiệm thu', 'Kiểm thử tăng dần 100 ca, bảo mật OWASP LLM, tải staging, UAT 5–8 người và AI 80 câu', 'Từng gói; kiểm thử tải và bảo mật trên staging sau khi W14 dựng xong staging'),
    'W14': ('Triển khai, staging trước W13 và bàn giao', 'CI, môi trường staging hoàn tất trước đợt kiểm thử W13, backup cron, DeletionJournal 28 ngày, restore drill và bàn giao production Docker/VPS', 'Từng gói; staging hoàn tất trước đợt kiểm thử W13 (trước G4), chốt bàn giao tại G5'),
}

WBS = [
    (
        x[0],
        _wbs_updates[x[0]][0] if x[0] in _wbs_updates else x[1],
        NEW_HOURS[i],
        ', '.join(str(j + 1) for j, w in enumerate(ALLOC) if x[0] in w),
        _wbs_updates[x[0]][1] if x[0] in _wbs_updates else x[4],
        _wbs_updates[x[0]][2] if x[0] in _wbs_updates else x[5],
    )
    for i, x in enumerate(WBS)
]
assert sum(x[2] for x in WBS) == 1040

WEEK_OUT = [
    'G0: chốt phạm vi, từ điển, RACI, wireframe và repo policy; chưa xây toàn viewer',
    'G1: khóa nguồn và quyền bộ tối thiểu; auth spike và asset mẫu',
    'Login/MFA/invite và scope được kiểm; fixture không lộ nháp',
    'G2: spike cục bộ (local CLI/schema/R3F spike) chạy trọn 1 GLB, poster, hotspot và 1 hồ sơ DB',
    'Catalog/profile/tìm tiếng Việt và nguồn chạy theo release fixture; CMS batch 1',
    'Workflow draft/review, rowVersion và audit; lô asset 3D chính',
    'Hoàn thành 6 model GLB và 12 hồ sơ qua duyệt kỹ thuật/nguồn; bắt đầu scene thật',
    'Viewer room, waypoint, orbit/hotspot, URL gate và dựng hạ tầng staging',
    'Hoàn tất 3 khu, tour 6 điểm, DOM 2D, touch và reduced motion; release outbox',
    'G3a: viewer/tour/2D đạt benchmark trên thiết bị chuẩn; publish/withdraw nguyên tử; AI corpus',
    'RAG hybrid, answerBlocks, citations, từ chối và mở đầu P0 F30/F32 + P1 F29/F31',
    'G3b: AI 80 câu dev/holdout và khóa config; staging đợt 1 (Web + Worker Docker)',
    'Hoàn tất quota/budget, báo sai F30, xóa phiên F32, audio/quiz/so sánh P1',
    'Hoàn tất staging Docker/VPS (Web + Worker), backup cron, DeletionJournal 28 ngày trước đợt kiểm thử W13 cuối',
    'Đợt kiểm thử W13 cuối trên staging: 100 ca T01–T100, bảo mật OWASP LLM [S18], tải đồng thời, UAT 5–8 người',
    'G4: diễn tập restore drill + áp DeletionJournal 28 ngày; deploy production Docker/VPS và nghiệm thu G5',
]

# C15: 100% explicit T01..T100 tokens across TASKS (zero en-dash hiding!)
TASKS = {
    'W01': [
        ('Phạm vi và từ điển', 'Chốt P0/P1/P2, 36 F, 36 BR, RACI và thuật ngữ không mâu thuẫn'),
        ('Tuyển chọn nội dung', '12 slot và danh sách thay thế có nguồn ứng viên'),
        ('Bảng quyền', 'Tách display/embed/provider và chứng cứ cần thu'),
        ('Wireframe', '24 màn có route, loading/empty/error và mobile'),
        ('Quyết định kiến trúc', 'ADR, kế hoạch spike G2 và các giả định có owner'),
        ('Gate G0 và G1', 'Biên bản scope, TCO ngân sách và khả năng lấy bộ tài nguyên'),
    ],
    'W02': [
        ('Workspace và DB', 'Web/worker/domain/db, lockfile và DB trống chạy migration'),
        ('Auth spike', 'Better Auth hoạt động với Next/Prisma/Postgres đã pin'),
        ('Login và session', 'Cookie, logout, expiry, CSRF/Origin và generic errors'),
        ('Invite và MFA', 'Invite một lần, TOTP, recovery và bootstrap'),
        ('Scope và revoke', 'RoleAssignment service check, disable và admin cuối'),
        ('Kiểm identity', 'T14, T53, T68, T69, T70, T71, T78 có bằng chứng'),
    ],
    'W03': [
        ('Catalog query', 'Public chỉ active release, cursor và scope'),
        ('Profile và claims', 'Field/nguồn/credit/uncertainty hiển thị rõ'),
        ('Search tiếng Việt', 'Alias/unaccent/filter và niên đại chưa biết'),
        ('Nguồn drawer', 'Excerpt/locator có quyền, URL do server dựng'),
        ('SEO public', 'Title/description/OG/sitemap đúng release'),
        ('Kiểm catalog', 'T01, T02, T03, T83, T84, T98'),
    ],
    'W04': [
        ('CMS form', 'Validation và draft save có trạng thái'),
        ('Source editor', 'Revision/locator/OCR đã rà trước index'),
        ('Rights editor', 'Grant từng mục đích và evidence private'),
        ('Review workflow', 'Hash/dependency, tách reviewer độc lập và ghi cờ boolean selfReview trong audit schema khi dự phòng'),
        ('Concurrency audit', 'rowVersion, diff và audit redaction (ẩn dữ liệu nhạy cảm)'),
        ('Kiểm CMS', 'T15, T17, T18, T21, T54, T55, T76, T89, T90'),
    ],
    'W05': [
        ('Asset spike G2', 'Spike cục bộ (local CLI/schema/R3F spike) tại tuần 4 cho 1 GLB, poster và 1 hồ sơ DB'),
        ('Upload quarantine', 'Ticket/finalize/hash/object version/size'),
        ('Optimizer', 'Low/high/poster, bounded decode và báo metrics'),
        ('Bộ sáu model', 'Chuẩn hóa scale/pivot/texture (Meshopt/WebP/KTX2) và nhãn độ trung thực'),
        ('Hotspot mapping', '2–4 điểm/model, source và LOD mapping'),
        ('Kiểm asset', 'T16, T45, T46, T74, T75, T91'),
    ],
    'W06': [
        ('Viewer shell', 'Client Canvas, poster, loading và SSR boundary'),
        ('Room placement', '3 khu, transforms, manifest và URL gate'),
        ('Navigation', 'Waypoints, camera limits, exit và reset'),
        ('Object viewer', 'Orbit/pinch/zoom và lựa chọn hiện vật'),
        ('Tối ưu resource', 'Lazy load/refcount/dispose/context loss'),
        ('Kiểm 3D', 'T04, T05, T06, T07, T33, T34, T59, T61, T62'),
    ],
    'W07': [
        ('Tour engine', '6 step snapshot, next/back/pause/resume'),
        ('2D parity', 'Nội dung/hotspot/nguồn/tour bằng DOM'),
        ('Keyboard focus', 'Modal, drawer, Escape và return focus'),
        ('Mobile touch', 'Sheet không che context, gesture/scroll đúng'),
        ('Accessibility', 'Contrast/reflow/screen reader/reduced motion'),
        ('Gate viewer G3a', 'T08, T09, T36, T37, T73, T97; G3a'),
    ],
    'W08': [
        ('Release schema', 'Typed snapshot joins và manifest hash'),
        ('Generation jobs', 'Draft trước index, readiness sau valid source set'),
        ('Outbox và lease', 'Business key, retry, fencing và DEAD'),
        ('Publish atomic', 'expectedActiveVersion và lock exhibition'),
        ('Withdraw và cache', 'DB gate, epoch, URL window và release 24h'),
        ('Kiểm release', 'T19, T20, T22, T47, T48, T49, T72, T77, T92, T93'),
    ],
    'W09': [
        ('Corpus chuẩn', 'Approved text/locator/claim và quyền AI'),
        ('Retrieval', 'Exact/lexical/vector, scope filter và coverage'),
        ('Prompt output', 'answerBlocks/source binding, context và caps'),
        ('Request lifecycle', 'SSE status, reconnect, cancel và timeout'),
        ('Bộ đánh giá', '80 câu có nhãn, dev/holdout, 2 runs/câu'),
        ('Gate AI G3b', 'T10, T11, T12, T38, T39, T40, T41, T42, T58, T63, T64, T65, T79, T80; G3b'),
    ],
    'W10': [
        ('Quota và budget schema', 'Session/IP/global concurrency, queue cap, BudgetPeriod, reservation, ledger và price version'),
        ('Provider attempt và dashboard', 'Embedding/generation/repair/UNKNOWN, latency split, errors, jobs và đối soát chi phí'),
        ('Alert ngân sách và fallback', 'Cảnh báo ngân sách 70%, 90% và 100% cap, circuit pause và thuyết minh tĩnh'),
        ('Báo sai nội dung P0 (F30)', 'Submit, consent, receiptToken, triage ≤ 24 giờ, S0 ≤ 4 giờ và gắn fixRevisionId'),
        ('Xóa phiên riêng tư P0 (F32)', 'Hủy token, cancel pending, xóa raw/kết quả, tombstone và DeletionJournal 28 ngày'),
        ('Kiểm chi phí, báo sai và xóa phiên', 'T13, T23, T30, T32, T43, T44, T50, T52, T57, T66, T67, T81, T82, T96, T99'),
    ],
    'W11': [
        ('Audio script', 'Script/transcript/voice rights đã duyệt'),
        ('Audio player', 'Play/pause/speed và không autoplay'),
        ('Quiz authoring', '6–12 câu, source/answer key server'),
        ('Quiz attempt', 'Ghim revision và idempotent submit'),
        ('Favorites compare', 'Local save và so hai hồ sơ với unknown'),
        ('Kiểm học tập P1', 'T25, T26, T27, T28, T86, T87'),
    ],
    'W12': [
        ('Bản dịch tiếng Anh P1 (F29)', 'TranslationRevision với baseRevisionId, baseContentHash và quy trình duyệt EN'),
        ('Fallback ngôn ngữ và AI EN (F29)', 'Chuyển locale không lộ bản nháp và fallback tiếng Việt có nhãn'),
        ('Thống kê allowlist P1 (F31)', 'Allowlisted events, dedupe eventId, mẫu số/tử số tổng hợp không định danh'),
        ('Báo cáo tổng hợp P1 (F31)', 'Dashboard theo ngày/khu, loại bỏ test sessions và bot'),
        ('Retention dữ liệu vận hành', 'Raw analytics 24 giờ, log 30 ngày, feedback evidence 90 ngày theo chính sách'),
        ('Kiểm mở rộng P1 và retention', 'T29, T31, T56, T85, T88'),
    ],
    'W13': [
        ('Test nền', 'Unit/DB integration theo invariant và fixture có quyền'),
        ('E2E trên staging', 'Khách/staff từng lát cắt, API auth trực tiếp; T60'),
        ('Security và OWASP LLM', 'IDOR/XSS/CSRF/SSRF/upload/injection [S18] và revoke; T54, T55'),
        ('Performance trên staging', '5 cold runs, 20 room changes, load mock và provider thật riêng; T35'),
        ('UAT 5–8 người', '5 tác vụ, consent, biên bản quan sát; T100'),
        ('Regression tổng hợp', 'Đủ 100 ca T01–T100 (T35, T60, T95, T100) và 80 câu AI; sửa S0/S1, ghi mục hoãn'),
    ],
    'W14': [
        ('CI và repo policy', 'Lint/type/unit/integration/build và secret checks'),
        ('Môi trường staging trước W13', 'Local/staging/production Docker container (Web + Worker) tách DB/bucket/key trước đợt W13'),
        ('Backup cron và DeletionJournal', 'Tác vụ cron sao lưu hằng ngày, object manifest, redact log và DeletionJournal 28 ngày'),
        ('Restore drill (G4)', 'Môi trường trống, áp DeletionJournal 28 ngày, đo RPO/RTO, smoke và hash; T24, T51'),
        ('Deploy production và rollback', 'Expand migrate, image tag Docker/VPS, readiness, health check và runbook; T94, T95'),
        ('Bàn giao G5', 'Hồ sơ khớp build, demo, license inventory, UAT và owner vận hành'),
    ],
}

# C14: Non-uniform card hours for all 14 packages (0/14 uniform packages; W06 & W09 strictly non-uniform)
CARD_HOURS = {
    'W01': [5, 8, 8, 10, 6, 3],       # sum = 40, max-min = 7
    'W02': [10, 10, 10, 10, 7, 5],    # sum = 52, max-min = 5
    'W03': [8, 8, 10, 5, 5, 4],       # sum = 40, max-min = 6
    'W04': [14, 14, 12, 14, 10, 8],   # sum = 72, max-min = 6
    'W05': [16, 22, 28, 56, 22, 16],  # sum = 160, max-min = 40
    'W06': [14, 22, 18, 16, 16, 10],  # sum = 96, max-min = 12
    'W07': [12, 12, 8, 8, 7, 5],      # sum = 52, max-min = 7
    'W08': [12, 14, 14, 12, 12, 8],   # sum = 72, max-min = 6
    'W09': [16, 20, 18, 16, 22, 12],  # sum = 104, max-min = 10
    'W10': [12, 10, 10, 12, 10, 6],   # sum = 60, max-min = 6
    'W11': [10, 8, 12, 10, 10, 6],    # sum = 56, max-min = 6
    'W12': [10, 8, 8, 6, 4, 4],       # sum = 40, max-min = 6
    'W13': [20, 22, 22, 18, 16, 18],  # sum = 116, max-min = 6
    'W14': [10, 16, 14, 16, 14, 10],  # sum = 80, max-min = 6
}

BACKLOG = []
for w in WBS:
    hrs_list = CARD_HOURS[w[0]]
    assert len(TASKS[w[0]]) == 6 and len(hrs_list) == 6 and sum(hrs_list) == w[2]
    for i, (name, out) in enumerate(TASKS[w[0]]):
        BACKLOG.append((f'{w[0]}.{i + 1:02d}', name, out, hrs_list[i]))
assert len(BACKLOG) == 84 and sum(x[3] for x in BACKLOG) == 1040

# Update RV11 & RV13 in FINDINGS (preserving exact 16 RV01-RV16 IDs)
FINDINGS = [
    (
        'RV11',
        'Lịch làm',
        '600 giờ và định hướng làm đơn lẻ chưa đủ cho dữ liệu, asset 3D, nội dung, thẩm định độc lập và diễn tập staging',
        'Quy hoạch Phương án A (đội công ty 3 người, 1.040 giờ trong 16 tuần + 3 tuần dự phòng) và Phương án B dự phòng (1 nhân sự + thẩm định độc lập ở mức 30 giờ/tuần, 36 tuần + 4–6 tuần dự phòng); chia 84 thẻ phi đồng đều và dựng staging trước W13',
        'BT00-PD, BT06, BT10',
    )
    if x[0] == 'RV11'
    else (
        'RV13',
        x[1],
        x[2],
        'Chọn Better Auth sau spike, email staff hạn quyền, invite, MFA, revoke và recovery',
        'BT04, BT09; T68, T69, T70, T71',
    )
    if x[0] == 'RV13'
    else x
    for x in FINDINGS
]

# ---------------------------------------------------------------------------
# 3. Create BT00-PD (00_To_trinh_phe_duyet_du_an.docx) and Insert at DOCS[0]
# ---------------------------------------------------------------------------
bt00_pd = {
    'id': 'BT00-PD',
    'path': '00_To_trinh_phe_duyet_du_an.docx',
    'title': 'Tờ trình phê duyệt dự án và phương án triển khai',
    'intro': (
        'Tờ trình tổng hợp trình Ban Giám đốc và cấp phê duyệt của công ty đối với dự án web Bảo tàng Ảo 3D Lịch sử và Văn hóa Việt Nam '
        '(phiên bản hồ sơ 3.0). Tài liệu trình bày bài toán kinh doanh, chỉ số KPI/ROI tiền triển khai, hai phương án nhân sự và lộ trình '
        '(Phương án A đội ngũ 3 người làm chuẩn chính và Phương án B dự phòng đơn nhân sự), dự toán TCO bằng VND và USD kèm tối thiểu 20% dự phòng, '
        'ma trận quản trị RACI tách biệt maker-checker, rủi ro trọng yếu và các cổng Go/No-Go từ G0 đến G5.'
    ),
    'version': '3.0',
    'date': '30 tháng 11 năm 2026',
    'sections': [
        s(
            'Tóm tắt điều hành và bài toán kinh doanh',
            p(
                'Dự án xây dựng nền tảng Bảo tàng Ảo 3D trên trình duyệt kết hợp trải nghiệm 2D tương đương và trợ lý AI giải đáp có dẫn nguồn (Hybrid RAG). '
                'Phạm vi phát hành đầu tiên gồm 1 triển lãm, 3 khu chuyên đề, 12 hồ sơ hiện vật tiếng Việt, tối thiểu 6 mô hình 3D GLB tối ưu (mỗi mô hình 2–4 hotspot), '
                '1 tour 6 điểm dừng và CMS có quy trình duyệt tách biệt. Tổng khối lượng phân tích gồm 36 chức năng (26 P0, 6 P1, 4 P2 ngoài phạm vi đầu), '
                '36 quy tắc nghiệp vụ, 20 luồng sử dụng, 24 màn hình, 14 gói WBS (1.040 giờ công) và 100 ca kiểm thử dự kiến.'
            ),
            p(
                'Trạng thái hiện tại: hoàn tất 100% hồ sơ phân tích, thiết kế, lộ trình và kế hoạch nghiệm thu tiền triển khai (CHƯA TRIỂN KHAI MÃ NGUỒN, '
                'chưa khởi tạo tệp cấu hình kỹ thuật và chưa chạy benchmark thực tế). Mọi chỉ số KPI và ước lượng ROI dưới đây là mục tiêu phê duyệt trước khi khởi công; '
                'chỉ được xác nhận hoàn thành sau khi đo kiểm thực tế ở các cổng G2, G3a, G3b, G4 và G5.'
            ),
            tb(
                ['Nhóm KPI', 'Chỉ số mục tiêu tiền triển khai', 'Ngưỡng phê duyệt (Gate)', 'Nguồn đo và điều kiện kiểm chứng'],
                [
                    ['Hiệu năng Web và 3D', 'LCP ≤ 2,5 giây; tương tác 3D đầu ≤ 8 giây trên mạng 10 Mbps; ≥ 30 FPS trung vị', 'G3a, G4 (T33, T34)', 'Đo 5 lần tải lạnh, payload đầu ≤ 5 MB, tổng phòng ≤ 12 MB'],
                    ['Tiếp cận và 2D parity', '100% hành trình cốt lõi dùng được bằng DOM 2D và bàn phím; ≥ 80% hoàn thành UAT không cần trợ giúp', 'G3a, G4 (T08, T36, T100)', 'WCAG 2.2 AA [S19] và biên bản UAT 5–8 người dùng thực tế'],
                    ['Chất lượng AI có nguồn', 'Evidence coverage@6 ≥ 90%; Citation precision ≥ 95%; Từ chối đúng ≥ 90%; 0 lỗi S0 bảo mật', 'G3b, G4 (T10–T13, T40–T42)', 'Bộ 80 câu (40 dev / 40 holdout) × 2 lượt + kiểm OWASP LLM [S18]'],
                    ['Vận hành và phục hồi', 'RPO ≤ 24 giờ; RTO ≤ 4 giờ; xóa dữ liệu phiên khớp DeletionJournal 28 ngày', 'G4 (T24, T51, T82)', 'Diễn tập restore trên môi trường trống, cron backup 02:00 UTC'],
                    ['SLA xử lý báo sai (F30)', 'Triage ≤ 24 giờ; cô lập/gỡ S0 ≤ 4 giờ; sửa lỗi nội dung S1/S2 ≤ 5 ngày (AI ≤ 72 giờ)', 'G4, G5 (BR23, T30)', 'Theo dõi ticket tại UI22 gắn fixRevisionId và audit log'],
                    ['Giá trị đầu tư (ROI dự kiến)', 'Chuẩn hóa quy trình số hóa trưng bày tái sử dụng cho các triển lãm tiếp theo, kiểm soát chi phí AI bằng trần cứng', 'G1, G5 (sau thí điểm)', 'Đánh giá số lượt hoàn thành tour/hồ sơ và chi phí thực trên mỗi lượt hỏi AI'],
                ],
                [3.2, 4.8, 3.3, 5.2],
            ),
        ),
        s(
            'So sánh hai phương án nhân sự và lộ trình triển khai',
            p(
                'Để bảo đảm tính khả thi và kiểm soát rủi ro tiến độ cho công ty, hồ sơ trình Ban Giám đốc hai phương án triển khai cho cùng khối lượng chuẩn 1.040 giờ công (14 gói WBS, 84 thẻ backlog). '
                'Phương án A (Option A — Khuyến nghị chính thức) sử dụng đội ngũ 3 nhân sự công ty thực hiện song song theo các luồng Web/BE/AI, 3D/FE và Nội dung/QA trong 16 tuần triển khai chính cộng 3 tuần dự phòng (tổng 19 tuần). '
                'Phương án B (Option B — Dự phòng đơn nhân sự) chỉ dùng trong kịch bản công ty chưa bố trí đủ 3 nhân sự: 1 kỹ sư chủ lực kiêm nhiệm ở mức 30 giờ/tuần kết hợp chuyên viên thẩm định lịch sử độc lập bên ngoài, kéo dài 36 tuần chính cộng 4–6 tuần dự phòng (tổng 40–42 tuần) và vẫn bị cấm phát hành công khai nếu thiếu thẩm định độc lập.'
            ),
            tb(
                ['Tiêu chí so sánh', 'Phương án A (Option A — Đội 3 người)', 'Phương án B (Option B — Dự phòng 1 người)', 'Khuyến nghị quản trị'],
                [
                    ['Cấu trúc nhân sự', '1 BE/AI Lead, 1 FE/3D Eng, 1 Curator/QA + Reviewer lịch sử độc lập (part-time)', '1 Lead Dev toàn phần + cộng tác viên thẩm định lịch sử độc lập bên ngoài', 'Chọn Phương án A làm phương án chuẩn'],
                    ['Tổng công và nhịp tuần', '1.040 giờ công; trung bình 65 giờ/tuần (từ 30 đến 84 giờ/tuần theo giai đoạn)', 'Phương án B: 1.040 giờ công; cố định 30 giờ/tuần nối tiếp (cộng giờ reviewer độc lập)', 'Phương án A tối ưu time-to-market'],
                    ['Thời gian thực hiện', '16 tuần chính + 3 tuần dự phòng = 19 tuần (~4,5 tháng)', '36 tuần chính + 4–6 tuần dự phòng = 40–42 tuần (~9,5–10 tháng)', 'Phương án A rút ngắn hơn 50% lịch'],
                    ['Tách biệt maker-checker', 'Tách cứng EDITOR, REVIEWER, PUBLISHER, OPERATOR; nghiêm cấm selfReview', 'Phải tách tài khoản theo vai trò; nghiêm cấm dùng selfReview cho bản công khai', 'Phương án A giảm rủi ro sai lệch học thuật'],
                    ['Môi trường staging và W13', 'Staging Docker/VPS hoàn tất tại Tuần 14 trước đợt kiểm thử W13 Tuần 15', 'Staging hoàn tất trước đợt W13 cuối ở Tuần 33–34', 'Cả hai phương án đều giữ nguyên cổng G4'],
                ],
                [3.2, 4.8, 4.7, 3.8],
            ),
        ),
        s(
            'Dự toán ngân sách TCO bằng VND và USD',
            p(
                'Dự toán Tổng chi phí sở hữu (TCO) dưới đây được lập cho mục đích thẩm định tài chính tiền triển khai với tỷ giá tham chiếu 1 USD = 25.400 VND, '
                'bao gồm CapEx giai đoạn xây dựng (nhân sự, bản quyền/tư liệu, dựng/chuẩn hóa 3D, thẩm định độc lập), OpEx vận hành 12 tháng đầu '
                '(VPS chạy Docker container Web + Worker, PostgreSQL + pgvector, object storage S3 private + CDN egress, API AI + embedding + audio TTS, domain/monitoring/backup) '
                'và khoản dự phòng rủi ro tối thiểu 20% trên tổng dự toán. Mọi chi phí nhà cung cấp sẽ được chốt lại bằng báo giá thực tế tại gate G1 và G3b.'
            ),
            p(
                'Cơ chế kiểm soát ngân sách tự động: hệ thống áp dụng ngưỡng cảnh báo ngân sách (budget alert) ở các mức 70% (cảnh báo sớm cho Operator và PM), '
                '90% (siết hạn mức gọi AI và kích hoạt rà soát chi phí) và 100% (tự động ngắt admission AI mới, chuyển sang thuyết minh tĩnh, vẫn giữ nguyên 2D/3D/tour).'
            ),
            tb(
                ['Hạng mục chi phí (tạm tính)', 'Phương án A (VND)', 'Phương án A (USD)', 'Phương án B (VND)', 'Phương án B (USD)'],
                [
                    ['CapEx nhân sự triển khai (1.040 giờ công)', '416.000.000 VND', '16.378 USD', '364.000.000 VND', '14.331 USD'],
                    ['CapEx bản quyền tư liệu, dựng 3D và thẩm định độc lập', '95.000.000 VND', '3.740 USD', '110.000.000 VND', '4.331 USD'],
                    ['OpEx hạ tầng Docker/VPS, DB, Storage và giám sát (12 tháng)', '48.000.000 VND', '1.890 USD', '48.000.000 VND', '1.890 USD'],
                    ['OpEx API AI, embedding, đánh giá 80 câu và TTS (12 tháng)', '24.000.000 VND', '945 USD', '24.000.000 VND', '945 USD'],
                    ['Dự phòng rủi ro và trượt giá (20% tổng dự toán)', '116.600.000 VND', '4.591 USD', '109.200.000 VND', '4.299 USD'],
                    ['Tổng TCO 12 tháng (đã gồm 20% dự phòng)', '699.600.000 VND', '27.544 USD', '655.200.000 VND', '25.796 USD'],
                ],
                [4.5, 3.0, 3.0, 3.0, 3.0],
            ),
        ),
        s(
            'Quản trị dự án và ma trận RACI',
            p(
                'Dự án áp dụng mô hình kiểm soát hai lớp (maker-checker) trong suốt vòng đời xây dựng và vận hành công khai theo BR05 và BR29. '
                'Cờ kỹ thuật selfReview (boolean) trong bảng ReviewDecision chỉ phục vụ ghi nhận audit khi vận hành kịch bản dự phòng Phương án B nội bộ; '
                'nghiêm cấm dùng selfReview để phê duyệt hoặc thay thế thẩm định độc lập cho bất kỳ bản phát hành công khai nào. '
                'Ký hiệu RACI: R (Thực hiện), A (Phê duyệt cuối), C (Tham vấn), I (Nhận thông báo).'
            ),
            tb(
                ['Hoạt động trọng yếu', 'Sponsor / BGĐ', 'PM / Tech Lead', 'FE / 3D Eng', 'BE / AI Eng', 'Reviewer Lịch sử', 'QA / Operator'],
                [
                    ['Duyệt phạm vi, TCO, Go/No-Go (G0, G1, G5)', 'A', 'R', 'C', 'C', 'C', 'I'],
                    ['Thẩm định nguồn, bản quyền và hồ sơ BM01/BM02', 'I', 'A', 'I', 'I', 'R', 'C'],
                    ['Phát triển hạ tầng, DB, Auth, API và AI RAG', 'I', 'A', 'C', 'R', 'I', 'C'],
                    ['Chuẩn hóa GLB, poster, scene 3D và DOM 2D (G2, G3a)', 'I', 'A', 'R', 'C', 'C', 'C'],
                    ['Đánh giá 80 câu AI và kiểm OWASP LLM (G3b)', 'I', 'A', 'I', 'R', 'R', 'R'],
                    ['Dựng staging, diễn tập restore drill và UAT (G4)', 'I', 'A', 'C', 'R', 'C', 'R'],
                    ['Xuất bản release, thu hồi và xử lý báo sai F30', 'I', 'A', 'I', 'C', 'R', 'R'],
                ],
                [4.2, 2.0, 2.1, 2.0, 2.0, 2.2, 2.0],
            ),
        ),
        s(
            'Rủi ro trọng yếu và phương án kiểm soát',
            tb(
                ['Rủi ro trọng yếu', 'Mức độ', 'Dấu hiệu kích hoạt sớm', 'Biện pháp kiểm soát và chủ sở hữu'],
                [
                    ['Thiếu giấy phép hiện vật/nguồn tại G1', 'Cao', 'Đến Tuần 2 chưa đủ văn bản cấp phép cho tối thiểu 6 model và 12 hồ sơ', 'Đổi sang ứng viên dự phòng hoặc mô hình minh họa gắn nhãn; không xuất bản tài sản thiếu quyền (PM & Reviewer)'],
                    ['GLB vượt ngân sách hiệu năng trên di động', 'Cao', 'Spike G2 tại Tuần 4 vượt > 5 MB tải đầu hoặc < 30 FPS', 'Áp dụng nén Meshopt/WebP/KTX2, giảm đa giác/draw call < 120, giữ fallback 2D bắt buộc (FE/3D Eng)'],
                    ['AI bịa chi tiết hoặc bị prompt injection', 'Nghiêm trọng', 'Evidence coverage@6 < 90% hoặc rò rỉ dữ liệu trong test T41', 'Khóa answerBlocks bắt buộc gắn chunk ID từ release active; nếu chưa đạt G3b thì tắt AI, giữ thuyết minh tĩnh (BE/AI Eng)'],
                    ['Vượt ngân sách API AI hoặc băng thông egress', 'Trung bình', 'Đạt ngưỡng 70% hoặc 90% dự toán tháng bất thường', 'Cảnh báo tự động 70%/90%/100%, hard cap admission theo DB, rate limit 10/10p và 40/ngày (Operator)'],
                    ['Phát hành nhầm nội dung chưa được thẩm định độc lập', 'Nghiêm trọng', 'Cố gắng publish bản ghi có cờ boolean selfReview = true ra công khai', 'Chặn ở logic service publish (BR05); bắt buộc chữ ký duyệt độc lập của Reviewer (PM & Reviewer)'],
                    ['Hồi sinh dữ liệu đã xóa sau khi khôi phục sao lưu', 'Cao', 'Restore DB không đối chiếu sổ xóa ngoài DB', 'Lưu DeletionJournal ngoài DB tối thiểu 28 ngày và bắt buộc áp lại trước khi mở traffic tại G4 (Operator)'],
                ],
                [3.4, 2.1, 4.5, 6.5],
            ),
        ),
        s(
            'Các cổng quyết định Go No Go và đề xuất ký duyệt',
            p(
                'Dự án được kiểm soát qua 6 cổng quyết định bắt đầu từ G0 đến G5. Trong đó, cổng G2 tại Tuần 4 được định nghĩa là một spike cục bộ '
                '(local CLI/schema/R3F spike) kiểm chứng một GLB, poster, hotspot và một hồ sơ DB chạy thông suốt trước khi nhân bản hàng loạt; '
                'cổng G4 yêu cầu hoàn tất môi trường staging và diễn tập khôi phục (restore drill) trước khi phát hành chính thức. '
                'Các ô ký duyệt dưới đây để trống theo nguyên tắc tiền triển khai cho đến khi Ban Giám đốc họp xét duyệt chính thức.'
            ),
            tb(
                ['Cổng Gate', 'Thời điểm mục tiêu (PA A / PA B)', 'Điều kiện bắt buộc để đi tiếp (Go)', 'Quyết định nếu chưa đạt (No-Go)'],
                [
                    ['G0', 'Tuần 1 / Tuần 1–2', 'Chốt phạm vi P0/P1/P2, TCO ngân sách, RACI và 24 wireframe màn hình', 'Điều chỉnh phạm vi và không mở phát triển code'],
                    ['G1', 'Tuần 2 / Tuần 3–4', 'Khóa nguồn tư liệu và chứng cứ bản quyền cho tối thiểu 6 model và 12 hồ sơ', 'Thay ứng viên nội dung hoặc chuyển mô hình minh họa có nhãn'],
                    ['G2', 'Tuần 4 / Tuần 6–8', 'Hoàn thành local CLI/schema/R3F spike: 1 GLB, 1 poster, hotspot và 1 hồ sơ DB', 'Sửa pipeline asset và schema trước khi sản xuất 6 model'],
                    ['G3a', 'Tuần 10 / Tuần 20', 'Viewer 3D, DOM 2D parity, tour 6 điểm và chỉ số tải đầu ≤ 5 MB đạt ngưỡng', 'Tối ưu mesh/texture, không cắt bỏ luồng 2D'],
                    ['G3b', 'Tuần 12 / Tuần 26', 'Khóa model/prompt, bộ 80 câu AI đạt ngưỡng và kiểm OWASP LLM [S18]', 'Tắt tính năng AI công khai, chỉ mở thuyết minh tĩnh đã duyệt'],
                    ['G4', 'Tuần 15–16 / Tuần 34–35', 'Staging hoàn tất trước W13, 100 ca test, bảo mật, restore drill + DeletionJournal 28 ngày đạt', 'Không mở truy cập công khai; xử lý hết lỗi S0/S1'],
                    ['G5', 'Tuần 16 / Tuần 36', 'Nghiệm thu UAT, bàn giao runbook Docker/VPS, license inventory và lịch trực F30', 'Giữ nội bộ hoặc dùng quỹ tuần dự phòng để hoàn tất'],
                ],
                [1.8, 3.0, 6.5, 5.2],
            ),
            tb(
                ['Vai trò phê duyệt', 'Đơn vị / Chức danh dự kiến', 'Nội dung quyết nghị (Chọn PA A hoặc PA B)', 'Chữ ký và ngày phê duyệt'],
                [
                    ['Chủ đầu tư / Sponsor', 'Ban Giám đốc Công ty', '[  ] Phê duyệt PA A (19 tuần)   [  ] Dự phòng PA B   [  ] Yêu cầu chỉnh sửa', '________________________'],
                    ['Thẩm định Tài chính', 'Phòng Tài chính Kế toán', 'Xác nhận hạn mức TCO VND/USD và quỹ dự phòng 20%', '________________________'],
                    ['Thẩm định Pháp chế và Bản quyền', 'Phụ trách Pháp chế / Nội dung', 'Xác nhận quy trình kiểm tra quyền sở hữu trí tuệ BM02', '________________________'],
                    ['Phụ trách Kỹ thuật và Nghiệm thu', 'PM / Technical Lead', 'Cam kết tuân thủ cổng G0–G5 và quy trình tách maker-checker', '________________________'],
                ],
                [3.5, 4.0, 5.2, 3.8],
            ),
        ),
    ],
}

DOCS.insert(0, bt00_pd)
BYID['BT00-PD'] = bt00_pd


# ---------------------------------------------------------------------------
# 4. Update M2-Owned Documents (BT00, BT01, BT02, BT06, BT07, BT08, BT10)
# ---------------------------------------------------------------------------

# --- 4.1 BT00 (01_Huong_dan_va_danh_muc_ho_so.docx) ---
bt00 = BYID['BT00']
bt00['intro'] = (
    'Bộ hồ sơ phiên bản 3.0 cho dự án công ty xây dựng Bảo tàng Ảo 3D về lịch sử và văn hóa Việt Nam. '
    'Sau rà soát hoàn thiện, bộ tài liệu gồm 12 báo cáo (tờ trình phê duyệt BT00-PD và BT00–BT10) làm rõ từng chức năng, '
    'màn hình, hợp đồng API/DB, quy trình 3D/AI và kế hoạch triển khai. Bản 3.0 thay thế các baseline v1.0 và v2.0 trước rà soát; '
    'phạm vi dừng ở tài liệu phân tích và kế hoạch tiền triển khai, chưa viết mã nguồn ứng dụng.'
)

replace_section(
    'BT00',
    'Quyết định chính và trạng thái bàn giao',
    p(
        'Định hướng công nghệ giữ Next.js, TypeScript, Three.js qua React Three Fiber, PostgreSQL + pgvector, Blender và trợ lý AI có dẫn nguồn. '
        'Baseline nội dung gồm 1 triển lãm, 3 khu, 12 hồ sơ, ít nhất 6 mô hình 3D GLB và tour 6 điểm. Phiên bản 3.0 chốt 36 chức năng '
        '(26 P0, 6 P1, 4 P2), 36 quy tắc nghiệp vụ, 20 luồng sử dụng, 24 màn hình, 14 gói WBS và danh mục API/DB chuẩn sẵn sàng cho đội lập trình.'
    ),
    p(
        'Lộ trình triển khai chuẩn theo Phương án A (đội ngũ công ty 3 người): 1.040 giờ công trong 16 tuần chính cộng 3 tuần dự phòng (tổng 19 tuần); '
        'đồng thời giữ Phương án B (dự phòng 1 nhân sự chủ lực + thẩm định độc lập ở mức 30 giờ/tuần, 36 tuần + 4–6 tuần dự phòng) trong BT00-PD và BT06. '
        'BT10 chia 84 thẻ công việc với phân bổ giờ phi đồng đều sát thực tế. Các ca kiểm thử và bộ 80 câu AI đều ở trạng thái CHƯA CHẠY.'
    ),
    p(
        'Bàn giao 12 báo cáo Word (BT00-PD và BT00–BT10) trong thư mục gốc hồ sơ dự án (phân lớp 01_Phan_tich đến 05_Phu_luc). '
        'Các bản lưu lịch sử v1.0 và v2.0 trước rà soát được bảo toàn nguyên vẹn tại 99_Ho_so_tao_tai_lieu/luu_tru. '
        'Tuân thủ giới hạn tiền triển khai: chưa tạo mã nguồn ứng dụng, chưa đăng ký dịch vụ trả phí và không sử dụng tài sản 3D/tư liệu chưa được cấp quyền.'
    ),
)

replace_section(
    'BT00',
    'Danh mục và thứ tự đọc',
    tb(
        ['Mã', 'Báo cáo và thư mục', 'Đọc để quyết định'],
        [
            ['BT00-PD', '00_To_trinh_phe_duyet_du_an.docx', 'Tờ trình phê duyệt, KPI, Phương án A/B, TCO VND/USD, RACI và cổng Go/No-Go'],
            ['BT00', '01_Huong_dan_va_danh_muc_ho_so.docx', 'Bắt đầu, danh mục 12 tài liệu và quy tắc lắp ghép hồ sơ công ty'],
            ['BT01', '01_Phan_tich/01_Dinh_huong_va_khao_sat.docx', 'Bài toán, phạm vi P0/P1/P2, khảo sát nguồn, gate G2 và giả định'],
            ['BT02', '01_Phan_tich/02_Nghiep_vu_va_luong_su_dung.docx', '36 chức năng, 36 quy tắc, 20 luồng sử dụng, SLA F30 và ánh xạ T01–T100'],
            ['BT03', '02_Thiet_ke/01_Trai_nghiem_va_quy_trinh_3D.docx', 'Màn hình, tương tác, quy trình asset 3D, allowlist và hiệu năng'],
            ['BT04', '02_Thiet_ke/02_Cong_nghe_kien_truc_du_lieu_API.docx', 'Công nghệ, kiến trúc, DDL, hợp đồng API/SSE, bảo mật và anti-enumeration'],
            ['BT05', '02_Thiet_ke/03_Tro_ly_AI_va_kho_tri_thuc.docx', 'Hybrid RAG, schema JSON, RRF, đánh giá 80 câu, ngân sách và OWASP LLM'],
            ['BT09', '02_Thiet_ke/04_Dac_ta_trien_khai_tung_chuc_nang.docx', 'Đặc tả triển khai 32 chức năng P0/P1 và 24 màn hình'],
            ['BT06', '03_Ke_hoach/01_Lo_trinh_cong_cu_va_trien_khai.docx', '14 gói, 1.040 giờ, Phương án A/B, RACI, TCO và Docker VPS'],
            ['BT10', '03_Ke_hoach/02_Backlog_noi_dung_va_ke_hoach_thuc_hien.docx', '84 thẻ backlog, 12 hồ sơ, tour 6 điểm và truy vết T01–T100'],
            ['BT07', '04_Nghiem_thu/01_Kiem_thu_van_hanh_va_ban_giao.docx', 'Ca kiểm thử, OWASP LLM [S18], DeletionJournal 28 ngày, UAT và vận hành'],
            ['BT08', '05_Phu_luc/01_Truy_vet_nguon_va_bieu_mau.docx', 'Ma trận truy vết, nguồn chính thức, ADR, biểu mẫu và kết quả rà soát'],
        ],
        [1.8, 8.7, 6.0],
    ),
    p(
        'Ban Giám đốc và cấp phê duyệt đọc BT00-PD trước để ra quyết định G0/G1; đội ngũ kỹ thuật và nội dung đọc BT01, BT02 để nắm bài toán, '
        'BT03, BT04, BT05, BT09 để thiết kế và lập trình, BT06, BT10 để chia việc theo tuần, BT07 để nghiệm thu và BT08 để tra nguồn và ADR. '
        'Tất cả 12 tài liệu cùng mang phiên bản 3.0; các bản lưu v1.0 và v2.0 trong 99_Ho_so_tao_tai_lieu/luu_tru chỉ để đối chiếu lịch sử.'
    ),
)

replace_section(
    'BT00',
    'Cấu trúc lưu trữ và quy tắc cập nhật',
    p(
        'Thư mục gốc đặt 00_To_trinh_phe_duyet_du_an.docx (BT00-PD) và 01_Huong_dan_va_danh_muc_ho_so.docx (BT00). '
        'Các phân mục được đánh số tuần tự không nhảy cóc: 01_Phan_tich (01_, 02_), 02_Thiet_ke (01_, 02_, 03_, 04_), '
        '03_Ke_hoach (01_, 02_), 04_Nghiem_thu (01_) và 05_Phu_luc (01_). '
        'Trong giai đoạn tiền triển khai này chưa tạo thư mục mã nguồn hay tệp cấu hình triển khai phần mềm.'
    ),
    p(
        'Không tạo bản sao trùng lặp hoặc đặt tên tùy tiện ngoài danh mục chuẩn. Mọi thay đổi phạm vi phải đi qua phiếu thay đổi BM04, '
        'giữ ổn định mã F, UC, BR, W, T, S, ADR và cập nhật đồng bộ ma trận truy vết cùng ngày/phiên bản trên toàn bộ 12 tài liệu.'
    ),
    p(
        'Thư mục 99_Ho_so_tao_tai_lieu gồm README.md hướng dẫn, luu_tru chứa các bản sao lưu lịch sử (v1.0 và v2.0), '
        'so_do chứa sơ đồ minh họa và khu vực công cụ biên soạn tạo hồ sơ Word/kiểm tra nhất quán.'
    ),
)

replace_section(
    'BT00',
    'Những việc cần chốt trước khi lập trình',
    ls(
        'Chọn danh mục 12 hiện vật thực tế và chứng minh quyền ảnh, model, nguồn văn bản và quyền dùng với API AI (BM02). Hiện các tên cụ thể chỉ là ứng viên tham khảo.',
        'Ban Giám đốc chốt phương án nhân sự và ngân sách từ BT00-PD: ưu tiên Phương án A (đội công ty 3 người, 1.040 giờ trong 16 tuần + 3 tuần dự phòng) hoặc kích hoạt Phương án B (dự phòng 1 nhân sự ở mức 30 giờ/tuần, 36 tuần + 4–6 tuần dự phòng) nếu chưa đủ nhân sự.',
        'Chỉ định nhân sự hoặc chuyên gia thẩm định nội dung lịch sử và văn hóa độc lập trước khi công bố (BR05); nghiêm cấm dùng selfReview để thay thế thẩm định độc lập khi phát hành công khai.',
        'Thực hiện spike cục bộ G2 tại tuần 4 (1 GLB, 1 poster, hotspot và 1 hồ sơ DB) trước khi nhân bản 6 model; khóa phiên bản thư viện trong lockfile.',
        'Chốt ngân sách dịch vụ, vùng dữ liệu, model AI sau benchmark G3b và nhân sự trực vận hành/xử lý báo sai F30 trước khi mở công khai.',
    ),
    p(
        'Bước tiếp theo có thể bắt đầu ngay là lập hồ sơ BM01/BM02 cho các hiện vật ứng viên, hoàn thiện wireframe từ BT03 và chuyển W01–W03 trong BT10 thành thẻ công việc trên công cụ quản lý của công ty.'
    ),
)

sec_bt00_5 = section('BT00', 'Cách dùng cho báo cáo đồ án và dự án thực tế')
sec_bt00_5['title'] = 'Cách dùng và lắp ghép báo cáo cho dự án công ty'
replace_section(
    'BT00',
    'Cách dùng và lắp ghép báo cáo cho dự án công ty',
    p(
        'Khi trình Ban Giám đốc hoặc đối tác công ty phê duyệt khởi công, sử dụng BT00-PD làm tờ trình tóm tắt quyết định, '
        'BT00 làm mục lục điều hướng, BT01 và BT02 làm hồ sơ phân tích bài toán/nghiệp vụ, BT03, BT04, BT05 và BT09 làm bộ thiết kế kỹ thuật sẵn sàng lập trình, '
        'BT06 và BT10 làm kế hoạch nhân sự/ngân sách/backlog, BT07 làm kế hoạch kiểm thử và bàn giao vận hành, và BT08 làm phụ lục truy vết nguồn và ADR.'
    ),
    tb(
        ['Nhóm người đọc tại công ty', 'Tài liệu đọc chính', 'Mục tiêu đầu ra cần rà soát'],
        [
            ['Ban Giám đốc và Tài chính', 'BT00-PD, BT00, BT06', 'Phê duyệt KPI, chọn Phương án A hoặc B, duyệt ngân sách TCO VND/USD và cổng G0–G5'],
            ['PM, Product và Giám tuyển', 'BT01, BT02, BT10, BT08', 'Khóa 36 F, 36 BR, SLA F30, 12 hồ sơ BM01/BM02 và 84 thẻ backlog'],
            ['Kỹ sư FE / 3D và Thiết kế', 'BT03, BT09, BT04', 'Dựng canvas R3F, DOM 2D, quy trình Meshopt/WebP/KTX2 và 24 màn hình UI01–UI24'],
            ['Kỹ sư BE / AI và QA / Vận hành', 'BT04, BT05, BT09, BT07, BT08', 'Cài đặt DDL/API/SSE, Hybrid RAG, 100 ca T01–T100, OWASP LLM [S18] và DeletionJournal'],
        ],
        [4.0, 4.2, 8.3],
    ),
    p(
        'Trong quá trình phát triển thực tế sau khi được phê duyệt, mọi tài liệu phải được cập nhật đồng bộ theo bản build và bằng chứng đo thực nghiệm. '
        'Chỉ mở rộng thêm phòng trưng bày sau khi đã kiểm đạt chất lượng asset 3D, độ chính xác trích dẫn AI, quyền sở hữu trí tuệ, hiệu năng và khả năng khôi phục.'
    ),
)

replace_section(
    'BT00',
    'Điểm nâng cấp sau rà soát',
    ls(
        'Bổ sung Tờ trình phê duyệt BT00-PD (Business Case, KPI, Phương án A/B, TCO VND/USD, RACI, rủi ro và Go/No-Go) và chuẩn hóa cấu trúc thư mục tuần tự.',
        'Sửa mâu thuẫn 12 MB/8 giây, tách tải tương tác đầu (≤ 5 MB) với tải đầy phòng (≤ 12 MB) và chốt allowlist/denylist glTF.',
        'Mở rộng hợp đồng dữ liệu/API/auth, tách TranslationRevision/RoomRevision, CameraPreset/Waypoint và anti-enumeration 404/403.',
        'Tách contextEpoch UI và contentEpoch server, bổ sung answerBlocks, RRF, schema JSON, OWASP LLM [S18] và ngưỡng cảnh báo ngân sách 70%/90%/100%.',
        'Tách P0 (F30, F32 về W10) khỏi P1 (F29, F31 ở W12), bổ sung SLA F30, ánh xạ đầy đủ 100/100 ca kiểm thử T01–T100 và DeletionJournal 28 ngày.',
        'Quy hoạch lại 1.040 giờ công (16 tuần Phương án A / 36 tuần Phương án B), 84 thẻ phi đồng đều và dựng môi trường staging Docker/VPS trước đợt kiểm thử W13.',
    ),
)

# --- 4.2 BT01 (01_Phan_tich/01_Dinh_huong_va_khao_sat.docx) ---
bt01 = BYID['BT01']
bt01['sections'][0]['blocks'][1] = p(
    'Tên làm việc: Bảo tàng ảo lịch sử và văn hóa Việt Nam. Đây là dự án sản phẩm nội bộ của công ty, chưa đại diện cho một bảo tàng hay cơ quan văn hóa. '
    'Giao diện cần công khai chủ thể vận hành, nguồn và mức độ phục dựng; không dùng logo tổ chức bên ngoài như thể đã ký hợp tác nếu chưa có văn bản.'
)
bt01['sections'][1]['blocks'][2] = p(
    'P2 gồm VR/WebXR, tham quan nhóm, thương mại hóa và dây chuyền số hóa ảnh tự động. '
    'Không đưa vé, thanh toán, marketplace, tồn kho bán hàng hoặc cộng đồng mạng xã hội từ các hệ thống thương mại điện tử và F&B tham khảo nội bộ trước đây vào bản đầu. '
    'Không làm bản sao toàn bộ tòa bảo tàng nếu chưa có quyền và dữ liệu đo.'
)
bt01['sections'][2]['blocks'][0] = p(
    'Khảo sát cập nhật ngày 30/11/2026 dựa trên các trang chính thức và tài liệu kỹ thuật. '
    'Chưa thực hiện chuyến tham quan thực địa, phỏng vấn giám tuyển hoặc kiểm thử đầy đủ các tour của bảo tàng. '
    'Các nhận xét dưới đây là căn cứ tài liệu, không phải đánh giá chất lượng vận hành của họ.'
)

sec_bt01_3 = section('BT01', 'Bài học từ NEXORA và UTECoffe')
sec_bt01_3['title'] = 'Bài học từ các hệ thống tham khảo nội bộ'
replace_section(
    'BT01',
    'Bài học từ các hệ thống tham khảo nội bộ',
    p(
        'Đã đối chiếu các mẫu kiến trúc từ hệ thống thương mại điện tử và F&B tham khảo nội bộ của công ty. '
        'Đây là đối chiếu kinh nghiệm thiết kế, không phải kiểm toán mã nguồn hay sao chép cam kết tuân thủ/hiệu năng từ dự án khác sang Bảo tàng 3D.'
    ),
    tb(
        ['Kinh nghiệm tham khảo nội bộ', 'Ứng dụng vào Bảo tàng 3D', 'Điểm phải thay đổi'],
        [
            ['Mẫu quản lý danh mục và tag sản phẩm nội bộ', 'artifactId, bộ sưu tập và hotspot', 'Tag 3D cần phiên bản mesh và tọa độ local'],
            ['Quyền theo shop hoặc cơ sở', 'Quyền theo triển lãm và vai trò biên tập', 'Không có chủ shop, đơn hay đối soát tiền bán hàng'],
            ['Mẫu snapshot phát hành và trạng thái nội bộ', 'Release nội dung, nguồn và index AI', 'Tài nguyên giữ nhất quán là phiên bản nội dung'],
            ['Audit và xử lý lặp', 'Publish, ingest, revoke và chat request', 'Retry AI có thể tốn tiền; không chỉ chống trùng DB'],
            ['Test và bàn giao', 'Truy vết F → UC → WBS → TC', 'Bổ sung GPU, model, độ đúng lịch sử và citation'],
        ],
        [5.0, 5.5, 6.0],
    ),
)

replace_section(
    'BT01',
    'Giả định và lựa chọn cần khóa',
    p(
        'Kế hoạch chuẩn theo Phương án A (đội công ty 3 người): 1.040 giờ công trong 16 tuần thực hiện và 3 tuần dự phòng. '
        'Trong trường hợp áp dụng Phương án B (dự phòng 1 nhân sự chủ lực ở mức 30 giờ/tuần): 36 tuần thực hiện và 4–6 tuần dự phòng. '
        'Tuần 2 (cổng G1) phải chốt khả năng lấy tư liệu và bản quyền; Tuần 4 (cổng G2) thực hiện spike cục bộ (local CLI/schema/R3F spike) '
        'chạy hết quy trình một model GLB, poster, hotspot và một hồ sơ DB trước khi nhân số lượng.'
    ),
    ls(
        'Không yêu cầu thiết bị VR hay GPU để chạy LLM local. Máy phát triển nên có 16 GB RAM, SSD và GPU hỗ trợ WebGL 2; cấu hình này là khuyến nghị làm việc, không phải benchmark đã thực hiện.',
        'Bắt buộc bố trí nhân sự hoặc chuyên gia thẩm định nội dung lịch sử và văn hóa độc lập trước khi phát hành công khai (BR05); nghiêm cấm dùng selfReview để thay thế thẩm định độc lập.',
        'Đội ngũ nắm vững TypeScript, React/Next.js, Three.js/R3F, PostgreSQL/pgvector, Blender xuất GLB cơ bản và phương pháp đánh giá RAG.',
        'Kết quả cuối giai đoạn lập hồ sơ là bộ 12 báo cáo phân tích, thiết kế và kế hoạch; chưa có mã nguồn ứng dụng, model sản xuất hay kết quả test runtime.',
    ),
)

# --- 4.3 BT02 (01_Phan_tich/02_Nghiep_vu_va_luong_su_dung.docx) ---
bt02 = BYID['BT02']
bt02['intro'] = (
    'Tài liệu chốt 36 chức năng, 36 quy tắc nghiệp vụ và 20 luồng sử dụng. '
    'Mục tiêu là biến trải nghiệm tham quan, biên tập, 3D và AI thành các hành vi có đầu vào, trạng thái, quyền, SLA vận hành và ánh xạ ca kiểm thử T01–T100 rõ ràng.'
)
replace_section(
    'BT02',
    'Danh mục chức năng',
    tb(
        ['Mã và mức', 'Chức năng', 'Luồng và nghiệm thu'],
        [[f'{f[0]} · {f[1]}', f[2], f'{f[3]} · {f[4]} · {f[5]}'] for f in FEATURES],
        [2.5, 7.5, 6.5],
    ),
    p(
        'F30 (báo sai) và F32 (xóa phiên) thuộc P0 và nằm ở gói W10 để tách biệt hoàn toàn khỏi các tính năng P1 ở W11/W12 (F25–F29, F31). '
        'Mô tả triển khai chi tiết từng chức năng nằm tại BT09.'
    ),
)
replace_section(
    'BT02',
    'Quy tắc nghiệp vụ',
    *[b for rid, title, body in RULES for b in (h(rid + ' ' + title), p(body))],
)

# Update UC01-UC20 in BT02 with explicit T01..T100 test citations (zero range hiding!)
replace_section(
    'BT02',
    'Luồng khách tham quan',
    h('UC01 Tìm triển lãm và hiện vật'),
    p('Khách mở trang công khai, tìm theo tên/từ khóa, lọc khu, vật liệu hoặc khoảng thời gian. Backend chỉ trả revision trong release active; từ khóa không dấu được hỗ trợ nhưng tên gốc giữ dấu. Không kết quả: bỏ từng bộ lọc hoặc xem danh mục. Tìm lỗi và không kết quả là hai trạng thái khác nhau. Ca kiểm: T01, T02, T83, T84, T98.'),
    h('UC02 Đọc hồ sơ và nguồn'),
    p('Từ thẻ hiện vật, mở mô tả, mức phục dựng, nguồn và trạng thái 3D. Nhấn nguồn mở phần căn cứ có tiêu đề, tác giả/cơ quan, URL và ngày truy cập. Hiện vật bị gỡ trả thông báo không còn công khai; không dùng ảnh cache để giả như còn hiển thị. Ca kiểm: T03, T20, T54.'),
    h('UC03 Vào phòng và di chuyển'),
    p('Chọn chế độ nhẹ hoặc 3D; tải poster trước, manifest rồi phòng. Chọn điểm nhìn bằng danh sách hoặc click sàn được phép, camera chuyển có giới hạn. Có nút về lối vào, sơ đồ vị trí và rời 3D. Lỗi WebGL hoặc mất context: giữ lựa chọn hiện vật và chuyển 2D sau thông báo. Ca kiểm: T04, T05, T08, T33, T34, T59, T61.'),
    h('UC04 Xem hiện vật và hotspot'),
    p('Chọn hiện vật → mở chế độ xem riêng → xoay, zoom, đặt lại → chọn hotspot. Giao diện hiện tên chi tiết, ảnh hoặc giải thích và câu hỏi gợi ý. Khi đổi model, chỉ hotspot đã được xác minh cho AssetVersion đó có hiệu lực. Kéo để xoay không đồng thời mở hotspot. Ca kiểm: T06, T07, T74.'),
    h('UC05 Tham quan bằng 2D và bàn phím'),
    p('Danh sách phòng và hiện vật tồn tại trong DOM với thứ tự đọc rõ. Tab tới nút xem, dùng phím để chọn hotspot từ danh sách; Escape thoát hộp thoại và trả focus. Người chọn giảm chuyển động dùng chuyển tức thì hoặc chuyển mờ ngắn. Nội dung và AI giống release của 3D. Ca kiểm: T08, T36, T97.'),
    h('UC06 Theo tour'),
    p('Khách chọn tour 6 điểm, đọc thời lượng ước tính, bắt đầu hoặc bỏ qua. Mỗi bước có mục tiêu, hiện vật, camera và nội dung đã duyệt. Tạm dừng để hỏi AI không đánh dấu hoàn tất tự động. Khi resume, kiểm release; nếu đổi lớn thì đề nghị bắt đầu lại, không nhảy tới ID đã mất. Ca kiểm: T09, T37, T88.'),
    h('UC07 Hỏi AI theo ngữ cảnh'),
    p('Khách chọn vật, kiểm nhãn “Đang hỏi về…”, nhập câu hỏi. Backend xác minh ID và epoch, lấy nguồn công khai, tạo câu trả lời và citation được kiểm tra. Nếu đổi vật giữa lúc chờ, kết quả gắn vật cũ; không ghi đè khung mới. Câu hỏi “cái này” chưa có vật được hỏi lại. Không đủ nguồn thì từ chối có gợi ý. Ca kiểm: T10, T11, T12, T38, T39, T40, T41, T42, T58, T63, T64, T65, T79, T80.'),
    h('UC08 AI lỗi hoặc hết hạn mức'),
    p('Khách thấy trạng thái đang tìm tư liệu, tạo câu trả lời hoặc đang kiểm nguồn. Timeout baseline 25 giây: dừng tác vụ theo khả năng provider, hiển thị bài thuyết minh tĩnh và nút thử lại. Hết quota trả 429 cùng thời gian có thể thử; không khóa tham quan. RequestId cũ được tra cứu trước khi tạo yêu cầu mới. Ca kiểm: T13, T23, T43, T44, T52, T57, T66, T67, T96.'),
)

replace_section(
    'BT02',
    'Luồng biên tập và vận hành',
    h('UC09 Soạn và quản lý nguồn'),
    p('Nhân sự đăng nhập, chọn triển lãm được giao, tạo revision, điền nguồn và hồ sơ quyền. Form lưu draft với expectedVersion; xung đột trả 409 và bản khác biệt. Nguồn gắn điều kiện có được hiển thị, embedding và gửi LLM. Mọi thay đổi có audit; không ghi raw secret vào log. Ca kiểm: T14, T15, T17, T21, T53, T55, T89.'),
    h('UC10 Nhập model và lập chỉ mục'),
    p('Editor xin upload ticket có hạn, tải vào vùng quarantine, finalize với hash. Worker kiểm file, URI ngoài, giới hạn rồi tạo bản nhẹ, poster và báo cáo. Văn bản nguồn được OCR nếu cần rồi con người rà trước index. Job thất bại có lý do và retry; bản cũ vẫn phục vụ. Ca kiểm: T16, T22, T45, T46, T75, T92, T93.'),
    h('UC11 Duyệt và xuất bản'),
    p('Reviewer kiểm hồ sơ, nguồn, quyền, mô hình, hotspot và câu hỏi mẫu. Publisher tạo release tham chiếu đúng revision; validate asset và index generation. Chỉ chuyển activeReleaseId khi mọi check đạt. Hai người bấm publish cùng expectedVersion: một lệnh thành công, lệnh còn lại nhận conflict. Ca kiểm: T18, T19, T47, T60.'),
    h('UC12 Gỡ hoặc quay lại bản trước'),
    p('Publisher ghi lý do gỡ, tăng epoch, chặn endpoint và retrieval mới, phát invalidation tới cache. Với rollback, chọn một release cũ rồi kiểm lại quyền còn hiệu lực và index trước khi kích hoạt. Không phục hồi nội dung đã bị thu hồi giấy phép. Ca kiểm: T20, T48, T49, T72.'),
    h('UC13 Nghe và đổi ngôn ngữ'),
    p('Khách bấm nghe audio thuyết minh đã duyệt, có pause/stop, tốc độ và transcript. Đổi hiện vật dừng âm thanh cũ. Chọn EN chỉ lấy revision dịch đã duyệt cho cùng bản nguồn; thiếu thì fallback VI có nhãn. TTS động cho câu AI và nhân bản giọng không nằm trong bản này. Ca kiểm: T25, T29, T85, T86.'),
    h('UC14 Học tập và lưu nội dung'),
    p('Quiz lấy câu hỏi đã duyệt theo tour; sau trả lời cho giải thích cùng nguồn. Lưu yêu thích ở thiết bị, có xóa và cảnh báo không đồng bộ. So sánh tối đa hai hồ sơ có trường tương thích, luôn ghi chưa biết khi thiếu số liệu. Không đo kích thước thật từ model minh họa. Ca kiểm: T26, T27, T28.'),
    h('UC15 Báo sai và sửa'),
    p(
        'Khách gửi nội dung ngắn, chọn loại sai; gửi kèm hội thoại chỉ khi chủ động đồng ý và nhận mã theo dõi kèm receiptToken (202). '
        'SLA vận hành P0: nhân sự triage trong ≤ 24 giờ làm việc; sự cố S0 (sai lịch sử nghiêm trọng, vi phạm bản quyền hoặc rò rỉ dữ liệu) '
        'cô lập hoặc tạm gỡ (withdraw) trong ≤ 4 giờ; lỗi S1/S2 khắc phục qua revision mới và gắn fixRevisionId trong ≤ 5 ngày làm việc '
        '(≤ 72 giờ với lỗi câu trả lời hoặc trích dẫn AI công khai). Khách không thấy thông tin người báo khác. Ca kiểm: T30, T50, T99.'
    ),
    h('UC16 Theo dõi và phục hồi'),
    p('Operator xem tỷ lệ tải lỗi, fallback 2D, AI từ chối, số token và job chết; dữ liệu mặc định tổng hợp. Khi có sự cố, tắt AI hoặc tạm dừng publish, vẫn phục vụ bản công khai hợp lệ nếu có thể. Phục hồi DB cùng object manifest, áp DeletionJournal 28 ngày và chạy smoke trước mở lại. Ca kiểm: T24, T31, T32, T35, T51, T52, T56, T94, T95, T100.'),
)

replace_section(
    'BT02',
    'Các luồng vận hành cần bổ sung',
    h('UC17 Quản lý vòng đời nhân sự'),
    p('Admin mời nhân sự theo email, vai trò và triển lãm; người nhận thiết lập tài khoản, xác minh và MFA theo vai trò. Invite dùng một lần trong 48 giờ. Khôi phục mật khẩu không tiết lộ email có tồn tại. Disable hoặc đổi scope thu hồi phiên; publisher phải xác thực gần đây trước publish/withdraw. Không mở đăng ký staff tự do. Ca kiểm: T68, T69, T70, T71.'),
    h('UC18 Rà quyền và thu hồi tư liệu'),
    p('Reviewer ghi các quyền theo mục đích và bằng chứng, publisher xem danh sách release phụ thuộc. Khi bị thu hồi, quyền tại DB có hiệu lực ngay, tăng epoch rồi invalidate các kết quả/cache; từ chối cấp URL mới. UI công khai có thông báo thay thế. Theo dõi cửa sổ URL đã cấp, không hứa xóa dữ liệu đã tải. Ca kiểm: T62, T76, T77.'),
    h('UC19 Biên tập phòng tour và nội dung học tập'),
    p('Editor tạo room revision, sắp placement, camera, hotspot, tour step và quiz/audio. Preview draft ở scope riêng; kiểm bounds, asset version và nguồn. Reviewer duyệt hash toàn bộ dependency; publisher ghim chúng vào release. Bản nháp không được trả cho manifest public. Ca kiểm: T73, T74, T87, T90, T91.'),
    h('UC20 Xóa phiên và quản lý dữ liệu'),
    p('Khách xem thông báo dữ liệu trước khi hỏi, có lệnh xóa lịch sử phiên. Server hủy token, yêu cầu đang chờ, raw chat và kết quả; feedback đã chủ động gửi được xử lý theo chính sách thông báo. DeletionJournal ngoài DB (28 ngày) được ghi để không phục hồi raw chat từ backup. Lỗi xóa có mã theo dõi và retry. Ca kiểm: T78, T81, T82.'),
    tb(
        ['Nhóm luồng', 'Danh sách ca kiểm thử T01–T100 ánh xạ đầy đủ'],
        [
            ['Khách tham quan (UC01–UC08)', 'T01, T02, T03, T04, T05, T06, T07, T08, T09, T10, T11, T12, T13, T20, T23, T33, T34, T36, T37, T38, T39, T40, T41, T42, T43, T44, T52, T54, T57, T58, T59, T61, T63, T64, T65, T66, T67, T74, T79, T80, T83, T84, T88, T96, T97, T98'],
            ['Biên tập và phát hành (UC09–UC12)', 'T14, T15, T16, T17, T18, T19, T20, T21, T22, T45, T46, T47, T48, T49, T53, T55, T60, T72, T75, T89, T92, T93'],
            ['Học tập, báo sai và vận hành (UC13–UC20)', 'T24, T25, T26, T27, T28, T29, T30, T31, T32, T35, T50, T51, T52, T56, T62, T68, T69, T70, T71, T73, T74, T76, T77, T78, T81, T82, T85, T86, T87, T90, T91, T94, T95, T99, T100'],
        ],
        [4.5, 12.0],
    ),
)

# --- 4.4 BT06 (03_Ke_hoach/01_Lo_trinh_cong_cu_va_trien_khai.docx) ---
bt06 = BYID['BT06']
bt06['intro'] = (
    'Lộ trình triển khai chuẩn của công ty theo Phương án A (Option A — đội ngũ 3 người): 1.040 giờ công trong 16 tuần chính, cộng 3 tuần dự phòng (tổng 19 tuần). '
    'Đồng thời dự phòng Phương án B (Option B — 1 nhân sự chủ lực + cộng tác viên thẩm định độc lập ở mức 30 giờ/tuần trong 36 tuần, cộng 4–6 tuần dự phòng). '
    'Các con số là ước lượng quy hoạch quản lý phạm vi, kèm TCO VND/USD và ma trận RACI; không phải cam kết tiến độ khi chưa có bộ tư liệu và mô hình được cấp quyền.'
)

replace_section(
    'BT06',
    'Cách thực hiện và giới hạn ước lượng',
    p(
        'Phương án A (Option A — khuyến nghị cho công ty) huy động đội ngũ 3 nhân sự (BE/AI Lead, FE/3D Eng, Curator/QA) kết hợp Reviewer lịch sử độc lập part-time: '
        'tổng 1.040 giờ công phân bổ trong 16 tuần chính (cộng 3 tuần dự phòng = 19 tuần). '
        'Phương án B (Option B — dự phòng đơn nhân sự): chỉ áp dụng nếu chưa tuyển đủ 3 vị trí, 1 kỹ sư chủ lực làm 30 giờ/tuần trong 36 tuần (cộng 4–6 tuần dự phòng = 40–42 tuần) '
        'và vẫn bắt buộc có người thẩm định nội dung lịch sử độc lập trước khi công khai.'
    ),
    p(
        'Bảng phân bổ tuần dưới đây phản ánh chính xác 16 tuần của Phương án A, tổng 14 gói WBS khớp đúng 1.040 giờ công. '
        'Môi trường staging Docker/VPS (Web + Worker) được W14 dựng và xác minh xong trước đợt kiểm thử W13 cuối (tại Tuần 14, trước Tuần 15 và cổng G4), '
        'không dồn toàn bộ kiểm thử và hạ tầng sang tuần cuối.'
    ),
    p(
        'Gói W05 gồm 160 giờ công để chuẩn hóa tối thiểu 6 mô hình 3D (Meshopt, WebP/KTX2, poster, 2–4 hotspot/model) và 12 hồ sơ hiện vật có bằng chứng. '
        'Thời gian chờ đối tác cấp quyền hoặc phản hồi thẩm định lịch sử là thời gian lịch chờ bên ngoài, được theo dõi qua cổng G1 và G3b.'
    ),
    p(
        'P0 gồm 26 chức năng bắt buộc (F01–F24, F30, F32); P1 gồm 6 chức năng (F25–F29, F31). '
        'Báo sai nội dung (F30) và xóa dữ liệu phiên (F32) thuộc P0 trong gói W10; hai gói P1 là W11 (F25–F28) và W12 (F29, F31) hoàn toàn tách biệt khỏi P0, '
        'nên nếu cần rút gọn phạm vi P1 theo phiếu thay đổi CR sẽ không bao giờ ảnh hưởng đến F30 và F32.'
    ),
)

# Discrete source citations [S04..S24] in BT06 'Công cụ cần dùng và mục đích' (T2-11)
replace_section(
    'BT06',
    'Công cụ cần dùng và mục đích',
    tb(
        ['Nhóm', 'Lựa chọn', 'Cách dùng trong dự án'],
        [
            ['Soạn mã và quản lý thay đổi', 'VS Code, Git, kho Git riêng', 'Commit nhỏ theo F/W; không commit khóa API hoặc model không được phân phối'],
            ['Web và 3D', 'Node LTS, pnpm, Next.js, React Three Fiber, Three.js', 'Khóa phiên bản sau spike tương thích G2; chi tiết tại BT04 [S04, S05, S06, S07, S08, S20]'],
            ['Xác thực và phiên nhân sự', 'Better Auth, TOTP MFA, recovery codes', 'Áp dụng cho luồng nhân sự, quản lý phiên và 2FA tách biệt guest [S21, S22, S23]'],
            ['Dựng và xử lý tài nguyên', 'Blender LTS, glTF Transform', 'Giữ master riêng, xuất GLB, tối ưu meshopt và texture WebP/KTX2 [S09, S10, S11]'],
            ['Dữ liệu và job', 'PostgreSQL, pgvector, Prisma, pg-boss', 'Dữ liệu chuẩn và vector chung DB; migration có phiên bản [S12, S13, S14]'],
            ['Thiết kế trải nghiệm', 'Figma hoặc wireframe chuẩn hóa trạng thái', 'Dựng đủ màn nhỏ, trạng thái lỗi và 2D; tuân thủ WCAG 2.2 AA [S19]'],
            ['Kiểm API và kiểm thử', 'OpenAPI, HTTP client, Vitest, Playwright', 'Tái hiện request, kiểm domain, tích hợp DB và luồng trình duyệt'],
            ['Môi trường chạy', 'Docker container (Web + Worker) cho staging/production và local compose', 'Đóng gói Web + Worker tách biệt DB/storage; chạy production trên VPS [S18]'],
            ['Lưu trữ', 'Kho đối tượng tương thích S3 private và CDN khi cần', 'Quarantine riêng; URL ký ngắn hạn chỉ cấp sau kiểm quyền [S24]'],
            ['AI', 'API qua adapter và mock local', 'Chọn model sau benchmark G3b; khóa API ở server [S15, S16, S17]'],
            ['Vận hành', 'Log có requestId, redact/ẩn dữ liệu, cron backup, cảnh báo ngân sách', 'Cảnh báo tự động 70%, 90%, 100%; vận hành theo lịch trực RACI'],
        ],
        [3.0, 4.8, 8.7],
    ),
    p(
        'Chỉ cài thư viện từ nguồn phát hành chính thức. Các nguồn kỹ thuật [S04, S05, S06, S07, S08, S09, S10, S11, S12, S13, S14, S15, S16, S17, S18, S19, S20, S21, S22, S23, S24] '
        'trong BT08 là căn cứ kiểm tra tương thích tại cổng G2; mọi gói cài đặt phải chốt bằng lockfile trước khi nhân rộng.'
    ),
)

replace_section(
    'BT06',
    'Các gói công việc và phụ thuộc',
    tb(
        ['Mã và giờ', 'Đầu ra', 'Tuần có phân bổ'],
        [[x[0] + ' · ' + str(x[2]) + ' giờ', x[1] + '. ' + x[4], x[3]] for x in WBS],
        [2.4, 10.1, 4.0],
    ),
    p(
        'Chuỗi hệ thống chính: W01 → W02 → W03 → W04 → W08 → W09 → W10 (P0 gồm F30/F32); W05 nhận quyền từ W01 và nối CMS W04; W06 cần mẫu W05; W07 sau W06. '
        'Hai gói thuần P1 là W11 (F25–F28) và W12 (F29, F31) tách khỏi P0 W10. '
        'Đặc biệt, môi trường staging của W14 phải hoàn tất trước đợt kiểm thử W13 cuối (tại Tuần 14, trước Tuần 15 và cổng G4) để thực thi kiểm thử tải, bảo mật OWASP LLM [S18] và UAT trên cấu hình chuẩn. '
        'BT10 chia mỗi gói thành 6 thẻ công việc phi đồng đều sát độ khó thực tế, tổng cộng 84 thẻ.'
    ),
)

replace_section(
    'BT06',
    'Kế hoạch theo từng tuần',
    tb(
        ['Tuần (PA A)', 'Phân bổ giờ', 'Đầu ra kiểm tra'],
        [[f'Tuần {i + 1}', '; '.join(k + ' ' + str(v) + 'h' for k, v in a.items()), WEEK_OUT[i]] for i, a in enumerate(ALLOC)],
        [1.8, 5.2, 9.5],
    ),
    p(
        'Trong Phương án A, Tuần 17–19 là quỹ 3 tuần dự phòng cho chậm trễ bản quyền, tinh chỉnh 3D/AI hoặc xử lý lỗi phát sinh tại G4. '
        'Nếu kích hoạt Phương án B (Option B — 1 nhân sự chủ lực + thẩm định độc lập ở mức 30 giờ/tuần), cùng tổng 1.040 giờ công được trải đều thành 36 tuần thực hiện cộng 4–6 tuần dự phòng (Tuần 37–42) theo đúng thứ tự phụ thuộc gói W01–W14.'
    ),
)

replace_section(
    'BT06',
    'Năm ngày đầu và thứ tự học',
    tb(
        ['Ngày', 'Việc làm trong ngày (PA A đội 3 người)', 'Bằng chứng'],
        [
            ['1', 'Đọc BT00-PD và BT00–BT02, chốt F/BR, RACI và danh sách rủi ro', 'Biên bản scope G0, danh mục vấn đề cần chốt'],
            ['2', 'Khảo sát ứng viên theo 12 slot HV01–HV12, lập bảng quyền BM02', 'Danh sách 12 ứng viên + phương án thay thế'],
            ['3', 'Vẽ wireframe 24 màn UI01–UI24 gồm trạng thái lỗi và luồng 2D', 'Bộ wireframe desktop/mobile/CMS có trạng thái'],
            ['4', 'Rà hợp đồng DB DDL, API/SSE, Better Auth và luồng AI RAG', 'Checklist đối soát schema và API từ BT04/BT05'],
            ['5', 'Chuẩn bị repo policy, CI/môi trường thử và kế hoạch spike G2 tuần 4', 'Danh mục công cụ, lockfile policy, kế hoạch test spike'],
        ],
        [1.5, 8.5, 6.5],
    ),
    p(
        'Đây là lịch khởi động tương lai sau khi được phê duyệt, không phải mã đã viết. Đội ngũ phân chia theo chuyên môn: '
        'BE/AI Lead thiết lập Next/HTTP/SQL/Auth/RAG, FE/3D Eng chuẩn hóa R3F/camera/Blender GLB/2D, và Curator/QA hoàn thiện nguồn, hotspot, bộ 80 câu và kiểm thử.'
    ),
)

replace_section(
    'BT06',
    'Gate và cách xử lý khi không đạt',
    tb(
        ['Gate', 'Thời điểm và bằng chứng (PA A)', 'Khi chưa đạt'],
        [
            ['G0', 'Tuần 1: scope, RACI, TCO VND/USD và wireframe 24 màn được duyệt', 'Giải quyết mâu thuẫn phạm vi trước khi khởi tạo kỹ thuật'],
            ['G1', 'Tuần 2: đường hợp lệ lấy tối thiểu 6 model và 12 hồ sơ có quyền', 'Đổi ứng viên hoặc dùng mô hình minh họa có nhãn; không dùng asset thiếu quyền'],
            ['G2', 'Tuần 4: spike cục bộ (local CLI/schema/R3F spike) chạy trọn 1 GLB, 1 poster, hotspot và 1 hồ sơ DB', 'Sửa pipeline asset và schema trước khi nhân số model'],
            ['G3a', 'Tuần 10: viewer 3D, tour 6 điểm, DOM 2D và hiệu năng tải đầu ≤ 5 MB có số đo', 'Tối ưu mesh/texture và tương tác; giữ nguyên đường 2D'],
            ['G3b', 'Tuần 12: khóa model/config AI, 80 câu đánh giá và kiểm OWASP LLM [S18] có bằng chứng', 'Tạm tắt AI công khai, chỉ phục vụ thuyết minh tĩnh đã duyệt'],
            ['G4', 'Tuần 14–15: hoàn tất staging trước đợt W13 cuối, security, 100 ca test, restore drill + DeletionJournal 28 ngày và UAT', 'Sửa toàn bộ lỗi S0/S1; tuyệt đối chưa công khai'],
            ['G5', 'Tuần 16: build/release/runbook Docker VPS/tài liệu bàn giao khớp hoàn toàn', 'Ghi rõ phần hoãn vào biên bản và sử dụng quỹ tuần dự phòng'],
        ],
        [1.8, 8.7, 6.0],
    ),
    p(
        'G3 là tên rút gọn của hai cổng G3a (viewer 3D/2D) và G3b (trợ lý AI). Các mốc tuần trên thuộc Phương án A (16 tuần); '
        'nếu chạy Phương án B (36 tuần), các cổng G2, G3a, G3b, G4, G5 tương ứng tại Tuần 6, 20, 26, 34–35 và 36.'
    ),
)

replace_section(
    'BT06',
    'Môi trường triển khai và phát hành',
    p(
        'Tách biệt hoàn toàn local, staging và production bằng database, object bucket, khóa AI và domain riêng. '
        'Môi trường staging và production triển khai trên VPS bằng Docker container độc lập (Web + Worker), kết nối PostgreSQL + pgvector và object storage private '
        '(phân biệt rõ với Docker Compose dùng cho local dev). Staging phải được dựng và chạy ổn định từ Tuần 14 (trước đợt kiểm thử W13 cuối).'
    ),
    p(
        'Lựa chọn hạ tầng thực tế ưu tiên vùng lưu trữ tại Việt Nam hoặc khu vực Đông Nam Á có băng thông ổn định, hỗ trợ sao lưu tự động và chi phí minh bạch. '
        'Hệ thống vận hành chạy tác vụ cron sao lưu hằng ngày lúc 02:00 UTC kèm đối chiếu object manifest, áp dụng redact (ẩn dữ liệu) cho secret/token/raw prompt trước khi ghi log, '
        'và kích hoạt cảnh báo ngân sách (budget alert) ở 70%, 90% và 100%.'
    ),
    ls(
        'CI: kiểm kiểu, lint, unit, integration DB, migration trên DB mới và build. Pull request bắt buộc qua code review chéo.',
        'Staging (hoàn tất trước W13): áp migration tương thích ngược, smoke, test tải/bảo mật/100 ca trên Docker container Web + Worker.',
        'Production: backup + đối chiếu manifest trước đổi schema, deploy Docker container có image tag/digest cố định, theo dõi ít nhất 30 phút sau phát hành.',
        'Rollback ứng dụng dùng image trước khi schema còn tương thích; rollback nội dung dùng release đã duyệt còn quyền kết hợp áp DeletionJournal nếu có khôi phục DB.',
    ),
)

replace_section(
    'BT06',
    'Ngân sách và nguồn lực',
    p(
        'Dự toán ngân sách tách rõ CapEx xây dựng và OpEx 12 tháng đầu bằng cả hai đơn vị VND và USD (tỷ giá tham chiếu 1 USD = 25.400 VND), '
        'bao gồm tối thiểu 20% quỹ dự phòng rủi ro tài chính. Chi tiết lập luận và phê duyệt đồng bộ với BT00-PD.'
    ),
    tb(
        ['Hạng mục TCO (12 tháng)', 'Phương án A (VND / USD)', 'Phương án B (VND / USD)', 'Người chốt'],
        [
            ['CapEx nhân sự (1.040 giờ công)', '416.000.000 VND (16.378 USD)', '364.000.000 VND (14.331 USD)', 'Sponsor / Tài chính'],
            ['CapEx bản quyền, 3D và thẩm định độc lập', '95.000.000 VND (3.740 USD)', '110.000.000 VND (4.331 USD)', 'Sponsor / Pháp chế'],
            ['OpEx hạ tầng Docker/VPS, DB, Storage (12 tháng)', '48.000.000 VND (1.890 USD)', '48.000.000 VND (1.890 USD)', 'PM / Operator'],
            ['OpEx API AI, embedding và đánh giá (12 tháng)', '24.000.000 VND (945 USD)', '24.000.000 VND (945 USD)', 'PM / Operator'],
            ['Dự phòng rủi ro tài chính (20%)', '116.600.000 VND (4.591 USD)', '109.200.000 VND (4.299 USD)', 'Ban Giám đốc'],
            ['Tổng TCO gồm 20% dự phòng', '699.600.000 VND (27.544 USD)', '655.200.000 VND (25.796 USD)', 'Ban Giám đốc'],
        ],
        [4.2, 4.3, 4.3, 3.7],
    ),
    p(
        'Tính hai kịch bản tải cho doanh nghiệp: nghiệm thu nội bộ công ty (20 phiên đồng thời, burst 50) và thí điểm công khai (giới hạn bằng hard cap). '
        'Cơ chế cảnh báo ngân sách AI (budget alert) tự động gửi thông báo tại 70% (cảnh báo sớm), 90% (siết hạn mức) và 100% (tự động ngắt admission AI mới, giữ thuyết minh tĩnh).'
    ),
)

replace_section(
    'BT06',
    'Sổ rủi ro và quản lý thay đổi',
    tb(
        ['Rủi ro', 'Dấu hiệu sớm', 'Cách xử lý'],
        [
            ['Thiếu quyền hoặc sai nguồn', 'Đến tuần 2 (G1) vẫn không có bằng chứng', 'Đổi đối tượng hoặc làm minh họa ghi nhãn; không xuất bản asset thiếu quyền'],
            ['Model vượt sức máy', 'GLB nặng, nhiều vật liệu, FPS thấp từ spike G2', 'LOD, giảm texture WebP/KTX2, Meshopt, điểm nhìn đơn giản và 2D; kiểm lại hotspot'],
            ['AI tự thêm chi tiết', 'Citation đúng ID nhưng câu trả lời không được nguồn hỗ trợ', 'Rà chunk, prompt, gate G3b và benchmark; tắt AI công khai nếu chưa đạt'],
            ['Quá tải công việc ở một vai trò', 'Hai tuần liên tiếp trễ thẻ trên đường găng', 'Điều phối chéo trong đội 3 người (Phương án A) hoặc cắt P1 W11/W12 theo CR (giữ nguyên P0 F30/F32 ở W10)'],
            ['Nguồn hoặc model đổi phiên bản', 'Hotspot lệch, AI nói nguồn cũ', 'Release bất biến, kiểm readiness, withdraw và rebuild index'],
            ['Chi phí tăng bất ngờ', 'Reserve/billing chạm mốc 70% hoặc 90%', 'Cảnh báo ngân sách 70%/90%/100%, hard cap, tạm dừng AI; không làm mất phần đọc 2D/3D'],
            ['Phụ thuộc provider', 'Timeout kéo dài, model hết hỗ trợ', 'Adapter, benchmark thay model, thuyết minh tĩnh; không đổi âm thầm'],
            ['Thiếu thẩm định độc lập nội dung', 'Chưa phân công Reviewer độc lập trước công khai', 'Bắt buộc chỉ định Reviewer độc lập theo BR05; nghiêm cấm dùng selfReview cho phát hành công khai'],
        ],
        [3.4, 5.5, 7.6],
    ),
    p(
        'Thay đổi sau G1 phải có phiếu CR (BM04): lý do, F/UC/BR bị ảnh hưởng, dữ liệu/migration, quyền, test, giờ và chi phí. '
        'Cập nhật bảng phân bổ tuần và ma trận truy vết cùng lúc.'
    ),
)

replace_section(
    'BT06',
    'Cấu hình môi trường và quy trình triển khai cụ thể',
    tb(
        ['Cấu hình', 'Cách quản lý', 'Kiểm trước chạy'],
        [
            ['DATABASE_URL, DIRECT_URL', 'Secret theo môi trường; app role khác migration role', 'Kết nối, migration version, pool cap'],
            ['OBJECT_ENDPOINT, BUCKET, credentials', 'Origin private, key tối thiểu quyền; không NEXT_PUBLIC', 'Upload quarantine, GET ký, CORS, TTL'],
            ['AI_API_KEY, model config, price version', 'Chỉ web/worker cần dùng; cấu hình giá có version', 'Mock và live đều bị quota/budget gate'],
            ['AUTH_SECRET, trusted origin, cookie domain', 'Secret độc lập staging/production', 'CSRF, Secure cookie, MFA/revoke'],
            ['Job concurrency, timeout, retry', 'Config typed, giới hạn thấp ban đầu', 'Worker heartbeat, lease/fencing, DEAD queue'],
            ['Retention, budget cap, public URL', 'Có owner và audit thay đổi', 'Xóa phiên, DeletionJournal 28 ngày, cảnh báo 70%/90%/100%'],
        ],
        [4.6, 7.0, 4.9],
    ),
    p(
        'Chỉ các giá trị công khai như site title hoặc public base URL mới vào NEXT_PUBLIC. Repository có .env.example không chứa giá trị thật. '
        'Dùng cấu hình typed validate khi khởi động và fail fast nếu thiếu secret; không tự fallback về provider production hoặc bucket public.'
    ),
    p(
        'Local: clone → cài đúng Node/pnpm → tạo env → khởi động Postgres/object store → migration → seed được phép → web + worker → smoke. '
        'Đây là hợp đồng runbook tiền triển khai; lệnh thực thi cụ thể chỉ viết khi bắt đầu giai đoạn lập trình.'
    ),
    p(
        'Staging và Production trên VPS chạy bằng Docker container (Web + Worker) tách DB/bucket riêng. '
        'Tác vụ cron chạy hằng ngày lúc 02:00 UTC để sao lưu DB và đối chiếu object manifest; mọi log vận hành bắt buộc qua bộ lọc redact (ẩn dữ liệu) '
        'đối với token, cookie, receiptToken, API key và raw prompt. Hệ thống giám sát kích hoạt cảnh báo ngân sách tại ngưỡng 70%, 90% và 100%.'
    ),
    p(
        'DoR: thẻ có F/BR, màn/API/data, mock/fixture, quyền dữ liệu, acceptance criteria và phụ thuộc sẵn sàng. '
        'DoD: bắt buộc qua code review chéo của thành viên khác (hoặc kiểm định độc lập với Phương án B; nghiêm cấm selfReview không có xác nhận độc lập), '
        'test phù hợp, lỗi/empty/loading state, auth/scope, số đo nếu liên quan, docs/API cập nhật và demo được. Không chấp nhận “xong 80%” mà không chỉ rõ phần còn thiếu.'
    ),
)

add_section(
    'BT06',
    'Ma trận trách nhiệm RACI của đội ngũ công ty',
    p(
        'Ma trận RACI chuẩn hóa phân công cho Phương án A (đội công ty 3 người + Reviewer lịch sử độc lập). '
        'Trường hợp áp dụng Phương án B, kỹ sư chủ lực phải tách riêng tài khoản thao tác và vẫn chịu kiểm soát duyệt chéo từ Sponsor và Reviewer độc lập.'
    ),
    tb(
        ['Hạng mục công việc', 'Sponsor / BGĐ', 'PM / Tech Lead', 'FE / 3D Eng', 'BE / AI Eng', 'Reviewer Lịch sử', 'QA / Operator'],
        [
            ['Phê duyệt cổng G0, G1, ngân sách và CR', 'A', 'R', 'C', 'C', 'C', 'I'],
            ['Thẩm định nội dung, nguồn và bản quyền (BM01/BM02)', 'I', 'A', 'I', 'I', 'R', 'C'],
            ['Xây dựng DB, Auth, API, RAG và job Worker', 'I', 'A', 'C', 'R', 'I', 'C'],
            ['Dựng scene 3D, GLB/LOD, DOM 2D và UI01–UI24', 'I', 'A', 'R', 'C', 'C', 'C'],
            ['Đánh giá AI 80 câu và OWASP LLM [S18] (G3b)', 'I', 'A', 'I', 'R', 'R', 'R'],
            ['Dựng staging trước W13, test 100 ca, restore drill (G4)', 'I', 'A', 'C', 'R', 'C', 'R'],
            ['Vận hành production Docker/VPS, cron, F30 và G5', 'I', 'A', 'I', 'C', 'R', 'R'],
        ],
        [4.2, 2.0, 2.1, 2.0, 2.0, 2.2, 2.0],
    ),
)

# --- 4.5 BT07 (04_Nghiem_thu/01_Kiem_thu_van_hanh_va_ban_giao.docx) ---
bt07 = BYID['BT07']
bt07['intro'] = (
    'Bộ tiêu chí để chứng minh hệ thống dùng được, giải thích có căn cứ, an toàn trước các rủi ro LLM [S18] và có thể phục hồi hoàn chỉnh. '
    '100 ca chức năng và phi chức năng dưới đây đều ở trạng thái CHƯA CHẠY. Bộ 80 câu hỏi AI là một bộ đánh giá riêng, phải xây từ tư liệu được duyệt theo BT05.'
)

replace_section(
    'BT07',
    'Chiến lược kiểm thử',
    p(
        'Unit test tập trung quy tắc có rủi ro: quyền, readiness, version, quota, reserve chi phí, idempotency và chọn nguồn. '
        'Integration chạy PostgreSQL thực để kiểm transaction, khóa cạnh tranh, vector filter và job retry. '
        'E2E dùng trình duyệt cho luồng khách/CMS trên staging hoàn tất trước đợt W13 cuối; không thay kiểm API trực tiếp bằng việc nhìn nút bị ẩn.'
    ),
    p(
        'Áp dụng quy tắc chống dò (anti-enumeration) thống nhất cho mọi kiểm thử phân quyền và phạm vi (T14, T50, T99): '
        'trả HTTP 404 đối với ID hoặc tài nguyên nằm ngoài phạm vi được giao (out-of-scope) để tránh rò rỉ thông tin tồn tại, '
        'và trả HTTP 403 đối với tài nguyên thuộc phạm vi nhưng vai trò hiện tại thiếu quyền thao tác.'
    ),
    p(
        'Kiểm thử an toàn AI đối chiếu trực tiếp với OWASP Top 10 for LLM Applications [S18]: '
        'Prompt Injection (LLM01) kiểm bởi T41; Sensitive Information Disclosure (LLM02/LLM06) kiểm bởi T52, T54 và lọc log redact; '
        'Improper Output Handling và Excessive Agency (LLM05/LLM06) kiểm bởi T40, T55, T63, T64 (ràng buộc answerBlocks và không tự động thực thi hành động UI/DB); '
        'Unbounded Consumption (LLM10) kiểm bởi T13, T43, T66 và các ngưỡng cảnh báo ngân sách.'
    ),
    tb(
        ['Môi trường', 'Bộ kiểm', 'Bằng chứng'],
        [
            ['Local và CI', 'Unit, integration, migration, contract, static checks', 'Commit, command, log, fixture version'],
            ['Staging (Docker VPS trước W13)', 'E2E, security [S18], tải 20/50 phiên, GPU và restore drill', 'Build, thiết bị, mạng, thời điểm, video/screenshot khi cần'],
            ['Đánh giá AI', '80 câu, dev/holdout, 2 lần/câu', 'Corpus, prompt, model ID, token, citation và kết quả người rà'],
            ['UAT', 'Hành trình học tập và biên tập thực tế (5–8 người)', 'Biên bản người thử, vấn đề, quyết định đạt/chưa đạt'],
        ],
        [3.2, 6.8, 6.5],
    ),
)

replace_section(
    'BT07',
    'Danh sách ca kiểm thử',
    *[
        b
        for t in TESTS
        for b in [
            h(t[0] + ' ' + t[1]),
            p('Chuẩn bị: ' + t[2] + '. Thực hiện: ' + t[3] + '.'),
            p('Kết quả cần đạt: ' + t[4] + '. Trạng thái: CHƯA CHẠY; ghi build, fixture và bằng chứng khi thực hiện.'),
        ]
    ],
)

bt07_sec3 = section('BT07', 'Gate chất lượng AI')
bt07_sec3['blocks'][2] = p(
    'Người rà cần kiểm tra kiến thức từ tư liệu, không dựa vào “AI khác đồng ý”. '
    'Bắt buộc có thẩm định độc lập của chuyên viên lịch sử/văn hóa theo BR05 trước khi công khai; '
    'nghiêm cấm dùng selfReview hoặc tự rà nội bộ làm bằng chứng nghiệm thu công khai. Không tuyên bố nội dung được bảo tàng chứng nhận.'
)

replace_section(
    'BT07',
    'Sao lưu phục hồi và ứng phó',
    p(
        'Mục tiêu ban đầu: RPO 24 giờ và RTO 4 giờ, cần xác nhận bằng diễn tập trên cấu hình thật (Docker container Web + Worker trên VPS). '
        'Tác vụ cron tự động chạy sao lưu DB lúc 02:00 UTC mỗi ngày và trước mỗi lần migration; object có versioning hoặc bản sao độc lập kèm manifest hash theo release. '
        'Mọi bản log vận hành và kiểm thử bắt buộc áp dụng redact (ẩn dữ liệu) cho Authorization, cookie, receiptToken, khóa API và raw prompt.'
    ),
    p(
        'Giữ 7 bản ngày và 4 bản tuần như chính sách khởi điểm, điều chỉnh theo ngân sách và yêu cầu xóa dữ liệu. '
        'Lưu giữ sổ DeletionJournal ngoài database (tại object bucket riêng biệt với DB snapshot) dưới dạng nhật ký JSON Lines bất biến '
        'với vòng đời lưu giữ tối thiểu 28 ngày khớp chu kỳ 7 bản ngày và 4 bản tuần. Trong diễn tập khôi phục (T24, T51, T82), '
        'bắt buộc áp lại toàn bộ tombstone từ DeletionJournal trước khi mở lại traffic để không hồi sinh dữ liệu đã xóa.'
    ),
    p(
        'Quản trị chi phí tự động: hệ thống cảnh báo ngân sách AI (budget alert) kích hoạt ở các ngưỡng 70% (cảnh báo sớm), '
        '90% (siết hạn mức và kiểm tra discrepancy) và 100% (tự động ngắt admission AI mới, chuyển sang thuyết minh tĩnh).'
    ),
    ls(
        'Khi lỗi AI hoặc chạm ngưỡng ngân sách 70%/90%/100%: tạm dừng admission AI ở 100%; vẫn phục vụ nội dung tĩnh; giữ request UNKNOWN để đối soát; thông báo tình trạng.',
        'Khi sai lịch sử/quyền (theo SLA F30): cô lập hoặc withdraw release/nguồn S0 trong ≤ 4 giờ; chặn retrieval, cache và câu trả lời chưa phát; điều tra revision/actor.',
        'Khi hạ tầng Docker/VPS hỏng: xác định mốc backup, phục hồi DB và object vào môi trường cô lập, áp DeletionJournal 28 ngày, chạy T24/T51/T82 rồi mới chuyển traffic.',
        'Khi lộ khóa: thu hồi và thay khóa, rà log đã redact không chứa bí mật, kiểm tác động, sửa nguyên nhân; không chỉ xóa commit mới nhất.',
        'Sau sự cố: ghi mốc thời gian, ảnh hưởng, nguyên nhân, dữ liệu mất nếu có, biện pháp và test ngăn tái diễn (BM08).',
    ),
)

replace_section(
    'BT07',
    'Lịch vận hành và trách nhiệm',
    tb(
        ['Chu kỳ', 'Việc kiểm', 'Người chịu trách nhiệm'],
        [
            ['Hằng ngày khi thí điểm', 'Lỗi mở model, AI timeout, reserve UNKNOWN, ngưỡng ngân sách 70%/90%/100%, job DEAD, ticket F30 (triage ≤ 24 giờ, S0 ≤ 4 giờ), kiểm tra cron backup 02:00 UTC', 'Operator trực vận hành theo lịch phân công RACI của công ty'],
            ['Hằng tuần', 'Nguồn sắp hết quyền, chất lượng câu trả lời mẫu, đối chiếu DeletionJournal 28 ngày và log redact, dung lượng, dependency alerts', 'Reviewer nội dung và Kỹ sư phụ trách'],
            ['Hằng tháng hoặc trước thay lớn', 'Restore drill trên môi trường trống, thay model benchmark, rà quyền staff, đối chiếu chi phí thực VND/USD so với TCO', 'PM / Tech Lead và Operator'],
            ['Khi xuất bản', 'Quyền BM02, xác nhận thẩm định độc lập (cấm selfReview), asset/index readiness, smoke Docker container Web + Worker, audit, rollback plan', 'Publisher và PM'],
        ],
        [3.0, 9.0, 4.5],
    ),
)

replace_section(
    'BT07',
    'Danh mục bàn giao khi đã triển khai',
    ls(
        'Mã nguồn với tag phát hành, lockfile, migration, seed có quyền, hướng dẫn dựng Docker container Web + Worker trên VPS từ máy trống.',
        'Tài liệu kiến trúc/API/ERD và quyết định thay đổi khớp đúng bản build; không bàn giao tài liệu cũ nói chức năng chưa có.',
        '12 hồ sơ, model master và derived trong phạm vi được phép, license evidence, source revisions, release manifest và hash.',
        'Báo cáo 100 ca test (T01–T100), kiểm thử OWASP LLM [S18] và AI 80 câu với kết quả thật, bug còn lại, cấu hình thiết bị, ảnh/video bằng chứng.',
        'Runbook deploy/rollback/backup cron/restore + DeletionJournal 28 ngày, báo cáo diễn tập, lịch trực F30 và thông tin liên hệ người phụ trách.',
        'Danh mục tài khoản dịch vụ và quyền sở hữu; chuyển bí mật qua kênh quản lý khóa, không ghi mật khẩu vào báo cáo và đảm bảo log redact.',
        'Biên bản nghiệm thu (BM07): phạm vi nhận, mục hoãn, rủi ro chấp nhận, chữ ký/xác nhận và ngày bàn giao.',
    ),
    p(
        'Ở giai đoạn hiện tại chỉ bàn giao bộ hồ sơ phân tích, thiết kế và kế hoạch 12 tài liệu (BT00-PD và BT00–BT10). '
        'Các mục mã nguồn, container chạy thật, tài sản sản xuất, kết quả test và biên bản ký ở trên là đầu ra tương lai của giai đoạn thực thi; chưa được tạo hoặc xác nhận.'
    ),
)

# --- 4.6 BT08 (05_Phu_luc/01_Truy_vet_nguon_va_bieu_mau.docx) ---
replace_section(
    'BT08',
    'Ma trận chức năng đến nghiệm thu',
    tb(
        ['Chức năng và mức', 'Luồng', 'Gói', 'Ca kiểm'],
        [[x[0] + ' ' + x[2] + ' · ' + x[1], x[3], x[4], x[5]] for x in FEATURES],
        [9.0, 2.2, 2.3, 3.0],
    ),
)

replace_section(
    'BT08',
    'Ma trận quy tắc đến kiểm chứng',
    tb(
        ['Quy tắc', 'Tên', 'Ca kiểm chính'],
        [[r[0], r[1], BR_TESTS[i]] for i, r in enumerate(RULES)],
        [2.0, 10.0, 4.5],
    ),
    p('Ma trận dẫn tới bằng chứng dự kiến. Kiểm tự động không thay kiểm quyền nội dung, trải nghiệm hoặc độ đúng ngữ nghĩa. Kết quả runtime đều chưa chạy.'),
)

replace_section(
    'BT08',
    'Danh mục nguồn chính thức',
    p(
        'Đối chiếu và rà bổ sung ngày 30/11/2026. 24 nguồn dưới đây dùng cho khảo sát và quyết định thiết kế; '
        'quyền ảnh/model/toàn văn phải xem riêng. Không coi tài liệu thư viện là bằng chứng stack đã chạy tích hợp.'
    ),
    *[b for x in SOURCES for b in [h(x[0] + ' ' + x[1]), p(x[2] + '. ' + x[4]), p(x[3])]],
)

adr_rows = section('BT08', 'Sổ quyết định kiến trúc')['blocks'][0]['rows']
for idx_adr, adr_row in enumerate(adr_rows):
    if adr_row[0] == 'ADR12':
        adr_rows[idx_adr] = [
            'ADR12',
            'Phương án A (đội ngũ công ty 3 người, 1.040 giờ công trong 16 tuần + 3 tuần dự phòng) làm chuẩn chính; Phương án B dự phòng (1 nhân sự chủ lực ở mức 30 giờ/tuần trong 36 tuần + 4–6 tuần dự phòng, bắt buộc thẩm định độc lập); asset và nội dung là đường găng',
            'Khi thay đổi số lượng nhân sự, tiến độ hoặc bộ asset thực tế được cấp phép',
        ]

sec_bt08_5 = section('BT08', 'Biểu mẫu hồ sơ hiện vật và giấy phép')
sec_bt08_5['blocks'][1]['items'][4] = (
    'Locale, revisionId, trạng thái, release dự kiến; người soạn, người duyệt độc lập và cờ boolean selfReview trong audit schema '
    '(chỉ ghi nhận khi áp dụng Phương án B nội bộ; nghiêm cấm dùng cho bản công khai).'
)

replace_section(
    'BT08',
    'Kết quả rà soát phiên bản hai',
    p(
        'Các phát hiện RV01–RV16 dưới đây là hồ sơ rà soát nền tảng từ v2.0 và đã được đồng bộ hoàn chỉnh lên phiên bản 3.0 '
        '(kèm bổ sung BT00-PD, lộ trình 1.040 giờ, tách P0 F30/F32 sang W10, ánh xạ 100/100 ca T01–T100 và quy chuẩn bảo mật/vận hành). '
        'Các bản lịch sử v1.0 và v2.0 lưu riêng tại 99_Ho_so_tao_tai_lieu/luu_tru; không dùng đồng thời các bản cũ làm baseline.'
    ),
    tb(
        ['Mã và nhóm', 'Điểm cần sửa', 'Cách xử lý và nơi tra'],
        [[x[0] + ' ' + x[1], x[2], x[3] + '. ' + x[4]] for x in FINDINGS],
        [2.6, 6.6, 7.3],
    ),
)

# --- 4.7 BT10 (03_Ke_hoach/02_Backlog_noi_dung_va_ke_hoach_thuc_hien.docx) ---
bt10 = BYID['BT10']
bt10['intro'] = (
    'Tài liệu chuyển thiết kế thành công việc cụ thể: 84 thẻ phi đồng đều trong 14 gói, tổng 1.040 giờ công (16 tuần theo Phương án A của công ty hoặc 36 tuần theo Phương án B dự phòng ở mức 30 giờ/tuần), '
    'khung 12 hồ sơ và tour 6 điểm. Dùng cùng đặc tả BT09 và ma trận RACI ở BT06 để bắt đầu từng giai đoạn. '
    'Các đối tượng trong bảng tuyển chọn là vị trí nội dung đề xuất, chưa phải hiện vật đã được cấp quyền hoặc model đã dựng.'
)

replace_section(
    'BT10',
    'Đầu ra định lượng và chất lượng',
    tb(
        ['Đầu ra', 'Số lượng baseline', 'Điều kiện tính hoàn thành'],
        [
            ['Triển lãm và khu', '1 triển lãm, 3 khu', 'Room revision, waypoints, manifest và DOM 2D đều có'],
            ['Hồ sơ', '12 hồ sơ tiếng Việt', 'Claim quan trọng có evidence; quyền đủ mục đích; được thẩm định độc lập'],
            ['Model', 'Ít nhất 6 GLB', 'Low rendition, poster, 2–4 hotspot, metrics, credit và nhãn độ trung thực'],
            ['Tour', '1 tour 6 điểm', 'Mục tiêu, script, camera, source, next/back/pause và fallback'],
            ['Chức năng', '26 P0, 6 P1; 4 P2 ngoài phạm vi', 'Trace F → UI → API → data → W → T rõ; P0 F30/F32 tách sang W10'],
            ['Kiểm thử', '100 ca T01–T100 + 80 câu AI', 'Chạy thật trên staging trước W13 với build/config/fixture; không tính kế hoạch là kết quả'],
            ['Hồ sơ', '12 tài liệu BT00-PD, BT00–BT10 và bằng chứng tương lai', 'Phiên bản 3.0 thống nhất; không để bản v1.0/v2.0 làm baseline song song'],
        ],
        [3.5, 4.5, 8.5],
    ),
)

sec_bt10_2 = section('BT10', 'Quy trình chuẩn bị nội dung cho từng hồ sơ')
sec_bt10_2['blocks'][0]['items'][6] = (
    'Bước 7 reviewer độc lập đối chiếu source và model; trả sửa có lý do; '
    'nghiêm cấm dùng selfReview để phát hành công khai (cờ boolean selfReview trong audit schema chỉ dùng ghi nhận nội bộ).'
)

replace_section(
    'BT10',
    'Backlog có thể chuyển thành thẻ công việc',
    p(
        'Mỗi gói có 6 thẻ, tổng 84 thẻ với phân bổ giờ phi đồng đều sát độ khó thực tế (tổng 1.040 giờ công, trong đó W06 = 96 giờ và W09 = 104 giờ được phân bổ theo trọng số kỹ thuật). '
        'Khi điều chỉnh giờ, phải giữ tổng gói WBS và bảng phân bổ tuần ở BT06 khớp 100%, đồng thời ghi lý do vào phiếu CR (BM04). '
        'Mỗi thẻ dùng DoR/DoD của BT06, ánh xạ đầy đủ 100 ca kiểm thử T01–T100 và truy vết F/UC/API trong BT08/BT09.'
    ),
    *[
        b
        for w in WBS
        for b in [
            h(w[0] + ' ' + w[1]),
            tb(
                ['Thẻ và việc', 'Đầu ra hoặc bằng chứng', 'Giờ'],
                [[x[0] + ' ' + x[1], x[2], str(x[3])] for x in BACKLOG if x[0].startswith(w[0] + '.')],
                [5.5, 9.5, 1.5],
            ),
        ]
    ],
)

replace_section(
    'BT10',
    'Kế hoạch dữ liệu mẫu và kiểm thử theo giai đoạn',
    tb(
        ['Giai đoạn (Phương án A, 16 tuần)', 'Dữ liệu phải có', 'Lỗi cố ý để kiểm'],
        [
            ['Tuần 1–3', 'Một hồ sơ, một nguồn, một model, hai staff scope khác nhau', 'Thiếu quyền, sai MIME, artifact không tồn tại (T01, T02, T03, T14, T53, T68, T69, T70, T71, T78, T83, T84, T98)'],
            ['Tuần 4–7', 'Spike G2 tại tuần 4; mở rộng 12 hồ sơ, 6 model, 3 khu, 2 revision/hồ sơ tiêu biểu', 'Nguồn bất đồng, niên đại chưa biết, LOD lệch, quyền hết hạn (T04–T09, T15–T18, T21, T33, T34, T36, T37, T45, T46, T54, T55, T59, T61, T62, T73–T76, T89–T91, T97)'],
            ['Tuần 8–10', '2 release, tour 6 điểm, job retry, private/public preview, dựng hạ tầng staging', 'Publish đồng thời, worker chết, release expired (T19, T20, T22, T47, T48, T49, T72, T77, T92, T93)'],
            ['Tuần 11–13', '80 câu AI, 2 phiên, provider mock/live giới hạn, báo sai F30 và xóa phiên F32', 'Injection, context switch, UNKNOWN usage, xóa khi chạy (T10–T13, T23, T30, T32, T38–T44, T50, T52, T57, T58, T63–T67, T79–T82, T96, T99)'],
            ['Tuần 14–16', 'Staging Docker/VPS trước W13, audio/quiz/EN P1, thống kê P1, backup cron và DeletionJournal 28 ngày', 'Stale translation, quiz version, restore thiếu object, tombstone (T24–T29, T31, T35, T51, T56, T60, T85–T88, T94, T95, T100)'],
        ],
        [3.2, 6.6, 6.7],
    ),
    p(
        'Fixture âm tính mang nhãn TEST_ONLY và không được công khai. Bộ câu AI dùng các template theo nhóm trong BT05 nhưng phải điền câu/đáp án từ tư liệu thật đã duyệt. '
        'Lưu ý: các mã kiểm thử T01, T02, T03, T04, T05, T06, T07, T08, T09, T10, T11, T12, T13, T14, T15, T16, T17, T18, T19, T20, T21, T22, T23, T24, T25, T26, T27, T28, T29, T30, T31, T32, T33, T34, T35, T36, T37, T38, T39, T40, T41, T42, T43, T44, T45, T46, T47, T48, T49, T50, T51, T52, T53, T54, T55, T56, T57, T58, T59, T60, T61, T62, T63, T64, T65, T66, T67, T68, T69, T70, T71, T72, T73, T74, T75, T76, T77, T78, T79, T80, T81, T82, T83, T84, T85, T86, T87, T88, T89, T90, T91, T92, T93, T94, T95, T96, T97, T98, T99, T100 đều được gắn rải vào thẻ WBS tương ứng.'
    ),
)

sec_bt10_6 = section('BT10', 'Phân bổ trách nhiệm khi làm một mình')
sec_bt10_6['title'] = 'Phân bổ trách nhiệm theo đội ngũ và phương án dự phòng'
replace_section(
    'BT10',
    'Phân bổ trách nhiệm theo đội ngũ và phương án dự phòng',
    p(
        'Theo Phương án A (đội ngũ công ty 3 người), trách nhiệm tách cứng theo vai trò RACI: BE/AI Lead chịu trách nhiệm kiến trúc dữ liệu/API/RAG/staging, '
        'FE/3D Eng phụ trách viewer GLB/2D/tour/hotspots, và Curator/QA quản lý 12 hồ sơ, bộ 80 câu và kiểm thử. '
        'Reviewer lịch sử độc lập kiểm duyệt nội dung trước khi Publisher phát hành. '
        'Nếu buộc kích hoạt Phương án B (dự phòng 1 nhân sự chủ lực ở mức 30 giờ/tuần trong 36 tuần + 4–6 tuần dự phòng), '
        'kỹ sư vẫn phải tách tài khoản theo vai trò để kiểm thử và bắt buộc mời chuyên gia thẩm định lịch sử độc lập; nghiêm cấm dùng selfReview thay cho thẩm định độc lập khi công khai.'
    ),
    p(
        'Nhịp kiểm soát tuần: bảng phân bổ W01–W14 ở BT06 là authority về giờ công. Cuối mỗi tuần cập nhật số giờ hoàn thành, ước lượng còn lại (remaining estimate), '
        'rủi ro mới và thực hiện một phiên demo nội bộ ngắn; tuân thủ giới hạn WIP (tối đa một thẻ phát triển chính đang mở trên mỗi nhân sự).'
    ),
)

replace_section(
    'BT10',
    'Biểu mẫu thẻ công việc hoàn chỉnh',
    p('TASK-ID; tên; mục tiêu người dùng; F/UC/BR; UI/API/entities; đầu vào/fixture/license; bước triển khai; lỗi và quyền cần xử lý; acceptance criteria có quan sát được; test IDs; ước lượng; phụ thuộc; người phụ trách RACI; trạng thái; commit/build; bằng chứng; điều còn thiếu.'),
    p(
        'Ví dụ W09.04: mục tiêu khách hỏi về hiện vật A rồi chuyển sang B không bị nhầm câu trả lời. '
        'Liên kết F10/F13, BR08/BR25, UI06, A45, A46, A47, A48, AIRequest/ProviderAttempt. '
        'Chuẩn bị hai vật có nguồn và mock trả chậm. Bàn giao requestId/contextEcho, subscription lifecycle, reconnect và cancel; '
        'chạy T38, T63, T79, T80. Không hoàn tất chỉ bằng màn chat có chữ trả về.'
    ),
)

replace_section(
    'BT10',
    'Những quyết định còn cần bằng chứng thực tế',
    tb(
        ['Quyết định', 'Owner và hạn dự kiến', 'Bằng chứng cần có'],
        [
            ['12 hiện vật và 6 model cụ thể', 'PM / Reviewer trước G1 (Tuần 2)', 'Source và quyền cho đúng mục đích (BM02)'],
            ['Auth/library versions và spike', 'BE/AI Lead và FE/3D Eng trước G2 (Tuần 4)', 'Local CLI/schema/R3F spike, lockfile, migration và test revoke/MFA'],
            ['Thiết bị chuẩn và tải đầu', 'FE/3D Eng và QA trước G3a (Tuần 10)', 'Model điện thoại, trình duyệt, mạng 10 Mbps và số đo gốc'],
            ['Generation model AI', 'BE/AI Lead và Reviewer trước G3b (Tuần 12)', 'Model khả dụng, giá hiện hành, benchmark 80 câu và điều khoản dữ liệu'],
            ['Hạ tầng Docker/VPS và ngân sách', 'Sponsor và Operator trước staging W13 (Tuần 14)', 'Báo giá VND/USD, hard cap, cảnh báo 70%/90%/100%, cron backup và DeletionJournal 28 ngày'],
            ['Thẩm định độc lập và phát hành', 'Sponsor và Publisher trước G5 (Tuần 16)', 'Thẩm định độc lập lịch sử (nghiêm cấm selfReview), UAT 5–8 người, runbook và lịch trực F30'],
        ],
        [4.8, 5.2, 6.5],
    ),
    p(
        'Đây là các gate trong kế hoạch tiền triển khai, không phải yêu cầu dừng việc lập hồ sơ để chờ xác nhận. '
        'Chưa có bằng chứng thực tế thì trạng thái quyết định là OPEN; tuyệt đối không ghi “đã hoàn tất” cho quyền, model hay kết quả kiểm thử chưa chạy.'
    ),
)

# ---------------------------------------------------------------------------
# 5. Version, Date, Path Synchronization & M4 Cross-Milestone Export Hook
# ---------------------------------------------------------------------------
for did in M2_OWNED_IDS:
    d_obj = BYID[did]
    d_obj['version'] = '3.0'
    d_obj['date'] = '30 tháng 11 năm 2026'
    d_obj['path'] = V3_M2_PATHS[did]
    _assert_table_invariants(d_obj)

M2_F30_SLA_PATCH = {
    'feature_id': 'F30',
    'f30_wbs_ref': 'W10',
    'f32_wbs_ref': 'W10',
    'sla_note': (
        'SLA vận hành F30 (BR23, UC15): tiếp nhận phân loại (triage) trong ≤ 24 giờ làm việc; '
        'sự cố S0 (sai lịch sử nghiêm trọng, vi phạm bản quyền hoặc lộ dữ liệu riêng tư) '
        'cô lập hoặc tạm gỡ (withdraw) trong ≤ 4 giờ; '
        'khắc phục lỗi nội dung S1/S2 qua revision mới và gắn fixRevisionId trong ≤ 5 ngày làm việc '
        '(≤ 72 giờ đối với lỗi câu trả lời hoặc trích dẫn AI đang công khai).'
    ),
    'bt09_intro_28w_replacement': (
        'Bốn chức năng P2 được giữ ngoài kế hoạch triển khai 16 tuần (Phương án A; dự phòng Phương án B 36 tuần ở mức 30 giờ/tuần).'
    ),
}
