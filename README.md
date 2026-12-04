# ⚙ Pháo Đài Cơ Khí Online — Trigonometry Defense · v5.0.0

**Game thủ thành giáo dục phong cách Steampunk** cho **Toán 9 – Tỉ số lượng giác của góc nhọn** (SGK *Kết nối tri thức với cuộc sống*), nay có **tài khoản, lớp học, nhiệm vụ và đồng bộ đám mây**.

🔗 Bản online: **https://minigame-tslgcgn-phao-dai-co-khi.vercel.app**

## Có gì mới trong v5 (Online)

| Vai trò | Làm được gì |
|---|---|
| **Khách** | Chơi ngay, không cần tài khoản; tiến trình lưu trên trình duyệt. |
| **Học sinh** | Tự đăng ký bằng **tên đăng nhập** (không cần email, không chờ duyệt) · vào lớp bằng mã 8 ký tự hoặc lời mời · làm **nhiệm vụ** · thông báo · bảng xếp hạng lớp (tắt mặc định, dùng biệt danh, tự ẩn được) · đồng bộ tiến trình nhiều thiết bị, chơi được khi mất mạng. |
| **Giáo viên** | Đăng ký bằng email → **chờ quản trị viên duyệt** · tạo nhiều lớp, mã lớp, mời học sinh theo tên đăng nhập · giao nhiệm vụ theo 5 nhóm kỹ năng · thống kê lớp (lọc theo ngày, nhiệm vụ, kỹ năng) · xuất **Excel/CSV** (có chế độ ẩn danh). |
| **Quản trị viên** | Duyệt/từ chối/yêu cầu bổ sung/thu hồi giáo viên · khóa/mở khóa · chuyển lớp · cấp mật khẩu tạm cho học sinh sau khi xác minh · nhật ký hệ thống · xác thực hai lớp (MFA). |

Ngân hàng 228 câu, toán học, cơ chế chiến đấu và toàn bộ nội dung game **không đổi**. Kết quả học tập được **máy chủ chấm lại** từ đáp án học sinh nộp.

Tài liệu: [STUDENT_GUIDE](STUDENT_GUIDE.md) · [TEACHER_GUIDE](TEACHER_GUIDE.md) · [ADMIN_GUIDE](ADMIN_GUIDE.md) · [DATABASE_SCHEMA](DATABASE_SCHEMA.md) · [DEPLOYMENT](DEPLOYMENT.md) · [SECURITY](SECURITY.md) · [QA_REPORT](QA_REPORT.md) · [DEVELOPMENT_STATUS](DEVELOPMENT_STATUS.md) · [CHANGELOG](CHANGELOG.md)

### Cấu trúc thêm ở v5
```
dashboard.html            Trung tâm quản lý (giáo viên / quản trị)
js/online-config.js       URL Supabase + publishable key (công khai, RLS bảo vệ)
js/cloud.js               Đăng nhập, không gian lưu riêng theo tài khoản, hàng đợi đồng bộ
js/portal.js              Cổng tài khoản steampunk, trang chờ duyệt/bị khóa, menu tài khoản
js/student-center.js      Trung tâm học sinh
js/dashboard.js           Trang quản lý · js/export-lite.js  Xuất CSV/XLSX an toàn
supabase/migrations/      Schema, RLS, RPC · supabase/functions/  Edge Functions
supabase/tests/rls_test.sql  52 ca kiểm thử phân quyền (luôn rollback)
tools/build.cjs           Build cho Vercel (tự host supabase-js) · vercel.json  CSP + security headers
```
Chạy kiểm thử: `npm test` (613 + 52 + 32 + 24 đạt).

---

# Phần game (giữ nguyên từ v4)

**Game thủ thành giáo dục phong cách Steampunk** dành cho **Toán 9 – Bài 11: Tỉ số lượng giác của góc nhọn** (SGK *Kết nối tri thức với cuộc sống*, tập một, các trang 66–70).

Học sinh đóng vai kỹ sư bảo vệ thành phố cơ khí: dựng tháp chặn robot và **giải đúng bản vẽ Toán để nạp năng lượng cho mỗi đợt tấn công**. Thông điệp của game: *Mỗi bản vẽ đúng, một phòng tuyến mạnh hơn.*

Phiên bản 4.0 nâng cấp từ 3.1.0. Ngân hàng 228 câu, sáu khu vực, 67 bản vẽ/wave, 72 vị trí xây tháp, năm loại tháp, sáu Boss và toàn bộ cơ chế chiến đấu được giữ nguyên.

---

## 1. Cách mở game

1. Giải nén **toàn bộ** tệp ZIP.
2. Mở thư mục `PhaoDaiCoKhi_Enhanced`.
3. Mở `index.html` bằng Chrome, Edge hoặc Firefox. Trên Windows có thể bấm đúp `CHAY_GAME.bat`.

Bản tải về chạy **offline ở chế độ khách** (không cần cài đặt hay Internet); tài khoản, lớp học và đồng bộ chỉ có ở bản online. Nếu trình duyệt hạn chế mở tệp cục bộ, có thể chạy `node tools/serve.cjs` (cần Node.js) rồi mở `http://localhost:5173`.

## 2. Các chế độ

| Chế độ | Dành cho | Đặc điểm |
|---|---|---|
| **Hành trình** (chế độ chính) | Mọi học sinh | Tower Defense sáu khu. Mỗi wave cần một bản vẽ đúng. Có điểm, sao và Boss. |
| **Luyện tập hỗ trợ** | Học sinh cần củng cố | Chọn 1–5 nhóm kỹ năng, 5/10/15 câu. Không giới hạn thời gian, gợi ý không trừ điểm, được thử lại, không cần chiến đấu. |
| **Luyện tập nhanh trên lớp** | Khởi động, làm theo cặp, củng cố cuối giờ | 3/5/10 câu, có chế độ trình chiếu chữ lớn. |
| **Ôn tập lỗi sai** | Sau khi luyện tập | Tự gom các câu đã sai, dùng nhiều gợi ý (từ mức 2) hoặc được đánh dấu. Giải đúng ngay lần đầu (không xem quá gợi ý mức 1) thì câu được gỡ khỏi danh sách. |

Tất cả chế độ dùng chung ngân hàng câu hỏi, giao diện bản vẽ và hồ sơ học tập. Game vẫn là **một ứng dụng duy nhất**.

## 3. Cách chơi hành trình

- **Đặt tháp:** kéo thẻ tháp vào ô **+**, hoặc chọn tháp (phím **1–5**) rồi chạm ô. Ô hợp lệ sáng lên.
- **Giải bản vẽ:** bấm **GIẢI BẢN VẼ** (phím **Q**). Khi cửa sổ bản vẽ mở, **toàn bộ trận chiến dừng**, không có đồng hồ đếm ngược.
- **Bắt đầu wave:** giải đúng rồi bấm **BẮT ĐẦU WAVE** (phím **W**). Bảng *Sắp tới* cho biết đội hình robot. Trước đợt Boss có cảnh báo sọc đỏ.
- **Nâng cấp:** chạm tháp đã đặt để xem chỉ số. Cấp 2 đổi hình dạng tháp. Cấp 3 chọn một trong hai nhánh, có **bảng so sánh chỉ số trước/sau**. Bán tháp nhận lại 75%.
- **Sửa căn cứ:** giữa các đợt sửa +5 HP với 45 năng lượng. Nếu căn cứ hỏng, màn *Phòng tuyến cần sửa chữa* tách **kết quả học tập** (vẫn giữ) khỏi **kết quả chiến thuật**.
- **Tốc độ:** 1×/2×/3× (phím **F**). **Esc** để tạm dừng.

Lần đầu vào Xưởng Đúc, **hướng dẫn tương tác 10 bước** tự mở (có đèn chiếu, mũi tên và nút *Bỏ qua*/*Trước*/*Tiếp*). Có thể xem lại từ *Hướng dẫn chơi* hoặc menu tạm dừng.

**Điểm Toán tách khỏi tài nguyên chiến đấu:** khung **TOÁN** (màu hổ phách) trên HUD hiện điểm Toán, số bản vẽ đúng và chuỗi đúng. Diệt robot chỉ cho năng lượng, không cộng điểm Toán.

## 4. Sáu khu vực

| Khu | Kỹ năng Toán | Bản vẽ/wave | Robot thường | Boss và kỹ năng |
|---|---|---:|---|---|
| 01 Xưởng Đúc | Nhận diện cạnh | 10 | Robot trinh sát, robot nhện | Đốc Công Sắt: Quá tải động cơ |
| 02 Tháp Đồng Hồ | Nhận diện và xây dựng công thức | 10 | Robot đồng hồ, thiết giáp đồng | Chúa Tể Bánh Răng: Lướt đường ray |
| 03 Mạng Đường Ống | Tính giá trị tỉ số lượng giác | 10 | Sâu ống, bồn áp suất | Titan Lò Hơi: Giáp bánh răng |
| 04 Đường Ray Thép | Giá trị góc đặc biệt | 12 | Robot một bánh, xe bọc thép | Chỉ Huy Đường Ray: Tự sửa chữa |
| 05 Xưởng Trên Không | Tỉ số lượng giác của hai góc phụ nhau | 10 | Drone, phi thuyền bọc giáp | Bạo Chúa Tuabin: Triệu hồi robot |
| 06 Thành Trì Titan | Tổng hợp năm kỹ năng | 15 | Cầu lõi đen, cận vệ Titan | Titan Bánh Răng: Hai giai đoạn |

Mười hai loại robot thường có **hình dáng riêng** (không còn là một mẫu được đổi màu). Tháp mở dần: Trạm Hơi Lạnh sau khu 1, Pháo Áp Suất sau khu 2, Tháp Tesla sau khu 3.

## 5. Hỗ trợ học tập

**Gợi ý 4 mức** (sinh từ dữ liệu của chính câu hỏi, không sửa ngân hàng):
1. *Nhắc kiến thức*: định nghĩa, công thức.
2. *Định hướng*: góc đang xét, tam giác vuông tại đâu, gợi ý gốc của câu.
3. *Hướng dẫn từng bước*: xác định cạnh huyền, cạnh đối, cạnh kề rồi lập tỉ số.
4. *Lời giải*: lời giải chính xác từ ngân hàng câu hỏi.

**Khi trả lời sai,** game không hiện lời giải ngay. Game chỉ nêu lỗi cụ thể khi **xác định chắc chắn** được lỗi, ví dụ: chọn nhầm cạnh huyền, đổi chỗ tử và mẫu, lắp nhầm sang hàm khác, nhập giá trị của góc còn lại, nhầm 30° với 60°, quên đổi sin↔cos ở góc phụ. Các trường hợp khác dùng lời động viên chung. Đây là **hệ thống quy tắc lập trình sẵn, không phải AI**.

**Hồ sơ học tập** gồm: số câu đã luyện, lượt đúng/sai, độ chính xác, số câu đúng ngay lần đầu và đúng sau sửa lỗi, số lần gợi ý, số câu ôn lại thành công, thời gian luyện tập tích cực, tiến độ sáu khu và biểu đồ thanh cho năm nhóm kỹ năng. Kết quả học tập, điểm thưởng Game và kết quả chiến đấu được hiển thị riêng. Khi chưa có dữ liệu, game ghi *“Chưa có dữ liệu luyện tập”*; tỉ lệ hiển thị là **tỉ lệ thực hiện trên thiết bị**, không phải mức thành thạo đã kiểm định.

## 6. Chế độ giáo viên — Teacher Control Center

Nút mũ tốt nghiệp ở thanh trên hoặc *Chế độ giáo viên* ở menu. Mật khẩu giữ nguyên như bản 3.1; xem `TEACHER_GUIDE.md`. Gồm năm thẻ: Tổng quan · Ngân hàng câu hỏi (tìm kiếm, lọc theo khu/dạng/mức độ/nhóm kiến thức, xem đáp án, lời giải, hình vẽ, kiểm định, thang gợi ý) · Điều khiển luyện tập (chơi thử, mở khóa, trình chiếu) · Thống kê học tập · Xuất/nhập CSV, JSON.

## 7. Lưu tiến trình

- Tiến trình hành trình lưu ở khóa `mechanical-fortress-v3`, **giữ nguyên định dạng 3.1.0**: bản lưu cũ mở được ngay, kể cả trận đang dở.
- Hồ sơ học tập lưu riêng ở `mechanical-fortress-learning-v4`. Lần đầu mở v4, số tổng của bản cũ được chuyển sang và ghi rõ là *dữ liệu từ 3.1.0*. Game **không tạo** dữ liệu từng câu giả cho quá khứ.
- Dữ liệu chơi thử của giáo viên **không** ghi vào điểm, sao, thành tích hay hồ sơ học tập.
- Dữ liệu chỉ nằm trên **trình duyệt của thiết bị đang dùng**, không tự đồng bộ giữa các máy. Để tổng hợp, dùng *Xuất CSV/JSON* rồi *Nhập* ở máy giáo viên.
- Nếu trình duyệt chặn lưu trữ, game vẫn chơi được trong phiên và có thông báo.

## 8. Cài đặt và thiết bị

Âm lượng tổng/nhạc/hiệu ứng, tắt âm thanh, **chế độ lớp học** (tắt nhạc, hiệu ứng rất nhỏ), **giảm chuyển động** (tắt rung, hạt, chuyển cảnh), **chế độ trình chiếu** (chữ và công thức lớn, tương phản cao). Âm thanh được tạo bằng Web Audio, không dùng nhạc có bản quyền, và chỉ phát sau thao tác đầu tiên của người dùng.

Hỗ trợ máy tính, máy tính bảng, điện thoại (dọc và ngang) và máy chiếu. Đã kiểm tra trên Chrome ở 8 kích thước (xem `QA_REPORT.md`). Mọi thao tác kéo thả đều có cách chạm/bấm và bàn phím thay thế. Trên điện thoại, xoay ngang để chiến trường lớn hơn.

## 9. Xử lý lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Màn hình trắng, “Chưa mở được pháo đài” | Giải nén **toàn bộ** ZIP, không mở `index.html` từ bên trong tệp nén. |
| Không có âm thanh | Bấm vào màn hình một lần; kiểm tra nút loa, *Chế độ lớp học* và âm lượng trong Cài đặt. |
| Mất tiến trình | Tiến trình gắn với **cùng trình duyệt và cùng thư mục**. Chế độ ẩn danh sẽ xóa dữ liệu khi đóng. |
| Chiến trường nhỏ trên điện thoại | Xoay ngang thiết bị. |
| Máy yếu, hình giật | Bật *Giảm chuyển động* trong Cài đặt. |

## 10. Cấu trúc thư mục

| Tệp/thư mục | Nội dung |
|---|---|
| `index.html`, `CHAY_GAME.bat` | Mở game |
| `css/theme.css` | **Design System v4** (token màu, chữ, khoảng cách, nút, panel, animation, responsive) và mọi màn hình mới |
| `css/main.css`, `game.css`, `responsive.css`, `fortress.css`, `route.css` | Kiểu gốc (giữ để các tương tác toán hoạt động như cũ) |
| `js/sprites.js` | Robot, Boss, tháp (3 cấp × 2 nhánh) và robot gác vẽ thủ tục có animation |
| `js/battle-renderer.js` | Chiến trường động: băng chuyền, đạn có vệt, tia Tesla, va chạm, Boss xuất hiện, thanh máu Boss, rung màn hình |
| `js/learning.js` | Hồ sơ học tập, migration, xuất/nhập, thống kê, thành tích học tập |
| `js/hints.js` | Gợi ý 4 mức và chẩn đoán lỗi theo quy tắc |
| `js/blueprint.js` | Cửa sổ “Bản vẽ kỹ thuật” dùng chung |
| `js/practice.js`, `js/tutorial.js` | Ba chế độ luyện tập; hướng dẫn tương tác |
| `js/game.js`, `js/app.js`, `js/teacher.js` | Điều khiển trận, màn hình, Trung tâm giáo viên |
| `js/math-engine.js`, `triangle.js`, `question-engine.js`, `validator.js`, `data/questions.json` | **Lõi toán học gốc — không thay đổi** (khớp SHA-256 baseline) |
| `js/route-data.js`, `defense-engine.js` | Dữ liệu và cơ chế chiến đấu gốc (chỉ thêm các hook hiệu ứng tùy chọn) |
| `tests/` | `npm test` (697 kiểm tra) và `npm run test:browser` (kiểm thử trình duyệt) |
| `screenshots/` | Ảnh chụp giao diện thật của bản 4.0 |

Kiểm thử: `npm test` không cần cài thư viện. Kiểm thử trình duyệt `npm run test:browser` cần Playwright và Chrome; nếu thiếu, script sẽ tự bỏ qua.

**Phạm vi kiến thức:** ngân hàng câu hỏi bám các trang 66–70. Phần *sử dụng máy tính cầm tay* và các bài tập cuối Bài 11 **chưa có** trong ngân hàng (xem đề xuất mở rộng trong `QA_REPORT.md`).
