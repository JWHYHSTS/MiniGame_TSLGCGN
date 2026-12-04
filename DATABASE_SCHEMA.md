# DATABASE_SCHEMA — Pháo Đài Cơ Khí Online v5

Backend: **Supabase** (Postgres 17, Auth, Edge Functions). Project `hzdsznrovquxpogdqchm` · region ap-southeast-1 · gói Free.
Mọi thay đổi nằm trong `supabase/migrations/` (áp dụng theo thứ tự tên tệp). Không có bảng nào lưu mật khẩu: mật khẩu chỉ nằm trong Supabase Auth (bcrypt).

## 1. Vai trò

| Vai trò | Tạo bằng cách nào | Quyền chính |
|---|---|---|
| `student` | Tự đăng ký trong game (tên đăng nhập + mật khẩu, không email) qua Edge Function `student-signup` | Dữ liệu của chính mình; lớp đã tham gia; nhiệm vụ của lớp |
| `teacher` | Tự đăng ký bằng email → trạng thái `pending` → quản trị viên duyệt | Lớp do mình sở hữu và học sinh trong các lớp đó |
| `admin` | **Chỉ bằng SQL** do người vận hành chạy (không có endpoint nào cấp quyền admin) | Duyệt giáo viên, khóa/mở khóa, chuyển lớp, khôi phục mật khẩu, nhật ký |
| `none` | Tài khoản email chưa được gán vai trò, hoặc bản ghi "giữ chỗ" trong vùng email học sinh | Không có quyền gì |
| GUEST | Không đăng nhập | Chơi trên trình duyệt, không gọi được API dữ liệu |

Vai trò chỉ được đọc từ `public.profiles` (được RLS bảo vệ, người dùng không sửa được cột `role`, `status`, `username`). **Không bao giờ** dùng `user_metadata` để phân quyền.

## 2. Bảng

| Bảng | Nội dung | Ghi chú bảo mật |
|---|---|---|
| `profiles` | 1 dòng / tài khoản: role, status (`active/pending/info_requested/rejected/revoked/locked`), username, email (GV/QT), display_name, nickname, self_class, school, leaderboard_opt_out, status_note, reviewed_by | Người dùng chỉ được UPDATE `display_name, nickname, self_class, school, leaderboard_opt_out` (column grant) |
| `question_bank` | 228 câu (id, map, skill, type, prompt, `answer`, …), `bank_version` | Cột `answer` **không** cấp SELECT cho API; chỉ hàm máy chủ đọc để chấm |
| `classes` | Lớp: owner_id, name, school_year, description, status, leaderboard_enabled | GV chỉ thấy lớp mình sở hữu |
| `class_join_codes` | Mã 8 ký tự (không có 0/O/1/I), enabled, expires_at | Học sinh không đọc được mã |
| `class_members` | (class_id, student_id), joined_via | Chỉ thêm qua RPC; GV/HS được xóa (rời lớp / xóa khỏi lớp) |
| `class_invitations` | Lời mời theo đúng tên đăng nhập | |
| `game_progress` | Bản lưu tiến trình (jsonb) + `version` (khóa lạc quan) | Chỉ ghi qua `save_progress` |
| `game_sessions` | Phiên chơi (mã `PH-…`), mode, map, assignment_id | Chỉ ghi qua `sync_attempts` |
| `question_attempts` | 1 dòng / (user, session, question): tries, wrong, solved, **verified**, first_try, hints, seconds | Unique (user_id, session_id, question_id) → đồng bộ idempotent |
| `student_achievements` | Thành tích | qua `record_achievements` |
| `assignments` | Nhiệm vụ: skills, `question_ids text[]` (snapshot cố định), `bank_version`, starts_at, due_at, goal_accuracy | |
| `assignment_results` | Kết quả theo HS: solved, first_try, after_retry, completed_at, on_time, goal_met | Chỉ máy chủ tính (`refresh_assignment_result`) |
| `notifications` | Thông báo trong ứng dụng, `dedupe_key` chống trùng | Người dùng chỉ được đánh dấu đã đọc |
| `recovery_requests` | Yêu cầu khôi phục mật khẩu HS | anon gửi được (giới hạn tần suất) |
| `audit_logs` | Nhật ký thao tác quản trị (before/after/reason) | Không sửa/xóa được qua API |
| `private.rate_events` | Đếm tần suất (đăng ký, nhập mã, đồng bộ…) | Schema `private` không lộ ra API |

## 3. Hàm (RPC) chính

Tất cả là `SECURITY DEFINER`, `set search_path = ''`, tự kiểm tra người gọi, `EXECUTE` chỉ cấp cho `authenticated` (riêng `request_account_recovery` cho cả `anon`; các hàm `svc_*` chỉ cho `service_role`).

- **Học sinh:** `join_class_with_code`, `respond_invitation`, `my_classes`, `my_assignments`, `sync_attempts`, `save_progress`, `record_achievements`, `refresh_due_reminders`, `mark_all_notifications_read`, `class_leaderboard`.
- **Giáo viên:** `teacher_dashboard`, `teacher_create_class`, `teacher_update_class`, `teacher_set_join_code`, `teacher_invite_student`, `teacher_cancel_invitation`, `teacher_list_invitations`, `teacher_create_assignment`, `teacher_update_assignment`, `teacher_class_stats`, `teacher_assignment_results`, `teacher_export_rows` (có chế độ ẩn danh), `teacher_request_recovery`.
- **Quản trị:** `admin_overview`, `admin_list_users`, `admin_set_teacher_status` (approve / reject / request_info / revoke), `admin_set_lock` (khóa + thu hồi phiên), `admin_list_classes`, `admin_transfer_class`, `admin_list_audit`, `admin_handle_recovery`, `admin_begin_password_reset`.
- **Edge Functions:** `student-signup` (tạo HS bằng service role, giới hạn theo IP đã băm), `admin-users` (cấp mật khẩu tạm; quyền admin do DB kiểm tra bằng JWT của chính admin).

### Chấm điểm phía máy chủ
`sync_attempts` nhận đáp án cuối cùng HS đã nộp và so với `question_bank.answer` bằng `private.answer_ok` (phân số tương đương như 8/10 = 4/5 được chấp nhận). Chỉ câu `verified = true` mới được tính vào nhiệm vụ, thống kê "đúng ngay" và bảng xếp hạng.

### Bảng xếp hạng
Điểm = 3 × câu đúng ngay (đã xác minh) + 2 × câu đúng sau sửa lỗi + 5 × nhiệm vụ hoàn thành. Chỉ trong một lớp, **tắt mặc định**, hiển thị biệt danh, học sinh có thể tự ẩn.

## 4. Luồng tạo tài khoản học sinh (hai pha)
GoTrue (Supabase Auth) chèn dòng `auth.users` trước rồi mới ghi `app_metadata`. Vì vậy:
1. `on_auth_user_created` → email thuộc `@student.phaodaicokhi.invalid` chỉ tạo hồ sơ **giữ chỗ** vai trò `none`.
2. `on_auth_user_flagged` (AFTER UPDATE OF raw_app_meta_data) → khi cờ chỉ máy chủ ghi được `pdk_flow = 'student-signup'` xuất hiện, hồ sơ trở thành `student` với tên đăng nhập.
3. Một lượt `signUp` công khai vào vùng này không bao giờ xác nhận được (tên miền `.invalid`) nên không đăng nhập được; Edge Function gọi `svc_clear_student_squatter` để xóa bản ghi giữ chỗ trước khi tạo tài khoản thật.

## 5. Tệp migration

| Tệp | Nội dung |
|---|---|
| `20261204120000_core_schema.sql` | Bảng, helper `private.*`, trigger, RLS, grant |
| `20261204120100_rpc_admin_teacher.sql` | RPC quản trị + giáo viên |
| `20261204120200_rpc_student_analytics.sql` | RPC học sinh, đồng bộ, thống kê, xuất dữ liệu |
| `20261204120300_seed_question_bank.sql` | 228 câu (sinh bằng `npm run gen-bank-seed`) |
| `20261204120400_fix_assignment_result_vars.sql` | Sửa lỗi trùng tên biến (phát hiện bởi bộ test RLS) |
| `20261204120500_fk_indexes.sql` | Index khóa ngoại (Performance Advisor) |
| `20261204120600_edge_function_helpers.sql` | `svc_rate_ok`, `admin_begin_password_reset`, `svc_revoke_sessions` |
| `20261204120700_teacher_list_invitations.sql` | Danh sách lời mời cho GV |
| `20261204120800_student_signup_two_phase.sql` | Luồng đăng ký HS hai pha (phát hiện khi kiểm thử preview thật) |

Kiểm thử: `supabase/tests/rls_test.sql` (52 ca, luôn rollback, chạy được trong SQL Editor).
