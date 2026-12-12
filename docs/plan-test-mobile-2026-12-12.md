# Kế hoạch test mobile IELTSPath – 12/12/2026

- Trạng thái: **đã duyệt ngày 12/12/2026**. Chỉ làm unit test và checklist test tay; **không làm E2E tự động**.
- Phạm vi: app `mobile` (Expo SDK 58, React Native 0.88). Dựa trên `origin/main` `ce70483`.

## 1. Mobile test gì khi dùng chung backend với web

Backend đã có unit test, integration test (Report 5.2) và system test qua web (Report 5.3). Test mobile **không kiểm lại nghiệp vụ** của backend. Nó chỉ kiểm những gì app có thể làm sai dù backend đúng:

- gọi API đúng đường dẫn và tham số;
- kiểm tra dữ liệu nhập và đổi lỗi thành câu tiếng Việt;
- lưu phiên đăng nhập và cài đặt;
- chống gửi hai lần;
- đồng hồ theo giờ server;
- chuẩn bị ảnh để tải lên;
- những gì chỉ có trên thiết bị (làm bằng test tay).

## 2. Vì sao không làm E2E tự động

- Muốn chạy E2E phải cài Android SDK và Maestro, build dev mới, có điện thoại hoặc emulator; E2E cũng không chạy được trong CI.
- Luồng người dùng trên máy thật đã được test tay trong `docs/qa-report-2026-12-11.md` (Redmi 9).
- Lỗi riêng của mobile phần lớn nằm ở logic, và Vitest kiểm được phần đó mà không cần thêm gói.

## 3. Hiện trạng

- Vitest, môi trường node: 52 file, 381 test, chạy trong CI.
- Không có test render màn hình. Đợt này không thêm, vì cần thêm gói và cấu hình Jest.

## 4. Unit test cần viết (Vitest, không thêm gói)

| ID | File | Kiểm gì | Ưu tiên |
|---|---|---|---|
| UT-01 | `tests/auth-schemas.test.ts` | Form đăng nhập, đăng ký, quên và đặt lại mật khẩu: ô trống, email sai, số điện thoại, nhập lại không khớp; mật khẩu 8 ký tự đến 72 byte (chữ có dấu tính nhiều byte); câu cho lỗi `WEAK_PASSWORD` | Cao |
| UT-02 | `tests/form-errors.test.ts` | Lỗi từng ô do backend trả về được gắn đúng ô của form; lỗi lạ dùng câu chung | Cao |
| UT-03 | `tests/token-storage.test.ts` | Lưu phiên thành một khóa; đọc phiên kiểu cũ (hai khóa); dữ liệu hỏng thì coi như chưa đăng nhập và lần sau đọc lại; lưu lỗi vẫn giữ phiên trong bộ nhớ; đăng xuất xóa mọi khóa | Cao |
| UT-04 | `tests/single-flight.test.ts` | Bấm đúp chỉ chạy một lần; xong hoặc lỗi thì bấm được lại | Cao |
| UT-05 | `tests/game-api.test.ts` | Đường dẫn và nội dung gửi của các API game: mã hóa id phòng và trận, mã phòng, lượt đoán, gợi ý, Rocket | Cao |
| UT-06 | `tests/countdown.test.ts` | Số giây còn lại theo giờ server, làm tròn lên, không âm, không có mốc thì null; chỉ bật đồng hồ khi có mốc | Trung bình |
| UT-07 | `tests/flashcards-study.test.ts` | Chỉ ôn thẻ đang hoạt động; mặt sau ghép IPA, nghĩa và câu ví dụ; tải trang tiếp chỉ khi còn thẻ | Trung bình |
| UT-08 | `tests/app-settings.test.ts` | Giá trị mặc định; bỏ khóa lạ và giá trị sai; dữ liệu hỏng thì về mặc định; cập nhật được lưu và báo người nghe; lưu lỗi vẫn giữ trong phiên | Trung bình |
| UT-09 | `tests/image-upload-form.test.ts` | Ảnh trên điện thoại được thu nhỏ, đổi sang JPEG và đổi đuôi `.jpg`; trên web đọc ảnh lỗi thì báo câu tiếng Việt | Thấp |
| UT-10 | `tests/dates.test.ts` | Ngày và giờ hiển thị kiểu Việt Nam; giá trị rỗng hoặc sai thì trả chuỗi rỗng | Thấp |
| UT-11 | `tests/dates.test.ts` (chung file với UT-10) | Mã yêu cầu đúng dạng UUID v4 và không trùng | Thấp |

## 5. Test tay trên máy thật

Những phần sau không kiểm được bằng unit test. Test tay rồi ghi vào báo cáo QA mới theo mẫu `docs/qa-report-2026-12-11.md`.

- Đăng nhập Google; push/FCM (cần bản build release).
- Ghi âm Speaking và phát audio nền khi tắt màn hình.
- Bàn phím tiếng Việt (Gboard Telex, Laban Key) ở ô email, mật khẩu, đáp án và Wordly.
- Nút Back Android khi đang làm bài; mất mạng rồi Thử lại.
- Phòng Wordly hoặc Rocket nhiều người, gợi ý Wordly, hết giờ.
- Cỡ chữ Lớn, màn nhỏ, giao diện sáng và tối.

## 6. Tiêu chí xong

- Tất cả test mới đều qua; `npm run typecheck`, `npm test` và `npm run lint` sạch.
- Không sửa code ứng dụng, không thêm gói.
- Code lệch với backend hoặc web phát hiện khi viết test thì ghi lại ở mục 7, không sửa trong đợt này.

## 7. Điểm lệch phát hiện khi viết test

- `gameApi.wordFilters()` chưa gửi `gameType=WORDLY`, nên Wordly trên mobile vẫn hiện số từ của mọi độ dài. Backend PR #368 đã nhận tham số này.
- `normalizeWordlyGuess` bỏ hẳn chữ `đ` thay vì đổi thành `D` (web đổi `đ` thành `D`). Ví dụ gõ "đi" ra "I".
