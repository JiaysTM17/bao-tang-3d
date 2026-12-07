# This module renders M3 architectural/UI diagrams and injects them into DOCS by section title.
from pathlib import Path
import math
import re
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
DIR_99 = HERE if HERE.name == '99_Ho_so_tao_tai_lieu' else HERE.parent
ROOT = DIR_99.parent
SO_DO = DIR_99 / 'so_do'
SO_DO.mkdir(parents=True, exist_ok=True)

FONT_REG = 'C:/Windows/Fonts/segoeui.ttf'
FONT_BOLD = 'C:/Windows/Fonts/segoeuib.ttf'
FONT_MONO = 'C:/Windows/Fonts/consola.ttf'


def _font(path, size):
    return ImageFont.truetype(path, size)


def _wrap_text(draw, text, font, max_w):
    lines = []
    for para in text.split('\n'):
        words = para.split(' ')
        if not words:
            lines.append('')
            continue
        cur = words[0]
        for w in words[1:]:
            test = cur + ' ' + w
            bb = draw.textbbox((0, 0), test, font=font)
            if (bb[2] - bb[0]) <= max_w:
                cur = test
            else:
                lines.append(cur)
                cur = w
        lines.append(cur)
    return lines


def _draw_wrapped(draw, xy, text, font, fill, max_w, line_gap=6):
    x, y = xy
    lines = _wrap_text(draw, text, font, max_w)
    cy = y
    for ln in lines:
        bb = draw.textbbox((0, 0), ln or 'Ag', font=font)
        h = max(bb[3] - bb[1], font.size)
        if ln:
            draw.text((x, cy), ln, font=font, fill=fill)
        cy += h + line_gap
    return cy


def _draw_pill(draw, x, y, text, font, bg, fg, border=None, pad_x=12, pad_y=6, radius=10):
    bb = draw.textbbox((0, 0), text, font=font)
    tw = bb[2] - bb[0]
    th = bb[3] - bb[1]
    rect = (x, y, x + tw + pad_x * 2, y + th + pad_y * 2)
    draw.rounded_rectangle(rect, radius=radius, fill=bg, outline=border, width=2 if border else 0)
    draw.text((x + pad_x, y + pad_y - bb[1]), text, font=font, fill=fg)
    return rect[2], rect[3]


def _draw_arrow(draw, p1, p2, color='#DC2626', width=4, head_len=16, dashed=False):
    x1, y1 = p1
    x2, y2 = p2
    if dashed:
        dist = math.hypot(x2 - x1, y2 - y1)
        steps = max(1, int(dist / 22))
        for i in range(0, steps, 2):
            t0 = i / steps
            t1 = min(1.0, (i + 1.2) / steps)
            draw.line(
                [(x1 + (x2 - x1) * t0, y1 + (y2 - y1) * t0),
                 (x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1)],
                fill=color, width=width,
            )
    else:
        draw.line([p1, p2], fill=color, width=width)
    ang = math.atan2(y2 - y1, x2 - x1)
    pts = [
        (x2, y2),
        (x2 - head_len * math.cos(ang - 0.42), y2 - head_len * math.sin(ang - 0.42)),
        (x2 - head_len * math.cos(ang + 0.42), y2 - head_len * math.sin(ang + 0.42)),
    ]
    draw.polygon(pts, fill=color)


def _draw_header(draw, width, title, subtitle):
    f_title = _font(FONT_BOLD, 34)
    f_sub = _font(FONT_REG, 21)
    draw.rectangle((0, 0, width, 118), fill='#F8FAFC')
    draw.line([(0, 118), (width, 118)], fill='#CBD5E1', width=2)
    draw.text((48, 20), title, font=f_title, fill='#0F172A')
    draw.text((48, 72), subtitle, font=f_sub, fill='#334155')


def render_spatial_3d():
    W, H = 2200, 1375
    im = Image.new('RGB', (W, H), '#FFFFFF')
    d = ImageDraw.Draw(im)

    _draw_header(
        d, W,
        'Sơ đồ bố trí không gian 3D, 12 vị trí hiện vật (HV01–HV12) và tour 6 điểm',
        'Room shell procedural (≤ 0,2 MB) + Bệ GLB InstancedMesh (≤ 0,1 MB) | Trần phòng: ≤ 300.000 tam giác (300k tris), ≤ 120 draw calls | Tải đầu ≤ 5 MB',
    )

    f_ztitle = _font(FONT_BOLD, 24)
    f_card_t = _font(FONT_BOLD, 20)
    f_card_b = _font(FONT_REG, 18)
    f_mono = _font(FONT_MONO, 15)
    f_mono_b = _font(FONT_BOLD, 16)

    # Outer floorplan boundary (RoomRevision.bounds)
    d.rounded_rectangle((44, 136, 2156, 940), radius=14, fill='#F8FAFC', outline='#475569', width=3)
    _draw_pill(d, 64, 150, 'RoomRevision.bounds (va chạm camera / no-wall-clip)', f_mono, '#E2E8F0', '#1E293B', '#94A3B8')
    _draw_pill(d, 1540, 150, 'Lối vào · Waypoint WP00 (2D / Keyboard Parity)', f_mono_b, '#EDE9FE', '#5B21B6', '#7C3AED')

    zones = [
        {
            'x1': 64, 'x2': 726, 'title': 'KHU 1 · Vật liệu và kỹ thuật',
            'accent': '#1D4ED8', 'tint': '#EFF6FF', 'card_border': '#93C5FD',
            'cards': [
                ('HV01 · Focal 3D (LOW ≤ 3 MB)', 'Trống đồng / đúc minh họa', 'WP01 · CP01 · Điểm tour #1', '#7C3AED', '#F5F3FF', True),
                ('HV02 · 3D GLB (LOW ≤ 1,5 MB)', 'Bình / bát gốm có hồ sơ', 'WP02 · CP02 · Điểm tour #2', '#0F766E', '#F0FDFA', True),
                ('HV03 · 2D Wall Panel', 'Công cụ đá / đồng (2D)', 'Ảnh + Nguồn + So sánh', '#475569', '#F1F5F9', False),
                ('HV04 · 2D Wall Panel', 'Quy trình chế tác minh họa', 'Sơ đồ 2D + Chú thích', '#475569', '#F1F5F9', False),
            ],
        },
        {
            'x1': 769, 'x2': 1431, 'title': 'KHU 2 · Hoa văn và ý nghĩa',
            'accent': '#B45309', 'tint': '#FFFBEB', 'card_border': '#FCD34D',
            'cards': [
                ('HV05 · 3D GLB (LOW ≤ 1,5 MB)', 'Bình gốm họa tiết & hotspot', 'WP03 · CP03 · Điểm tour #3', '#0F766E', '#F0FDFA', True),
                ('HV06 · 3D GLB (LOW ≤ 1,5 MB)', 'Mảng chạm / phù điêu nhỏ', 'WP04 · CP04 · Điểm tour #4', '#0F766E', '#F0FDFA', True),
                ('HV07 · 2D Wall Panel', 'Mẫu dệt / thêu có xuất xứ', 'Credit tác giả & cộng đồng', '#475569', '#F1F5F9', False),
                ('HV08 · 2D Wall Panel', 'Vật trang trí kiến trúc', 'Ảnh & sơ đồ được phép', '#475569', '#F1F5F9', False),
            ],
        },
        {
            'x1': 1474, 'x2': 2136, 'title': 'KHU 3 · Đời sống và giao lưu',
            'accent': '#047857', 'tint': '#ECFDF5', 'card_border': '#6EE7B7',
            'cards': [
                ('HV09 · 3D GLB (LOW ≤ 1,5 MB)', 'Trang phục mannequin tĩnh', 'WP05 · CP05 · Điểm tour #5', '#0F766E', '#F0FDFA', True),
                ('HV10 · 3D GLB (LOW ≤ 1,5 MB)', 'Nhạc cụ có hồ sơ & quyền', 'WP06 · CP06 · Điểm tour #6', '#0F766E', '#F0FDFA', True),
                ('HV11 · 2D Wall Panel', 'Dụng cụ lao động / sinh hoạt', 'Tài liệu + Câu hỏi AI', '#475569', '#F1F5F9', False),
                ('HV12 · 2D Wall Panel', 'Vật trao đổi / giao thương', 'Bối cảnh giao lưu khu vực', '#475569', '#F1F5F9', False),
            ],
        },
    ]

    wp_centers = []
    for z in zones:
        zx1, zx2 = z['x1'], z['x2']
        d.rounded_rectangle((zx1, 206, zx2, 916), radius=12, fill=z['tint'], outline=z['accent'], width=3)
        d.rectangle((zx1 + 2, 208, zx2 - 2, 266), fill=z['accent'])
        d.text((zx1 + 18, 220), z['title'], font=f_ztitle, fill='#FFFFFF')

        # 2x2 grid of exhibit pedestals / wall panels inside each zone
        cw, ch = 304, 260
        positions = [
            (zx1 + 18, 290),
            (zx1 + 340, 290),
            (zx1 + 18, 620),
            (zx1 + 340, 620),
        ]
        for idx_c, (c_title, c_desc, c_meta, badge_fg, badge_bg, is_3d) in enumerate(z['cards']):
            cx, cy = positions[idx_c]
            d.rounded_rectangle((cx, cy, cx + cw, cy + ch), radius=10, fill='#FFFFFF', outline=badge_fg if is_3d else '#94A3B8', width=3 if is_3d else 2)
            # Top badge strip
            d.rounded_rectangle((cx + 10, cy + 12, cx + cw - 10, cy + 50), radius=6, fill=badge_bg, outline=badge_fg, width=1)
            d.text((cx + 20, cy + 19), c_title, font=f_mono_b, fill=badge_fg)
            _draw_wrapped(d, (cx + 14, cy + 64), c_desc, f_card_t, '#0F172A', cw - 28, 4)
            _draw_wrapped(d, (cx + 14, cy + 142), c_meta, f_card_b, '#334155', cw - 28, 4)
            if is_3d:
                _draw_pill(d, cx + 12, cy + 206, 'Bệ InstancedMesh + 2–4 Hotspot', f_mono, '#F1F5F9', '#0F172A', '#CBD5E1', pad_x=8, pad_y=4)
                wp_centers.append((cx + cw // 2, cy + ch + 34))
            else:
                _draw_pill(d, cx + 12, cy + 206, 'Tường procedural 2D', f_mono, '#F8FAFC', '#475569', '#CBD5E1', pad_x=8, pad_y=4)

    # Draw Tour 6-stop path connecting WP01..WP06 cleanly in the corridor band y=582
    tour_pts = [
        (wp_centers[0][0], 582),  # Stop 1 (HV01)
        (wp_centers[1][0], 582),  # Stop 2 (HV02)
        (wp_centers[2][0], 582),  # Stop 3 (HV05)
        (wp_centers[3][0], 582),  # Stop 4 (HV06)
        (wp_centers[4][0], 582),  # Stop 5 (HV09)
        (wp_centers[5][0], 582),  # Stop 6 (HV10)
    ]
    for i in range(len(tour_pts) - 1):
        x1, y1 = tour_pts[i]
        x2, y2 = tour_pts[i + 1]
        _draw_arrow(d, (x1 + 26, y1), (x2 - 26, y2), color='#DC2626', width=4, dashed=True)

    # Doorway badges drawn above/cleanly over corridor gap
    for gap_x in (726, 1431):
        d.rounded_rectangle((gap_x - 2, 558, gap_x + 45, 606), radius=6, fill='#FEF2F2', outline='#DC2626', width=2)
        d.text((gap_x + 7, 571), 'Cửa', font=f_mono_b, fill='#DC2626')

    for idx_t, (tx, ty) in enumerate(tour_pts, 1):
        d.ellipse((tx - 24, ty - 24, tx + 24, ty + 24), fill='#DC2626', outline='#FFFFFF', width=3)
        d.text((tx - 7, ty - 14), str(idx_t), font=_font(FONT_BOLD, 20), fill='#FFFFFF')
    _draw_pill(d, 72, 566, 'Tour 6 điểm →', f_mono, '#FEF2F2', '#B91C1C', '#FCA5A5', pad_x=8, pad_y=4)

    # Bottom 3 summary cards (y: 960..1335)
    cards = [
        (
            64, '1. Phân bổ Payload Khởi Đầu (≤ 5 MB)', '#7C3AED', '#F5F3FF',
            '• Focal Model #1 (HV01 LOW): ≤ 3,0 MB\n'
            '• Room shell procedural (≤ 12 draw calls): ≤ 0,2 MB\n'
            '• Bệ trưng bày GLB InstancedMesh (1 draw call): ≤ 0,1 MB\n'
            '• WASM (meshopt_decoder.wasm + basis_transcoder.wasm): ≤ 0,3 MB\n'
            '• HTML + Manifest A05 + POSTER A07 + UI: ≤ 1,4 MB\n'
            '• 5 model LOW còn lại tải nối tiếp (tổng phòng ≤ 12 MB)'
        ),
        (
            769, '2. Hợp đồng Tour 6 Điểm & Camera (C06)', '#DC2626', '#FEF2F2',
            '• Lộ trình cố định: Stop 1 (HV01) → 2 (HV02) → 3 (HV05) → 4 (HV06) → 5 (HV09) → 6 (HV10)\n'
            '• Tách biệt CameraPreset (góc nhìn) và Waypoint (điểm di chuyển)\n'
            '• ScenePlacement.cameraPresetId FK tham chiếu CameraPreset hợp lệ\n'
            '• Kiểm tra va chạm theo RoomRevision.bounds; bàn phím & 2D tương đương\n'
            '• Không tự di chuyển camera từ output AI (chỉ gợi ý qua click)'
        ),
        (
            1474, '3. Chuẩn Nén, LOD & Sinh POSTER (B12/B14)', '#0F766E', '#F0FDFA',
            '• Bắt buộc 3 rendition: LOW (1K WebP, ≤ 3 MB), HIGH (2K KTX2, ≤ 8 MB), POSTER (1280×960)\n'
            '• Allowlist: EXT_meshopt_compression, EXT_texture_webp, KHR_texture_basisu, KHR_materials_unlit\n'
            '• Denylist (cấm): KHR_mesh_quantization, KHR_materials_transmission, KHR_draco_mesh_compression\n'
            '• Worker asset.poster: Playwright + Headless Chromium + Three.js (hoặc Blender --background) + fallback EDITOR upload'
        ),
    ]
    for cx, title, border, bg, body in cards:
        cw = 662
        d.rounded_rectangle((cx, 960, cx + cw, 1340), radius=12, fill='#FFFFFF', outline=border, width=3)
        d.rectangle((cx + 2, 962, cx + cw - 2, 1014), fill=bg)
        d.line([(cx, 1014), (cx + cw, 1014)], fill=border, width=2)
        d.text((cx + 18, 974), title, font=_font(FONT_BOLD, 22), fill=border)
        _draw_wrapped(d, (cx + 18, 1030), body, _font(FONT_REG, 18), '#1E293B', cw - 36, 7)

    out = SO_DO / 'bo_tri_khong_gian_3d.png'
    im.save(out)
    return out


def render_wireframe_desktop_mobile():
    W, H = 2200, 1375
    im = Image.new('RGB', (W, H), '#FFFFFF')
    d = ImageDraw.Draw(im)

    _draw_header(
        d, W,
        'Wireframe giao diện khách tham quan: Desktop (≥ 1280 px) và Mobile (360 px) — UI01–UI13',
        'Nhất quán dữ liệu 3D + 2D tương đương + Hỏi AI có căn cứ | Nút cảm ứng 44×44 CSS px | Contrast ≥ 4,5:1 | A07 POSTER công khai SSR',
    )

    f_sec = _font(FONT_BOLD, 22)
    f_lbl = _font(FONT_BOLD, 19)
    f_body = _font(FONT_REG, 17)
    f_mono = _font(FONT_MONO, 16)
    f_mono_b = _font(FONT_BOLD, 16)

    # LEFT FRAME: Desktop Viewport (x: 48..1468, y: 136..1170)
    d.rounded_rectangle((48, 136, 1468, 1170), radius=14, fill='#F8FAFC', outline='#334155', width=3)
    d.rectangle((50, 138, 1466, 182), fill='#1E293B')
    d.text((70, 147), 'DESKTOP VIEWPORT (≥ 1280×800) · UI04 Phòng 3D / UI05 Xem riêng + UI06 AI + UI07 Nguồn', font=f_lbl, fill='#FFFFFF')

    # App Top Bar
    d.rounded_rectangle((66, 196, 1450, 260), radius=8, fill='#FFFFFF', outline='#CBD5E1', width=2)
    nav_pills = [
        ('Bảo Tàng 3D (UI01)', '#EFF6FF', '#1D4ED8'),
        ('Tìm lọc (UI02)', '#F1F5F9', '#0F172A'),
        ('Tour 6 điểm (UI08)', '#FEF2F2', '#B91C1C'),
        ('Quiz (UI09)', '#F1F5F9', '#0F172A'),
        ('So sánh (UI10)', '#F1F5F9', '#0F172A'),
        ('Đã lưu (UI11)', '#F1F5F9', '#0F172A'),
        ('Báo sai/Xóa (UI12)', '#F1F5F9', '#0F172A'),
        ('VI | EN', '#ECFDF5', '#047857'),
        ('Chế độ 2D', '#F5F3FF', '#6D28D9'),
        ('Nhân sự (UI13)', '#F1F5F9', '#334155'),
    ]
    nx = 80
    for txt, bg, fg in nav_pills:
        rx, _ = _draw_pill(d, nx, 210, txt, f_mono_b, bg, fg, '#CBD5E1', pad_x=10, pad_y=5, radius=6)
        nx = rx + 8

    # 3D Canvas Area (x: 66..976, y: 278..1056)
    d.rounded_rectangle((66, 278, 976, 1056), radius=10, fill='#0F172A', outline='#334155', width=2)
    _draw_pill(d, 86, 296, 'UI04/UI05 Three.js WebGL2 Canvas · Khu 1: Vật liệu & kỹ thuật', f_mono_b, '#1E293B', '#E2E8F0', '#475569')
    _draw_pill(d, 86, 344, 'Nhãn trung thực: ILLUSTRATION · Scale: ILLUSTRATIVE (tắt thước đo)', f_mono_b, '#FFFBEB', '#B45309', '#F59E0B')
    _draw_pill(d, 690, 296, 'LOD: LOW (≤ 3 MB) | Đổi HIGH', f_mono, '#0F766E', '#FFFFFF', '#14B8A6')

    # Stylized 3D artifact placeholder pedestal + hotspots
    d.ellipse((350, 470, 690, 770), fill='#1E293B', outline='#38BDF8', width=3)
    d.rounded_rectangle((410, 560, 630, 690), radius=14, fill='#92400E', outline='#FBBF24', width=3)
    d.text((442, 608), 'HV01 · Trống đồng', font=f_lbl, fill='#FEF3C7')
    d.text((456, 638), '(Meshopt + WebP)', font=f_mono, fill='#FDE68A')
    # Hotspots
    for hx, hy, hl in [(420, 520, 'HS01'), (610, 575, 'HS02'), (520, 725, 'HS03')]:
        d.ellipse((hx - 24, hy - 24, hx + 24, hy + 24), fill='#DC2626', outline='#FFFFFF', width=3)
        d.text((hx - 18, hy - 10), hl, font=f_mono_b, fill='#FFFFFF')

    # Fallback & loading notice
    _draw_pill(d, 86, 932, 'POSTER A07 sẵn sàng tức thì · Mất WebGL tự chuyển 2D (giữ ngữ cảnh)', f_mono, '#1E293B', '#93C5FD', '#3B82F6')

    # Bottom Waypoint & Orbit Toolbar
    d.rounded_rectangle((86, 984, 956, 1042), radius=8, fill='#1E293B', outline='#475569', width=2)
    bx = 100
    for btxt in ['WP01', 'WP02', 'WP03', 'WP04', 'WP05', 'WP06', 'Reset góc nhìn', 'Thoát 3D → 2D']:
        rx, _ = _draw_pill(d, bx, 996, btxt, f_mono_b, '#334155', '#FFFFFF', '#64748B', pad_x=10, pad_y=5, radius=6)
        bx = rx + 8

    # Bottom Desktop Status Bar
    d.rounded_rectangle((66, 1074, 976, 1150), radius=8, fill='#FFFFFF', outline='#CBD5E1', width=2)
    _draw_wrapped(
        d, (84, 1086),
        'Hợp đồng tương tác: Bàn phím (Tab / Enter / Escape) chọn đủ điểm nhìn & hotspot; không khóa cuộn trang ngoài canvas; Reduced Motion bỏ chuyển động bay.',
        f_body, '#334155', 860, 4,
    )

    # Right Inspector Panel (x: 996..1450, y: 278..1150)
    d.rounded_rectangle((996, 278, 1450, 1150), radius=10, fill='#FFFFFF', outline='#334155', width=2)
    # Tabs
    tx = 1010
    for tname, active in [('Giới thiệu (UI03)', False), ('Nguồn (UI07)', False), ('Hỏi AI (UI06)', True)]:
        bg = '#1D4ED8' if active else '#F1F5F9'
        fg = '#FFFFFF' if active else '#334155'
        rx, _ = _draw_pill(d, tx, 294, tname, _font(FONT_BOLD, 15), bg, fg, '#94A3B8', pad_x=8, pad_y=6, radius=6)
        tx = rx + 6

    # Pinned Context Banner
    d.rounded_rectangle((1012, 348, 1434, 412), radius=8, fill='#EFF6FF', outline='#3B82F6', width=2)
    _draw_wrapped(d, (1026, 358), 'Đang hỏi về: HV01 · Trống đồng (v1) · contextEpoch=4', f_mono_b, '#1E3A8A', 392, 4)

    # AnswerBlocks Card
    d.rounded_rectangle((1012, 430, 1434, 780), radius=8, fill='#F8FAFC', outline='#CBD5E1', width=2)
    d.text((1026, 444), 'Trả lời có căn cứ (answerBlocks):', font=f_lbl, fill='#0F172A')
    _draw_wrapped(
        d, (1026, 480),
        '[Khối 1 · FACT] Mặt trống đúc bằng hợp kim đồng với hoa văn hình học đồng tâm [S03 · tr.2].\n\n'
        '[Khối 2 · DISPUTED] Tài liệu ghi nhận hai giả thuyết niên đại; bản 3D là minh họa không thay bản quét gốc [S03 · tr.4].',
        f_body, '#1E293B', 392, 5,
    )
    _draw_pill(d, 1026, 680, 'Mở đoạn nguồn [S03 · tr.2]', f_mono_b, '#ECFDF5', '#047857', '#6EE7B7')
    _draw_pill(d, 1026, 728, 'Gợi ý hotspot: HS01 (click để chuyển)', f_mono_b, '#FEF2F2', '#B91C1C', '#FCA5A5')

    # Question Input + SSE + CSRF notice
    d.rounded_rectangle((1012, 798, 1434, 920), radius=8, fill='#FFFFFF', outline='#94A3B8', width=2)
    _draw_wrapped(d, (1026, 810), 'Nhập câu hỏi (≤ 1000 ký tự)...\nSSE Last-Event-ID | X-CSRF-Token', f_body, '#64748B', 392, 6)
    _draw_pill(d, 1026, 874, 'Gửi câu hỏi (A45)', f_mono_b, '#1D4ED8', '#FFFFFF', '#1E40AF')
    _draw_pill(d, 1230, 874, 'Hủy SSE (A48)', f_mono_b, '#F1F5F9', '#334155', '#94A3B8')

    # Quick Links (UI12 Feedback + UI09 Quiz + Fallback)
    d.rounded_rectangle((1012, 938, 1434, 1134), radius=8, fill='#F8FAFC', outline='#CBD5E1', width=2)
    _draw_wrapped(
        d, (1026, 952),
        'Liên kết ngữ cảnh:\n'
        '• Báo sai câu trả lời → UI12 (nhận receiptToken)\n'
        '• Xóa phiên & dữ liệu → A11 (kèm X-CSRF-Token)\n'
        '• Lỗi 429 / mất mạng → Tự mở Thuyết minh tĩnh',
        f_body, '#334155', 392, 6,
    )

    # RIGHT FRAME: Mobile Viewport (x: 1500..2152, y: 136..1170)
    d.rounded_rectangle((1500, 136, 2152, 1170), radius=24, fill='#F8FAFC', outline='#334155', width=4)
    d.rectangle((1504, 140, 2148, 184), fill='#1E293B')
    d.text((1526, 149), 'MOBILE (360×780 px) · Touch ≥ 44×44 px', font=f_lbl, fill='#FFFFFF')

    # Mobile Top Bar
    d.rounded_rectangle((1520, 200, 2132, 268), radius=8, fill='#FFFFFF', outline='#CBD5E1', width=2)
    _draw_pill(d, 1532, 214, '← 44×44', f_mono_b, '#F1F5F9', '#0F172A', '#94A3B8')
    d.text((1642, 220), 'HV01 · Bảo Tàng 3D', font=f_lbl, fill='#0F172A')
    _draw_pill(d, 1930, 214, '2D', f_mono_b, '#F5F3FF', '#6D28D9', '#C4B5FD')
    _draw_pill(d, 2006, 214, 'Lưu 44×44', f_mono_b, '#F1F5F9', '#0F172A', '#94A3B8')

    # Upper Canvas (42%)
    d.rounded_rectangle((1520, 282, 2132, 636), radius=10, fill='#0F172A', outline='#334155', width=2)
    _draw_pill(d, 1538, 298, 'Canvas 3D / POSTER A07 (42% chiều cao)', f_mono_b, '#1E293B', '#E2E8F0', '#475569')
    d.ellipse((1730, 360, 1922, 540), fill='#1E293B', outline='#38BDF8', width=2)
    d.text((1764, 438), 'HV01 LOW', font=f_lbl, fill='#FEF3C7')
    _draw_pill(d, 1538, 578, 'Vùng ngoài canvas cuộn trang bình thường', f_mono, '#1E293B', '#93C5FD', '#3B82F6')

    # Bottom Sheet (y: 650..1150)
    d.rounded_rectangle((1520, 650, 2132, 1150), radius=16, fill='#FFFFFF', outline='#1D4ED8', width=3)
    d.rounded_rectangle((1766, 664, 1886, 674), radius=5, fill='#CBD5E1')
    # Pinned context bar inside mobile sheet
    d.rounded_rectangle((1540, 688, 2112, 740), radius=8, fill='#EFF6FF', outline='#3B82F6', width=2)
    d.text((1556, 702), 'Đang hỏi về: HV01 · Trống đồng (v1)', font=f_mono_b, fill='#1E3A8A')
    # Mobile tabs
    mtx = 1540
    for tname, act in [('Chi tiết (UI03)', False), ('Nguồn (UI07)', False), ('Hỏi AI (UI06)', True)]:
        rx, _ = _draw_pill(d, mtx, 756, tname, f_mono_b, '#1D4ED8' if act else '#F1F5F9', '#FFFFFF' if act else '#334155', '#94A3B8', pad_x=10, pad_y=6)
        mtx = rx + 8
    _draw_wrapped(
        d, (1540, 814),
        '• Trả lời theo answerBlocks + trích dẫn [S03 · tr.2].\n'
        '• Bảng & nút điều khiển cao ≥ 44×44 CSS px.\n'
        '• Zoom 200% không tràn ngang; Escape / Đóng trả focus về canvas.\n'
        '• Nếu máy không hỗ trợ WebGL2: tự chuyển thẻ đọc 2D và giữ nguyên lịch sử AI.',
        f_body, '#1E293B', 560, 7,
    )
    _draw_pill(d, 1540, 1084, 'Nhập câu hỏi (≤ 1000 ký tự)', f_mono, '#F8FAFC', '#64748B', '#CBD5E1', pad_x=14, pad_y=8)
    _draw_pill(d, 1954, 1084, 'Gửi 44×44', f_mono_b, '#1D4ED8', '#FFFFFF', '#1E40AF', pad_x=14, pad_y=8)

    # BOTTOM SCREEN INDEX STRIP (y: 1190..1345)
    d.rounded_rectangle((48, 1190, 2152, 1345), radius=12, fill='#F8FAFC', outline='#475569', width=2)
    d.text((68, 1202), 'Bản đồ 13 bề mặt giao diện khách & đăng nhập (UI01–UI13) và trạng thái biên bắt buộc:', font=f_lbl, fill='#0F172A')
    _draw_wrapped(
        d, (68, 1236),
        'UI01 / (Trang triển lãm) · UI02 /hien-vat (Tìm & lọc) · UI03 /hien-vat/{idOrSlug} (Hồ sơ 2D + POSTER A07) · UI04 /trien-lam/{slug}/tham-quan (Phòng 3D) · '
        'UI05 Modal xem riêng · UI06 Panel Hỏi AI (SSE + Last-Event-ID) · UI07 Drawer Nguồn · UI08 /tour/{id} (Tour 6 điểm) · UI09 /tour/{id}/on-tap (Quiz) · '
        'UI10 /so-sanh · UI11 /da-luu (Local) · UI12 /du-lieu-va-phan-hoi (Xóa phiên A11 & Báo sai A10/receiptToken) · UI13 /nhan-su/dang-nhap (Better Auth + MFA).',
        f_body, '#334155', 2060, 6,
    )

    out = SO_DO / 'wireframe_desktop_mobile.png'
    im.save(out)
    return out


def render_wireframe_cms():
    W, H = 2400, 1500
    im = Image.new('RGB', (W, H), '#FFFFFF')
    d = ImageDraw.Draw(im)

    _draw_header(
        d, W,
        'Wireframe bàn làm việc quản trị nội dung và vận hành CMS — UI14–UI24',
        'Better Auth (/api/v1/staff/* ↔ /api/auth/*) + cookieCache: false + MFA | Quy trình DRAFT → IN_REVIEW → APPROVED → RELEASE | Quy tắc 404 anti-enumeration',
    )

    f_sec = _font(FONT_BOLD, 18)
    f_body = _font(FONT_REG, 18)
    f_mono = _font(FONT_MONO, 15)
    f_mono_b = _font(FONT_BOLD, 15)

    # Outer CMS Workbench Frame
    d.rounded_rectangle((46, 136, 2354, 1356), radius=14, fill='#F8FAFC', outline='#334155', width=3)

    # Left Sidebar (x: 64..420, y: 154..1338)
    d.rounded_rectangle((64, 154, 420, 1338), radius=10, fill='#0F172A', outline='#1E293B', width=2)
    d.text((84, 174), 'MENU CMS THEO SCOPE', font=_font(FONT_BOLD, 20), fill='#FFFFFF')
    d.text((84, 214), 'Biên tập & Dữ liệu', font=f_mono_b, fill='#93C5FD')
    sidebar_g1 = [
        'UI14 · Bảng việc (/quan-tri)',
        'UI15 · Hiện vật (/hien-vat)',
        'UI16 · Tư liệu & Quyền',
        'UI17 · Asset 3D & POSTER',
        'UI18 · Phòng / Tour / Hotspot',
        'UI23 · Audio / Quiz / Dịch',
    ]
    sy = 250
    for item in sidebar_g1:
        d.rounded_rectangle((80, sy, 404, sy + 52), radius=8, fill='#1E293B', outline='#334155', width=1)
        d.text((94, sy + 15), item, font=f_mono, fill='#E2E8F0')
        sy += 64

    sy += 16
    d.text((84, sy), 'Duyệt & Vận hành', font=f_mono_b, fill='#6EE7B7')
    sy += 36
    sidebar_g2 = [
        'UI19 · Duyệt & Phát hành',
        'UI20 · Vận hành & Ngân sách',
        'UI21 · Nhân sự & MFA',
        'UI22 · Xử lý báo sai',
        'UI24 · Báo cáo tổng hợp',
    ]
    for item in sidebar_g2:
        d.rounded_rectangle((80, sy, 404, sy + 52), radius=8, fill='#1E293B', outline='#334155', width=1)
        d.text((94, sy + 15), item, font=f_mono, fill='#E2E8F0')
        sy += 64

    _draw_wrapped(
        d, (84, 1140),
        'Bảo mật phiên (B11):\n• Session 8 giờ / idle 30 phút\n• Re-auth 10 phút cho publish/MFA\n• cookieCache: false (đọc DB)\n• Ngoài scope trả 404 (chống dò)',
        f_mono, '#CBD5E1', 316, 6,
    )

    # Top Bar (x: 440..2336, y: 154..224)
    d.rounded_rectangle((440, 154, 2336, 224), radius=10, fill='#FFFFFF', outline='#CBD5E1', width=2)
    _draw_pill(d, 456, 171, 'Phạm vi: Triển lãm #1 (exhibitionScope)', f_mono_b, '#EFF6FF', '#1D4ED8', '#93C5FD')
    _draw_pill(d, 875, 171, 'Vai trò: EDITOR | REVIEWER | PUBLISHER | ADMIN | OPERATOR', f_mono_b, '#ECFDF5', '#047857', '#6EE7B7')
    _draw_pill(d, 1510, 171, 'MFA TOTP: Đã xác thực (10 phút)', f_mono_b, '#FFFBEB', '#B45309', '#FCD34D')
    _draw_pill(d, 1885, 171, 'A75–A94 GET/PATCH', f_mono_b, '#F5F3FF', '#6D28D9', '#C4B5FD')
    _draw_pill(d, 2195, 171, 'Đăng xuất', f_mono_b, '#FEF2F2', '#B91C1C', '#FCA5A5')

    # 2x2 Main Panels (x: 440..2336, y: 242..1338)
    panels = [
        {
            'rect': (440, 242, 1378, 778),
            'title': 'UI14 Bảng việc & UI15 Biên tập hiện vật (A20–A26, A75, A86)',
            'accent': '#1D4ED8', 'bg': '#EFF6FF',
            'pills': ['DRAFT · rowVersion = 3', '409 VERSION_CONFLICT Diff', 'Nghiêm cấm selfReview (Phương án A)'],
            'body': (
                '• UI14 Dashboard (A75 GET /admin/dashboard): Đang soạn (4), Chờ duyệt (2), Quyền sắp hết hạn (1), Job lỗi (0).\n'
                '• UI15 Biên tập Artifact & ArtifactRevision: Nhập slug, fidelityType (SCAN|RECONSTRUCTION|ILLUSTRATION), '
                'assumptions, repository, collectionCode, credit, suggestedQuestions, dimensionsVerified.\n'
                '• Bảng ClaimEvidence gắn SourceRevision + locator + stance (supporting/disputed).\n'
                '• Gửi duyệt A25 (POST /admin/revisions/{id}/submit) kèm subjectKind (8 loại) + expectedVersion + contentHash.'
            ),
        },
        {
            'rect': (1398, 242, 2336, 778),
            'title': 'UI16 Quyền tư liệu, UI17 Asset 3D & UI18 Không gian (A27–A39, A76–A79, A87–A90)',
            'accent': '#0F766E', 'bg': '#F0FDFA',
            'pills': ['Purpose Grants (6 quyền)', 'EXT_meshopt + WebP/KTX2', 'Headless POSTER + Fallback Upload'],
            'body': (
                '• UI16 Tư liệu & Quyền (A76, A87, A88): Tách quyền display/distribute/modify/embed/sendToProvider/audio; ghi reviewDueAt.\n'
                '• UI17 Asset & POSTER (A33–A35, A77): Upload quarantine (≤ 100 MB), check allowlist glTF & từ chối denylist '
                '(KHR_mesh_quantization, KHR_materials_transmission, KHR_draco_mesh_compression). Worker asset.poster chạy Playwright + Headless Chromium + Three.js; '
                'nếu lỗi bắt buộc EDITOR upload POSTER thủ công.\n'
                '• UI18 Phòng/Tour/Hotspot (A36–A39, A78, A79, A89, A90): RoomRevision.locale, ScenePlacement.cameraPresetId, CameraPreset vs Waypoint, '
                'Hotspot.imageAssetVersionId, TourRevision (learningObjective, estimatedDurationSeconds).'
            ),
        },
        {
            'rect': (440, 798, 1378, 1338),
            'title': 'UI19 Duyệt/Phát hành & UI23 Học tập/Dịch (A40–A44, A65–A67, A80, A83–A85, A91–A93)',
            'accent': '#B45309', 'bg': '#FFFBEB',
            'pills': ['Readiness Checklist', 'Publish (Fresh MFA)', 'TranslationRevision Stale Check'],
            'body': (
                '• UI19 Duyệt & Phát hành (A40–A44, A80): Kiểm tra toàn bộ dependency (ArtifactRevision, RightsRecord còn hạn, AssetVersion READY, '
                'KnowledgeGeneration READY, TourRevision). REVIEWER ghi A26 (subjectKind, decision, reviewedHash); '
                'PUBLISHER nhấn Publish (fresh MFA, expectedActiveVersion, manifestHash) đổi active pointer + epoch nguyên tử.\n'
                '• UI23 Học tập & Bản dịch (A65–A67, A83–A85, A91–A93): AudioRevision + transcript; QuizRevision hỗ trợ SINGLE/MULTI (chấm EXACT_SET); '
                'TranslationRevision đối chiếu subjectKind + baseRevisionId + baseContentHash để cảnh báo stale khi bản gốc đổi.'
            ),
        },
        {
            'rect': (1398, 798, 2336, 1338),
            'title': 'UI20 Vận hành, UI21 Nhân sự, UI22 Báo sai & UI24 Thống kê (A50–A58, A68, A81–A82, A94)',
            'accent': '#7C3AED', 'bg': '#F5F3FF',
            'pills': ['pg-boss (2/1/10) + LISTEN/NOTIFY', 'Budget 70%/90%/100% + UNKNOWN', 'DeletionJournal NDJSON ≥ 28 ngày'],
            'body': (
                '• UI20 Vận hành & Ngân sách (A50–A53, A82, A94): Theo dõi job pg-boss (QUEUED/RUNNING/DEAD), BudgetPeriod caps (cảnh báo 70%/90%/100%), '
                'đối soát ProviderAttempt UNKNOWN và kiểm tra manifest backup + DeletionJournal NDJSON ngoài DB (≥ 28 ngày).\n'
                '• UI21 Nhân sự & Phân quyền (A54, A55, A81): Lời mời 48 giờ, RoleAssignment theo triển lãm, disable/revoke hiệu lực ngay (cookieCache: false).\n'
                '• UI22 Xử lý báo sai (A56, A57): Triage phản hồi (tra cứu bằng receiptHash), gắn fixRevisionId, giữ nguyên báo gốc.\n'
                '• UI24 Thống kê (A68): Đếm allowlisted events theo ngày, mẫu số rõ ràng, không lưu raw chat hay xếp hạng học sinh.'
            ),
        },
    ]

    for p in panels:
        x1, y1, x2, y2 = p['rect']
        d.rounded_rectangle((x1, y1, x2, y2), radius=10, fill='#FFFFFF', outline=p['accent'], width=3)
        d.rectangle((x1 + 2, y1 + 2, x2 - 2, y1 + 54), fill=p['bg'])
        d.line([(x1, y1 + 54), (x2, y1 + 54)], fill=p['accent'], width=2)
        d.text((x1 + 18, y1 + 14), p['title'], font=f_sec, fill=p['accent'])

        px = x1 + 18
        for pill in p['pills']:
            rx, _ = _draw_pill(d, px, y1 + 68, pill, f_mono_b, p['bg'], p['accent'], p['accent'], pad_x=10, pad_y=5, radius=6)
            px = rx + 10

        _draw_wrapped(d, (x1 + 18, y1 + 116), p['body'], f_body, '#1E293B', (x2 - x1) - 36, 7)

    # Bottom Screen Legend Strip (y: 1372..1474)
    d.rounded_rectangle((46, 1372, 2354, 1474), radius=10, fill='#F8FAFC', outline='#475569', width=2)
    _draw_wrapped(
        d, (66, 1384),
        'Danh mục route CMS (UI14–UI24): UI14 /quan-tri · UI15 /quan-tri/hien-vat/{id} · UI16 /quan-tri/tu-lieu · UI17 /quan-tri/tai-nguyen · '
        'UI18 /quan-tri/khong-gian · UI19 /quan-tri/phat-hanh · UI20 /quan-tri/van-hanh · UI21 /quan-tri/nhan-su · '
        'UI22 /quan-tri/phan-hoi · UI23 /quan-tri/hoc-tap · UI24 /quan-tri/thong-ke.',
        f_body, '#334155', 2260, 6,
    )

    out = SO_DO / 'wireframe_cms.png'
    im.save(out)
    return out


def generate_all():
    return [
        render_spatial_3d(),
        render_wireframe_desktop_mobile(),
        render_wireframe_cms(),
    ]


def _norm_title(title):
    return ' '.join(re.sub(r'[–—:/→]', ' ', title).split())


def inject_image(by_id, doc_id, exact_title, rel_path, caption, pos=0):
    nt = _norm_title(exact_title)
    sec = next(
        s for s in by_id[doc_id]['sections']
        if s['title'] == exact_title or _norm_title(s['title']) == nt
    )
    sec['blocks'] = [
        b for b in sec['blocks']
        if not (b.get('type') == 'image' and b.get('path') == rel_path)
    ]
    sec['blocks'].insert(pos, {'type': 'image', 'path': rel_path, 'caption': caption})


generated = generate_all()

if 'DOCS' in globals():
    BYID = {d['id']: d for d in DOCS}
    inject_image(
        BYID, 'BT03', 'Bố cục và ngôn ngữ giao diện',
        (SO_DO / 'wireframe_desktop_mobile.png').relative_to(ROOT).as_posix(),
        'Hình 1  Wireframe giao diện khách tham quan (UI01–UI13) trên Desktop (≥ 1280 px) và Mobile (360 px) với chế độ 2D và AI ngữ cảnh.',
        pos=0,
    )
    inject_image(
        BYID, 'BT03', 'Hợp đồng scene LOD và khả năng tiếp cận',
        (SO_DO / 'bo_tri_khong_gian_3d.png').relative_to(ROOT).as_posix(),
        'Hình 2  Sơ đồ bố trí 3 khu trưng bày, 12 vị trí hiện vật (HV01–HV12), tour 6 điểm và phân bổ ngân sách tải ≤ 5 MB.',
        pos=0,
    )
    inject_image(
        BYID, 'BT09', 'Sơ đồ màn hình và trạng thái',
        (SO_DO / 'wireframe_cms.png').relative_to(ROOT).as_posix(),
        'Hình 1  Wireframe bàn làm việc quản trị CMS và vận hành (UI14–UI24) với phân quyền theo phạm vi và cổng duyệt phát hành.',
        pos=0,
    )
elif __name__ == '__main__':
    print('Generated:', [str(p.relative_to(ROOT)) for p in generated])
