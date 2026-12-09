# ==============================================================================
# Bảo Tàng 3D — Khởi chạy nhanh toàn bộ Fullstack Localhost (Web + Worker)
# ==============================================================================
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

if (-not (Test-Path ".env") -and (Test-Path ".env.example")) {
  Copy-Item ".env.example" ".env"
  Write-Host "[OK] Đã tạo .env từ .env.example (BT3D_STORAGE_MODE=local)" -ForegroundColor Green
}

$StoreFile = Join-Path $Root ".local-data\museum-store.json"
if (-not (Test-Path $StoreFile)) {
  Write-Host "[INFO] Đang khởi tạo dữ liệu mẫu (.local-data/museum-store.json)..." -ForegroundColor Cyan
  pnpm db:seed
}

Write-Host ""
Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host " BẢO TÀNG 3D — SẴN SÀNG TRÊN LOCALHOST" -ForegroundColor Yellow
Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host " Trang chủ Khách (UI01):     http://localhost:3000"
Write-Host " Danh mục hiện vật (UI02):   http://localhost:3000/hien-vat"
Write-Host " Không gian 3D (UI04):       http://localhost:3000/trien-lam/di-san-viet-nam/tham-quan"
Write-Host " Tour 6 điểm (UI08):         http://localhost:3000/tour/hanh-trinh-di-san-6-diem"
Write-Host " Cổng Nhân sự CMS (UI13):    http://localhost:3000/nhan-su/dang-nhap"
Write-Host "------------------------------------------------------------------"
Write-Host " Tài khoản Dev Seed (MFA chung: 123456):"
Write-Host "   * Admin:     admin@baotang3d.vn     / Admin@Bt3d2026!"
Write-Host "   * Editor:    editor@baotang3d.vn    / Staff@Bt3d2026!"
Write-Host "   * Reviewer:  reviewer@baotang3d.vn  / Staff@Bt3d2026!"
Write-Host "   * Publisher: publisher@baotang3d.vn / Staff@Bt3d2026!"
Write-Host "   * Operator:  operator@baotang3d.vn  / Staff@Bt3d2026!"
Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host ""

$WorkerProc = Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "pnpm --filter @bt3d/worker dev" -WorkingDirectory $Root -PassThru -WindowStyle Hidden
Write-Host "[OK] Đã khởi chạy background worker (@bt3d/worker, PID $($WorkerProc.Id))" -ForegroundColor Green
Write-Host "[INFO] Đang khởi chạy Next.js Web (@bt3d/web) tại http://localhost:3000 (Ctrl+C để dừng)..." -ForegroundColor Cyan

try {
  pnpm --filter @bt3d/web dev
} finally {
  if ($WorkerProc -and -not $WorkerProc.HasExited) {
    Stop-Process -Id $WorkerProc.Id -Force -ErrorAction SilentlyContinue
    Write-Host "[OK] Đã dừng background worker (PID $($WorkerProc.Id))" -ForegroundColor Yellow
  }
}
