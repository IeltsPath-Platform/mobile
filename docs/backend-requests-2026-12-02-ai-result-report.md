# Yêu cầu backend: báo cáo kết quả AI (02/12/2026)

Phát hiện khi test trọn luồng "Báo cáo kết quả AI" trên mobile (Redmi 9, Android 12) với stack local ở backend
`e8996fd1` và màn duyệt của giáo viên trên web ở frontend `2c8b2dc`. Tài khoản: `points@ielts.demo`,
`premium@ielts.demo`, `examiner1@ielts.demo`.

Đã chạy đúng: gửi, đọc và liệt kê báo cáo; mỗi kết quả một báo cáo (409 `AI_RESULT_ALREADY_REPORTED`); tối đa 5 báo cáo
trong 24 giờ (429 `AI_RESULT_REPORT_LIMIT`); hàng chờ và màn chi tiết của giáo viên trên web; chấp nhận với `SCORE` và
`FEEDBACK`; từ chối; hoàn 3 point (Writing) và 5 point (Speaking); Premium không được hoàn; thông báo trong app có đủ
`title`, `body`, `data`; thông báo đẩy tới được điện thoại.

## Cập nhật sau phản hồi của backend (02/12/2026)

Backend đã sửa ở nhánh `fix/ai-result-report-mobile-follow-ups` (PR #265, **chưa merge vào `main`** lúc ghi):

| Mục | Trạng thái |
| --- | --- |
| 1. Dữ liệu FCM | Đã sửa (`reportId`, `subjectType`, `subjectId`, `attemptId` dạng chuỗi). Mobile đã nối: bấm thông báo đẩy mở thẳng bài. Cần build lại `notification-service`. |
| 1b. Speaking bài kiểm tra đầu vào | Backend đang làm. |
| 2. Hoàn point chậm | Đã sửa: bộ chuyển phần thưởng chạy mỗi 5 giây (`learning.rewards.relay-interval: PT5S`). Cần Config Server nhận cấu hình mới. Mobile đã đổi câu thành "sẽ được hoàn". |
| 3. Từ ngữ | Đã thống nhất "giáo viên" cho thông báo, thông báo đẩy và email trả lời học viên. |
| 4. Định dạng lỗi | Giữ nguyên có chủ đích; mobile vẫn đọc được cả hai kiểu. |
| 5. Build lại sau khi pull | Đã ghi vào `docs/local-development.md` mục 2. |

## Cập nhật 04/12/2026 (backend `eb3d7326`, đã build lại toàn bộ)

Đã thử trên máy thật và chạy đúng: báo cáo `PLACEMENT_SPEAKING` (gửi, giáo viên chấp nhận, thông báo trong app có đủ `data`),
Speaking gửi giáo viên chấm (`AWAITING_EXAMINER`, `human-review` PENDING rồi DONE), Cộng đồng chỉ còn thẻ thành tích.

Còn lại phía backend:

1. **Mục 6 bên dưới vẫn chưa sửa:** `PushDeliveryRepositoryAdapter.loadCurrentBinding()` không đổi trong lần pull này; bấm thông báo đẩy
   vẫn chỉ mở được danh sách báo cáo.
2. **`promptPreview` rỗng cho báo cáo `PLACEMENT_SPEAKING`** trong `GET /api/learning/ai-result-reports/mine`. Mobile tạm ghi
   "Phần Speaking của bài kiểm tra trình độ"; nên trả tên đề như các loại khác.
3. **Thông báo `assessment.grading-completed.v1` / `grading-overdue.v1` không có `title`, `body`, `data`**, chỉ có `gradingJobId`.
   Mobile không biết là bài Writing hay Speaking, bài nào, nên chỉ mở được danh sách "Giáo viên chấm". Đề nghị thêm `data`
   (`skill`, `submissionId`) giống thông báo báo cáo AI.
4. **`human-review` bỏ hẳn các trường chưa có** (`band`, `criteria`, `feedback` không xuất hiện khi PENDING) thay vì trả `null`.
   Mobile đã xử lý được; ghi lại để contract nói rõ.

## 6. Thông báo đẩy vẫn thiếu dữ liệu báo cáo sau PR #265 (cần sửa)

- **Thử trên máy thật (02/12, 23:18, backend `415afd27`, `notification-service` build lại):** thông báo đẩy gửi thành công
  (`notification_push_deliveries.status = SENT`, có `provider_message_id`), tới điện thoại, nhưng bấm vào chỉ mở được tab
  "Báo cáo AI" của app: dữ liệu FCM không có `subjectType`/`subjectId`.
- **Nguyên nhân:** `PushDeliveryRepositoryAdapter.loadCurrentBinding()` (khoảng dòng 106–121) chỉ `SELECT` các cột cũ của
  `notifications` và gọi constructor `Notification(...)` không có `title`, `body` và dữ liệu báo cáo. Vì vậy
  `notification.data()` là null và `FcmPushSender.payload()` không thêm trường nào. `FcmPushPayloadTest` không bắt được vì
  tự tạo `Notification` có dữ liệu, không đi qua câu truy vấn.
- **Đề nghị:** thêm `n.title, n.body, n.report_id, n.subject_type, n.subject_id, n.attempt_id` vào câu truy vấn và dựng
  `Notification` kèm `data` (giống `NotificationRepositoryAdapter`), cộng một test Testcontainers đi từ dòng
  `notification_push_deliveries` tới payload. Mobile không cần sửa thêm.
- Hoàn point đã đo lại: **3,8 giây** sau khi giáo viên chấp nhận (trước đây ~40 giây).

## 1. Thông báo đẩy `learning.ai-result-report-resolved.v1` không kèm dữ liệu báo cáo (cần làm)

- **Ở đâu:** `notification-service`, hàm `FcmPushSender.payload()` chỉ đưa vào dữ liệu FCM các trường `notificationId`,
  `eventType`, `actorId`, `postId`, `commentId`, `gradingJobId`.
- **Hậu quả:** bấm thông báo đẩy không mở được bài bị báo cáo. App đành mở hộp thông báo, học viên phải bấm thêm một
  lần. API hộp thông báo đã trả đủ `data.reportId`, `data.subjectType`, `data.subjectId`, `data.attemptId`.
- **Đề nghị:** thêm `reportId`, `subjectType`, `subjectId` (và `attemptId` khi có) vào dữ liệu FCM của loại thông báo
  này. Mobile sẽ mở thẳng màn kết quả Writing hoặc Speaking.

## 1b. Speaking của bài kiểm tra đầu vào chưa báo cáo được (cần làm)

- **Ở đâu:** nhận xét Speaking do AI viết hiện trong báo cáo bài kiểm tra đầu vào (`speakingFeedback` của
  `/api/assessments/attempts/{id}/placement-result`, trên mobile lẫn web). Phần này được chấm qua `PlacementSpeakingJobStore`,
  không phải `speaking_submissions`, nên không thuộc `SPEAKING_SUBMISSION` hay `ASSESSMENT_ESSAY`.
- **Hậu quả:** học viên không báo cáo được kết quả AI này. Theo chính sách nội dung AI của Google Play (lý do làm tính
  năng), đây là chỗ còn thiếu.
- **Đề nghị:** thêm một loại đối tượng (ví dụ `PLACEMENT_SPEAKING`, mã = job id hoặc attempt id), và trả mã đó trong
  `speaking` của `/api/learning/test-grades/{attemptId}`. Khi có, mobile chỉ cần đặt ô báo cáo dưới phần nhận xét Speaking
  (dùng lại component đã có) và web làm tương tự.

## 2. Point hoàn có lúc về rất chậm so với lúc báo cáo hiện "đã hoàn" (cần xác nhận)

- Báo cáo Writing được chấp nhận: số dư 997 → 1000 trong khoảng 8 giây. Báo cáo Speaking được chấp nhận: sau 6 giây
  vẫn là 992, khoảng 40 giây sau mới lên 997.
- Trong khoảng đó app hiện "Bạn được hoàn 5 point" (lấy từ `refundedPoints`) nhưng ví vẫn là số cũ.
- **Câu hỏi:** độ trễ vài chục giây của hàng đợi `learning.points` có bình thường không? Nếu bình thường, mobile sẽ đổi
  câu thành "sẽ được hoàn". Nếu không, có thể phần chuyển tiếp phần thưởng đang chậm.

## 3. Thống nhất từ "Giám khảo" hay "giáo viên"

- Tiêu đề thông báo và thông báo đẩy ghi "Giám khảo đã phản hồi báo cáo kết quả AI". App mobile dùng "giáo viên" ở
  mọi chỗ ("Giáo viên trả lời", "Giáo viên chấm").
- **Đề nghị:** chọn một từ cho phía học viên và dùng nhất quán trong `PushCopy` và tiêu đề, nội dung thông báo.

## 4. Định dạng lỗi khác nhau giữa các API (thấp)

- API báo cáo của học viên để mã lỗi trong `details.code` (`{"message": "...", "details": {"code": "..."}}`).
- API việc cần làm của giáo viên dùng `{"detail": "...", "code": "..."}` theo hợp đồng.
- Mobile đọc được cả hai, nhưng thống nhất một định dạng thì đỡ phải xử lý riêng.

## 5. Cập nhật cấu hình trước khi build lại image làm service chết (ghi chú triển khai)

- Sau khi pull `e8996fd1`, `access-service` và `assessment-service` vẫn chạy image ngày 29/11. File
  `afterMigrate__demo_data.sql` cũ cần giá trị `${demoUserId}` mà cấu hình mới không còn cung cấp, nên hai service khởi
  động lại liên tục cho tới khi được build lại.
- **Đề nghị:** ghi vào hướng dẫn triển khai rằng sau commit `1a660e92` phải build lại mọi service có file dữ liệu demo,
  cùng lúc với config server.

## Phía mobile, để tham khảo (không cần backend sửa)

- Lỗi 429 có mã lỗi (giới hạn của service) giờ hiện đúng câu tiếng Việt của server; chỉ lỗi 429 của gateway (không có mã)
  mới được thay bằng "Bạn thao tác quá nhanh".
- Bài viết trong bài kiểm tra đầu vào (`ASSESSMENT_ESSAY`) báo cáo được ngay trong màn kết quả, mã bài viết lấy từ
  `/api/learning/test-grades/{attemptId}` như web. Báo cáo bài thi theo chủ đề hoặc khóa học (chỉ có trên web) bấm vào sẽ
  được nhắc xem trên trang web.
- Bài Speaking ở trạng thái `NEEDS_EXAMINER` vẫn hiện như lỗi hệ thống và không giáo viên nào nhận (đã báo trước đây).
