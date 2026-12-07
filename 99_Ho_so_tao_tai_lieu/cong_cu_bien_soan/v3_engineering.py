# This module revises M3 engineering report data only. It is not museum application code.
import re

BYID = {d['id']: d for d in DOCS}

def _norm_title(title):
    return ' '.join(re.sub(r'[–—:/→]', ' ', title).split())

def section(did, title):
    secs = BYID[did]['sections']
    for x in secs:
        if x['title'] == title:
            return x
    nt = _norm_title(title)
    for x in secs:
        if _norm_title(x['title']) == nt:
            return x
    raise KeyError((did, title))

def replace_section(did, title, *blocks):
    section(did, title)['blocks'] = list(blocks)

def add_section(did, title, *blocks):
    nt = _norm_title(title)
    for x in BYID[did]['sections']:
        if x['title'] == title or _norm_title(x['title']) == nt:
            x['blocks'] = list(blocks)
            return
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

def _tb(headers, rows, widths):
    assert len(widths) == len(headers), (headers, widths)
    assert abs(sum(widths) - 16.5) < 0.1, (sum(widths), widths)
    for row in rows:
        assert len(row) == len(headers), (headers, row)
    return tb(headers, rows, widths)

# ============================================================================
# 1. REFRAMING, DATE, S22 & POLISH CLEANUPS (BT03, BT04, BT05, BT09)
# ============================================================================
BT03_REFRAME = [
    ('không biến đồ án thành giao diện tối khó đọc', 'không biến giao diện nền tảng bảo tàng thành màn hình tối khó đọc'),
    ('không cam kết một người sẽ quét hiện vật trong bảo tàng', 'không cam kết nhân sự dự án tự quét hiện vật trong bảo tàng'),
    ('Ưu tiên 1–5 MB; trần 8 MB bản nhẹ', 'Model đầu ưu tiên ≤3 MB; tổng tải ban đầu ≤5 MB. Bản chi tiết tải sau ≤8 MB'),
    ('Không ghi đè URL cũ; lưu master ngoài public bucket', 'Không ghi đè URL cũ; master và bản phân phối ở origin private; cấp URL sau kiểm quyền'),
    ('KTX 2', 'KTX2'),
    ('44× 44', '44×44'),
]
BYID['BT03'].update(replace_text(BYID['BT03'], BT03_REFRAME))

BT04_REFRAME = [
    (
        'Thiết kế ưu tiên một người có thể phát triển, triển khai và giải thích được toàn bộ hệ thống.',
        'Thiết kế modular monolith có ranh giới nghiệp vụ rõ ràng, tối ưu cho đội ngũ phát triển của công ty (Phương án A) và vẫn khả thi khi vận hành thu gọn theo Phương án B.'
    ),
    ('giảm số lớp với một người', 'giảm độ phức tạp lớp trung gian cho đội ngũ phát triển'),
    (
        'Spring Boot của UTECoffe vẫn phù hợp cho backend doanh nghiệp, nhưng không phải yêu cầu của đề tài mới. Không ép mang JSP hoặc SiteMesh vào canvas React.',
        'Các stack backend doanh nghiệp tách rời (như Spring Boot hay server template JSP/SiteMesh) phù hợp hệ thống ERP truyền thống nhưng không tối ưu cho bài toán Bảo Tàng 3D tích hợp chặt React/R3F và SSR.'
    ),
    ('27/11/2026', '30/11/2026'),
    ('[S21–S23]', '[S21, S22, S23]'),
]
BYID['BT04'].update(replace_text(BYID['BT04'], BT04_REFRAME))

# Ensure BT05 keeps answerBlocks directly (never relying on polish_text.py:21)
BYID['BT05'].update(replace_text(BYID['BT05'], [
    ('Output có citedChunkIds', 'answerBlocks gắn nguồn theo khối'),
    ('24giờ', '24 giờ'),
]))

# ============================================================================
# 2. BT03 UPDATES: C11/B13, C12/B12, B14, C07/B05
# ============================================================================
replace_section(
    'BT03',
    'Ngân sách hiệu năng đề xuất',
    p(
        'Các số dưới đây là ngưỡng thiết kế ban đầu, chưa phải kết quả đo. Đo riêng dung lượng tải nén, '
        'thời gian giải mã WASM, độ phức tạp render và bộ nhớ GPU. GLB nén nhỏ không bảo đảm render nhanh [S11]. '
        'WebGLRenderer dùng WebGL 2 [S07]; hỗ trợ trình duyệt của Next.js không đồng nghĩa GPU đủ khả năng chạy phòng 3D.'
    ),
    _tb(
        ['Chỉ tiêu', 'Mức nhẹ ban đầu', 'Cách kiểm'],
        [
            ['Model hiện vật', 'Model đầu ưu tiên ≤3 MB; tổng tải ban đầu ≤5 MB. Bản chi tiết tải sau ≤8 MB', 'Báo cáo bytes sau export (bản LOW ≤3 MB, bản HIGH ≤8 MB tải theo yêu cầu); file vượt phải duyệt ngoại lệ'],
            ['Hình học đơn lẻ', 'LOW 20.000–50.000 tam giác; HIGH 50.000–80.000 tam giác/model', 'Đếm mesh, triangle và so sánh silhouette giữa LOW và HIGH'],
            ['Một phòng đang hoạt động', '≤ 300.000 tam giác (300k tris); ≤ 120 draw calls mục tiêu', 'Đo renderer.info tại góc nhìn đông hiện vật nhất; gồm room shell procedural và InstancedMesh bệ'],
            ['Texture và bộ nhớ', 'Bản LOW 1K (1024×1024) WebP; bản HIGH 2K (2048×2048) KTX2 BasisU', 'Kiểm số texture và VRAM ước tính; không đánh giá VRAM chỉ qua dung lượng file ảnh nén'],
            ['Tải vào tour', 'Tổng tải ban đầu ≤ 5 MB (focal model LOW ≤ 3 MB); tổng phòng tải dần ≤ 12 MB', 'Mạng 10 Mbps RTT 100 ms: ≤ 5 MB tốn ~4 giây truyền, còn ~4 giây parse/WASM decode/GPU upload'],
            ['Tương tác', 'Median ≥ 30 FPS; 95% frame ≤ 50 ms', 'Đo 60 giây trên máy chuẩn, ghi cả median FPS và p95 frame time'],
            ['Thời gian', 'Trang đọc LCP ≤ 2,5 giây; tương tác 3D ≤ 8 giây mục tiêu', 'Báo riêng desktop và điện thoại, 5 lần cache lạnh'],
            ['Mất ổn định', 'Không crash khi đổi phòng 20 lần', 'Theo dõi context loss, GPU resource và bộ nhớ sau GC hợp lý'],
        ],
        [4.2, 6.3, 6.0],
    ),
    p('Bảng phân rã ngân sách tải tương tác ban đầu (≤ 5 MB) và định dạng vỏ phòng trưng bày (room shell):'),
    _tb(
        ['Thành phần tải đầu', 'Định dạng và cơ chế', 'Ngưỡng tối đa'],
        [
            ['HTML + Manifest JSON + POSTER 2D', 'SSR HTML + A05 manifest + A07 POSTER (1280×960)', '≤ 0,4 MB'],
            ['Room shell (vỏ phòng 3 khu) + bệ trưng bày', 'Hình học procedural Three.js (≤ 12 draw calls) + 1 GLB bệ InstancedMesh (1 draw call)', '≤ 0,3 MB'],
            ['Bộ giải mã WASM', 'meshopt_decoder.wasm (~45 KB) + basis_transcoder.wasm (~180 KB) trong Web Worker', '≤ 0,3 MB'],
            ['Focal Model #1 (bản LOW)', 'Hiện vật trọng tâm đầu tiên (ví dụ HV01) nén EXT_meshopt_compression + WebP', '≤ 3,0 MB'],
            ['Buffer metadata, font và hotspot icons', 'Phông chữ, JSON hotspot set, UI icons và đệm an toàn', '≤ 1,0 MB'],
            ['Tổng tải ban đầu (First Interactive Payload)', 'Đo tới khi người dùng xoay được Focal Model #1; phần còn lại của phòng tải nối tiếp ≤ 12 MB', '≤ 5,0 MB'],
        ],
        [4.8, 8.7, 3.0],
    ),
    p(
        'Vỏ phòng trưng bày (room shell) dùng hình học procedural dựng trực tiếp trong Three.js (tường, vách ngăn, sàn, trần '
        'với texture lặp 512×512 WebP và lightmap nhẹ, ≤ 0,2 MB) thay cho một file GLB vỏ phòng nguyên khối nặng ở P0; các bệ '
        'trưng bày dùng chung một GLB qua InstancedMesh. Bản HIGH (≤ 8 MB) chỉ tải khi khách bấm mở xem chi tiết riêng. '
        'Không dùng service worker cache offline trong P0 vì làm phức tạp thu hồi và đồng bộ release.'
    ),
)

replace_section(
    'BT03',
    'Quy trình tạo và tiếp nhận mô hình',
    p(
        'Đầu vào ưu tiên model được đối tác cấp quyền hoặc tự dựng dựa trên tư liệu được phép dùng. '
        'Photogrammetry có thể là thử nghiệm P2; không cam kết nhân sự dự án tự quét hiện vật trong bảo tàng khi chưa được tiếp cận, '
        'ánh sáng hoặc giấy phép. Dựng minh họa phải ghi rõ và được rà về hình dáng, không điền chi tiết lịch sử giả.'
    ),
    _tb(
        ['Bước', 'Công việc', 'Đầu ra và gate'],
        [
            ['1 Quyền', 'Xác minh tác giả, chủ sở hữu, điều kiện sửa và phân phối', 'RightsRecord đủ bằng chứng, phạm vi, thời hạn'],
            ['2 Master', 'Nhận file gốc, đo đơn vị, trục, tỷ lệ, nguồn ảnh', 'Master bất biến với SHA256; không phục vụ trực tiếp'],
            ['3 Làm sạch', 'Blender: bỏ mesh rác, sửa normal, scale, origin, đặt tên node', 'File làm việc, nhật ký thay đổi, không mất chi tiết quan trọng'],
            ['4 Tối ưu LOD', 'Retopology/decimate có kiểm, UV, bake texture, vật liệu PBR', 'Xuất đủ bản LOW (1K, ≤ 3 MB) và HIGH (2K, ≤ 8 MB); so sánh góc nhìn cố định'],
            ['5 Export', 'GLB glTF 2.0, đơn vị mét, trục Y lên, kiểm tra extension allowlist [S28]', 'Không script, không URI ngoài tự do; từ chối mọi extension trong denylist'],
            ['6 Nén cố định', 'Bắt buộc EXT_meshopt_compression; texture WebP (EXT_texture_webp) cho LOW và KTX2 (KHR_texture_basisu) cho HIGH [S29]', 'Đóng gói meshopt_decoder.wasm và basis_transcoder.wasm trong app; đo thời gian giải mã WASM'],
            ['6b Sinh POSTER', 'Worker chạy job asset.poster qua Playwright + Headless Chromium + Three.js (hoặc Blender --background dự phòng) [S30]', 'PNG/WebP POSTER 1280×960 (≤ 250 KB); nếu lỗi hoặc lệch khung bắt buộc EDITOR upload POSTER thủ công qua UI17'],
            ['7 Hotspot', 'Đặt điểm local và ảnh mô tả, ghi assetVersion', 'Mỗi hotspot có nhãn DOM, tọa độ local và nguồn nội dung'],
            ['8 Duyệt', 'Kiểm quyền, hình dáng, chất liệu, độ trung thực, hiệu năng và POSTER', 'Chấp thuận của REVIEWER; READY kỹ thuật chưa đủ'],
            ['9 Phát hành', 'Upload object key có hash, đưa vào manifest release', 'Không ghi đè URL cũ; master và bản phân phối ở origin private; cấp URL sau kiểm quyền'],
        ],
        [2.3, 7.1, 7.1],
    ),
)

replace_section(
    'BT03',
    'Quy cách kỹ thuật asset',
    p(
        'Một đơn vị scene bằng một mét; trục Y hướng lên sau export. Origin đặt ở chân hoặc tâm được quy ước trong metadata. '
        'Model minh họa không có số đo kiểm chứng phải gắn scaleStatus = ILLUSTRATIVE và tắt thước đo thật. '
        'Không thay đổi scale để “vừa khung” mà mất thông tin: camera fit theo bounding box.'
    ),
    p(
        'Mỗi AssetVersion bắt buộc tạo ba rendition bất biến: LOW (20.000–50.000 tam giác, texture 1K WebP, ≤ 3 MB), '
        'HIGH (50.000–80.000 tam giác, texture 2K KTX2 BasisU, ≤ 8 MB, chỉ tải theo yêu cầu xem cận cảnh) và POSTER (ảnh tĩnh 1280×960 PNG/WebP ≤ 250 KB). '
        'Runtime nạp bộ giải mã WASM nội bộ tại apps/web/public/decoders/ (meshopt_decoder.wasm và basis_transcoder.wasm) chạy trong Web Worker với MIME application/wasm.'
    ),
    p(
        'Chuẩn nén và chính sách glTF extension (kiểm tra tự động tại worker A34 theo đặc tả [S28, S29]): '
        'chốt cố định EXT_meshopt_compression cho hình học, EXT_texture_webp (WebP) cho texture LOW và KHR_texture_basisu (KTX2) cho texture HIGH. '
        'Allowlist chỉ chấp nhận: EXT_meshopt_compression, EXT_texture_webp, KHR_texture_basisu, KHR_materials_unlit. '
        'Denylist (nghiêm cấm và từ chối ngay ở A34, không cho phép sử dụng): KHR_mesh_quantization (cấm dùng độc lập ngoài meshopt vì gây sai lệch tọa độ local hotspot và normal), '
        'KHR_materials_transmission (cấm ở P0 vì phát sinh extra screen-space refraction pass làm tụt FPS mobile), '
        'KHR_draco_mesh_compression (loại bỏ để tránh nạp song song hai decoder WASM), KHR_lights_punctual, MSFT_lod và mọi extension ngoài allowlist.'
    ),
    p(
        'Quy cách sinh ảnh POSTER tự động và dự phòng (asset.poster trên apps/worker) [S30]: sau khi A34 xác minh magic bytes và allowlist, '
        'worker mở GLB bản LOW bằng Playwright + Headless Chromium + Three.js (SwiftShader/WebGL2, timeout 60 giây, tối đa 2 retry; có thể dùng kịch bản Blender --background tương đương khi xử lý offline), '
        'căn tâm theo Box3, đặt camera góc azimuth 35 độ, elevation 20 độ, FOV 35 độ (hoặc cameraPreset gắn sẵn), chiếu sáng 3-point studio trung tính và chụp PNG 1280×960. '
        'Nếu render headless thất bại hoặc ảnh trắng/lệch ngưỡng phương sai pixel, hệ thống bắt buộc chuyển cờ yêu cầu EDITOR upload POSTER thủ công (PNG/WebP ≤ 1 MB) qua UI17 trước khi REVIEWER duyệt.'
    ),
    p(
        'AssetVersion lưu masterHash, derivedHash, triangleCount, drawCallsEstimate, textureCount, maxTextureSize, bytes, '
        'boundingBox, unitScale, scaleStatus, axis, exporterVersion, optimizerVersion, approvedExtensions và reviewer. '
        'Hotspot lưu nodePath, localPosition[3], normal[3], cameraPreset, imageAssetVersionId và labelRevisionId; không dùng tọa độ pixel trên màn hình.'
    ),
    p(
        'Chỉ chấp nhận GLB trong P0. Kiểm magic bytes, JSON schema và đường dẫn tài nguyên; từ chối URI mạng ngoài. '
        'Hạn upload demo 100 MB, hạn giải nén/giải mã theo tài nguyên worker, timeout 120 giây/job, 2 retry rồi DEAD. '
        'Tệp lỗi vẫn ở quarantine; không công bố vì uploader có role admin. Lưu đường dẫn theo exhibitionId/assetVersionId/hash; '
        'không dùng tệp .blend hoặc script Python nhúng trên server.'
    ),
)

replace_section(
    'BT03',
    'Tối ưu runtime và phục hồi',
    p(
        'Tách Canvas thành client boundary được tải động; HTML mô tả, tiêu đề, ảnh POSTER và nguồn được SSR phía server. '
        'Không truy cập window/WebGL khi SSR. Với ảnh POSTER trên UI01–UI03, endpoint A07 (POST /assets/{id}/access hoặc proxy giao diện công khai) '
        'cấp quyền truy cập POSTER trực tiếp cho SSR và khách ẩn danh mà không bắt buộc gọi POST /visitor-sessions trước; '
        'ngược lại, GLB bản LOW/HIGH và AUDIO vẫn bắt buộc cấp URL ký ngắn hạn (≤ 5 phút, no-store) sau kiểm release và quyền, còn MASTER luôn khóa private.'
    ),
    p(
        'Dùng InstancedMesh cho toàn bộ bệ trưng bày lặp (1 draw call) và room shell procedural cho tường/sàn/trần (≤ 12 draw calls), '
        'ánh sáng baked khi phù hợp, hạn chế bóng động và postprocessing. Chế độ nhẹ hạ pixel ratio về 1–1,5, giữ bản LOW và tắt hiệu ứng; '
        'không tự giảm chi tiết khiến hotspot lệch. Cache loader theo hash, quản lý refcount và dispose geometry/material/texture khi rời [S08].'
    ),
    p(
        'Khi mất WebGL context, dừng vòng render, thông báo, giữ camera/selection bằng state nhẹ rồi thử khởi tạo lại một lần. '
        'Nếu tiếp tục lỗi, dùng chế độ 2D. Đổi tab ẩn dừng render không cần thiết. Mọi texture, GLB và file WASM (meshopt_decoder.wasm, basis_transcoder.wasm) '
        'phải cấu hình CORS, MIME application/wasm và header cache phù hợp.'
    ),
)

replace_section(
    'BT03',
    'Hợp đồng scene LOD và khả năng tiếp cận',
    p(
        'Mỗi ScenePlacement có placementId, artifactRevisionId, assetVersionId, position[3], quaternion[4], scale[3], cameraPresetId và order. '
        'Tất cả số phải hữu hạn; quaternion chuẩn hóa; scale dương; đơn vị mét. P0 không animation, morph hoặc rig; tránh thay topology khiến hotspot lệch. '
        'Vỏ phòng trưng bày (room shell) dùng hình học procedural kết hợp một GLB bệ InstancedMesh (~0,3 MB tổng cộng); '
        'RoomRevision chứa bounds AABB/OBB, locale, waypoint graph và manifest asset. Preview kiểm đường camera không xuyên tường theo bounds, không cần physics engine.'
    ),
    p(
        'Mỗi AssetVersion gồm hai LOD hình học tách bạch: LOW (≤ 3 MB, 1K WebP) cho tải phòng và di động, và HIGH (≤ 8 MB, 2K KTX2) khi mở xem chi tiết desktop. '
        'Hai bản LOW và HIGH phải giữ cùng đơn vị, pivot và transform; hotspot có mapping theo LOD hoặc nodePath ổn định được kiểm trước READY. '
        'Nén hình học cố định bằng EXT_meshopt_compression với meshopt_decoder.wasm và texture KTX2 dùng basis_transcoder.wasm; '
        'loại bỏ hoàn toàn KHR_draco_mesh_compression, KHR_mesh_quantization và KHR_materials_transmission khỏi pipeline.'
    ),
    p(
        'Mục tiêu WCAG 2.2 AA cho luồng chính [S19]: contrast chữ thường ≥4,5:1, chữ lớn ≥3:1; focus không bị sheet che; nhãn DOM cho mọi điều khiển; '
        'không chỉ dùng màu; nút cảm ứng thiết kế 44×44 CSS px khi có thể. 44 px là lựa chọn thiết kế dễ chạm, không trình bày là ngưỡng tối thiểu duy nhất của WCAG AA. '
        'Kiểm zoom 200%, reflow màn nhỏ, screen reader, phụ đề/transcript và reduced motion.'
    ),
    p(
        'P0 dùng origin private. POSTER được A07 cấp cho SSR/ẩn danh UI01–UI03 không cần visitor session; tài nguyên GLB/AUDIO cấp URL ký TTL tối đa 5 phút '
        'với response no-store sau kiểm release/rights; MASTER không bao giờ cấp cho khách. Tệp đã tải không thể thu hồi tuyệt đối. Chi tiết tại BT04.'
    ),
)

# ============================================================================
# 3. DATA_GROUPS & BT04 UPDATES (C04-C10, C12, C13, B01, B06, B09-B11, B15, B17)
# ============================================================================
def _set_dg(entity_name, new_tuple):
    for i, row in enumerate(DATA_GROUPS):
        if row[1] == entity_name:
            DATA_GROUPS[i] = new_tuple
            return i
    raise KeyError(entity_name)

_set_dg('Artifact', (
    'Catalog', 'Artifact',
    'id uuid PK, exhibitionId FK, stableCode text, slug text, archivedAt nullable',
    'Unique (exhibitionId, stableCode) và unique (exhibitionId, slug); hỗ trợ tra cứu công khai qua {idOrSlug}; archive không xóa revision.'
))
_set_dg('ArtifactRevision', (
    'Catalog', 'ArtifactRevision',
    'id PK, artifactId FK, revisionNo int, locale enum, title text, summary text, body text, periodLabel, startYear/endYear nullable, fidelityType enum (SCAN|RECONSTRUCTION|ILLUSTRATION), assumptions text nullable, repository text nullable, collectionCode text nullable, credit text nullable, suggestedQuestions JSONB, dimensionsNote text nullable, dimensionsVerified boolean, status, contentHash',
    'Unique (artifactId, locale, revisionNo); start≤end khi đủ; calendarConvention + uncertainty; approved bất biến; minh họa ghi rõ assumptions.'
))
_set_dg('Room / RoomRevision', (
    'Catalog', 'Room / RoomRevision',
    'roomId, exhibitionId, stableCode; revisionId, locale enum, title, bounds JSON, waypointRevisionId, contentHash',
    'Identity khác snapshot; RoomRevision phân biệt theo locale và được release ghim; bounds schema finite numbers.'
))
_set_dg('ScenePlacement', (
    'Catalog', 'ScenePlacement',
    'id PK, roomRevisionId FK, artifactRevisionId FK, assetVersionId FK, cameraPresetId uuid FK nullable, transform JSON, order int',
    'Unique (roomRevisionId, order); cùng exhibition; cameraPresetId tham chiếu CameraPreset hợp lệ cùng ngữ cảnh; transform position/quaternion/scale finite.'
))

# C06: Split CameraPreset / Waypoint into two distinct rows (idempotent)
_cp_wp_rows = [
    (
        'Catalog', 'CameraPreset',
        'id uuid PK, roomRevisionId uuid FK nullable, assetVersionId uuid FK nullable, name text, position[3], target[3], fov float, limits JSON',
        'Đúng một parent (roomRevisionId XOR assetVersionId); không NaN/Inf; không nhận code camera từ client.'
    ),
    (
        'Catalog', 'Waypoint',
        'id uuid PK, roomRevisionId uuid FK, code text, position[3], target[3], adjacencyIds JSONB, order int',
        'Thuộc RoomRevision; adjacencyIds cùng roomRevision và nằm trong bounds phòng; không NaN/Inf.'
    ),
]
if any(row[1] == 'CameraPreset / Waypoint' for row in DATA_GROUPS):
    split_idx = next(i for i, row in enumerate(DATA_GROUPS) if row[1] == 'CameraPreset / Waypoint')
    DATA_GROUPS[split_idx:split_idx + 1] = _cp_wp_rows
else:
    _set_dg('CameraPreset', _cp_wp_rows[0])
    _set_dg('Waypoint', _cp_wp_rows[1])

_set_dg('RightsRecord / RightsGrant', (
    'Sources', 'RightsRecord / RightsGrant',
    'recordId, subjectType, subjectId, evidenceKey, reviewer, reviewDueAt timestamptz nullable, status; purpose enum, allowed, validFrom, validUntil',
    'Mục đích display/distribute/modify/embed/sendToProvider/audio; reviewDueAt nhắc rà định kỳ; liên kết chủ thể qua bảng nối có FK.'
))
_set_dg('Asset / AssetVersion', (
    'Assets', 'Asset / AssetVersion',
    'assetId, exhibitionId, kind; versionId, masterKey, masterHash, rightsId FK, scaleStatus enum (VERIFIED_METRIC|ILLUSTRATIVE), bounds JSONB, unitScale numeric, status, metrics JSON',
    'Asset thuộc exhibition; scaleStatus=ILLUSTRATIVE tắt thước đo thật; không ép một asset chỉ gắn một artifact.'
))
_set_dg('HotspotSetRevision / Hotspot', (
    'Assets', 'HotspotSetRevision / Hotspot',
    'setId, assetVersionId FK, contentHash; hotspotId, setId FK, nodePath, localPosition, normal, imageAssetVersionId uuid FK nullable, sourceRefs',
    'Hotspot set bất biến khi duyệt; imageAssetVersionId tham chiếu ảnh cận cảnh hợp lệ; không sửa label trên asset đang active.'
))
_set_dg('Review', (
    'Publishing', 'Review',
    'id PK, subjectKind enum, subjectRevisionId, reviewedHash, actorId FK, decision, notes, boolean selfReview, createdAt timestamptz',
    'Append-only; nghiêm cấm selfReview trong Phương án A công ty (cờ boolean selfReview chỉ ghi audit nếu kích hoạt Phương án B dự phòng).'
))
_set_dg('Tour / TourRevision / TourStep', (
    'Learning', 'Tour / TourRevision / TourStep',
    'tourId, exhibitionId; revisionId, locale, title, learningObjective text, estimatedDurationSeconds int, hash; revisionId, stepNo, artifactRevisionId, cameraPresetId, scriptRevisionId',
    'Unique (tourRevisionId, stepNo); P0 6 bước; learningObjective và estimatedDurationSeconds bắt buộc trước duyệt.'
))
_set_dg('QuizRevision / Question / Option', (
    'Learning', 'QuizRevision / Question / Option',
    'quizRevId, release/tour context, locale, hash; questionId, prompt, questionType enum (SINGLE|MULTI), scoringMode enum (EXACT_SET), sourceRefs; optionId, text, isCorrect',
    'SINGLE/MULTI chấm theo EXACT_SET (tập đáp án đúng khớp hoàn toàn); answerKey chỉ server; review trước publish.'
))
# C04/B08: CRITICAL — zero literal "sourceRevisionId" in TranslationRevision row!
_set_dg('TranslationRevision', (
    'Learning', 'TranslationRevision',
    'id PK, subjectKind enum, subjectId uuid, baseRevisionId uuid, baseContentHash text, targetLocale enum, title text, summary text, body text, translatedFields JSONB, status, rowVersion int',
    'Tham chiếu đa thực thể theo subjectKind, baseRevisionId và baseContentHash; đánh dấu stale khi baseContentHash lệch bản gốc hiện hành; thiếu bản dịch thì fallback VI có nhãn.'
))
_set_dg('Feedback / FeedbackEvidence', (
    'Operations', 'Feedback / FeedbackEvidence',
    'id PK, sessionId nullable, receiptHash char(64) unique, exhibitionId, context, category, text, state, assignee, resolvedAt; consent flag, selected excerpts',
    'Server chỉ lưu receiptHash (SHA-256 của receiptToken trả một lần tại A10); raw chat không tự đính kèm; quyền xem theo scope và phân công.'
))
_set_dg('DeletionRequest / DeletionJournal', (
    'Operations', 'DeletionRequest / DeletionJournal',
    'id PK, subjectTokenHash, requestedAt, state, completedAt, minimal tombstone; journalKey text, sha256 char(64), expiresAt timestamptz',
    'DeletionJournal lưu định dạng append-only NDJSON (deletion-journal/YYYY-MM-DD/<batchId>.ndjson kèm SHA-256) trên object storage ngoài DB snapshots, retention ≥ 28 ngày để replay tombstone trước mở traffic sau restore.'
))

if not any('RateLimitBucket' in row[1] for row in DATA_GROUPS):
    DATA_GROUPS.append((
        'Operations', 'RateLimitBucket',
        'id uuid PK, scopeKey text, windowStart timestamptz, windowSeconds int, count int, expiresAt timestamptz',
        'Unique (scopeKey, windowStart, windowSeconds); atomic SQL upsert INSERT ... ON CONFLICT DO UPDATE (10/10m, 40/day); dọn định kỳ theo expiresAt; không dùng Redis [S27].'
    ))

# Update BT04 Bộ công cụ được chọn
replace_section(
    'BT04',
    'Bộ công cụ được chọn',
    _tb(
        ['Thành phần', 'Lựa chọn', 'Lý do và điều kiện'],
        [
            ['Web', 'Next.js 16.x, TypeScript, React 19', 'App Router và Route Handlers; khóa patch sau spike [S04–S05]'],
            ['3D', 'Three.js, Fiber 9.x, Drei tương thích', 'R3F là lớp React cho Three.js; room shell procedural + InstancedMesh + WASM decoders [S06–S08]'],
            ['Tạo tài sản', 'Blender 4.5 LTS; glTF Transform; Playwright', 'Master và GLB (EXT_meshopt_compression, WebP, KTX2); poster qua Playwright Headless Chromium + Three.js hoặc Blender --background [S10–S11, S28–S30]'],
            ['Dữ liệu', 'PostgreSQL 18.x và pgvector', 'Quan hệ, unaccent full-text, RateLimitBucket atomic upsert và vector HNSW/IVFFlat cùng DB [S12–S13, S26–S27]'],
            ['Truy cập DB', 'Prisma cho CRUD; SQL tham số hóa cho vector', 'Prisma Adapter cho Better Auth [S25]; migration SQL versioned; không giả định ORM phủ hết pgvector'],
            ['Xác thực', 'Better Auth (Prisma Adapter + 2FA)', 'Ánh xạ /api/v1/staff/* ↔ /api/auth/*, RoleAssignment ở domain, cookieCache: false [S21, S22, S23, S25]'],
            ['Tác vụ nền', 'Node.js 24 LTS trong container apps/worker + pg-boss', 'Queue Postgres cho asset.poster, embedding, ai.generate (2 global / 1 session / 10 queue) + LISTEN/NOTIFY & polling 500 ms [S14, S20, S31]'],
            ['Lưu file', 'Object storage tương thích S3 (origin private)', 'Quarantine, master, derived và DeletionJournal NDJSON ngoài DB snapshot; cấp URL ký TTL ≤ 5 phút [S24]'],
            ['AI', 'OpenAI API qua adapter phía server', 'Structured Outputs (json_schema strict) + tokenizer o200k_base/cl100k_base + RRF k=60 [S15–S17, S33–S34]'],
            ['UI và thiết kế', 'Tailwind CSS, Figma hoặc Penpot', 'Wireframe Desktop/Mobile/CMS, 44×44 px touch targets, WCAG 2.2 AA [S19]'],
            ['QA và vận hành', 'Vitest, Playwright, axe, k6, Docker Compose, GitHub Actions', 'Đơn vị, tích hợp DB, E2E, tiếp cận, tải và CI'],
        ],
        [3.5, 6.0, 7.0],
    ),
)

# Update BT04 Kiến trúc và luồng dữ liệu
replace_section(
    'BT04',
    'Kiến trúc và luồng dữ liệu',
    p(
        'Trình duyệt → Next.js web/API → service nghiệp vụ → PostgreSQL. Ảnh POSTER trên UI01–UI03 được A07 cấp công khai cho SSR/ẩn danh '
        'không cần POST /visitor-sessions; GLB bản LOW/HIGH và AUDIO xin URL ký ngắn hạn qua access gate rồi tải từ origin private. '
        'Yêu cầu AI (A45) ghi AIRequest vào PostgreSQL rồi đẩy job ai.generate vào pg-boss trên container apps/worker (giới hạn 2 job song song toàn hệ thống, '
        '1 job/phiên, tối đa 10 job chờ). Worker xử lý retrieval/LLM, phát PostgreSQL LISTEN/NOTIFY (kèm fallback polling 500 ms) để A47 đẩy SSE có Last-Event-ID [S31]. '
        'Worker cũng chạy job asset.poster bằng Playwright + Headless Chromium + Three.js (hoặc Blender --background) tạo PNG POSTER 1280×960 [S30].'
    ),
    _tb(
        ['Module', 'Sở hữu', 'Không được làm'],
        [
            ['Identity', 'Better Auth adapter, phiên nhân sự, RoleAssignment theo triển lãm', 'Tin role hoặc userId client gửi; bật cookieCache trì hoãn revoke'],
            ['Catalog và Publishing', 'Revision, Review (nghiêm cấm selfReview ở Phương án A), Release, epoch', 'Sửa bản công khai tại chỗ'],
            ['Asset pipeline', 'Upload ticket, hash, allowlist glTF, LOW/HIGH, headless POSTER', 'Chạy file .blend/script hoặc URI ngoài từ uploader'],
            ['Knowledge và AI', 'Chunk, RRF k=60, Structured Outputs, citation, budget, pg-boss worker', 'Tự xuất bản hoặc lấy draft cho khách'],
            ['Tour và Learning', 'CameraPreset, Waypoint, script, quiz EXACT_SET, TranslationRevision', 'Cho model sinh đáp án quiz chưa duyệt'],
            ['Operations', 'Outbox, RateLimitBucket Postgres, audit, DeletionJournal NDJSON ≥ 28 ngày', 'Lưu secret/raw chat vào log chung; dùng Redis'],
        ],
        [4.0, 6.5, 6.0],
    ),
)

# Update BT04 Mô hình dữ liệu logic
replace_section(
    'BT04',
    'Mô hình dữ liệu logic',
    p(
        'Từ điển dưới đây là thiết kế logic chi tiết kết hợp đặc tả cột/enum/index vật lý PostgreSQL. PK/FK dùng UUID; '
        'thời điểm dùng timestamptz UTC; cost dùng numeric(18,8); bytes dùng bigint; JSON có schema validation. '
        'Các bảng Better Auth theo schema chính thức qua Prisma Adapter [S25], kết hợp RoleAssignment ở tầng domain.'
    ),
    *[
        b for group in dict.fromkeys(x[0] for x in DATA_GROUPS)
        for b in [
            h(group),
            _tb(
                ['Bảng hoặc nhóm', 'Trường và kiểu quan trọng', 'Ràng buộc'],
                [[x[1], x[2], x[3]] for x in DATA_GROUPS if x[0] == group],
                [4.0, 6.5, 6.0],
            ),
        ]
    ],
    h('Đặc tả enum, cột vật lý và index PostgreSQL'),
    _tb(
        ['Nhóm vật lý', 'Kiểu dữ liệu / Giá trị Enum / Cấu trúc', 'Index và quy tắc PostgreSQL'],
        [
            ['FidelityType & ScaleStatus', 'FidelityType: SCAN | RECONSTRUCTION | ILLUSTRATION; ScaleStatus: VERIFIED_METRIC | ILLUSTRATIVE', 'Bắt buộc trên ArtifactRevision (kèm assumptions, repository, collectionCode, credit, suggestedQuestions) và AssetVersion'],
            ['SubjectKind (8 loại)', 'SubjectKind: ARTIFACT | SOURCE | ROOM | TOUR | HOTSPOT_SET | AUDIO | QUIZ | TRANSLATION', 'Dùng thống nhất trên Review (A25/A26) và TranslationRevision (subjectKind, subjectId, baseRevisionId, baseContentHash)'],
            ['QuestionType & ScoringMode', 'QuestionType: SINGLE | MULTI; ScoringMode: EXACT_SET', 'Áp dụng trên Question; chấm điểm ở server đối chiếu tập option isCorrect = true'],
            ['Tour & Hotspot bổ sung', 'TourRevision: learningObjective text, estimatedDurationSeconds int; Hotspot: imageAssetVersionId uuid FK; RightsRecord: reviewDueAt timestamptz', 'FK RESTRICT tới AssetVersion; index rights(reviewDueAt, status) cảnh báo gia hạn quyền'],
            ['Tìm kiếm tiếng Việt (FTS)', 'Extension unaccent + pg_trgm; tsvector cấu hình simple + unaccent(title || alias)', 'GIN index trên normalizedAlias và tsvector để hỗ trợ tìm có dấu/không dấu không làm biến tên gốc [S26]'],
            ['Vector Retrieval', 'pgvector vector(1536) trên KnowledgeChunk; ưu tiên HNSW (m=16, ef_construction=64), fallback IVFFlat nếu đo RAM chặt', 'Lọc trước theo generationId + rights trước khi trộn RRF k=60; có test recall chống trả thiếu hàng khi filter [S13]'],
            ['RateLimitBucket (không Redis)', 'id uuid PK, scopeKey text, windowStart timestamptz, windowSeconds int, count int, expiresAt timestamptz', 'Unique (scopeKey, windowStart, windowSeconds); atomic SQL INSERT ... ON CONFLICT DO UPDATE (10/10m, 40/day); dọn theo expiresAt [S27]'],
            ['DeletionJournal (ngoài DB)', 'Tệp append-only NDJSON: deletion-journal/YYYY-MM-DD/<batchId>.ndjson kèm SHA-256 trên object storage', 'Nằm ngoài DB snapshots, retention ≥ 28 ngày khớp vòng đời backup 7 ngày + 4 tuần; replay tombstone trước mở traffic'],
        ],
        [3.4, 5.1, 8.0],
    ),
    p(
        'Nguyên tắc FK: RESTRICT với revision, release, source và quyền còn tham chiếu; cascade chỉ cho dữ liệu con tạm cùng vòng đời. '
        'Archive logical identity không xóa lịch sử. Query luôn có exhibition scope và release predicate. '
        'Cơ chế TranslationRevision dùng tham chiếu đa thực thể theo subjectKind, subjectId, baseRevisionId và baseContentHash '
        'và đánh dấu stale khi baseContentHash lệch bản gốc hiện hành.'
    ),
    p(
        'Index chính: Exhibition(slug) unique; Artifact(exhibitionId, stableCode) và Artifact(exhibitionId, slug) unique; '
        'ArtifactRevision(artifactId, locale, revisionNo); RoomRevision(roomId, locale, revisionNo); Release(exhibitionId, releaseNo); '
        'RoleAssignment(userId, exhibitionId, active); JobRecord(businessKey); AIRequest(visitorSessionId, idempotencyKey); '
        'KnowledgeChunk(generationId, sourceRevisionId); RateLimitBucket(scopeKey, windowStart, windowSeconds). '
        'Phân trang cursor dùng base64(JSON{sortKey, id, releaseId}), không dùng offset cho danh sách lớn.'
    ),
    p(
        'Niên đại: lưu periodLabel nguyên văn, startYear/endYear nullable theo quy ước năm thiên văn để tính khoảng nếu cần, '
        'calendarConvention và uncertainty. Khi hiển thị chuyển đúng TCN/SCN và không hiển thị năm 0 lịch sử; không dùng Date JavaScript cho năm cổ.'
    ),
)

# Update API_ROWS (C05, C07, C08, C09, C04/B08, C10/B02)
def _set_api(aid, new_tuple):
    for i, row in enumerate(API_ROWS):
        if row[0] == aid:
            API_ROWS[i] = new_tuple
            return
    raise KeyError(aid)

_set_api('A02', ('A02', 'GET /exhibitions/{idOrSlug}', 'Public', 'locale', 'Active release, rooms, tour summary hoặc 404 ngoài phạm vi', 'F01,F04,F09'))
_set_api('A04', ('A04', 'GET /artifacts/{idOrSlug}', 'Public', 'releaseId, locale', 'Revision, claim, source cards, asset IDs hoặc 404/410', 'F03,F06'))
_set_api('A07', ('A07', 'POST /assets/{id}/access', 'Public/Visitor', 'releaseId, rendition (LOW|HIGH|POSTER|AUDIO)', 'POSTER công khai cho SSR/ẩn danh UI01–UI03 không cần POST /visitor-sessions; LOW/HIGH/AUDIO cấp URL ký ≤5 phút no-store sau kiểm quyền; MASTER private', 'F04,F06,F25'))
_set_api('A10', ('A10', 'POST /feedback', 'Visitor', 'category, text ≤2000 ký tự, context, consentEvidence, X-CSRF-Token + Origin/Referer', '202 {feedbackId, receiptToken} (server chỉ lưu receiptHash SHA-256); rate limit 10/10m', 'F30'))
_set_api('A12', ('A12', 'GET /feedback/{id}', 'Visitor owner', 'Header X-Feedback-Receipt: <receiptToken> (bắt buộc khi phiên đã xóa qua A11)', 'Status tối thiểu đối chiếu receiptHash, không lộ ghi chú nội bộ; 404 nếu ngoài phạm vi', 'F30'))
_set_api('A25', ('A25', 'POST /admin/revisions/{id}/submit', 'EDITOR scope', 'subjectKind (ARTIFACT|SOURCE|ROOM|TOUR|HOTSPOT_SET|AUDIO|QUIZ|TRANSLATION), expectedVersion, contentHash', 'IN_REVIEW snapshot hoặc 422 missing fields / 404 ngoài phạm vi', 'F18'))
_set_api('A26', ('A26', 'POST /admin/revisions/{id}/reviews', 'REVIEWER scope', 'subjectKind (ARTIFACT|SOURCE|ROOM|TOUR|HOTSPOT_SET|AUDIO|QUIZ|TRANSLATION), decision, reasons, reviewedHash', 'Append-only review; nghiêm cấm selfReview ở Phương án A (chỉ ghi cờ boolean audit khi Phương án B dự phòng)', 'F18'))
_set_api('A67', ('A67', 'POST /admin/translations', 'EDITOR scope', 'subjectKind, subjectId, baseRevisionId, baseContentHash, targetLocale, translatedFields', 'TranslationRevision draft; đánh dấu stale khi baseContentHash đổi', 'F29'))

NEW_APIS = [
    ('A75', 'GET /admin/dashboard', 'Staff scope', 'exhibitionId', 'Số liệu việc nháp, chờ duyệt, quyền sắp hết hạn, job lỗi (UI14)', 'F01,F15,F18'),
    ('A76', 'GET /admin/rights', 'EDITOR/REVIEWER scope', 'exhibitionId, status, reviewDueBefore, cursor', 'Danh sách RightsRecord và grants trong phạm vi được giao (UI16)', 'F17'),
    ('A77', 'GET /admin/assets', 'EDITOR/REVIEWER scope', 'exhibitionId, status, cursor', 'Danh mục Asset/AssetVersion, poster và trạng thái validate (UI17)', 'F16'),
    ('A78', 'GET /admin/rooms', 'EDITOR/REVIEWER scope', 'exhibitionId, locale, cursor', 'Danh sách Room và RoomRevision kèm placements/waypoints (UI18)', 'F04,F05'),
    ('A79', 'GET /admin/tours', 'EDITOR/REVIEWER scope', 'exhibitionId, locale, cursor', 'Danh sách Tour, TourRevision và các bước gắn cameraPresetId (UI18)', 'F09'),
    ('A80', 'GET /admin/releases', 'REVIEWER/PUBLISHER scope', 'exhibitionId, state, cursor', 'Danh sách Release draft/ready/published/withdrawn (UI19)', 'F19,F20'),
    ('A81', 'GET /admin/staff', 'ADMIN scope', 'exhibitionId, active, cursor', 'Danh sách nhân sự, RoleAssignment và trạng thái MFA (UI21)', 'F14'),
    ('A82', 'GET /admin/budgets', 'OPERATOR/ADMIN scope', 'period, exhibitionId', 'Cấu hình ngưỡng ngân sách AI và mức tiêu thụ theo kỳ (UI20)', 'F13,F23'),
    ('A83', 'GET /admin/audio-revisions', 'EDITOR/REVIEWER scope', 'exhibitionId, locale, status, cursor', 'Danh sách AudioRevision và trạng thái transcript/quyền (UI23)', 'F25'),
    ('A84', 'GET /admin/quiz-revisions', 'EDITOR/REVIEWER scope', 'exhibitionId, locale, status, cursor', 'Danh sách QuizRevision, Question SINGLE/MULTI và trạng thái duyệt (UI23)', 'F26'),
    ('A85', 'GET /admin/translations', 'EDITOR/REVIEWER scope', 'exhibitionId, targetLocale, staleOnly, cursor', 'Danh sách TranslationRevision kèm cờ stale theo baseContentHash (UI23)', 'F29'),
    ('A86', 'PATCH /admin/exhibitions/{id}', 'ADMIN scope', 'expectedVersion, title, description, status', 'Cập nhật Exhibition draft hoặc 404 ngoài phạm vi / 409 conflict (UI14)', 'F01'),
    ('A87', 'PATCH /admin/source-revisions/{id}', 'EDITOR scope', 'expectedVersion, title, approvedText, locatorMap', 'Cập nhật SourceRevision đang DRAFT hoặc 409 conflict (UI16)', 'F17'),
    ('A88', 'PATCH /admin/rights/{id}', 'EDITOR scope', 'expectedVersion, purposeGrants, reviewDueAt, validUntil', 'Cập nhật RightsRecord chờ rà hoặc 409 conflict (UI16)', 'F17'),
    ('A89', 'PATCH /admin/hotspot-revisions/{id}', 'EDITOR scope', 'expectedVersion, hotspots, imageAssetVersionId', 'Cập nhật HotspotSetRevision DRAFT hoặc 409 conflict (UI18)', 'F07'),
    ('A90', 'PATCH /admin/tour-revisions/{id}', 'EDITOR scope', 'expectedVersion, learningObjective, estimatedDurationSeconds, steps', 'Cập nhật TourRevision DRAFT hoặc 409 conflict (UI18)', 'F09'),
    ('A91', 'PATCH /admin/audio-revisions/{id}', 'EDITOR scope', 'expectedVersion, scriptRevisionId, assetVersionId, voiceRightsId', 'Cập nhật AudioRevision DRAFT hoặc 409 conflict (UI23)', 'F25'),
    ('A92', 'PATCH /admin/quiz-revisions/{id}', 'EDITOR scope', 'expectedVersion, questions, scoringMode', 'Cập nhật QuizRevision DRAFT hoặc 409 conflict (UI23)', 'F26'),
    ('A93', 'PATCH /admin/translations/{id}', 'EDITOR scope', 'expectedVersion, baseRevisionId, baseContentHash, translatedFields', 'Cập nhật TranslationRevision DRAFT và reset cờ stale (UI23)', 'F29'),
    ('A94', 'PATCH /admin/budgets/{id}', 'ADMIN fresh MFA', 'expectedVersion, periodCap, alertThresholds', 'Cập nhật BudgetPeriod cap (70%/90%/100%); không sửa ledger lịch sử (UI20)', 'F13,F23'),
]
existing_aids = {r[0] for r in API_ROWS}
for row in NEW_APIS:
    if row[0] not in existing_aids:
        API_ROWS.append(row)
        existing_aids.add(row[0])

max_api = max(int(a[0][1:]) for a in API_ROWS)

# Regenerate BT04 Hợp đồng REST API dynamically + add B01/B06/C07/C08/C09/C13/B15
replace_section(
    'BT04',
    'Hợp đồng REST API',
    p(
        f'Sổ hợp đồng có {len(API_ROWS)} endpoint dự kiến (A01–A{max_api:02d}). Các đường dưới đây có tiền tố /api/v1. '
        'Đây là giao diện nghiệp vụ; với Better Auth, các route /api/v1/staff/* là adapter ánh xạ tới SDK/server API /api/auth/* [S21, S25], '
        'không tự triển khai password hashing hay TOTP. Toàn bộ 8 loại thực thể của A25/A26 dùng chung enum subjectKind: '
        'ARTIFACT, SOURCE, ROOM, TOUR, HOTSPOT_SET, AUDIO, QUIZ, TRANSLATION.'
    ),
    *[
        b for name, lo, hi in [
            ('Khách và tài nguyên', 1, 12),
            ('Xác thực nhân sự', 13, 19),
            ('CMS và phát hành', 20, 44),
            ('AI', 45, 49),
            ('Vận hành', 50, 60),
            ('Học tập và cấu hình', 61, 74),
            ('Quản trị mở rộng theo màn hình', 75, max_api),
        ]
        for b in [
            h(name),
            _tb(
                ['Mã và endpoint', 'Quyền và đầu vào', 'Kết quả'],
                [[x[0] + ' ' + x[1], x[2] + '. ' + x[3], x[4]] for x in API_ROWS if lo <= int(x[0][1:]) <= hi],
                [6.6, 5.4, 4.5],
            ),
        ]
    ],
    h('Cấu trúc JSON mẫu, Cursor base64 và Bảng mã lỗi chuẩn'),
    p(
        'Mẫu JSON phản hồi danh sách (A01, A03, A20): '
        '{"data":{"items":[{"id":"...","slug":"trong-dong-minh-hoa","title":"Trống đồng minh họa","fidelityType":"ILLUSTRATION"}],'
        '"nextCursor":"eyJzb3J0S2V5IjoiMDAxIiwiaWQiOiJhcnRfMDEiLCJyZWxlYXNlSWQiOiJyZWxfMDEifQ=="},"requestId":"req_01J..."}. '
        'Con trỏ nextCursor mã hóa base64 của JSON {"sortKey","id","releaseId"} để ghim ổn định thứ tự và release khi lật trang.'
    ),
    p(
        'Mẫu JSON tạo phản hồi và tra cứu (A10/A12): A10 trả 202 {"data":{"feedbackId":"fb_01","receiptToken":"rtok_..."},"requestId":"req_..."} '
        '(server chỉ lưu receiptHash SHA-256); khi phiên đã xóa qua A11, khách gửi header X-Feedback-Receipt: <receiptToken> tới A12 để đối chiếu receiptHash. '
        'Mẫu JSON lỗi chuẩn: {"error":{"code":"VALIDATION_ERROR","message":"Dữ liệu đầu vào không hợp lệ","fieldErrors":[{"field":"question","reason":"MAX_LENGTH_1000"}],"retryAfterSeconds":null},"requestId":"req_..."}.'
    ),
    _tb(
        ['HTTP', 'error.code', 'Ngữ cảnh áp dụng và quy tắc phản hồi'],
        [
            ['400', 'BAD_REQUEST', 'JSON sai cú pháp, thiếu header Content-Type hoặc cursor base64 hỏng'],
            ['401', 'UNAUTHORIZED', 'Thiếu hoặc hết hạn phiên nhân sự / phiên khách bắt buộc'],
            ['403', 'FORBIDDEN', 'Đã xác thực hợp lệ trên tài nguyên thuộc phạm vi nhưng thiếu vai trò hoặc thiếu fresh MFA'],
            ['404', 'NOT_FOUND', 'Không tồn tại HOẶC ID nằm ngoài phạm vi triển lãm được giao (quy tắc 404 anti-enumeration chống dò ID)'],
            ['409', 'VERSION_CONFLICT / IDEMPOTENCY_MISMATCH', 'Xung đột expectedVersion (kèm diff hiện hành) hoặc trùng Idempotency-Key khác payload hash'],
            ['410', 'RELEASE_EXPIRED / CONTENT_WITHDRAWN', 'Release cũ quá cửa sổ 24 giờ hoặc nội dung đã bị thu hồi công khai'],
            ['413', 'PAYLOAD_TOO_LARGE', 'File upload vượt quá trần 100 MB hoặc body vượt giới hạn'],
            ['422', 'VALIDATION_ERROR', 'Sai schema Zod/OpenAPI, thiếu claim evidence, extension glTF thuộc denylist hoặc sai subjectKind'],
            ['429', 'RATE_LIMITED', 'Vượt ngưỡng RateLimitBucket PostgreSQL (10/10m hoặc 40/day) hoặc đầy hàng đợi pg-boss (10 lượt); kèm retryAfterSeconds'],
            ['503', 'SERVICE_UNAVAILABLE', 'DB, worker hoặc provider AI tạm gián đoạn; health readiness không đạt; không trả stack trace'],
        ],
        [1.8, 5.2, 9.5],
    ),
    p(
        'Quy tắc phân biệt 404 và 403 chống dò ID (anti-enumeration): với mọi route quản trị và tra cứu theo ID (như A02, A04, A23, A35, A86–A94), '
        'nếu tài nguyên không thuộc triển lãm (exhibitionScope) mà nhân sự được giao hoặc không thuộc release công khai, server trả 404 NOT_FOUND '
        'để chống dò ID ngoài phạm vi; chỉ trả 403 FORBIDDEN khi tài nguyên thuộc phạm vi hợp lệ nhưng vai trò hiện tại không đủ quyền thực hiện hành động.'
    ),
    p(
        'Truy cập A07 cho ảnh POSTER và cơ chế Guest CSRF: A07 (POST /assets/{id}/access) hỗ trợ cấp ảnh POSTER công khai cho SSR và khách ẩn danh trên UI01–UI03 '
        'mà không cần tạo POST /visitor-sessions trước; với LOW, HIGH, AUDIO vẫn cấp URL ký ≤ 5 phút no-store sau kiểm quyền, và MASTER luôn khóa private. '
        'Tất cả mutation của khách (A10, A11, A45, A48, A62, A64) bắt buộc kiểm chứng cặp double-submit X-CSRF-Token (token trong header khớp token gắn cookie HttpOnly/SameSite) '
        'cộng kiểm tra header Origin/Referer khớp allowlist domain dự án [S32].'
    ),
    p(
        'Hàng đợi AI và SSE (A45–A48): A45 đẩy job vào pg-boss chạy trên container apps/worker với ngưỡng đồng thời 2 job toàn hệ thống, 1 job/phiên, hàng đợi tối đa 10 job. '
        'A47 dùng Content-Type: text/event-stream, kết hợp PostgreSQL LISTEN/NOTIFY và fallback polling 500 ms; mỗi event gắn id tăng dần để client gửi Last-Event-ID '
        'khôi phục trạng thái/AnswerBlock đã kiểm từ DB mà không gọi lại provider AI [S31].'
    ),
)

# Update BT04 Phiên quyền cache và phát hành nhất quán (B11 + S21, S22, S23, S25 + selfReview)
replace_section(
    'BT04',
    'Phiên quyền cache và phát hành nhất quán',
    p(
        'Chọn Better Auth với Prisma Adapter [S21, S22, S23, S25] làm giải pháp xác thực nhân sự chính thức; route nghiệp vụ /api/v1/staff/* '
        'đóng vai trò adapter ánh xạ sang handler /api/auth/* của Better Auth để giữ hợp đồng API thống nhất và chỉ dùng một hệ phiên duy nhất. '
        'Staff đăng nhập bằng email/password qua lời mời; bật MFA TOTP và mã khôi phục dùng một lần cho ADMIN/PUBLISHER. '
        'Tài khoản ADMIN đầu tiên tạo bằng lệnh CLI bootstrap local (chỉ chạy khi DB có 0 admin), không mở endpoint đăng ký public. '
        'Cấu hình phiên bắt buộc: thời hạn tối đa 8 giờ, idle timeout 30 phút, yêu cầu xác thực lại trong vòng 10 phút trước tác vụ nhạy cảm (phân quyền, publish, budget), '
        'và đặt session.cookieCache: false để mọi thay đổi RoleAssignment hoặc disable tài khoản có hiệu lực ngay từ DB.'
    ),
    p(
        'Một phiên cookie chỉ chứng minh identity; quyền hiệu lực đọc trực tiếp từ bảng RoleAssignment ở tầng service (deny by default). '
        'Trong quy trình chuẩn của công ty (Phương án A), hệ thống nghiêm cấm selfReview (tác giả không được tự duyệt revision của chính mình); '
        'cờ boolean selfReview trên bảng Review (kèm actorId, createdAt, append-only) chỉ dùng để ghi dấu audit bắt buộc nếu kích hoạt Phương án B dự phòng '
        'và không bao giờ được coi là thẩm định độc lập. Login/reset/invite áp dụng RateLimitBucket, phản hồi generic và audit không lưu credential.'
    ),
    p(
        'Tạo Release DRAFT trước, ghim danh sách revision và source hashes; tạo KnowledgeGeneration tham chiếu draft đó; validation hoàn tất mới tạo ReleaseKnowledge và chuyển READY. '
        'Publish khóa Exhibition, so expectedActiveVersion và manifestHash; kiểm approval hashes, rights thời điểm hiện tại, asset/generation readiness; '
        'cập nhật active pointer, epoch, audit, outbox cùng transaction. Không gọi provider hoặc S3 trong transaction này.'
    ),
    p(
        'Một release được thay vẫn có thể đọc theo ID trong tối đa 24 giờ nếu từng public và quyền còn hiệu lực; release active mới là mặc định trong catalog/search. '
        'Quá cửa sổ trả 410 RELEASE_EXPIRED, UI đề nghị chuyển bản. Withdraw hoặc revoke quyền chặn release liên quan ngay tại read gate, không chờ 24 giờ.'
    ),
    p(
        'Mọi origin object private. Master và evidence không được cấp cho visitor. POSTER được A07 cấp công khai cho SSR/ẩn danh UI01–UI03 không cần POST /visitor-sessions; '
        'GLB LOW/HIGH và AUDIO qua asset access gate kiểm release, rendition và grants rồi ký GET tối đa 5 phút (no-store) với key bất biến có hash [S24]. '
        'Presigned URL có thể dùng lại tới hạn; ticket finalize phải kiểm object version/hash để upload lại không thay derived đã duyệt.'
    ),
    p(
        'Withdraw có hai mốc: API/AI từ chối request mới ngay sau commit; URL tài nguyên đã cấp có thể dùng tới hết hạn tối đa 5 phút và byte đã tải vẫn tồn tại. '
        'Migration theo expand → backfill → switch → contract. Chỉ dọn generation cũ khi không còn release cho phép và đã hết retention/backup policy.'
    ),
)

# Update BT04 Bảo mật và dữ liệu riêng tư (B06, C13, B17)
replace_section(
    'BT04',
    'Bảo mật và dữ liệu riêng tư',
    p(
        'Nhân sự dùng Better Auth qua Prisma Adapter với cookie phiên opaque, HttpOnly, Secure, SameSite=Lax/Strict [S21, S22, S25]; '
        'PUBLISHER/ADMIN bật MFA TOTP trước công khai [S23]. Mọi mutation của nhân sự và khách (đặc biệt A10, A11, A45, A48, A62, A64) '
        'phải kiểm tra Origin/Referer và cơ chế double-submit X-CSRF-Token theo hướng dẫn OWASP [S32]. '
        'Mọi endpoint tra cứu/quản trị theo ID áp dụng quy tắc 404 NOT_FOUND chống dò ID (anti-enumeration) cho đối tượng ngoài phạm vi triển lãm được giao, '
        'và chỉ trả 403 FORBIDDEN khi thiếu vai trò trên tài nguyên thuộc phạm vi. Preview draft có auth mỗi lần và header no-store.'
    ),
    p(
        'Sanitize Markdown/HTML từ CMS và AI; link nguồn chỉ protocol https/http được kiểm và mở an toàn. CSP cho script, worker, connect và object hạn chế; '
        'không bật unsafe-eval rộng. Presigned URL upload ràng buộc key và kích thước tối đa, xác minh magic bytes và allowlist glTF lại khi finalize. '
        'SSRF: P0 không cho khách nhập URL để server fetch; asset loader không gọi tài nguyên mạng nhúng trong GLB.'
    ),
    p(
        'Hội thoại không dùng làm hồ sơ học sinh. Retention: phiên và raw conversation tối đa 24 giờ; log kỹ thuật đã loại PII 30 ngày; feedback 90 ngày sau xử lý; '
        'audit biên tập 1 năm. Để bảo đảm yêu cầu xóa phiên (A11) không bị hồi sinh khi phục hồi backup DB, hệ thống ghi DeletionJournal định dạng append-only NDJSON '
        '(deletion-journal/YYYY-MM-DD/<batchId>.ndjson kèm SHA-256) trên object storage tách biệt khỏi DB snapshots, thời hạn lưu giữ tối thiểu 28 ngày '
        '(khớp chu kỳ 7 bản ngày + 4 bản tuần) để job phục hồi tự động replay toàn bộ tombstone trước khi mở lại traffic.'
    ),
    p(
        'Dữ liệu gửi provider AI chỉ gồm câu hỏi cần thiết và đoạn nguồn có quyền sendToProvider. Kiểm điều khoản lưu giữ/xử lý dữ liệu của nhà cung cấp trước khi chạy thật.'
    ),
)

# ============================================================================
# 4. BT05 UPDATES: B15, B16, S18, S26, S31, S33, S34
# ============================================================================
replace_section(
    'BT05',
    'Luồng xử lý một câu hỏi',
    p(
        '1. API (A45) xác thực phiên khách, kiểm CSRF/Origin, RateLimitBucket (10 lượt/10 phút, 40 lượt/ngày), khóa BudgetPeriod và ghi AIRequest(ACCEPTED) '
        'trước khi đẩy job ai.generate vào hàng đợi pg-boss chạy trên container apps/worker (tối đa 2 job generation song song toàn hệ thống, 1 lượt/phiên, 10 job chờ; vượt 10 trả 429). '
        '2. Với câu hỏi mơ hồ chưa có vật, trả câu hỏi làm rõ mà không gọi LLM. '
        '3. Tìm kiếm song song lexical PostgreSQL tsvector (simple + unaccent + alias [S26]) và vector pgvector cosine theo generationId + quyền. '
        '4. Trộn thứ hạng bằng Reciprocal Rank Fusion với hằng số k = 60 theo công thức RRF(d) = 1/(60 + rank_lexical(d)) + 1/(60 + rank_vector(d)) [S34], '
        'loại trùng theo sourceRevisionId + locatorId, giữ tối đa 6 đoạn với tổng ≤ 3000 token tư liệu. '
        '5. Đếm token bằng bộ mã hóa o200k_base cho prompt/generation (trần 5000 input toàn prompt, 3000 tư liệu, 700 output) và cl100k_base cho chunk embedding [S33].'
    ),
    p(
        '6. Ngưỡng từ chối an toàn (Refusal Threshold): từ chối ngay (status = REFUSED) nếu không có đoạn nào đủ quyền trong releaseId, '
        'hoặc điểm cosine cao nhất < 0,32 (giá trị khởi điểm hiệu chỉnh tại G3b trên tập dev 40 câu), hoặc sau 1 lần repair có giới hạn vẫn còn claim thiếu sourceChunkIds. '
        '7. Khi đạt ngưỡng, model sinh JSON theo OpenAI Structured Outputs (response_format json_schema strict=true [S33]) trả answerBlocks, sourceChunkIds, uncertainty và suggestedHotspotIds. '
        '8. Server kiểm schema, đối chiếu mọi chunkId thuộc tập ≤ 6 đoạn retrieval, mọi claim FACT có ≥ 1 nguồn và suggestedHotspotIds nằm trong allowlist của AssetVersion đang ghim. '
        '9. Worker phát sự kiện qua PostgreSQL LISTEN/NOTIFY (kèm fallback polling 500 ms) để A47 gửi SSE (kèm event id và khôi phục bằng Last-Event-ID [S31]). '
        '10. Ghi model, phiên bản prompt/retriever, usage vào ProviderAttempt và log đã loại dữ liệu riêng tư.'
    ),
    p(
        'Phạm vi truy hồi mặc định là hiện vật được chọn cộng nguồn bối cảnh được duyệt. Câu hỏi so sánh chỉ mở sang hai artifact được server xác nhận. '
        'Không mở ra toàn DB để cố tìm câu trả lời khi top result yếu. Ngưỡng similarity phải hiệu chỉnh trên dữ liệu thực; không hard-code “0,8 là đúng 80%”.'
    ),
)

replace_section(
    'BT05',
    'Hợp đồng ngữ cảnh và trình bày kết quả',
    _tb(
        ['Thành phần', 'Trường chính', 'Kiểm tra'],
        [
            ['Context client', 'exhibitionId, releaseId, artifactId, hotspotId, locale, contextEpoch', 'IDs thuộc cùng snapshot; contextEpoch chỉ ghép UI'],
            ['Context server', 'contentEpoch, generationId, source/rights versions', 'Đọc từ DB; kiểm tại admission và trước phát kết quả'],
            ['Kết quả model (Structured Outputs)', 'answerBlocks[{text,sourceChunkIds,claimKind}], sourceChunkIds, uncertainty{level,note}, suggestedHotspotIds', 'json_schema strict=true [S33]; tokenizer o200k_base; không URL/HTML/code'],
            ['Kết quả public', 'requestId, status, contextEcho, answerBlocks, citations, nextActions', 'Citation do server dựng từ chunk IDs; trạng thái REFUSED có lý do'],
            ['SSE (A47)', 'eventId, requestId, state, result khi đã kiểm', 'LISTEN/NOTIFY + polling 500 ms; reconnect gửi Last-Event-ID đọc lại từ DB [S31]'],
            ['Lưu và cache', 'Kết quả cùng phiên tối đa 24 giờ; no-store HTTP', 'P0 không cache câu hỏi tự do giữa các phiên'],
        ],
        [3.2, 7.5, 5.8],
    ),
    p(
        'Đặc tả JSON Schema bắt buộc (OpenAI Structured Outputs strict: true [S33]): root object (additionalProperties: false) yêu cầu đủ 4 khóa '
        '["answerBlocks", "sourceChunkIds", "uncertainty", "suggestedHotspotIds"]. Mỗi phần tử của answerBlocks (minItems: 1) gồm '
        'text (string), sourceChunkIds (array string) và claimKind (enum: "FACT" | "DISPUTED" | "INSUFFICIENT"). '
        'Trường uncertainty gồm level (enum: "NONE" | "DISPUTED" | "INSUFFICIENT") và note (string | null). '
        'Server xác minh set(top_level sourceChunkIds) == hợp các sourceChunkIds trong answerBlocks, mọi khối FACT đều có ≥ 1 chunkId hợp lệ '
        'thuộc ≤ 6 đoạn retrieval của đúng generationId + rights, và suggestedHotspotIds nằm trong allowlist của AssetVersion đang ghim.'
    ),
    p(
        'Khi khách đổi vật, tăng contextEpoch, abort subscription cũ nếu muốn và giữ requestId cũ trong lịch sử có nhãn. '
        'P0 SSE chỉ phát trạng thái qua pg-boss trên apps/worker + LISTEN/NOTIFY (fallback polling 500 ms), không phát token chưa kiểm citation. '
        'Khi client mất mạng, reconnect gửi Last-Event-ID tới A47 để nhận bù trạng thái/kết quả đã kiểm mà không tạo ProviderAttempt mới [S31]. '
        'Tắt cache câu AI dùng chung ở P0 để tránh rò dữ liệu hoặc dùng nguồn hết quyền.'
    ),
)

replace_section(
    'BT05',
    'Điều kiện chi phí và lỗi theo attempt',
    p(
        'Baseline một request gồm embedding câu hỏi (tokenizer cl100k_base nếu model embedding dùng chuẩn đó), một generation (tokenizer o200k_base [S33]) '
        'và tối đa một repair. Input toàn prompt ≤ 5000 token, tư liệu ≤ 3000 token, output cap 700 token. Adapter chỉ bật khi có bảng giá theo loại token.'
    ),
    p(
        'ProviderAttempt lưu kind, attemptNo, providerRequestId, modelSnapshot, priceVersionId, input/output/otherTokenUsage, '
        'estimatedMaxCost, actualCost, startedAt, endedAt, status và retryReason. Money lưu numeric(18,8); không dùng float JavaScript.'
    ),
    p(
        'Admission khóa BudgetPeriod theo thứ tự ngày → tháng → global; kiểm actual + reserved + maxEstimate ≤ cap. '
        'Timeout trước hay sau khi gửi không tự kết luận chưa tính phí: trạng thái UNKNOWN giữ reserve tới khi đối soát xong.'
    ),
    p(
        'Hạn mức concurrency cố định ở P0 trên hàng đợi pg-boss của container apps/worker: tối đa 2 job generation chạy song song toàn hệ thống, '
        '1 request đang xử lý mỗi VisitorSession, và hàng đợi tối đa 10 job (vượt 10 trả 429 RATE_LIMITED kèm gợi ý thuyết minh tĩnh). '
        'Tổng deadline 25 giây gồm retrieval + generation + repair; reconnect SSE (Last-Event-ID) không retry provider.'
    ),
    p(
        'Evidence coverage@6 = số câu có đáp án mà top 6 chứa đủ bằng chứng / tổng câu có đáp án. '
        'Recall theo chunk = số chunk liên quan truy hồi / tổng chunk liên quan đã gán nhãn. Không suy rộng 0 lỗi trên bộ thử thành AI không bao giờ sai.'
    ),
)

add_section(
    'BT05',
    'An toàn AI theo chuẩn OWASP LLM Top 10 [S18]',
    p(
        'Bảng ánh xạ dưới đây đối chiếu các rủi ro trọng yếu trong OWASP Top 10 for Large Language Model Applications [S18] '
        'với biện pháp kiểm soát kỹ thuật ở BT04/BT05 và ca kiểm thử tương ứng tại BT07.'
    ),
    _tb(
        ['Mã rủi ro [S18]', 'Cơ chế phòng vệ trong thiết kế Bảo Tàng 3D', 'Quy tắc và ca kiểm'],
        [
            ['LLM01 Prompt Injection', 'Tách system/developer khỏi dữ liệu nguồn và câu hỏi; làm sạch HTML; không nhận systemPrompt từ client', 'BR12; T41, T101, AI06'],
            ['LLM02 Sensitive Info Disclosure', 'Chỉ đưa đoạn nguồn có quyền sendToProvider vào context; không gửi draft, secret, bằng chứng quyền; log redaction', 'BR03, BR12; T52, T54, T101'],
            ['LLM05 Improper Output Handling', 'Ép OpenAI Structured Outputs json_schema strict (answerBlocks); escape output, không chạy HTML/URL/script từ LLM [S33]', 'BR11; T55, T120'],
            ['LLM06 Excessive Agency', 'Không cấp tool-calling ghi DB/publish/camera tự do; suggestedHotspotIds chỉ gợi ý ID trong allowlist để khách bấm', 'BR11; T101, AI08'],
            ['LLM07 System Prompt Leakage', 'Chặn trích xuất chỉ dẫn hệ thống; generic error envelope không lộ prompt hoặc stack trace', 'BR12; T41, AI08'],
            ['LLM09 Misinformation', 'RRF k=60 [S34] + ràng buộc sourceChunkIds từng answerBlocks + ngưỡng từ chối cosine < 0,32 + đánh giá người rà ≥ 95%', 'BR02, BR10, BR13; T40, T64, T65'],
            ['LLM10 Unbounded Consumption', 'RateLimitBucket Postgres (10/10m, 40/day) + BudgetReservation atomic + trần o200k_base (5000/700) + pg-boss 2/1/10', 'BR14, BR30; T43, T66, T67, T110, T119'],
        ],
        [4.0, 8.8, 3.7],
    ),
)

# ============================================================================
# 5. BT09 SYNC & REFINEMENT (C05, C10, C12, C13, S18, T2-12)
# ============================================================================
# Clean Cách đọc và phạm vi đóng dynamically
replace_section(
    'BT09',
    'Cách đọc và phạm vi đóng',
    p(
        f'Đọc BT02 để hiểu BR/UC, BT04 để tra A01–A{max_api:02d} và bảng dữ liệu, rồi dùng từng F dưới đây làm tiêu chí chia việc. '
        'Mã UI là màn hình, không phải 24 trang độc lập: modal/panel vẫn tính là một bề mặt tương tác cần đặc tả. '
        'Các route giao diện là đề xuất tiếng Việt; API dùng định danh ổn định.'
    ),
    p(
        'P0: 26 chức năng gồm F01–F24, F30, F32. P1: 6 chức năng F25–F29, F31. '
        'Chỉ tiêu nội dung là 1 triển lãm, 3 khu, 12 hồ sơ, 6 model và tour 6 điểm; không suy thành 12 model, ứng dụng VR hoặc AI biết mọi lịch sử Việt Nam. '
        'Số nguồn thực tế phụ thuộc bằng chứng cho từng claim, không ép một nguồn tượng trưng cho đủ số.'
    ),
)

# Clean BT09 Đặc tả các chức năng sẽ xây:
# - Refresh API: lines for all F01..F32 dynamically from API_ROWS
# - Update F01/F03 ({idOrSlug}), F10/F12/F13 ([S18]), F14/F15 (404 vs 403), F16 (headless POSTER), F18 (no 'đồ án', contextualized selfReview)
# - Clean spacing glitches (trongtourrevision, mởpublic, 2retry, tối đa5 phút, xem24 giờ, backup7ngày4tuần, rawTTL24h, 6–12câu, 6step)
# - Preserve F30 Luồng triển khai / Ràng buộc và tình huống lỗi / Nghiệm thu intact for M4's M2_F30_SLA_PATCH!
bt09_spec_blocks = section('BT09', 'Đặc tả các chức năng sẽ xây')['blocks']
BT09_TEXT_FIXES = [
    (
        'selfReview ghi rõ trong đồ án, không coi thẩm định độc lập.',
        'nghiêm cấm selfReview trong quy trình công ty (Phương án A); trường hợp dự phòng Phương án B phải ghi cờ boolean selfReview vào audit schema (actorId, createdAt, append-only) và không coi là thẩm định độc lập.'
    ),
    ('trongtourrevision', 'trong tour revision'),
    ('đủ6step', 'đủ 6 step'),
    ('mởpublic', 'mở public'),
    ('2retry', '2 retry'),
    ('tối đa5 phút', 'tối đa 5 phút'),
    ('xem24 giờ', 'xem 24 giờ'),
    ('backup7ngày4tuần', 'backup 7 ngày 4 tuần'),
    ('rawTTL24h', 'raw TTL 24 giờ'),
    ('6–12câu', '6–12 câu'),
    ('6–12 câu,source', '6–12 câu, source'),
    ('chức năng sẽ xây', 'chức năng sẽ xây'),
]

cur_fid = None
for idx, blk in enumerate(bt09_spec_blocks):
    if blk.get('type') == 'h':
        m = re.match(r'^(F\d{2})\b', blk['text'].strip())
        cur_fid = m.group(1) if m else None
    elif blk.get('type') == 'p' and cur_fid:
        txt = blk['text']
        for a, b in BT09_TEXT_FIXES:
            txt = txt.replace(a, b)
        # Update API: line dynamically for every feature
        if 'API:' in txt and ('Luồng triển khai:' not in txt and 'Ràng buộc' not in txt and 'Nghiệm thu:' not in txt):
            apis = [x[0] for x in API_ROWS if cur_fid in [t.strip() for t in x[5].split(',')]]
            prefix = txt.split('API:', 1)[0]
            txt = prefix + 'API: ' + (', '.join(apis) if apis else 'Không API ghi server; lưu trên thiết bị') + '.'
        # Inject M3 targeted clarifications cleanly into feature blocks (never altering F30 contract blocks)
        if cur_fid == 'F01' and txt.startswith('Luồng triển khai:') and '{idOrSlug}' not in txt:
            txt += ' Hỗ trợ truy vấn công khai qua {idOrSlug} (A02).'
        elif cur_fid == 'F03' and txt.startswith('Luồng triển khai:') and '{idOrSlug}' not in txt:
            txt += ' Hỗ trợ tra cứu chi tiết qua {idOrSlug} (A04).'
        elif cur_fid == 'F10' and txt.startswith('Ràng buộc và tình huống lỗi:') and '[S18]' not in txt:
            txt += ' Áp dụng kiểm soát OWASP LLM Top 10 [S18] (prompt separation, schema strict, chống rò prompt).'
        elif cur_fid == 'F12' and txt.startswith('Ràng buộc và tình huống lỗi:') and '[S18]' not in txt:
            txt += ' Tuân thủ kiểm soát chống bịa đặt LLM09 [S18] với ngưỡng từ chối và ràng buộc nguồn.'
        elif cur_fid == 'F13' and txt.startswith('Ràng buộc và tình huống lỗi:') and '[S18]' not in txt:
            txt += ' Kiểm soát LLM10 [S18] bằng RateLimitBucket Postgres và hàng đợi pg-boss (2/1/10).'
        elif cur_fid == 'F14' and txt.startswith('Ràng buộc và tình huống lỗi:') and 'anti-enumeration' not in txt:
            txt += ' Trả 404 NOT_FOUND cho ID ngoài phạm vi triển lãm được giao (anti-enumeration) và 403 FORBIDDEN khi thiếu vai trò trong phạm vi.'
        elif cur_fid == 'F15' and txt.startswith('Ràng buộc và tình huống lỗi:') and 'chống dò ID' not in txt and 'anti-enumeration' not in txt:
            txt += ' Tài nguyên ngoài phạm vi triển lãm trả 404 (chống dò ID), trong phạm vi nhưng thiếu quyền trả 403.'
        elif cur_fid == 'F16' and txt.startswith('Luồng triển khai:') and 'Playwright' not in txt:
            txt += ' Worker sinh ảnh POSTER 1280×960 bằng Playwright + Headless Chromium + Three.js (hoặc Blender --background dự phòng) kèm luồng EDITOR upload POSTER thủ công qua UI17 khi render lỗi.'
        elif cur_fid == 'F16' and txt.startswith('Ràng buộc và tình huống lỗi:') and 'KHR_mesh_quantization' not in txt:
            txt += ' Chốt nén EXT_meshopt_compression + WebP/KTX2; cấm KHR_mesh_quantization và KHR_materials_transmission.'
        elif cur_fid == 'F29' and txt.startswith('Ràng buộc và tình huống lỗi:') and 'baseContentHash' not in txt:
            txt = txt.replace('sourceHash', 'baseContentHash')
        blk['text'] = txt

# Assert T2-12 invariant on BT09 before finishing BT09 edits
p01_fids = [f[0] for f in FEATURES if f[1] in ('P0', 'P1')]
_check_fid = None
_seen = {}
for blk in bt09_spec_blocks:
    if blk.get('type') == 'h':
        m = re.match(r'^(F\d{2})\b', blk['text'].strip())
        _check_fid = m.group(1) if m else None
        if _check_fid:
            _seen.setdefault(_check_fid, [])
    elif blk.get('type') == 'p' and _check_fid:
        _seen[_check_fid].append(blk['text'])
for _fid in p01_fids:
    _joined = '\n'.join(_seen.get(_fid, []))
    assert re.search(r'Luồng triển khai:\s*\S', _joined), f'{_fid} missing Luồng triển khai'
    assert re.search(r'Ràng buộc và tình huống lỗi:\s*\S', _joined), f'{_fid} missing Ràng buộc'
    assert re.search(r'Nghiệm thu:\s*\S', _joined), f'{_fid} missing Nghiệm thu'

# Update BT09 Hợp đồng giao diện dùng chung (C13 404 vs 403 + B06 CSRF)
ui_shared = section('BT09', 'Hợp đồng giao diện dùng chung')
if ui_shared['blocks'] and ui_shared['blocks'][0].get('type') == 'list':
    items = ui_shared['blocks'][0]['items']
    rule_404 = (
        'Quy tắc phản hồi phân quyền và chống dò ID (anti-enumeration): trả 404 cho đối tượng không tồn tại hoặc nằm ngoài phạm vi triển lãm được giao; '
        'chỉ trả 403 khi đối tượng thuộc phạm vi nhưng vai trò hiện tại không đủ quyền thực hiện. Mọi mutation của khách đính kèm X-CSRF-Token.'
    )
    if not any('anti-enumeration' in it for it in items):
        items.append(rule_404)

# ============================================================================
# 6. DISJOINT EXPORTS FOR M4 INTEGRATION (ADRs, TESTS, SOURCES, FINDINGS)
# ============================================================================
M3_NEW_ADRS = [
    ['ADR17', 'Dùng PostgreSQL RateLimitBucket (atomic SQL INSERT ... ON CONFLICT) cho giới hạn 10/10m và 40/day thay Redis ở P0', 'Khi lưu lượng đa node vượt ngưỡng IOPS của bảng bucket Postgres có số đo thực tế'],
    ['ADR18', 'Tích hợp Better Auth qua Prisma Adapter với route adapter /api/v1/staff/* ↔ /api/auth/*, session 8h/30m/10m, cookieCache: false và CLI bootstrap admin đầu', 'Khi cần SSO doanh nghiệp (OIDC/SAML) hoặc tách Identity Provider độc lập'],
    ['ADR19', 'Dùng TranslationRevision đa thực thể (subjectKind, subjectId, baseRevisionId, baseContentHash) và RoomRevision.locale thay vì khóa ngoại đơn nguồn', 'Khi mở rộng thêm loại thực thể mới ngoài 8 giá trị SubjectKind hiện tại'],
    ['ADR20', 'Tách riêng CameraPreset và Waypoint, gắn ScenePlacement.cameraPresetId và chuẩn hóa Artifact.slug với tra cứu {idOrSlug}', 'Khi nâng cấp lên di chuyển tự do hoặc đồng bộ nhiều người trong P2'],
    ['ADR21', 'Áp dụng guest double-submit X-CSRF-Token + Origin/Referer cho mutation khách và receiptToken/receiptHash + header X-Feedback-Receipt cho A10/A12', 'Khi chuyển sang mô hình tài khoản khách đăng nhập đầy đủ ở giai đoạn mở rộng'],
    ['ADR22', 'Thống nhất trả 404 anti-enumeration cho ID ngoài phạm vi triển lãm (403 khi thiếu vai trò trong phạm vi) và mở A07 cấp POSTER cho SSR/ẩn danh không cần visitor session', 'Khi triển khai CDN edge-auth kiểm tra token cho cả thumbnail công khai'],
    ['ADR23', 'Chốt cứng nén EXT_meshopt_compression + WebP/KTX2 với WASM decoders nội bộ, cấm KHR_mesh_quantization/KHR_materials_transmission, dùng room shell procedural + InstancedMesh và headless POSTER worker', 'Khi thiết bị mục tiêu đổi sang chuẩn WebGPU hoặc phát sinh nhu cầu vật liệu xuyên sáng thực'],
    ['ADR24', 'Dùng container apps/worker chạy pg-boss (2/1/10) + PostgreSQL LISTEN/NOTIFY (polling 500 ms) cho SSE Last-Event-ID, OpenAI Structured Outputs (o200k_base, RRF k=60) và DeletionJournal NDJSON ngoài DB ≥ 28 ngày', 'Khi tải hàng đợi AI hoặc chu kỳ lưu giữ backup thay đổi quy mô lớn'],
]

M3_NEW_TESTS = [
    ['T101', 'Kiểm tra bao phủ OWASP LLM Top 10 [S18]', 'Hệ thống AI có fixture injection, rò prompt, output HTML và excessive agency', 'Chạy kịch bản kiểm chứng 7 nhóm rủi ro [S18] trên A45/A47 và bộ validator', 'Chặn injection/HTML/tool-calling trái phép; không lộ system prompt, nháp hoặc bí mật [S18]'],
    ['T102', 'Quy tắc 404 anti-enumeration ngoài phạm vi', 'Hai triển lãm A và B với tài khoản EDITOR chỉ thuộc triển lãm A', 'Gọi A23, A35, A86–A94 với ID hợp lệ thuộc triển lãm B và ID thuộc A nhưng thiếu quyền', 'ID thuộc B (ngoài phạm vi) trả 404 anti-enumeration; ID thuộc A thiếu vai trò trả 403'],
    ['T103', 'A07 cấp POSTER cho SSR và ẩn danh', 'Release active có AssetVersion ở trạng thái READY kèm POSTER, LOW, HIGH, AUDIO, MASTER', 'Gọi A07 với rendition POSTER không có visitor session, sau đó thử xin MASTER và LOW', 'POSTER trả cho SSR/ẩn danh không cần POST /visitor-sessions; LOW/AUDIO cấp URL ký ≤ 5 phút; MASTER bị chặn'],
    ['T104', 'Feedback receiptToken sau xóa phiên', 'Khách gửi feedback qua A10 nhận receiptToken rồi gọi A11 xóa phiên', 'Dùng A12 kèm header X-Feedback-Receipt: <receiptToken> và thử gọi không có header', 'Có header hợp lệ đối chiếu receiptHash trả status tối thiểu; thiếu hoặc sai token trả 401/404'],
    ['T105', 'Xác thực subjectKind 8 loại trên A25/A26', 'Draft của tất cả 8 loại (ARTIFACT, SOURCE, ROOM, TOUR, HOTSPOT_SET, AUDIO, QUIZ, TRANSLATION)', 'Gửi submit A25 và review A26 cho từng subjectKind và gửi giá trị ngoài enum', '8 loại hợp lệ đi đúng luồng; sai subjectKind trả 422 VALIDATION_ERROR; sai scope trả 404'],
    ['T106', 'Kiểm thử 20 endpoint Admin GET/PATCH mở rộng', 'Dữ liệu mẫu cho UI14–UI24 và tài khoản đủ quyền / thiếu quyền', 'Gọi A75–A85 (GET) và A86–A94 (PATCH) với expectedVersion đúng và expectedVersion cũ', 'Đủ quyền trả 200 kèm rowVersion mới; xung đột trả 409 VERSION_CONFLICT; thiếu quyền trả 403/404'],
    ['T107', 'TranslationRevision stale theo baseContentHash', 'Bản dịch EN gắn baseRevisionId và baseContentHash của ArtifactRevision v1', 'Xuất bản ArtifactRevision v2 làm đổi baseContentHash rồi mở EN và gọi A85/A93', 'Tự động gắn cờ stale, UI hiển thị fallback VI có nhãn; cập nhật qua A93 mới hết stale'],
    ['T108', 'Tra cứu công khai bằng {idOrSlug}', 'Exhibition và Artifact có slug unique và UUID hợp lệ', 'Gọi A02 và A04 bằng UUID, bằng slug và bằng slug thuộc bản nháp chưa publish', 'UUID và slug đã publish trả cùng snapshot; slug bản nháp trả 404'],
    ['T109', 'Tách CameraPreset/Waypoint và cameraPresetId', 'RoomRevision có bounds, danh sách Waypoint và ScenePlacement gắn cameraPresetId', 'Lưu placement trỏ cameraPresetId khác ngữ cảnh và waypoint ngoài bounds', 'Server từ chối 422; CameraPreset và Waypoint tách bảng độc lập'],
    ['T110', 'RateLimitBucket PostgreSQL không Redis', 'Bảng RateLimitBucket cấu hình ngưỡng 10/10m và 40/day', 'Gửi 11 request trong 10 phút và mô phỏng 41 request trong ngày từ cùng scopeKey', 'Request thứ 11 và 41 nhận 429 RATE_LIMITED kèm retryAfterSeconds; upsert SQL không race condition'],
    ['T111', 'Better Auth adapter, cookieCache và bootstrap', 'DB trống và DB có RoleAssignment thay đổi sau đăng nhập', 'Chạy CLI bootstrap hai lần; disable role rồi gọi API /api/v1/staff/* với cookie cũ', 'Bootstrap chỉ tạo admin đầu khi DB trống; cookieCache: false khiến revoke có hiệu lực ngay; session 8h/30m/10m'],
    ['T112', 'Guest CSRF double-submit và Origin/Referer', 'Phiên khách có cookie CSRF đang hoạt động', 'Gửi mutation A10, A11, A45, A48, A62, A64 thiếu X-CSRF-Token hoặc sai Origin', 'Server chặn ngay 403/422; chỉ cho phép khi X-CSRF-Token và Origin/Referer khớp'],
    ['T113', 'DeletionJournal NDJSON ngoài DB ≥ 28 ngày', 'Thực hiện A11 tạo DeletionJournal NDJSON trên object storage ngoài DB snapshots', 'Restore DB từ snapshot cũ trước thời điểm xóa rồi chạy job khôi phục', 'Kiểm tra tệp NDJSON có SHA-256 hợp lệ, retention ≥ 28 ngày và tombstone được replay trước khi mở traffic'],
    ['T114', 'Envelope JSON, cursor base64 và error.code', 'Danh sách hiện vật cùng tiêu đề và các ca lỗi 400..503', 'Phân trang bằng nextCursor base64 và kích hoạt từng mã lỗi canonical', 'Không trùng/mất item khi lật trang; mọi lỗi đúng schema code, message, fieldErrors, requestId'],
    ['T115', 'Cột vật lý DB, unaccent và vector index', 'PostgreSQL có unaccent, pg_trgm, pgvector HNSW/IVFFlat và Quiz MULTI EXACT_SET', 'Tìm tiếng Việt không dấu, lọc vector theo quyền, chấm câu MULTI thiếu một đáp án', 'Tìm có/không dấu khớp nhau; vector filter đúng scope; EXACT_SET chỉ tính đúng khi khớp đủ tập'],
    ['T116', 'Worker sinh ảnh POSTER headless và fallback', 'GLB hợp lệ, GLB gây lỗi render trắng và quyền EDITOR trên UI17', 'Chạy job asset.poster qua Playwright + Headless Chromium + Three.js và kích hoạt lỗi render', 'GLB chuẩn tự tạo PNG POSTER 1280×960; khi lỗi worker bắt buộc EDITOR upload POSTER thủ công'],
    ['T117', 'Ngân sách tải 3D ≤ 5 MB và room shell procedural', 'Mạng 10 Mbps RTT 100 ms; phòng 3 khu dùng room shell procedural + InstancedMesh bệ', 'Đo lạnh lần tải đầu tới lúc xoay được Focal Model #1 bản LOW', 'Focal Model ≤ 3 MB, tổng tải đầu ≤ 5 MB, cảnh ≤ 300.000 tam giác và ≤ 120 draw calls'],
    ['T118', 'Allowlist/Denylist glTF và WASM decoders', 'Bộ fixture GLB dùng EXT_meshopt_compression/WebP/KTX2 và GLB chứa KHR_mesh_quantization/KHR_materials_transmission', 'Upload và finalize từng GLB qua A33/A34', 'Allowlist hợp lệ qua gate và giải mã bằng WASM; denylist bị từ chối 422 ngay tại worker'],
    ['T119', 'Hàng đợi pg-boss 2/1/10 và SSE Last-Event-ID', 'Container apps/worker chạy pg-boss với 12 request AI đồng thời', 'Gửi 12 request qua A45 và ngắt/nối lại SSE A47 kèm Last-Event-ID', '2 job chạy song song, 10 job chờ, request thứ 11 vào hàng nhận 429; reconnect qua LISTEN/NOTIFY hoặc polling 500 ms không gọi lại LLM'],
    ['T120', 'Structured Outputs, o200k_base và RRF k=60', 'Câu hỏi dev/holdout với tư liệu tiếng Việt có ngưỡng cosine thấp và hợp lệ', 'Chạy pipeline retrieval RRF k=60, đếm token o200k_base và kiểm JSON Schema answerBlocks', 'Vượt cap hoặc cosine < 0,32 bị từ chối an toàn; output khớp json_schema strict của answerBlocks và sourceChunkIds'],
]

M3_NEW_SOURCES = [
    ['S25', 'Better Auth', 'Prisma Adapter', 'https://better-auth.com/docs/adapters/prisma', 'Cấu hình lưu bảng xác thực Better Auth trên PostgreSQL thông qua Prisma ORM.'],
    ['S26', 'PostgreSQL', 'unaccent — text search dictionary', 'https://www.postgresql.org/docs/current/unaccent.html', 'Từ điển bỏ dấu tiếng Việt cho tìm kiếm lexical trên PostgreSQL.'],
    ['S27', 'PostgreSQL', 'INSERT ON CONFLICT (Upsert)', 'https://www.postgresql.org/docs/current/sql-insert.html', 'Cơ chế upsert nguyên tử dùng cho RateLimitBucket không cần Redis.'],
    ['S28', 'Khronos Group', 'glTF 2.0 Extensions Registry', 'https://github.com/KhronosGroup/glTF/tree/main/extensions', 'Đặc tả chuẩn các extension glTF 2.0 để xây dựng allowlist và denylist ở worker.'],
    ['S29', 'glTF Transform', 'KHR_texture_basisu & EXT_texture_webp', 'https://gltf-transform.dev/modules/extensions/classes/KHRTextureBasisu', 'Đóng gói texture WebP và KTX2 Basis Universal cho bản LOW và HIGH.'],
    ['S30', 'Playwright', 'Screenshots & Headless Rendering', 'https://playwright.dev/docs/screenshots', 'Chụp ảnh tự động bằng Headless Chromium cho worker sinh ảnh POSTER từ GLB.'],
    ['S31', 'MDN Web Docs', 'Using Server-Sent Events (Last-Event-ID)', 'https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events', 'Chuẩn giao thức SSE và khôi phục luồng sự kiện qua header Last-Event-ID.'],
    ['S32', 'OWASP', 'Cross-Site Request Forgery Prevention Cheat Sheet', 'https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html', 'Mẫu double-submit X-CSRF-Token và kiểm tra Origin/Referer cho mutation của khách.'],
    ['S33', 'OpenAI', 'Structured Outputs & Tokenization', 'https://developers.openai.com/api/docs/guides/structured-outputs', 'Ép đầu ra JSON Schema strict (answerBlocks) và đếm token bằng o200k_base/cl100k_base.'],
    ['S34', 'Cormack, Clarke & Buettcher', 'Reciprocal Rank Fusion outperforms Condorcet and individual Rank Learning Methods (SIGIR 2009)', 'https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf', 'Cơ sở công thức trộn thứ hạng RRF với hằng số chuẩn k = 60 cho hybrid retrieval.'],
]

M3_NEW_FINDINGS = [
    ['RV17', 'Dữ liệu & Schema', 'TranslationRevision dùng sourceRevisionId đơn nguồn, thiếu RoomRevision.locale, thiếu Artifact.slug, CameraPreset gộp chung Waypoint và thiếu các cột vật lý', 'Cập nhật TranslationRevision (subjectKind, baseRevisionId, baseContentHash), thêm RoomRevision.locale, Artifact.slug, CameraPreset/Waypoint tách riêng, ScenePlacement.cameraPresetId và bảng enum/index PostgreSQL', 'BT04, BT09; T107–T109, T115'],
    ['RV18', 'Hợp đồng API', 'Thiếu 20 endpoint Admin GET/PATCH (UI14–UI24), A25/A26 thiếu subjectKind, A10/A12 thiếu receiptToken, thiếu JSON/cursor/error.code chuẩn và quy tắc 404 anti-enumeration', 'Bổ sung A75–A94 (94 API), cập nhật A02/A04 {idOrSlug}, A25/A26 8-type subjectKind, receiptToken/receiptHash, base64 cursor, error.code 400–503 và quy tắc 404 ngoài phạm vi vs 403', 'BT04, BT09; T102, T104–T106, T114'],
    ['RV19', 'Truy cập & Bảo mật', 'A07 mâu thuẫn với SSR ẩn danh UI01–UI03, thiếu cơ chế CSRF cho khách, chưa chốt RateLimitBucket không Redis và DeletionJournal ngoài DB', 'Mở A07 POSTER công khai cho SSR/ẩn danh không cần visitor session (giữ LOW/HIGH/AUDIO/MASTER private), thêm double-submit X-CSRF-Token + Origin/Referer, RateLimitBucket PostgreSQL (10/10m, 40/day) và DeletionJournal NDJSON ≥ 28 ngày', 'BT03, BT04, BT07; T103, T110, T112, T113'],
    ['RV20', 'Xác thực nhân sự', 'Chưa rõ ánh xạ /api/v1/staff/* với Better Auth, thiếu adapter Prisma và cấu hình cookieCache: false', 'Chốt Better Auth + Prisma Adapter (/api/v1/staff/* ↔ /api/auth/*), session 8h/30m/10m, cookieCache: false, RoleAssignment từ DB và CLI bootstrap admin đầu', 'BT04; T111'],
    ['RV21', 'Pipeline 3D & Nén', 'Ngân sách tải thiếu phân rã ≤ 3 MB / ≤ 5 MB, chưa chốt định dạng room shell, dùng từ ngữ mở "khi pipeline hỗ trợ" và thiếu denylist glTF', 'Chốt LOW (≤ 3 MB, 1K WebP) / HIGH (≤ 8 MB, 2K KTX2), room shell procedural + InstancedMesh bệ, 300.000 tris / 120 draw calls, WASM decoders, allowlist và denylist cấm KHR_mesh_quantization/KHR_materials_transmission', 'BT03; T117, T118'],
    ['RV22', 'Sinh POSTER & Sơ đồ', 'Chưa đặc tả worker sinh POSTER tự động và thiếu sơ đồ bố trí 3D cùng wireframe giao diện', 'Đặc tả asset.poster bằng Playwright + Headless Chromium + Three.js (Blender --background dự phòng) kèm fallback EDITOR upload UI17; bổ sung 3 sơ đồ kiến trúc không gian & wireframe', 'BT03, BT04, BT09; T116'],
    ['RV23', 'AI, SSE & OWASP S18', 'Chưa chốt pg-boss/LISTEN-NOTIFY, JSON Schema strict, tokenizer o200k_base, RRF k=60 và S18 chưa được ánh xạ vào BT05/BT07', 'Đặc tả pg-boss (2/1/10) trên apps/worker + LISTEN/NOTIFY + polling 500 ms + Last-Event-ID, Structured Outputs answerBlocks, o200k_base, RRF k=60, ngưỡng từ chối và bảng OWASP LLM Top 10 [S18]', 'BT04, BT05, BT07, BT09; T101, T119, T120'],
    ['RV24', 'Ngôn ngữ & Chuẩn hóa', 'BT03/BT04/BT09 ở hồ sơ v2.0 trước rà soát còn ngữ cảnh học thuật, thương hiệu cũ, định hướng vận hành đơn lẻ, ngày phát hành cũ, cờ audit selfReview boolean chưa nêu quy tắc nghiêm cấm ở Phương án A, thiếu S22 ngoài BT08 và một số lỗi ghép từ', 'Chuyển ngữ cảnh dự án công ty (Phương án A/B), cập nhật 30/11/2026, nghiêm cấm selfReview ở Phương án A, trích [S21, S22, S23], sửa lỗi ghép chữ và thay thế các rewrite ẩn của polish_text', 'BT03, BT04, BT05, BT09'],
]
