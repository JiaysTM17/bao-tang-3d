# Backup, Restore Drill & DeletionJournal Runbook (BT07 / BR34)

## 1. Mục tiêu phục hồi (RPO / RTO)
- **RPO:** <= 24 giờ (cron backup DB lúc `02:00 UTC` + đồng bộ Object Storage `master/`, `derived/`).
- **RTO:** <= 4 giờ trên môi trường staging/production sạch.

## 2. Quy trình DeletionJournal >= 28 ngày (ADR24)
1. Khi khách gửi `POST /api/v1/privacy/session-delete` (`A11`), hệ thống ghi tombstone vào tệp NDJSON append-only bên ngoài DB snapshot:
   `deletion-journal/YYYY-MM-DD/<batchId>.ndjson` kèm SHA-256 checksum.
2. Trước khi mở lại traffic sau khi khôi phục DB từ bản backup (`restore drill`), bắt buộc chạy tác vụ **replay tombstone** đối chiếu `DeletionJournal` trong cửa sổ `28` ngày gần nhất để bảo đảm các phiên đã yêu cầu xóa không bị khôi phục lại.

## 3. Lệnh kiểm tra nhanh
- Kiểm tra health live: `GET /api/v1/health/live` (`200`)
- Kiểm tra health ready: `GET /api/v1/health/ready` (`200` khi DB & schema sẵn sàng, `503` khi lỗi)
