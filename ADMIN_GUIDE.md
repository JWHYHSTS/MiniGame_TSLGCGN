# ADMIN_GUIDE — Hướng dẫn quản trị viên · Pháo Đài Cơ Khí Online

## 1. Tạo tài khoản quản trị đầu tiên (làm một lần)
Hệ thống **không có mật khẩu admin mặc định** và **không có nút/endpoint nào tự cấp quyền admin**. Cách làm:

1. Vào Supabase Dashboard → project `hzdsznrovquxpogdqchm` → **Authentication → Users → Add user → Create new user**.
2. Nhập email của bạn và một mật khẩu mạnh (tự bạn đặt, không gửi cho ai). Bật **Auto Confirm User**.
3. Vào **SQL Editor**, chạy (thay email):
   ```sql
   update public.profiles set role = 'admin', status = 'active'
   where id = (select id from auth.users where email = 'email-cua-ban@truong.edu.vn');
   ```
4. Mở `https://minigame-tslgcgn-phao-dai-co-khi.vercel.app`, chọn thẻ **Giáo viên**, đăng nhập bằng email đó, rồi mở **Trung tâm quản lý** (nút giáo viên trên thanh trên cùng hoặc `/dashboard.html`).
5. **Bật xác thực hai lớp ngay**: Trung tâm quản lý → *Bảo mật (MFA)* → quét mã QR bằng Google/Microsoft Authenticator. Từ đó mọi thao tác quản trị đều yêu cầu phiên đăng nhập có mã (máy chủ kiểm tra mức `aal2`).

## 2. Duyệt giáo viên
*Duyệt giáo viên* liệt kê đăng ký đang chờ và cần bổ sung. Chỉ duyệt khi đã xác minh người đó là giáo viên của trường.
- **Duyệt** → giáo viên tạo được lớp, nhận thông báo.
- **Yêu cầu bổ sung** (bắt buộc ghi rõ cần gì) → giáo viên thấy ghi chú ở trang chờ duyệt.
- **Từ chối** (bắt buộc lý do).
- Trong *Tài khoản*: **Thu hồi GV** (giữ nguyên lớp và dữ liệu, chỉ mất quyền truy cập).

## 3. Tài khoản
Tìm theo tên / tên đăng nhập / email; lọc vai trò, trạng thái.
- **Khóa** (bắt buộc lý do): đăng xuất mọi phiên ngay; tài khoản không đọc/ghi được dữ liệu kể cả với token cũ (chặn ở RLS). Dữ liệu không bị xóa.
- **Mở khóa**.
- Không thể tự khóa chính mình.

## 4. Lớp học
Xem mọi lớp; **Chuyển chủ lớp** sang một giáo viên đã duyệt (bắt buộc lý do) khi giáo viên chuyển công tác.

## 5. Khôi phục mật khẩu học sinh
Học sinh không có email. Quy trình:
1. Học sinh bấm *Quên mật khẩu?* trong game (hoặc giáo viên gửi yêu cầu từ danh sách học sinh của lớp).
2. **Xác minh trực tiếp** (gặp mặt hoặc qua giáo viên chủ nhiệm).
3. *Khôi phục mật khẩu* → **Đã xác minh · cấp MK tạm** → ghi cách đã xác minh.
4. Mật khẩu tạm **chỉ hiển thị một lần**. Đưa trực tiếp cho học sinh, dặn đổi ngay trong *Trung tâm học sinh → Hồ sơ*. Phiên đăng nhập cũ của học sinh bị thu hồi.

Giáo viên/quản trị dùng email thì tự đặt lại bằng *Quên mật khẩu?* (cần SMTP — xem DEPLOYMENT.md).

## 6. Nhật ký hệ thống
Mọi thao tác duyệt, từ chối, khóa, chuyển lớp, cấp mật khẩu tạm đều được ghi (người làm, thời gian, trước → sau, lý do). Nhật ký không sửa/xóa được qua giao diện hay API.

## 7. Việc không nên làm
- Không chia sẻ tài khoản admin; mỗi quản trị viên một tài khoản riêng.
- Không dán khóa `service_role`/secret vào game, GitHub, chat hay ảnh chụp.
- Không tắt *Confirm email* trong Supabase để "đỡ phải cấu hình SMTP".
- Không dùng dữ liệu học sinh thật để thử nghiệm; khi thử, đặt tên có chữ **TEST**.
