# Danh sách cần sửa: Backend và Mobile (11/12/2026)

Nguồn: kết quả test trên điện thoại thật (xem `qa-report-2026-12-11.md`) và chi tiết yêu cầu BE (`backend-requests-2026-12-11.md`).
Mức ưu tiên: **P1** = ảnh hưởng người dùng thật / chặn phát hành, **P2** = nên sửa sớm, **P3** = cải thiện.

---

## A. Việc Backend phải sửa

| # | Ưu tiên | Vấn đề | Bằng chứng | Đề xuất |
|---|---|---|---|---|
| A1 | P1 | `study-sessions` trả 500, nên thời gian học luôn bằng 0 | 11/11 lần mobile gọi đều 500; web của `free@` hiện "Tổng thời gian học 0m" | Đưa `timezones.zoneOf(user)` (`StartStudySessionUseCase.java:43`) ra ngoài transaction. `GET /api/learning/me/quests` 500 vì cùng lý do |
| A2 | P3 (chỉ web) | Lịch sử "Trong khóa học": bài Writing giáo viên đã chấm vẫn trả `AWAITING_EXAMINER`, band `null` | `JdbcSubmissionHistoryRepository.java`: nhánh Speaking của khóa học đã ghép kết quả giáo viên, nhánh Writing thì chưa. Mobile đã bỏ tab này (B10), nên chỉ web bị ảnh hưởng (`historyLoaders.ts`) | Web tự ghép như tab luyện tự do, hoặc BE ghép khi đọc lịch sử như nhánh Speaking. Không đổi trạng thái lưu của bài nộp |
| A3 | P1 | API chạy HTTP, không HTTPS | Dev dùng `http://localhost:8080` | Bản phát hành cần HTTPS (Android chặn cleartext) |
| A4 | P1 | Chưa có URL công khai cho `/privacy` và `/account/delete` | Web nhánh `dev` đã có nội dung chính sách (PR #170), chưa vào `main`. Store yêu cầu cả hai đường dẫn | Đưa web lên địa chỉ HTTPS công khai và cho biết địa chỉ để điền `EXPO_PUBLIC_WEB_APP_URL` |
| A5 | P3 (không bắt buộc) | Thông báo `result-ready` lưu `data: null`, không có `attemptId` | `RecordAssessmentResultReadyUseCase.java:44`. Thông báo này chỉ có cho kiểm tra trình độ và thi thử. Mobile đã mở danh sách kết quả kiểm tra trình độ (B12) | Lưu `attemptId` và `assessmentType` để mở thẳng đúng kết quả |
| A6 | P2 | Câu thông báo đẩy `grading-cancelled` hứa hoàn lượt chấm | `PushCopy.java:20`: "Phí chấm bài (điểm hoặc lượt chấm) đã được hoàn lại". Từ `005b9d70` lượt giáo viên tính theo ngày và lượt của hôm trước không được hoàn, mà bài bị hủy sau 48–96 giờ. Trong app, mobile tự dựng câu từ mã sự kiện và chỉ nói về point (đã đúng) | Đổi câu đẩy, ví dụ: "Chưa có giáo viên chấm xong bài của bạn. Nếu bạn đã trả bằng point, số point đó được hoàn lại." |
| A7 | P2 | Tài khoản chưa xác thực email vẫn đăng nhập được | Đăng nhập tài khoản unverified thành công | Chặn hoặc trả mã lỗi rõ ràng |
| A8 | Bỏ, không phải lỗi | Phiên đăng nhập: "hoạt động gần nhất" của thiết bị đang dùng bị cũ | BE chỉ ghi `lastUsedAt` khi làm mới token (khoảng mỗi giờ); ghi theo từng request sẽ tốn thêm một lần ghi DB mỗi request. Mobile ghi "Đang hoạt động" cho thiết bị này (B13) | Không cần sửa BE |
| A9 | P2 | Định nghĩa "đã thuộc" / "cần ôn" từ vựng | Thẻ từ có 1 từ đã ôn đúng 100% nhưng Tiến độ vẫn "Đã thuộc 0 / Cần ôn 0" | Thống nhất định nghĩa với mobile (xem mục 5 backend-requests) |
| A10 | P3 | Dữ liệu Reading "Practice Test 7" nằm trong Full đề nhưng chỉ có 9 câu / 20 phút | Danh sách Full đề | Sửa dữ liệu hoặc chuyển ra khỏi nhóm Full đề |
| A11 | Xong ở `dev` | Cách gọi "giáo viên" và "giám khảo" không thống nhất | BE `9a60c078` (12/12): chữ người học đọc thống nhất là "giáo viên" | Mobile không phải sửa |
| A12 | P3 | FCM (push) chưa cấu hình | Chưa nhận push thật | Cấu hình khóa FCM, mobile chỉ cần token |
| A13 | P3 | Gọi sai phương thức trả 500 | `DELETE /api/games/rooms/{id}/members/{userId}` (không có route) trả 500 | Trả 404 hoặc 405 |

Ghi chú hợp đồng: app phải chạy với BE `main`; nếu BE chưa có cờ "AI chấm lỗi → giáo viên" thì mobile ẩn tính năng đó (đã làm).

---

## B. Việc Mobile

Không mục nào phải đợi Backend. Đối chiếu lại với code BE thì B2 và B6 ở bản trước ghi sai, nên đã bỏ.

| # | Trạng thái | Việc | Ghi chú |
|---|---|---|---|
| B1 | **Đã làm** | Build lại dev client sau khi nâng gói và gỡ expo-navigation-bar | Build và cài đè lúc 21:13 ngày 11/12; giữ nguyên dữ liệu và đăng nhập, app chạy bình thường |
| B2 | Bỏ, không phải lỗi | Chỉ hiện nút gửi giáo viên khi `NEEDS_EXAMINER` | `NEEDS_EXAMINER` chỉ có ở Speaking; Writing dùng `FAILED`, và BE còn cho gửi lại khi `AWAITING_EXAMINER`. Thêm điều kiện này sẽ làm mất nút đúng lúc cần. Giữ cờ `examinerFallbackAvailable` do BE tính |
| B3 | **Đã sửa** | Lỗi 503 khi gửi giáo viên ghi "chưa bị trừ phí" | BE có thể đã giữ phí; gửi lại sẽ dùng lại khoản đó. Đổi thành "bạn chỉ bị trừ phí một lần cho bài này" (có test) |
| B4 | **Đã sửa** | "Dán mã token" | Đổi thành "Dán mã trong email" ở 3 màn: đặt lại mật khẩu, xác minh email, tạo mật khẩu |
| B5 | **Đã sửa** | Giải thích xóa tài khoản nhắc cộng đồng | Nội dung đăng trên web vẫn còn sau khi xóa, nên đổi câu chữ chứ không bỏ: "Nếu bạn từng đăng bài hoặc bình luận trên web, nội dung đó vẫn còn…" |
| B6 | Bỏ, không phải lỗi | Ẩn "Tiếp tục chờ" khi BE thiếu endpoint | Nhánh `main` đã có `POST /grading-jobs/{id}/keep-waiting` |
| B7 | **Đã sửa** (P1, chặn phát hành) | Bản build sạch không có quyền micro, nên không ghi âm Speaking được | `app.json` đặt `microphonePermission: false` cho expo-image-picker, việc này chặn `RECORD_AUDIO` của cả app. Đã đổi và kiểm tra trên bản build mới. **Mọi bản build từ sau 26/11 phải build lại** |
| B8 | **Đã sửa** | App chưa có liên kết tới chính sách bảo mật | Hồ sơ > "Chính sách bảo mật". Khi chưa có `EXPO_PUBLIC_WEB_APP_URL`, bấm vào chỉ hiện thông báo kèm email hỗ trợ, nên **phải điền địa chỉ trước khi phát hành**. Màn xóa tài khoản ghi thêm thời hạn giữ nhật ký bảo mật |
| B9 | **Đã sửa**, phát hành cùng BE | Lượt giáo viên chấm chuyển sang tính theo ngày (4/ngày cho gói 30 ngày, 8/ngày cho gói 90 ngày) | Sửa số lượt và câu chữ. Bỏ câu hứa "nhận lại lượt" khi hủy bài trễ 48 giờ, vì BE chỉ hoàn lượt dùng trong cùng ngày. BE `dev` đã có (`005b9d70`, PR #367); nếu phát hành trước khi BE lên `main` thì app ghi sai |
| B10 | **Đã làm** | Bỏ tab "Trong khóa học" ở màn Lịch sử | Mobile không có phần học theo khóa; tab chỉ liệt kê bài nộp trên web và từng hiện sai bài giáo viên đã chấm. Đã gỡ tab cùng code chỉ tab đó dùng. Link cũ có `tab=course` mở tab mặc định |
| B11 | **Đã sửa**, chưa test trên máy | Wordly đếm sai số từ chơi được | BE `11d30c38` (12/12) chỉ dùng từ 3–7 chữ cái; app gọi `word-filters` không kèm `gameType` nên đếm mọi độ dài, có thể báo đủ từ rồi bị từ chối lúc bắt đầu. Giờ gửi `gameType=WORDLY`/`ROCKET` theo trò đang chọn. BE `main` bỏ qua tham số này nên vẫn chạy |
| B12 | **Đã sửa**, chưa test trên máy | Bấm thông báo "Kết quả bài thi đã sẵn sàng" không mở gì | Mở màn Kiểm tra trình độ (danh sách kết quả), cả trong hộp thư lẫn khi bấm thông báo đẩy; có test. BE không ghi bài nào, nên với bài thi thử trên web cũng mở màn này |
| B13 | **Đã sửa**, chưa test trên máy | Thiết bị đang dùng hiện giờ hoạt động cũ tới 1 giờ | Ghi "Đang hoạt động"; thiết bị khác vẫn ghi giờ; có test |

**Đã chốt:** ô viết bài luận (Writing) giữ bàn phím thường. Telex có thể biến "the bus is" thành "the bú í", nhưng tắt Telex sẽ mất luôn gợi ý từ, gõ vuốt và nhập giọng nói.

Đã sửa trong đợt này (tsc, eslint sạch; vitest 52 file / 381 test đạt). Trừ khi ghi khác, mỗi mục đã kiểm tra lại trên máy thật.

Ảnh hưởng điểm hoặc làm kẹt người dùng:
- **Email và mật khẩu bị Telex đổi chữ**: "examiner" thành "ẽaminer"; mật khẩu khi bấm hiện cũng bị đổi ("tax" thành "tã"). Đã sửa và thử ô email ở cả ba màn đăng nhập, đăng ký, quên mật khẩu. Đổi lại, trên Android phím `@` nằm ở trang ký hiệu (?123).
- **Lịch sử và Hôm nay không hiện điểm giáo viên đã chấm**: giờ ghép kết quả giáo viên như web, bài bị hủy ghi "Đã hủy yêu cầu". Đã kiểm tra trên máy thật (Writing 6.5, Speaking 5.5) và có test; riêng bài bị hủy chỉ có test.
- **Đáp án Listening/Reading bị bàn phím Telex đổi chữ**: gõ "bus six tax car" thành "bú sĩ tã cả" và bị chấm sai. Ô đáp án, ô mã kích hoạt và ô mã phòng giờ giữ nguyên chữ gõ vào (`src/lib/code-keyboard.ts`). Đã thử cả Listening và Reading.
- **Listening "Thi thật" có lúc không tự phát audio** khi điện thoại để im lặng, trong khi đồng hồ vẫn chạy. App gọi phát trước khi bật xong chế độ phát khi im lặng; giờ chờ bật xong mới phát.
- **Kẹt ở sảnh game** khi phòng đã đóng, hết hạn hoặc bị mời ra: nút quay lại không thoát được. Giờ hiện lý do và nút "Về trò chơi".
- Nút Back của máy ở sảnh game thoát thẳng, máy chủ đóng phòng sau 30 giây mà không báo; giờ hỏi xác nhận như nút trên màn.
- Rời bài thi giờ báo trước là đồng hồ vẫn chạy, và nếu audio đang phát thì phần còn lại không nghe lại được (có test).

Wordly:
- Hết giờ một từ giờ có thông báo "Hết giờ! Mất 1 mạng…", và từ đó có trong "Câu sai" (có test).
- Màu ô và hiệu ứng rung của từ trước không còn lẫn sang từ sau.
- Bảng xếp hạng ghi "Đã rời ván" cho người bỏ ván; sảnh ghi "Mất kết nối" cho người rớt mạng, và tự mất khi kết nối lại.

Khác:
- Lịch sử: khi làm mới thất bại mà vẫn còn danh sách cũ, giờ hiện "Chưa cập nhật được. Bạn đang xem danh sách đã tải trước đó." kèm nút "Thử lại". Tải thêm trang thất bại cũng có nút thử lại ở tab 4 kỹ năng, khóa học, kiến thức và giáo viên chấm.
- Danh sách dài: khi tải trang sau thất bại, app từng tự gọi lại liên tục (28 lần trong vài giây). Giờ dừng và chờ bấm "Thử lại". Áp dụng cho Lịch sử, danh mục đề, báo cáo AI và Thông báo; đã thử trên máy ở Lịch sử.
- Kết quả Speaking: AI có thể trả nhiều nhận xét cho cùng một Part, làm React báo trùng khóa. Đã sửa. Web có cùng lỗi ở `SpeakingSubmissionResultPage.tsx:281`.
- Lịch sử: màu trạng thái ở giao diện Tối không còn dùng nhầm màu của giao diện Sáng.
- Lịch sử Speaking hiện tên đề và Part như web, thay cho tên chung.
- Ô tra từ điển và ô chọn từ khi tạo thẻ không còn bị Telex đổi chữ.
- Từ điển: kết quả vẫn liệt kê như cũ; nút "Lưu làm thẻ" chỉ hiện dưới từ được nhấn giữ.
- Nút "Kích hoạt" ăn ngay lần bấm đầu khi bàn phím đang mở (Hồ sơ và màn kết quả Speaking).
- Nút "Thêm N thẻ" không còn bị thanh điều hướng đè.
- IN_POOL và job lạ trong grading-jobs; ẩn nút gửi lại sau khi gửi examiner-fallback; ẩn mã kỹ thuật trong thông báo lỗi; làm mới dữ liệu sau kết quả; mã lỗi POINT_BALANCE_LIMIT/AUTH_UNAVAILABLE.

---

## C. Tình trạng test

Đã test và đạt ở lượt cuối: Wordly một người (gợi ý, hết giờ) và nhiều người (tạo/vào phòng, đổi thiết lập, mời ra, sẵn sàng, điểm trực tiếp, đối thủ bỏ ván, xếp hạng), mã kích hoạt (hợp lệ, đã dùng, sai, vượt trần ví 1000 point), Listening "Thi thật", phiên bị thu hồi từ thiết bị khác, cỡ chữ Lớn ở Hôm nay/Writing/Speaking.

Trên bản build mới: Speaking (giọng giám khảo, ghi âm 4 câu, nghe lại, gửi giáo viên, nghe lại bản đã tải lên), nộp bài Reading, rớt mạng rồi nối lại ở sảnh Wordly, xóa một thông báo, hộp thoại "Xóa đã đọc" (bấm Hủy), chặn tài khoản giáo viên. Lịch sử: cả 5 tab, bộ lọc Đã chấm/Đang chờ, mở bài của cả 4 kỹ năng (điểm khớp danh sách), mất mạng thật (có và chưa có dữ liệu đã tải), có mạng lại rồi bấm "Thử lại".

So với web: Dashboard của `free@` (band và số thông báo khớp; thời gian học sai do A1); với `points@`, kết quả Speaking, sổ từ, số point và band đều khớp. Chưa so từng màn.

Test bổ sung (22:30–23:05), đều đạt:
- AI chấm bài Speaking ghi âm mới: 4 câu, khoảng 25 giây, band 6.5.
- Hết phiên đăng nhập: token cũ được làm mới ngầm, 6 yêu cầu cùng lúc chỉ làm mới một lần; khi không làm mới được thì về màn chào kèm thông báo.
- Gửi giáo viên khi AI chấm lỗi (giả lập phản hồi BE, bài Speaking): chưa đồng ý thì không gửi được; thiếu point, hết lượt trong ngày, lỗi thanh toán đều báo đúng; bấm hai lần chỉ gửi một lần; sau khi quá hạn và hoàn phí thì gửi lại được.

Chưa test:
- BE trừ point, đếm lượt và hoàn phí thật khi gửi giáo viên: phía app đã thử với phản hồi giả lập, còn phần tính tiền chưa chạy thật.
- Xác nhận "Xóa đã đọc" trong Thông báo: bỏ qua vì sẽ xóa dữ liệu demo.
- iPhone; push thật (chờ A12); bản phát hành (chờ A3).
