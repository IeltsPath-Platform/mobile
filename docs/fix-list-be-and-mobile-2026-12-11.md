# Danh sách cần sửa: Backend và Mobile (11/12/2026)

Nguồn: kết quả test trên điện thoại thật (xem `qa-report-2026-12-11.md`) và chi tiết yêu cầu BE (`backend-requests-2026-12-11.md`).
Mức ưu tiên: **P1** = ảnh hưởng người dùng thật / chặn phát hành, **P2** = nên sửa sớm, **P3** = cải thiện.

---

## A. Việc Backend phải sửa

| # | Ưu tiên | Vấn đề | Bằng chứng | Đề xuất |
|---|---|---|---|---|
| A1 | P1 | `study-sessions` trả 500, nên thời gian học luôn bằng 0 | 11/11 lần mobile gọi đều 500; web của `free@` hiện "Tổng thời gian học 0m" | Đưa `timezones.zoneOf(user)` (`StartStudySessionUseCase.java:43`) ra ngoài transaction. `GET /api/learning/me/quests` 500 vì cùng lý do |
| A2 | P1 | Lịch sử không cập nhật sau khi giáo viên chấm | Bài Writing/Speaking đã được giáo viên chấm (xác minh qua API) nhưng lịch sử vẫn `AWAITING_EXAMINER`, band `null` | Cập nhật trạng thái + band của submission khi chấm xong |
| A3 | P1 | API chạy HTTP, không HTTPS | Dev dùng `http://localhost:8080` | Bản phát hành cần HTTPS (Android chặn cleartext) |
| A4 | P1 | Chưa có `/privacy` và URL xóa tài khoản | Store yêu cầu chính sách riêng tư + đường dẫn xóa tài khoản | Cung cấp 2 URL công khai |
| A5 | P2 | Thông báo `result-ready` thiếu `attemptId` | Bấm thông báo không mở thẳng được kết quả | Thêm `attemptId` vào payload |
| A6 | P2 | Thông báo `grading-cancelled` không có tiêu đề/nội dung | Thông báo hiện trống | Trả `title` và `body` |
| A7 | P2 | Tài khoản chưa xác thực email vẫn đăng nhập được | Đăng nhập tài khoản unverified thành công | Chặn hoặc trả mã lỗi rõ ràng |
| A8 | P2 | Phiên đăng nhập: "thiết bị hiện tại" có hoạt động cuối bị cũ | Màn Phiên đăng nhập | Cập nhật `lastActiveAt` khi có request |
| A9 | P2 | Định nghĩa "đã thuộc" / "cần ôn" từ vựng | Thẻ từ có 1 từ đã ôn đúng 100% nhưng Tiến độ vẫn "Đã thuộc 0 / Cần ôn 0" | Thống nhất định nghĩa với mobile (xem mục 5 backend-requests) |
| A10 | P3 | Dữ liệu Reading "Practice Test 7" nằm trong Full đề nhưng chỉ có 9 câu / 20 phút | Danh sách Full đề | Sửa dữ liệu hoặc chuyển ra khỏi nhóm Full đề |
| A11 | P3 | Cách gọi "giáo viên" và "giám khảo" không thống nhất | Thông báo/nhãn từ BE | Chốt một thuật ngữ |
| A12 | P3 | FCM (push) chưa cấu hình | Chưa nhận push thật | Cấu hình khóa FCM, mobile chỉ cần token |
| A13 | P3 | Gọi sai phương thức trả 500 | `DELETE /api/games/rooms/{id}/members/{userId}` (không có route) trả 500 | Trả 404 hoặc 405 |

Ghi chú hợp đồng: app phải chạy với BE `main`; nếu BE chưa có cờ "AI chấm lỗi → giáo viên" thì mobile ẩn tính năng đó (đã làm).

---

## B. Việc Mobile

Không mục nào phải đợi Backend. Đối chiếu lại với code BE thì B2 và B6 ở bản trước ghi sai, nên đã bỏ.

| # | Trạng thái | Việc | Ghi chú |
|---|---|---|---|
| B1 | **Còn lại** (P1) | Build lại dev client sau khi nâng gói và gỡ expo-navigation-bar | Bản đang cài vẫn chạy được, nhưng phần native còn là bản cũ. Chạy `npx expo run:android` |
| B2 | Bỏ, không phải lỗi | Chỉ hiện nút gửi giáo viên khi `NEEDS_EXAMINER` | `NEEDS_EXAMINER` chỉ có ở Speaking; Writing dùng `FAILED`, và BE còn cho gửi lại khi `AWAITING_EXAMINER`. Thêm điều kiện này sẽ làm mất nút đúng lúc cần. Giữ cờ `examinerFallbackAvailable` do BE tính |
| B3 | **Đã sửa** | Lỗi 503 khi gửi giáo viên ghi "chưa bị trừ phí" | BE có thể đã giữ phí; gửi lại sẽ dùng lại khoản đó. Đổi thành "bạn chỉ bị trừ phí một lần cho bài này" (có test) |
| B4 | **Đã sửa** | "Dán mã token" | Đổi thành "Dán mã trong email" ở 3 màn: đặt lại mật khẩu, xác minh email, tạo mật khẩu |
| B5 | **Đã sửa** | Giải thích xóa tài khoản nhắc cộng đồng | Nội dung đăng trên web vẫn còn sau khi xóa, nên đổi câu chữ chứ không bỏ: "Nếu bạn từng đăng bài hoặc bình luận trên web, nội dung đó vẫn còn…" |
| B6 | Bỏ, không phải lỗi | Ẩn "Tiếp tục chờ" khi BE thiếu endpoint | Nhánh `main` đã có `POST /grading-jobs/{id}/keep-waiting` |

**Cần bạn quyết định:** ô viết bài luận (Writing) vẫn dùng bàn phím thường, nên Telex có thể biến "the bus is" thành "the bú í". Tắt Telex ở đây sẽ tắt luôn gợi ý từ, gõ vuốt và nhập giọng nói. Đang giữ nguyên.

Đã sửa trong đợt này (tsc, eslint sạch; vitest 52 file / 376 test đạt). Trừ khi ghi khác, mỗi mục đã kiểm tra lại trên máy thật.

Ảnh hưởng điểm hoặc làm kẹt người dùng:
- **Đáp án Listening/Reading bị bàn phím Telex đổi chữ**: gõ "bus six tax car" thành "bú sĩ tã cả" và bị chấm sai. Ô đáp án, ô mã kích hoạt và ô mã phòng giờ giữ nguyên chữ gõ vào (`src/lib/code-keyboard.ts`). Reading dùng chung ô đáp án với Listening nên không thử riêng.
- **Listening "Thi thật" có lúc không tự phát audio** khi điện thoại để im lặng, trong khi đồng hồ vẫn chạy. App gọi phát trước khi bật xong chế độ phát khi im lặng; giờ chờ bật xong mới phát.
- **Kẹt ở sảnh game** khi phòng đã đóng, hết hạn hoặc bị mời ra: nút quay lại không thoát được. Giờ hiện lý do và nút "Về trò chơi".
- Nút Back của máy ở sảnh game thoát thẳng, máy chủ đóng phòng sau 30 giây mà không báo; giờ hỏi xác nhận như nút trên màn.
- Rời bài thi giờ báo trước là đồng hồ vẫn chạy, và nếu audio đang phát thì phần còn lại không nghe lại được (có test).

Wordly:
- Hết giờ một từ giờ có thông báo "Hết giờ! Mất 1 mạng…", và từ đó có trong "Câu sai" (có test).
- Màu ô và hiệu ứng rung của từ trước không còn lẫn sang từ sau.
- Bảng xếp hạng ghi "Đã rời ván" cho người bỏ ván; sảnh ghi "Mất kết nối" cho người rớt mạng (dòng "Mất kết nối" chưa thử trên máy).

Khác:
- Từ điển: kết quả vẫn liệt kê như cũ; nút "Lưu làm thẻ" chỉ hiện dưới từ được nhấn giữ.
- Nút "Kích hoạt" ăn ngay lần bấm đầu khi bàn phím đang mở (Hồ sơ; màn kết quả Speaking sửa cùng cách nhưng chưa thử trên máy).
- Nút "Thêm N thẻ" không còn bị thanh điều hướng đè.
- IN_POOL và job lạ trong grading-jobs; ẩn nút gửi lại sau khi gửi examiner-fallback; ẩn mã kỹ thuật trong thông báo lỗi; làm mới dữ liệu sau kết quả; mã lỗi POINT_BALANCE_LIMIT/AUTH_UNAVAILABLE.

---

## C. Tình trạng test

Đã test và đạt ở lượt cuối: Wordly một người (gợi ý, hết giờ) và nhiều người (tạo/vào phòng, đổi thiết lập, mời ra, sẵn sàng, điểm trực tiếp, đối thủ bỏ ván, xếp hạng), mã kích hoạt (hợp lệ, đã dùng, sai, vượt trần ví 1000 point), Listening "Thi thật", phiên bị thu hồi từ thiết bị khác, cỡ chữ Lớn ở Hôm nay/Writing/Speaking.

So với web: chỉ đối chiếu trang Dashboard của `free@` (band và số thông báo khớp; thời gian học sai do A1). Chưa so từng màn.

Chưa test:
- Thông báo "Xóa hết": bỏ qua vì sẽ xóa dữ liệu demo.
- iPhone; push thật (chờ A12); bản phát hành (chờ B1 và A3).
