# DEVELOPMENT_STATUS — Pháo Đài Cơ Khí Online v5.0.0

Cập nhật: 04/12/2026.

| Mốc | Trạng thái | Căn cứ |
|---|---|---|
| **LOCAL READY** | ✅ Đạt | `npm test` 721/721; kiểm thử giao diện headless 0 lỗi JS, 0 tràn ngang; build `dist/` sạch |
| **DEPLOYMENT READY** | ✅ Đạt | Vercel Preview build OK (supabase-js 2.120.0 tự host); kiểm thử đầu-cuối trên Preview với Supabase thật (xem QA_REPORT V5-4); RLS 52/52; advisors đã rà |
| **PRODUCTION VERIFIED** | ⏳ Xem mục "Production" bên dưới | Chỉ đánh dấu đạt sau khi đã kiểm tra trên domain production, không dựa vào việc push |

## Production
- Domain: https://minigame-tslgcgn-phao-dai-co-khi.vercel.app (nhánh `main`).
- Trạng thái kiểm tra production được ghi trong báo cáo bàn giao cuối cùng.

## Đã hoàn thành
- Backend Supabase: 9 migration, RLS mọi bảng, 30+ RPC, 2 Edge Function, seed 228 câu, bộ test RLS.
- Frontend: cổng tài khoản, lưu trữ theo tài khoản, đồng bộ offline-first, Trung tâm học sinh, Trung tâm quản lý (giáo viên/quản trị), xuất XLSX/CSV, MFA, CSP.
- Bỏ mật khẩu giáo viên trong JavaScript.
- Tài liệu: README, CHANGELOG, DATABASE_SCHEMA, ADMIN_GUIDE, TEACHER_GUIDE, STUDENT_GUIDE, DEPLOYMENT, SECURITY, QA_REPORT, `.env.example`.

## Việc người vận hành cần làm (không thể làm thay qua công cụ)
1. Supabase → Authentication → **URL Configuration**: Site URL + Redirect URLs (DEPLOYMENT.md §5.1).
2. Supabase → Authentication → **SMTP** riêng để giáo viên nhận thư xác nhận/đặt lại mật khẩu (DEPLOYMENT.md §5.2).
3. **Tạo quản trị viên đầu tiên** và bật MFA (ADMIN_GUIDE.md §1).
4. Xin ý kiến nhà trường / phụ huynh về việc lưu tên, lớp và kết quả học tập trước khi học sinh thật đăng ký.
5. Đồng bộ thư mục trên máy tính với GitHub (không dùng lệnh xóa): xem báo cáo bàn giao.

## Đề xuất tiếp theo (chưa làm)
- Kiểm thử trên Safari iOS / máy tính bảng thật; kiểm thử tải.
- Nhập danh sách lớp hàng loạt (CSV) — cần cân nhắc quyền riêng tư.
- Khôi phục chi tiết hồ sơ học tập từ máy chủ khi đăng nhập trên thiết bị mới (hiện chỉ tiến trình hành trình, thành tích và kết quả nhiệm vụ được đồng bộ ngược).
