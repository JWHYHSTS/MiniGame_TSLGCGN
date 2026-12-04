# SECURITY — Pháo Đài Cơ Khí Online

Tài liệu này mô tả các biện pháp đã áp dụng và **giới hạn còn lại**. Không hệ thống nào an toàn tuyệt đối; mục tiêu là giảm rủi ro hợp lý cho một ứng dụng học tập trong trường.

## 1. Xác thực và phân quyền
- Supabase Auth (bcrypt). Không bảng nào của ứng dụng lưu mật khẩu; không log mật khẩu/token.
- Vai trò lấy từ `public.profiles`, không từ `user_metadata`. Người dùng không sửa được `role/status/username` (column grant + RLS).
- Quyền admin chỉ cấp bằng SQL; giáo viên phải được admin duyệt; giáo viên chờ duyệt không thấy dữ liệu học sinh.
- **Đã bỏ mật khẩu giáo viên viết trong JavaScript** (bản cũ lộ cho mọi học sinh). Công cụ giáo viên trong game chỉ mở khi máy chủ xác nhận vai trò giáo viên/quản trị (và không chấp nhận hồ sơ lưu tạm khi ngoại tuyến).
- Tài khoản học sinh không có email: tạo qua Edge Function dùng service role, đặt cờ chỉ máy chủ ghi được (`app_metadata.pdk_flow`). Đăng ký công khai vào vùng email học sinh chỉ tạo bản ghi giữ chỗ không có quyền và không đăng nhập được.
- MFA (TOTP) cho admin: khi đã bật, mọi RPC quản trị yêu cầu phiên `aal2`.
- Khóa tài khoản: thu hồi phiên ngay và chặn ở RLS (`private.not_locked()`), kể cả với access token còn hạn.

## 2. Dữ liệu và RLS
- RLS bật trên mọi bảng `public`. Ghi dữ liệu học tập chỉ qua RPC (`sync_attempts`, `save_progress`…), không insert trực tiếp.
- Mọi hàm `SECURITY DEFINER` đặt `search_path = ''`, tự kiểm tra người gọi, `EXECUTE` thu hẹp (kiểm tra tự động trong `tests/v5-tests.cjs`). Hàm `svc_*` chỉ dành cho `service_role`.
- Cột đáp án `question_bank.answer` không đọc được qua API. Máy chủ **chấm lại đáp án** học sinh nộp; câu chưa xác minh không tính vào nhiệm vụ/bảng xếp hạng.
- Giới hạn tần suất: đăng ký (theo IP đã băm SHA-256, không lưu IP thô), nhập mã lớp (10 lần/15 phút), đồng bộ, gửi yêu cầu khôi phục.
- Đồng bộ idempotent (khóa duy nhất user+phiên+câu), lưu tiến trình có kiểm tra phiên bản và gộp khi xung đột (không mất sao/thành tích).
- Giáo viên mời học sinh bằng **đúng** tên đăng nhập; không có chức năng duyệt/tìm danh sách học sinh.
- Bảng xếp hạng: chỉ trong lớp, tắt mặc định, chỉ biệt danh, học sinh tự ẩn được.
- Xuất dữ liệu: có chế độ ẩn danh (mã giả từ SHA-256); CSV có BOM và **chống chèn công thức** (`= + - @` được thêm `'`); XLSX dùng chuỗi nội tuyến, không bao giờ là công thức.

## 3. Trình duyệt
- CSP: `script-src 'self'`, `connect-src` chỉ tới project Supabase, `frame-ancestors 'none'`, `object-src 'none'`; thêm HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`.
- Không có script ngoài/CDN; supabase-js tự host.
- Dữ liệu cục bộ tách theo tài khoản (`khóa::user-id`); đăng xuất xóa dữ liệu riêng của tài khoản và chặn lần tự lưu cuối ghi lại. Tiến trình khách chỉ được gộp vào tài khoản khi chủ tài khoản xác nhận.
- Mọi chuỗi do người dùng nhập được escape trước khi chèn vào HTML.

## 4. Khóa và bí mật
- Frontend chỉ chứa **publishable key** (công khai theo thiết kế). `service_role` chỉ tồn tại trong môi trường Edge Function do Supabase cấp.
- `tools/build.cjs` và `tests/v5-tests.cjs` quét để chặn chuỗi giống khóa bí mật trong mã nguồn và bản build.
- `.gitignore` loại `.env*` (trừ `.env.example`).

## 5. Giới hạn còn lại (thành thật)
- Ngân hàng câu hỏi và đáp án vẫn có trong mã game (cần để game chạy offline). Học sinh rành kỹ thuật có thể tìm đáp án; máy chủ chỉ đảm bảo đáp án nộp lên **đúng**, không chứng minh học sinh tự làm.
- Gói Supabase Free: không có PITR; email mặc định bị giới hạn (cần SMTP riêng); dự án có thể bị tạm dừng nếu không hoạt động lâu.
- Cảnh báo Advisor "SECURITY DEFINER function executable" là **có chủ đích** (API dạng RPC); mỗi hàm đã được kiểm thử phân quyền (52 ca).
- Preview Vercel bật Vercel Authentication; thanh phản hồi `vercel.live` bị CSP chặn trên preview (không ảnh hưởng production).
- Chưa có kiểm thử xâm nhập độc lập.

## 6. Báo lỗi bảo mật
Liên hệ quản trị viên của trường/chủ repository. Không đăng chi tiết lỗ hổng công khai trước khi được sửa.
