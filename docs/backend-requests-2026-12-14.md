# Yêu cầu kiểm tra phía backend để phát hành bản mobile – 14/12/2026

Mobile sẽ build APK (`eas.json`, profile `preview`) trỏ vào `https://api.ieltspath.site` và web `https://app.ieltspath.site` để nhóm cài thử trên điện thoại. Chưa đưa lên Google Play. Các mục dưới cần BE kiểm tra trên server production.

## Bắt buộc

### 1. Thông báo đẩy (FCM) không được bật trên production
Trong `infra/config-server/config-repo/notification-service.yaml`, hai cờ push mặc định là `false`. Bản local bật được nhờ `.env` local, nhưng pipeline production không truyền chúng:
- `scripts/production/render-env.py` chỉ ghi mail và `FRONTEND_ORIGIN` vào `notification-service.env`; không có `NOTIFICATION_PUSH_ENQUEUE_ENABLED`, `NOTIFICATION_PUSH_WORKER_ENABLED`, `FIREBASE_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS` (thêm vào JSON production cũng không được chép sang).
- `docker-compose.prod.yml` đặt `volumes: !reset []` cho `notification-service`, nên không có file service-account Firebase trong container.

Cần sửa pipeline production:
- `render-env.py`: cho `notification` nhận các khóa push từ JSON production (`NOTIFICATION_PUSH_ENQUEUE_ENABLED`, `NOTIFICATION_PUSH_WORKER_ENABLED`, `FIREBASE_PROJECT_ID=ieltspath-dev`) và đặt `GOOGLE_APPLICATION_CREDENTIALS` tới đường dẫn file trong container khi push bật; thêm test trong `test-production.py`.
- `docker-compose.prod.yml`: mount read-only file service-account của project Firebase `ieltspath-dev` (số `257339644784`; từ 14/12 cả bản debug lẫn APK EAS đều dùng project này) vào `notification-service` (file nằm trên VPS, quyền 600, không vào git).
- Deploy lại `notification-service`.

Cách kiểm: đăng nhập app bản release, cho phép thông báo, rồi tạo một sự kiện có thông báo (ví dụ giáo viên chấm xong một bài). Xem log notification-service không có lỗi FCM và điện thoại nhận được push.

### 2. Đăng nhập Google

**CẦN LÀM NGAY (14/12, 22:10):** đã tạo Android OAuth client cho APK; Google trả token cho app nhưng server production từ chối (`401 GOOGLE_ID_TOKEN_INVALID`). Lý do: `NimbusGoogleIdTokenVerifier.validateGoogleClaims` bắt buộc claim `azp` nằm trong `GOOGLE_CLIENT_IDS`. Với đăng nhập native Android, `azp` là **client ID Android**, mà production chỉ có web client. Local `.env` thì có cả client Android debug nên bản debug chạy được.
Sửa: đặt `GOOGLE_CLIENT_IDS` của user-service trên production (trong secret `PRODUCTION_CONFIG_JSON`) thành, không có dấu cách:
```
150529937334-3bpac7q21c1m1og3aaj7ia8d40mkj3ec.apps.googleusercontent.com,150529937334-6thr39esa39rq8s93546us4kltkg2t5a.apps.googleusercontent.com,150529937334-ovt71r9iu20v94m7v5qlcncdphvrunie.apps.googleusercontent.com
```
(web, Android release `DE:26…`, Android debug `5E:8F…`), rồi deploy lại user-service. Không cần build lại app.

- `GOOGLE_CLIENT_IDS` của user-service trên production phải chứa web client ID mà app dùng: `150529937334-3bpac7q21c1m1og3aaj7ia8d40mkj3ec.apps.googleusercontent.com`. (14/12: `POST /auth/google` với token giả trả `401 GOOGLE_ID_TOKEN_INVALID`, không phải `503`, nên biến đã được đặt; chỉ cần xác nhận có đúng ID trên.)
- Trong Google Cloud (project chứa client ID trên), phải có OAuth client loại **Android** với package `com.doan.ieltsmobile` và SHA-1 của key ký bản release (EAS):
  `DE:26:3B:D7:F0:B6:69:B4:46:43:82:20:2F:EA:28:45:87:FA:14:E2`

Cách kiểm: bấm "Đăng nhập bằng Google" trên bản APK release; thành công là vào được app, lỗi là hộp chọn tài khoản đóng lại hoặc báo lỗi.

**Lỗi đọc được trên máy thật (14/12, APK preview):** Google Play Services trả về
`Android clients and Web clients (server client ID) must be in the same project.`
Nghĩa là đã có Android client cho cặp `com.doan.ieltsmobile` + SHA-1 trên, nhưng client đó nằm ở **project khác** với web client `150529937334-…`. Kiểm tra ngày 14/12: project IELTSPaths (`150529937334`) chỉ có Android client cho SHA-1 debug `5E:8F…`.
Cách sửa:
1. (Chỉ khi bước 2 báo "already in use") tìm và gỡ SHA-1 `DE:26…` ở project đang giữ nó.
2. Tạo Android OAuth client với package `com.doan.ieltsmobile` và SHA-1 `DE:26…` trong **project `150529937334`**, tức cùng project với web client. Nếu Google báo cặp package + SHA-1 đã được dùng thì làm bước 1 rồi tạo lại.
3. Đợi vài phút rồi thử lại. App không cần build lại.

Lưu ý: từ 14/12, biến `GOOGLE_SERVICES_JSON` trên EAS (development/preview/production) đã đổi sang `ieltspath-dev`, nên mọi bản build và bản debug dùng chung một project Firebase. Project `ieltspathh` không còn dùng.

### 3. Bản đang chạy trên production
Xác nhận production đã chạy `main` mới nhất (`ba9986f0`, PR #381, 14/12). Mobile phụ thuộc các thay đổi trong bản này:
- `study-sessions` và `quests` hết lỗi 500 (`45d05edf`).
- Thông báo "Kết quả bài thi đã sẵn sàng" có `subjectType` và `attemptId` (app mở thẳng kết quả).
- Kết quả kiểm tra trình độ có trường `examiner` và hai API nghe lại `placement-result/recordings/{index}/url`, `placement-result/model-answers/{index}/url`.
- Lượt giáo viên chấm theo ngày và lượt thưởng (PR #367, #371), lọc độ dài từ Wordly.

### Cách cho mobile xem cấu hình mà không lộ secret
Chạy trên VPS (thư mục `/opt/ieltspath/current`), chỉ gửi kết quả các lệnh này; không gửi `compose config`, `docker inspect` hay nội dung file env:
```bash
cat /opt/ieltspath/RELEASE                                   # bản đang chạy
python3 scripts/production/compose.py ps                      # service nào đang chạy
# Push: chỉ in tên biến và giá trị cờ, không in credential
python3 scripts/production/compose.py exec notification-service sh -c 'env | grep -E "^(NOTIFICATION_PUSH_|FIREBASE_PROJECT_ID)" ; [ -n "$GOOGLE_APPLICATION_CREDENTIALS" ] && [ -f "$GOOGLE_APPLICATION_CREDENTIALS" ] && echo "credential file: co" || echo "credential file: khong"'
# Google: client ID là thông tin công khai
python3 scripts/production/compose.py exec user-service printenv GOOGLE_CLIENT_IDS
# Log push gần đây
python3 scripts/production/compose.py logs --since 24h notification-service | grep -iE "fcm|firebase|push" | tail -20
```
Google Cloud: chụp màn hình trang Credentials, phần OAuth client Android (package và SHA-1), không cần chụp client secret.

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
