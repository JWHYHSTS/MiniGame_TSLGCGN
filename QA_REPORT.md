# QA REPORT — Pháo Đài Cơ Khí Online v5.0.0

Ngày kiểm thử: 04/12/2026. Mọi dữ liệu thử nghiệm đều mang nhãn **TEST** và đã được xóa sau khi kiểm thử (database sau dọn dẹp: 0 tài khoản, 0 lớp, 228 câu hỏi).

## V5-1. Kiểm thử tự động (`npm test`)
| Bộ | Kết quả |
|---|---|
| `run-tests.cjs` (toán học, ngân hàng 228 câu, SHA-256 baseline) | **613/613** |
| `defense-tests.cjs` (gameplay) | **52/52** |
| `v4-tests.cjs` | **32/32** |
| `v5-tests.cjs` (lưu trữ theo tài khoản, hàng đợi đồng bộ, gộp tiến trình, xuất CSV/XLSX, không lộ khóa bí mật, search_path, CSP, thứ tự script) | **24/24** |
| **Tổng** | **721/721** |

Hai bài kiểm thử cũ được đổi **có giải thích trong mã**: "PIN retained" → "no client-side teacher PIN" (đã bỏ PIN có chủ đích); "no network" → danh sách cho phép (lõi game vẫn không gọi mạng).

## V5-2. Phân quyền trên database thật (`supabase/tests/rls_test.sql`)
**52/52 đạt**, chạy dưới vai trò `authenticated`/`anon` với JWT giả lập, toàn bộ rollback. Bao gồm: chặn tự nâng quyền, chặn dùng `user_metadata`, đăng ký hai pha, giáo viên chờ duyệt không thấy học sinh, không tự duyệt, nhật ký không xóa được, mã lớp, nhiệm vụ chỉ hoàn thành khi đáp án được xác minh, cô lập giữa học sinh / giữa giáo viên, tài khoản bị khóa mất quyền kể cả với token cũ, giới hạn của khách.

Supabase Advisors: **Security** chỉ còn cảnh báo "SECURITY DEFINER executable" cho các RPC có chủ đích (mỗi hàm tự kiểm tra người gọi); **Performance**: đã thêm index cho 8 khóa ngoại và khóa chính cho `rate_events`.

## V5-3. Kiểm thử giao diện (Chrome headless, backend giả lập `tests/qa/mock-supabase.js`)
2 kích thước (1366×768, 390×844) × {bản offline, cổng đăng nhập, học sinh + 5 thẻ Trung tâm học sinh + chơi nhiệm vụ, giáo viên chờ duyệt, trang giáo viên 6 thẻ, nút giáo viên trong game, trang quản trị 7 thẻ}: **0 lỗi JavaScript, 0 tràn ngang** (đã sửa lỗi tràn ở trang quản lý trên điện thoại). Bản offline: vào thẳng menu, không có ô mật khẩu giáo viên.

## V5-4. Kiểm thử thật trên Vercel Preview + Supabase thật
| Luồng | Kết quả |
|---|---|
| Đăng ký học sinh qua Edge Function | Lần đầu **lỗi 500** → tìm nguyên nhân (GoTrue ghi app_metadata sau INSERT) → sửa luồng hai pha → **đạt** |
| Đăng xuất xóa dữ liệu riêng | Phát hiện 2 khóa bị ghi lại do lần tự lưu cuối → sửa → có kiểm thử |
| Giáo viên đăng nhập, tạo lớp, mã lớp, giao nhiệm vụ, mời theo tên đăng nhập (có/không tồn tại) | Đạt |
| Học sinh nhận lời mời, nhập mã sai / mã trùng | Đạt |
| Học sinh làm nhiệm vụ 3 câu trong game → đồng bộ | Máy chủ: 3/3 câu **verified**, hoàn thành đúng hạn, đạt mục tiêu, 1 thông báo, tiến trình version 1 |
| Học sinh gửi yêu cầu quên mật khẩu (chưa đăng nhập) → admin cấp mật khẩu tạm qua Edge Function `admin-users` | Đạt; đăng nhập được bằng mật khẩu tạm |
| Admin khóa học sinh; nhật ký ghi lại | Đạt; học sinh bị khóa thấy trang "đang bị khóa", RPC đồng bộ trả 42501, không đọc được dữ liệu |
| Thống kê lớp, xuất dữ liệu có tên / ẩn danh (mã `HS-…`, không có tên) | Đạt |

## V5-5. Chưa kiểm thử được / cần người vận hành
- Thư xác nhận email và đặt lại mật khẩu giáo viên: cần **SMTP riêng** và cấu hình *Site URL / Redirect URLs* (xem DEPLOYMENT.md §5). Tài khoản giáo viên/admin thử nghiệm được tạo bằng SQL nên luồng email chưa được kiểm thử đầu-cuối.
- MFA: giao diện bật/xác minh TOTP đã kiểm thử giao diện; chưa quét mã bằng điện thoại thật.
- Chưa thử trên Safari iOS và máy tính bảng thật; chưa kiểm thử tải lớn (nhiều lớp đồng thời).
- Chưa có kiểm thử xâm nhập độc lập.

---

# (Lưu trữ) QA REPORT — Pháo Đài Cơ Khí v4.0.0

Ngày kiểm tra: 04/12/2026. Mục này chỉ ghi những kiểm tra **đã thực sự chạy**.

## 1. Kiểm thử baseline (trước nâng cấp)

Chạy `npm test` trên mã nguồn gốc `MiniGame_TSLGCGN.zip` (v3.1.0), không dựa vào tệp JSON cũ:

| Bộ | Kết quả |
|---|---|
| `tests/run-tests.cjs` (toán học, hình học, kiểm định, điểm, lưu) | **613/613 PASS**, 228 câu đạt kiểm định |
| `tests/defense-tests.cjs` (chiến đấu, controller) | **52/52 PASS** |
| **Tổng** | **665/665** (khớp số liệu README cũ) |

SHA-256 của `data/questions.json`, `math-engine.js`, `triangle.js`, `question-engine.js`, `validator.js` khớp `data/question-baseline.json`.

Đã chạy bản gốc trên Chrome và chụp ảnh menu, bản đồ, giới thiệu khu, chiến đấu, câu hỏi (1366×768, 390×844, 844×390). Hạn chế ghi nhận được: 18 tệp robot thực chất là 1 hình vẽ đổi màu; phản hồi sai hiện ngay lời giải; chưa có hồ sơ, thống kê hay xuất dữ liệu; màn chiến đấu dọc trên điện thoại bỏ trống nhiều chỗ; chữ nổi của engine không hiển thị; phím Esc không mở được menu tạm dừng.

## 2. Kiểm thử sau nâng cấp — `npm test`

| Bộ | Kết quả |
|---|---|
| `run-tests.cjs` (giữ nguyên, không sửa) | **613/613 PASS** |
| `defense-tests.cjs` (giữ nguyên, không sửa) | **52/52 PASS** |
| `v4-tests.cjs` (mới) | **32/32 PASS** |
| **Tổng** | **697/697 PASS** |

Không xóa hay vô hiệu hóa kiểm thử cũ nào. SHA-256 của 5 tệp lõi vẫn khớp baseline (được kiểm tra trong cả `defense-tests` và `v4-tests`).

### 2.1 Kết quả toán học
- 228 câu, đáp án, hình vẽ, phân số, căn thức, góc đặc biệt, góc phụ: giữ nguyên, đã kiểm định (bộ gốc 613 kiểm tra).
- Gợi ý mới: cả 228 câu có đủ 4 mức, không chứa `undefined/NaN`; mức 4 trùng lời giải gốc.
- Gợi ý mức 3 về cạnh được đối chiếu tự động với vai trò cạnh thật của từng tam giác (42 câu nhận diện cạnh). Gợi ý tỉ số nêu đúng hai cạnh của tỉ số (44 câu lắp tỉ số + 42 câu tính tỉ số).
- Chẩn đoán lỗi: kiểm tra với mọi cạnh sai, mọi hoán vị tử/mẫu, mọi hàm khác, giá trị nghịch đảo, toàn bộ bảng giá trị đặc biệt và các phương án góc phụ. Mọi câu chẩn đoán được đối chiếu với giá trị toán học thật.
- `Hints.check` cho kết quả giống hệt bộ chấm của bản gốc.

### 2.2 Kết quả gameplay
- Xây/bán/nâng cấp/nhánh, robot gác, Boss, wave, năng lượng, HP, phần thưởng, tạm dừng, chặn wave khi chưa giải, hoàn thành 6 khu với tiền kiếm được: 52 kiểm thử gốc PASS.
- Thang gợi ý giữ đúng quy tắc trừ 10 điểm một lần (đã kiểm thử).
- Trên trình duyệt: hoàn thành trọn 10 wave Khu 1 bằng controller thật → màn kết quả → Khu 2 mở khóa.

### 2.3 Kết quả chức năng mới (`v4-tests.cjs`)
Hồ sơ trống không tạo tỉ lệ giả · phân biệt đúng ngay/đúng sau sửa · gợi ý, xem lời giải, danh sách ôn · không cộng trùng khi giải lại · gỡ câu ôn đúng quy tắc · đánh dấu thủ công · lưu/đọc lại, dữ liệu hỏng · migration từ 3.1 (chỉ số tổng, không tạo dòng giả, không sửa save cũ) · save 3.1 tải với mặc định mới · CSV có BOM, tiêu đề tiếng Việt, thoát dấu phẩy/ngoặc · không có trường thông tin cá nhân · nhập: kiểm tra cấu trúc, loại dòng lỗi, bỏ trùng · thống kê rỗng không bịa số · thành tích học tập theo ngưỡng thật · 6 thành tích gốc giữ nguyên · hành trình ghi hồ sơ · **chơi thử giáo viên không ghi gì** · kết thúc khu gắn tóm tắt học tập · tải lại trận không nhân đôi dòng · chọn câu luyện tập đúng nhóm, đủ số, không trùng, dễ trước · phiên trình chiếu không ghi · tài nguyên cục bộ, không gọi mạng.

## 3. Kiểm thử giao diện trên trình duyệt thật

Công cụ: **Playwright 1.63 + Google Chrome 158** (headless) trên Linux. Script đi kèm: `npm run test:browser`, kết quả trong `tests/browser-results.json`.

### 3.1 Tám kích thước (mỗi kích thước kiểm tra menu, bản đồ, chiến đấu, bản vẽ, hồ sơ, luyện tập, giáo viên)

| Kích thước | Canvas (px) | Tỉ lệ | Lệch ô xây tối đa | Tràn ngang | Lỗi console |
|---|---:|---:|---:|---|---|
| 1920×1080 | 1366 | 1.7778 | 0.02 px | Không | 0 |
| 1366×768 | 814 | 1.7778 | 0.03 px | Không | 0 |
| 1280×720 | 729 | 1.7778 | 0.03 px | Không | 0 |
| 1024×768 | 814 | 1.7778 | 0.03 px | Không | 0 |
| 768×1024 | 764 | 1.7778 | 0.03 px | Không | 0 |
| 844×390 | 405 | 1.7779 | 0.10 px | Không | 0 |
| 390×844 | 388 | 1.7779 | 0.07 px | Không | 0 |
| 360×800 | 358 | 1.7777 | 0.07 px | Không | 0 |

Tại mọi kích thước: Canvas nằm trọn trong vùng chiến trường; 12 ô xây, đường đi và căn cứ không bị cắt; HUD và thanh vũ khí không chồng lên chiến trường; chạm/bấm xây tháp hoạt động; cửa sổ bản vẽ nằm trong màn hình; sau khi **đổi kích thước giữa trận** rồi khôi phục, canvas và ô xây vẫn khớp.

### 3.2 Tương tác (1366×768): 16/16 đạt
Kéo thả tháp bằng chuột · phím 2 + Enter trên ô để xây · Q mở bản vẽ · chạm trực tiếp cạnh để trả lời · chiến đấu đứng yên khi bản vẽ mở · W bắt đầu wave · Esc mở menu tạm dừng · tạm dừng đóng băng chiến đấu · tải lại trang giữa wave có nút Tiếp tục · tiếp tục khôi phục tháp/điểm, không cộng lặp · hồ sơ không nhân đôi · hoàn thành 10 wave → màn kết quả · Khu 2 mở khóa · localStorage bị chặn: vẫn mở và chơi được · giảm chuyển động + trình chiếu áp dụng.

Ở các kích thước ≤ 900 px, trang được mở với `hasTouch` (chạm mô phỏng). Xuất CSV (tải tệp thật, có BOM) và nhập nhiều tệp (1 hợp lệ, 1 sai định dạng) cũng đã chạy trên trình duyệt.

### 3.3 Hiệu năng
Khu 6, 12 tháp nâng cấp, 34 robot: cập nhật + vẽ một khung hình mất **trung vị 1,2 ms, p95 5,4 ms**; khoảng **57 fps** trên Chrome headless dùng kết xuất phần mềm. Lớp nền tĩnh được cache; số hạt giới hạn 420; khi giảm chuyển động giới hạn còn 60 hạt.

### 3.4 Rò rỉ bộ nhớ / listener
`Game.dispose()` hủy `requestAnimationFrame`, `setInterval`, `ResizeObserver`, listener resize, keydown, pointer và hướng dẫn. Luyện tập hủy bộ đếm khi thoát. Đây là kiểm tra bằng đọc mã và chạy nhiều lần chuyển màn hình liên tiếp không lỗi; **chưa đo heap** bằng công cụ profiler.

## 4. Những nội dung chưa kiểm tra được
- **Thiết bị vật lý** (điện thoại, máy tính bảng, máy chiếu thật): chưa kiểm tra. Kết quả mục 3 là trình duyệt mô phỏng kích thước và chạm.
- Safari, Firefox, Edge: chưa chạy. Mã dùng API chuẩn, có dự phòng `roundRect`.
- **Chất lượng âm thanh thực tế**: Web Audio chạy không lỗi nhưng không nghe thử được trong môi trường headless.
- Phông chữ: môi trường kiểm tra không có Bahnschrift/Segoe UI nên ảnh chụp dùng phông dự phòng (Roboto/DejaVu). Trên Windows, hiển thị sẽ dùng Bahnschrift/Segoe UI.
- Chế độ toàn màn hình thật (headless không hỗ trợ cấp quyền fullscreen).
- Hiệu quả giáo dục (hứng thú, năng lực tự học): **chưa có dữ liệu nghiên cứu**, không đưa ra khẳng định.

## 5. Hạn chế còn lại
- Mật khẩu giáo viên chỉ giới hạn giao diện, không phải bảo mật (ghi rõ trong game và tài liệu).
- Dữ liệu chỉ lưu trên một trình duyệt; tổng hợp lớp phải qua xuất/nhập tệp.
- Một số đề trong ngân hàng gốc vẫn nhắc “cổng”, “cầu”, “tinh thể” (giữ nguyên để không đổi dữ liệu); trong chủ đề cơ khí được hiểu là bản vẽ kỹ thuật.
- Bản đồ chiến dịch trên điện thoại hiển thị dạng lưới 2 cột (không vẽ đường nối) để dễ chạm.

## 6. Phạm vi kiến thức và đề xuất mở rộng (chưa tích hợp)
Ngân hàng 228 câu bám SGK trang 66–70: định nghĩa, góc đặc biệt, góc phụ nhau. **Chưa có** phần *sử dụng máy tính cầm tay để tính tỉ số lượng giác / tìm góc* và các bài tập cuối Bài 11. Game **không** tuyên bố bao phủ toàn bộ Bài 11. Đề xuất (cần giáo viên xác nhận trước khi làm):
- Thêm một mô-đun câu hỏi **riêng** (ví dụ `data/questions-ext.json`, ID tiền tố `X…`) cho máy tính cầm tay và bài tập vận dụng, có baseline riêng, không chạm vào 228 câu gốc và `question-baseline.json` hiện có.
- Không phát hiện lỗi kiến thức trong ngân hàng gốc, nên **không** đề xuất sửa câu nào.

## 7. Tự đánh giá theo tiêu chí nội bộ (có căn cứ)

| Tiêu chí | Tối đa | Tự đánh giá | Căn cứ / trừ điểm |
|---|---:|---:|---|
| Đồ họa và nhận diện | 15 | 13 | Hệ thống thống nhất, robot/Boss/tháp riêng, nhiều hoạt cảnh. Trừ vì nền bản đồ vẫn dùng SVG gốc phủ lớp động, chưa vẽ mới hoàn toàn |
| UI/UX | 15 | 13 | Màn hình mới đầy đủ, 8 kích thước đạt. Trừ vì chưa thử trên thiết bị thật và chưa có người dùng thật góp ý |
| Gameplay | 10 | 9 | Giữ nguyên cơ chế; thêm phím tắt, so sánh nhánh, cảnh báo Boss |
| Giá trị giáo dục | 20 | 17 | Gợi ý 4 mức, sửa sai có căn cứ, 3 chế độ luyện tập, tách điểm Toán. Trừ vì chưa có phần máy tính cầm tay và chưa có dữ liệu thực nghiệm |
| Luyện tập và sửa sai | 10 | 9 | Đủ 4 yêu cầu, có kiểm thử |
| Giáo viên và thống kê | 10 | 9 | 5 thẻ, xuất/nhập có kiểm tra. Trừ vì thống kê chỉ cục bộ và không có biểu đồ theo thời gian |
| Responsive và accessibility | 5 | 4 | Bàn phím, chạm, aria, giảm chuyển động, trình chiếu. Chưa kiểm tra trình đọc màn hình |
| Hiệu năng | 5 | 5 | Đo được ở mục 3.3 |
| Kiểm thử và ổn định | 10 | 9 | 697/697 + 16/16 tương tác + 8 kích thước. Thiếu thiết bị vật lý và trình duyệt khác |
| **Tổng** | **100** | **88** | Dưới mục tiêu 90 vì các phần *chưa kiểm tra được* ở mục 4 |
