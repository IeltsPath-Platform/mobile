# IELTSPath Mobile

Ứng dụng luyện thi IELTS trên điện thoại, viết bằng React Native (Expo SDK 58, Expo Router). Backend và web nằm ở các thư mục cùng cấp (`backend`, `frontend`).

> **Hai cách mở app:**
> - **Development build (khuyên dùng):** cài file APK IELTSPath gửi kèm, có đủ mọi tính năng, kể cả đăng nhập Google và thông báo đẩy.
> - **Expo Go:** không cần cài APK, nhưng không có đăng nhập Google và thông báo đẩy. Xem mục [Chạy bằng Expo Go](#chạy-bằng-expo-go-không-có-đăng-nhập-google).

## Yêu cầu

- Node.js 20 trở lên, Docker Desktop.
- Điện thoại Android, cài file APK IELTSPath gửi kèm (package `com.doan.ieltsmobile`) hoặc Expo Go. App đã được kiểm thử trên Android bằng development build; iOS dùng Expo Go hoặc tự build trên macOS/EAS.
- Điện thoại và máy tính cùng một mạng Wi-Fi, hoặc nối bằng adb (xem bên dưới).

## Chạy app (development build)

1. **Chạy backend** (chi tiết và biến môi trường trong `backend/docs/local-development.md`):

   ```powershell
   cd backend
   docker compose up -d --build
   ```

   Chờ tới khi các service ở trạng thái `healthy`.

2. **Cài app** lên điện thoại: mở file APK gửi kèm và cho phép cài đặt.

3. **Chạy Metro** trong thư mục mobile:

   ```powershell
   cd mobile
   npm ci
   npm start
   ```

   `npm ci` tự tạo `.env` từ `.env.example` nếu chưa có. `npm start` kiểm tra backend, chọn địa chỉ LAN của máy tính, mở cầu nối tới API Gateway (cổng 8080) rồi khởi động Metro (cổng 8081).

4. **Mở app IELTSPath** trên điện thoại. Màn hình đầu liệt kê server Metro đang chạy trong cùng Wi-Fi, bấm vào để tải app. Nếu không thấy, nhập tay `http://<IP-máy-tính>:8081`. Có thể quét mã QR trong terminal bằng camera rồi chọn mở bằng IELTSPath, tùy máy camera có mở thẳng link hay không.

`npm run backend:check` chỉ kiểm tra gateway và trạng thái các container Docker, không khởi động lại gì.

## Chạy bằng Expo Go (không có đăng nhập Google)

Dùng khi không muốn cài file APK. Các bước backend và `npm ci` giống phần trên, chỉ khác lệnh chạy Metro và app dùng để mở:

1. Cài **Expo Go** từ CH Play (hoặc App Store trên iPhone). Expo Go phải hỗ trợ **SDK 58**; nếu bản trên cửa hàng không khớp, tải đúng bản tại https://expo.dev/go.
2. Chạy Metro ở chế độ Expo Go:

   ```powershell
   cd mobile
   npm start -- --go
   ```

   Đang chạy `npm start` bình thường thì có thể bấm phím `s` trong terminal để chuyển sang Expo Go.
3. Mở Expo Go, quét mã QR trong terminal (điện thoại cùng Wi-Fi với máy tính).

Khác biệt so với development build:

- **Không có nút đăng nhập Google**: app tự ẩn nút này vì Expo Go không chứa module Google Sign-In. Đăng nhập và đăng ký bằng email vẫn dùng bình thường; tài khoản demo trong `backend/docs/local-development.md` đều đăng nhập bằng email.
- **Không có thông báo đẩy** (Expo Go trên Android không hỗ trợ từ SDK 53). Danh sách thông báo trong tab Thông báo vẫn hoạt động.
- Các tính năng còn lại (4 kỹ năng, ghi âm Speaking, Thẻ ghi nhớ, Wordly, Rocket, Hồ sơ) dùng như bản development build.

## Kết nối qua adb (USB hoặc gỡ lỗi không dây)

Khi điện thoại khác mạng với máy tính hoặc Wi-Fi chặn kết nối giữa các thiết bị, chuyển tiếp cổng qua adb rồi mở app với địa chỉ `http://localhost:8081`:

```powershell
adb reverse tcp:8081 tcp:8081
adb reverse tcp:8080 tcp:8080
```

**Sự cố thường gặp:** app vừa mở đã báo "Application Error" hoặc màn hình trắng. Nguyên nhân thường là adb kết nối lại (nhất là gỡ lỗi không dây) làm mất chuyển tiếp cổng, trong khi app vẫn nhớ địa chỉ `localhost:8081`. Chạy lại hai lệnh trên, tắt hẳn app (`adb shell am force-stop com.doan.ieltsmobile`) rồi mở lại.

## Cấu hình API (`.env`)

Dùng cùng Wi-Fi thì thường không cần sửa gì.

- `EXPO_PUBLIC_API_BASE_URL`: địa chỉ API, tùy chọn. Để trống để tự nhận địa chỉ LAN. Máy ảo Android dùng `http://10.0.2.2:8080`.
- `EXPO_PUBLIC_API_PORT`: cổng gateway, mặc định `8080`.
- `MOBILE_LAN_HOST`: địa chỉ IPv4 Wi-Fi/Ethernet của máy tính, chỉ đặt khi script chọn nhầm card mạng (script ưu tiên Wi-Fi, rồi Ethernet, bỏ qua card ảo).
- `EXPO_PUBLIC_AUTH_ENABLED`: bật xác thực với backend, mặc định `true`.
- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`: Web OAuth client ID dùng để lấy Google ID token; phải có trong `GOOGLE_CLIENT_IDS` của backend. Để trống thì vẫn đăng nhập bằng email được.
- `EXPO_PUBLIC_WEB_APP_URL`: địa chỉ web học viên, tùy chọn. Các liên kết sang web (chính sách quyền riêng tư, lộ trình học) mở ở đó; để trống thì ẩn.
- `EXPO_PUBLIC_HIDE_IOS_KEY_ACTIVATION`: đặt `true` khi build cho App Store để ẩn ô nhập mã kích hoạt trên iOS.

Để chạy Metro qua tunnel từ xa, đặt `EXPO_PUBLIC_API_BASE_URL` là một địa chỉ HTTPS rồi chạy `npm run start:remote`. Không dùng host tunnel của Expo làm địa chỉ API.

## Tự build bản development build

Chỉ cần khi không có file APK gửi kèm hoặc khi đổi phần native (plugin, quyền trong `app.json`).

```powershell
npx expo prebuild --platform android
cd android
.\gradlew assembleDebug
```

Cần Android SDK (đặt `ANDROID_HOME`) và file `google-services.json` của Firebase project ở thư mục mobile. File này là cấu hình riêng nên không có trong mã nguồn. APK nằm ở `android/app/build/outputs/apk/debug/app-debug.apk`. Bản build trên EAS dùng profile `development` trong `eas.json`.

## Bản APK thử nghiệm và cập nhật qua mạng (EAS Update)

APK cho nhóm và giáo viên dùng profile `preview`: `npx eas-cli build -p android --profile preview`. App có `expo-updates`, nên sau khi sửa code JS/TS không cần build lại:

```bash
npm run update:preview -- --message "Mô tả thay đổi"
```

App tải bản mới khi mở (và khi quay lại app sau hơn 10 phút). Tải xong, nếu học viên đang ở một tab chính, app hỏi "Đã có bản mới": tải lại ngay hoặc để lần mở sau. Hộp thoại không hiện trong lúc làm bài. Bản cập nhật chỉ đến được APK có cùng `runtimeVersion` (chính sách `fingerprint`): thêm hoặc nâng thư viện native, đổi plugin, quyền hay cấu hình native trong `app.json` thì phải build APK mới. Biến `EXPO_PUBLIC_*` của bản cập nhật lấy từ biến môi trường EAS `preview`/`production`, không phải từ `build.env` trong `eas.json`; đổi địa chỉ API thì sửa cả hai nơi.

## Kiểm tra

```powershell
npm run typecheck
npm run lint
npm test
npx expo install --check
```

## Tính năng

Thanh tab gồm Hôm nay, Thẻ ghi nhớ, Trò chơi, Thông báo và Hồ sơ.

- **Hôm nay**: trang luyện IELTS, gồm bài đang làm dở, 4 kỹ năng kèm kết quả gần nhất, luyện nhanh theo từng phần, bài đang chờ chấm, mẹo mỗi ngày và bài kiểm tra trình độ.
- **Listening**: phát từng section, có điều khiển khi luyện tập, chỉ nghe một lần ở chế độ thi.
- **Reading**: bài đọc toàn màn hình, câu hỏi trong bảng kéo lên xuống. Nhấn giữ một từ để mở menu (Tô sáng, Ghi chú, Dịch); chạm thêm từ để kéo vùng chọn qua cả đoạn; chạm vào phần tô sáng để xóa. Dịch hiện nghĩa và lưu từ vào sổ Thẻ ghi nhớ.
- **Writing**: chế độ luyện tập (theo phần, hướng dẫn, bài mẫu, từ điển) và chế độ thi (đếm giờ); chấm bằng AI hoặc giáo viên (gói Premium), xem bài đã chấm có đánh dấu lỗi.
- **Speaking**: đọc câu hỏi thành tiếng, ghi âm WAV 16 kHz, lưu trên máy tới khi gửi; xem điểm AI, phát âm theo từng từ và âm, hoặc nhận xét của giáo viên.
- Kết quả, phần giải thích, lịch sử bài làm và trạng thái chấm của giáo viên khớp với web.
- **Thẻ ghi nhớ**: bộ thẻ (tạo, sửa, thêm thẻ), sổ từ vựng lưu từ khi đọc, học thẻ và theo dõi tiến độ.
- **Trò chơi**: Wordly và Rocket, gồm tạo phòng, phòng chờ nhiều người, chơi đồng bộ qua server, gợi ý, xếp hạng và kết quả trận.
- **Thông báo**: hộp thư phân trang theo ngày, lọc chưa đọc, huy hiệu, đánh dấu đã đọc tất cả, xóa thông báo đã đọc, cài đặt thông báo và email. Chạm thông báo chấm bài để mở bài đã chấm, thông báo Premium để mở hồ sơ.
- **Hồ sơ**: thông tin tài khoản, ví điểm, gói Premium và lượt giáo viên chấm, kích hoạt mã, xác minh email, đổi mật khẩu, các phiên đăng nhập và xóa tài khoản.

Mobile không có phần học theo khóa học, thi thử và cộng đồng; các phần này nằm trên web.

Văn bản xin quyền micro nằm trong plugin `expo-audio` của `app.json`; đổi văn bản này thì phải build lại development build.
