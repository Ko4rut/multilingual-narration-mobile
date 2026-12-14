# QR Scan — resolve POI audio

## Cấu trúc

- `components/QrScanScreen.tsx`: điều phối camera, loading, lỗi và chuyển sang chi tiết POI.
- `components/QrScanViewfinder.tsx`: CameraView; giữ nguyên logic scanner/animation.
- `hooks/useQrScan.ts`: xin quyền camera, khóa quét lặp và mở khóa khi quét lại.
- `hooks/useQrResolution.ts`: gọi service, quản lý request/AbortController và React state.
- `../poi-detail/hooks/useAudioPlayback.ts`: hook phát audio thuộc POI Detail và được QR tái sử dụng.
- `../poi-detail/components/NarrationAudioPlayer.tsx`: UI player MP3 của POI Detail, gồm loading/error, pause/resume/replay và thời gian.
- `../poi-detail/components/QrAudioPlayer.tsx`: wrapper POI Detail bổ sung listening analytics riêng cho lượt quét QR.
- `../poi-detail/services/qr-listening.api.ts`: gửi listening event sau khi audio từ lượt quét QR thực sự bắt đầu phát.
- `services/qr-scan.api.ts`: gửi request HTTP, kiểm tra JSON, chuẩn hóa audio URL.
- `types/qr-scan.types.ts`: request/response từ backend và type cho UI.

## Luồng

1. Camera đọc nội dung QR, ví dụ định dạng `mnr://pois/poi-010126-a1b2c3d4`.
2. `useQrScan` khóa scanner và chuyển chuỗi QR tới `useQrResolution`.
3. Service gọi `POST /api/v1/pois/qr/resolve` với `qr_code` và `language_code` đang chọn trên Mobile.
4. Backend tìm POI đang `ACTIVE`, narration `PUBLISHED` có MP3 hợp lệ.
5. App chuyển sang trang chi tiết POI và truyền mã QR làm nguồn điều hướng.
6. Trang chi tiết tải narration đã publish và player tự phát sau khi tải thành công.
7. Khi quay lại tab QR, scanner đã được reset để sẵn sàng quét mã tiếp theo.

**Listening analytics:** Khi player xác nhận `status.playing`, app gửi `POST /api/v1/listening/qr-scans` với ID sự kiện `listen-ddmmyy-xxxxxxxx`, `installation_id` được lưu trên thiết bị, mã QR và `poi_content_id` đã resolve. Một lượt QR tạo một listening session; tạm dừng/tiếp tục không tạo lượt mới, còn bấm "Phát lại" sẽ tạo một phiên mới. Việc ghi thất bại chỉ cảnh báo trong Metro, không ngắt audio; chưa có offline retry queue. Dashboard đọc tổng lượt nghe từ database, nên cần làm mới trang Dashboard để thấy giá trị mới.

## Chạy trên điện thoại

1. Tạo file `.env` tại root project và đặt
   `EXPO_PUBLIC_API_BASE_URL=http://192.168.1.10:8000`, hoặc nhập địa chỉ
   laptop tại **Settings > API Settings for Demo**. Địa chỉ lưu trong Settings
   được ưu tiên hơn biến môi trường và vẫn còn sau khi mở lại ứng dụng.
2. Thay `192.168.1.10` bằng IP LAN thực tế của máy chạy backend; điện thoại và máy tính cùng Wi-Fi.
3. Chạy backend lắng nghe trên `0.0.0.0:8000` và bảo đảm firewall cho phép truy cập.
4. Khởi động lại Expo Metro sau khi thay biến môi trường.
5. Cài dependencies bằng `npm ci`, rebuild Android/iOS development client vì `expo-audio` có native module, sau đó mở tab QR Scan và hướng camera vào QR của POI.
6. Trên thiết bị thật, bảo đảm `audio_url` sau normalize truy cập được qua IP LAN hoặc HTTPS; không dùng `localhost`.

Khi backend dev trả `audio_url` ở `http://localhost:8000`, service sẽ thay phần host bằng API Base URL chỉ trong môi trường truy cập bằng IP/host ngoài localhost. Production nên dùng URL HTTPS thật của backend/CDN.

### Kịch bản kiểm thử

Chạy kiểm thử service QR từ thư mục gốc với Node.js 24 và dependencies đã cài.

```bash
node --test scripts/test-qr-resolve.mjs
```

- Quét mã QR tải từ Web Admin cho một POI đang `ACTIVE` có audio published.
- QR không tồn tại: hiển thị lỗi và nút quét lại.
- Không có mạng: resolve POI và narration từ package offline đúng API origin; dùng chung quy tắc với Explore/Auto Narration, ưu tiên ngôn ngữ đang chọn rồi English.
- Đóng màn hình khi request đang chạy: hủy request và không set state sau unmount.
- Đổi ngôn ngữ trên Mobile rồi quét lại cùng mã. Nếu POI có audio published cho ngôn ngữ vừa chọn, app phát bản thuyết minh tương ứng.

#### Checklist thủ công trên điện thoại

Dùng app Mobile và Web Admin kết nối cùng backend test với database riêng. Chuẩn bị một POI đang `ACTIVE` có bản thuyết minh `PUBLISHED` kèm MP3 cho ngôn ngữ đang chọn trên Mobile.

1. **Quyền camera và quét lại.** Mở tab QR Scan khi app chưa có quyền camera, từ chối quyền và kiểm tra màn hình hiện lời nhắc cấp quyền. Cấp quyền để mở camera, rồi giữ một mã QR không hợp lệ trước ống kính trong lúc app xử lý. Kiểm tra mỗi lần quét chỉ gửi một yêu cầu resolve. Khi báo lỗi, bấm **Quét lại** và kiểm tra camera nhận được mã tiếp theo.
2. **QR từ Web đến Mobile.** Trong **POI Management**, mở chi tiết POI test và dùng **Download QR code** để tải PNG. Mở ảnh trên màn hình khác, dùng Mobile quét và kiểm tra app mở đúng POI rồi phát bản thuyết minh của ngôn ngữ đã chọn.
3. **Ghi nhận lượt nghe.** Thực hiện lại lượt quét khi Mobile đang chạy bản dev có Metro. Kiểm tra log `[QR LISTENING] saved` xuất hiện một lần sau khi audio bắt đầu phát. Tạm dừng rồi tiếp tục để xác nhận không có log lưu lượt mới. Bấm **Phát lại** và kiểm tra log lưu xuất hiện với một ID mới.
