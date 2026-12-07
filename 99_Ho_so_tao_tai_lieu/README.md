# Khu vực biên soạn và lưu trữ hồ sơ dự án — Bảo Tàng 3D (v3.0)

Thư mục `99_Ho_so_tao_tai_lieu/` chứa toàn bộ công cụ biên soạn tài liệu Word (`.docx`), sơ đồ minh họa và các bản sao lưu lịch sử trước khi rà soát. Khu vực này **không** phải mã nguồn ứng dụng hay cấu hình triển khai phần mềm của dự án.

## 1. Cấu trúc thư mục

- `luu_tru/` — Lưu giữ nguyên vẹn các bản dự phòng trước khi rà soát/chỉnh sửa:
  - `Ho_so_v1_0_truoc_ra_soat.zip` — Trạng thái hồ sơ v1.0 ban đầu (9 tài liệu `.docx` + công cụ v1).
  - `Ho_so_v2_0_truoc_ra_soat.zip` — Trạng thái hồ sơ v2.0 đầy đủ trước khi nâng cấp lên v3.0 (160 tệp nguyên bản).
- `so_do/` — 7 sơ đồ minh họa PNG được nhúng trực tiếp vào các tài liệu `BT03`, `BT04`, `BT05`, `BT09`:
  - `kien_truc.png`, `quan_he_du_lieu.png`, `xuat_ban.png`, `luong_ai.png`
  - `bo_tri_khong_gian_3d.png`, `wireframe_desktop_mobile.png`, `wireframe_cms.png`
- `cong_cu_bien_soan/` — Bộ mã biên soạn, kiểm tra nhất quán và xuất `.docx`:
  - Nội dung v1/v2/v3: `author_content.py`, `design_part.py`, `ai_part.py`, `delivery_part.py`, `v2_core.py`, `v2_contracts.py`, `v2_features.py`, `v2_plan.py`, `v3_management.py`, `v3_engineering.py`, `v3_diagrams.py`
  - Chuẩn hóa & lắp ghép: `polish_text.py`, `assemble.py`, `build_reports.py`, `archive_v1.py`
  - Kiểm tra & đối chiếu bố cục: `audit_reports.py`, `finish_review.py`, `export_word.ps1`, `render_reports.py`
  - Dữ liệu & báo cáo kiểm tra JSON: `content.json`, `trace.json`, `manifest.json`, `audit.json`, `completion_review.json`, `render_log.json`, `previous_page_hashes.json`

## 2. Hướng dẫn tái tạo bộ 12 tài liệu `.docx` (v3.0)

Chạy từ thư mục `99_Ho_so_tao_tai_lieu/cong_cu_bien_soan/` bằng Python 3.14 (`py -3.14 -B`, cờ `-B` để không sinh `__pycache__`):

```powershell
Set-Location ".\99_Ho_so_tao_tai_lieu\cong_cu_bien_soan"

# 1. Tổng hợp dữ liệu v3.0, chuẩn hóa tiếng Việt (Rules A-E) và xuất content.json / trace.json
py -3.14 -B .\assemble.py

# 2. Tạo lại toàn bộ 12 tệp .docx (BT00-PD, BT00–BT10) và manifest.json
py -3.14 -B .\build_reports.py

# 3. Kiểm tra cấu trúc OOXML, mục lục, truy vết và tính nhất quán
py -3.14 -B .\audit_reports.py
py -3.14 -B .\finish_review.py
```

### Kiểm tra bố cục trực quan qua Microsoft Word + PyMuPDF (tùy chọn QA)

```powershell
# Xuất PDF bằng Microsoft Word COM và chuyển PNG ở 110 DPI bằng PyMuPDF
powershell -NoProfile -ExecutionPolicy Bypass -File .\export_word.ps1
py -3.14 -B .\render_reports.py

# Lưu snapshot hash trang và kiểm tra đầy đủ cả tệp render tạm
py -3.14 -B .\audit_reports.py --snapshot
py -3.14 -B .\audit_reports.py --verify-renders
py -3.14 -B .\finish_review.py --verify-renders

# Dọn thư mục render tạm sau khi nghiệm thu hình ảnh để giữ gói hồ sơ gọn nhẹ
Remove-Item -Recurse -Force ..\rendered
py -3.14 -B .\audit_reports.py
py -3.14 -B .\finish_review.py
```

## 3. Danh mục 12 tài liệu bàn giao (v3.0)

| Mã | Đường dẫn tương đối từ thư mục gốc hồ sơ |
|---|---|
| `BT00-PD` | `00_To_trinh_phe_duyet_du_an.docx` |
| `BT00` | `01_Huong_dan_va_danh_muc_ho_so.docx` |
| `BT01` | `01_Phan_tich/01_Dinh_huong_va_khao_sat.docx` |
| `BT02` | `01_Phan_tich/02_Nghiep_vu_va_luong_su_dung.docx` |
| `BT03` | `02_Thiet_ke/01_Trai_nghiem_va_quy_trinh_3D.docx` |
| `BT04` | `02_Thiet_ke/02_Cong_nghe_kien_truc_du_lieu_API.docx` |
| `BT05` | `02_Thiet_ke/03_Tro_ly_AI_va_kho_tri_thuc.docx` |
| `BT09` | `02_Thiet_ke/04_Dac_ta_trien_khai_tung_chuc_nang.docx` |
| `BT06` | `03_Ke_hoach/01_Lo_trinh_cong_cu_va_trien_khai.docx` |
| `BT10` | `03_Ke_hoach/02_Backlog_noi_dung_va_ke_hoach_thuc_hien.docx` |
| `BT07` | `04_Nghiem_thu/01_Kiem_thu_van_hanh_va_ban_giao.docx` |
| `BT08` | `05_Phu_luc/01_Truy_vet_nguon_va_bieu_mau.docx` |
