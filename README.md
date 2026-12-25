# QL DCAT

Khung ứng dụng quản lý dụng cụ an toàn gồm SPA tĩnh, Apps Script Web App và Google Sheets/Drive. Frontend dùng JavaScript ES modules và Vite; backend dùng cú pháp V8 của Apps Script, không dùng module import/export. `backend/Schema.js` định nghĩa tên sheet và cột, chưa chứa dữ liệu.

## Chạy ứng dụng

```sh
npm install
npm run dev
npm test
npm run build
npm run preview
```

Sao chép `.env.example` thành `.env` rồi đặt `VITE_API_URL` là URL Web App và `VITE_GOOGLE_CLIENT_ID` là OAuth client ID khi cần. Để build GitHub Pages, khai báo hai giá trị tương ứng trong Actions Variables.

## Khởi tạo backend

Tạo Google Spreadsheet đích, sao chép ID vào Script Property `SPREADSHEET_ID`; khai báo thêm `DRIVE_ROOT_ID` và `GOOGLE_CLIENT_ID` trong Script Properties để dành cho các tích hợp Drive/xác thực. Mở Apps Script, chép các tệp trong `backend/` vào project, chạy thủ công `setupSchema()` để tạo các sheet còn thiếu. Hàm giữ nguyên dữ liệu hiện có và đóng băng hàng tiêu đề.

Triển khai Apps Script dưới dạng Web App, thực thi bằng tài khoản triển khai và cấp quyền truy cập phù hợp với manifest. Có thể dùng `backend/.clasp.json.example` làm mẫu cấu hình clasp: thay `<SCRIPT_ID>` bằng ID project rồi lưu thành `.clasp.json` trong thư mục backend. Từ thư mục `backend/`, chạy `clasp push` và triển khai phiên bản Web App trong Apps Script.

## Kiểm thử

```sh
npm test        # kiểm thử đơn vị (vitest)
npm run e2e     # kiểm thử đầu cuối Playwright trên bản build có CSP (máy tính và điện thoại)
npm run shots   # chụp lại ảnh hướng dẫn vào docs/img
```

Lần đầu chạy Playwright: `npx playwright install chromium`. Kiểm thử đầu cuối chạy mã `backend/*.js` thật trong Node với Sheet/Drive giả lập (`e2e/gas-sim.cjs`), không cần tài khoản Google. GitHub Actions chạy cả hai loại kiểm thử trước khi triển khai Pages.

## Tài liệu

- [Hướng dẫn sử dụng](docs/HUONG_DAN_SU_DUNG.md) theo vai trò, có ảnh minh họa.
- [Bàn giao và vận hành](docs/BAN_GIAO.md): kiến trúc, cấu hình, triển khai, trigger nhắc hạn, sao lưu, bảo mật.
