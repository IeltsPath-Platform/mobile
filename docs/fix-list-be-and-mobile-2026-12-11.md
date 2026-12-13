# Danh sách cần sửa: Backend và Mobile (11/12/2026, cập nhật 12/12)

Nguồn: kết quả test trên điện thoại thật (xem `qa-report-2026-12-11.md`) và chi tiết yêu cầu BE (`backend-requests-2026-12-11.md`).
Mức ưu tiên: **P1** = ảnh hưởng người dùng thật / chặn phát hành, **P2** = nên sửa sớm, **P3** = cải thiện.

---

## A. Việc Backend phải sửa

| # | Ưu tiên | Vấn đề | Bằng chứng | Đề xuất |
|---|---|---|---|---|
| A1 | P1 | `study-sessions` trả 500, nên thời gian học không được ghi | Vẫn còn ở `dev` `e016b98e` (12/12): learning-service chạy `LEARNING_REMOTE_CALL_GUARD=FAIL` (`docker-compose.yml:294`), còn `StudyTimezones.zoneOf` được gọi trong transaction | Đưa `zoneOf` ra ngoài transaction. Tạm thời trước demo: đặt biến thành `COUNT` rồi tạo lại learning-service (PowerShell, trong `backend`: `$env:LEARNING_REMOTE_CALL_GUARD='COUNT'; docker compose up -d --no-deps learning-service`). `GET /api/learning/me/quests` 500 vì cùng lý do |
| A2 | P3 (chỉ web) | Lịch sử "Trong khóa học": bài Writing giáo viên đã chấm vẫn trả `AWAITING_EXAMINER`, band `null` | `JdbcSubmissionHistoryRepository.java`: nhánh Speaking của khóa học đã ghép kết quả giáo viên, nhánh Writing thì chưa. Mobile đã bỏ tab này (B10), nên chỉ web bị ảnh hưởng (`historyLoaders.ts`) | Web tự ghép như tab luyện tự do, hoặc BE ghép khi đọc lịch sử như nhánh Speaking. Không đổi trạng thái lưu của bài nộp |
| A3 | P1 | API chạy HTTP, không HTTPS | Dev dùng `http://localhost:8080` | Bản phát hành cần HTTPS (Android chặn cleartext) |
| A4 | P1 | Chưa có URL công khai cho `/privacy` và `/account/delete` | Web nhánh `dev` đã có nội dung chính sách (PR #170), chưa vào `main`. Store yêu cầu cả hai đường dẫn | Đưa web lên địa chỉ HTTPS công khai và cho biết địa chỉ để điền `EXPO_PUBLIC_WEB_APP_URL` |
| A5 | P3 (không bắt buộc) | Thông báo `result-ready` lưu `data: null`, không có `attemptId` | `RecordAssessmentResultReadyUseCase.java:44`. Thông báo này chỉ có cho kiểm tra trình độ và thi thử. Mobile đã mở danh sách kết quả kiểm tra trình độ (B12) | Lưu `attemptId` và `assessmentType` để mở thẳng đúng kết quả |
| A6 | Bỏ, không phải lỗi | Câu thông báo đẩy `grading-cancelled` | Từ `53ecfd57` (12/12) lượt giáo viên hoàn sau ngày đã dùng thành lượt thưởng, nên câu "Phí chấm bài (điểm hoặc lượt chấm) đã được hoàn lại" lại đúng. Câu trong app đã sửa cho khớp (B14) | Không cần sửa BE |
| A7 | P2 | Tài khoản chưa xác thực email vẫn đăng nhập được | Đăng nhập tài khoản unverified thành công | Chặn hoặc trả mã lỗi rõ ràng |
| A8 | Bỏ, không phải lỗi | Phiên đăng nhập: "hoạt động gần nhất" của thiết bị đang dùng bị cũ | BE chỉ ghi `lastUsedAt` khi làm mới token (khoảng mỗi giờ); ghi theo từng request sẽ tốn thêm một lần ghi DB mỗi request. Mobile ghi "Đang hoạt động" cho thiết bị này (B13) | Không cần sửa BE |
| A9 | P2 | Định nghĩa "đã thuộc" / "cần ôn" từ vựng | Thẻ từ có 1 từ đã ôn đúng 100% nhưng Tiến độ vẫn "Đã thuộc 0 / Cần ôn 0" | Thống nhất định nghĩa với mobile (xem mục 5 backend-requests) |
| A10 | P3 | Dữ liệu Reading "Practice Test 7" nằm trong Full đề nhưng chỉ có 9 câu / 20 phút | Danh sách Full đề | Sửa dữ liệu hoặc chuyển ra khỏi nhóm Full đề |
| A11 | Xong ở `dev` | Cách gọi "giáo viên" và "giám khảo" không thống nhất | BE `9a60c078` (12/12): chữ người học đọc thống nhất là "giáo viên" | Mobile không phải sửa |
| A12 | P3 | FCM (push) chưa cấu hình | Chưa nhận push thật | Cấu hình khóa FCM, mobile chỉ cần token |
| A13 | P3 | Gọi sai phương thức trả 500 | `DELETE /api/games/rooms/{id}/members/{userId}` (không có route) trả 500 | Trả 404 hoặc 405 |
| A14 | P3 | Tra từ trả cả từ đang ẩn (INACTIVE), lưu vào sổ từ thì 404 | Reading, từ "kerosene" | Tra từ bỏ từ đang ẩn, hoặc sổ từ nhận. Mobile đã báo đúng lý do (B14) |
| A15 | P3 | Reading Test 10, Passage 3: lời dẫn ghi "Questions 1–8" trong khi câu là 17–24 | Thấy trên máy | Sửa dữ liệu đề |
| A16 | P3 | Kiểm tra trình độ nhận bài viết không đủ số từ tối thiểu | Nộp được | Quyết định sản phẩm: chặn hay chỉ cảnh báo |
| A17 | P3 | AI chấm xong không sinh thông báo, trong khi màn trống Thông báo gợi ý sẽ báo khi có điểm | Chấm AI Writing/Speaking, hộp thư không đổi | Sinh thông báo, hoặc mobile đổi câu chữ |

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
| B9 | **Đã sửa**, phát hành cùng BE | Lượt giáo viên chấm chuyển sang tính theo ngày (4/ngày cho gói 30 ngày, 8/ngày cho gói 90 ngày) | Sửa số lượt và câu chữ. Câu về hủy bài trễ đã cập nhật lại theo lượt thưởng (B14). BE `dev` đã có (`005b9d70`, PR #367); nếu phát hành trước khi BE lên `main` thì app ghi sai |
| B10 | **Đã làm** | Bỏ tab "Trong khóa học" ở màn Lịch sử | Mobile không có phần học theo khóa; tab chỉ liệt kê bài nộp trên web và từng hiện sai bài giáo viên đã chấm. Đã gỡ tab cùng code chỉ tab đó dùng. Link cũ có `tab=course` mở tab mặc định |
| B11 | **Đã sửa**, đạt trên máy 12/12 | Wordly đếm sai số từ chơi được | BE `11d30c38` (12/12) chỉ dùng từ 3–7 chữ cái; app gọi `word-filters` không kèm `gameType` nên đếm mọi độ dài, có thể báo đủ từ rồi bị từ chối lúc bắt đầu. Giờ gửi `gameType=WORDLY`/`ROCKET` theo trò đang chọn. BE `main` bỏ qua tham số này nên vẫn chạy |
| B12 | **Đã sửa**, đạt trên máy 12/12 | Bấm thông báo "Kết quả bài thi đã sẵn sàng" không mở gì | Mở màn Kiểm tra trình độ (danh sách kết quả), cả trong hộp thư lẫn khi bấm thông báo đẩy; có test. BE không ghi bài nào, nên với bài thi thử trên web cũng mở màn này |
| B13 | **Đã sửa**, đạt trên máy 12/12 | Thiết bị đang dùng hiện giờ hoạt động cũ tới 1 giờ | Ghi "Đang hoạt động"; thiết bị khác vẫn ghi giờ; có test |
| B14 | **Đã sửa**, chưa test trên máy | Lượt giáo viên hoàn sau ngày đã dùng thành lượt thưởng (BE `53ecfd57`) | Ví ở Hồ sơ và bảng chọn cách chấm ghi "hôm nay còn N lượt giáo viên chấm · X lượt thưởng" (lượt thưởng chỉ hiện khi có); hộp hủy bài trễ báo lượt được trả lại (thành lượt thưởng nếu gửi từ hôm trước); thẻ "Đã hủy yêu cầu" và thông báo hủy chờ báo phí đã hoàn. Đọc `humanGradingBonusCredits` (không bắt buộc, BE `main` chưa có); có test |
| B14 | **Đã sửa** | Lưu từ đang ẩn vào sổ từ báo "Hãy thử lại" mãi | Báo từ đang tạm ẩn, tắt nút; có test |
| B15 | **Đã sửa** | Người đã Premium vẫn bị mời mua ở kết quả Speaking | |
| B16 | **Đã sửa** | Thông báo đến khi đang mở tab không hiện trong danh sách | |
| B17 | **Đã sửa** | Kết quả Tên lửa thiếu câu cuối | |
| B18 | **Đã sửa** | Dải "ĐANG CHƠI" còn lại sau khi phòng đã đóng | Hỏi lại máy chủ mỗi 10 giây khi đang có ván |
| B19 | **Đã sửa** | Chữ tiếng Việt lớn bị cắt dấu | Tiêu đề màn mở đầu Kiểm tra trình độ chưa nhìn trên máy |
| B20 | **Đã sửa** | Ô dán mã trong email bị Telex đổi chữ | Đã thử ở đặt lại mật khẩu; 2 màn còn lại chưa |
| B21 | **Đã sửa** | Thanh tab biến mất sau khi đổi giao diện | |
| B22 | **Đã sửa** | Chữ lỗi khó đọc trên dải "cần ôn" ở Flashcards | |
| B23 | Ghi lại, chưa sửa | Flashcards giật (13,9% trên dev build); mất mạng không có dải báo chung; tương phản dải Flashcards; "0%" tô xanh ở Lịch sử | Không sửa sát ngày bảo vệ |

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

## C. Tình trạng test (12/12)

26/32 nhóm luồng đạt trên máy, kịch bản demo chạy 2 lượt liền mạch; tsc, eslint sạch; vitest 55 file / 381 test đạt.

Chưa test:
- Google Sign-In; nghe khi tắt màn hình.
- Đặt lại, đổi mật khẩu và xác minh email thành công (cần mã trong email).
- BE trừ point, đếm lượt và hoàn phí thật khi gửi giáo viên.
- iPhone; push thật (chờ A12); bản phát hành (chờ A3).
