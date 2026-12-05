# Việc BE cần làm cho bản mobile — 05/12/2026

Kiểm tra trên điện thoại thật với BE đang chạy local. Danh sách theo thứ tự ưu tiên.

| # | Việc | Bắt buộc cho | Mức |
|---|------|--------------|-----|
| 2 | Đưa API ra internet qua HTTPS cố định | APK demo, CH Play | Cao |
| 3 | Thông báo "có kết quả" chưa lưu `attemptId` | Trải nghiệm | Trung bình |
| 4 | Trang Chính sách bảo mật `/privacy` có nội dung thật | CH Play | Cao khi nộp Play |
| 5 | Kiểm tra trang xóa tài khoản `/account/delete` sau khi deploy | CH Play | Cao khi nộp Play |
| 6 | Commit dòng `ACCESS_KEY_CODE_SECRET` trong `docker-compose.yml` (đã sửa local) | Kích hoạt mã khi chạy Docker | Cao |
| 7 | Câu thông báo kích hoạt gói nói "gói vừa mua" khi người dùng nhập mã | Trải nghiệm | Thấp |

---

## 2. Đưa API ra internet qua HTTPS

- Bản release của app chỉ nhận địa chỉ API dạng `https://...`, chỉ gồm gốc, không đường dẫn, không query.
- Địa chỉ được gắn cứng vào APK lúc build, nên phải **cố định**. Không dùng tên miền tạm của cloudflared hay ngrok vì mỗi lần chạy lại đổi địa chỉ.
- Cách làm:
  - Deploy lên VPS có domain và SSL (`Caddyfile` và `docker-compose.prod.yml` đã có sẵn); hoặc
  - Trong lúc demo: chạy ngrok với tên miền tĩnh miễn phí, trỏ vào api-gateway cổng 8080.
- Gửi lại cho mobile địa chỉ HTTPS cố định để điền vào `EXPO_PUBLIC_API_BASE_URL` (profile `preview` và `production` trong `eas.json`).

---

## 3. Thông báo "có kết quả bài làm" chưa lưu mã bài làm

- File: `services/notification-service/src/main/java/com/ieltspath/notification/application/RecordAssessmentResultReadyUseCase.java`, khoảng dòng 44.
- Sự kiện `assessment.result-ready` đã có sẵn `attemptId`, `resultId`, `assessmentType`. Nhưng khi tạo `Notification`, tham số `data` đang truyền `null`.
- Vì vậy `GET /api/notifications` trả về `data: null` cho loại thông báo này.
- Hậu quả: bấm vào thông báo thì app chỉ mở được danh sách, không mở thẳng bài vừa có kết quả.
- Cần sửa:
  - Lưu `new NotificationData(null, data.assessmentType(), data.resultId(), data.attemptId())` thay cho `null`.
  - Thông báo đẩy FCM gửi kèm `attemptId` trong phần data.
- Mobile đã đọc sẵn `data.attemptId`, không cần đổi gì thêm.

---

## 4. Trang Chính sách bảo mật

- Route web `/privacy` hiện chỉ là trang tạm (`RouteStatusPage`), chưa có nội dung.
- CH Play bắt buộc có một URL chính sách công khai. Nội dung tối thiểu:
  - Dữ liệu thu thập: email, họ tên, số điện thoại, ảnh đại diện, bài viết Writing, bản ghi âm Speaking, token thông báo đẩy, thông tin thiết bị đăng nhập.
  - Mục đích sử dụng và bên thứ ba nhận dữ liệu: dịch vụ chấm AI, Supabase storage, Firebase Cloud Messaging, Google Sign-In.
  - Thời gian lưu và cách yêu cầu xóa (dẫn tới mục 5).
  - Email liên hệ.

---

## 5. Trang yêu cầu xóa tài khoản

- Web đã có `/account/delete`, không yêu cầu đăng nhập trước. Đạt yêu cầu của CH Play.
- Sau khi deploy, kiểm tra:
  - Mở được link công khai `https://<domain>/account/delete`.
  - Người chưa đăng nhập vẫn gửi được yêu cầu xóa.

---

## 6. Access-service không nhận khóa mã hóa mã kích hoạt khi chạy Docker

- `docker-compose.yml` không truyền `ACCESS_KEY_CODE_SECRET` vào container access-service, dù `.env` có biến này.
- Hậu quả: tạo đợt mã, xem mã, phát mã đều trả `503 KEY_CODE_CIPHER_UNAVAILABLE`.
- Đã sửa trên máy local: thêm `ACCESS_KEY_CODE_SECRET: "${ACCESS_KEY_CODE_SECRET}"` vào `environment` của access-service. BE cần review và commit dòng này.
- Bản production không bị lỗi này vì đọc biến từ `access-service.env`; chỉ cần chắc file đó có biến.
- Đã kiểm tra sau khi sửa (05/12): phát mã Premium 30 ngày → nhập trên app → kích hoạt thành công. App hiện 30 ngày Premium và 4 lượt giáo viên chấm, thông báo trong app và thông báo đẩy đều đến, đề Premium mở khóa.
- Lưu ý nghiệp vụ: mã mới tạo ở trạng thái `READY` không kích hoạt được (`KeyNotIssuedException`); phải được phát (`ISSUED`) qua sale hoặc `POST /api/access/manager/issue`. Người test nên dùng đúng luồng này.

---

## 7. Câu thông báo khi kích hoạt gói

- Thông báo đẩy hiện "Gói học đã được kích hoạt — Bạn đã có quyền truy cập nội dung của gói vừa mua."
- Người học nhập mã kích hoạt (không mua trong app), nên chữ "vừa mua" dễ gây hiểu nhầm. Gợi ý: "Bạn đã có quyền truy cập nội dung của gói vừa kích hoạt."

---

