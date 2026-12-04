# Hướng dẫn dành cho giáo viên — Pháo Đài Cơ Khí Online v5.0

## A. Tài khoản giáo viên (mới ở v5)
1. Mở game → thẻ **Giáo viên** → *Đăng ký giáo viên*: họ tên, trường, email công việc, mật khẩu (≥ 8 ký tự, có chữ và số).
2. Mở email để **xác nhận địa chỉ** (kiểm tra cả Spam). Sau đó đăng nhập: tài khoản ở trạng thái **CHỜ DUYỆT** cho đến khi quản trị viên duyệt. Khi chờ duyệt, bạn không thấy dữ liệu học sinh và không tạo được lớp.
3. Được duyệt → nút **mũ tốt nghiệp** (hoặc *Chế độ giáo viên*) mở hai lựa chọn: **Trung tâm quản lý lớp** (online) và **Công cụ dạy học trên máy này** (ngân hàng câu, trình chiếu, chơi thử — không ghi kết quả).
4. Quên mật khẩu: *Quên mật khẩu?* ở thẻ Giáo viên → liên kết đặt lại gửi qua email.

> **Đã bỏ mật khẩu `05067379`** của bản cũ. Mật khẩu viết trong JavaScript ai cũng đọc được, nên quyền giáo viên nay do máy chủ quyết định theo tài khoản đã được duyệt.

## B. Trung tâm quản lý lớp (`dashboard.html`)
- **Lớp học:** tạo nhiều lớp (tên, năm học, mô tả). Mỗi lớp có **mã 8 ký tự** (không có 0/O/1/I để khỏi nhầm). *Cài đặt & mã lớp*: tạo mã mới (mã cũ ngừng ngay), tắt/bật mã, đặt hạn dùng, lưu trữ lớp, bật/tắt bảng xếp hạng.
- **Mời học sinh:** nhập **chính xác** tên đăng nhập học sinh đưa cho bạn. Hệ thống không cho tìm kiếm danh sách học sinh để bảo vệ quyền riêng tư. Học sinh chấp nhận lời mời trong *Trung tâm học sinh*.
- **Học sinh:** số câu, tỉ lệ đúng ngay, sửa lỗi, gợi ý, 5 nhóm kỹ năng, lần hoạt động gần nhất; *Xóa khỏi lớp* (giữ tài khoản và kết quả); *Yêu cầu cấp lại MK* (sau khi bạn đã gặp và xác minh học sinh) — quản trị viên sẽ cấp mật khẩu tạm.
- **Nhiệm vụ:** tiêu đề, số câu (1–30), nhóm kỹ năng, thời điểm bắt đầu, hạn nộp, mục tiêu đúng ngay (%), mục tiêu học tập, hướng dẫn. Máy chủ chọn câu và **chốt danh sách câu**. Xem *Kết quả* từng học sinh (hoàn thành, đúng hạn, đạt mục tiêu); *Sửa* hạn/mục tiêu/trạng thái (mở, đóng, lưu trữ).
- **Thống kê:** lọc theo khoảng ngày, nhóm kỹ năng, nhiệm vụ; tỉ lệ đúng ngay, sửa lỗi, độ chính xác theo lượt, câu dùng gợi ý, theo tuần, câu nhiều lỗi nhất.
- **Xuất dữ liệu:** Excel (.xlsx) hoặc CSV (UTF-8, mở đúng tiếng Việt), lọc theo ngày, tùy chọn **ẩn danh**. Chỉ câu được máy chủ xác minh mới tính là đúng. Hãy bảo quản tệp như hồ sơ học sinh.

Các mục dưới đây mô tả **Công cụ dạy học trên máy** (giữ từ v4).

## 1. Mở công cụ dạy học trên máy

Bấm biểu tượng **mũ tốt nghiệp** ở thanh trên (cần đăng nhập tài khoản giáo viên đã duyệt) → *Công cụ dạy học trên máy này*. Khi đóng công cụ, hoặc khi giao *Phiên cho học sinh*, game tự thoát khỏi quyền giáo viên.

## 2. Năm thẻ chức năng

| Thẻ | Dùng để |
|---|---|
| **Tổng quan** | Xem số câu đạt kiểm định, 6 khu, 5 nhóm kiến thức, trạng thái kiểm định, thống kê nhanh trên thiết bị, phiên bản |
| **Ngân hàng câu hỏi** | Tìm kiếm; lọc theo khu, dạng, mức độ, nhóm kiến thức. Xem đề, hình vẽ, đáp án, lời giải, cờ kiểm định, thông tin hình học, thang gợi ý 4 mức. Nút **Trình chiếu câu này** |
| **Điều khiển luyện tập** | Chơi thử từng khu/Boss; mở khóa tất cả khu phục vụ dạy học; tạo luyện tập nhanh để trình chiếu hoặc giao cho học sinh; xóa tiến trình (có xác nhận) |
| **Thống kê học tập** | Số phiên, số lượt câu, tỷ lệ đúng, tỷ lệ đúng ngay lần đầu, tần suất dùng gợi ý, tiến độ 5 nhóm, nhóm cần củng cố, 10 câu thường trả lời sai |
| **Xuất / nhập dữ liệu** | Xuất CSV/JSON của thiết bị; nhập nhiều tệp từ các máy học sinh |

Giáo viên **không thể chỉnh sửa câu hỏi gốc** trong game. Đây là chủ đích, nhằm bảo toàn ngân hàng đã kiểm định.

## 3. Gợi ý sử dụng trong tiết học

| Thời điểm | Cách dùng | Thời lượng gợi ý |
|---|---|---|
| Khởi động | *Luyện tập nhanh* 3 câu, **Trình chiếu**, cả lớp trả lời miệng hoặc giơ bảng | 3–5 phút |
| Sau phần định nghĩa (tr. 66–67) | Học sinh chơi **Khu 1–2** hoặc *Luyện tập hỗ trợ* nhóm 1–2 | 10–15 phút |
| Sau ví dụ tính tỉ số | *Luyện tập hỗ trợ* nhóm 3, có thể làm **theo cặp**: một em thao tác, một em giải thích | 10 phút |
| Góc đặc biệt, góc phụ nhau | Khu 4–5 hoặc *Luyện tập nhanh* nhóm 4–5 | 10 phút |
| Củng cố cuối giờ | *Luyện tập nhanh* 5 câu trộn nhiều nhóm | 5 phút |
| Ở nhà, tự học | Hành trình đầy đủ và *Ôn tập lỗi sai* | Tùy học sinh |

Không cần hoàn thành cả 67 bản vẽ và wave trong một tiết. Tiến trình luôn được lưu.

**Với học sinh ở mức Chưa đạt và Đạt:** nên bắt đầu bằng *Luyện tập hỗ trợ*. Chế độ này không cần kỹ năng chiến thuật, không giới hạn thời gian, gợi ý không trừ điểm. Hãy khuyến khích các em dùng gợi ý **theo thứ tự mức 1 → 3** trước khi xem lời giải.

## 4. Chọn nhóm kiến thức

1. Nhận diện cạnh (cạnh huyền, cạnh đối, cạnh kề).
2. Nhận biết và xây dựng công thức sin, cos, tan, cot (gồm giới hạn giá trị và quan hệ nghịch đảo).
3. Tính giá trị tỉ số lượng giác (có câu phải dùng định lí Pythagore).
4. Giá trị lượng giác của góc 30°, 45°, 60°.
5. Tỉ số lượng giác của hai góc phụ nhau.

Thành Trì Titan trộn đủ năm nhóm, mỗi nhóm 3 câu.

## 5. Tổ chức luyện tập nhanh

1. Mở thẻ **Điều khiển luyện tập**.
2. Tích chọn một hay nhiều nhóm, chọn **3, 5 hoặc 10 câu**.
3. Bấm một trong hai nút:
   - **Trình chiếu (không ghi kết quả):** chữ lớn, tương phản cao, dành cho máy chiếu. Kết quả **không** vào hồ sơ học sinh.
   - **Phiên cho học sinh trên máy này:** dành cho khi học sinh tự làm trên máy. Kết quả **được ghi** vào hồ sơ của máy, và game thoát quyền giáo viên.
4. Trong phiên, nút **Phóng to** hoặc biểu tượng máy chiếu bật/tắt chế độ trình chiếu bất cứ lúc nào.

## 6. Xem và xuất kết quả

- Trên mỗi máy, học sinh xem **Hồ sơ học tập** từ menu chính. Từ đó các em cũng có thể bấm **Xuất CSV/JSON** để nộp cho giáo viên.
- Màn **Kết quả khu vực** có nút **Xuất kết quả** cho riêng lượt vừa chơi.
- Ở máy giáo viên: thẻ **Xuất / nhập dữ liệu** → **Chọn tệp…**, có thể chọn nhiều tệp cùng lúc. Game sẽ:
  - kiểm tra cấu trúc tệp, báo lỗi nếu không phải tệp của game;
  - loại dòng không hợp lệ (mã câu không có trong ngân hàng, số liệu âm…);
  - bỏ qua dòng trùng (cùng học sinh + mã phiên + câu), nên nhập lại một tệp không làm sai số liệu.
- Thẻ **Thống kê học tập** cho phép chọn nguồn: *Thiết bị này*, *Dữ liệu đã nhập* hoặc *Gộp cả hai*.

**Các cột CSV:** Mã học sinh ẩn danh · Mã phiên · Ngày · Chế độ · Khu vực · Nhóm kỹ năng · ID câu hỏi · Số lần thử · Số lần sai · Đúng ngay lần đầu · Đúng sau sửa lỗi · Đã giải · Số lần dùng gợi ý · Mức gợi ý cao nhất · Đã xem lời giải · Thời gian (giây) · Hoàn thành phiên · Nguồn. Tệp có BOM UTF-8 nên Excel hiển thị đúng tiếng Việt.

## 7. Phạm vi và giới hạn của dữ liệu

- **Mã học sinh là mã ẩn danh** do máy tự sinh (dạng `HS-…`). Game không hỏi họ tên, số điện thoại hay thông tin cá nhân. Nếu cần đối chiếu với danh sách lớp, giáo viên tự ghi mã tương ứng **ngoài** game.
- Mỗi **trình duyệt trên mỗi máy** là một hồ sơ. Nhiều học sinh dùng chung một máy sẽ chung một hồ sơ. Dữ liệu **không tự đồng bộ** giữa các máy. Muốn thống kê toàn lớp, phải nhập tệp từ từng máy.
- Thống kê chỉ phản ánh những gì học sinh **đã thực sự làm trong game**. *Tỷ lệ đúng* là tỷ lệ thực hiện, **không phải** mức độ thành thạo đã được kiểm định bằng công cụ đánh giá chuẩn hóa.
- *Thời gian luyện tập tích cực* chỉ tính khi cửa sổ câu hỏi đang mở và tab đang hiển thị.
- Dữ liệu từ bản 3.1.0 chỉ có số tổng (không có chi tiết từng câu), được ghi rõ là dữ liệu cũ.
- Xóa dữ liệu trình duyệt hoặc dùng chế độ ẩn danh sẽ làm mất hồ sơ. Hãy xuất tệp định kỳ.
- Game là **công cụ hỗ trợ luyện tập**. Mọi nhận định về việc game nâng cao hứng thú hay năng lực tự học cần dựa trên dữ liệu nghiên cứu thực tế (khảo sát, so sánh trước–sau) do giáo viên tự thu thập.

## 8. Chơi thử

*Chơi thử* mở đủ năm tháp và không ghi điểm, sao, thành tích, hồ sơ học tập; cũng không ghi đè trận đang dở của học sinh trên máy. Màn kết quả ghi rõ “KẾT QUẢ CHƠI THỬ (KHÔNG GHI VÀO HỒ SƠ)”.
