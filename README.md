# Bảo Tàng 3D — Nền Tảng Web 3D Di Sản, Trợ Lý AI RAG & Bộ Hồ Sơ Kiến Trúc (v3.0)

> **Trạng thái dự án:** Đã hoàn thiện đồng bộ cả **bộ 12 tài liệu đặc tả A–Z (v3.0)** và **mã nguồn triển khai đầy đủ tại `06_Ma_nguon/`** (`pnpm` monorepo: Next.js 15 + React 19 + Three.js/R3F + PostgreSQL/pgvector Prisma schema + Hybrid RAG AI + Worker + 24 giao diện `UI01–UI24` + `/api/v1` `A01–A94`).
> **Cấu trúc Repository:** Giữ nguyên vẹn bộ hồ sơ `.docx` (`00_..`–`05_..`), khu vực công cụ biên soạn & bản sao lưu (`99_Ho_so_tao_tai_lieu/`), CI GitHub Actions (`.github/workflows/ci.yml`) và toàn bộ mã nguồn ứng dụng (`06_Ma_nguon/`).

| Hạng mục kiểm chứng | Kết quả nghiệm thu | Ghi chú |
|---|---|---|
| **Hồ sơ đặc tả v3.0 (`run_verify.py` & Agent-as-Judge)** | **56 / 56 PASS** · **98.5 / 100** | **6 / 6 Hard Gates PASS** · `VICTORY CONFIRMED` |
| **TypeScript Typecheck (`pnpm -r typecheck`)** | **7 / 7 packages PASS** | `contracts`, `domain`, `db`, `asset-tools`, `ai`, `worker`, `web` |
| **Unit & Integration Tests (`pnpm -r test`)** | **26 / 26 PASS** (`7` test files) | Zod contracts, `BR01–BR36`, `pgvector`/RRF, GLB 2.0, AI guards, worker, `/api/v1` |
| **Benchmark AI 80 câu (`tests/ai-eval/benchmark-80.ts`)** | **79 / 80 PASS (`98.75%`)** | Coverage `97.92%` (`>= 90%`) · Từ chối đúng & bảo mật `100%` |
| **Live Production Build & HTTP E2E (`tests/e2e/smoke-http.mjs`)** | **PASS (`next build` + `21` UI routes + APIs)** | Tải GLB/SVG, kiểm định upload `.glb`, AI SSE, Visitor CSRF/Receipt, Staff MFA & Invite |

---

## Mục lục

1. [Tổng quan & Ý tưởng sản phẩm](#1-tổng-quan--ý-tưởng-sản-phẩm)
2. [Phạm vi MVP, 3 Phân khu & 12 Hồ sơ hiện vật (`HV01–HV12`)](#2-phạm-vi-mvp-3-phân-khu--12-hồ-sơ-hiện-vật-hv01hv12)
3. [Danh mục 36 Tính năng (`F01–F36`) & Chỉ tiêu KPI](#3-danh-muc-36-tính-năng-f01f36--chỉ-tiêu-kpi)
4. [Kiến trúc hệ thống & Bộ công nghệ (Tech Stack)](#4-kiến-trúc-hệ-thống--bộ-công-nghệ-tech-stack)
5. [Quy trình kỹ thuật chuyên sâu](#5-quy-trình-kỹ-thuật-chuyên-sâu)
   - [5.1 Quy trình tài sản 3D & Ngân sách hiệu năng (`BT03`)](#51-quy-trình-tài-sản-3d--ngân-sách-hiệu-năng-bt03)
   - [5.2 Kiến trúc dữ liệu, Xác thực & Hợp đồng REST API (`BT04`)](#52-kiến-trúc-dữ-liệu-xác-thực--hợp-đồng-rest-api-bt04)
   - [5.3 Trợ lý AI có dẫn nguồn & An toàn OWASP LLM Top 10 (`BT05`)](#53-trợ-lý-ai-có-dẫn-nguồn--an-toàn-owasp-llm-top-10-bt05)
   - [5.4 Giao diện người dùng & Wireframe tham chiếu (`BT09`)](#54-giao-diện-người-dùng--wireframe-tham-chiếu-bt09)
6. [Phương án triển khai, Dự toán TCO & Lộ trình WBS (`BT00-PD`, `BT06`, `BT10`)](#6-phương-án-triển-khai-dự-toán-tco--lộ-trình-wbs-bt00-pd-bt06-bt10)
7. [Sổ Quyết định Kiến trúc (`ADR01–ADR24`)](#7-sổ-quyết-định-kiến-trúc-adr01adr24)
8. [Chiến lược kiểm thử, Vận hành & Bàn giao (`BT07`)](#8-chiến-lược-kiểm-thử-vận-hành--bàn-giao-bt07)
9. [Cấu trúc thư mục Repository & Danh mục 12 tài liệu `.docx`](#9-cấu-trúc-thư-mục-repository--danh-mục-12-tài-liệu-docx)
10. [Hướng dẫn sử dụng & Tái tạo bộ hồ sơ](#10-hướng-dẫn-sử-dụng--tái-tạo-bộ-hồ-sơ)

---

## 1. Tổng quan & Ý tưởng sản phẩm

**Bảo Tàng 3D** là nền tảng bảo tàng số trên trình duyệt web về **lịch sử và văn hóa Việt Nam**, kết hợp đồng bộ bốn trụ cột:

1. **Không gian trưng bày Web 3D tương tác theo điểm nhìn (Waypoint + Orbit):** Cho phép khách tham quan di chuyển giữa 3 phân khu, xoay/phóng to hiện vật, bấm các điểm chú giải (`hotspot`) gắn chặt theo từng phiên bản mô hình 3D, hoặc đi theo tour có kịch bản 6 điểm dừng.
2. **Tương đương 2D & Khả năng tiếp cận (2D Parity & WCAG 2.2 AA):** Toàn bộ hành trình cốt lõi đều dùng được qua DOM 2D, điều khiển bàn phím và chế độ giảm chuyển động — bảo đảm người dùng thiết bị yếu hoặc khuyết tật tiếp cận đầy đủ mà không phụ thuộc WebGL.
3. **Trợ lý AI dẫn nguồn kiểm chứng (Grounded Hybrid RAG):** Khách tham quan đặt câu hỏi theo ngữ cảnh hiện vật đang xem; câu trả lời được tạo từ nguồn tài liệu đã duyệt (cấm bịa đặt/ngoài phạm vi), kèm trích dẫn `sourceChunkIds` mở trực tiếp đoạn căn cứ, và tự động từ chối lịch sự khi thiếu dữ liệu.
4. **Hệ thống quản trị CMS & Xuất bản nguyên tử (Maker-Checker):** Tách cứng vai trò `EDITOR`, `REVIEWER`, `PUBLISHER`, `OPERATOR` (nghiêm cấm `selfReview`), kiểm tra giấy phép/tư liệu (`BM01`/`BM02`), xử lý bất đồng bộ mô hình GLB, và xuất bản theo `Release` bất biến (gắn kết đồng thời nội dung, tài sản 3D và chỉ mục tìm kiếm).

---

## 2. Phạm vi MVP, 3 Phân khu & 12 Hồ sơ hiện vật (`HV01–HV12`)

Phạm vi P0 bao gồm **1 triển lãm**, **3 phân khu chuyên đề**, **12 hồ sơ hiện vật** (trong đó tối thiểu **6 hiện vật có mô hình 3D GLB tương tác**, mỗi mô hình **2–4 hotspot**; **6 hồ sơ còn lại** trình bày bằng ảnh tư liệu độ phân giải cao và hồ sơ nguồn), cùng **1 tour kịch bản 6 điểm dừng**. Các lựa chọn nguồn tư liệu/mô hình thực tế được khóa qua cổng **G1** (bắt buộc hồ sơ bản quyền rõ ràng).

| Phân khu | Mã slot | Ứng viên & Dạng trình bày | Trọng tâm biên soạn & Giới hạn học thuật |
|---|---|---|---|
| **Khu 1: Vật liệu và kỹ thuật** | `HV01` | Trống đồng hoặc model minh họa kỹ thuật đúc · **3D** | Hình khối & dấu vết kỹ thuật; tách bạch tư liệu nguồn (`S03`) với bản minh họa nếu thiếu quyền model |
| | `HV02` | Bình hoặc bát gốm có hồ sơ cụ thể · **3D** | Thân, miệng, chân đế; chất liệu/niên đại chỉ lấy từ hồ sơ đã chọn |
| | `HV03` | Công cụ đá hoặc đồng · **2D** | So sánh vật liệu và công dụng có căn cứ, tránh suy đoán từ hình dáng |
| | `HV04` | Mẫu minh họa quy trình chế tác · **2D** | Phân biệt rạch ròi vật gốc với sơ đồ học tập, ghi rõ tác giả dựng và giới hạn |
| **Khu 2: Hoa văn và ý nghĩa** | `HV05` | Bình gốm có họa tiết · **3D** | Hotspot họa tiết, tách phần mô tả chắc chắn với phần diễn giải học thuật |
| | `HV06` | Mảng chạm hoặc phù điêu nhỏ · **3D** | Quan sát chiều sâu; không gán ý nghĩa biểu tượng khi nguồn gốc không nêu |
| | `HV07` | Mẫu dệt hoặc thêu có xuất xứ · **2D** | Ghi nhận nguồn cộng đồng/tác giả và bối cảnh; không xếp hạng văn hóa |
| | `HV08` | Vật trang trí kiến trúc · **2D** | Liên hệ chi tiết với công trình gốc qua ảnh/sơ đồ được cấp phép |
| **Khu 3: Đời sống và giao lưu** | `HV09` | Trang phục trên mannequin tĩnh · **3D** | Phom dáng và chất liệu; không mô phỏng vải/nhân vật động ở P0 |
| | `HV10` | Nhạc cụ có hồ sơ và quyền rõ · **3D** | Cấu tạo; âm thanh minh họa chỉ bổ sung khi có đủ quyền và nguồn |
| | `HV11` | Dụng cụ lao động/sinh hoạt · **2D** | Nêu công dụng theo nguồn và chỉ rõ phần thông tin chưa xác định |
| | `HV12` | Vật trao đổi hoặc giao thương · **2D** | Bối cảnh giao lưu; không quy nạp một hiện vật đại diện toàn bộ một nền văn hóa |

![Sơ đồ bố trí không gian 3D và tour 6 điểm dừng](99_Ho_so_tao_tai_lieu/so_do/bo_tri_khong_gian_3d.png)

---

## 3. Danh mục 36 Tính năng (`F01–F36`) & Chỉ tiêu KPI

Dự án quản trị chặt chẽ **36 tính năng** xuyên suốt từ phân tích đến kiểm thử: **26 P0** (bắt buộc ra mắt), **6 P1** (bổ sung có điều kiện trong đợt đầu) và **4 P2** (mở rộng tương lai, không triển khai ở MVP).

<details>
<summary><strong>Xem đầy đủ bảng 36 tính năng (F01–F36) phân theo ưu tiên, Use Case, gói WBS và ca kiểm thử</strong></summary>

| Mã | Mức | Tên tính năng | Use Case | WBS | Ca kiểm thử chính |
|---|---|---|---|---|---|
| `F01` | `P0` | Danh mục triển lãm | `UC01` | `W03` | `T01` |
| `F02` | `P0` | Tìm kiếm và lọc hiện vật | `UC01` | `W03` | `T02` |
| `F03` | `P0` | Hồ sơ hiện vật có nguồn | `UC02` | `W03` | `T03` |
| `F04` | `P0` | Tải phòng 3D theo yêu cầu | `UC03` | `W06` | `T04` |
| `F05` | `P0` | Di chuyển giữa các điểm nhìn | `UC03` | `W06` | `T05` |
| `F06` | `P0` | Xoay phóng to và đặt lại hiện vật | `UC04` | `W06` | `T06` |
| `F07` | `P0` | Hotspot theo phiên bản mô hình | `UC04` | `W06` | `T07` |
| `F08` | `P0` | Chế độ 2D và điều khiển bàn phím | `UC05` | `W07` | `T08` |
| `F09` | `P0` | Tour theo kịch bản đã duyệt | `UC06` | `W07` | `T09` |
| `F10` | `P0` | Hỏi AI theo hiện vật đang chọn | `UC07` | `W09` | `T10` |
| `F11` | `P0` | Trích nguồn và mở đoạn căn cứ | `UC07` | `W09` | `T11` |
| `F12` | `P0` | Làm rõ và từ chối khi thiếu nguồn | `UC07` | `W09` | `T12` |
| `F13` | `P0` | Hạn mức và chế độ AI lỗi | `UC08` | `W10` | `T13` |
| `F14` | `P0` | Đăng nhập và quyền nhân sự | `UC09` | `W02` | `T14` |
| `F15` | `P0` | Biên tập phiên bản hiện vật | `UC09` | `W04` | `T15` |
| `F16` | `P0` | Nhận và xử lý asset 3D | `UC10` | `W05` | `T16` |
| `F17` | `P0` | Tư liệu và giấy phép sử dụng | `UC09` | `W04` | `T17` |
| `F18` | `P0` | Duyệt nội dung và kỹ thuật | `UC11` | `W04` | `T18` |
| `F19` | `P0` | Xuất bản release nhất quán | `UC11` | `W08` | `T19` |
| `F20` | `P0` | Gỡ và phục hồi bản đã duyệt | `UC12` | `W08` | `T20` |
| `F21` | `P0` | Lịch sử thay đổi và truy vết | `UC09` | `W04` | `T21` |
| `F22` | `P0` | Job lập chỉ mục và thử lại | `UC10` | `W08` | `T22` |
| `F23` | `P0` | Đo lỗi hiệu năng và chi phí | `UC08` | `W10` | `T23` |
| `F24` | `P0` | Sao lưu và diễn tập phục hồi | `UC16` | `W14` | `T24` |
| `F25` | `P1` | Nghe thuyết minh có bản chép | `UC13` | `W11` | `T25` |
| `F26` | `P1` | Câu hỏi học tập có giải thích | `UC14` | `W11` | `T26` |
| `F27` | `P1` | Lưu hiện vật trên thiết bị | `UC14` | `W11` | `T27` |
| `F28` | `P1` | So sánh hai hiện vật | `UC14` | `W11` | `T28` |
| `F29` | `P1` | Bản tiếng Anh được duyệt | `UC13` | `W12` | `T29` |
| `F30` | `P0` | Báo sai nội dung và xử lý | `UC15` | `W10` | `T30` |
| `F31` | `P1` | Báo cáo trải nghiệm tổng hợp | `UC16` | `W12` | `T31` |
| `F32` | `P0` | Xóa dữ liệu phiên theo yêu cầu | `UC16` | `W10` | `T32` |
| `F33` | `P2` | WebXR và kính thực tế ảo | Mở rộng | Chưa xếp | Chưa đặc tả |
| `F34` | `P2` | Tham quan nhóm đồng bộ | Mở rộng | Chưa xếp | Chưa đặc tả |
| `F35` | `P2` | Vé trả phí và cửa hàng lưu niệm | Mở rộng | Chưa xếp | Chưa đặc tả |
| `F36` | `P2` | Dây chuyền số hóa ảnh tự động | Mở rộng | Chưa xếp | Chưa đặc tả |

</details>

### Chỉ tiêu KPI nghiệm thu tiền triển khai (`BT00-PD`)

| Nhóm KPI | Chỉ số mục tiêu | Cổng kiểm chứng |
|---|---|---|
| **Hiệu năng Web & 3D** | `LCP ≤ 2,5 giây`; tương tác 3D đầu `≤ 8 giây` trên mạng `10 Mbps`; `≥ 30 FPS` trung vị; payload đầu `≤ 5 MB` | `G3a`, `G4` (`T33`, `T34`) |
| **Tiếp cận & 2D Parity** | `100%` hành trình cốt lõi dùng được bằng DOM 2D và bàn phím (WCAG 2.2 AA); `≥ 80%` hoàn thành UAT không cần trợ giúp | `G3a`, `G4` (`T08`, `T36`, `T100`) |
| **Chất lượng AI có nguồn** | `Evidence coverage@6 ≥ 90%`; `Citation precision ≥ 95%`; `Từ chối đúng ≥ 90%`; `0` lỗi S0 bảo mật | `G3b`, `G4` (`T10–T13`, `T40–T42`) |
| **Vận hành & Phục hồi** | `RPO ≤ 24 giờ`; `RTO ≤ 4 giờ`; xóa dữ liệu phiên khớp `DeletionJournal` `28 ngày` | `G4` (`T24`, `T51`, `T82`) |
| **SLA báo sai (`F30`)** | Triage `≤ 24 giờ`; cô lập/gỡ S0 `≤ 4 giờ`; sửa nội dung S1/S2 `≤ 5 ngày` (AI `≤ 72 giờ`) | `G4`, `G5` (`BR23`, `T30`) |

---

## 4. Kiến trúc hệ thống & Bộ công nghệ (Tech Stack)

Hệ thống được thiết kế theo mô hình **Modular Monolith + Worker tách biệt** trên `pnpm workspace` (dự kiến khởi tạo tại `06_Ma_nguon` khi bắt đầu code): `apps/web`, `apps/worker` và các gói `packages/domain`, `packages/db`, `packages/contracts`, `packages/ai`, `packages/asset-tools`.

| Lớp kiến trúc | Công nghệ lựa chọn | Lý do & Ràng buộc kỹ thuật |
|---|---|---|
| **Web & API Layer** | **Next.js 16.x, TypeScript, React 19** | App Router + Route Handlers; tách lớp domain khỏi route HTTP; khóa patch sau spike tuần 4 (`G2`) |
| **Đồ họa 3D Web** | **Three.js, React Three Fiber 9.x, Drei** | `room shell` dựng procedural + `InstancedMesh` + WASM decoders nội bộ chạy trong Web Worker |
| **Chuẩn hóa tài sản 3D** | **Blender 4.5 LTS, glTF Transform, Playwright** | Xuất GLB với `EXT_meshopt_compression` + WebP/KTX2; sinh `POSTER` tự động qua Headless Chromium + Three.js |
| **Cơ sở dữ liệu & Vector** | **PostgreSQL 18.x + `pgvector`** | Một nguồn dữ liệu duy nhất cho quan hệ, `unaccent` full-text, `RateLimitBucket` atomic upsert và vector HNSW/IVFFlat |
| **Truy cập DB** | **Prisma ORM + SQL tham số hóa** | Prisma cho CRUD & Better Auth Adapter; migration SQL có version và truy vấn SQL tham số hóa cho vector/RRF |
| **Xác thực & Phân quyền** | **Better Auth (Prisma Adapter + 2FA)** | Route adapter `/api/v1/staff/* ↔ /api/auth/*`, `RoleAssignment` ở domain, `cookieCache: false`, session `8h/30m/10m` |
| **Tác vụ nền & Queue** | **Node.js 24 LTS (`apps/worker`) + `pg-boss`** | Hàng đợi Postgres cho `asset.poster`, `embedding`, `ai.generate` (`2` global / `1` session / `10` queue) + `LISTEN/NOTIFY` |
| **Lưu trữ tệp** | **Object Storage tương thích S3 (origin private)** | Phân vùng `quarantine`, `master`, `derived` & `DeletionJournal` NDJSON; cấp signed URL TTL `≤ 5 phút` |
| **AI & Kiểm soát đầu ra** | **OpenAI API (adapter phía server)** | Structured Outputs (`json_schema strict`), tokenizer `o200k_base`/`cl100k_base`, hybrid RAG RRF `k=60` |
| **UI & QA/DevOps** | **Tailwind CSS, Vitest, Playwright, axe, k6, Docker Compose, GitHub Actions** | Touch targets `≥ 44×44 px`, WCAG 2.2 AA, staging hoàn tất trước đợt kiểm thử `W13` |

![Sơ đồ kiến trúc tổng thể hệ thống Bảo Tàng 3D](99_Ho_so_tao_tai_lieu/so_do/kien_truc.png)

---

## 5. Quy trình kỹ thuật chuyên sâu

### 5.1 Quy trình tài sản 3D & Ngân sách hiệu năng (`BT03`)

- **Phân rã ngân sách tải tương tác ban đầu (`First Interactive Payload ≤ 5,0 MB`):**
  - HTML SSR + Manifest `A05` + Ảnh `POSTER` `1280×960` (`A07`): **`≤ 0,4 MB`**
  - `Room shell` (3 phân khu bằng hình học procedural `≤ 12 draw calls`) + bệ trưng bày `InstancedMesh` (`1 draw call`): **`≤ 0,3 MB`**
  - Bộ giải mã WASM nội bộ (`meshopt_decoder.wasm ~45 KB` + `basis_transcoder.wasm ~180 KB` trong Web Worker): **`≤ 0,3 MB`**
  - `Focal Model #1` (bản `LOW` của hiện vật trọng tâm đầu tiên): **`≤ 3,0 MB`**
  - Buffer metadata, font, hotspot icons & đệm an toàn: **`≤ 1,0 MB`**
  - Phần còn lại của phòng tải nối tiếp theo nhu cầu: **`≤ 12,0 MB`**
- **Ba rendition bất biến cho mỗi `AssetVersion`:**
  - `LOW`: `20.000–50.000` tam giác, texture `1K WebP`, `≤ 3 MB`.
  - `HIGH`: `50.000–80.000` tam giác, texture `2K KTX2 BasisU`, `≤ 8 MB` (chỉ tải khi xem cận cảnh).
  - `POSTER`: ảnh `1280×960` sinh tự động qua worker `asset.poster` bằng Playwright + Headless Chromium + Three.js (hoặc `blender --background`).
- **Chính sách glTF extension (kiểm tra tự động ở worker `A34`):**
  - **Allowlist:** `EXT_meshopt_compression` (hình học), `EXT_texture_webp` (texture `LOW`), `KHR_texture_basisu` (texture `HIGH`).
  - **Denylist:** Cấm `KHR_mesh_quantization`, `KHR_materials_transmission`, URI mạng ngoài và đường dẫn chưa đóng gói; upload tối đa `100 MB`, timeout `120 giây/job`, tối đa `2` retry rồi chuyển `DEAD`.
  - Mô hình không có số đo gốc bắt buộc gắn `scaleStatus = ILLUSTRATIVE` và tắt công cụ đo kích thước thật.

### 5.2 Kiến trúc dữ liệu, Xác thực & Hợp đồng REST API (`BT04`)

- **Mô hình dữ liệu logic (`40` nhóm thực thể):** Hỗ trợ xuất bản bất biến theo `Release`, lịch sử biên tập `ArtifactRevision` / `RoomRevision` (có `locale`), `TranslationRevision` đa thực thể (`subjectKind`, `subjectId`, `baseRevisionId`, `baseContentHash`), tách riêng `CameraPreset` và `Waypoint`, gắn `ScenePlacement.cameraPresetId`, chuẩn hóa `Artifact.slug` với tra cứu `{idOrSlug}`.
- **Hợp đồng `94` REST API (`A01–A94`):**
  - Đọc công khai qua `Release` đang active (`A07` mở `POSTER` cho SSR/ẩn danh không cần visitor session); trả `404` anti-enumeration cho ID ngoài phạm vi triển lãm và `403` khi thiếu vai trò.
  - Khách tương tác mutation dùng double-submit `X-CSRF-Token` + kiểm tra `Origin`/`Referer`; phản hồi/báo sai (`A10`/`A12`) trả `receiptToken` (`receiptHash` lưu DB, header `X-Feedback-Receipt`) để tra cứu/xóa an toàn.
  - Nhân sự dùng Better Auth Prisma Adapter (`cookieCache: false`, session `8h/30m/10m`, 2FA bắt buộc cho duyệt/xuất bản); chặn cứng `selfReview` ở tầng domain/API.
  - **Quy trình xuất bản & xóa an toàn:** Chuyển trạng thái qua `Outbox` & worker; xóa dữ liệu phiên ghi nhật ký `DeletionJournal` dạng NDJSON ngoài DB snapshot, giữ tối thiểu `28` ngày để đồng bộ sau restore.

![Sơ đồ quan hệ dữ liệu](99_Ho_so_tao_tai_lieu/so_do/quan_he_du_lieu.png)
![Luồng biên tập, duyệt và xuất bản Release](99_Ho_so_tao_tai_lieu/so_do/xuat_ban.png)

### 5.3 Trợ lý AI có dẫn nguồn & An toàn OWASP LLM Top 10 (`BT05`)

- **Luồng xử lý hỏi–đáp (`apps/worker` + `pg-boss`):**
  1. Kiểm tra `RateLimitBucket` nguyên tử bằng PostgreSQL (`INSERT ... ON CONFLICT`: `10 lượt / 10 phút`, `40 lượt / ngày` cho khách) + `BudgetReservation` trước khi gọi model.
  2. Đưa vào hàng đợi `pg-boss` (`2` luồng toàn cục / `1` luồng mỗi phiên / tối đa `10` trong queue); đẩy trạng thái về client qua **SSE (`A47`)** dùng `LISTEN/NOTIFY` + polling `500 ms`, hỗ trợ nối lại qua `Last-Event-ID`.
  3. **Hybrid RAG:** Kết hợp Full-Text Search (`unaccent`) + `pgvector` và hợp nhất thứ hạng **Reciprocal Rank Fusion (RRF, `k = 60`)**; chỉ truy xuất các đoạn đã phát hành có cờ `sendToProvider = true`.
  4. Kiểm tra ngữ cảnh bằng tokenizer `o200k_base` (`5.000` input / `700` output tokens); nếu độ tương đồng cosine `< 0,32` hoặc thiếu căn cứ thì kích hoạt trạng thái `REFUSED` có lý do rõ ràng.
  5. Ép OpenAI **Structured Outputs (`json_schema strict`)** trả mảng `answerBlocks` gắn `sourceChunkIds` do server xác thực lại trước khi phát ra ngoài (`buffer-and-verify`).
- **Phòng vệ chuẩn OWASP LLM Top 10 (`S18`):**
  - `LLM01` (Prompt Injection): Tách cứng system prompt khỏi dữ liệu nguồn và câu hỏi; làm sạch HTML.
  - `LLM02` / `LLM07` (Sensitive Info & System Prompt Leakage): Chỉ gửi nguồn `sendToProvider`; không gửi draft/secret; redaction log & error envelope chuẩn hóa.
  - `LLM05` (Improper Output Handling): Ép schema chặt, escape output, không render HTML/script thô từ LLM.
  - `LLM06` (Excessive Agency): Không cấp tool ghi DB/publish/điều khiển camera tự do; `suggestedHotspotIds` chỉ lọc theo allowlist để người dùng chủ động bấm.
  - `LLM09` / `LLM10` (Misinformation & Unbounded Consumption): RRF + ngưỡng cosine `< 0,32` + bộ test `80` câu + khóa hạn mức & ngân sách nguyên tử.

![Luồng xử lý Trợ lý AI có kiểm chứng nguồn](99_Ho_so_tao_tai_lieu/so_do/luong_ai.png)

### 5.4 Giao diện người dùng & Wireframe tham chiếu (`BT09`)

Đặc tả chi tiết toàn bộ **24 màn hình (`UI01–UI24`)** và **32 tính năng P0/P1** (mỗi tính năng đều có: *Luồng triển khai*, *Ràng buộc & tình huống lỗi*, *Tham chiếu UI/API*, và *Tiêu chí nghiệm thu*).

![Wireframe Desktop và Mobile cho khách tham quan](99_Ho_so_tao_tai_lieu/so_do/wireframe_desktop_mobile.png)
![Wireframe hệ thống CMS quản trị và kiểm duyệt](99_Ho_so_tao_tai_lieu/so_do/wireframe_cms.png)

---

## 6. Phương án triển khai, Dự toán TCO & Lộ trình WBS (`BT00-PD`, `BT06`, `BT10`)

### So sánh 2 phương án nhân sự & Dự toán TCO 12 tháng

| Tiêu chí | Phương án A (Chuẩn — Đội 3 người) | Phương án B (Dự phòng — 1 Lead Dev) |
|---|---|---|
| **Nhân sự** | `1` BE/AI Lead, `1` FE/3D Eng, `1` Curator/QA + Reviewer lịch sử độc lập (part-time) | `1` Lead Dev toàn phần + cộng tác viên thẩm định lịch sử độc lập bên ngoài |
| **Khối lượng & Thời gian** | `1.040` giờ công · `16` tuần chính + `3` tuần dự phòng (`19` tuần) | `1.040` giờ công · `36` tuần chính (`30h/tuần`) + `4–6` tuần dự phòng (`40–42` tuần) |
| **Tổng TCO 12 tháng (đã gồm 20% dự phòng)** | **`699.600.000 VND`** (`27.544 USD`) | **`655.200.000 VND`** (`25.796 USD`) |
| **Cơ cấu chi phí** | CapEx nhân sự `416M` · Tư liệu/3D/Thẩm định `95M` · Hạ tầng `48M` · AI/TTS `24M` · Dự phòng 20% `116,6M` | CapEx nhân sự `364M` · Tư liệu/3D/Thẩm định `110M` · Hạ tầng `48M` · AI/TTS `24M` · Dự phòng 20% `109,2M` |

### 14 Gói công việc WBS (`84` đầu việc = `1.040 giờ công`)

| Mã | Tên gói công việc | Giờ | Tuần (PA A) | Đầu ra chính & Phụ thuộc |
|---|---|---|---|---|
| `W01` | Khảo sát và khóa phạm vi | `40` | `1, 2` | Danh mục 12 hiện vật ứng viên, quyền, wireframe và ADR |
| `W02` | Nền dự án và xác thực | `52` | `1, 2, 3` | Web, DB, migration, phiên nhân sự và phân quyền (`← W01`) |
| `W03` | Danh mục và tra cứu | `40` | `3, 4` | Hồ sơ 2D, tìm kiếm và bộ lọc tiếng Việt (`← W02`) |
| `W04` | CMS và duyệt nội dung | `72` | `4, 5, 6` | Revision, nguồn, quyền, audit và quy trình duyệt (`← W02, W03`) |
| `W05` | Pipeline, bộ 6 asset 3D và 12 hồ sơ | `160` | `2–7` | Spike G2 tuần 4; bộ 6 GLB (Meshopt/WebP/KTX2/poster) + 12 hồ sơ qua duyệt (`← W01, W04`) |
| `W06` | Không gian và tương tác 3D | `96` | `6–9` | Ba phân khu, điểm nhìn, orbit và hotspot (`← W03, W05`) |
| `W07` | Tour và khả năng tiếp cận | `52` | `9, 10` | Tour 6 điểm dừng, điều khiển bàn phím, 2D parity và giảm chuyển động (`← W06`) |
| `W08` | Release và chỉ mục | `72` | `8–10` | Publish nguyên tử, job, outbox, thu hồi/gỡ bản (`← W04, W05`) |
| `W09` | Trợ lý AI có nguồn | `104` | `10–12` | Hybrid RAG, citation và bộ câu hỏi đánh giá (`← W08`) |
| `W10` | Hạn mức, giám sát, báo sai và xóa phiên P0 | `60` | `11–13` | Budget ledger, retry, trạng thái lỗi, báo sai `F30`, xóa phiên `F32` (`← W09`) |
| `W11` | Thuyết minh và học tập P1 | `56` | `13, 14` | Audio, transcript, quiz, lưu thiết bị và so sánh `F25–F28` (`← W07, W09`) |
| `W12` | Mở rộng tiếng Anh và báo cáo trải nghiệm P1 | `40` | `11, 13, 14` | Tiếng Anh đã duyệt `F29`, thống kê allowlist `F31` (`← W04, W10`) |
| `W13` | Kiểm thử và nghiệm thu | `116` | `3, 5, 7, 9, 12, 14, 15` | 120 test cases, bảo mật OWASP LLM, tải staging, UAT 5–8 người, AI 80 câu (chạy staging sau `W14`) |
| `W14` | Triển khai, staging trước W13 và bàn giao | `80` | `1, 4, 8, 12, 14, 16` | CI, staging hoàn tất tuần 14 trước W13, backup cron, `DeletionJournal` 28 ngày, restore drill, bàn giao Docker/VPS |

### Các cổng quyết định Go / No-Go (`G0–G5`)

- **`G0` (Khởi động):** Phê duyệt Option A hoặc Option B, ngân sách TCO & ma trận RACI trong `BT00-PD`.
- **`G1` (Tuần 2):** Chốt nguồn sử liệu, giấy phép bản quyền mô hình/ảnh (`BM01`/`BM02`) cho `HV01–HV12`.
- **`G2` (Tuần 4):** Hoàn tất local spike CLI/Better Auth Prisma Adapter/R3F/1 mô hình GLB mẫu; khóa phiên bản thư viện.
- **`G3a` / `G3b` (Tuần 9–12):** Đo benchmark 3D (`≤ 5 MB` tải đầu, `≥ 30 FPS`) và đánh giá AI trên bộ `80` câu (`40 dev / 40 holdout`) + kiểm tra OWASP LLM.
- **`G4` (Tuần 14–15):** Dựng xong staging (`W14`) trước kiểm thử tải & bảo mật (`W13`), diễn tập restore drill + `DeletionJournal` 28 ngày, hoàn tất UAT.
- **`G5` (Tuần 16):** Đạt tiêu chí đóng gói phát hành production Docker/VPS và bàn giao vận hành.

---

## 7. Sổ Quyết định Kiến trúc (`ADR01–ADR24`)

<details>
<summary><strong>Xem toàn bộ 24 quyết định kiến trúc (ADR01–ADR24) đã khóa trong BT08</strong></summary>

| Mã | Quyết định kiến trúc cốt lõi | Điều kiện xem lại |
|---|---|---|
| `ADR01` | Next.js + TypeScript cho web & API; tách lớp domain khỏi HTTP route | Khi có nhiều client/nhóm backend tách rời hoàn toàn |
| `ADR02` | Three.js qua React Three Fiber; điều hướng `Waypoint` thay vì đi tự do ở P0 | Khi có nhu cầu học tập bắt buộc free-walk hoặc VR |
| `ADR03` | PostgreSQL + `pgvector` làm một nguồn dữ liệu chính duy nhất | Khi quy mô corpus & tải vượt ngưỡng xử lý của Postgres |
| `ADR04` | `pg-boss` + worker riêng (`apps/worker`); không xử lý model 3D/AI trong HTTP request | Khi hạ tầng không hỗ trợ worker chạy dài hạn |
| `ADR05` | Lưu GLB theo từng `AssetVersion` + ảnh `POSTER`; giữ kín file master mặc định | Khi đối tác yêu cầu định dạng phân phối đặc thù |
| `ADR06` | `Release` bất biến kết hợp đồng bộ nội dung, tài sản 3D và chỉ mục tìm kiếm | Khi phải đồng bộ nhiều triển lãm/thu hồi khẩn quy mô lớn |
| `ADR07` | Hybrid RAG chỉ lấy từ nguồn đã duyệt (`sendToProvider`), không duyệt web tự do | Khi có quy trình duyệt nguồn trực tuyến với quyền rõ ràng |
| `ADR08` | Buffer-and-verify câu trả lời AI (kiểm tra cấu trúc & nguồn) trước khi phát | Khi chứng minh được streaming từng đoạn vẫn thu hồi an toàn |
| `ADR09` | Khách tham quan không cần tài khoản; nhân sự dùng session cookie | Khi cần đồng bộ tiến độ đa thiết bị có đăng nhập khách |
| `ADR10` | Chế độ tương đương 2D là `P0`; thuyết minh âm thanh & tiếng Anh là `P1` | Không đánh đổi mức tiếp cận để tăng số lượng phòng |
| `ADR11` | Chốt model sinh câu trả lời sau kết quả benchmark thực tế tại `G3b` | Khi model ngừng hỗ trợ, tăng giá hoặc đổi điều khoản |
| `ADR12` | Chọn Option A (đội 3 người, `1.040h`, `16+3` tuần) làm chuẩn; Option B dự phòng; 3D/content là đường găng | Khi thay đổi nhân sự, tiến độ hoặc bộ asset được cấp phép |
| `ADR13` | Origin private, access gate & signed URL `≤ 5 phút`; không cam kết xóa byte đã tải về client | Khi giấy phép bắt buộc DRM/gateway thu hồi tức thì |
| `ADR14` | Khách P0 không dùng chat memory nhiều lượt hoặc shared AI cache | Khi có nhu cầu rõ ràng và đánh giá xong rủi ro rò dữ liệu |
| `ADR15` | Better Auth qua spike tuần 4; auth schema theo thư viện, role scope tại domain | Khi cần tính năng không đạt hoặc đổi Identity Provider |
| `ADR16` | Dùng `answerBlocks` & `coverage@6`; tách biệt validator cấu trúc với rà soát ngữ nghĩa | Khi đổi corpus, model hoặc bộ câu hỏi đánh giá |
| `ADR17` | PostgreSQL `RateLimitBucket` (`INSERT ... ON CONFLICT`) cho hạn mức `10/10m`, `40/day` thay Redis ở P0 | Khi lưu lượng đa node vượt ngưỡng IOPS đo được của bảng bucket |
| `ADR18` | Better Auth + Prisma Adapter (`/api/v1/staff/* ↔ /api/auth/*`), session `8h/30m/10m`, `cookieCache: false`, CLI bootstrap admin | Khi cần SSO doanh nghiệp (OIDC/SAML) hoặc IdP độc lập |
| `ADR19` | `TranslationRevision` đa thực thể (`subjectKind`, `subjectId`, `baseRevisionId`, `baseContentHash`) & `RoomRevision.locale` | Khi mở rộng ngoài 8 giá trị `SubjectKind` hiện tại |
| `ADR20` | Tách riêng `CameraPreset` và `Waypoint`; gắn `ScenePlacement.cameraPresetId`; chuẩn hóa `Artifact.slug` (`{idOrSlug}`) | Khi nâng cấp free-walk hoặc tham quan nhóm P2 |
| `ADR21` | Guest double-submit `X-CSRF-Token` + `Origin/Referer`; trả `receiptToken`/`receiptHash` & `X-Feedback-Receipt` cho `A10`/`A12` | Khi chuyển sang tài khoản khách đăng nhập đầy đủ |
| `ADR22` | Thống nhất `404` anti-enumeration ngoài phạm vi (`403` khi thiếu quyền trong phạm vi) và mở `A07` `POSTER` cho SSR/ẩn danh | Khi áp dụng CDN edge-auth cho cả thumbnail công khai |
| `ADR23` | Chốt `EXT_meshopt_compression` + WebP/KTX2, cấm `KHR_mesh_quantization`/`KHR_materials_transmission`, room shell procedural + headless `POSTER` worker | Khi chuyển sang WebGPU hoặc cần vật liệu xuyên sáng thực |
| `ADR24` | `apps/worker` chạy `pg-boss` (`2/1/10`) + `LISTEN/NOTIFY` (polling `500 ms`) cho SSE, OpenAI Structured Outputs (`o200k_base`, RRF `k=60`) & `DeletionJournal` NDJSON `≥ 28 ngày` | Khi tải AI hoặc chính sách lưu giữ backup thay đổi quy mô |

</details>

---

## 8. Chiến lược kiểm thử, Vận hành & Bàn giao (`BT07`)

- **Kiểm thử tự động đã triển khai trong `06_Ma_nguon/`:**
  - `26/26` unit & integration tests trên `7` workspace packages (`contracts`, `domain`, `db`, `asset-tools`, `ai`, `worker`, `web`).
  - Bộ benchmark AI `80` câu (`tests/ai-eval/benchmark-80.ts`) đạt `97.92%` coverage trên câu hỏi có đáp án và `100%` từ chối đúng câu ngoài phạm vi / prompt injection / SSRF / đo mô hình minh họa.
  - Live HTTP E2E Smoke (`tests/e2e/smoke-http.mjs`) kiểm chứng server production `next start`, `21` route UI công khai & quản trị, tải `.glb`/`.svg` qua signed URL, upload & kiểm định `.glb` thật, luồng SSE AI, Visitor CSRF + `receiptToken`, Staff MFA & lời mời nhân sự (`A54 → A19`).
- **Kế hoạch kiểm thử mở rộng giai đoạn Staging (`BT07`):** Bao gồm `120` ca kiểm thử (`T01–T120`), tải `k6`, quét tiếp cận `axe` WCAG 2.2 AA, diễn tập restore drill và đối chiếu `DeletionJournal` `28` ngày trước phát hành production.

---

## 9. Cấu trúc thư mục Repository & Danh mục 12 tài liệu `.docx`

```text
Bảo Tàng 3D/
├── README.md                                          # Tài liệu tổng quan kỹ thuật & hướng dẫn vận hành
├── .gitignore                                         # Loại trừ node_modules, .next, __pycache__, .local-data, .env
├── .gitattributes                                     # Chuẩn hóa LF/CRLF và nhận diện tệp nhị phân
├── .github/workflows/ci.yml                           # GitHub Actions CI: typecheck, vitest, 80-Q AI eval & next build
├── 00_To_trinh_phe_duyet_du_an.docx                   # [BT00-PD] Tờ trình phê duyệt, Option A/B, TCO, RACI & Go/No-Go
├── 01_Huong_dan_va_danh_muc_ho_so.docx                # [BT00] Hướng dẫn sử dụng & Mục lục chủ 12 tài liệu
├── 01_Phan_tich/
│   ├── 01_Dinh_huong_va_khao_sat.docx                 # [BT01] Bài toán, phạm vi MVP 3 khu / 12 hiện vật & khảo sát nguồn
│   └── 02_Nghiep_vu_va_luong_su_dung.docx             # [BT02] 36 tính năng, 36 quy tắc, 20 use cases & state machines
├── 02_Thiet_ke/
│   ├── 01_Trai_nghiem_va_quy_trinh_3D.docx            # [BT03] Trải nghiệm 3D, ngân sách ≤ 5 MB, GLB pipeline & accessibility
│   ├── 02_Cong_nghe_kien_truc_du_lieu_API.docx        # [BT04] Tech stack, 40 nhóm dữ liệu, 94 REST API & bảo mật
│   ├── 03_Tro_ly_AI_va_kho_tri_thuc.docx              # [BT05] Hybrid RAG RRF, pg-boss/SSE, Structured Outputs & OWASP LLM
│   └── 04_Dac_ta_trien_khai_tung_chuc_nang.docx       # [BT09] Đặc tả sâu 32 tính năng P0/P1 & 24 màn hình UI01–UI24
├── 03_Ke_hoach/
│   ├── 01_Lo_trinh_cong_cu_va_trien_khai.docx         # [BT06] Công cụ, 14 gói WBS, lịch tuần, staging & RACI
│   └── 02_Backlog_noi_dung_va_ke_hoach_thuc_hien.docx # [BT10] 12 slot HV01–HV12, tour 6 điểm, 84 thẻ backlog (= 1.040h)
├── 04_Nghiem_thu/
│   └── 01_Kiem_thu_van_hanh_va_ban_giao.docx          # [BT07] 120 test cases, AI gate, UAT, restore drill & vận hành
├── 05_Phu_luc/
│   └── 01_Truy_vet_nguon_va_bieu_mau.docx             # [BT08] Ma trận truy vết 100%, 34 nguồn, 24 ADR & xử lý RV01–RV24
├── 06_Ma_nguon/                                       # Monorepo mã nguồn ứng dụng (pnpm workspace, Node.js 24 LTS)
│   ├── apps/
│   │   ├── web/                                       # Next.js 15 + React 19 + Three.js/R3F + /api/v1 (A01–A94) + UI01–UI24
│   │   └── worker/                                    # Worker nền (ai.generate, asset.poster, knowledge.index, privacy.delete)
│   ├── packages/
│   │   ├── contracts/                                 # Zod schemas, Enums, Cursor & API/AI/Error envelopes
│   │   ├── domain/                                    # Nghiệp vụ BR01–BR36, Maker-Checker, CSRF, anti-enumeration, budget
│   │   ├── db/                                        # Prisma schema (PostgreSQL 18 + pgvector), migrations & seed HV01–HV12
│   │   ├── asset-tools/                               # GLB 2.0 validator (allowlist/denylist), generator & HMAC signed URLs
│   │   └── ai/                                        # Hybrid RAG (FTS + vector + RRF k=60), OWASP LLM guards & Structured Outputs
│   ├── infra/                                         # Docker Compose (Postgres 18 + pgvector, MinIO, Caddy, web, worker) & Runbook
│   └── tests/                                         # Bộ benchmark AI 80 câu (ai-eval/) & kiểm thử HTTP E2E (e2e/)
└── 99_Ho_so_tao_tai_lieu/
    ├── README.md                                      # Hướng dẫn vận hành pipeline biên soạn & QA
    ├── luu_tru/
    │   ├── Ho_so_v1_0_truoc_ra_soat.zip               # Bản sao lưu v1.0 gốc (9 .docx, 26 entries)
    │   └── Ho_so_v2_0_truoc_ra_soat.zip               # Bản sao lưu v2.0 đầy đủ trước nâng cấp v3.0 (11 .docx, 161 entries)
    ├── so_do/                                         # 7 sơ đồ kiến trúc, 3D layout & UI wireframes (PNG)
    └── cong_cu_bien_soan/                             # 18 script Python, 1 PowerShell & 7 tệp dữ liệu/kiểm tra JSON
```

---

## 10. Hướng dẫn chạy ứng dụng (`06_Ma_nguon`) & Tái tạo hồ sơ

### A. Chạy ứng dụng Web 3D & Bộ kiểm thử (`06_Ma_nguon/`)

Yêu cầu: **Node.js `>= 24`**, **pnpm `>= 10`** (hoặc Docker Desktop để chạy PostgreSQL 18 + pgvector + MinIO qua `infra/docker-compose.yml`).

```powershell
Set-Location ".\06_Ma_nguon"

# Cách 1 (Khuyên dùng): Khởi chạy nhanh toàn bộ Web (localhost:3000) + Worker chỉ với 1 lệnh
.\start_localhost.ps1

# Hoặc chạy từng bước thủ công:
Copy-Item .env.example .env -ErrorAction SilentlyContinue
pnpm install
pnpm db:seed

# Kiểm tra toàn bộ typecheck, unit/integration tests và AI eval 80 câu
pnpm typecheck
pnpm test
pnpm test:ai-eval

# Build và chạy server production / kiểm thử E2E 21 route & fullstack API
pnpm --filter @bt3d/web build
pnpm test:e2e
```

**Tài khoản thử nghiệm Seed trên Localhost (`/nhan-su/dang-nhap`, MFA chung: `123456`):**
- `admin@baotang3d.vn` / `Admin@Bt3d2026!` (`ADMIN`)
- `editor@baotang3d.vn` / `Staff@Bt3d2026!` (`EDITOR`)
- `reviewer@baotang3d.vn` / `Staff@Bt3d2026!` (`REVIEWER`)
- `publisher@baotang3d.vn` / `Staff@Bt3d2026!` (`PUBLISHER`)
- `operator@baotang3d.vn` / `Staff@Bt3d2026!` (`OPERATOR`)

### B. Tái tạo & kiểm tra nhất quán 12 tài liệu `.docx` (v3.0)

```powershell
Set-Location ".\99_Ho_so_tao_tai_lieu\cong_cu_bien_soan"

# Tổng hợp dữ liệu v3.0, chuẩn hóa văn bản tiếng Việt và xuất content.json / trace.json
py -3.14 -B .\assemble.py

# Tạo lại toàn bộ 12 tệp .docx và cập nhật manifest.json
py -3.14 -B .\build_reports.py

# Kiểm tra cấu trúc OOXML, bookmark/TOC và mã truy vết
py -3.14 -B .\audit_reports.py
```

*(Chi tiết lệnh xuất PDF/PNG kiểm tra bố cục trực quan qua Microsoft Word + PyMuPDF xem tại [99_Ho_so_tao_tai_lieu/README.md](99_Ho_so_tao_tai_lieu/README.md).)*
