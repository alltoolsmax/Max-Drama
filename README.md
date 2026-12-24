<p align="center"><img src="docs/max-drama-logo.png" width="220" alt="Max Drama"></p>

# Max Drama

Ứng dụng xem phim ngắn trên máy tính, giao diện tiếng Việt.

## Tải về

**[Tải Max Drama cho Windows (zip)](https://github.com/alltoolsmax/Max-Drama/releases/latest/download/Max-Drama.zip)**: luôn là bản mới nhất, giải nén rồi chạy `Max Drama.exe`.

Hoặc vào [trang phát hành](https://github.com/alltoolsmax/Max-Drama/releases/latest):

- **`…-win-x64-setup.exe`**: bản cài đặt, tự kiểm tra và cập nhật bản mới ngay trong app.
- **`…-win-x64.zip`**: bản không cần cài, giải nén rồi chạy `Max Drama.exe`.

Dành cho Windows 10/11 64-bit. App chưa có chữ ký số nên Windows có thể hiện cảnh báo khi mở lần đầu.

## Có gì

- Bảng phim hot, phim mới, tìm kiếm và danh mục, lấy trực tuyến.
- Nhớ tập đang xem, lịch sử xem và kho phim lưu ngay trên máy.
- Xem được mà không cần đăng nhập.
- Đăng nhập bằng Zalo: mở mục Tài khoản, bấm nút Zalo rồi quét mã QR bằng điện thoại (không bắt buộc). Máy chủ chỉ lưu mã tài khoản, tên và ảnh đại diện Zalo.
- Đếm máy đang dùng: lúc mở và mỗi 30 phút, app gửi về máy chủ Max Drama mã máy đã băm, hệ điều hành và phiên bản. Không gửi phim đã xem hay tài khoản.
- Tiếng Việt, tiếng Anh, tiếng Trung.

## Tự build

```
npm ci
node scripts/setup-ffmpeg.js
npm run setup:software
npm run build
```

## Nguồn gốc và giấy phép

Max Drama là **bản sửa đổi** của [hongguo-drama](https://github.com/jackotom/hongguo-drama) (jackotom, bản 10.2.8), dự án này lại dựa trên [hongguo-downloader](https://github.com/327044572/hongguo-downloader). Danh sách người đóng góp gốc ở [CONTRIBUTORS.md](CONTRIBUTORS.md), các thay đổi ở [NOTICE](NOTICE).

Phát hành theo [GNU GPL v3.0](LICENSE).

App không lưu trữ phim và không liên kết với các nền tảng phim. Nội dung thuộc về chủ sở hữu của nó; app chỉ dành cho việc xem cá nhân.
