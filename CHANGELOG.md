# CHANGELOG — Pháo Đài Cơ Khí

## 5.0.0 — Pháo Đài Cơ Khí Online (Supabase full-stack)

### Thêm mới
- **Tài khoản & vai trò** ADMIN / TEACHER / STUDENT / GUEST trên Supabase Auth. Học sinh đăng ký bằng tên đăng nhập (không email, không chờ duyệt) qua Edge Function `student-signup`; giáo viên đăng ký bằng email và chờ quản trị viên duyệt; quyền admin chỉ cấp bằng SQL.
- **Cổng tài khoản steampunk**: đăng nhập học sinh/giáo viên, hiện/ẩn mật khẩu, cảnh báo Caps Lock, quên mật khẩu, đăng ký, chế độ khách, trang chờ duyệt / bị khóa / đặt mật khẩu mới.
- **Trung tâm học sinh**: nhiệm vụ, lớp học (mã lớp, lời mời, rời lớp), thông báo, bảng xếp hạng lớp, hồ sơ (biệt danh, ẩn khỏi bảng xếp hạng, đổi mật khẩu, 5 nhóm kỹ năng).
- **Trung tâm quản lý** (`dashboard.html`): giáo viên (lớp, mã lớp, mời, học sinh, nhiệm vụ, thống kê, xuất XLSX/CSV, ẩn danh) và quản trị (tổng quan, duyệt giáo viên, tài khoản, lớp, khôi phục mật khẩu, nhật ký, MFA).
- **Đồng bộ đám mây**: hàng đợi offline-first, gửi idempotent, máy chủ chấm lại đáp án, lưu tiến trình có kiểm tra phiên bản và gộp khi xung đột, chỉ báo trạng thái, tự thử lại.
- **Nhiệm vụ** chốt danh sách câu hỏi (`question_ids` + `bank_version`), hạn nộp, mục tiêu đúng ngay, kết quả đúng hạn/đạt mục tiêu.
- Thông báo trong ứng dụng; bảng xếp hạng trong lớp (tắt mặc định).
- 9 migration, 2 Edge Function, bộ kiểm thử RLS 52 ca, 24 kiểm thử v5, CSP + security headers, build tự host supabase-js.

### Thay đổi
- **Bỏ mật khẩu giáo viên viết trong JavaScript** (`TEACHER_PASSWORD`). Chế độ giáo viên trong game chỉ mở với tài khoản giáo viên/quản trị đã được máy chủ xác nhận. Bài kiểm thử "PIN retained" được đổi có giải thích (giờ kiểm tra PIN đã bị bỏ).
- Lưu trữ cục bộ tách theo tài khoản; khách giữ khóa cũ (tiến trình offline trước đây không mất). Đăng xuất xóa dữ liệu riêng của tài khoản trên trình duyệt.
- `learning.solve()` lưu đáp án đã nộp để máy chủ xác minh; thêm chế độ phiên `assignment`.
- Giao diện: bỏ chữ "Bài 11" trong game và dòng "6 khu vực · 67 bản vẽ · 6 robot chỉ huy" dưới nút bắt đầu.
- Kiểm thử "không dùng mạng" (v4) đổi thành danh sách cho phép: lõi game vẫn không gọi mạng; chỉ tầng online được gọi đúng project Supabase.

### Sửa lỗi phát hiện khi kiểm thử
- `refresh_assignment_result`: trùng tên biến PL/pgSQL với tên cột (bộ test RLS phát hiện).
- Đăng ký học sinh lỗi 500 trên preview thật: GoTrue ghi `app_metadata` sau INSERT → chuyển sang luồng hai pha an toàn.
- Lần tự lưu cuối khi rời trang ghi lại khóa đã xóa lúc đăng xuất → chặn ghi khi đang đăng xuất.
- Trang quản lý tràn ngang trên điện thoại (grid `min-width`).

## 4.0.0 — Premium Steampunk Educational Tower Defense

### Chức năng được bảo toàn
- Tên game, chủ đề cơ khí, cơ chế Tower Defense và vòng lặp *giải bản vẽ → mở wave*.
- **Ngân hàng 228 câu**: ID, dữ kiện, góc xét, tọa độ hình, đáp án, lời giải và gợi ý gốc không thay đổi. `data/questions.json`, `math-engine.js`, `triangle.js`, `question-engine.js`, `validator.js` **trùng từng byte** với baseline (đối chiếu SHA-256 trong `npm test`). Baseline **không bị ghi đè**.
- 6 khu, 67 bản vẽ/wave, 72 vị trí xây, 5 loại tháp, 3 cấp và 10 nhánh nâng cấp, 6 Boss với kỹ năng gốc, robot gác, cách sinh wave, giáp, khiên.
- Cách tính điểm Toán, chuỗi, độ chính xác, sao, 6 thành tích gốc, cách mở khóa, lưu/tiếp tục trận (khóa `mechanical-fortress-v3`, định dạng 3.1), chế độ giáo viên, mật khẩu, chơi thử không ghi kết quả, chạy offline.
- Cơ chế Canvas/ô xây đồng bộ theo tỉ lệ 1280:720 của v3.1 (`fitBoard`) được giữ và kiểm tra lại trên trình duyệt ở 8 kích thước.

### Giao diện đã nâng cấp
- **Design System** mới (`css/theme.css`): token màu Deep Navy / Steel / Copper / Amber / Cyan / Green / Orange / Red / Soft White; typography (tiêu đề kiểu DIN cơ khí, chữ thân, chữ toán); khoảng cách, bo góc, bóng; nút, panel, thẻ, chip, công tắc, modal, toast, thanh tiến độ, animation; breakpoint responsive.
- **Menu chính**: biểu tượng riêng (bánh răng + tam giác vuông + α), cảnh thành phố nhiều lớp có parallax theo chuột, bánh răng quay, pháo đài lơ lửng với lõi năng lượng và tia sáng, hơi nước, tàn lửa, cửa sổ nhấp nháy, dải bài học “Bài 11 – Tỉ số lượng giác của góc nhọn | Toán 9 | Kết nối tri thức với cuộc sống”. Điều hướng gọn: Bắt đầu/Tiếp tục, Luyện tập, Hồ sơ, Thành tích, Hướng dẫn, Giáo viên, Cài đặt.
- **Bản đồ chiến dịch**: 6 khu có tranh động riêng (lò đúc, tháp đồng hồ, đường ống, đường ray, phi thuyền, thành trì), đường nối phát sáng chạy theo tiến độ, trạng thái khóa / đang thực hiện / đã hoàn thành / sao, panel chi tiết từng khu (kỹ năng Toán, điểm tốt nhất, chính xác, đúng ngay lần đầu từ hồ sơ, Boss và kỹ năng, robot thường, gợi ý tháp, tháp được mở khóa, nút luyện riêng kỹ năng).
- **Chiến trường** (`js/battle-renderer.js`): lớp nền tĩnh được cache; băng chuyền đồng có con lăn và mũi tên chạy; bệ tháp lục giác; cổng sinh robot; hoạt cảnh theo từng khu (tàn lửa, kim đồng hồ, hơi nước, vệt tốc độ, mây và phi thuyền, đèn báo động); vẽ theo chiều sâu; căn cứ có lõi năng lượng và thanh độ bền.
- **12 robot thường có hình dáng khác nhau** (thay cho 1 mẫu đổi màu) và **6 Boss riêng theo khu**, tất cả có chuyển động (bước chân, xích, cánh quạt, bánh xe, kim đồng hồ, hơi nước). Boss có hào quang, vương miện, thanh máu riêng với mốc kỹ năng, khiên, trạng thái kích hoạt.
- **Tháp**: 5 loại × 3 cấp × 2 nhánh có hình khác nhau (số nòng, nòng xuyên giáp, quạt bão lạnh, tinh thể băng, nòng nén áp, ống ngắm, số vòng cuộn Tesla, ba quả cầu Tesla Chuỗi, quả cầu Quá Tải); tháp quay nòng theo mục tiêu, giật nòng, chớp nòng, huy hiệu cấp.
- **Hiệu ứng**: đạn có vệt theo loại tháp, tia Tesla nhảy chuỗi, nổ áp suất, bông tuyết, tia lửa va chạm, mảnh bánh răng khi robot bị hạ, robot bị làm chậm phủ băng, khiên lục giác, sóng xây tháp, cột sáng nâng cấp, đồng xu khi bán, rung màn hình khi căn cứ bị đánh và khi Boss xuất hiện/bị hạ, viền đỏ khi căn cứ yếu, banner “WAVE…”, “ĐỢT … ĐÃ BỊ CHẶN”, “CẢNH BÁO · ROBOT CHỈ HUY” sọc đỏ, pháo giấy bánh răng.
- **HUD** tách nhóm *chiến đấu* (căn cứ + thanh HP, năng lượng) với khung **TOÁN** (điểm Toán, bản vẽ đúng, chuỗi đúng). Banner wave chuyển sang sọc cảnh báo trước đợt Boss. Bảng *Sắp tới* hiện hình từng loại robot.
- **Thẻ tháp** hiện giá, công dụng, sát thương, tầm, tốc độ, phím tắt, trạng thái thiếu năng lượng/khóa. **Panel tháp** hiện chỉ số hiện tại → sau nâng cấp, số robot đã hạ. **Chọn nhánh** có hình tháp cấp 3 của từng nhánh và **bảng so sánh chỉ số**.
- **Cửa sổ Bản vẽ kỹ thuật**: khung tên kiểu bản vẽ, con dấu số bản vẽ, chip nhóm kỹ năng/mức độ, thanh tiến độ, nút đánh dấu ôn tập, nút phóng to, phản hồi ngay dưới hình, rung khi sai, dấu “đã duyệt” và pháo hoa khi đúng.
- **Màn kết quả** theo phong cách game chiến thuật: sao bật lần lượt, kỷ lục mới, panel *Kết quả học tập* (điểm Toán, đúng/lượt, chính xác, đúng ngay lần đầu, chuỗi, câu dùng gợi ý, nội dung cần ôn) tách khỏi *Kết quả chiến đấu*; nút Khu tiếp theo, Chơi lại, Ôn tập lỗi sai, Hồ sơ, Xuất kết quả, Về bản đồ.
- **Màn thất bại** (“Phòng tuyến cần sửa chữa”): phân biệt thất bại chiến thuật với kết quả học Toán (vẫn giữ), có mẹo bố trí, không dùng lời lẽ gây mặc cảm.
- Menu tạm dừng có tóm tắt tiến độ, Hướng dẫn, Hướng dẫn tương tác, Cài đặt. Màn tải và chuyển cảnh mượt.

### Chức năng mới
- **Gợi ý 4 mức** (`js/hints.js`): Nhắc kiến thức → Định hướng → Hướng dẫn từng bước → Lời giải; sinh tự động từ dữ liệu từng câu.
- **Phản hồi sửa sai theo quy tắc**, chỉ nêu lỗi cụ thể khi chứng minh được: chọn cạnh huyền, nhầm đối/kề, đổi chỗ tử/mẫu, lắp nhầm hàm, giá trị nghịch đảo, giá trị của góc còn lại, nhầm hàm khác, nhầm góc đặc biệt, quên đổi hàm hoặc tính sai góc phụ.
- **Luyện tập hỗ trợ**, **Luyện tập nhanh trên lớp** (3/5/10 câu, trình chiếu), **Ôn tập lỗi sai** (`js/practice.js`), tóm tắt cuối phiên.
- **Hồ sơ học tập** với 11 chỉ số, biểu đồ thanh 5 nhóm kỹ năng (đúng ngay lần đầu + độ chính xác), tiến độ 6 khu, khuyến nghị dựa trên số câu thực tế, xuất CSV/JSON.
- **10 thành tích học tập mới** ghi nhận tiến bộ: Kỹ sư tập sự, Chuyên gia nhận diện cạnh, Bậc thầy công thức, Kỹ sư tính toán, Chuyên gia góc đặc biệt, Bậc thầy góc phụ, Kỹ sư kiên trì, Chuyên gia sửa lỗi, Nhà luyện tập chủ động, Kỹ sư năm kỹ năng. *Kỹ sư toàn năng* (15 sao) là thành tích gốc được giữ. Không có phần thưởng ngẫu nhiên, ép đăng nhập hay phạt mất chuỗi.
- **Teacher Control Center**: 5 thẻ Tổng quan / Ngân hàng (5 bộ lọc) / Điều khiển luyện tập / Thống kê (chọn nguồn dữ liệu, ghi rõ phạm vi) / Xuất–nhập (CSV BOM UTF-8, JSON, nhập nhiều tệp có kiểm tra cấu trúc, loại dòng lỗi, bỏ trùng).
- **Hướng dẫn tương tác 10 bước** (`js/tutorial.js`): đèn chiếu, mũi tên, thẻ chú thích, Bỏ qua/Trước/Tiếp, phím mũi tên/Esc; tự mở lần đầu ở Xưởng Đúc; xem lại được.
- **Phím tắt**: 1–5 chọn tháp, Q bản vẽ, W bắt đầu wave, F tốc độ, Esc tạm dừng. Chạm thẻ tháp lần nữa để bỏ chọn.
- **Âm thanh**: nhạc Boss riêng, trống nhẹ khi chiến đấu, hòa âm nền, âm xây/bán/sửa/gợi ý/mở bản vẽ/hoàn thành khu; âm sai nhẹ nhàng; **chế độ lớp học**.
- **Chế độ trình chiếu** (chữ, công thức, hình tam giác lớn, tương phản cao) và **giảm chuyển động** mở rộng cho mọi hiệu ứng mới.
- Bố cục riêng cho **điện thoại dọc** (chiến trường 16:9 cố định, thẻ tháp lớn 3 cột) và **điện thoại ngang thấp** (thu gọn thanh điều khiển, chiến trường rộng hơn ~32%).

### Lỗi đã sửa
- Phím **Esc** không mở được menu tạm dừng (lỗi có từ bản 3.1: hành động mặc định của chính phím Esc đóng ngay hộp thoại vừa mở).
- Phản hồi sai trước đây hiện ngay toàn bộ lời giải từ lần sai đầu tiên. Nay lời giải chỉ hiện khi học sinh chủ động chọn (mức 4) hoặc sau khi giải đúng.
- `engine.hooks.onFloatText` trước đây không được nối, nên chữ nổi (năng lượng, nâng cấp, kỹ năng Boss) không hiện. Nay đã hiện.
- Khi tải lại trang lúc căn cứ đang hỏng, game nay mở ngay màn sửa chữa.

### Thay đổi kỹ thuật
- Vẫn là HTML/CSS/JavaScript thuần, không framework, không CDN, không API trả phí.
- Module mới: `sprites.js`, `battle-renderer.js`, `learning.js`, `hints.js`, `blueprint.js`, `practice.js`, `tutorial.js`, `css/theme.css`.
- `defense-engine.js`: chỉ thêm các hook hiệu ứng tùy chọn (`onFx`, `render`); logic chiến đấu không đổi (52/52 kiểm thử chiến đấu gốc vẫn đạt).
- `game.js`, `app.js`, `teacher.js`, `audio.js`, `ui.js`, `storage.js` (thêm cài đặt mặc định mới) được viết lại hoặc mở rộng.
- Tháp, robot và Boss được vẽ thủ tục. Ảnh SVG gốc được giữ để làm dự phòng.
- `tests/v4-tests.cjs` (32 nhóm kiểm thử) và `tests/browser-qa.cjs` (kiểm thử trình duyệt thật, chạy bằng `npm run test:browser`).

### Thay đổi dữ liệu
- **Không thay đổi** ngân hàng câu hỏi hay baseline.
- Thêm khóa lưu mới `mechanical-fortress-learning-v4` (hồ sơ học tập) và `mechanical-fortress-teacher-v4` (dữ liệu giáo viên đã nhập).
- Save hành trình thêm các trường có giá trị mặc định: `tutorialDone`, `settings.classroom`, `settings.presentation`, và trong trận: `run.hintLevel`, `run.qWrong`, `run.learnSid`. Save 3.1 tải được bình thường (có kiểm thử).
- Migration: số tổng của 3.1 được chép vào `legacy` của hồ sơ học tập. Không tạo dữ liệu từng câu giả.
