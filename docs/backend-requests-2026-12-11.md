# Yêu cầu phía backend – 11/12/2026

Chỉ ghi những việc BE thật sự phải làm. Mobile không sửa BE. BE kiểm tra: nhánh `dev`, HEAD `7711b062`.

## Phải sửa (ảnh hưởng người dùng)

### 1. `POST /api/users/me/study-sessions` trả 500
- File: `services/learning-service` – `RemoteCallGuard.check` (dòng ~85) ném `AssertionError: Remote call inside a transaction` (mode FAIL), do gọi dịch vụ khác trong một transaction.
- Hiện trạng: mỗi lần mobile ghi phiên học (gọi best-effort) đều nhận 500. Mobile bỏ qua lỗi nên không vỡ màn hình, nhưng thời gian học không được ghi.
- Dòng gây lỗi: `StartStudySessionUseCase.java:43`, `timezones.zoneOf(user)` gọi user-service bên trong `transactions.execute(...)`. Log cảnh báo của guard ghi đúng `target=StudyTimezones operation=zoneOf`.
- Phạm vi: mọi phiên học của cả web và mobile khi chạy bằng `docker-compose.yml` (dòng 294 đặt `LEARNING_REMOTE_CALL_GUARD` mặc định `FAIL`, nhánh `main` cũng vậy). Config server mặc định `COUNT` thì không trả 500, nhưng lời gọi từ xa vẫn giữ kết nối DB.
- Bằng chứng (gateway, 12:51–13:51 UTC): 11/11 lần mobile mở phiên học đều 500. Web của `free@` hiện "Tổng thời gian học 0m" dù vừa làm 4 phút Listening trên điện thoại.
- Cùng nguyên nhân: `GET /api/learning/me/quests` trả 500 khi mở trang Dashboard trên web (guard ghi `target=CurriculumContent operation=getTopicSequence`).
- Cần: đọc múi giờ trước khi mở transaction (như bước `verifier.verify` ở dòng 30) để endpoint trả 2xx; làm tương tự cho `quests`.
- Ảnh hưởng: số liệu thời gian học thiếu; log lỗi liên tục.

### 2. Thông báo "kết quả sẵn sàng" thiếu `attemptId`
- File: `RecordAssessmentResultReadyUseCase.java:44-45`.
- Hiện trạng: bấm thông báo chỉ đánh dấu đã đọc, không biết mở bài nào (đã thấy trên máy thật).
- Cần: đưa `attemptId` (và loại kỹ năng) vào payload thông báo.
- Ảnh hưởng: người học phải tự vào Lịch sử tìm bài.

### 3. Thông báo `assessment.grading-cancelled.v1` không có title/body
- File: `RecordGradingExpiryUseCase.java:47-49`.
- Hiện trạng: chỉ có mã sự kiện; mobile tự dựng câu hoàn phí theo mã (`notifications-screen.tsx`).
- Cần: lưu title/body tiếng Việt như các loại khác, hoặc chốt "client dựng chữ theo mã" trong tài liệu hợp đồng.
- Ảnh hưởng: nhỏ; client cũ sẽ hiện chữ mặc định.

### 4. Thống nhất "giáo viên" / "giám khảo"
- Hiện trạng: cùng danh sách thông báo vừa có "Giáo viên" vừa có "Giám khảo" (đã thấy trên máy).
- Cần: dùng "giáo viên" (mobile đã dùng "giáo viên").

### 5. Tiến độ từ vựng: định nghĩa "đã học"
- File: `VocabularyProgressPolicy.java` (`reviewCount>0 || box>=2`).
- Hiện trạng: một lần trả lời sai đầu tiên vẫn tính là "đã học" và tick ngày trong mục tiêu tuần, trong khi "Đã thuộc" (box 4–5) vẫn 0 → người học thấy "1/120 từ" nhưng "Đã thuộc 0".
- Cần: quyết định sản phẩm (chỉ tính khi trả lời đúng, hoặc đổi nhãn). Mobile chỉ hiển thị số của server.

### 9. Lịch sử và phiên đăng nhập không phản ánh trạng thái mới
- `GET /api/learning/submission-history?scope=FREE&skill=WRITING|SPEAKING`: bài đã được giáo viên chấm xong (`POST /api/assessments/grading-jobs/{id}/human-review` trả 204, màn kết quả hiện band giáo viên) vẫn trả `status: "AWAITING_EXAMINER"`, `band` null, `awaitingExaminer: false`. Ưu tiên thấp: web tự ghép kết quả giáo viên từ `grading-jobs/mine` và danh sách bài giáo viên chấm, mobile giờ cũng làm vậy, nên người học đã thấy đúng điểm. Nên cập nhật bài nộp sang `GRADED` + band khi giáo viên chấm xong, hoặc cho lịch sử đọc kết quả giáo viên, để client không phải gọi thêm API.
- Danh sách phiên đăng nhập: dòng "thiết bị hiện tại" hiển thị thời điểm hoạt động cuối cũ dù vừa gọi API. Cần cập nhật `lastActiveAt` khi dùng access token (hoặc khi refresh).
- Đăng nhập tài khoản chưa xác minh email vẫn thành công (`unverified@ielts.demo`); mobile chỉ chặn mua gói/đổi mật khẩu bằng banner. Nếu sản phẩm muốn bắt buộc xác minh trước khi dùng thì BE phải chặn.

## Cần để phát hành (không phải lỗi code)

### 6. API HTTPS ổn định
- Bản release mobile chỉ nhận origin https (`src/lib/api-url.ts`); `eas.json` preview/production chưa có `EXPO_PUBLIC_API_BASE_URL`. Cần domain HTTPS thật.

### 7. Trang `/privacy` và URL xóa tài khoản công khai
- Web nhánh `dev` đã có nội dung chính sách ở `/privacy` (PR #170), chưa vào `main`. Còn cần URL HTTPS công khai. `/account/delete` có route, cần kiểm sau khi deploy (Play yêu cầu URL xóa tài khoản trong Data safety).

### 8. FCM
- Cần credential FCM server hợp lệ cho dự án Firebase của bản release (khác bản debug cục bộ). Chưa kiểm được vì chưa có build release; push chưa test trên máy.

## Ghi chú hợp đồng (không cần sửa ngay)

- Web và BE (PR #367): lượt giáo viên chỉ được hoàn nếu dùng trong cùng ngày, mà người học chỉ hủy được khi bài đã trễ 48 giờ. Vì vậy hủy không bao giờ cộng lại lượt, nhưng web vẫn ghi "được hoàn lại ngay" (`CancelRequestDialog.tsx:20`, `ExaminerResult.tsx`, `SpeakingExaminerResult.tsx`). Cần sửa câu chữ hoặc chốt lại quy định hoàn lượt.

- `GET /api/assessments/grading-jobs/mine`: nên ghi trong tài liệu danh sách `state` (IN_POOL, AWAITING_CHOICE, WAITING, OVERDUE, COMPLETED, CANCELLED, CLOSED). Mobile đã chịu được giá trị lạ (bỏ qua job đó, không vỡ danh sách) nhưng sẽ không hiển thị job đó.
- 429: giữ ổn định body `{code:"RATE_LIMITED"}` và header `Retry-After` (mobile đã đọc).
- `503 AUTH_UNAVAILABLE` và `POINT_BALANCE_LIMIT`: mobile đã có câu tiếng Việt riêng theo mã (`src/lib/error-message.ts`), không cần BE đổi; chưa dựng được sự cố thật để test trên máy.
- Examiner-fallback: mobile đã làm theo hợp đồng hiện tại (Writing không body; Speaking `{consent:true}`; cờ `examinerFallbackAvailable` trên chi tiết bài). Không còn việc xác nhận nào ở BE. Lịch sử cố ý không liệt kê Writing `FAILED` và Speaking `ABANDONED/UPLOADING` (`JdbcSubmissionHistoryRepository.java:70,111`); người học chỉ gửi giáo viên được từ màn kết quả ngay sau khi AI lỗi.
- Không có API để người học tự hủy bài đã gửi giáo viên (BE tự hủy sau 96 giờ và hoàn phí; web cũng không có). Nếu sản phẩm cần thì BE phải thêm.
