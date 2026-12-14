# Yêu cầu kiểm tra phía backend để phát hành bản mobile – 14/12/2026

Mobile sẽ build APK (`eas.json`, profile `preview`) trỏ vào `https://api.ieltspath.site` và web `https://app.ieltspath.site` để nhóm cài thử trên điện thoại. Chưa đưa lên Google Play. Các mục dưới cần BE kiểm tra trên server production.

## Bắt buộc

### 1. Thông báo đẩy (FCM) đang tắt mặc định
Trong `infra/config-server/config-repo/notification-service.yaml`, hai cờ mặc định là `false`, nên production không gửi push nếu chưa đặt biến.
Cần đặt trên server production rồi recreate `notification-service`:
- `NOTIFICATION_PUSH_ENQUEUE_ENABLED=true`
- `NOTIFICATION_PUSH_WORKER_ENABLED=true`
- `FIREBASE_PROJECT_ID=ieltspath-dev` (đúng project trong `google-services.json` của app)
- `FIREBASE_CREDENTIALS_FILE` trỏ tới file service-account của project `ieltspath-dev`, mount read-only (xem `docs/notification-push-operations.md`). Không đưa file này vào git.

Cách kiểm: đăng nhập app bản release, cho phép thông báo, rồi tạo một sự kiện có thông báo (ví dụ giáo viên chấm xong một bài). Xem log notification-service không có lỗi FCM và điện thoại nhận được push.

### 2. Đăng nhập Google
- `GOOGLE_CLIENT_IDS` của user-service trên production phải chứa web client ID mà app dùng: `150529937334-3bpac7q21c1m1og3aaj7ia8d40mkj3ec.apps.googleusercontent.com`.
- Trong Google Cloud (project chứa client ID trên), phải có OAuth client loại **Android** với package `com.doan.ieltsmobile` và SHA-1 của key ký bản release (EAS):
  `DE:26:3B:D7:F0:B6:69:B4:46:43:82:20:2F:EA:28:45:87:FA:14:E2`

Cách kiểm: bấm "Đăng nhập bằng Google" trên bản APK release; thành công là vào được app, lỗi là hộp chọn tài khoản đóng lại hoặc báo lỗi.

### 3. Bản đang chạy trên production
Xác nhận production đã chạy `main` mới nhất (`ba9986f0`, PR #381, 14/12). Mobile phụ thuộc các thay đổi trong bản này:
- `study-sessions` và `quests` hết lỗi 500 (`45d05edf`).
- Thông báo "Kết quả bài thi đã sẵn sàng" có `subjectType` và `attemptId` (app mở thẳng kết quả).
- Kết quả kiểm tra trình độ có trường `examiner` và hai API nghe lại `placement-result/recordings/{index}/url`, `placement-result/model-answers/{index}/url`.
- Lượt giáo viên chấm theo ngày và lượt thưởng (PR #367, #371), lọc độ dài từ Wordly.

## Cần để test đủ luồng

### 4. Tài khoản test trên production
Cho nhóm vài tài khoản test trên production: học viên thường, học viên Premium, giáo viên (để chấm bài và kiểm thông báo, nhận xét giáo viên). Gửi riêng, không ghi mật khẩu vào tài liệu.
Đồng thời cho biết production đang bật hay tắt `DEMO_DATA_ENABLED`: bật thì 12 tài khoản demo mật khẩu công khai đang có trên production, nên tắt khi có người dùng thật.

### 5. Email
Đăng ký, xác minh email và quên mật khẩu gửi mail thật: kiểm SMTP production gửi được và link trong mail trỏ về `https://app.ieltspath.site`.

## Lỗi cũ còn mở (không chặn phát hành)
Xem `fix-list-be-and-mobile-2026-12-11.md`:
- A13: đường dẫn không tồn tại ở game-service (ví dụ `DELETE /api/games/rooms/{id}/members/{userId}`) có thể trả 500 thay vì 404; chưa thấy xử lý `NoResourceFoundException` trong `GlobalExceptionHandler` của game-service.
- AI chấm xong không sinh thông báo (chỉ giáo viên chấm xong mới có): quyết định sản phẩm.
- A14, A15, A16 (ví dụ từ bị ẩn vẫn tra được, lời dẫn Reading Test 10 Passage 3, số từ tối thiểu ở kiểm tra trình độ): chưa thấy commit sửa.
