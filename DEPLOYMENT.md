# DEPLOYMENT — Pháo Đài Cơ Khí Online

## 1. Kiến trúc
- **Frontend:** trang tĩnh (vanilla JS + Canvas) trên Vercel, project `minigame-tslgcgn-phao-dai-co-khi` (team `john-d3`), domain `https://minigame-tslgcgn-phao-dai-co-khi.vercel.app`. Nhánh production: `main`.
- **Backend:** Supabase project `hzdsznrovquxpogdqchm` (ap-southeast-1, gói Free): Auth, Postgres + RLS, Edge Functions `student-signup`, `admin-users`.
- Thư viện `@supabase/supabase-js` được cài lúc build và **tự host** tại `/vendor/supabase.js` (không dùng CDN, CSP chỉ cho phép script cùng nguồn).

## 2. Build trên Vercel (đã cấu hình trong `vercel.json`)
```
installCommand: npm install --no-audit --no-fund
buildCommand:   node tools/build.cjs      # copy index.html, dashboard.html, css, js, data, assets → dist/ + vendor/supabase.js
outputDirectory: dist
```
`tools/build.cjs` **dừng build** nếu trên Vercel mà không tìm thấy supabase-js, và quét `dist/` để chặn mọi chuỗi giống khóa bí mật.
Không cần biến môi trường nào trên Vercel: URL Supabase và **publishable key** (công khai theo thiết kế, được RLS bảo vệ) nằm trong `js/online-config.js`.

## 3. Quy trình phát hành
1. Làm việc trên nhánh (ví dụ `feature/supabase-fullstack`) → push → Vercel tạo **Preview**.
2. Kiểm thử trên Preview (đăng ký, đăng nhập, lớp, nhiệm vụ, đồng bộ, trang quản lý).
3. Tạo Pull Request vào `main` → merge → Vercel deploy **Production**.
4. Kiểm tra lại trên domain production.
Không force-push, không push thẳng code chưa kiểm thử vào `main`.

## 4. Supabase
- Migrations: `supabase/migrations/` (đã áp dụng). Với Supabase CLI: `supabase link --project-ref hzdsznrovquxpogdqchm` rồi `supabase db push`.
- Edge Functions: `supabase functions deploy student-signup --no-verify-jwt` và `supabase functions deploy admin-users --no-verify-jwt` (hai hàm tự xác thực bên trong; `SUPABASE_SERVICE_ROLE_KEY` do Supabase tự cấp lúc chạy, **không** đặt ở đâu khác).
- Kiểm thử phân quyền: dán `supabase/tests/rls_test.sql` vào SQL Editor → kết quả `RESULTS pass=52 fail=0` (mọi thay đổi bị rollback).

## 5. Việc người vận hành cần làm trên Supabase Dashboard (không làm thay được qua API)
1. **Authentication → URL Configuration**
   - *Site URL*: `https://minigame-tslgcgn-phao-dai-co-khi.vercel.app`
   - *Redirect URLs*: thêm `https://minigame-tslgcgn-phao-dai-co-khi.vercel.app/**` và `https://minigame-tslgcgn-*-john-d3.vercel.app/**` (preview).
   Nếu bỏ qua, liên kết xác nhận email/đặt lại mật khẩu của giáo viên sẽ trỏ về `localhost`.
2. **Custom SMTP** (Authentication → Emails → SMTP Settings). Máy chủ email mặc định của Supabase **chỉ gửi tới email thành viên của project và bị giới hạn vài thư/giờ**, nên giáo viên ngoài nhóm sẽ không nhận được thư xác nhận. Có thể dùng SMTP của trường hoặc dịch vụ có gói miễn phí (Resend, Brevo…). **Không tắt "Confirm email"** để né việc này.
3. **Tạo quản trị viên đầu tiên**: xem ADMIN_GUIDE.md §1.
4. (Khuyến nghị) Bật *Leaked password protection* nếu gói cho phép (có thể cần gói trả phí — chỉ bật khi đồng ý chi phí).
Học sinh **không** cần SMTP (không dùng email).

## 6. Chạy cục bộ
- Bản offline: mở `index.html` hoặc `CHAY_GAME.bat` → chỉ có chế độ khách (không có `vendor/supabase.js`).
- Bản online cục bộ: `npm install && npm run build && npx serve dist` (hoặc `node tools/serve.cjs` sau khi copy `vendor/`). Origin `http://localhost:*` đã nằm trong danh sách CORS của Edge Functions.

## 7. Kiểm thử
`npm test` → 613 (toán học/ngân hàng) + 52 (phòng thủ) + 32 (v4) + 24 (v5) đạt.
`supabase/tests/rls_test.sql` → 52/52. `tests/qa/mock-supabase.js` dùng để kiểm thử giao diện không cần backend.

## 8. Khôi phục (rollback)
- Frontend: Vercel → Deployments → chọn bản production trước → *Promote to Production* (hoặc revert commit trên `main`).
- Database: các migration chỉ thêm; không có migration xóa dữ liệu. Sao lưu: gói Free có backup hằng ngày (giữ ngắn hạn); nên xuất dữ liệu định kỳ từ Trung tâm quản lý.
